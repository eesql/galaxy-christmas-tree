import './gift.css';
import { Experience } from '../scene/Experience.js';
import { SoundEngine } from '../audio/SoundEngine.js';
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
  const { music, skip, replay, photos, open } = view.buttons;
  const { blessing } = gift;
  const fireSound = (type, detail) => sound.playFireworkEvent(type, detail);
  const scene = new Experience(canvas, {
    paused: true,
    keepTreeAfterShow: true,
    onError: msg => {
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
  scene.setAutoRotate(!reduced);
  const finale = new BlessingFinale(document.querySelector('#blessing-finale'),
    () => scene.targetTheme, fireSound);
  let rows = [];
  const loaded = loadGallery(scene.photoWall, gift.memories).then(result => {
    rows = result;
    photos.hidden = !rows.length;
  });
  const director = new StoryDirector(() => {
    finale.cancel();
    scene.finishIntro();
    scene.resetView();
    photos.textContent = '浏览照片';
    view.stage('explore');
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
    sound.restartMusic();
    director.play([intro, signal => view.letter(signal, reduced), gallery, fireworks])
      .catch(error => showError(error.message));
  }
  const syncSound = () => {
    music.textContent = sound.isPlaying ? '静音' : '开启音乐';
    music.setAttribute('aria-pressed', String(sound.isPlaying));
  };
  sound.setOnChange(syncSound);
  document.addEventListener('visibilitychange', () => sound.setPageHidden(document.hidden));
  open.onclick = replay.onclick = play;
  music.onclick = () => sound.toggle();
  skip.onclick = () => director.skip();
  photos.onclick = () => {
    const browse = scene.mode === 'TREE';
    scene.setMode(browse ? 'SCATTER' : 'TREE');
    photos.textContent = browse ? '回到树下' : '浏览照片';
  };
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (director.run) director.skip();
    else if (scene.mode === 'FOCUS') scene.exitFocus();
  });
}
