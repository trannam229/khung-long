// Topographic contour lines behind the paper pages: marching squares over value noise, drawn once per size.
export function contours(host, seed) {
  const c = host.querySelector(':scope > canvas') ?? host.insertAdjacentElement('afterbegin', document.createElement('canvas'));
  const w = innerWidth, h = innerHeight, d = Math.min(2, devicePixelRatio || 1), S = 14; c.className = 'topo'; c.ariaHidden = 'true'; c.width = w * d; c.height = h * d;
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, k = y - j, u = f * f * (3 - 2 * f), v = k * k * (3 - 2 * k); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const nx = Math.ceil(w / S) + 1, ny = Math.ceil(h / S) + 1, f = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = i * S / 330, y = j * S / 330; f[j * nx + i] = noise(x, y) * 0.72 + noise(x * 2.3 + 9, y * 2.3) * 0.22 + noise(x * 5, y * 5 + 7) * 0.06; }
  const g = c.getContext('2d'); g.scale(d, d); g.strokeStyle = '#f3ead8';
  for (let n = 0; n < 22; n++) {
    const L = 0.12 + n * 0.035; g.globalAlpha = n % 5 ? 0.075 : 0.15; g.lineWidth = n % 5 ? 1 : 1.4; g.beginPath();
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = f[j * nx + i], b = f[j * nx + i + 1], e = f[(j + 1) * nx + i + 1], z = f[(j + 1) * nx + i], p = [];
      if (a > L !== b > L) p.push(i + (L - a) / (b - a), j); if (b > L !== e > L) p.push(i + 1, j + (L - b) / (e - b)); if (z > L !== e > L) p.push(i + (L - z) / (e - z), j + 1); if (a > L !== z > L) p.push(i, j + (L - a) / (z - a));
      for (let q = 0; q + 3 < p.length; q += 4) { g.moveTo(p[q] * S, p[q + 1] * S); g.lineTo(p[q + 2] * S, p[q + 3] * S); }
    }
    g.stroke();
  }
}
