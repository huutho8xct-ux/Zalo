import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { verifySignature } from './zalo/signature.js';
import { ZALO_FIELDS, publicView } from './settings.js';

const here = path.dirname(fileURLToPath(import.meta.url));

function basicAuth({ user, password }) {
  const expected = Buffer.from(`${user}:${password}`);
  return (req, res, next) => {
    const [scheme, encoded] = (req.headers.authorization || '').split(' ');
    const given = scheme === 'Basic' && encoded ? Buffer.from(encoded, 'base64') : Buffer.alloc(0);
    if (given.length === expected.length && crypto.timingSafeEqual(given, expected)) return next();
    res.set('WWW-Authenticate', 'Basic realm="Thu vien - Quan tri", charset="UTF-8"').status(401).send('Cần đăng nhập');
  };
}

export function createApp({ config, store, service, knowledge, settings = null, zalo = null }) {
  const app = express();
  app.disable('x-powered-by');
  // Chạy sau Nginx/Cloudflare: lấy đúng https và tên miền cho Webhook URL hiển thị.
  app.set('trust proxy', 1);

  // Giữ nguyên body gốc để kiểm tra chữ ký webhook.
  app.use(express.json({ limit: '1mb', verify: (req, _res, buf) => { req.rawBody = buf.toString('utf8'); } }));

  // File xác thực domain của Zalo (zalo_verifier....html) đặt trong thư mục public/.
  app.use(express.static(path.join(here, '..', 'public'), { index: false }));

  app.get('/health', (_req, res) => res.json({ ok: true, ai: config.ai.enabled }));

  // ---------------- Webhook Zalo OA ----------------
  app.post('/webhook', (req, res) => {
    const event = req.body || {};
    if (config.zalo.verifySignature) {
      const ok = verifySignature({
        header: req.get('X-ZEvent-Signature'),
        appId: event.app_id ?? config.zalo.appId,
        rawBody: req.rawBody || '',
        timestamp: event.timestamp ?? '',
        oaSecretKey: config.zalo.oaSecretKey,
      });
      if (!ok) {
        console.warn('[webhook] Sai chữ ký, bỏ qua sự kiện.');
        return res.status(401).json({ error: 'invalid signature' });
      }
    }
    // Zalo yêu cầu phản hồi nhanh: trả 200 ngay rồi xử lý nền.
    res.status(200).json({ received: true });
    service.handleEvent(event).catch((err) => {
      console.error(`[webhook] Lỗi xử lý ${event.event_name}:`, err.message);
    });
  });

  // ---------------- Trang quản trị cho thủ thư ----------------
  if (config.admin.password) {
    const admin = express.Router();
    admin.use(basicAuth(config.admin));
    admin.get('/', (_req, res) => res.sendFile(path.join(here, 'admin', 'index.html')));
    admin.get('/api/conversations', (_req, res) => res.json(store.listConversations()));
    admin.get('/api/conversations/:id', (req, res) => {
      const c = store.findConversation(req.params.id);
      if (!c) return res.status(404).json({ error: 'not found' });
      store.update(c.userId, { unread: 0 });
      res.json(c);
    });
    admin.post('/api/conversations/:id/reply', async (req, res) => {
      const text = String(req.body?.text || '').trim();
      if (!text) return res.status(400).json({ error: 'Nội dung trống' });
      if (!store.findConversation(req.params.id)) return res.status(404).json({ error: 'not found' });
      try {
        await service.librarianReply(req.params.id, text);
        res.json({ ok: true });
      } catch (err) {
        res.status(502).json({ error: err.message });
      }
    });
    admin.post('/api/conversations/:id/mode', (req, res) => {
      const mode = req.body?.mode === 'human' ? 'human' : 'bot';
      if (!store.findConversation(req.params.id)) return res.status(404).json({ error: 'not found' });
      service.setMode(req.params.id, mode);
      res.json({ ok: true, mode });
    });
    // ---- Cài đặt kết nối OA (đổi OA khi có nhu cầu) ----
    admin.get('/api/settings', (req, res) => {
      res.json({ ...publicView(config, store.getTokens()), webhookUrl: `${req.protocol}://${req.get('host')}/webhook` });
    });
    admin.post('/api/settings', (req, res) => {
      const b = req.body || {};
      const patch = {};
      for (const k of [...ZALO_FIELDS, 'libraryName']) {
        // Ô để trống = giữ nguyên giá trị cũ (khoá bí mật không bao giờ hiển thị lại).
        if (typeof b[k] === 'string' && b[k].trim()) patch[k] = b[k].trim();
      }
      // Cho phép dán cả link "https://zalo.me/<OA ID>" (link trong mã QR của OA).
      if (patch.oaId) patch.oaId = patch.oaId.match(/zalo\.me\/(\d{5,25})/)?.[1] || patch.oaId;
      if (patch.oaId && !/^\d{5,25}$/.test(patch.oaId)) return res.status(400).json({ error: 'OA ID phải là dãy số (lấy từ link zalo.me/<OA ID>)' });
      const oaChanged = patch.oaId && patch.oaId !== config.zalo.oaId;
      const newRefresh = typeof b.refreshToken === 'string' ? b.refreshToken.trim() : '';
      if (oaChanged && !newRefresh) return res.status(400).json({ error: 'Đổi sang OA khác cần nhập refresh token của OA mới' });
      if (settings) settings.save(patch);
      for (const k of ZALO_FIELDS) if (patch[k]) config.zalo[k] = patch[k];
      if (patch.libraryName) {
        config.bot.libraryName = patch.libraryName;
        service.engine.libraryName = patch.libraryName;
      }
      if (newRefresh && zalo) zalo.resetTokens({ refreshToken: newRefresh });
      res.json({ ok: true, settings: publicView(config, store.getTokens()) });
    });
    admin.post('/api/settings/test', async (_req, res) => {
      if (!zalo) return res.status(500).json({ error: 'Chưa khởi tạo Zalo client' });
      try {
        const info = await zalo.getOaInfo();
        const match = !config.zalo.oaId || String(info.oa_id) === String(config.zalo.oaId);
        res.json({ ok: match, oa: { id: info.oa_id, name: info.name, avatar: info.avatar }, expected: config.zalo.oaId,
          message: match ? `Kết nối thành công với OA "${info.name}".` : `Token đang thuộc OA "${info.name}" (${info.oa_id}), khác OA đã cấu hình (${config.zalo.oaId}).` });
      } catch (err) {
        res.status(502).json({ ok: false, error: err.message });
      }
    });
    admin.post('/api/reload', (_req, res) => { knowledge.reload(); res.json({ ok: true }); });
    admin.post('/api/test', async (req, res) => {
      // Thử bot mà không gửi Zalo.
      const r = await service.engine.respond(String(req.body?.text || ''), { history: [{ by: 'user', text: String(req.body?.text || '') }] });
      res.json(r);
    });
    app.use('/admin', admin);
  }

  return app;
}
