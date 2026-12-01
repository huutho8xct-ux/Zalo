# Chatbot Zalo OA cho thư viện

Ứng dụng kết nối với **Zalo Official Account (OA)** của thư viện để tự động trả lời tin nhắn của bạn đọc, và cho thủ thư trả lời trực tiếp khi cần.

## Tính năng

| | |
|---|---|
| 🤖 **Tự động trả lời** | Câu hỏi thường gặp (giờ mở cửa, làm thẻ, mượn/trả, tiền phạt, wifi…). Hiểu cả câu có dấu lẫn không dấu. |
| 📋 **Menu số** | Bạn đọc nhắn `menu`, `1`, `2`… để chọn nhanh. Người mới quan tâm OA nhận lời chào kèm menu. |
| 🔎 **Tra cứu sách** | Nhắn `tìm <tên sách / tác giả / chủ đề>` → trả về vị trí kệ, mã sách, số cuốn còn lại. |
| 🙋 **Chuyển thủ thư** | Bạn đọc nhắn `gặp thủ thư` → bot tạm im lặng để thủ thư trả lời (mặc định 120 phút rồi tự bật lại). |
| 🖥️ **Trang quản trị** `/admin` | Thủ thư xem mọi hội thoại, trả lời bạn đọc, bật/tắt bot cho từng người. |
| ✨ **Trợ lý AI (tuỳ chọn)** | Có `ANTHROPIC_API_KEY` thì câu hỏi ngoài FAQ được Claude trả lời, **chỉ dựa trên** thông tin thư viện trong `data/`. |

Khi thủ thư nhắn trực tiếp trong trang quản lý Zalo OA (oa.zalo.me), bot cũng tự nhận ra và tạm dừng cho hội thoại đó.

**Thứ tự xử lý một tin nhắn:** lệnh (menu / tìm / gặp thủ thư) → FAQ → AI (nếu bật) → câu mặc định kèm menu.

## OA đang kết nối

| | |
|---|---|
| Tên OA | **Thư Viện TP. Cần Thơ** |
| OA ID | `741999531672354976` |
| Link quan tâm | <https://zalo.me/741999531672354976> |

OA ID được đặt sẵn trong `.env.example` (`ZALO_OA_ID`). Ứng dụng **chỉ xử lý sự kiện của OA này**; sự kiện từ OA khác gửi tới webhook sẽ bị bỏ qua.

### Đổi sang OA khác khi có nhu cầu

Không cần sửa mã hay khởi động lại:

1. Vào `/admin` → **Kết nối OA**.
2. Nhập OA ID mới (hoặc dán link `zalo.me/…` lấy từ mã QR của OA), cùng **refresh token của OA mới** (lấy bằng `scripts/get-token.js`). Nếu OA mới dùng ứng dụng Zalo khác thì nhập cả App ID, App Secret, OA Secret Key.
3. Bấm **Lưu** rồi **Kiểm tra kết nối**: ứng dụng gọi Zalo để xác nhận token thuộc đúng OA vừa nhập.
4. Trên developers.zalo.me, trỏ webhook của OA mới về `https://<domain>/webhook`.

Cài đặt này lưu trong `storage/settings.json` (ưu tiên hơn `.env`). Ô khoá bí mật để trống nghĩa là giữ nguyên giá trị cũ; trang quản trị không bao giờ hiển thị lại khoá bí mật.

## Cài đặt trên máy tính (không cần biết lập trình)

Tải bản phù hợp trong mục **Releases** của repo. Mọi bản đều **kèm sẵn Node.js**, không phải cài thêm gì.

| Máy | Tệp | Cách dùng |
|---|---|---|
| Windows 10/11 | `ThuVienZaloOA-Setup-<phiên bản>-windows-x64.exe` | Bấm đúp để cài. Không cần quyền quản trị. |
| Windows (không cài) | `ThuVienZaloOA-<phiên bản>-windows-x64.zip` | Giải nén, bấm đúp `start.bat`. |
| macOS | `…-macos-arm64.tar.gz` (chip Apple M) / `…-macos-x64.tar.gz` (Intel) | Giải nén, bấm đúp `start.command`. |
| Linux | `…-linux-x64.tar.gz` | Giải nén, chạy `./start.sh`. |

