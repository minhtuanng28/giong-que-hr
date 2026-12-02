// Cloudflare Worker cho Giọng Quê HR: gọi Zalo AI TTS, lưu MP3 vào KV, phát lại qua link.
//
// Cần:
//   - Secret  ZALO_API_KEY   : API key Zalo AI (zalo.ai)
//   - KV      AUDIO          : namespace lưu file MP3 (gói miễn phí: 1 GB)
//   - Biến    ALLOWED_ORIGIN : (tuỳ chọn) ví dụ https://minhtuanng28.github.io — chỉ web này được tạo giọng mới
//
// API:
//   POST /tts      {text, speaker, speed, title, dialect, voice} -> {id}
//   GET  /a/:id.mp3                                             -> file MP3 (ai có link đều nghe được)
//   GET  /m/:id                                                 -> {title, text, dialect, voice}

const MAX_CHARS = 2000;
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", ...extra } });

function cors(req, env) {
  const origin = req.headers.get("origin") || "";
  const allow = env.ALLOWED_ORIGIN ? (origin === env.ALLOWED_ORIGIN ? origin : env.ALLOWED_ORIGIN) : "*";
  return { "access-control-allow-origin": allow, "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "content-type", vary: "origin" };
}

async function sha(text) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(d)].slice(0, 10).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function synthesize(env, text, speaker, speed) {
  const r = await fetch("https://api.zalo.ai/v1/tts/synthesize", {
    method: "POST",
    headers: { apikey: env.ZALO_API_KEY, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ input: text, speaker_id: String(speaker), speed: String(speed), encode_type: "1" }),
  });
  const j = await r.json().catch(() => ({}));
  if (j.error_code !== 0 || !j.data?.url) throw new Error(`Zalo AI báo lỗi: ${j.error_message || j.error_code || r.status}`);
  // File có thể chưa sẵn sàng ngay khi API trả về: thử lại vài lần
  for (let i = 0; i < 8; i++) {
    const a = await fetch(j.data.url);
    if (a.ok) {
      const buf = await a.arrayBuffer();
      if (buf.byteLength > 1000) return buf;
    }
    await new Promise((res) => setTimeout(res, 700));
  }
  throw new Error("Zalo AI chưa trả file âm thanh, thử lại sau vài giây.");
}

export default {
  async fetch(req, env) {
    const h = cors(req, env);
    if (req.method === "OPTIONS") return new Response(null, { headers: h });
    const url = new URL(req.url);

    if (req.method === "POST" && url.pathname === "/tts") {
      if (env.ALLOWED_ORIGIN && req.headers.get("origin") !== env.ALLOWED_ORIGIN) return json({ error: "Không được phép" }, 403, h);
      if (!env.ZALO_API_KEY || !env.AUDIO) return json({ error: "Worker chưa cài ZALO_API_KEY hoặc KV AUDIO" }, 500, h);
      const b = await req.json().catch(() => ({}));
      const text = String(b.text || "").trim().slice(0, MAX_CHARS);
      const speaker = [1, 2, 3, 4].includes(+b.speaker) ? +b.speaker : 1;
      const speed = Math.min(1.2, Math.max(0.8, +b.speed || 1));
      if (!text) return json({ error: "Thiếu nội dung" }, 400, h);
      const id = await sha(`${speaker}|${speed}|${text}`);
      if (!(await env.AUDIO.get(`a:${id}`, "stream"))) {
        try {
          const mp3 = await synthesize(env, text, speaker, speed);
          await env.AUDIO.put(`a:${id}`, mp3);
          await env.AUDIO.put(`m:${id}`, JSON.stringify({
            title: String(b.title || "").slice(0, 200), text, dialect: String(b.dialect || "").slice(0, 40),
            voice: String(b.voice || "").slice(0, 80), created: new Date().toISOString(),
          }));
        } catch (e) {
          return json({ error: e.message }, 502, h);
        }
      }
      return json({ id }, 200, h);
    }

    let m = url.pathname.match(/^\/a\/([a-f0-9]{20})\.mp3$/);
    if (req.method === "GET" && m) {
      const body = await env.AUDIO.get(`a:${m[1]}`, "arrayBuffer");
      if (!body) return new Response("Không tìm thấy", { status: 404, headers: h });
      return new Response(body, { headers: { ...h, "access-control-allow-origin": "*", "content-type": "audio/mpeg",
        "cache-control": "public, max-age=31536000, immutable", "content-disposition": `inline; filename="voice-note-${m[1]}.mp3"` } });
    }

    m = url.pathname.match(/^\/m\/([a-f0-9]{20})$/);
    if (req.method === "GET" && m) {
      const meta = await env.AUDIO.get(`m:${m[1]}`);
      if (!meta) return json({ error: "Không tìm thấy" }, 404, { ...h, "access-control-allow-origin": "*" });
      return new Response(meta, { headers: { ...h, "access-control-allow-origin": "*", "content-type": "application/json; charset=utf-8" } });
    }

    return json({ ok: true, app: "giong-que-hr-tts" }, 200, h);
  },
};
