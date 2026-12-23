import test from 'node:test';
import assert from 'node:assert/strict';
import { modeOf, asset, gift, prepareGift } from '../src/config/gift.js';

test('explicit gift route, shared links always win', () => {
  assert.deepEqual(['', '?gift=1', '?gift=1&s=x', '?s=', '?gift=0'].map(modeOf),
    ['editor', 'gift', 'shared', 'shared', 'editor']);
  assert.equal(asset('memories/01.webp', './'), './memories/01.webp');
});

test('gift config validates IDs, bounds gallery, resolves music and falls back to green', () => {
  const rows = Array.from({length: 26}, (_, i) => ({id: String(i), src: 'x.jpg'}));
  const data = prepareGift({...gift, themeId: 'invalid', memories: rows, music: {src:'x.mp3'}});
  assert.equal(data.memories.length, 25);
  assert.equal(data.music.src, './x.mp3');
  assert.equal(data.themeId, 'classicEmerald');
  assert.throws(() => prepareGift({...gift, memories: [rows[0], rows[0]]}), /ID/);
});