**Sau khi cài trên Windows:**
- Menu Start → *Bot Zalo OA Thư viện TP. Cần Thơ* có các mục: **Khởi động Bot Zalo**, **Trang quản trị**, **Sửa cấu hình (.env)**, **Thư mục dữ liệu FAQ - sách**, **Gỡ cài đặt**.
- Lần chạy đầu, bot tự tạo file cấu hình và **mật khẩu trang quản trị** (hiện trong cửa sổ đen và lưu trong `.env`), rồi tự mở trình duyệt tới `http://localhost:3000/admin/`.
- Vào **Kết nối OA** để nhập App ID, khoá bí mật, refresh token như hướng dẫn bên dưới.
- Giữ cửa sổ bot mở; đóng cửa sổ là tắt bot. Khi cài có tuỳ chọn **Tự khởi động bot khi mở máy**.
- Cài bản mới đè lên bản cũ: cấu hình, FAQ/danh mục sách đã sửa và lịch sử hội thoại được giữ nguyên.
- Windows có thể cảnh báo *"Windows đã bảo vệ máy tính của bạn"* vì bộ cài chưa được ký số: bấm **Thông tin thêm → Vẫn chạy**.

**Quan trọng – cho Zalo gọi được tới máy tính:** Zalo cần gửi tin nhắn tới một địa chỉ **HTTPS công khai**, nên máy tính chạy bot phải:
1. Bật liên tục (bot tắt thì bạn đọc không nhận được trả lời tự động).
2. Có đường hầm ra Internet với **tên miền cố định**, ví dụ [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) (miễn phí, cần một tên miền) trỏ tới `http://localhost:3000`, hoặc ngrok với tên miền tĩnh. Sau đó khai báo webhook `https://<tên-miền>/webhook` trên developers.zalo.me.

Nếu thư viện có máy chủ/VPS, nên chạy trên máy chủ (xem *Cài đặt cho lập trình viên* và Docker bên dưới) để ổn định hơn.

**Đóng gói lại bản cài:** `./scripts/build-release.sh` (cần `nsis`). Khi Publish một Release trên GitHub, workflow `.github/workflows/release.yml` tự build và đính kèm các tệp trên.

## Cài đặt cho lập trình viên

Yêu cầu: Node.js ≥ 20.12.

```bash
npm install
cp .env.example .env    # rồi điền các giá trị
npm start               # chạy tại cổng 3000
npm test                # chạy bộ kiểm thử
```

Hoặc bằng Docker:

```bash
docker build -t zalo-thu-vien .
docker run -d --env-file .env -p 3000:3000 -v $(pwd)/storage:/app/storage zalo-thu-vien
```

Ứng dụng cần một **địa chỉ HTTPS công khai** để Zalo gửi webhook (VPS + Nginx, Render, Railway, Fly.io…; khi thử nghiệm có thể dùng `ngrok http 3000` hoặc `cloudflared tunnel`).

## Kết nối với Zalo Official Account

1. **Tạo ứng dụng**: vào <https://developers.zalo.me> → *Tạo ứng dụng mới*. Ghi lại **App ID** và **Khóa bí mật của ứng dụng** → `ZALO_APP_ID`, `ZALO_APP_SECRET`.
2. **Liên kết OA**: trong ứng dụng, mục *Official Account* → liên kết với OA của thư viện (tài khoản đăng nhập phải là quản trị viên OA). Bật các quyền gửi tin nhắn và lấy thông tin người quan tâm.
3. **Xác thực domain**: mục *Xác thực domain* → tải file `zalo_verifier....html` → bỏ vào thư mục `public/` của ứng dụng, khởi động lại, rồi bấm *Xác thực*.
4. **Webhook**:
   - URL: `https://<domain-của-bạn>/webhook`
   - Copy **OA Secret Key** → `ZALO_OA_SECRET_KEY` (dùng để kiểm tra chữ ký, chặn request giả mạo).
   - Bật các sự kiện: `user_send_text`, `follow`, `oa_send_text`, và (tuỳ chọn) `user_send_image`, `user_send_file`, `user_send_sticker`.
5. **Lấy token lần đầu** (chỉ làm một lần):
   - Trong cài đặt ứng dụng, khai báo *Callback URL* (ví dụ `https://<domain>/callback` – trang này không cần tồn tại, chỉ để lấy `code` trên thanh địa chỉ).
   - `node scripts/get-token.js url https://<domain>/callback` → mở link, cấp quyền.
   - Copy giá trị `code` trên thanh địa chỉ → `node scripts/get-token.js code <code>`.
   - Dán `ZALO_ACCESS_TOKEN`, `ZALO_REFRESH_TOKEN` vào `.env`.

   Cách khác: dùng công cụ *API Explorer* trên developers.zalo.me để lấy token cho OA.

