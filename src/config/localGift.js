import { withMedia } from './gift.js';

// This module is only imported by the dev server and the explicit gift build.
export function loadLocalGift(config) {
  const photos = import.meta.glob('/gift-media/photos/*.{[jJ][pP][gG],[jJ][pP][eE][gG],[pP][nN][gG],[wW][eE][bB][pP]}',
    { eager: true, query: '?url', import: 'default' });
  const music = import.meta.glob('/gift-media/music/*.[mM][pP]3',
    { eager: true, query: '?url', import: 'default' });
  return withMedia(config, photos, music);
}
