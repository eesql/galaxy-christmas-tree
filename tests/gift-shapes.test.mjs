import test from 'node:test';
import assert from 'node:assert/strict';
import { heart, sample, shapeAt, textCloud } from '../src/scene/shapes.js';
import { TreeParticles } from '../src/scene/TreeParticles.js';
import { THEMES } from '../src/config/themes.js';

test('heart is repeatable and normalized with depth', () => {
  const cloud = heart(101);
  assert.equal(cloud.length, 303);
  assert.deepEqual(cloud, heart(101));
  assert.ok(cloud.every(n => Number.isFinite(n) && Math.abs(n) <= 1.1));
  assert.ok(cloud.some((n, i) => i % 3 === 2 && Math.abs(n) > 0.03));
});

test('blank or unreadable glyphs fall back, alpha threshold and vertical direction are preserved', () => {
  assert.equal(sample([], 25), null);
  assert.equal(textCloud(new Uint8Array(16), 2, 2, 25), null);
  const rgba = new Uint8Array(16);
  rgba[3] = 129;
  rgba[7] = 128;
  rgba[15] = 255;
  const points = textCloud(rgba, 2, 2, 50);
  assert.equal(points.length, 150);
  assert.ok(points.some(n => n > 0));
  for (let i = 0; i < points.length; i += 3) assert.ok(points[i] * points[i + 1] < 0);
});

test('shape choreography holds, changes and resets on schedule', () => {
  for (const [t, values] of [[0,[0,0]], [2000,[1,0]], [4000,[1,0]], [6000,[1,1]], [9000,[1,1]], [10000,[0,0]]]) {
    assert.deepEqual(shapeAt(t), values);
  }
});

test('only opt-in trees bind shapes and ornament visibility is restored', () => {
  const tree = new TreeParticles(THEMES.pinkGold);
  tree.rebuild(0.12);
  const n = tree.geometry.getAttribute('position').count;
  assert.equal(tree.geometry.hasAttribute('aHeart'), false);
  tree.bindShapes(heart(n), sample([[0,0,0]], n));
  assert.equal(tree.geometry.getAttribute('aName').count, n);
  for (const progress of [1, 0]) {
    tree.setShape(progress, 0);
    tree.update(0, 0, 500, 0);
    assert.equal(tree.starUniforms.u_countdownVisibility.value, 1 - progress);
  }
  tree.dispose();
});
