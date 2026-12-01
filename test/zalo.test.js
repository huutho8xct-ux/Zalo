import test from 'node:test';
import assert from 'node:assert/strict';
import { ZaloClient, splitText } from '../src/zalo/client.js';
import { computeSignature, verifySignature } from '../src/zalo/signature.js';
import { Store } from '../src/store.js';
import { fakeZaloFetch, zaloCfg } from './helpers.js';

test('chữ ký webhook', () => {
  const args = { appId: 'APP', rawBody: '{"a":1}', timestamp: '123', oaSecretKey: 'K' };
  const mac = computeSignature(args);
  assert.ok(verifySignature({ ...args, header: `mac=${mac}` }));
  assert.ok(!verifySignature({ ...args, header: 'mac=deadbeef' }));
  assert.ok(!verifySignature({ ...args, rawBody: '{"a":2}', header: `mac=${mac}` }));
});

test('gửi tin: tự lấy access token từ refresh token và lưu token mới', async () => {
  const store = new Store(null);
  const z = fakeZaloFetch();
  const client = new ZaloClient({ config: zaloCfg, store, fetchImpl: z.fetchImpl });
  await client.sendText('U1', 'xin chào');
  const refresh = z.calls[0];
  assert.equal(refresh.url.pathname, '/v4/oa/access_token');
  assert.equal(refresh.opts.headers.secret_key, 'SECRET');
  assert.equal(refresh.opts.body.get('refresh_token'), 'RT0');
  assert.equal(z.calls[1].opts.headers.access_token, 'AT1');
  assert.deepEqual(z.sent()[0], { recipient: { user_id: 'U1' }, message: { text: 'xin chào' } });
  assert.equal(store.getTokens().refreshToken, 'RT1');
  // lần sau dùng lại token, không refresh
  await client.sendText('U1', 'lần 2');
  assert.equal(z.calls.filter((c) => c.url.pathname === '/v4/oa/access_token').length, 1);
});

test('token hết hạn -> refresh rồi gửi lại', async () => {
  const store = new Store(null);
  store.setTokens({ accessToken: 'OLD', refreshToken: 'RT0', expiresAt: Date.now() + 3600e3 });
  const z = fakeZaloFetch({ failFirstWithExpired: true });
  const client = new ZaloClient({ config: zaloCfg, store, fetchImpl: z.fetchImpl });
  await client.sendText('U1', 'hi');
  assert.deepEqual(z.calls.map((c) => c.url.pathname), ['/v3.0/oa/message/cs', '/v4/oa/access_token', '/v3.0/oa/message/cs']);
  assert.equal(z.sent().length, 2);
});

test('chia tin nhắn dài', () => {
  const parts = splitText('a '.repeat(3000), 2000);
  assert.ok(parts.length >= 2);
  assert.ok(parts.every((p) => p.length <= 2000));
});
