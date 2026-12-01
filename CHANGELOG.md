# Nhật ký thay đổi

## [1.2.0] - 2026-12-01

### Thêm
- **Bản cài đặt trên máy tính**, kèm sẵn Node.js 22:
  - Bộ cài Windows (`ThuVienZaloOA-Setup-1.2.0-windows-x64.exe`): cài không cần quyền quản trị, có lối tắt Menu Start/Desktop, tuỳ chọn tự khởi động cùng Windows, gỡ cài đặt sạch (hỏi trước khi xoá dữ liệu).
  - Bản chạy ngay không cần cài cho Windows (.zip), macOS (Apple M / Intel) và Linux (.tar.gz).
- Lần chạy đầu tự tạo `.env`, sinh mật khẩu trang quản trị và mở trình duyệt tới trang quản trị.
- Cài đè bản mới giữ nguyên cấu hình, dữ liệu FAQ/sách đã sửa và lịch sử hội thoại.
- Script `scripts/build-release.sh` và workflow GitHub Actions tự đóng gói, đính kèm vào Release.

## [1.1.0] - 2026-12-01

### Thêm
- Kết nối sẵn với OA **Thư Viện TP. Cần Thơ** (OA ID `741999531672354976`); tên thư viện mặc định là "Thư viện TP. Cần Thơ".
- Mục **Kết nối OA** trong trang `/admin`: đổi OA ID, App ID, khoá bí mật, refresh token, tên thư viện mà không cần sửa `.env` hay khởi động lại; nút **Kiểm tra kết nối** xác nhận token thuộc đúng OA.
- Chỉ xử lý sự kiện webhook của OA đã cấu hình, bỏ qua sự kiện từ OA khác.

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
