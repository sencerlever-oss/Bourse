'use strict';
// La scène : la courbe devient le relief, le jeton (un médiator qui porte un logo) flotte au-dessus du point « maintenant ».
const Scene = (() => {
  const M = 96, $ = id => document.getElementById(id), F = Formes;
  const calme = matchMedia('(prefers-reduced-motion:reduce)');
  let W = 0, H = 0, haut = 0, src = null, cur = null, de = null, vers = null, t0 = 0, duree = 0, boucle = 0, gratte = null, cache = false, suivi = null, face = null, tour = null;
  const DROITE = .82;
  const mesure = () => {
    haut = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--haut')) || 0;
    W = innerWidth; H = $('scene').offsetHeight;
    $('ciel').setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (src) { cur = cible(src); dessine(cur, 0); }
  };
  // réduit une courbe [[t,valeur]…] à M hauteurs
  const reduit = s => {
    const ys = new Array(M).fill(0); let jusque = 0;
    if (!s.pts || s.pts.length < 2) return { ys: ys.map((_, i) => s.vague ? Math.sin(i / M * 7) * .35 : 0), jusque: DROITE, lo: -1, hi: 1, plat: true };
    const larg = Math.max(1, s.a - s.de), fin = s.pts[s.pts.length - 1][0];
    jusque = F.lim((fin - s.de) / larg, .04, 1) * DROITE;
    let j = 0;
    for (let i = 0; i < M; i++) {
      const t = s.de + i / (M - 1) / DROITE * larg;
      while (j + 1 < s.pts.length && s.pts[j + 1][0] <= t) j++;
      const a = s.pts[j], b = s.pts[Math.min(j + 1, s.pts.length - 1)];
      ys[i] = b[0] > a[0] && t > a[0] ? a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / (b[0] - a[0])) : a[1];
    }
    const vals = s.pts.map(p => p[1]).concat(s.base || [], s.compare ? s.compare.map(p => p[1]) : []);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const mini = Math.abs(hi) * .004; // une journée plate reste plate à l'écran
    if (hi - lo < mini) { const m = (hi + lo) / 2; lo = m - mini / 2; hi = m + mini / 2; }
    return { ys, jusque, lo, hi };
  };
  // l'autre courbe, ramenée au même départ
  const reduitCompare = s => {
    const larg = Math.max(1, s.a - s.de); let j = 0;
    return Array.from({ length: M }, (_, i) => {
      const t = s.de + i / (M - 1) / DROITE * larg, P = s.compare;
      while (j + 1 < P.length && P[j + 1][0] <= t) j++;
      const a = P[j], b = P[Math.min(j + 1, P.length - 1)];
      return b[0] > a[0] && t > a[0] ? a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / (b[0] - a[0])) : a[1];
    });
  };
  const bande = () => [haut + 214, H - 46];
  const cible = s => {
    const r = reduit(s), [y0, y1] = bande(), Y = v => y1 - (v - r.lo) / (r.hi - r.lo) * (y1 - y0);
    const pct = s.pct, xs = r.jusque * W, k = r.jusque * (M - 1);
    const ys = r.ys.map(Y), yp = r.plat ? ys[Math.round(k)] : Y(s.pts[s.pts.length - 1][1]);
    return pose({ ys, jusque: r.jusque, base: s.base != null && !r.plat ? Y(s.base) : H + 30, voirBase: s.base != null && !r.plat ? 1 : 0, xs, yp,
      forme: s.forme || F.pour(pct), teinte: s.teinte || F.teinte(pct), sens: pct == null ? 0 : F.lim(pct / .15, -1, 1), trait: r.plat ? 0 : 1, pct, cmp: s.compare && !r.plat ? reduitCompare(s).map(Y) : ys, voirCmp: s.compare && !r.plat ? 1 : 0 });
  };
  // le jeton flotte au-dessus du point ; près du texte de la légende, il se décale à droite du point
  const pose = c => {
    const R = Math.max(...c.forme) * 1.2;
    c.e = 1.2; c.ax = c.xs; c.ay = c.yp - R - 16;
    const plafond = haut + (document.body.classList.contains('a-retour') ? 148 : 137) + R;
    if (c.ax - R < Math.min(W * .62, 250) && c.ay < plafond) {
      c.ay = plafond; if (Math.abs(c.ay - c.yp) < R + 10) c.ax = c.xs + R + 16;
    }
    c.ax = F.lim(c.ax, R + 8, W - R - 8); return c;
  };
  const L = (a, b, k) => a + (b - a) * k;
  const mele = (a, b, k) => {
    const o = {}; for (const c of ['jusque', 'base', 'voirBase', 'xs', 'yp', 'sens', 'trait', 'e', 'ax', 'ay', 'voirCmp']) o[c] = L(a[c], b[c], k);
    o.ys = F.mix(a.ys, b.ys, k); o.cmp = F.mix(a.cmp, b.cmp, k); o.forme = F.mix(a.forme, b.forme, k); o.teinte = F.mix(a.teinte, b.teinte, k); return o;
  };
  const VERT = [10, 122, 81], ROUGE = [194, 44, 75], GRIS = [86, 98, 124];
  const dessine = (c, tps) => {
    const x = i => i / (M - 1) * W, p = c.ys;
    let d = `M-2 ${p[0].toFixed(1)}`, tr = `M0 ${p[0].toFixed(1)}`;
    for (let i = 0; i < M; i++) {
      const passe = x(i) > c.xs, y = passe ? c.yp : p[i], pt = `L${x(i).toFixed(1)} ${y.toFixed(1)}`;
      if (passe && i && x(i - 1) <= c.xs) { const q = `L${c.xs.toFixed(1)} ${c.yp.toFixed(1)}`; d += q; tr += q; }
      d += pt; if (!passe) tr += pt;
    }
    $('sol').setAttribute('d', `${d}L${W + 2} ${H + 2}L-2 ${H + 2}Z`);
    $('trait').setAttribute('d', tr);
    const s = c.sens, coul = F.css(s >= 0 ? F.mix(GRIS, VERT, Math.min(1, s)) : F.mix(GRIS, ROUGE, Math.min(1, -s)));
    $('trait').style.stroke = coul; $('trait').style.opacity = c.trait; $('point').style.opacity = c.trait;
    $('point').setAttribute('cx', c.xs); $('point').setAttribute('cy', c.yp); $('point').style.fill = coul;
    const v = $('veille'); v.setAttribute('x1', 0); v.setAttribute('x2', W); v.setAttribute('y1', c.base); v.setAttribute('y2', c.base); v.style.opacity = c.voirBase * .5;
    const vt = $('veille-txt'); vt.style.top = c.base + 'px'; vt.style.opacity = c.voirBase;
    let dc = ''; for (let i = 0; i < M && x(i) <= c.xs + .5; i++) dc += `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${c.cmp[i].toFixed(1)}`;
    $('compare').setAttribute('d', dc); $('compare').style.opacity = c.voirCmp;
    const vit = src && src.vivant && !calme.matches ? tps / 1000 : 0, flotte = Math.sin(vit * 1.6) * 3;
    let sx = 1; // la pièce se retourne quand le logo change
    if (tour) {
      const k = F.lim((tps - tour.t) / 420, 0, 1); sx = Math.abs(Math.cos(k * Math.PI));
      if (k >= .5 && tour.html != null) { $('astre-logo').innerHTML = tour.html; tour.html = null; }
      if (k >= 1) tour = null;
    }
    const a = $('astre'); $('astre-forme').setAttribute('d', F.chemin(c.forme));
    a.setAttribute('transform', `translate(${c.ax.toFixed(2)} ${(c.ay + flotte).toFixed(2)}) scale(${c.e.toFixed(3)})`);
    $('astre-logo').setAttribute('transform', `scale(${Math.max(.02, sx).toFixed(3)} 1)`);
    $('astre-forme').style.fill = F.css(c.teinte); a.style.opacity = cache ? 0 : 1;
  };
  const visage = s => { // logo ou dessin à porter
    const html = s.logo ? Logos.rond(s.logo, s.logoNom) : s.dessin || '';
    if (html === face) return; const premier = face == null; face = html;
    if (premier || calme.matches || cache) { $('astre-logo').innerHTML = html; tour = null; } else tour = { t: performance.now(), html };
  };
  const ressort = k => 1 - Math.exp(-6.2 * k) * Math.cos(5.2 * k); // petit dépassement
  const image = t => {
    boucle = 0;
    if (vers) {
      const k = F.lim((t - t0) / duree, 0, 1);
      cur = mele(de, vers, k >= 1 ? 1 : ressort(k)); if (k >= 1) vers = null;
    }
    if (cur) dessine(cur, t);
    if (vers || tour || (src && src.vivant && !calme.matches && !document.hidden)) relance();
  };
  const relance = () => { if (!boucle) boucle = requestAnimationFrame(image); };
  const ciel = pct => {
    const c = pct == null || Math.abs(pct) < .05 ? 'calme' : pct > 0 ? 'hausse' : 'baisse';
    document.body.style.setProperty('--ciel', `var(--ciel-${c})`);
  };
  const montrer = (s, ms = 900) => {
    src = s; gratte = null; ciel(s.pct); visage(s);
    $('veille-txt').textContent = s.baseTxt || '';
    $('veille-txt').classList.toggle('sur-ciel', s.pct < 0);
    const c = cible(s);
    if (!cur) { // premier affichage : le jeton éclot sur la courbe
      cur = { ...c, ay: c.yp, e: 0, forme: F.cercle };
    }
    if (calme.matches || !ms) { cur = c; vers = null; } else { de = cur; vers = c; t0 = performance.now(); duree = ms; }
    relance();
  };
  // lecture au doigt
  const touche = x => {
    if (!src || !src.pts || src.pts.length < 2) return;
    const larg = src.a - src.de, t = src.de + F.lim(x / W / DROITE, 0, 1) * larg;
    let p = src.pts[0]; for (const q of src.pts) { if (Math.abs(q[0] - t) < Math.abs(p[0] - t)) p = q; }
    if (gratte === p) return; gratte = p;
    const r = reduit(src), [y0, y1] = bande(), pc = src.base ? (p[1] / src.base - 1) * 100 : null;
    const c = cible(src), xs = F.lim((p[0] - src.de) / larg, 0, 1) * DROITE * W;
    vers = null;
    const n = pose({ ...c, xs, yp: y1 - (p[1] - r.lo) / (r.hi - r.lo) * (y1 - y0), forme: F.pour(pc), teinte: F.teinte(pc), sens: pc == null ? 0 : F.lim(pc / .15, -1, 1), pct: pc });
    n.trait = 1; ciel(pc);
    de = cur; vers = n; t0 = performance.now(); duree = calme.matches ? 1 : 180; relance();
    if (suivi) suivi(p[1], pc, p[0]);
  };
  const lache = () => { if (!gratte) return; gratte = null; montrer(src, 420); if (suivi) suivi(null); };
  addEventListener('resize', mesure);
  document.addEventListener('visibilitychange', relance);
  return { montrer, mesure, touche, lache, surLecture: f => { suivi = f; }, cacherAstre: v => { cache = v; if (cur) dessine(cur, 0); relance(); },
    position: () => { const c = src ? cible(src) : cur; return { x: c.ax, y: c.ay, e: c.e, forme: c.forme, teinte: c.teinte, face }; }, lit: () => gratte, repeint: () => { if (src) visage(src); relance(); } };
})();
