import { HandController } from '../interaction/HandController.js';

// Editor, shared trees and gifts use the same camera, gesture mapping and HUD.
export class GestureControls {
  constructor({ experience, sound, button, onFireworks, onModeChange, interactive = () => true }) {
    this.experience = experience;
    this.btnCam = button;
    this.camHud = document.getElementById('cam-hud');
    this.handReticle = document.getElementById('hand-reticle');
    this.btnCamCollapse = document.getElementById('btn-cam-collapse');
    this.btnCamClose = document.getElementById('btn-cam-close');
    this.camCollapsed = false;
    this._lastReticle = { visible: false, px: -1, py: -1, locked: false, pinching: false };
    this.gestureBadge = document.getElementById('gesture-badge');
    this.camProgress = document.getElementById('cam-progress');
    this.camProgressBar = document.getElementById('cam-progress-bar');
    this.camError = document.getElementById('cam-error');

    this.handController = new HandController({
      video: document.getElementById('webcam-video'),
      previewCanvas: document.getElementById('webcam-canvas'),
      onStateChange: (st) => this.handleCamState(st),
      onGestureLabel: (text, active) => this.handleGestureLabel(text, active),
      onFireworksGesture: () => { if (interactive()) onFireworks(); },
      onModeCommand: (mode) => {
        if (!interactive() || experience.photoFireworks.playing) return;
        if (mode === 'SCATTER' && experience.mode === 'FOCUS') return;
        if (experience.mode !== mode) {
          experience.setMode(mode);
          onModeChange();
          sound.playSfx(mode === 'SCATTER' ? 'explode' : 'gather');
        }
      },
      hasPhotos: () =>
        interactive() && experience.photoWall.hasVisiblePhotos() &&
        (experience.mode === 'SCATTER' || experience.mode === 'FOCUS'),
      onPinchGrab: (ndcX, ndcY) => {
        if (interactive()) experience.grabNearestPhoto(ndcX, ndcY, true);
      },
      onPinchRelease: () => { if (interactive()) experience.releasePinchedPhoto(); },
      onPinchSpark: (ndcX, ndcY) => {
        if (interactive()) experience.triggerSparkAtNDC(ndcX, ndcY);
      },
      onFrame: (handState, dt) => {
        if (interactive() || !handState.detected) experience.applyHandInput(handState, dt);
      },
    });
    experience.onReticleUpdate = state => this.updateReticle(state);
    window.addEventListener('pagehide', () => this.stop());
    this.btnCam.addEventListener('click', () => {
      if (interactive()) this.handController.toggle();
    });

    this.btnCamCollapse?.addEventListener('click', () => {
      this.setCamCollapsed(!this.camCollapsed);
    });

    this.btnCamClose.addEventListener('click', () => {
      this.handController.stop();
    });
  }

  stop() {
    this.handController.stop();
  }

  setCamCollapsed(collapsed) {
    this.camCollapsed = Boolean(collapsed);
    this.camHud?.classList.toggle('is-collapsed', this.camCollapsed);
    this.handController?.setPreviewVisible(!this.camCollapsed);
    if (this.btnCamCollapse) {
      this.btnCamCollapse.textContent = this.camCollapsed ? '展开' : '收起';
      this.btnCamCollapse.setAttribute('aria-label', this.camCollapsed ? '展开摄像头画面' : '收起摄像头画面');
    }
  }

  handleCamState({ active, loading, message, error, progress }) {
    const isActive = Boolean(active);
    this.btnCam.classList.toggle('active', isActive);
    this.btnCam.setAttribute('aria-pressed', String(isActive));
    this.btnCam.setAttribute('aria-busy', String(Boolean(loading)));
    document.body.classList.toggle('gesture-active', isActive);
    this.experience.setGesturePerformanceMode(isActive);
    if (isActive) {
      this.handController?.setPreviewVisible(!this.camCollapsed);
    } else {
      this.updateReticle({ visible: false });
    }
    if (active || loading || error) {
      this.camHud.classList.remove('hidden');
    } else {
      this.camHud.classList.add('hidden');
    }
    if (this.camProgress && this.camProgressBar) {
      if (loading && typeof progress === 'number') {
        this.camProgress.classList.remove('hidden');
        this.camProgressBar.style.width = `${Math.max(4, Math.min(100, progress))}%`;
      } else {
        this.camProgress.classList.add('hidden');
        this.camProgressBar.style.width = '0%';
      }
    }
    if (error) {
      this.setCamCollapsed(false);
      this.camError.textContent = error;
      this.camError.classList.remove('hidden');
      this.gestureBadge.textContent = '手势不可用';
      this.gestureBadge.classList.remove('active');
    } else {
      this.camError.classList.add('hidden');
      if (message) {
        this.gestureBadge.textContent = message;
      }
    }
  }

  handleGestureLabel(text, detected) {
    this.gestureBadge.textContent = text;
    this.gestureBadge.classList.toggle('active', Boolean(detected));
    if (!detected) {
      this.updateReticle({ visible: false });
    }
  }

  updateReticle({ visible, x = 0.5, y = 0.5, locked = false, pinching = false }) {
    if (!this.handReticle) return;
    const prev = this._lastReticle;
    if (!visible) {
      if (!prev.visible) return;
      prev.visible = false;
      prev.locked = false;
      prev.pinching = false;
      this.handReticle.classList.add('hidden');
      this.handReticle.classList.remove('is-locked', 'is-pinching');
      return;
    }

    if (!prev.visible) {
      this.handReticle.classList.remove('hidden');
    }
    const nextLocked = Boolean(locked);
    if (nextLocked !== prev.locked) {
      this.handReticle.classList.toggle('is-locked', nextLocked);
      prev.locked = nextLocked;
    }
    const nextPinching = Boolean(pinching);
    if (nextPinching !== prev.pinching) {
      this.handReticle.classList.toggle('is-pinching', nextPinching);
      prev.pinching = nextPinching;
    }
    const px = (x * this.experience.canvas.clientWidth).toFixed(1);
    const py = (y * this.experience.canvas.clientHeight).toFixed(1);
    if (!prev.visible || px !== prev.px || py !== prev.py) {
      this.handReticle.style.translate = `calc(${px}px - 50%) calc(${py}px - 50%)`;
      prev.px = px;
      prev.py = py;
    }
    prev.visible = true;
  }
}
