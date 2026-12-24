import { THEMES } from './themes.js';

export function modeOf(search) {
  const query = new URLSearchParams(search);
  if (query.has('s')) return 'shared';
  return query.get('gift') === '1' ? 'gift' : 'editor';
}

export const asset = (path, base = import.meta.env?.BASE_URL ?? './') => base + path;

const recipient = '亲爱的小朋友';

export const gift = {
  greeting: 'Merry Christmas',
  themeId: 'pinkGold',
  name: recipient,
  showCaptions: false,
  shapes: true,
  blessing: {
    to: '致' + recipient,
    lines: [
      '今年，想送你一棵特别的圣诞树。',
      '我把一起看过的风景，',
      '悄悄藏进了每一颗星星里。',
      '现在，陪我再看一遍吧。',
    ],
    sender: '圣诞老人',
    fireworkText: '愿你岁岁平安',
  },
  // gift-media/music/ 下的 MP3 优先于此处的默认配乐。
  music: null,
  memories: [
    ['12.18', '第一场雪落下时，我们都忘了撑伞。'],
    ['12.19', '走过长长的雪地，窗里还有一盏灯。'],
    ['12.20', '你把围巾借给了我们堆的小雪人。'],
    ['12.21', '那晚月光很好，一只鹿也停下了脚步。'],
    ['12.22', '树下的礼物，已经悄悄写上你的名字。'],
    ['12.23', '烟花亮起的那一秒，我许了一个愿。'],
  ].map(([date, caption], index) => ({
    id: 'winter-' + index, src: 'memories/0' + (index + 1) + '.webp',
    date, caption, duration: 5000,
  })),
};

export function prepareGift(config) {
  const memories = config.memories.slice(0, 25);
  if (new Set(memories.map(row => row.id)).size !== memories.length ||
      memories.some(row => !row.id)) throw new Error('照片 ID 不能为空或重复');
  return {
    ...config,
    themeId: Object.hasOwn(THEMES, config.themeId) ? config.themeId : 'classicEmerald',
    music: config.music && { ...config.music, src: asset(config.music.src) },
    memories: memories.map(row => ({ ...row, src: asset(row.src) })),
  };
}

// Vite 已解析素材 URL（可能包含子目录和哈希），不要再拼接 BASE_URL。
export function withMedia(config, photos, music) {
  const order = new Intl.Collator('zh-CN', { numeric: true });
  const paths = Object.keys(photos).sort(order.compare).slice(0, 25);
  const playlist = Object.keys(music).sort(order.compare).map(path => music[path]);
  return {
    ...config,
    memories: paths.length ? paths.map((path, i) => ({
      id: 'local-' + i, src: photos[path], duration: 5000,
    })) : config.memories,
    music: playlist.length
      ? { volume: 0.55, loop: true, ...config.music, src: playlist[0], playlist }
      : config.music,
  };
}
