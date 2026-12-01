import { loadConfig } from './config.js';
import { Store } from './store.js';
import { ZaloClient } from './zalo/client.js';
import { Knowledge } from './bot/knowledge.js';
import { AiResponder } from './bot/ai.js';
import { Engine } from './bot/engine.js';
import { ChatService } from './service.js';
import { createApp } from './app.js';
import { Settings } from './settings.js';

const config = loadConfig();
const settings = new Settings(config.settingsFile);
settings.applyTo(config);
const store = new Store(config.storeFile);
const knowledge = new Knowledge(config.dataDir);
const ai = config.ai.enabled ? new AiResponder({ config: config.ai, knowledge }) : null;
const engine = new Engine({ knowledge, ai, libraryName: config.bot.libraryName });
const zalo = new ZaloClient({ config: config.zalo, store });
const service = new ChatService({ store, zalo, engine, config: config.bot, zaloConfig: config.zalo });
const app = createApp({ config, store, service, knowledge, settings, zalo });

const missing = ['appId', 'appSecret', 'oaSecretKey'].filter((k) => !config.zalo[k]);
if (missing.length) console.warn(`[config] Thiếu cấu hình Zalo: ${missing.join(', ')} (xem .env.example)`);
if (!store.getTokens().refreshToken) console.warn('[config] Chưa có ZALO_REFRESH_TOKEN: bot sẽ không gửi được tin.');

app.listen(config.port, () => {
  console.log(`📚 ${config.bot.libraryName} (OA ${config.zalo.oaId || 'chưa đặt ZALO_OA_ID'})`);
  console.log(`   Cổng:      ${config.port}`);
  console.log(`   Webhook:   POST /webhook`);
  console.log(`   Quản trị:  ${config.admin.password ? '/admin' : '(tắt - đặt ADMIN_PASSWORD để bật)'}`);
  console.log(`   AI Claude: ${config.ai.enabled ? `bật (${config.ai.model})` : 'tắt'}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => { store.saveNow(); process.exit(0); });
}
