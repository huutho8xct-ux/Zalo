import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Knowledge } from '../src/bot/knowledge.js';

export const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
export const knowledge = () => new Knowledge(dataDir);

/** fetch giả lập Zalo API, ghi lại các request. */
export function fakeZaloFetch({ failFirstWithExpired = false } = {}) {
  const calls = [];
  let n = 0;
  let expiredOnce = failFirstWithExpired;
  const fetchImpl = async (url, opts = {}) => {
    const u = new URL(String(url));
    calls.push({ url: u, opts });
    const json = (b) => ({ status: 200, json: async () => b });
    if (u.pathname === '/v4/oa/access_token') {
      return json({ access_token: `AT${++n}`, refresh_token: `RT${n}`, expires_in: '90000' });
    }
    if (expiredOnce) { expiredOnce = false; return json({ error: -216, message: 'Access token is invalid' }); }
    if (u.pathname === '/v3.0/oa/message/cs') {
      return json({ error: 0, message: 'Success', data: { message_id: `m${calls.length}`, user_id: JSON.parse(opts.body).recipient.user_id } });
    }
    if (u.pathname === '/v2.0/oa/getoa') {
      return json({ error: 0, message: 'Success', data: { oa_id: '123456789', name: 'Thư viện Mới' } });
    }
    if (u.pathname === '/v3.0/oa/user/detail') {
      return json({ error: 0, message: 'Success', data: { display_name: 'Nguyễn Văn A' } });
    }
    return json({ error: -1, message: 'unknown' });
  };
  return { calls, fetchImpl, sent: () => calls.filter((c) => c.url.pathname === '/v3.0/oa/message/cs').map((c) => JSON.parse(c.opts.body)) };
}

export const zaloCfg = {
  appId: 'APP', appSecret: 'SECRET', oaSecretKey: 'OAKEY', accessToken: '', refreshToken: 'RT0',
  verifySignature: true, apiBase: 'https://openapi.zalo.me', oauthBase: 'https://oauth.zaloapp.com',
};
