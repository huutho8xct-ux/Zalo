import test from 'node:test';
import assert from 'node:assert/strict';
import { AiResponder } from '../src/bot/ai.js';
import { knowledge } from './helpers.js';

function fakeClient(response) {
  const calls = [];
  return { calls, beta: { messages: { create: async (p) => { calls.push(p); return response; } } } };
}

const cfg = { model: 'claude-opus-5-5', effort: 'low', historyMessages: 10 };

test('AI: dựng request đúng và gộp lịch sử thành lượt user/assistant xen kẽ', async () => {
  const client = fakeClient({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Có ạ, sáng thứ Bảy.' }] });
  const ai = new AiResponder({ config: cfg, knowledge: knowledge(), client });
  const reply = await ai.reply({
    libraryName: 'TV',
    history: [
      { by: 'bot', text: 'Chào mừng' },
      { by: 'user', text: 'cho hỏi' },
      { by: 'user', text: 'có giờ kể chuyện cho bé không?' },
    ],
  });
  assert.equal(reply, 'Có ạ, sáng thứ Bảy.');
  const p = client.calls[0];
  assert.equal(p.model, 'claude-opus-5-5');
  assert.equal(p.fallbacks, 'default');
  assert.deepEqual(p.output_config, { effort: 'low' });
  assert.deepEqual(p.messages, [{ role: 'user', content: 'cho hỏi\ncó giờ kể chuyện cho bé không?' }]);
  assert.match(p.system[0].text, /Giờ kể chuyện thiếu nhi/);
});

test('AI: bị từ chối -> trả null để dùng câu mặc định', async () => {
  const ai = new AiResponder({ config: cfg, knowledge: knowledge(), client: fakeClient({ stop_reason: 'refusal', content: [] }) });
  assert.equal(await ai.reply({ libraryName: 'TV', history: [{ by: 'user', text: 'x' }] }), null);
});
