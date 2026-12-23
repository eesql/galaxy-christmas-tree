import test from 'node:test';
import assert from 'node:assert/strict';
import { HandController } from '../src/interaction/HandController.js';
import { GestureControls } from '../src/ui/GestureControls.js';

function mockBrowser(t) {
  const node = () => ({
    classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {},
    setAttribute() {}, style: {}, getContext: () => null,
  });
  globalThis.window = { matchMedia: () => ({ matches: false }), addEventListener() {} };
  globalThis.document = { getElementById: node, body: node() };
  globalThis.cancelAnimationFrame = () => {};
  t.after(() => {
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.cancelAnimationFrame;
    delete navigator.mediaDevices;
  });
  return node();
}

test('gesture buttons share camera controls and only drive an interactive gift', t => {
  const button = mockBrowser(t);
  const calls = [];
  let interactive = false;
  const experience = {
    mode: 'TREE', photoFireworks: {playing: false}, photoWall: {hasVisiblePhotos: () => true},
    setMode(mode) { this.mode = mode; },
    grabNearestPhoto(...args) { calls.push(args); },
    releasePinchedPhoto() { calls.push('release'); },
    triggerSparkAtNDC() { calls.push('spark'); },
    applyHandInput() { calls.push('motion'); },
  };
  const {handController: hand} = new GestureControls({
    experience, button, sound: { playSfx: s => calls.push(s) },
    onModeChange: () => calls.push(experience.mode),
    interactive: () => interactive, onFireworks: () => calls.push('fireworks'),
  });
  hand.onModeCommand('SCATTER');
  hand.onFireworksGesture();
  hand.onFrame({detected:true}, 0.01);
  assert.deepEqual(calls, []);
  interactive = true;
  hand.onModeCommand('SCATTER');
  assert.ok(hand.hasPhotos());
  hand.onPinchGrab(0.2, 0.3);
  hand.onPinchRelease();
  hand.onModeCommand('TREE');
  hand.onPinchSpark();
  hand.onFrame({detected:true}, 0.01);
  hand.onFireworksGesture();
  assert.deepEqual(calls, ['SCATTER','explode',[0.2,0.3,true],'release','TREE','gather','spark','motion','fireworks']);
});

test('closing while awaiting camera permission stops any late stream', async t => {
  mockBrowser(t);
  const grant = Promise.withResolvers();
  navigator.mediaDevices = { getUserMedia: () => grant.promise };
  const stop = t.mock.fn();
  const controller = new HandController({ video: {} });
  const request = controller.start();
  await controller.toggle();
  grant.resolve({ getTracks: () => [{ stop }] });
  await request;
  assert.equal(stop.mock.callCount(), 1);
  assert.equal(controller.enabled, false);
  assert.equal(controller.loading, false);
  assert.equal(controller.video.srcObject, null);
});

test('cancellation during model initialization closes the late model', async t => {
  mockBrowser(t);
  const model = Promise.withResolvers();
  const close = t.mock.fn();
  navigator.mediaDevices = {getUserMedia: async () => ({getTracks: () => []})};
  const hand = new HandController({video: {play: async () => {}}});
  hand._createLandmarker = () => model.promise;
  const request = hand.start();
  await new Promise(resolve => setImmediate(resolve));
  hand.stop();
  model.resolve({close});
  await request;
  assert.equal(close.mock.callCount(), 1);
  assert.equal(hand.handLandmarker, null);
  assert.equal(hand.enabled, false);
});

test('camera starts collapsed, keeps errors compact and resets on close', t => {
  const button = mockBrowser(t);
  const gestures = new GestureControls({
    experience: { setGesturePerformanceMode() {} }, button,
  });
  assert.equal(gestures.handController.previewVisible, false);
  gestures.handleCamState({ loading: true });
  gestures.handleCamState({ active: true });
  assert.equal(gestures.btnCamCollapse.textContent, '展开');
  gestures.setCamCollapsed(false);
  assert.equal(gestures.handController.previewVisible, true);
  gestures.handleCamState({ active: false, loading: false });
  gestures.handleCamState({ error: '未获得摄像头权限' });
  assert.equal(gestures.camError.textContent, '未获得摄像头权限');
  assert.equal(gestures.handController.previewVisible, false);
});
