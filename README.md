# Ebook Reader AI

Nền tảng đọc và nghe ebook có AI tra cứu nội dung. Nhóm: Dang Cong Tien (trưởng nhóm), Phung Quang Huy, Nguyen Tan Dung.

## Chạy thử (GĐ0)

Cần: Node 24 (`nvm use`), tài khoản Neon (mỗi người một database dev riêng). Dùng Git Bash hoặc terminal của VS Code.

1. `npm run setup` — cài thư viện cho root, server, client
2. `cp server/.env.example server/.env` — điền `DATABASE_URL`, `DIRECT_URL` (Neon), `JWT_SECRET`
3. `npm run db:migrate --prefix server` — tạo bảng
4. `npm run db:seed --prefix server` — **xóa toàn bộ dữ liệu ứng dụng** trong database dev rồi nạp lại dữ liệu mẫu
5. `npm run dev` — web: http://localhost:5173 · API: http://localhost:3000/api/health

Tài khoản demo (sau khi seed): ADMIN admin1@demo.local, admin2@demo.local, admin3@demo.local; USER user01@demo.local … user10@demo.local. Mật khẩu chung: 123123.

Token thử để gọi API cần đăng nhập mà không chờ F1 xong:

```bash
npm run -s token --prefix server -- admin    # admin (= admin1) | user (= user01) | email đầy đủ
```

Dán token vào trình duyệt (F12 → Console): `localStorage.setItem('token', '<token>')` rồi tải lại trang.

**Gửi email OTP.** Trong `server/.env`, đặt `MAIL_DRIVER` thành `console`, `smtp` hoặc `brevo`. `console` in email khi phát triển. `smtp` cần `MAIL_FROM`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` và `SMTP_PASS`. `brevo` cần `MAIL_FROM` và `BREVO_API_KEY`. Render Free chặn các cổng SMTP 25, 465 và 587, nên dùng `brevo`.

## Audio (F5)

Nghe sách trong trang đọc: lần bấm **Nghe** đầu tiên của một chương tạo MP3 bằng Google Cloud Text-to-Speech, lưu vào Google Cloud Storage, các lần sau dùng lại; thiếu cấu hình thì trình phát đọc bằng giọng của thiết bị. Admin quản lý ở `/admin/audio`. Biến môi trường trong `server/.env` (giá trị thật không commit):

| Biến | Ý nghĩa |
| --- | --- |
| `GOOGLE_APPLICATION_CREDENTIALS` | Đường dẫn file khóa service account (tương đối tính từ `server/`) |
| `GCS_BUCKET` | Bucket riêng tư chứa MP3 |
| `TTS_VOICE`, `TTS_VOICE_HD` | Giọng mặc định; giọng HD tùy chọn cho admin |
| `TTS_MAX_CHARS_PER_DAY` | Giới hạn ký tự gửi Google mỗi ngày (giờ Việt Nam) |

Lệnh: `npm run test:audio --prefix server`, `npm run audio:prune --prefix server [-- --yes]`, `npm run audio:backup --prefix server`. Chi tiết: [docs/F5-audio.md](docs/F5-audio.md).

## AI (F7)

Trợ lý AI trong trang đọc (cần đăng nhập): giải thích, nêu ý chính hoặc dịch đoạn đã bôi đen; tóm tắt chương (tạo một lần, dùng chung cho mọi người); hỏi về cả cuốn sách, có trích dẫn bấm vào là nhảy tới đúng đoạn. OpenAI là nhà cung cấp chính, Claude là dự phòng tự động; không có khóa nào thì AI tắt và việc đọc vẫn bình thường. Biến môi trường trong `server/.env` (giá trị thật không commit):

| Biến | Ý nghĩa |
| --- | --- |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Khóa và model OpenAI, nhà cung cấp chính (mặc định `gpt-6-luna`) |
| `OPENAI_REASONING_EFFORT` | Mức suy luận: `none`, `low`, `medium`, `high`, `xhigh` hoặc `max` (mặc định `low`) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Khóa và model Claude, dự phòng (mặc định `claude-sonnet-5-5`) |
| `AI_FALLBACK_MAX_PER_DAY` | Số lời gọi Claude tối đa mỗi ngày, giờ Việt Nam (mặc định 50) |
| `AI_MAX_REQUESTS_PER_HOUR` | Số yêu cầu AI của mỗi người trong 60 phút (mặc định 30) |

Lệnh: `npm run test:ai --prefix server`. Chi tiết: [docs/F7-ai.md](docs/F7-ai.md).

## AI gợi ý sách (F8)

**F8 · AI gợi ý sách theo tâm trạng.** Người đọc chọn số sao và mô tả nhu cầu để nhận tối đa ba sách phù hợp từ thư viện. Mỗi sách có lý do bằng ngôn ngữ giao diện. [Hướng dẫn F8](docs/F8-ai-recommend.md).

## Quy ước làm việc

- Mỗi người một vùng thư mục, bảng dữ liệu, API riêng — xem mục 4 của Tài liệu dự án.
- `main` chỉ nhận code qua Pull Request; nhánh `feat/<tên>-<việc>`; commit `loại(phạm vi): nội dung`.
- Không commit `.env`. Cần biến môi trường mới → nhờ Tien thêm vào `server/.env.example`.
