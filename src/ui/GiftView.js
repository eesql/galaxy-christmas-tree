import { THEMES, THEME_ORDER } from '../config/themes.js';
import { enterFullscreen, exitFullscreen, getFullscreenElement, isFullscreenSupported } from './MobileLandscape.js';
import { winterSky } from './winterSky.js';
import { wait } from '../story/StoryDirector.js';

export const letterMs = lines =>
  Math.max(10000, Array.from(lines.join('')).length * 38 + lines.length * 120 + 3000);

export function pages(lines, width, height) {
  if (width < 1 || height < 1) throw new RangeError('页面尺寸过小');
  const rows = [];
  for (const line of lines) {
    const chars = Array.from(line);
    while (chars.length) rows.push(chars.splice(0, width).join(''));
  }
  const result = [];
  while (rows.length) result.push(rows.splice(0, height));
  return result;
}

export class GiftView {
  constructor(gift) {
    this.gift = gift;
    this.wait = wait;
    this.root = document.querySelector('#gift');
    this.cover = this.root.querySelector('.gift-cover');
    this.message = this.root.querySelector('.gift-message');
    this.date = this.root.querySelector('strong');
    this.copy = this.root.querySelector('p');
    this.root.querySelector('h1').textContent = gift.greeting;
    this.root.querySelector('address').textContent = gift.blessing.to;
    this.root.querySelector('.gift-signature').textContent = gift.greeting;
    this.buttons = Object.fromEntries([...this.root.querySelectorAll('button')].map(b => [b.name, b]));
    this.root.hidden = false;
    this.stage('cover');
    new ResizeObserver(() => winterSky(this.cover.querySelector('canvas'))).observe(this.cover);
  }

  setupDisplay(onThemeChange) {
    const select = this.root.querySelector('.gift-theme select');
    for (const id of THEME_ORDER) select.add(new Option(THEMES[id].name, id));
    const applyTheme = id => {
      const theme = THEMES[id];
      this.root.dataset.theme = id;
      this.root.style.setProperty('--gift-swatch', theme.swatch);
      this.root.style.setProperty('--gift-accent', theme.accent);
      this.root.style.setProperty('--gift-text', theme.textColor);
      select.title = '切换主题 · ' + theme.name;
    };
    select.value = this.gift.themeId;
    applyTheme(select.value);
    select.onchange = () => {
      applyTheme(select.value);
      onThemeChange(select.value);
    };

    const button = this.buttons.fullscreen;
    const sync = () => {
      const active = Boolean(getFullscreenElement());
      button.hidden = !active && !isFullscreenSupported();
      button.title = active ? '退出全屏' : '进入全屏';
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(active));
    };
    button.onclick = () => getFullscreenElement() ? exitFullscreen() : enterFullscreen();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    sync();
  }

  stage(name) {
    this.root.dataset.stage = name;
    this.cover.hidden = name !== 'cover';
    this.message.hidden = true;
    document.querySelector('#scene').inert = name !== 'explore';
  }

  show(title, body) {
    this.date.textContent = title;
    this.copy.textContent = body;
    this.message.hidden = false;
  }

  caption(row) {
    if (this.gift.showCaptions && (row?.date || row?.caption)) this.show(row.date, row.caption);
    else this.message.hidden = true;
  }

  async letter(signal, reduced) {
    this.stage('letter');
    const { to, lines } = this.gift.blessing;
    const chunks = pages(lines, Math.max(17, Math.min(22, Math.floor(innerWidth / 23))), innerHeight < 500 ? 3 : 5);
    const duration = letterMs(lines) / Math.max(1, chunks.length);
    for (const chunk of chunks) {
      this.show(to, reduced ? chunk.join('\n') : '');
      if (!reduced) {
        const spans = chunk.map(line => {
          const span = document.createElement('span');
          span.textContent = line;
          span.style.opacity = '0';
          this.copy.append(span);
          return span;
        });
        for (const span of spans) {
          span.style.opacity = '1';
          span.animate([{ opacity: 0 }, { opacity: 1 }], 600);
          await wait(720, signal);
        }
      }
      const reveal = reduced ? 0 : chunk.length * 720;
      await wait(Math.max(duration - reveal, 3200), signal);
    }
  }

  async stills(rows, signal) {
    this.stage('stills');
    const image = this.root.querySelector('.gift-still');
    for (const row of rows) {
      image.src = row.src;
      image.alt = row.caption || '回忆照片';
      this.caption(row);
      await wait(row.duration, signal);
    }
  }
}
