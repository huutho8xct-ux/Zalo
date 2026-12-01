import fs from 'node:fs';
import path from 'node:path';

// Nạp file .env nếu có (Node >= 20.12 hỗ trợ sẵn process.loadEnvFile).
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const env = process.env;
const int = (v, d) => (v === undefined || v === '' ? d : Number.parseInt(v, 10));
const bool = (v, d) => (v === undefined || v === '' ? d : ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase()));

export function loadConfig(overrides = {}) {
  return {
    port: int(env.PORT, 3000),
    dataDir: path.resolve(env.DATA_DIR || 'data'),
    storeFile: path.resolve(env.STORE_FILE || 'storage/db.json'),
    settingsFile: path.resolve(env.SETTINGS_FILE || 'storage/settings.json'),

    zalo: {
      // ID của OA được phép kết nối. Sự kiện webhook từ OA khác sẽ bị bỏ qua.
      oaId: env.ZALO_OA_ID || '',
      appId: env.ZALO_APP_ID || '',
      appSecret: env.ZALO_APP_SECRET || '',
      oaSecretKey: env.ZALO_OA_SECRET_KEY || '',
      accessToken: env.ZALO_ACCESS_TOKEN || '',
      refreshToken: env.ZALO_REFRESH_TOKEN || '',
      verifySignature: bool(env.ZALO_VERIFY_SIGNATURE, true),
      apiBase: env.ZALO_API_BASE || 'https://openapi.zalo.me',
      oauthBase: env.ZALO_OAUTH_BASE || 'https://oauth.zaloapp.com',
    },

    bot: {
      libraryName: env.LIBRARY_NAME || 'Thư viện TP. Cần Thơ',
      handoffMinutes: int(env.HANDOFF_MINUTES, 120),
      // Khi thủ thư trả lời trực tiếp trong trang quản lý OA, tạm dừng bot.
      pauseOnLibrarianReply: bool(env.PAUSE_BOT_ON_LIBRARIAN_REPLY, true),
    },

    ai: {
      enabled: Boolean(env.ANTHROPIC_API_KEY) && bool(env.AI_ENABLED, true),
      model: env.AI_MODEL || 'claude-opus-5-5',
      effort: env.AI_EFFORT || 'low',
      historyMessages: int(env.AI_HISTORY_MESSAGES, 10),
    },

    admin: {
      user: env.ADMIN_USER || 'admin',
      password: env.ADMIN_PASSWORD || '',
    },
    ...overrides,
  };
}
