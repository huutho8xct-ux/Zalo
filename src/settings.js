import fs from 'node:fs';
import path from 'node:path';

/** Các trường kết nối OA có thể đổi từ trang quản trị (ghi đè giá trị trong .env). */
export const ZALO_FIELDS = ['oaId', 'appId', 'appSecret', 'oaSecretKey'];
const SECRET_FIELDS = new Set(['appSecret', 'oaSecretKey']);

/**
 * Lưu cài đặt kết nối trong storage/settings.json để thủ thư đổi OA
 * (hoặc cập nhật khoá bí mật) mà không phải sửa .env hay khởi động lại.
 */
export class Settings {
  constructor(file) {
    this.file = file;
    this.data = {};
    if (file && fs.existsSync(file)) {
      try { this.data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) {
        console.error(`[settings] Không đọc được ${file}:`, err.message);
      }
    }
  }

  /** Áp cài đặt đã lưu lên config đang chạy (sửa trực tiếp object để mọi module thấy ngay). */
  applyTo(config) {
    for (const k of ZALO_FIELDS) if (this.data[k]) config.zalo[k] = this.data[k];
    if (this.data.libraryName) config.bot.libraryName = this.data.libraryName;
  }

  save(patch) {
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      this.data[k] = v;
    }
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.data, null, 2), { mode: 0o600 });
  }
}

/** Thông tin hiển thị cho trang quản trị: không bao giờ trả khoá bí mật ra ngoài. */
export function publicView(config, tokens) {
  const z = config.zalo;
  const out = { libraryName: config.bot.libraryName };
  for (const k of ZALO_FIELDS) {
    out[k] = SECRET_FIELDS.has(k) ? { set: Boolean(z[k]), hint: z[k] ? `••••${String(z[k]).slice(-4)}` : '' } : z[k];
  }
  out.hasRefreshToken = Boolean(tokens.refreshToken);
  out.tokenExpiresAt = tokens.expiresAt || null;
  return out;
}
