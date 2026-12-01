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

## Quy ước làm việc

- Mỗi người một vùng thư mục, bảng dữ liệu, API riêng — xem mục 4 của Tài liệu dự án.
- `main` chỉ nhận code qua Pull Request; nhánh `feat/<tên>-<việc>`; commit `loại(phạm vi): nội dung`.
- Không commit `.env`. Cần biến môi trường mới → nhờ Tien thêm vào `server/.env.example`.
