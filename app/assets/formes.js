'use strict';
// Une forme = 120 rayons autour d'un centre. Même nombre partout : on passe de l'une à l'autre par interpolation.
const Formes = (() => {
  const N = 120, TAU = Math.PI * 2;
  const gen = f => Array.from({ length: N }, (_, i) => f(i / N * TAU - Math.PI / 2));
  const cercle = gen(() => 40);
  // Médiator : enveloppe de trois disques. Il pointe vers le haut quand ça monte, vers le bas quand ça baisse,
  // et s'effile avec la force. Le centre reste assez large pour porter un logo.
  const memo = {};
  const mediator = (force, bas) => {
    const cle = Math.round(force * 50) + (bas ? 'b' : 'h');
    if (memo[cle]) return memo[cle];
    const f = Math.round(force * 50) / 50, D = 22 * f, ro = 40 - 14 * f, sens = bas ? Math.PI / 2 : -Math.PI / 2;
    const c = [0, 1, 2].map(i => [D * Math.cos(sens + i * TAU / 3), D * Math.sin(sens + i * TAU / 3)]);
    const appui = Array.from({ length: N }, (_, i) => {
      const n = i / N * TAU, x = Math.cos(n), y = Math.sin(n);
      return [x, y, Math.max(...c.map(p => p[0] * x + p[1] * y)) + ro];
    });
    return memo[cle] = gen(t => {
      const x = Math.cos(t), y = Math.sin(t); let m = 1e9;
      for (const [nx, ny, h] of appui) { const d = x * nx + y * ny; if (d > 1e-6) m = Math.min(m, h / d); }
      return m;
    });
  };
  const cloche = (() => {
    const p = [[0, -44], [16, -39], [27, -26], [30, -6], [33, 10], [42, 24], [40, 30], [14, 31], [9, 41], [0, 44]];
    const poly = [...p, ...p.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    return gen(t => {
      const ux = Math.cos(t), uy = Math.sin(t); let m = 0;
      poly.forEach(([x1, y1], i) => {
        const [x2, y2] = poly[(i + 1) % poly.length], ex = x2 - x1, ey = y2 - y1, det = ux * ey - uy * ex;
        if (Math.abs(det) < 1e-9) return;
        const k = (x1 * ey - y1 * ex) / det, s = (x1 * uy - y1 * ux) / det;
        if (k > 0 && s >= -1e-6 && s <= 1 + 1e-6) m = Math.max(m, k);
      });
      return m;
    });
  })();
  const trefle = gen(t => 38 + 6 * Math.cos(4 * t));
  const etoile = gen(t => 38 + 9 * Math.cos(5 * (t + Math.PI / 2)));
  const bilan = gen(t => Math.min(47, 36 / Math.pow(Math.pow(Math.abs(Math.cos(t)), 5) + Math.pow(Math.abs(Math.sin(t)), 5), .2)));
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const lim = (v, a, b) => Math.min(b, Math.max(a, v));
  const pour = pct => {
    if (pct == null || !isFinite(pct)) return cercle;
    const f = Math.sqrt(lim(Math.abs(pct) / 4, 0, 1)), seuil = lim(Math.abs(pct) / .15, 0, 1);
    return mix(cercle, mediator(f, pct < 0), seuil);
  };
  const RGB = { h: [143, 227, 192], b: [255, 179, 190], n: [213, 220, 230] };
  const teinte = pct => {
    const k = pct == null || !isFinite(pct) ? 0 : lim(Math.abs(pct) / .15, 0, 1);
    return RGB.n.map((v, i) => v + ((pct >= 0 ? RGB.h : RGB.b)[i] - v) * k);
  };
  const css = c => `rgb(${c.map(Math.round).join(',')})`;
  const chemin = (r, cx = 0, cy = 0, e = 1, rot = 0) => {
    const P = r.map((v, i) => { const t = i / N * TAU - Math.PI / 2 + rot; return [cx + v * e * Math.cos(t), cy + v * e * Math.sin(t)]; });
    let d = '';
    for (let i = 0; i < N; i++) {
      const a = P[i], b = P[(i + 1) % N], mx = ((a[0] + b[0]) / 2).toFixed(2), my = ((a[1] + b[1]) / 2).toFixed(2);
      d += i ? `Q${a[0].toFixed(2)} ${a[1].toFixed(2)} ${mx} ${my}` : `M${mx} ${my}`;
    }
    const a = P[0], b = P[1];
    return d + `Q${a[0].toFixed(2)} ${a[1].toFixed(2)} ${((a[0] + b[0]) / 2).toFixed(2)} ${((a[1] + b[1]) / 2).toFixed(2)}Z`;
  };
  return { cercle, mediator, cloche, trefle, etoile, bilan, mix, pour, teinte, css, chemin, lim };
})();
if (typeof module !== 'undefined') module.exports = Formes;
