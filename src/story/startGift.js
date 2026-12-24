import './gift.css';
import { Experience } from '../scene/Experience.js';
import { SoundEngine } from '../audio/SoundEngine.js';
import { heart, nameCloud, shapeAt, SHAPE_MS } from '../scene/shapes.js';
import { GestureControls } from '../ui/GestureControls.js';
import { enterFullscreen, getFullscreenElement } from '../ui/MobileLandscape.js';
import { GiftView } from '../ui/GiftView.js';
import { BlessingFinale } from '../ui/BlessingFinale.js';
import { StoryDirector, ending, wait } from './StoryDirector.js';
import { memories, playable } from './MemoryPlayer.js';

function loadGallery(wall, rows) {
  const ready = new Set();
  const loaded = rows.map(({ id, src }) => new Promise(resolve => {
    const onError = () => {
      clearTimeout(timer);
      wall.removePhoto(id);
      resolve();
    };
    const timer = setTimeout(onError, 8000);
    wall.addPhoto({
      id, dataUrl: src, onError,
      onLoad() {
        clearTimeout(timer);
        ready.add(id);
        resolve();
      },
    });
  }));
  return Promise.all(loaded).then(() => playable(rows, ready));
}

// One callback per stage. On skip, detach before stopping the scene to avoid
// treating the synchronous stop notification as a completed show.
function stageEvent(signal, start, detach) {
  return new Promise(resolve => {
    const finish = () => {
      signal.removeEventListener('abort', finish);
      detach();
      resolve();
    };
    signal.addEventListener('abort', finish, { once: true });
    start(finish);
  });
}

export function startGift(canvas, gift, showError) {
  const view = new GiftView(gift);
  const sound = new SoundEngine({ deferStart: true, music: gift.music });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { music, nextSong, skip, replay, photos, open } = view.buttons;
  const { blessing } = gift;
  const fireSound = (type, detail) => sound.playFireworkEvent(type, detail);
  const scene = new Experience(canvas, {
    paused: true,
    keepTreeAfterShow: true,
    onError: msg => {
      gestures.stop();
      director.skip();
      sound.setPageHidden(true);
      showError(msg);
    },
    onFocusChange: id => { if (id) sound.playSfx('flip'); },
    onSpark: () => sound.playSpark(0),
    onFireworkSound: fireSound,
    playFireworksWithoutPhotos: done => finale.play(blessing, done, { standalone: true }),
  });
  scene.setTheme(gift.themeId);
  view.setupDisplay(id => {
    scene.setTheme(id);
    sound.playSfx('theme');
  });
  scene.setAutoRotate(!reduced);
  const tree = scene.treeParticles;
  const name = gift.name?.trim() || blessing.to;
  const count = tree.geometry.getAttribute('position').count;
  let shapesReady = false;
  if (!reduced && gift.shapes) {
    nameCloud(name, count).then(points => {
      if (!points) return;
      tree.bindShapes(heart(count), points);
      shapesReady = true;
    }).catch(error => console.warn('姓名粒子不可用，改为字幕', error));
  }
  const finale = new BlessingFinale(document.querySelector('#blessing-finale'),
    () => scene.targetTheme, fireSound);
  let rows = [];
  const loaded = loadGallery(scene.photoWall, gift.memories).then(result => {
    rows = result;
    photos.hidden = !rows.length;
  });
  const director = new StoryDirector(() => {
    finale.cancel();
    tree.setShape(0, 0);
    scene.setAutoRotate(!reduced);
    scene.finishIntro();
    scene.resetView();
    syncPhotos();
    view.stage('explore');
  });

  function syncPhotos() {
    photos.textContent = scene.mode === 'TREE' ? '浏览照片' : '回到树下';
  }

  const gestures = new GestureControls({
    experience: scene, sound, button: view.buttons.gestures,
    interactive: () => view.root.dataset.stage === 'explore',
    onModeChange: syncPhotos,
    onFireworks: () => {
      scene.applyHandInput(null, 0);
      director.play([fireworks]).catch(error => showError(error.message));
    },
  });

  function intro(signal) {
    scene.paused = false;
    view.stage('intro');
    skip.focus({ preventScroll: true });
    if (reduced) return wait(1600, signal);
    return stageEvent(signal, done => {
      scene.onIntroComplete = done;
      scene.replayIntro();
    }, () => { scene.onIntroComplete = () => {}; });
  }

  async function gallery(signal) {
    await loaded;
    if (signal.aborted) return;
    if (reduced) return view.stills(rows, signal);
    view.stage('memories');
    return memories(rows, scene, view, signal);
  }

  async function dedication(signal) {
    scene.setMode('TREE');
    if (!shapesReady) {
      view.stage('dedication');
      view.show('献给', name);
      return wait(3200, signal);
    }
    view.stage('shapes');
    scene.setAutoRotate(false);
    await wait(SHAPE_MS, signal, ms => tree.setShape(...shapeAt(ms)));
    if (!signal.aborted) scene.setAutoRotate(true);
  }

  async function fireworks(signal) {
    view.stage('fireworks');
    if (reduced) {
      view.show(blessing.sender, blessing.fireworkText);
      return wait(5000, signal);
    }
    for (const step of ending(rows.length)) {
      if (signal.aborted) return;
      if (step === 'text') {
        await stageEvent(signal, done => finale.play(blessing, done), () => finale.cancel());
      } else {
        await stageEvent(signal, done => {
          scene.onPhotoFireworksChange = playing => { if (!playing) done(); };
          const urls = step === 'photoShow' ? rows.slice(0, 3).map(row => row.src) : [];
          if (!scene.startPhotoFireworks(urls)) done();
        }, () => { scene.onPhotoFireworksChange = () => {}; });
      }
    }
  }

  function play() {
    gestures.stop();
    sound.restartMusic();
    director.play([intro, signal => view.letter(signal, reduced), gallery, dedication, fireworks])
      .then(completed => {
        if (completed) return gestures.handController.start();
      })
      .catch(error => showError(error.message));
  }
  const songCount = gift.music?.playlist?.length ?? 0;
  nextSong.hidden = songCount < 2;
  nextSong.onclick = () => sound.nextGiftTrack();
  const songNumber = nextSong.querySelector('span');
  const syncSound = () => {
    if (songCount > 1) {
      const current = sound.giftTrackIndex + 1;
      songNumber.textContent = current + '/' + songCount;
      nextSong.title = '当前第 ' + current + ' 首，点击切换到第 ' + (current % songCount + 1) + ' 首';
    }
    music.textContent = sound.isPlaying ? '静音' : '开启音乐';
    music.setAttribute('aria-pressed', String(sound.isPlaying));
  };
  sound.setOnChange(syncSound);
  syncSound();
  document.addEventListener('visibilitychange', () => sound.setPageHidden(document.hidden));
  open.onclick = () => {
    // Keep both fullscreen and audio unlock in the original user gesture.
    void enterFullscreen();
    play();
  };
  replay.onclick = play;
  music.onclick = () => sound.toggle();
  skip.onclick = () => director.skip();
  photos.onclick = () => {
    const browse = scene.mode === 'TREE';
    scene.setMode(browse ? 'SCATTER' : 'TREE');
    syncPhotos();
  };
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || getFullscreenElement()) return;
    if (director.run) director.skip();
    else if (scene.mode === 'FOCUS') scene.exitFocus();
  });
}
