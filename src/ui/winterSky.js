// The cover is a static illustration. Repaint only on resize, with a stable seed.
export function winterSky(canvas) {
  const ctx = canvas.getContext('2d');
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!ctx || !w || !h) return;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = w * scale;
  canvas.height = h * scale;
  ctx.scale(scale, scale);
  let seed = 27;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < w * h / 1120; i++) {
    const x = w * random(), y = h * random(), r = .25 + random() ** 5 * 1.6;
    ctx.fillStyle = '#ffe4b4';
    ctx.globalAlpha = .26 + .74 * random();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (r < 1.61) continue;
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#ffb576';
    ctx.beginPath();
    ctx.moveTo(x, y - 6*r);
    for (const [dx, dy] of [[4,0],[0,6],[-4,0],[0,-6]]) {
      ctx.quadraticCurveTo(x, y, x+dx*r, y+dy*r);
    }
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
  for (const [i, color] of ['#593246', '#321e35', '#1a132a', '#0a0b19'].entries()) {
    ctx.fillStyle = color;
    const size = Math.min(w, h) * (.08 + i * .045);
    for (let x = -size; x < w + size; x += size * .16) {
      const edge = Math.abs(x / w - .5) * 2;
      const base = h * (1.01 + i*.043 - edge**2 * .29 + .035 * Math.sin(13*x/w + i));
      const height = size * (.35 + random() * .95) * (.65 + edge);
      ctx.fillRect(x, base - 1, size * .17, h);
      for (let j = 0; j < 7; j++) {
        const y = base - height * (1 - j * .116);
        const span = height * (.04 + .025 * j);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + span, y + height * .32);
        ctx.lineTo(x, y + height * .28);
        ctx.lineTo(x - span, y + height * .32);
        ctx.fill();
      }
    }
  }
}
