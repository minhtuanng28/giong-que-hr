// Giọng đọc, xuất MP3 và chia sẻ cho Giọng Quê HR.
// - Miền Tây: lớp từ địa phương đắp lên đầu ra miền Nam của model.
// - Giọng đọc: Quang Sơn ghi sẵn (email mẫu miền Trung), Zalo AI (qua Worker hoặc API key), giọng có sẵn của máy.
// - MP3: ghép voice note ghi sẵn ngay trên trình duyệt (lamejs), hoặc lấy MP3 Zalo AI trả về.

// ---------- Miền Tây ----------
const W = "[\\p{L}\\p{M}]";
const rule = (from, to) => [new RegExp(`(?<!${W})${from}(?!${W})`, "giu"), to];
const TAY_RULES = [
  rule("rất", "thiệt"),
  rule("chào cả nhà", "chào bà con"),
  rule("mọi người", "bà con"),
  rule("cả nhà", "bà con"),
  rule("tôi", "tui"),
  rule("không", "hông"),
  rule("chẳng", "hổng"),
  rule("vậy", "dzậy"),
  rule("dậy", "dzậy"),
  rule("nhé", "nghen"),
  rule("nha", "nghen"),
  rule("nghe(?=\\s*[.!?,]|\\s*$)", "nghen"),
  rule("nhỉ", "ta"),
  rule("bên kia", "bển"),
  rule("anh ấy", "ảnh"),
  rule("chị ấy", "chỉ"),
  rule("ông ấy", "ổng"),
  rule("bà ấy", "bả"),
  rule("cô ấy", "cổ"),
  rule("bao giờ", "chừng nào"),
  rule("về", "dìa"),
  rule("vui", "dui"),
  rule("vào", "vô"),
  rule("lắm", "quá xá"),
  rule("một chút", "chút xíu"),
];
const keepCase = (m, rep) => (/^\p{Lu}/u.test(m) ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep);
export function toTay(text) {
  let t = text;
  for (const [re, to] of TAY_RULES) t = t.replace(re, (m, ...g) => keepCase(m, to.replace(/\$(\d)/g, (_, i) => g[i - 1])));
  return t;
}

export const GLOSS_EXTRA = {
  "hông": "không", "hổng": "không", "dzậy": "vậy", "dậy": "vậy", "nghen": "nhé", ta: "nhỉ", "bển": "bên kia", "ảnh": "anh ấy",
  "ổng": "ông ấy", "bả": "bà ấy", "dìa": "về", dui: "vui", "thiệt": "rất / thật", "xá": "(quá xá) = lắm", "kiếm": "tìm",
  "gởi": "gửi", cha: "bố", "chớ": "chứ", "miếng": "chút", "trái": "quả (?)", "thầy": "bố", u: "mẹ", "nhõn": "mỗi", "giả": "trả",
  "xíu": "chút", "lị": "(nhấn mạnh)", "nhể": "nhỉ", "chửa": "chưa", "con": "(bà con) = mọi người", "chừng": "(chừng nào) = bao giờ",
};

// ---------- Cấu hình ----------
const LS = "gq-voice-settings";
export function getSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(LS) || "{}"); } catch (e) {}
  const cfg = window.GQ_CONFIG || {};
  return { workerUrl: (s.workerUrl || cfg.workerUrl || "").trim().replace(/\/+$/, ""), apiKey: (s.apiKey || "").trim(), speed: s.speed || 1 };
}
export function saveSettings(s) {
  try { localStorage.setItem(LS, JSON.stringify(s)); } catch (e) {}
}

export const VOICES = [
  { id: "qs", name: "Quang Sơn · miền Trung (ghi sẵn)" },
  { id: "z1", name: "Zalo AI · Nữ miền Nam", speaker: 1 },
  { id: "z3", name: "Zalo AI · Nam miền Nam", speaker: 3 },
  { id: "z2", name: "Zalo AI · Nữ miền Bắc", speaker: 2 },
  { id: "z4", name: "Zalo AI · Nam miền Bắc", speaker: 4 },
  { id: "web", name: "Giọng có sẵn của máy (chỉ nghe thử)" },
];
export const DEFAULT_VOICE = { trung: "qs", nam: "z1", tay: "z3", bac: "z4" };

