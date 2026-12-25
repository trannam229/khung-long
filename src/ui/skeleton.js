// Mirrored camera picture with the player's pose drawn as fossil bones. big: full-screen calibration view.
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const BONE = '#f3ead8', AMBER = '#f2a33a', DARK = 'rgba(12,20,16,.75)';

export function drawCamera(g, w, h, video, input, lm, big) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#12211a'; g.fillRect(0, 0, w, h);
  const vw = video?.videoWidth, vh = video?.videoHeight; if (!vw || video.readyState < 2) return;
  const k = Math.max(w / vw, h / vh), dw = vw * k, dh = vh * k, ox = (w - dw) / 2, oy = (h - dh) / 2;
  g.setTransform(-1, 0, 0, 1, w, 0); g.drawImage(video, ox, oy, dw, dh);
  if (big) { g.fillStyle = 'rgba(15,30,22,.46)'; g.fillRect(0, 0, w, h); }
  if (!lm) return;
  const X = (i) => ox + lm[i].x * dw, Y = (i) => oy + lm[i].y * dh, ok = (i) => (lm[i].visibility ?? 1) > 0.4;
  const size = Math.hypot(X(11) - X(12), Y(11) - Y(12)), r = Math.max(big ? 5 : 2.5, size * (big ? 0.055 : 0.085));
  g.lineCap = 'round';
  for (const [colour, grow] of [[DARK, big ? 3 : 1.5], [BONE, 0]]) {
    g.fillStyle = g.strokeStyle = colour;
    for (const [a, b] of BONES) {
      if (!ok(a) || !ok(b)) continue;
      const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b), l = Math.hypot(x2 - x1, y2 - y1); if (l < 1) continue;
      const ux = (x2 - x1) / l, uy = (y2 - y1) / l, e = Math.min(r * 1.6, l * 0.2);
      g.lineWidth = r * 1.15 + grow * 2; g.beginPath(); g.moveTo(x1 + ux * e, y1 + uy * e); g.lineTo(x2 - ux * e, y2 - uy * e); g.stroke();
      for (const [x, y] of [[x1 + ux * e, y1 + uy * e], [x2 - ux * e, y2 - uy * e]]) for (const s of [-1, 1]) { g.beginPath(); g.arc(x - uy * s * r * 0.62, y + ux * s * r * 0.62, r * 0.78 + grow, 0, 7); g.fill(); }
    }
    if (ok(0)) { g.lineWidth = r * 0.9 + grow * 2; g.beginPath(); g.ellipse(X(0), Y(0) - size * 0.1, size * 0.27, size * 0.36, 0, 0, 7); g.stroke(); }
  }
  g.fillStyle = AMBER; for (const i of [15, 16]) if (ok(i)) { g.beginPath(); g.arc(X(i), Y(i), r * 2 * (1 + 0.5 * (input?.flapPower ?? 0)), 0, 7); g.fill(); }
}
