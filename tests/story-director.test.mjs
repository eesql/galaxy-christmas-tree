import assert from 'node:assert/strict';
import test from 'node:test';
import { StoryDirector, wait, ending } from '../src/story/StoryDirector.js';

test('skip prevents a late completion callback from starting the next scene', async () => {
  const director = new StoryDirector(() => {});
  let finish;
  let calls = 0;
  const playing = director.play([
    () => new Promise(resolve => { finish = resolve; }),
    () => calls++,
  ]);
  director.skip();
  finish();
  await playing;
  assert.equal(calls, 0);
});

test('replaying transfers ownership, so old callbacks cannot reset or advance the new show', async () => {
  const events = [];
  const director = new StoryDirector(() => events.push('reset'));
  const steps = [
    signal => new Promise(resolve => {
      signal.addEventListener('abort', () => events.push('aborted'), { once: true });
      resolve();
    }),
    () => events.push('second'),
  ];
  const first = director.play(steps);
  const replay = director.play(steps);
  await Promise.all([first, replay]);
  assert.deepEqual(events, ['reset', 'aborted', 'reset', 'second', 'aborted', 'reset']);
});

test('unexpected errors are surfaced after the stage is reset', async () => {
  let clean = false;
  const director = new StoryDirector(() => { clean = true; });
  await assert.rejects(director.play([() => {
    clean = false;
    throw new Error('broken stage');
  }]), /broken stage/);
  assert.equal(clean, true);
});

function mockFrames(t) {
  const page = new EventTarget();
  const frames = new Map();
  let id = 0;
  globalThis.document = page;
  globalThis.requestAnimationFrame = callback => {
    frames.set(++id, callback);
    return id;
  };
  globalThis.cancelAnimationFrame = key => frames.delete(key);
  t.after(() => {
    delete globalThis.document;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  return {
    tick(time) {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback(time);
    },
    hide(hidden) {
      page.hidden = hidden;
      page.dispatchEvent(new Event('visibilitychange'));
    },
    frames,
  };
}

test('wait accumulates visible frames only, even if no frames arrive in the background', async t => {
  const { tick, hide, frames } = mockFrames(t);
  const timer = wait(100, new AbortController().signal);
  tick(0);
  tick(60);
  hide(true);
  tick(1000);
  hide(false);
  tick(2000);
  tick(2039);
  assert.equal(frames.size, 1);
  tick(2040);
  await timer;
  hide(true);
  hide(false);
  assert.equal(frames.size, 0);
});

test('wait cancels the pending frame, detaches listeners and rejects a pre-aborted signal', async t => {
  const { hide, frames } = mockFrames(t);
  const controller = new AbortController();
  const timer = wait(5000, controller.signal);
  controller.abort();
  await assert.rejects(timer, { name: 'AbortError' });
  await assert.rejects(wait(100, controller.signal), { name: 'AbortError' });
  hide(true);
  hide(false);
  assert.equal(frames.size, 0);
});

test('the ending shows the blessing once, including the no-photo countdown fallback', () => {
  assert.deepEqual(ending(0), ['countdownText']);
  assert.deepEqual(ending(1), ['photoShow', 'text']);
  assert.deepEqual(ending(6), ['photoShow', 'text']);
});

test('shape animation receives bounded visible time and stops on abort', async t => {
  const { tick, hide } = mockFrames(t);
  const elapsed = [];
  const controller = new AbortController();
  const step = wait(10000, controller.signal, ms => elapsed.push(ms));
  tick(0);
  tick(3500);
  hide(true);
  hide(false);
  tick(19500);
  tick(27500);
  await step;
  assert.deepEqual(elapsed, [0, 3500, 3500, 10000]);
  const next = wait(10000, controller.signal, ms => elapsed.push(ms));
  controller.abort();
  tick(30000);
  await assert.rejects(next, { name: 'AbortError' });
  assert.equal(elapsed.length, 4);
});

test('only a natural finish can start post-show gestures, even when skipping the last step', async () => {
  const director = new StoryDirector(() => {});
  const last = Promise.withResolvers();
  const first = director.play([() => last.promise]);
  director.skip();
  last.resolve();
  assert.equal(await first, false);
  assert.equal(await director.play([async () => {}]), true);
});
