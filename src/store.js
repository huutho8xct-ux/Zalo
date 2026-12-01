import fs from 'node:fs';
import path from 'node:path';

const MAX_MESSAGES_PER_CONVERSATION = 200;
const MAX_SEEN_IDS = 2000;

/**
 * Kho dữ liệu đơn giản lưu trong một file JSON: token Zalo, hội thoại,
 * danh sách msg_id đã xử lý (chống xử lý trùng khi Zalo gửi lại webhook).
 * Đủ dùng cho một thư viện; khi lưu lượng lớn có thể thay bằng SQLite/Postgres.
 */
export class Store {
  constructor(file) {
    this.file = file;
    this.data = { tokens: {}, conversations: {}, seen: [] };
    this.saveTimer = null;
    if (file && fs.existsSync(file)) {
      try {
        this.data = { ...this.data, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
      } catch (err) {
        console.error(`[store] Không đọc được ${file}:`, err.message);
      }
    }
    this.seenSet = new Set(this.data.seen);
  }

  // ---- Token ----
  getTokens() { return this.data.tokens; }
  setTokens(tokens) { this.data.tokens = { ...this.data.tokens, ...tokens }; this.saveNow(); }

  // ---- Chống trùng ----
  markSeen(id) {
    if (!id) return false;
    if (this.seenSet.has(id)) return true;
    this.seenSet.add(id);
    this.data.seen.push(id);
    if (this.data.seen.length > MAX_SEEN_IDS) {
      const removed = this.data.seen.splice(0, this.data.seen.length - MAX_SEEN_IDS);
      removed.forEach((r) => this.seenSet.delete(r));
    }
    return false;
  }

  // ---- Hội thoại ----
  getConversation(userId) {
    if (!this.data.conversations[userId]) {
      this.data.conversations[userId] = {
        userId, name: '', mode: 'bot', humanUntil: null, unread: 0,
        lastAt: null, messages: [],
      };
    }
    return this.data.conversations[userId];
  }

  findConversation(userId) { return this.data.conversations[userId] || null; }

  listConversations() {
    return Object.values(this.data.conversations)
      .sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0))
      .map(({ messages, ...rest }) => ({ ...rest, lastMessage: messages.at(-1) || null }));
  }

  addMessage(userId, msg) {
    const c = this.getConversation(userId);
    const m = { at: Date.now(), ...msg };
    c.messages.push(m);
    if (c.messages.length > MAX_MESSAGES_PER_CONVERSATION) {
      c.messages.splice(0, c.messages.length - MAX_MESSAGES_PER_CONVERSATION);
    }
    c.lastAt = m.at;
    if (m.by === 'user') c.unread += 1;
    this.save();
    return m;
  }

  update(userId, patch) {
    Object.assign(this.getConversation(userId), patch);
    this.save();
  }

  // ---- Ghi file ----
  save() {
    if (!this.file || this.saveTimer) return;
    this.saveTimer = setTimeout(() => { this.saveTimer = null; this.saveNow(); }, 300);
  }

  saveNow() {
    if (!this.file) return;
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
}
