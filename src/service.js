/** OA nhận/gửi của một sự kiện webhook. */
export function eventOaId(event) {
  if (event.oa_id) return event.oa_id;
  if (String(event.event_name || '').startsWith('oa_')) return event.sender?.id;
  return event.recipient?.id;
}

/**
 * Xử lý sự kiện webhook từ Zalo OA: lưu hội thoại, chuyển cho Engine trả lời,
 * quản lý chế độ "thủ thư trực tiếp" (bot im lặng).
 */
export class ChatService {
  constructor({ store, zalo, engine, config, zaloConfig = null }) {
    this.zaloConfig = zaloConfig;
    this.store = store;
    this.zalo = zalo;
    this.engine = engine;
    this.cfg = config;
  }

  isHumanMode(conv) {
    if (conv.mode !== 'human') return false;
    if (conv.humanUntil && Date.now() > conv.humanUntil) {
      this.store.update(conv.userId, { mode: 'bot', humanUntil: null });
      return false;
    }
    return true;
  }

  setMode(userId, mode) {
    const humanUntil = mode === 'human' ? Date.now() + this.cfg.handoffMinutes * 60 * 1000 : null;
    this.store.update(userId, { mode, humanUntil });
  }

  async ensureName(userId) {
    const conv = this.store.getConversation(userId);
    if (conv.name) return;
    try {
      const p = await this.zalo.getUserProfile(userId);
      if (p.display_name) this.store.update(userId, { name: p.display_name });
    } catch { /* không bắt buộc */ }
  }

  async send(userId, text, by = 'bot', source) {
    await this.zalo.sendText(userId, text);
    this.store.addMessage(userId, { by, text, source });
  }

  async handleEvent(event) {
    const name = event.event_name;
    const expectedOa = this.zaloConfig?.oaId;
    const oaId = eventOaId(event);
    if (expectedOa && oaId && String(oaId) !== String(expectedOa)) {
      console.warn(`[webhook] Bỏ qua sự kiện của OA khác (${oaId}).`);
      return { skipped: 'other_oa' };
    }
    const msgId = event.message?.msg_id;
    if (msgId && this.store.markSeen(`${name}:${msgId}`)) return { skipped: 'duplicate' };

    switch (name) {
      case 'user_send_text':
        return this.onUserText(event.sender.id, event.message.text || '');
      case 'user_send_image':
      case 'user_send_file':
      case 'user_send_sticker':
      case 'user_send_gif':
      case 'user_send_audio':
      case 'user_send_video':
      case 'user_send_location':
      case 'user_send_link':
        return this.onUserAttachment(event.sender.id, name);
      case 'follow':
        return this.onFollow(event.follower?.id || event.user_id_by_app);
      case 'oa_send_text':
        return this.onOaText(event.recipient?.id, event.message);
      default:
        return { skipped: name };
    }
  }

  async onUserText(userId, text) {
    this.store.addMessage(userId, { by: 'user', text });
    this.ensureName(userId);
    const conv = this.store.getConversation(userId);
    if (this.isHumanMode(conv)) return { silent: 'human_mode' };

    const result = await this.engine.respond(text, { history: conv.messages });
    if (result.action === 'handoff') this.setMode(userId, 'human');
    if (result.reply) await this.send(userId, result.reply, 'bot', result.source);
    return result;
  }

  async onUserAttachment(userId, kind) {
    const label = kind.replace('user_send_', '');
    this.store.addMessage(userId, { by: 'user', text: `[${label}]` });
    this.ensureName(userId);
    const conv = this.store.getConversation(userId);
    if (this.isHumanMode(conv)) return { silent: 'human_mode' };
    if (label === 'sticker' || label === 'gif') return { silent: 'sticker' };
    const reply = 'Mình đã nhận được tệp/hình ảnh của bạn. Hiện trợ lý ảo chỉ đọc được tin nhắn chữ; bạn có thể mô tả bằng chữ, hoặc nhắn "gặp thủ thư" để thủ thư xem giúp nhé.';
    await this.send(userId, reply, 'bot', 'attachment');
    return { reply };
  }

  async onFollow(userId) {
    if (!userId) return { skipped: 'follow_no_user' };
    this.ensureName(userId);
    const reply = this.engine.welcome();
    await this.send(userId, reply, 'bot', 'welcome');
    return { reply };
  }

  /** Tin OA gửi đi: nếu không phải do app này gửi thì là thủ thư nhắn trực tiếp. */
  async onOaText(userId, message) {
    if (!userId || !message) return { skipped: 'oa_send_text' };
    if (this.zalo.isOwnMessage(message.msg_id)) return { skipped: 'own' };
    this.store.addMessage(userId, { by: 'librarian', text: message.text || '', source: 'zalo-oa' });
    if (this.cfg.pauseOnLibrarianReply) this.setMode(userId, 'human');
    return { recorded: true };
  }

  /** Thủ thư trả lời từ trang quản trị. */
  async librarianReply(userId, text) {
    await this.send(userId, text, 'librarian', 'admin');
    this.store.update(userId, { unread: 0 });
    if (this.cfg.pauseOnLibrarianReply) this.setMode(userId, 'human');
  }
}
