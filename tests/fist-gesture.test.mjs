import test from 'node:test';
import assert from 'node:assert/strict';
import { HandController } from '../src/interaction/HandController.js';

// Synthetic MediaPipe points, in palm lengths from the wrist.
function pose({ tipHeight = 0.78, thumbGap = 0.14, extended = [] } = {}) {
  const point = (x, y) => ({ x: 0.5 + x * 0.18, y: 0.75 - y * 0.18 });
  const lm = Array.from({length: 21}, () => point(0, 0));
  for (const [i, tip] of [8, 12, 16, 20].entries()) {
    const x = (i - 1) * 0.22;
    lm[tip - 3] = point(x, 1 - Math.abs(x) * 0.25);
    lm[tip - 2] = point(x, 1.38);
    lm[tip - 1] = point(x, extended.includes(tip) ? 1.76 : 1.23);
    lm[tip] = point(x, extended.includes(tip) ? 2.1 : tipHeight);
  }
  lm[4] = {x: lm[8].x - thumbGap * 0.18, y: lm[8].y};
  return lm;
}

function capture(t, photos = true) {
  globalThis.window = { matchMedia: () => ({matches: false}), innerWidth: 390, innerHeight: 844 };
  t.after(() => { delete globalThis.window; });
  const events = [];
  const hand = new HandController({
    hasPhotos: () => photos,
    onModeCommand: mode => events.push(mode),
    onPinchGrab: () => events.push('grab'),
    onPinchSpark: () => events.push('spark'),
    onPinchRelease: () => events.push('release'),
  });
  let time = 1000;
  function hold(points, frames = 5) {
    for (let i = 0; i < frames; i++) hand._processLandmarks(points, time += 80);
  }
  return {events, hold};
}

test('a closed fist gathers the tree without grabbing a photo when thumb touches index', t => {
  const {events, hold} = capture(t);
  hold(pose({extended: [8, 12, 16, 20], thumbGap: 0.8}));
  hold(pose());
  assert.deepEqual(events, ['SCATTER', 'TREE']);
});

test('a loose fist with curled fingertips gathers without a pinch', t => {
  const {events, hold} = capture(t, false);
  hold(pose({tipHeight: 1.22, thumbGap: 0.65}));
  assert.deepEqual(events, ['TREE']);
});

test('closing a photo pinch into a fist releases once and gathers', t => {
  const {events, hold} = capture(t);
  hold(pose({extended: [12, 16, 20]}));
  hold(pose());
  assert.deepEqual(events, ['grab', 'release', 'TREE']);
});

test('a thumb near the index does not keep a previously grabbed photo locked', t => {
  const {events, hold} = capture(t);
  hold(pose({extended: [12, 16, 20]}));
  hold(pose({thumbGap: 0.45}));
  assert.deepEqual(events, ['grab', 'release', 'TREE']);
});

test('a brief curl during a pinch does not release the photo or trigger the tree', t => {
  const {events, hold} = capture(t);
  const pinch = pose({extended: [12, 16, 20]});
  hold(pinch);
  hold(pose(), 2);
  hold(pinch);
  assert.deepEqual(events, ['grab']);
});

test('a fist without photos does not spark and a real pinch still does', t => {
  const {events, hold} = capture(t, false);
  hold(pose());
  hold(pose({extended: [12, 16, 20]}));
  assert.deepEqual(events, ['TREE', 'spark']);
});

test('pointing one finger with three folded fingers does not gather', t => {
  const {events, hold} = capture(t);
  hold(pose({extended: [8], thumbGap: 0.9}));
  assert.deepEqual(events, []);
});
