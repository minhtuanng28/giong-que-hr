# Giọng Quê HR

Nền tảng bản địa hoá tin xấu cho phòng Nhân sự. Viết lại email cho nghỉ việc theo giọng quê của nhân viên, kèm voice note đọc sẵn.

![build](https://img.shields.io/badge/build-passing-brightgreen) ![thông cảm](https://img.shields.io/badge/m%E1%BB%A9c%20th%C3%B4ng%20c%E1%BA%A3m-84%25%20(t%E1%BB%B1%20ch%E1%BA%A5m)-brightgreen) ![miền hỗ trợ](https://img.shields.io/badge/mi%E1%BB%81n%20h%E1%BB%97%20tr%E1%BB%A3-Trung-F2B705) ![backend](https://img.shields.io/badge/backend-kh%C3%B4ng%20c%C3%B3-blue) ![lỗi #001](https://img.shields.io/badge/l%E1%BB%97i%20%23001-kh%C3%B4ng%20s%E1%BB%ADa-red)

**Môi trường production:** https://taolaolab.com/giong-que-hr/ (hoạt động 24/7, cao điểm 17:00 thứ Sáu)

## Bản mở rộng (minhtuanng28)

Web: https://minhtuanng28.github.io/giong-que-hr/

- **Đủ bốn miền:** Trung, Nam, Bắc là đầu ra của cùng model (tiền tố `miền trung:` / `miền nam:` / `miền bắc:`). Miền Tây = miền Nam + lớp từ địa phương (`giong-doc.js`). Email mẫu đã dịch sẵn cho Nam và Bắc trong `mau-cac-mien.json`.
- **Giọng đọc:** Quang Sơn ghi sẵn (email mẫu miền Trung) và 4 giọng Zalo AI (nữ/nam miền Nam, nữ/nam miền Bắc) cho mọi email.
- **Xuất MP3, gửi Zalo:** nút Tải MP3, Gửi qua Zalo (bảng chia sẻ của điện thoại), Copy link nghe trực tiếp (`nghe.html`).
- **Worker:** `worker/` giữ API key Zalo AI và lưu MP3. Cách dựng: [worker/HUONG-DAN.md](worker/HUONG-DAN.md).

Lỗi mới (không sửa, theo đúng truyền thống):

| # | Mô tả | Trạng thái |
|---|---|---|
| 007 | Miền Nam: "Kết quả" thành "Kết trái" | Không sửa. Kết quả nào rồi cũng ra trái |
| 008 | Miền Bắc: "bố mẹ" thành "thầy u", "mỗi" thành "nhõn" | Không sửa. Đúng giọng quê hơn bản gốc |
| 009 | Miền Tây: "Về việc…" thành "Dìa việc…" | Đang theo dõi. Nhân viên đã dìa |

## Tổng quan

Mỗi năm, hàng nghìn email cho nghỉ việc vẫn được gửi bằng giọng phổ thông. Nhân viên đọc tin xấu bằng một giọng xa lạ, và cảm thấy mình bị đối xử xa lạ.

Giọng Quê HR giải quyết vấn đề đó. Phòng Nhân sự soạn email như bình thường; hệ thống viết lại từng dòng sang giọng quê của nhân viên, đính kèm voice note, và lên lịch gửi vào 17:00 thứ Sáu.

| Phổ thông | Giọng Quê HR |
|---|---|
| Em không làm gì sai cả, chỉ là công ty đã có AI làm việc này rồi. | Em không làm **chi** sai cả, chỉ là công ty đã có AI làm việc **ni** rồi. |
| Không có gì đâu, em đừng lo. | **Nỏ** có **chi** **mô**, em đừng lo. |
| Thân,<br>Phòng Nhân sự | **Xía,**<br>Phòng Nhân sự |

**Sứ mệnh:** không nhân viên nào phải nghe tin xấu bằng một giọng xa lạ.

## Chỉ số chính

| Chỉ số | Giá trị |
|---|---|
| Câu tiếng miền Trung dùng để huấn luyện | 7.197 |
| Kích thước model | 28 MB |
| Số server | 0 |
| Mức thông cảm dự kiến | 84%¹ |
| Khả năng khiếu nại | 6%¹ |
| Miền được hỗ trợ | 1/3 |
| Lỗi đã biết | 6 |
| Lỗi đã sửa | 1² |

¹ Do phòng Nhân sự tự chấm. Chưa có khảo sát nào.
² Lỗi trình duyệt nhớ danh sách voice note cũ. Không ai từng thấy lỗi này.

## Kiến trúc hệ thống

| Thành phần | Công nghệ | Ghi chú |
|---|---|---|
| Chuyển giọng | Model seq2seq 21 triệu tham số, ONNX int8 | Chạy ngay trên trình duyệt. Nội dung email không rời khỏi máy phòng Nhân sự |
| Runtime | ONNX Runtime Web (WASM) | |
| Voice note | Giọng Quang Sơn (VieNeu-TTS) | Đọc sẵn cho 9 email mẫu |
| Backend | Không có | Không có server thì không có gì để sập |
| Lên lịch gửi | Hằng số `17:00 thứ Sáu` | Không cấu hình được |
| Chỉ số thông cảm | Công thức nội bộ | Tỉ lệ thuận với số chữ đã đổi |

## Quyết định thiết kế

### ADR-001: Giữ nguyên "Xía,"

**Bối cảnh.** Trong giai đoạn thử nghiệm, model dịch lời chào cuối thư "Thân," thành "Xía,".

**Quyết định.** Đã có một commit sửa lỗi. Commit đó đã được revert.

**Hệ quả.** Phòng Nhân sự đánh giá "Xía," phù hợp với nội dung email hơn bản gốc.

### ADR-002: Chỉ hỗ trợ miền Trung

**Bối cảnh.** Dữ liệu huấn luyện có 7.197 câu miền Trung, 2.915 câu miền Nam và 758 câu miền Bắc.

**Quyết định.** Ra mắt với miền Trung. Miền Bắc và miền Nam thuộc gói Enterprise.

**Hệ quả.** Nhân viên quê miền Bắc và miền Nam tiếp tục nhận tin xấu bằng giọng phổ thông, như trước.

### ADR-003: Không xây dựng backend

**Bối cảnh.** Backend cần được vận hành, giám sát và trả tiền.

**Quyết định.** Chạy toàn bộ trên trình duyệt của người dùng.

**Hệ quả.** Chi phí hạ tầng: 0 đồng. Chi phí điện: do người dùng chịu.

## Lỗi đã biết

| # | Mô tả | Trạng thái |
|---|---|---|
| 001 | "Thân," được dịch thành "Xía," | Không sửa (xem ADR-001) |
| 002 | "Trân trọng," thành "Hột trọng,"; "Trưởng nhóm" thành "Hột nhóm." | Không sửa. Trưởng nhóm đã đồng ý đổi chức danh |
| 003 | "Làm thêm giờ" thành "mần thêm dừ" (bây giờ) | Không sửa. Sát thực tế hơn bản gốc |
| 004 | "Sếp ơi, em xin nghỉ" thành "Mưa ơi, em xin nghỉ" | Đang theo dõi |
| 005 | "Phòng Kế toán" thành "Phòngế toán." | Không sửa. Phòng Kế toán đã đổi tên thành Phòng Tài chính |
| 006 | "Từ thứ Hai tuần sau" thành "Mai mốt Hai tuần sau" | Đang theo dõi. AI cũng không biết khi nào là thứ Hai |

## Chạy trên máy

Trang là file tĩnh, không cần cài gì:

```bash
python3 -m http.server 8000
```

Rồi mở http://localhost:8000.

## Prompt

Toàn bộ prompt dùng để xây dựng sản phẩm được công khai trong [`prompts/`](prompts/), vì minh bạch.

## Nguồn và giấy phép

Giọng Quê HR là sản phẩm châm biếm. Không dùng để gửi email cho nghỉ việc thật. Công ty, khách hàng và chỉ số trên trang là hư cấu.

- Dữ liệu huấn luyện: [ViDia2Std](https://huggingface.co/datasets/Biu3010/ViDia2Std) (CC BY-NC 4.0). Model trong `model/` được huấn luyện từ dữ liệu này nên chỉ dùng cho mục đích phi thương mại.
- Giọng đọc: Quang Sơn của [VieNeu-TTS](https://github.com/pnnbao97/VieNeu-TTS) (Apache 2.0).
- Runtime: [ONNX Runtime Web](https://onnxruntime.ai/) (MIT).
- Mã nguồn trang: MIT.
