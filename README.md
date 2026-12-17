# Ebook Reader AI

Nền tảng đọc và nghe ebook có AI tra cứu nội dung. Nhóm: Dang Cong Tien (trưởng nhóm), Phung Quang Huy, Nguyen Tan Dung.

## Các bước chạy dự án trên Local

Cần: Node 24 (`nvm use`), tài khoản Neon. Dùng Git Bash hoặc terminal của VS Code.

1. `npm run setup` — cài thư viện cho root, server, client
2. `cp server/.env.example server/.env` — điền `DATABASE_URL`, `DIRECT_URL` (Neon), `JWT_SECRET`
3. `npm run db:migrate --prefix server` — tạo bảng
4. `npm run db:seed --prefix server` — **xóa toàn bộ dữ liệu ứng dụng** trong database dev rồi nạp lại dữ liệu mẫu
5. `npm run dev` — web: http://localhost:5173 · API: http://localhost:3000/api/health

Tài khoản demo (sau khi seed): ADMIN admin1@demo.local, admin2@demo.local, admin3@demo.local; USER user01@demo.local … user10@demo.local. Mật khẩu chung: 123123.

