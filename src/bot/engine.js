import { normalize, hasPhrase } from './text.js';
import { formatBook } from './knowledge.js';

const MENU_WORDS = ['menu', 'help', 'huong dan', 'bat dau', 'start', '0', 'tro giup'];
const GREETINGS = ['xin chao', 'chao', 'hi', 'hello', 'alo', 'chao ban', 'chao thu vien', 'chao ad', 'hey'];
const HANDOFF_PHRASES = ['gap thu thu', 'noi chuyen voi thu thu', 'lien he thu thu', 'gap nhan vien', 'gap nguoi', 'tu van vien', 'nguoi that', 'can nguoi ho tro'];
const SEARCH_RE = /^#?(?:tim kiem|tim|tra cuu|kiem)(?: sach| tai lieu| cuon)?\s+(.+)$/;

/**
 * Bộ não của chatbot: quyết định trả lời gì cho một tin nhắn văn bản.
 * Thứ tự ưu tiên: lệnh (menu, tìm sách, gặp thủ thư) -> FAQ -> AI -> câu mặc định.
 * Trả về { reply, action?, source }.
 */
export class Engine {
  constructor({ knowledge, ai = null, libraryName = 'Thư viện' }) {
    this.k = knowledge;
    this.ai = ai;
    this.libraryName = libraryName;
  }

  msg(key, fallback) {
    return (this.k.messages[key] || fallback).replaceAll('{library}', this.libraryName);
  }

  menuText() {
    const lines = this.k.menu.map((m) => `${m.key}. ${m.label}`);
    return `${this.msg('menu_header', 'Bạn cần hỗ trợ gì? Nhắn số tương ứng:')}\n${lines.join('\n')}\n\n${this.msg('menu_footer', 'Hoặc gõ câu hỏi của bạn, ví dụ: "tìm Dế Mèn phiêu lưu ký".')}`;
  }

  welcome() {
    return `${this.msg('welcome', 'Chào mừng bạn đến với {library}! 📚')}\n\n${this.menuText()}`;
  }

  handoff() {
    return { reply: this.msg('handoff', 'Mình đã chuyển tin nhắn tới thủ thư. Thủ thư sẽ phản hồi bạn sớm nhất trong giờ làm việc. 🙏'), action: 'handoff', source: 'command' };
  }

  search(query) {
    const books = this.k.searchBooks(query);
    if (!books.length) {
      return { reply: this.msg('search_empty', 'Không tìm thấy sách phù hợp với "{q}". Bạn thử từ khoá khác, hoặc nhắn "gặp thủ thư" để được hỗ trợ.').replaceAll('{q}', query), source: 'search' };
    }
    return { reply: `Kết quả tìm "${query}":\n\n${books.map(formatBook).join('\n\n')}`, source: 'search' };
  }

  async respond(text, { history = [] } = {}) {
    const n = normalize(text);
    if (!n) return { reply: this.menuText(), source: 'menu' };

    if (MENU_WORDS.includes(n) || GREETINGS.includes(n)) {
      return { reply: GREETINGS.includes(n) ? this.welcome() : this.menuText(), source: 'menu' };
    }

    const item = this.k.menu.find((m) => normalize(m.key) === n);
    if (item) {
      if (item.action === 'handoff') return this.handoff();
      if (item.action === 'search_help') {
        return { reply: this.msg('search_help', 'Để tìm sách, nhắn: tìm <tên sách hoặc tác giả>\nVí dụ: tìm Nguyễn Nhật Ánh'), source: 'menu' };
      }
      const faq = this.k.getFaq(item.faq);
      if (faq) return { reply: faq.answer, source: `faq:${faq.id}` };
    }

    const sm = n.match(SEARCH_RE);
    if (sm) {
      // Lấy phần truy vấn từ văn bản gốc (giữ dấu) để hiển thị đẹp hơn.
      const raw = String(text).trim().split(/\s+/);
      const kept = raw.slice(raw.length - sm[1].split(' ').length).join(' ');
      return this.search(kept || sm[1]);
    }

    // "thủ thư" đứng một mình (tin ngắn) cũng hiểu là muốn gặp thủ thư.
    const short = n.split(' ').length <= 3 && (hasPhrase(n, 'thu thu') || hasPhrase(n, 'nhan vien'));
    if (short || HANDOFF_PHRASES.some((p) => hasPhrase(n, p))) return this.handoff();

    const faq = this.k.matchFaq(text);
    if (faq) return { reply: faq.answer, source: `faq:${faq.id}` };

    if (this.ai) {
      try {
        const reply = await this.ai.reply({ history, libraryName: this.libraryName });
        if (reply) return { reply, source: 'ai' };
      } catch (err) {
        console.error('[ai] Lỗi gọi Claude:', err.status || '', err.message);
      }
    }

    return { reply: this.msg('fallback', 'Xin lỗi, mình chưa hiểu câu hỏi. 😅') + `\n\n${this.menuText()}`, source: 'fallback' };
  }
}
