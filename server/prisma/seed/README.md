# Seed dữ liệu demo

Chạy (cần `server/.env` có `DATABASE_URL` trỏ tới Neon — đã làm ở Phase 0):

```bash
npm run db:seed --prefix server
```

Chạy lại bao nhiêu lần cũng được: seed dùng upsert theo `email`, `(title, author)` và `(bookId, chapterNo)`, không nhân đôi dữ liệu.

## Tài khoản — mật khẩu chung: `123123`

13 tài khoản (3 ADMIN, 10 USER). Các admin giống hệt nhau, chỉ khác tài khoản.

| Vai trò | Email               | Tên               |
| ------- | ------------------- | ----------------- |
| ADMIN   | `admin1@demo.local` | Nguyễn Minh Khôi  |
| ADMIN   | `admin2@demo.local` | Trần Thu Hà       |
| ADMIN   | `admin3@demo.local` | Lê Hoàng Phúc     |
| USER    | `user01@demo.local` | Phạm Ngọc Anh     |
| USER    | `user02@demo.local` | Võ Thanh Bình     |
| USER    | `user03@demo.local` | Đỗ Khánh Linh     |
| USER    | `user04@demo.local` | Hoàng Gia Huy     |
| USER    | `user05@demo.local` | Bùi Thị Thu Trang |
| USER    | `user06@demo.local` | Đinh Quốc Việt    |
| USER    | `user07@demo.local` | Ngô Phương Thảo   |
| USER    | `user08@demo.local` | Dương Tuấn Kiệt   |
| USER    | `user09@demo.local` | Lý Bảo Châu       |
| USER    | `user10@demo.local` | Huỳnh Mỹ Duyên    |

Mật khẩu được băm bằng `bcryptjs` (cost 10) — cùng thư viện với `/api/auth`. Muốn đổi mật khẩu chung: đặt `SEED_PASSWORD=...` trong `server/.env` rồi chạy lại seed (tự băm lại cho cả 13 tài khoản). Triển khai công khai thì **không** dùng `123123`.

## Sách — 8 cuốn, 51 chương, 76.149 ký tự

| Thư mục                             | Sách                           | Tác giả                 | Thể loại                            | Chương | Ký tự  |
| ----------------------------------- | ------------------------------ | ----------------------- | ----------------------------------- | ------ | ------ |
| `01-ngo-nho-mua-mua`                | Ngõ Nhỏ Mùa Mưa                | Lâm Thảo Nguyên         | Tiểu thuyết                         | 7      | 10.643 |
| `02-chuyen-tau-dem`                 | Chuyến Tàu Đêm                 | Hoàng Minh Khuê         | Truyện ngắn                         | 6      | 10.259 |
| `03-co-tich-viet-nam-chon-loc`      | Cổ Tích Việt Nam Chọn Lọc      | Dân gian Việt Nam       | Cổ tích & Dân gian, Thiếu nhi       | 6      | 8.958  |
| `04-tri-tue-nhan-tao-cho-moi-nguoi` | Trí Tuệ Nhân Tạo Cho Mọi Người | Nhóm biên soạn Ebook AI | Khoa học & Công nghệ                | 7      | 10.599 |
| `05-moi-ngay-tien-mot-buoc`         | Mỗi Ngày Tiến Một Bước         | Phan Anh Tuấn           | Kỹ năng sống                        | 6      | 9.405  |
| `06-tet-viet-phong-tuc-va-y-nghia`  | Tết Việt: Phong Tục Và Ý Nghĩa | Nhóm biên soạn Ebook AI | Văn hóa & Lịch sử                   | 6      | 8.686  |
| `07-khu-vuon-cua-be-na`             | Khu Vườn Của Bé Na             | Bùi Mai Phương          | Thiếu nhi                           | 6      | 7.816  |
| `08-bi-an-o-thu-vien-cu`            | Bí Ẩn Ở Thư Viện Cũ            | Đỗ Quang Vinh           | Trinh thám & Phiêu lưu, Tiểu thuyết | 7      | 9.783  |

Nội dung do nhóm biên soạn riêng cho bản demo; tên tác giả là hư cấu (trừ "Dân gian Việt Nam" và "Nhóm biên soạn Ebook AI"). Chưa có `audio_tracks`: audio chỉ sinh khi người dùng bấm nghe lần đầu.

## Chuẩn dữ liệu chương

- Mỗi sách là một thư mục `data/books/<NN-slug>/` gồm `book.json` và các file `01.txt`, `02.txt`, … (mỗi file một chương).
- Dòng 1 của file `.txt` là tiêu đề chương, **không** kèm "Chương N" (giao diện tự ghép thành "Chương N — tiêu đề"). Từ dòng 2: văn bản thuần, các đoạn cách nhau đúng một dòng trống, không HTML/Markdown.
- Số chương phải liên tục từ 1; thiếu chương thì seed báo lỗi và dừng trước khi ghi DB.
- Mỗi chương khoảng 1.200–2.000 ký tự (dưới 4.800 byte UTF-8) nên một chương ứng với một lần gọi Google TTS (giới hạn 5.000 byte mỗi yêu cầu).

## Thêm hoặc sửa sách

1. Thể loại mới: thêm vào `data/genres.json` (`name`, `slug`).
2. Tạo `data/books/09-ten-sach/` với `book.json` (`title`, `author`, `description`, `language`, `coverUrl`, `genres` là danh sách slug, `publishedAt`) và các chương `.txt`.
3. Ảnh bìa đặt ở `client/public/covers/<slug>.jpg` và `coverUrl` là `/covers/<slug>.jpg`.
4. Chạy lại seed. Seed chỉ thêm và cập nhật; nó không xóa chương thừa hay sách đã bỏ khỏi `data/`.

## Lưu ý

- Seed dọn dữ liệu mẫu cũ của bản starter: tài khoản `admin@demo.local`, `user@demo.local` và sách "Sách mẫu".
- `seed.library.js` và `seed.audio.js` chưa đụng tới; Huy và Tien tự bổ sung phần của mình.
