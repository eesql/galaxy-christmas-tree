import test from 'node:test';
import assert from 'node:assert/strict';
import { GiftView, letterMs, pages } from '../src/ui/GiftView.js';

test('short letters hold for 10 seconds and longer messages extend', () => {
  assert.equal(letterMs(['你好']), 10000);
  assert.ok(letterMs(['星'.repeat(300)]) > 10000);
});
test('paginate long lines without losing characters', () => {
  const text = '🌙冬'.repeat(60);
  const result = pages([text], 10, 3);
  assert.equal(result.length, 4);
  assert.equal(result.flat().join(''), text);
});

test('captions are hidden unless explicitly enabled, including stills', () => {
  const view = Object.assign(Object.create(GiftView.prototype), {
    gift: {}, message: {hidden:false}, date:{}, copy:{},
  });
  const row = {date:'12.12', caption:'雪'};
  view.caption(row);
  assert.equal(view.message.hidden,true);
  view.gift.showCaptions = true;
  view.caption(row);
  assert.equal(view.copy.textContent,'雪');
  view.caption(null);
  assert.equal(view.message.hidden,true);
});
