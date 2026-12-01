import Anthropic from '@anthropic-ai/sdk';

const ZALO_LIMIT = 1900;

/**
 * Trả lời câu hỏi tự do bằng Claude, dựa trên thông tin thư viện (library.md + FAQ).
 * Chỉ bật khi có ANTHROPIC_API_KEY.
 */
export class AiResponder {
  constructor({ config, knowledge, client }) {
    this.cfg = config;
    this.knowledge = knowledge;
    this.client = client || new Anthropic();
  }

  buildSystemPrompt(libraryName) {
    const faqText = this.knowledge.faq
      .map((f) => `- ${f.question || f.id}: ${f.answer}`)
      .join('\n');
    return [
      `Bạn là trợ lý ảo của ${libraryName}, trả lời tin nhắn bạn đọc gửi tới Zalo Official Account của thư viện.`,
      'Quy tắc:',
      '- Trả lời bằng tiếng Việt, thân thiện, lịch sự, ngắn gọn (tối đa khoảng 120 từ). Đây là khung chat Zalo nên chỉ dùng văn bản thuần, không dùng markdown (không **, #, bảng).',
      '- Chỉ dựa vào THÔNG TIN THƯ VIỆN bên dưới. Nếu thông tin không có ở đó (ví dụ tình trạng thẻ, khoản phạt của một bạn đọc cụ thể, sách cụ thể có trong kho hay không), đừng đoán; hãy nói rằng bạn chưa có thông tin đó và hướng dẫn bạn đọc nhắn "gặp thủ thư" để được hỗ trợ trực tiếp, hoặc nhắn "tìm <tên sách>" để tra cứu sách.',
      '- Không hứa hẹn thay cho thư viện, không thu thập mật khẩu hay thông tin nhạy cảm.',
      '- Nếu câu hỏi không liên quan đến thư viện, từ chối nhẹ nhàng và giới thiệu những gì bạn có thể giúp.',
      '',
      '=== THÔNG TIN THƯ VIỆN ===',
      this.knowledge.libraryInfo || '(chưa có)',
      '',
      '=== CÂU HỎI THƯỜNG GẶP ===',
      faqText || '(chưa có)',
    ].join('\n');
  }

  /** Chuyển lịch sử hội thoại sang định dạng messages (user/assistant xen kẽ). */
  toMessages(history) {
    const msgs = [];
    for (const m of history) {
      const role = m.by === 'user' ? 'user' : 'assistant';
      const text = String(m.text || '').trim();
      if (!text) continue;
      const last = msgs.at(-1);
      if (last && last.role === role) last.content += `\n${text}`;
      else msgs.push({ role, content: text });
    }
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    return msgs;
  }

  async reply({ history, libraryName }) {
    const messages = this.toMessages(history.slice(-this.cfg.historyMessages));
    if (!messages.length || messages.at(-1).role !== 'user') return null;

    const response = await this.client.beta.messages.create({
      model: this.cfg.model,
      max_tokens: 4000,
      output_config: { effort: this.cfg.effort },
      // Nếu bộ lọc an toàn từ chối, API tự chạy lại trên model dự phòng.
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{
        type: 'text',
        text: this.buildSystemPrompt(libraryName),
        cache_control: { type: 'ephemeral' },
      }],
      messages,
    });

    if (response.stop_reason === 'refusal') return null;
    const text = response.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
    if (!text) return null;
    return text.length > ZALO_LIMIT ? `${text.slice(0, ZALO_LIMIT - 1)}…` : text;
  }
}
