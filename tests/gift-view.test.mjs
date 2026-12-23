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

function displayFixture(t, enabled) {
  const page = new EventTarget();
  page.fullscreenEnabled = enabled;
  page.documentElement = {
    requestFullscreen() {
      page.fullscreenElement = this;
      page.dispatchEvent(new Event('fullscreenchange'));
    },
  };
  page.exitFullscreen = () => {
    page.fullscreenElement = null;
    page.dispatchEvent(new Event('fullscreenchange'));
  };
  globalThis.document = page;
  globalThis.Option = class {
    constructor(text, value) { this.text = text; this.value = value; }
  };
  t.after(() => { delete globalThis.document; delete globalThis.Option; });

  const select = { options: [], add(option) { this.options.push(option); } };
  const root = { dataset: {}, style: { setProperty() {} }, querySelector: () => select };
  const fullscreen = { setAttribute(name, value) { this[name] = value; } };
  const changes = [];
  GiftView.prototype.setupDisplay.call({
    root, buttons: { fullscreen }, gift: { themeId: 'pinkGold' },
  }, id => changes.push(id));
  return { root, select, changes, fullscreen, page };
}

test('gift theme selector follows the configured default and sends live changes', t => {
  const { root, select, changes, fullscreen } = displayFixture(t, false);
  assert.equal(fullscreen.hidden, true);
  assert.equal(select.value, 'pinkGold');
  assert.equal(select.options.length, 4);
  assert.deepEqual(changes, []);
  select.value = 'auroraIce';
  select.onchange();
  assert.equal(root.dataset.theme, 'auroraIce');
  assert.deepEqual(changes, ['auroraIce']);
});

test('gift fullscreen toggle reflects native exit and tolerates browser refusal', async t => {
  const { fullscreen, page } = displayFixture(t, true);
  assert.equal(fullscreen.hidden, false);
  await fullscreen.onclick();
  assert.equal(fullscreen['aria-label'], '退出全屏');
  page.exitFullscreen();
  assert.equal(fullscreen['aria-label'], '进入全屏');
  page.documentElement.requestFullscreen = async () => { throw new Error('Denied'); };
  assert.equal(await fullscreen.onclick(), false);
  assert.equal(fullscreen['aria-pressed'], 'false');
});
