# Nhật ký thay đổi

## [1.0.0] - 2026-12-01

Bản phát hành chính thức đầu tiên.

### Tính năng
- Kết nối Zalo Official Account qua webhook (Open API v3), kiểm tra chữ ký `X-ZEvent-Signature`, chống xử lý trùng tin nhắn.
- Tự động trả lời câu hỏi thường gặp (hiểu tiếng Việt có dấu và không dấu), menu số, lời chào khi bạn đọc quan tâm OA.
- Tra cứu sách: `tìm <tên sách / tác giả / chủ đề>` → vị trí kệ, mã sách, số cuốn còn lại.
- Chuyển thủ thư: `gặp thủ thư` → bot tạm dừng; tự nhận biết khi thủ thư nhắn trực tiếp trên oa.zalo.me.
- Trang quản trị `/admin` (có mật khẩu) để thủ thư xem và trả lời hội thoại, bật/tắt bot từng người, nạp lại dữ liệu.
- Tự làm mới access token và lưu refresh token mới.
- Trợ lý AI Claude (tuỳ chọn) cho câu hỏi ngoài FAQ, chỉ dựa trên thông tin thư viện.
- Script lấy token OAuth v4 (`scripts/get-token.js`), Dockerfile, bộ kiểm thử.

### Lưu ý
- Dữ liệu trong `data/` là mẫu, cần sửa cho đúng thư viện trước khi chạy thật.
- Chưa được kiểm thử với máy chủ Zalo thật (chỉ kiểm thử với Zalo giả lập).
