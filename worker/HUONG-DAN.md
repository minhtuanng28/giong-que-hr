# Dựng giọng đọc Zalo AI (khoảng 5 phút, miễn phí)

Worker là một "trạm trung chuyển" nhỏ trên Cloudflare. Nó giữ API key Zalo AI giúp bạn (không lộ trên web) và lưu file MP3, để link nghe trực tiếp gửi qua Zalo luôn mở được.

## 1. Lấy API key Zalo AI

1. Vào https://zalo.ai, đăng nhập bằng tài khoản Zalo.
2. Vào mục quản lý API key, tạo key mới và copy lại.

## 2. Tạo Worker

1. Vào https://dash.cloudflare.com, đăng ký tài khoản miễn phí nếu chưa có.
2. Chọn **Workers & Pages** → **Create** → **Create Worker**. Đặt tên, ví dụ `giong-que-tts`, rồi bấm **Deploy**.
3. Bấm **Edit code**, xoá hết code mẫu, dán toàn bộ nội dung file [`worker.js`](worker.js), bấm **Deploy**.

## 3. Tạo kho lưu MP3 (KV)

1. Trong Cloudflare: **Storage & Databases** → **KV** → **Create**, đặt tên `giong-que-audio`.
2. Quay lại Worker → **Settings** → **Bindings** → **Add** → **KV namespace**.
   - Variable name: `AUDIO`
   - KV namespace: `giong-que-audio`

## 4. Thêm API key và giới hạn web được dùng

Worker → **Settings** → **Variables and Secrets** → **Add**:

| Loại | Tên | Giá trị |
|---|---|---|
| Secret | `ZALO_API_KEY` | API key Zalo AI ở bước 1 |
| Text | `ALLOWED_ORIGIN` | `https://minhtuanng28.github.io` |

`ALLOWED_ORIGIN` giúp chỉ web của bạn được tạo giọng mới (người khác không dùng chùa key của bạn). Link nghe thì ai có cũng mở được.

## 5. Gắn vào web

Copy địa chỉ Worker (dạng `https://giong-que-tts.ten-ban.workers.dev`), rồi chọn một trong hai cách:

- **Nhanh:** mở web → mục **Cài đặt giọng đọc Zalo AI** → dán vào ô Worker → **Lưu**. Chỉ máy đó dùng được.
- **Cho mọi máy:** sửa file [`config.js`](../config.js) trên GitHub, điền `workerUrl: "https://..."`, commit. Khoảng 1 phút sau web tự cập nhật.

## Giới hạn gói miễn phí của Cloudflare

KV miễn phí: 1 GB lưu trữ, 1.000 lượt ghi và 100.000 lượt đọc mỗi ngày. Mỗi voice note mới tốn 2 lượt ghi, nên dư sức cho dùng cá nhân. Voice note trùng nội dung + giọng sẽ dùng lại file cũ, không gọi Zalo AI lần nữa.
