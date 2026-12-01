// Chạy mỗi lần khởi động bản cài đặt trên máy tính:
// - tạo file .env từ .env.example nếu chưa có
// - tự sinh mật khẩu trang quản trị nếu còn trống
// - in hướng dẫn đăng nhập
import crypto from 'node:crypto';
import fs from 'node:fs';

const ENV = '.env';
if (!fs.existsSync(ENV)) {
  fs.copyFileSync('.env.example', ENV);
  console.log('Đã tạo file cấu hình .env');
}

let text = fs.readFileSync(ENV, 'utf8');
const get = (k) => text.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1]?.trim() || '';
let password = get('ADMIN_PASSWORD');
if (!password) {
  password = crypto.randomBytes(9).toString('base64url');
  text = /^ADMIN_PASSWORD=.*$/m.test(text)
    ? text.replace(/^ADMIN_PASSWORD=.*$/m, `ADMIN_PASSWORD=${password}`)
    : `${text.trimEnd()}\nADMIN_PASSWORD=${password}\n`;
  fs.writeFileSync(ENV, text);
  console.log('Đã tạo mật khẩu trang quản trị (lưu trong file .env).');
}

const port = get('PORT') || '3000';
console.log('');
console.log('==================================================');
console.log(` Trang quản trị: http://localhost:${port}/admin/`);
console.log(` Tên đăng nhập : ${get('ADMIN_USER') || 'admin'}`);
console.log(` Mật khẩu      : ${password}`);
console.log('==================================================');
console.log(' Giữ cửa sổ này mở để bot hoạt động. Đóng cửa sổ = tắt bot.');
console.log('');
