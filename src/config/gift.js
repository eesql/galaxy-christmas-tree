import { THEMES } from './themes.js';

export function modeOf(search) {
  const query = new URLSearchParams(search);
  if (query.has('s')) return 'shared';
  return query.get('gift') === '1' ? 'gift' : 'editor';
}

export const asset = (path, base = import.meta.env?.BASE_URL ?? './') => base + path;

export const gift = {
  greeting: 'Merry Christmas',
  themeId: 'pinkGold',
  name: '亲爱的你',
  shapes: true,
  blessing: {
    to: '致亲爱的你',
    lines: [
      '今年，想送你一棵特别的圣诞树。',
      '我把一起看过的风景，',
      '悄悄藏进了每一颗星星里。',
      '现在，陪我再看一遍吧。',
    ],
    sender: '圣诞老人',
    fireworkText: '愿你岁岁平安',
  },
  // 放入 public/audio 后可改为 { src: 'audio/gift.mp3', volume: 0.55, loop: true }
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