Sau đó ứng dụng **tự làm mới token**: access token sống ~25 giờ; refresh token chỉ dùng được một lần nên token mới được lưu ngay vào `storage/db.json`. Hãy giữ thư mục `storage/` lâu dài (mount volume khi dùng Docker). Nếu ứng dụng ngừng chạy quá 3 tháng, refresh token hết hạn và phải lấy lại ở bước 5.

> **Lưu ý của Zalo:** tin nhắn tư vấn (`/v3.0/oa/message/cs`) chỉ gửi được cho người đã nhắn OA trong khoảng thời gian cho phép gần đây, và hạn mức tuỳ gói OA. Bot luôn trả lời ngay sau tin bạn đọc nên không bị ảnh hưởng; nhưng thủ thư nên trả lời sớm các yêu cầu chuyển tiếp.

## Tuỳ chỉnh nội dung cho thư viện của bạn

Tất cả nội dung nằm trong thư mục `data/` – sửa xong bấm **Nạp lại dữ liệu** trên trang `/admin` (không cần khởi động lại):

- `data/faq.json`
  - `messages`: lời chào, câu chuyển thủ thư, câu mặc định… (`{library}` sẽ thay bằng `LIBRARY_NAME`).
  - `menu`: các mục menu số. Mỗi mục trỏ tới một FAQ (`"faq": "<id>"`) hoặc hành động `handoff` / `search_help`.
  - `items`: câu hỏi thường gặp. `keywords` viết **không dấu, chữ thường** (ví dụ `"gio mo cua"`); câu khớp nhiều từ khoá hơn sẽ thắng.
- `data/books.json`: danh mục sách để tra cứu (`id`, `title`, `author`, `category`, `year`, `location`, `total`, `available`, `tags`). Có thể xuất từ phần mềm quản lý thư viện (Koha, Vebrary, Libol…) ra JSON theo định dạng này, hoặc thay `Knowledge.searchBooks()` trong `src/bot/knowledge.js` bằng lời gọi API/OPAC của hệ thống hiện có.
- `data/library.md`: mô tả chi tiết về thư viện cho trợ lý AI.

⚠️ Dữ liệu mẫu (giờ mở cửa, lệ phí, địa chỉ…) là **ví dụ** – hãy sửa cho đúng trước khi chạy thật.

## Trợ lý AI (Claude) – tuỳ chọn

Đặt `ANTHROPIC_API_KEY` trong `.env` để bật. Mặc định dùng model `claude-opus-5-5` với mức `effort` `low` (nhanh, tiết kiệm cho hội thoại ngắn); đổi bằng `AI_MODEL`, `AI_EFFORT`.

- AI chỉ được gọi khi tin nhắn **không** khớp lệnh hay FAQ nào, nên phần lớn câu hỏi không tốn phí.
- Lời nhắc hệ thống yêu cầu AI chỉ trả lời dựa trên `library.md` + FAQ, không bịa thông tin cá nhân của bạn đọc, và hướng dẫn "gặp thủ thư" khi không biết.
- Bật sẵn cơ chế dự phòng phía máy chủ (`fallbacks: "default"`): nếu bộ lọc an toàn từ chối, API tự chạy lại trên model dự phòng. Nếu vẫn lỗi, bot trả câu mặc định kèm menu.

## Cấu trúc mã nguồn

```
src/
  server.js          khởi động ứng dụng
  app.js             Express: /webhook, /admin, /health
  service.js         xử lý sự kiện Zalo, chế độ thủ thư
  store.js           lưu hội thoại + token (file JSON trong storage/)
  settings.js        cài đặt kết nối OA đổi được từ trang quản trị
  zalo/client.js     gọi Zalo OA API v3, tự làm mới token
  zalo/signature.js  kiểm tra chữ ký X-ZEvent-Signature
  bot/engine.js      quyết định câu trả lời
  bot/knowledge.js   FAQ + tra cứu sách
  bot/ai.js          trả lời bằng Claude
  admin/index.html   giao diện thủ thư
data/                nội dung của thư viện
scripts/get-token.js lấy token Zalo lần đầu
test/                kiểm thử (Zalo và Claude được giả lập)
```

## Bảo mật

- Luôn để `ZALO_VERIFY_SIGNATURE=true` khi chạy thật.
- Đặt `ADMIN_PASSWORD` mạnh; trang `/admin` chỉ bật khi có mật khẩu và nên chạy sau HTTPS.
- Không commit file `.env` và thư mục `storage/` (đã có trong `.gitignore`).
