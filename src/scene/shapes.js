// Separate the target order from the tree's vertex order so each part of the
// tree contributes to the full silhouette, regardless of the quality preset.
export function sample(points, count) {
  if (!points.length) return null;
  const result = new Float32Array(3 * count);
  for (let i = 0; i < count; i++) {
    const index = Math.floor(((i * 0.61803398875) % 1) * points.length);
    result.set(points[index], i * 3);
  }
  return result;
}

export function heart(count) {
  const cloud = new Float32Array(3 * count);
  let seed = 713;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // Weight points by the area swept out along the contour. Sampling uniform
  // angles makes both cusps excessively bright and leaves a vertical seam.
  let i = 0;
  while (i < cloud.length) {
    const t = random() * Math.PI * 2;
    const x = Math.sin(t) ** 3;
    const y = (13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t) + 2.5) / 16;
    const dx = 3 * Math.sin(t) ** 2 * Math.cos(t);
    const dy = (-13*Math.sin(t) + 10*Math.sin(2*t) + 6*Math.sin(3*t) + 4*Math.sin(4*t)) / 16;
    if (2 * random() > Math.abs(x * dy - y * dx) + 0.08) continue;
    const radius = Math.sqrt(1 - random() ** 2.5);
    cloud[i++] = radius * x + (random() - 0.5) * 0.04;
    cloud[i++] = radius * y + (random() - 0.5) * 0.04;
    cloud[i++] = (random() - 0.5) * Math.sqrt(1 - radius * radius) * 0.83;
  }
  return cloud;
}

export function textCloud(rgba, width, height, count) {
  const pixels = [];
  const scale = 2 / Math.max(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[4 * (y * width + x) + 3] > 128) {
        pixels.push([(x + 0.5 - width / 2) * scale, (height / 2 - y - 0.5) * scale, 0]);
      }
    }
  }
  return sample(pixels, count);
}

export async function nameCloud(name, count) {
  if (!name.trim()) return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const font = '600 128px "Songti SC", "Noto Serif CJK SC", Georgia, serif';
  await document.fonts?.load(font, name);
  ctx.font = font;
  const width = Math.ceil(ctx.measureText(name).width) + 20;
  // Very long dedications are easier to read as wrapped text.
  if (width > 1400) return null;
  canvas.width = width;
  canvas.height = 164;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, width / 2, canvas.height / 2);
  return textCloud(ctx.getImageData(0, 0, width, canvas.height).data, width, canvas.height, count);
}

export const SHAPE_MS = 10000;
export function shapeAt(ms) {
  const ease = x => x * x * (3 - 2 * x);
  if (ms >= SHAPE_MS) return [0, 0];
  if (ms < 2000) return [ease(ms / 2000), 0];
  if (ms < 4000) return [1, 0];
  if (ms < 6000) return [1, ease((ms - 4000) / 2000)];
  return [ease(Math.min(1, (SHAPE_MS - ms) / 1000)), 1];
}
