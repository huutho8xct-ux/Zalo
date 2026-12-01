import test from 'node:test';
import assert from 'node:assert/strict';
import { Store } from '../src/store.js';
import { ZaloClient } from '../src/zalo/client.js';
import { Engine } from '../src/bot/engine.js';
import { ChatService } from '../src/service.js';
import { createApp } from '../src/app.js';
import { Settings } from '../src/settings.js';
import { computeSignature } from '../src/zalo/signature.js';
import { fakeZaloFetch, zaloCfg, knowledge } from './helpers.js';

const tick = () => new Promise((r) => setTimeout(r, 30));

async function setup({ oaId = '' } = {}) {
  const store = new Store(null);
  const z = fakeZaloFetch();
  const k = knowledge();
  const zcfg = { ...zaloCfg, oaId };
  const zalo = new ZaloClient({ config: zcfg, store, fetchImpl: z.fetchImpl });
  const engine = new Engine({ knowledge: k, libraryName: 'TV' });
  const botCfg = { handoffMinutes: 60, pauseOnLibrarianReply: true, libraryName: 'TV' };
  const service = new ChatService({ store, zalo, engine, config: botCfg, zaloConfig: zcfg });
  const config = { zalo: zcfg, bot: botCfg, ai: { enabled: false }, admin: { user: 'admin', password: 'pw' } };
  const app = createApp({ config, store, service, knowledge: k, settings: new Settings(null), zalo });
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let seq = 0;
  const post = async (event, { badSig = false } = {}) => {
    const body = JSON.stringify({ app_id: 'APP', timestamp: String(Date.now()), ...event });
    const mac = computeSignature({ appId: 'APP', rawBody: body, timestamp: JSON.parse(body).timestamp, oaSecretKey: badSig ? 'x' : 'OAKEY' });
    const res = await fetch(`${base}/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ZEvent-Signature': `mac=${mac}` }, body });
    await tick();
    return res;
  };
  const userText = (text, user = 'U1') => post({ event_name: 'user_send_text', sender: { id: user }, recipient: { id: 'OA' }, message: { text, msg_id: `msg${++seq}` } });
  const auth = { Authorization: `Basic ${Buffer.from('admin:pw').toString('base64')}`, 'Content-Type': 'application/json' };
  return { store, z, server, base, post, userText, auth };
}

test('webhook: trả lời tin nhắn, chặn chữ ký sai, chống trùng', async (t) => {
  const s = await setup();
  t.after(() => s.server.close());

  assert.equal((await s.post({ event_name: 'user_send_text', sender: { id: 'U1' }, message: { text: 'hi', msg_id: 'x' } }, { badSig: true })).status, 401);
  assert.equal(s.z.sent().length, 0);

  const ev = { event_name: 'user_send_text', sender: { id: 'U1' }, recipient: { id: 'OA' }, message: { text: 'mấy giờ mở cửa', msg_id: 'dup1' } };
  assert.equal((await s.post(ev)).status, 200);
  await s.post(ev); // Zalo gửi lại cùng msg_id
  assert.equal(s.z.sent().length, 1);
  assert.match(s.z.sent()[0].message.text, /Giờ phục vụ/);
  const conv = s.store.findConversation('U1');
  assert.equal(conv.name, 'Nguyễn Văn A');
  assert.deepEqual(conv.messages.map((m) => m.by), ['user', 'bot']);
});

test('follow -> gửi lời chào', async (t) => {
  const s = await setup();
  t.after(() => s.server.close());
  await s.post({ event_name: 'follow', oa_id: 'OA', follower: { id: 'U9' } });
  assert.equal(s.z.sent()[0].recipient.user_id, 'U9');
  assert.match(s.z.sent()[0].message.text, /Chào mừng/);
});

test('gặp thủ thư -> bot im lặng, thủ thư trả lời qua trang quản trị, bật lại bot', async (t) => {
  const s = await setup();
  t.after(() => s.server.close());
  await s.userText('gặp thủ thư');
  assert.equal(s.z.sent().length, 1);
  await s.userText('em muốn gia hạn sách Mắt biếc, mã thẻ 123');
  assert.equal(s.z.sent().length, 1, 'bot không tự trả lời khi đã chuyển thủ thư');

  assert.equal((await fetch(`${s.base}/admin/api/conversations`)).status, 401);
  const list = await (await fetch(`${s.base}/admin/api/conversations`, { headers: s.auth })).json();
  assert.equal(list[0].userId, 'U1');
  assert.equal(list[0].mode, 'human');

  const r = await fetch(`${s.base}/admin/api/conversations/U1/reply`, { method: 'POST', headers: s.auth, body: JSON.stringify({ text: 'Đã gia hạn cho bạn đến 20/12.' }) });
  assert.equal(r.status, 200);
  assert.equal(s.z.sent().at(-1).message.text, 'Đã gia hạn cho bạn đến 20/12.');

  // Tin do chính app gửi quay lại qua webhook oa_send_text -> không ghi trùng
  const before = s.store.findConversation('U1').messages.length;
  await s.post({ event_name: 'oa_send_text', sender: { id: 'OA' }, recipient: { id: 'U1' }, message: { text: 'Đã gia hạn cho bạn đến 20/12.', msg_id: `m${s.z.calls.length}` } });
  assert.equal(s.store.findConversation('U1').messages.length, before);

  await fetch(`${s.base}/admin/api/conversations/U1/mode`, { method: 'POST', headers: s.auth, body: JSON.stringify({ mode: 'bot' }) });
  await s.userText('cảm ơn');
  assert.match(s.z.sent().at(-1).message.text, /Không có gì/);
});

test('thủ thư nhắn trực tiếp trên Zalo OA -> tạm dừng bot', async (t) => {
  const s = await setup();
  t.after(() => s.server.close());
  await s.userText('hello');
  await s.post({ event_name: 'oa_send_text', sender: { id: 'OA' }, recipient: { id: 'U1' }, message: { text: 'Chào bạn, mình là thủ thư Lan', msg_id: 'manual1' } });
  const c = s.store.findConversation('U1');
  assert.equal(c.mode, 'human');
  assert.equal(c.messages.at(-1).by, 'librarian');
});

test('chỉ nhận sự kiện của OA đã cấu hình; đổi OA từ trang quản trị', async (t) => {
  const s = await setup({ oaId: '741999531672354976' });
  t.after(() => s.server.close());
  // Sự kiện từ OA khác -> bỏ qua
  await s.post({ event_name: 'user_send_text', sender: { id: 'U1' }, recipient: { id: '999' }, message: { text: 'menu', msg_id: 'o1' } });
  assert.equal(s.z.sent().length, 0);
  await s.post({ event_name: 'user_send_text', sender: { id: 'U1' }, recipient: { id: '741999531672354976' }, message: { text: 'menu', msg_id: 'o2' } });
  assert.equal(s.z.sent().length, 1);

  const get = async () => (await fetch(`${s.base}/admin/api/settings`, { headers: s.auth })).json();
  const before = await get();
  assert.equal(before.oaId, '741999531672354976');
  assert.equal(before.appSecret.set, true);
  assert.ok(!JSON.stringify(before).includes('SECRET'), 'không lộ khoá bí mật');

  const save = (body) => fetch(`${s.base}/admin/api/settings`, { method: 'POST', headers: s.auth, body: JSON.stringify(body) });
  assert.equal((await save({ oaId: '123456789' })).status, 400, 'đổi OA phải kèm refresh token');
  assert.equal((await save({ oaId: 'https://zalo.me/123456789?src=qr', refreshToken: 'NEW_RT', libraryName: 'Thư viện Mới', appSecret: '' })).status, 200);
  const after = await get();
  assert.equal(after.oaId, '123456789');
  assert.equal(after.libraryName, 'Thư viện Mới');
  assert.equal(after.appSecret.set, true, 'ô trống giữ nguyên khoá cũ');
  assert.equal(s.store.getTokens().refreshToken, 'NEW_RT');

  // Sự kiện của OA cũ giờ bị bỏ qua, OA mới được trả lời
  await s.post({ event_name: 'user_send_text', sender: { id: 'U2' }, recipient: { id: '741999531672354976' }, message: { text: 'menu', msg_id: 'o3' } });
  assert.equal(s.z.sent().length, 1);
  await s.post({ event_name: 'follow', oa_id: '123456789', follower: { id: 'U3' } });
  assert.match(s.z.sent().at(-1).message.text, /Thư viện Mới/);

  // Kiểm tra kết nối: token thuộc OA nào
  const r = await (await fetch(`${s.base}/admin/api/settings/test`, { method: 'POST', headers: s.auth })).json();
  assert.equal(r.ok, true);
  assert.equal(r.oa.id, '123456789');
});
