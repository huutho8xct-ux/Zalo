// Lấy access token + refresh token lần đầu cho Zalo OA (OAuth v4 + PKCE).
//
// Bước 1:  node scripts/get-token.js url  <redirect_uri>
//          -> mở link in ra, đăng nhập bằng tài khoản quản trị OA, bấm "Cho phép".
//          Zalo chuyển hướng tới redirect_uri?code=...&oa_id=...
// Bước 2:  node scripts/get-token.js code <code>
//          -> in ra ZALO_ACCESS_TOKEN và ZALO_REFRESH_TOKEN để dán vào .env
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from '../src/config.js';

const { zalo } = loadConfig();
const verifierFile = path.resolve('storage/.pkce_verifier');
const [cmd, arg] = process.argv.slice(2);

if (!zalo.appId || !zalo.appSecret) {
  console.error('Cần đặt ZALO_APP_ID và ZALO_APP_SECRET trong .env trước.');
  process.exit(1);
}

if (cmd === 'url' && arg) {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  fs.mkdirSync(path.dirname(verifierFile), { recursive: true });
  fs.writeFileSync(verifierFile, verifier, { mode: 0o600 });
  const u = new URL(`${zalo.oauthBase}/v4/oa/permission`);
  u.search = new URLSearchParams({ app_id: zalo.appId, redirect_uri: arg, code_challenge: challenge, state: crypto.randomBytes(8).toString('hex') });
  console.log('Mở link sau trong trình duyệt và cấp quyền cho ứng dụng:\n');
  console.log(u.toString());
} else if (cmd === 'code' && arg) {
  const verifier = fs.readFileSync(verifierFile, 'utf8');
  const res = await fetch(`${zalo.oauthBase}/v4/oa/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', secret_key: zalo.appSecret },
    body: new URLSearchParams({ code: arg, app_id: zalo.appId, grant_type: 'authorization_code', code_verifier: verifier }),
  });
  const body = await res.json();
  if (!body.access_token) {
    console.error('Lỗi:', body);
    process.exit(1);
  }
  fs.rmSync(verifierFile, { force: true });
  console.log('Dán vào file .env:\n');
  console.log(`ZALO_ACCESS_TOKEN=${body.access_token}`);
  console.log(`ZALO_REFRESH_TOKEN=${body.refresh_token}`);
} else {
  console.log('Cách dùng:\n  node scripts/get-token.js url <redirect_uri>\n  node scripts/get-token.js code <code>');
}
