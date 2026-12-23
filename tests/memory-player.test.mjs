import assert from 'node:assert/strict';
import test from 'node:test';
import { memories, playable } from '../src/story/MemoryPlayer.js';

const rows = ['a', 'b', 'c'].map((id, index) => ({ id, duration: 4000 + index * 500 }));

test('playable keeps the original order, ignoring missing or failed images', () => {
  assert.deepEqual(playable(rows, new Set(['c', 'a'])), [rows[0], rows[2]]);
  assert.deepEqual(playable(rows, new Set()), []);
});

test('empty and already cancelled stages leave the scene untouched', async () => {
  await memories([], null, null, new AbortController().signal);
  await memories(rows, null, null, AbortSignal.abort());
});

test('captions follow focused images and use their durations, skipping unavailable images', async () => {
  const events = [];
  const scene = {
    setMode: mode => events.push(mode),
    focusPhoto(id) {
      events.push('focus:' + id);
      return id !== 'b';
    },
  };
  const { signal } = new AbortController();
  const view = {
    caption: row => events.push(row),
    wait(ms, seen) {
      assert.equal(seen, signal);
      events.push(ms);
    },
  };
  await memories(rows, scene, view, signal);
  assert.deepEqual(events, [
    'SCATTER', 1500,
    'focus:a', rows[0], 4000, null, 'SCATTER',
    'focus:b',
    'focus:c', rows[2], 5000, null, 'SCATTER',
  ]);
});

test('an interrupted sequence cannot overwrite the next scene even if a wait resolves late', async () => {
  const events = [];
  const controller = new AbortController();
  const scene = {
    setMode: mode => events.push(mode),
    focusPhoto: id => events.push(id),
  };
  const view = {
    caption: row => events.push(row),
    wait(ms) {
      if (ms === rows[0].duration) controller.abort();
    },
  };
  await memories(rows, scene, view, controller.signal);
  assert.deepEqual(events, ['SCATTER', 'a', rows[0]]);
});