// ---------- Zalo AI ----------
const memo = new Map();
async function viaWorker(base, text, speaker, meta) {
  const r = await fetch(`${base}/tts`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, speaker, speed: getSettings().speed, ...meta }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error(j.error || `Worker trả lỗi HTTP ${r.status}`);
  const a = await fetch(`${base}/a/${j.id}.mp3`);
  if (!a.ok) throw new Error(`Không tải được MP3 (HTTP ${a.status})`);
  return { blob: await a.blob(), id: j.id };
}
async function direct(key, text, speaker) {
  let r;
  try {
    r = await fetch("https://api.zalo.ai/v1/tts/synthesize", {
      method: "POST", headers: { apikey: key },
      body: new URLSearchParams({ input: text, speaker_id: String(speaker), speed: String(getSettings().speed), encode_type: "1" }),
    });
  } catch (e) {
    throw new Error("Zalo chặn gọi thẳng từ trình duyệt. Hãy dựng Worker theo worker/HUONG-DAN.md (5 phút, miễn phí).");
  }
  const j = await r.json();
  if (j.error_code !== 0 || !j.data?.url) throw new Error(`Zalo AI báo lỗi: ${j.error_message || j.error_code}`);
  for (let i = 0; i < 6; i++) {
    const a = await fetch(j.data.url).catch(() => null);
    if (a && a.ok) return { blob: await a.blob(), id: null };
    await new Promise((res) => setTimeout(res, 800));
  }
  throw new Error("Zalo AI chưa trả file âm thanh, thử lại sau vài giây.");
}
export async function zaloTTS(text, speaker, meta = {}) {
  const key = `${speaker}|${getSettings().speed}|${text}`;
  if (memo.has(key)) return memo.get(key);
  const { workerUrl, apiKey } = getSettings();
  let res;
  if (workerUrl) res = await viaWorker(workerUrl, text, speaker, meta);
  else if (apiKey) res = await direct(apiKey, text, speaker);
  else throw Object.assign(new Error("Chưa cài giọng đọc Zalo AI. Mở mục “Cài đặt giọng đọc” bên dưới."), { needSetup: true });
  res.worker = workerUrl;
  memo.set(key, res);
  return res;
}

// ---------- Ghép voice note ghi sẵn thành MP3 ----------
let lameP;
function loadLame() {
  lameP ??= new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js";
    s.onload = () => ok(window.lamejs); s.onerror = () => fail(new Error("Không tải được bộ mã hoá MP3"));
    document.head.appendChild(s);
  });
  return lameP;
}
export async function clipsToMp3(urls, gap = 0.35) {
  const [lame] = await Promise.all([loadLame()]);
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  const rate = ac.sampleRate;
  const bufs = [];
  for (const u of urls) {
    const ab = await (await fetch(u)).arrayBuffer();
    bufs.push(await new Promise((ok, fail) => ac.decodeAudioData(ab, ok, fail)));
  }
  ac.close?.();
  const pad = Math.round(gap * rate);
  const total = bufs.reduce((n, b) => n + b.length + pad, 0);
  const pcm = new Int16Array(total);
  let o = 0;
  for (const b of bufs) {
    const ch = b.numberOfChannels, d = [...Array(ch)].map((_, i) => b.getChannelData(i));
    for (let i = 0; i < b.length; i++) {
      let v = 0;
      for (let c = 0; c < ch; c++) v += d[c][i];
      v /= ch;
      pcm[o++] = Math.max(-1, Math.min(1, v)) * 0x7fff;
    }
    o += pad;
  }
  const enc = new lame.Mp3Encoder(1, rate, 96), out = [];
  for (let i = 0; i < pcm.length; i += 1152) { const m = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (m.length) out.push(m); }
  const f = enc.flush(); if (f.length) out.push(f);
  return new Blob(out, { type: "audio/mpeg" });
}

// ---------- Tải về, chia sẻ ----------
export const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "voice-note";
export function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export async function share({ blob, name, title, link }) {
  const file = new File([blob], name, { type: "audio/mpeg" });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return "shared-file";
  }
  if (link && navigator.share) {
    await navigator.share({ title, text: title, url: link });
    return "shared-link";
  }
  download(blob, name);
  if (link) await navigator.clipboard?.writeText(link).catch(() => {});
  return "downloaded";
}
export function speakPreview(text) {
  const ss = window.speechSynthesis;
  if (!ss) throw new Error("Trình duyệt này không có giọng đọc sẵn.");
  ss.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "vi-VN";
  const v = ss.getVoices().find((x) => x.lang?.toLowerCase().startsWith("vi"));
  if (v) u.voice = v;
  ss.speak(u);
  return u;
}
