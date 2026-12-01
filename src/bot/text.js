/** Bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng: "Giờ MỞ cửa?" -> "gio mo cua" */
export function normalize(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9#\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Kiểm tra cụm từ (đã chuẩn hoá) có xuất hiện trọn từ trong câu không. */
export function hasPhrase(normText, phrase) {
  return ` ${normText} `.includes(` ${normalize(phrase)} `);
}
