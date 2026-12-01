import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../src/bot/engine.js';
import { normalize } from '../src/bot/text.js';
import { knowledge } from './helpers.js';

const engine = new Engine({ knowledge: knowledge(), libraryName: 'Thư viện Test' });

test('normalize bỏ dấu tiếng Việt', () => {
  assert.equal(normalize('  Giờ MỞ cửa  thư viện Đà Nẵng?'), 'gio mo cua thu vien da nang');
});

test('chào hỏi -> lời chào + menu', async () => {
  const r = await engine.respond('Xin chào');
  assert.match(r.reply, /Thư viện Test/);
  assert.match(r.reply, /1\. Giờ mở cửa/);
});

test('chọn số trong menu', async () => {
  assert.equal((await engine.respond('1')).source, 'faq:gio-mo-cua');
  assert.equal((await engine.respond('6')).action, 'handoff');
});

test('FAQ khớp câu hỏi tự nhiên, không dấu hay có dấu', async () => {
  assert.equal((await engine.respond('Thư viện mấy giờ mở cửa vậy ạ?')).source, 'faq:gio-mo-cua');
  assert.equal((await engine.respond('lam the thu vien can gi')).source, 'faq:lam-the');
  assert.equal((await engine.respond('trả muộn thì bị phạt bao nhiêu')).source, 'faq:phat');
  assert.equal((await engine.respond('gia hạn thẻ thế nào')).source, 'faq:lam-the');
  assert.equal((await engine.respond('em muốn gia hạn sách')).source, 'faq:muon-tra');
});

test('tìm sách', async () => {
  const r = await engine.respond('tìm Nguyễn Nhật Ánh');
  assert.equal(r.source, 'search');
  assert.match(r.reply, /Mắt biếc/);
  assert.match(r.reply, /Kết quả tìm "Nguyễn Nhật Ánh"/);
  const r2 = await engine.respond('tim sach de men phieu luu ky');
  assert.match(r2.reply, /Dế Mèn phiêu lưu ký/);
  assert.match(r2.reply, /Còn 3\/5/);
  const r3 = await engine.respond('tìm xyz không tồn tại');
  assert.match(r3.reply, /Không tìm thấy/);
});

test('yêu cầu gặp thủ thư', async () => {
  assert.equal((await engine.respond('cho em gặp thủ thư với')).action, 'handoff');
  assert.equal((await engine.respond('thủ thư ơi')).action, 'handoff');
});

test('không hiểu -> câu mặc định kèm menu', async () => {
  const r = await engine.respond('abc def ghi');
  assert.equal(r.source, 'fallback');
  assert.match(r.reply, /Gặp thủ thư/);
});

test('có AI thì dùng AI cho câu ngoài FAQ, lỗi AI thì về câu mặc định', async () => {
  const ok = new Engine({ knowledge: knowledge(), ai: { reply: async () => 'Trả lời từ AI' } });
  assert.deepEqual(await ok.respond('thư viện có tổ chức sự kiện gì không'), { reply: 'Trả lời từ AI', source: 'ai' });
  const bad = new Engine({ knowledge: knowledge(), ai: { reply: async () => { throw new Error('down'); } } });
  assert.equal((await bad.respond('thư viện có tổ chức sự kiện gì không')).source, 'fallback');
  // FAQ vẫn được ưu tiên hơn AI
  assert.equal((await ok.respond('mấy giờ mở cửa')).source, 'faq:gio-mo-cua');
});
