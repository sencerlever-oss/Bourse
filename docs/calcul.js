'use strict';
// Calculs du portefeuille. Même règles que Calcul.java (vérifié sur les mêmes données).
const Calcul = (() => {
  const CONTINU = { CRYPTOCURRENCY: 1, CURRENCY: 1, FUTURE: 1 };
  const jour = t => new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
  const paire = c => c + 'EUR=X';
  const continu = q => !!CONTINU[q.ty];
  // st/en : séance des données affichées ; nst/nen : séance annoncée par la Bourse.
  // Passé 45 min après l'ouverture annoncée sans aucun échange, c'est un jour férié.
  const ouvert = (q, now) => !!q && !!q.st && ((now >= q.st && now < q.en) || (now >= q.nst && now < Math.min(q.nst + 2700, q.nen)));
  const pct = q => q && q.pc ? (q.p / q.pc - 1) * 100 : null;
  const symboles = etat => {
    const s = new Set([...etat.lignes.map(l => l.s), ...etat.favoris, ...etat.alertes.map(a => a.s)]);
    if (etat.direct.cible !== 'pf') s.add(etat.direct.cible);
    s.add('^FCHI');
    return [...s];
  };
  const changes = (etat, cours) => [...new Set(etat.lignes.map(l => (cours[l.s] || {}).c).filter(c => c && c !== 'EUR'))].map(paire);
  const portefeuille = (etat, cours) => {
    const L = [], manque = []; let dernier = '';
    for (const l of etat.lignes) {
      const q = cours[l.s], f = q && (q.c === 'EUR' ? { p: 1, pc: 1 } : cours[paire(q.c)]);
      if (!q || !f || !f.p) { manque.push(l.s); continue; }
      if (!continu(q)) { const j = jour(q.t); if (j > dernier) dernier = j; }
      L.push({ l, q, f });
    }
    let v = 0, av = 0, cout = 0;
    const lignes = L.map(({ l, q, f }) => {
      const vieux = !continu(q) && jour(q.t) < dernier;
      const val = l.q * q.p * f.p, avant = vieux ? val : l.q * q.pc * (f.pc || f.p), c = l.q * l.pru * f.p;
      v += val; av += avant; cout += c;
      return { s: l.s, val, avant, cout: c, vieux, q, l, fx: f.p };
    });
    return { v, av, d: v - av, pct: av ? (v / av - 1) * 100 : null, cout, gain: v - cout, gainPct: cout ? (v / cout - 1) * 100 : null, lignes, manque };
  };
  const seance = qs => {
    const b = qs.some(q => !continu(q)) ? qs.filter(q => !continu(q)) : qs;
    const j = b.reduce((m, q) => { const d = jour(q.st || q.t); return d > m ? d : m; }, '');
    const c = b.filter(q => q.st && jour(q.st) === j);
    return c.length ? [Math.min(...c.map(q => q.st)), Math.max(...c.map(q => q.en))] : null;
  };
  // Courbe du jour du portefeuille : somme des derniers cours connus à chaque instant.
  const courbe = pf => {
    if (!pf.lignes.length) return null;
    const S = seance(pf.lignes.map(x => x.q)); if (!S) return null;
    const T = [...new Set(pf.lignes.flatMap(x => x.vieux ? [] : x.q.sp.map(p => p[0])).filter(t => t >= S[0] && t <= S[1]))].sort((a, b) => a - b);
    const idx = pf.lignes.map(() => -1);
    const pts = T.map(t => [t, pf.lignes.reduce((s, x, i) => {
      if (x.vieux) return s + x.val;
      while (idx[i] + 1 < x.q.sp.length && x.q.sp[idx[i] + 1][0] <= t) idx[i]++;
      return s + (idx[i] < 0 ? x.avant : x.l.q * x.q.sp[idx[i]][1] * x.fx);
    }, 0)]);
    if (pts.length) pts[pts.length - 1][1] = pf.v;
    return { pts, base: pf.av, de: S[0], a: S[1] };
  };
  const courbeValeur = q => {
    const pts = q.sp.filter(p => p[0] >= q.st && p[0] <= q.en);
    return { pts: pts.length ? pts : q.sp, base: q.pc, de: pts.length ? q.st : (q.sp[0] || [q.t])[0], a: pts.length ? q.en : q.t };
  };
  return { jour, paire, continu, ouvert, pct, symboles, changes, portefeuille, courbe, courbeValeur, seance };
})();
if (typeof module !== 'undefined') module.exports = Calcul;
