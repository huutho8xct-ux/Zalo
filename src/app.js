import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { verifySignature } from './zalo/signature.js';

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

export function createApp({ config, store, service, knowledge }) {
  const app = express();
  app.disable('x-powered-by');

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
