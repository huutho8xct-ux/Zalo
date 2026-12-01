// Mã lỗi Zalo báo access token không hợp lệ / hết hạn.
const TOKEN_ERRORS = new Set([-216, -124, -220]);
const ZALO_TEXT_LIMIT = 2000;

export class ZaloApiError extends Error {
  constructor(message, code, body) {
    super(message);
    this.name = 'ZaloApiError';
    this.code = code;
    this.body = body;
  }
}

/**
 * Client tối giản cho Zalo OA Open API v3.
 * - Tự làm mới access token bằng refresh token (refresh token chỉ dùng 1 lần,
 *   nên token mới luôn được lưu lại vào store).
 */
export class ZaloClient {
  constructor({ config, store, fetchImpl = globalThis.fetch }) {
    this.cfg = config;
    this.store = store;
    this.fetch = fetchImpl;
    this.refreshing = null;
    this.sentIds = new Set();

    const saved = store.getTokens();
    if (!saved.refreshToken && (config.refreshToken || config.accessToken)) {
      store.setTokens({
        accessToken: config.accessToken,
        refreshToken: config.refreshToken,
        // Không biết hạn của token nhập tay -> coi như còn hạn, gặp lỗi sẽ refresh.
        expiresAt: config.accessToken ? Date.now() + 60 * 60 * 1000 : 0,
      });
    }
  }

  async getAccessToken() {
    const t = this.store.getTokens();
    if (t.accessToken && t.expiresAt && Date.now() < t.expiresAt - 5 * 60 * 1000) {
      return t.accessToken;
    }
    return this.refreshAccessToken();
  }

  async refreshAccessToken() {
    if (this.refreshing) return this.refreshing;
    this.refreshing = (async () => {
      const { refreshToken } = this.store.getTokens();
      if (!refreshToken) throw new ZaloApiError('Chưa cấu hình ZALO_REFRESH_TOKEN', 'NO_REFRESH_TOKEN');
      const res = await this.fetch(`${this.cfg.oauthBase}/v4/oa/access_token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          secret_key: this.cfg.appSecret,
        },
        body: new URLSearchParams({
          refresh_token: refreshToken,
          app_id: this.cfg.appId,
          grant_type: 'refresh_token',
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!body.access_token) {
        throw new ZaloApiError(`Làm mới token thất bại: ${body.error_description || body.message || res.status}`, body.error, body);
      }
      const tokens = {
        accessToken: body.access_token,
        refreshToken: body.refresh_token || refreshToken,
        expiresAt: Date.now() + Number(body.expires_in || 3600) * 1000,
      };
      this.store.setTokens(tokens);
      console.log('[zalo] Đã làm mới access token.');
      return tokens.accessToken;
    })();
    try {
      return await this.refreshing;
    } finally {
      this.refreshing = null;
    }
  }

  async request(method, pathname, { query, json } = {}, retried = false) {
    const token = await this.getAccessToken();
    const url = new URL(pathname, this.cfg.apiBase);
    if (query) for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
    const res = await this.fetch(url, {
      method,
      headers: { access_token: token, ...(json ? { 'Content-Type': 'application/json' } : {}) },
      body: json ? JSON.stringify(json) : undefined,
    });
    const body = await res.json().catch(() => ({}));
    if (body.error && body.error !== 0) {
      if (TOKEN_ERRORS.has(body.error) && !retried) {
        await this.refreshAccessToken();
        return this.request(method, pathname, { query, json }, true);
      }
      throw new ZaloApiError(`Zalo API lỗi ${body.error}: ${body.message}`, body.error, body);
    }
    return body;
  }

  /** Gửi tin nhắn tư vấn (customer service) dạng văn bản. Tự chia nhỏ tin dài. */
  async sendText(userId, text) {
    const results = [];
    for (const chunk of splitText(text, ZALO_TEXT_LIMIT)) {
      const body = await this.request('POST', '/v3.0/oa/message/cs', {
        json: { recipient: { user_id: userId }, message: { text: chunk } },
      });
      if (body.data?.message_id) this.rememberSent(body.data.message_id);
      results.push(body.data);
    }
    return results;
  }

  /** Lấy thông tin người quan tâm (tên hiển thị). */
  async getUserProfile(userId) {
    const body = await this.request('GET', '/v3.0/oa/user/detail', {
      query: { data: JSON.stringify({ user_id: userId }) },
    });
    return body.data || {};
  }

  /** Thông tin OA mà access token hiện tại thuộc về (dùng để kiểm tra kết nối). */
  async getOaInfo() {
    const body = await this.request('GET', '/v2.0/oa/getoa');
    return body.data || {};
  }

  /** Dùng khi đổi sang OA/ứng dụng khác: bỏ token cũ, dùng refresh token mới. */
  resetTokens({ refreshToken = '', accessToken = '' } = {}) {
    this.store.setTokens({
      accessToken,
      refreshToken,
      expiresAt: accessToken ? Date.now() + 60 * 60 * 1000 : 0,
    });
  }

  rememberSent(id) {
    this.sentIds.add(String(id));
    if (this.sentIds.size > 1000) this.sentIds.delete(this.sentIds.values().next().value);
  }

  /** Tin "oa_send_text" có phải do chính app này gửi không (để phân biệt với thủ thư). */
  isOwnMessage(id) { return this.sentIds.has(String(id)); }
}

export function splitText(text, limit) {
  const s = String(text);
  if (s.length <= limit) return [s];
  const parts = [];
  let rest = s;
  while (rest.length > limit) {
    let cut = rest.lastIndexOf('\n', limit);
    if (cut < limit * 0.5) cut = rest.lastIndexOf(' ', limit);
    if (cut < limit * 0.5) cut = limit;
    parts.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) parts.push(rest);
  return parts;
}
