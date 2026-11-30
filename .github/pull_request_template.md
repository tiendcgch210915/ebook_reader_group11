## Việc gì?
<!-- Một PR cho một việc. Ví dụ: F1 – API đăng ký/đăng nhập -->

## Cách kiểm tra
<!-- Các bước để người duyệt chạy thử -->

## Checklist "xong"
- [ ] Chạy được trên máy; đã `git pull --rebase origin main` trước khi tạo PR
- [ ] Có đủ 4 trạng thái giao diện: loading, empty, error, success
- [ ] Form và API ghi dữ liệu có kiểm tra ở cả FE và BE (Zod)
- [ ] Lỗi trả đúng mã HTTP và dạng `{ message, errors? }`
- [ ] Không có bí mật trong code; biến môi trường mới đã báo Tien thêm vào `.env.example`
- [ ] Chỉ sửa trong vùng của mình (nếu sửa vùng chung của Tien: nêu rõ lý do)
