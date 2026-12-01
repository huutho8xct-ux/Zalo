import fs from 'node:fs';
import path from 'node:path';
import { normalize, hasPhrase } from './text.js';

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}

/**
 * Kiến thức của thư viện: câu hỏi thường gặp (faq.json), danh mục sách
 * (books.json) và mô tả chung (library.md, dùng cho AI).
 * Sửa các file trong thư mục data/ rồi khởi động lại (hoặc gọi reload()).
 */
export class Knowledge {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.reload();
  }

  reload() {
    const d = this.dataDir;
    const faq = readJson(path.join(d, 'faq.json'), { items: [] });
    this.faq = faq.items || [];
    this.menu = faq.menu || [];
    this.messages = faq.messages || {};
    this.books = readJson(path.join(d, 'books.json'), []);
    try { this.libraryInfo = fs.readFileSync(path.join(d, 'library.md'), 'utf8'); } catch { this.libraryInfo = ''; }
    this.faqById = new Map(this.faq.map((f) => [f.id, f]));
  }

  /** Tìm câu trả lời FAQ khớp nhất: ưu tiên nhiều từ khoá khớp, cụm dài hơn. */
  matchFaq(text) {
    const n = normalize(text);
    let best = null;
    for (const item of this.faq) {
      let score = 0;
      for (const kw of item.keywords || []) {
        if (hasPhrase(n, kw)) score += normalize(kw).split(' ').length;
      }
      if (score > 0 && (!best || score > best.score)) best = { item, score };
    }
    return best?.item || null;
  }

  getFaq(id) { return this.faqById.get(id) || null; }

  /** Tìm sách theo tên/tác giả/chủ đề. Trả về tối đa `limit` kết quả. */
  searchBooks(query, limit = 5) {
    const terms = normalize(query).split(' ').filter((t) => t.length > 1 || /\d/.test(t));
    if (!terms.length) return [];
    return this.books
      .map((b) => {
        const title = normalize(b.title);
        const hay = `${title} ${normalize(b.author)} ${normalize(b.category)} ${normalize((b.tags || []).join(' '))}`;
        let score = 0;
        for (const t of terms) {
          if (hasPhrase(title, t)) score += 3;
          else if (hasPhrase(hay, t)) score += 1;
        }
        if (title.includes(terms.join(' '))) score += 5;
        return { b, score };
      })
      .filter((x) => x.score >= Math.max(1, Math.ceil(terms.length / 2)))
      .sort((a, c) => c.score - a.score)
      .slice(0, limit)
      .map((x) => x.b);
  }
}

export function formatBook(b) {
  const status = b.available > 0
    ? `✅ Còn ${b.available}/${b.total} cuốn`
    : '⛔ Đã được mượn hết';
  return `📖 ${b.title}\n   Tác giả: ${b.author}${b.year ? ` (${b.year})` : ''}\n   Vị trí: ${b.location} | Mã: ${b.id}\n   ${status}`;
}
