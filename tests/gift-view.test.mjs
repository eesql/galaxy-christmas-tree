import test from 'node:test';
import assert from 'node:assert/strict';
import { letterMs, pages } from '../src/ui/GiftView.js';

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
