import test from 'node:test';
import assert from 'node:assert/strict';
import { withMedia, modeOf, asset, gift, prepareGift } from '../src/config/gift.js';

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


test('personal files replace demo assets in natural order and preserve Vite URLs', () => {
  const photos = {'/10.JPG':'/assets/ten.jpg', '/2.webp':'/assets/two.webp'};
  const music = {'/10.mp3':'/assets/b.mp3', '/2.mp3':'/assets/a.mp3'};
  const result = withMedia(prepareGift(gift), photos, music);
  assert.deepEqual(result.memories.map(row => row.src), ['/assets/two.webp','/assets/ten.jpg']);
  assert.equal(result.music.src, '/assets/a.mp3');
  assert.deepEqual(result.music.playlist, ['/assets/a.mp3', '/assets/b.mp3']);
  assert.equal(result.memories[0].duration, 5000);
  assert.equal(result.name, '亲爱的小朋友');
  assert.equal(result.blessing.to, '致亲爱的小朋友');
  assert.equal(result.showCaptions, false);
});
test('personal photos and music are independently optional and limited to 25 photos', () => {
  const base = prepareGift(gift);
  assert.deepEqual(withMedia(base, {}, {}), base);
  const photos = Object.fromEntries(Array.from({length:30}, (_,i)=>[i,'photo'+i]));
  const result = withMedia(base, photos, {});
  assert.equal(result.memories.length, 25);
  assert.equal(result.music, base.music);
  assert.deepEqual(withMedia(base, {}, {'1':'x'}).memories, base.memories);
});
