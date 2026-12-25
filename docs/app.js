'use strict';
(() => {
const F = Formes, C = Calcul, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calme = matchMedia('(prefers-reduced-motion:reduce)');

/* ---------- pont avec Android ---------- */
const attente = {}; let nAppel = 0;
window.__rep = (id, ok, data) => { const p = attente[id]; if (!p) return; delete attente[id]; ok ? p.res(data) : p.rej(new Error(data)); };
const natif = (m, ...a) => new Promise((res, rej) => { const id = 'a' + (++nAppel); attente[id] = { res, rej }; window.Natif.appel(id, m, JSON.stringify(a)); });

/* ---------- données ---------- */
const INDICES = [['^FCHI', 'CAC 40'], ['^STOXX50E', 'Euro Stoxx 50'], ['^GDAXI', 'DAX'], ['^FTSE', 'FTSE 100'], ['^GSPC', 'S&P 500'], ['^IXIC', 'Nasdaq'], ['^N225', 'Nikkei 225']];
const AUTRES = [['EURUSD=X', 'Euro en dollars'], ['GC=F', 'Or (once)'], ['BZ=F', 'Pétrole Brent'], ['BTC-EUR', 'Bitcoin']];
const FRANCE = [['MC.PA', 'LVMH'], ['TTE.PA', 'TotalEnergies'], ['OR.PA', "L'Oréal"], ['RMS.PA', 'Hermès'], ['SAN.PA', 'Sanofi'], ['AIR.PA', 'Airbus'], ['SU.PA', 'Schneider Electric'], ['AI.PA', 'Air Liquide'], ['BNP.PA', 'BNP Paribas'], ['CS.PA', 'AXA'], ['SAF.PA', 'Safran'], ['EL.PA', 'EssilorLuxottica'], ['DG.PA', 'Vinci'], ['BN.PA', 'Danone'], ['KER.PA', 'Kering'], ['ACA.PA', 'Crédit Agricole'], ['GLE.PA', 'Société Générale'], ['ORA.PA', 'Orange'], ['ENGI.PA', 'Engie'], ['CAP.PA', 'Capgemini'], ['DSY.PA', 'Dassault Systèmes'], ['HO.PA', 'Thales'], ['LR.PA', 'Legrand'], ['ML.PA', 'Michelin'], ['RI.PA', 'Pernod Ricard'], ['RNO.PA', 'Renault'], ['SGO.PA', 'Saint-Gobain'], ['STMPA.PA', 'STMicroelectronics'], ['VIE.PA', 'Veolia'], ['PUB.PA', 'Publicis']];
const NOMS = Object.fromEntries([...INDICES, ...AUTRES, ...FRANCE]);
let etat = { lignes: [], favoris: [], alertes: [], noms: {}, direct: { actif: false, cible: 'pf', montants: false } };
const OPTIONS = { accent: 'cobalt', variation: 'pct', tri: 'valeur', masque: false, vibre: true, widget: 'pf', marches: 'jetons' };
const fusion = e => { etat = { ...etat, ...e, options: { ...OPTIONS, ...(e.options || {}) } }; habille(); };
const ACCENTS = { cobalt: [44, 75, 255], framboise: [200, 30, 98], emeraude: [0, 122, 94], encre: [20, 33, 61] };
const accent = () => ACCENTS[etat.options.accent] || ACCENTS.cobalt;
const habille = () => document.documentElement.style.setProperty('--accent', F.css(accent()));
etat.options = { ...OPTIONS };
let cours = {}, infos = { notif: false, promo: true, widget: false }, onglet = 'portefeuille', detail = null, indice = '^FCHI', plage = '1d', serie = null, enCours = false, dernierEssai = 0, plagePf = '1d', compare = false;
const hist = {};
const vusPct = {};

/* ---------- format ---------- */
const nf = (o) => new Intl.NumberFormat('fr-FR', o);
const NF2 = nf({ minimumFractionDigits: 2, maximumFractionDigits: 2 }), NF4 = nf({ minimumFractionDigits: 4, maximumFractionDigits: 4 }), NQ = nf({ maximumFractionDigits: 6 }), NF0 = nf({ maximumFractionDigits: 0 });
const SIGNES = { EUR: '€', USD: '$', GBP: '£', JPY: '¥' };
const prix = (v, c, t) => { if (v == null || !isFinite(v)) return '–'; const s = (Math.abs(v) < 5 && c !== 'EUR' ? NF4 : NF2).format(v); return t === 'INDEX' || t === 'CURRENCY' ? s : `${s}\u00a0${SIGNES[c] || c || ''}`; };
const eur = v => etat.options.masque ? '••••\u00a0€' : `${(Math.abs(v) >= 100000 ? NF0 : NF2).format(v)}\u00a0€`;
const signe = v => (v > 0 ? '+' : v < 0 ? '−' : '');
const fpct = v => v == null || !isFinite(v) ? '–' : `${Math.abs(v) < .005 ? '' : signe(v)}${NF2.format(Math.abs(v))}\u00a0%`;
const seur = v => `${Math.abs(v) < .005 ? '' : signe(v)}${eur(Math.abs(v))}`;
const cl = v => v == null || Math.abs(v) < .005 ? 'n' : v > 0 ? 'h' : 'b';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nom = s => NOMS[s] || etat.noms[s] || (cours[s] || {}).n || s;
const now = () => Math.floor(Date.now() / 1000);
const heure = t => new Date(t * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const quand = t => new Date(t * 1000).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
const nombre = s => { const v = parseFloat(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return isFinite(v) ? v : NaN; };

/* ---------- pictos ---------- */
const P = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  retour: P('<path d="M15 5l-7 7 7 7"/>'), plus: P('<path d="M12 5v14M5 12h14"/>'), croix: P('<path d="M6 6l12 12M18 6L6 18"/>'),
  portefeuille: P('<path d="M4 8.500h14a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 8.500L14.500 4.500v4M16 13.750h.01"/>'), reglages: P('<path d="M4 7h9M4 17h3M12.500 17H20M18.500 7H20"/><circle cx="15.75" cy="7" r="2.750"/><circle cx="9.750" cy="17" r="2.750"/>'), marches: P('<path d="M5 20V11M12 20V4M19 20v-6"/>'),
  bilan: P('<path d="M5 6.500h14V19H5zM5 10.500h14M9 4v4M15 4v4M9 14.500l2 2 4-3.500"/>'),
  favoris: P('<path d="M12 4l2.4 5 5.4.7-4 3.7 1 5.4L12 16.2 7.200 18.8l1-5.400-4-3.700 5.400-.700z"/>'), alertes: P('<path d="M6 16c1-1 1-3 1-6a5 5 0 0 1 10 0c0 3 0 5 1 6zM10 19.500h4"/>'),
};
const ONGLETS = [['portefeuille', 'Portefeuille', F.mediator(.9)], ['bilan', 'Bilan', F.bilan], ['marches', 'Marchés', F.trefle], ['favoris', 'Favoris', F.etoile], ['alertes', 'Alertes', F.cloche]];

/* ---------- jetons (petites formes) ---------- */
const jeton = (s, pct, logo = s) => `<svg class="jeton" viewBox="-60 -60 120 120" aria-hidden="true" data-j="${esc(s)}" data-p="${pct == null ? '' : pct}"><path></path>${Logos.rond(logo, nom(logo))}</svg>`;
const peint = (svg, pct, forme, teinte) => { const p = $('path', svg); p.setAttribute('d', F.chemin(forme || F.pour(pct))); p.style.fill = F.css(teinte || F.teinte(pct)); };
const anime = (ms, f, fin) => {
  if (calme.matches || !ms) { f(1); fin && fin(); return; }
  const t0 = performance.now(), pas = t => { const k = Math.min(1, Math.max(0, (t - t0) / ms)); f(k); k < 1 ? requestAnimationFrame(pas) : fin && fin(); };
  requestAnimationFrame(pas);
};
const rebond = k => 1 - Math.exp(-6 * k) * Math.cos(6 * k);
// eclore : les jetons partent d'un cercle ; sinon ils passent de l'ancienne variation à la nouvelle
const jetons = (racine, eclore) => $$('.jeton', racine).forEach((svg, i) => {
  const p = svg.dataset.p === '' ? null : +svg.dataset.p, cle = svg.dataset.j, av = vusPct[cle]; vusPct[cle] = p;
  const A = eclore ? F.cercle : F.pour(av === undefined ? p : av), B = F.pour(p), a = eclore ? F.teinte(null) : F.teinte(av === undefined ? p : av), b = F.teinte(p);
  if (!eclore && av === p) return peint(svg, p);
  peint(svg, 0, A, a);
  setTimeout(() => anime(620, k => { const r = k === 1 ? 1 : rebond(k); peint(svg, 0, F.mix(A, B, r), F.mix(a, b, k)); }), eclore ? Math.min(i, 9) * 45 : 0);
});
const fil = q => {
  if (!q || !q.sp || q.sp.length < 2) return '<span></span>';
  const v = q.sp.map(p => p[1]), t = q.sp.map(p => p[0]), lo = Math.min(...v, q.pc), hi = Math.max(...v, q.pc), e = hi - lo || 1, a = t[0], l = Math.max(1, t[t.length - 1] - a);
  const d = q.sp.map((p, i) => `${i ? 'L' : 'M'}${((p[0] - a) / l * 60).toFixed(1)} ${(28 - (p[1] - lo) / e * 26).toFixed(1)}`).join('');
  return `<svg class="fil" viewBox="0 0 60 30" aria-hidden="true"><path d="${d}" stroke="var(--${cl(C.pct(q)) === 'b' ? 'baisse' : 'hausse'})"/></svg>`;
};
const ligne = (s, sous, droite, petit) => { const q = cours[s], p = C.pct(q);
  return `<button class="ligne" data-ouvre="${esc(s)}">${jeton(s, p)}<span style="min-width:0"><span class="nom" style="display:block">${esc(nom(s))}</span><span class="sous" style="display:block">${sous}</span></span>${fil(q)}<span class="chif">${droite || (q ? esc(prix(q.p, q.c, q.ty)) : '–')}${petit || `<small class="${cl(p)}">${fpct(p)}</small>`}</span></button>`; };

/* ---------- état des marchés ---------- */
const etatSeance = qs => {
  const v = qs.filter(Boolean); if (!v.length) return enCours ? 'Chargement des cours' : 'Cours indisponibles';
  const base = v.some(q => !C.continu(q)) ? v.filter(q => !C.continu(q)) : v, o = base.filter(q => C.ouvert(q, now()));
  if (o.length) { if (o.every(C.continu)) return 'En direct'; return `En direct, ferme à ${heure(Math.max(...o.map(q => q.en)))}`; }
  return `Marché fermé, séance du ${quand(Math.max(...base.map(q => q.t)))}`;
};
const vivant = qs => qs.some(q => q && !C.continu(q) && C.ouvert(q, now()));

/* ---------- légende ---------- */
let affiche = null, valVue = null, titreVu = null;
const legende = (o) => {
  affiche = o; $('#leg-titre').textContent = o.titre; $('#leg-etat').textContent = o.etat || '';
  const d = $('#leg-delta'); d.textContent = o.delta || ''; d.className = o.sens || '';
  const el = $('#leg-valeur');
  if (typeof o.valeur === 'number') {
    const de = typeof valVue === 'number' && titreVu === o.titre ? valVue : o.valeur, a = o.valeur, moi = o;
    anime(de === a ? 0 : 650, k => { if (affiche === moi && !Scene.lit()) el.textContent = o.fmt(de + (a - de) * (1 - Math.pow(1 - k, 3))); });
  } else el.textContent = o.valeur;
  if (titreVu !== null && titreVu !== o.titre && !calme.matches) el.animate([{ transform: 'translateY(16px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
  valVue = o.valeur; titreVu = o.titre;
  el.style.fontSize = ''; const max = innerWidth - 44; requestAnimationFrame(() => { const l = o.fmt ? o.fmt(o.valeur).length : String(o.valeur).length; if (l > 11) el.style.fontSize = Math.max(26, Math.min(46, max / l * 1.75)) + 'px'; });
  $('#mini b').textContent = o.court || (o.fmt ? o.fmt(o.valeur) : o.valeur); const ms = $('#mini span'); ms.textContent = o.mini || ''; ms.className = o.sens || '';
  peint($('#mini svg'), o.pct, o.forme, o.teinte); $('#mini svg g').innerHTML = o.logo ? Logos.rond(o.logo, nom(o.logo)) : '';
};
Scene.surLecture((v, p, t) => {
  if (!affiche) return;
  if (v == null) { legende(affiche); return; }
  $('#leg-valeur').textContent = (affiche.fmtLu || affiche.fmt)(v); const d = $('#leg-delta'); d.textContent = fpct(p); d.className = cl(p);
  $('#leg-etat').textContent = (detail ? plage : onglet === 'portefeuille' ? plagePf : '1d') !== '1d' || onglet === 'bilan' && !detail ? new Date(t * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : `à ${heure(t)}`;
});

/* ---------- scènes de chaque onglet ---------- */
const sceneValeur = (s, titre) => {
  const q = cours[s], p = C.pct(q);
  if (!q) { legende({ titre, valeur: '…', etat: etatSeance([]), pct: null, logo: s }); return { pct: null, logo: s, logoNom: nom(s) }; }
  legende({ titre, valeur: q.p, fmt: v => prix(v, q.c, q.ty), delta: fpct(p), mini: fpct(p), court: titre, sens: cl(p), pct: p, etat: etatSeance([q]), logo: s });
  const c = C.courbeValeur(q);
  return { ...c, compare: detail && s !== '^FCHI' ? face(c, '1d') : null, logo: s, logoNom: nom(s), pct: p, vivant: vivant([q]), baseTxt: `Veille ${prix(q.pc, q.c, q.ty)}` };
};
// le CAC 40 ramené au même départ que la courbe affichée
const facePct = r => { if (r === '1d') return C.pct(cours['^FCHI']); const h = hist['^FCHI' + r]; return h && h.pts.length > 1 ? (h.pts[h.pts.length - 1][1] / h.pts[0][1] - 1) * 100 : null; };
const face = (c, r) => {
  if (!compare || !c || !c.pts) return null;
  const q = cours['^FCHI'], h = hist['^FCHI' + r], pts = r === '1d' ? q && q.sp : h && h.pts, base = r === '1d' ? q && q.pc : pts && pts[0][1];
  if (!pts || !base) return null;
  const L = pts.filter(p => p[0] >= c.de - 86400 * (r === '1d' ? 0 : 5) && p[0] <= c.a + 60).map(p => [p[0], p[1] / base * c.base]);
  return L.length > 1 ? L : null;
};
const meneur = pf => pf.lignes.slice().sort((a, b) => Math.abs(b.val - b.avant) - Math.abs(a.val - a.avant))[0].s;
// valeur passée du portefeuille, à quantités et changes d'aujourd'hui
const passe = (pf, r) => {
  const L = pf.lignes.map(x => ({ h: (hist[x.s + r] || {}).pts, k: x.q.p ? x.val / x.q.p : 0, j: 0 }));
  if (!L.length || L.some(x => !x.h || !x.h.length)) return null;
  const T = [...new Set(L.flatMap(x => x.h.map(p => p[0])))].sort((a, b) => a - b), de = Math.min(...L.map(x => x.h[0][0]));
  const pts = T.map(t => [t, L.reduce((v, x) => { while (x.j + 1 < x.h.length && x.h[x.j + 1][0] <= t) x.j++; return v + x.h[x.j][1] * x.k; }, 0)]);
  const a = Math.max(pts[pts.length - 1][0], ...pf.lignes.map(x => x.q.t)); pts.push([a + 1, pf.v]);
  return { pts, base: pts[0][1], de, a: a + 1 };
};
const scenePour = () => {
  if (detail) return sceneDetail();
  if (onglet === 'portefeuille') {
    if (!etat.lignes.length) return sceneValeur('^FCHI', 'CAC 40');
    const pf = C.portefeuille(etat, cours);
    if (!pf.lignes.length) { legende({ titre: 'Mon portefeuille', valeur: '…', etat: etatSeance([]), pct: null }); return { pct: null }; }
    const qs = pf.lignes.map(x => x.q), m = meneur(pf), h = plagePf !== '1d' && passe(pf, plagePf);
    if (h) {
      const p = (pf.v / h.base - 1) * 100;
      legende({ titre: 'Mon portefeuille', valeur: pf.v, fmt: eur, delta: `${fpct(p)} sur ${PLAGES.find(x => x[0] === plagePf)[1]}`, mini: fpct(p), sens: cl(p), pct: p, etat: 'Avec tes lignes d’aujourd’hui', logo: m });
      return { ...h, compare: face(h, plagePf), logo: m, logoNom: nom(m), pct: p, vivant: false, baseTxt: `Départ ${eur(h.base)}` };
    }
    const c = C.courbe(pf);
    legende({ titre: 'Mon portefeuille', valeur: pf.v, fmt: eur, delta: `${seur(pf.d)}  (${fpct(pf.pct)})`, mini: fpct(pf.pct), sens: cl(pf.pct), pct: pf.pct, etat: etatSeance(qs), logo: m });
    return { ...c, compare: face(c, '1d'), logo: m, logoNom: nom(m), pct: pf.pct, vivant: vivant(qs), baseTxt: `Veille ${eur(pf.av)}` };
  }
  if (onglet === 'bilan') return sceneBilan();
  if (onglet === 'marches') return sceneValeur(indice, nom(indice));
  if (onglet === 'favoris') {
    const f = etat.favoris.filter(s => cours[s]).sort((a, b) => C.pct(cours[b]) - C.pct(cours[a]));
    if (!f.length) { legende({ titre: 'Favoris', valeur: 'Rien à suivre', court: 'Favoris', etat: '', pct: null, forme: F.etoile, teinte: accent() }); return { pct: null, vague: true, forme: F.etoile, teinte: accent() }; }
    const s = f[0], sc = sceneValeur(s, `En tête, ${nom(s)}`); return sc;
  }
  const n = etat.alertes.filter(a => !a.fait).length, T = accent();
  legende({ titre: 'Alertes', valeur: n ? `${n} en veille` : 'Aucune alerte', court: 'Alertes', etat: etat.direct.actif ? 'Notification en direct activée' : 'Notification en direct coupée', pct: null, forme: F.cloche, teinte: T });
  return { pct: null, vague: true, forme: F.cloche, teinte: T };
};
const PLAGES = [['1d', '1 j'], ['5d', '5 j'], ['1mo', '1 mois'], ['6mo', '6 mois'], ['1y', '1 an'], ['5y', '5 ans']];
const sceneDetail = () => {
  const s = detail, q = cours[s];
  if (plage === '1d' || !serie || serie.s !== s || serie.r !== plage || !q) return sceneValeur(s, nom(s));
  const pts = serie.pts, base = pts[0][1], p = (q.p / base - 1) * 100;
  legende({ titre: nom(s), valeur: q.p, fmt: v => prix(v, q.c, q.ty), delta: `${fpct(p)} sur ${PLAGES.find(x => x[0] === plage)[1]}`, mini: fpct(p), court: nom(s), sens: cl(p), pct: p, etat: etatSeance([q]), logo: s });
  const c = { pts, base, de: pts[0][0], a: pts[pts.length - 1][0] };
  return { ...c, compare: s !== '^FCHI' ? face(c, plage) : null, logo: s, logoNom: nom(s), pct: p, vivant: false, baseTxt: `Départ ${prix(base, q.c, q.ty)}` };
};
const scene = ms => { if (!Scene.lit()) Scene.montrer(scenePour(), ms); };

/* ---------- pages ---------- */
const page = (id, html) => { const el = $('#p-' + id); let c = $('.corps', el); if (!c) { el.innerHTML = '<div class="gratte"></div><div class="corps"></div>'; c = $('.corps', el); } if (c.__h !== html) { c.innerHTML = html; c.__h = html; return true; } return false; };
const puceCac = r => { const p = facePct(r); return `<button class="puce cac" data-act="compare" aria-pressed="${compare}"><svg viewBox="0 0 18 4" aria-hidden="true"><path d="M1 2h16"/></svg>CAC 40${compare && p != null ? ` ${fpct(p)}` : ''}</button>`; };
const TRIS = { valeur: (a, b) => b.val - a.val, variation: (a, b) => (C.pct(b.q) || 0) - (C.pct(a.q) || 0), nom: (a, b) => nom(a.s).localeCompare(nom(b.s), 'fr'), ajout: () => 0 };
const VARIATIONS = { pct: "Aujourd'hui, en %", eur: "Aujourd'hui, en €", achat: "Depuis l'achat" };
const variation = x => {
  const o = etat.options.variation; if (o === 'pct') return null;
  const v = o === 'eur' ? x.val - x.avant : x.cout ? (x.val / x.cout - 1) * 100 : null;
  return `<small class="${cl(v)}">${o === 'eur' ? seur(v) : fpct(v)}</small>`;
};
// ce que chaque ligne ajoute ou retire à la journée
const journee = pf => {
  const L = pf.lignes.map(x => ({ s: x.s, v: x.val - x.avant })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), max = Math.max(Math.abs(L[0].v), 1e-9);
  const montre = L.slice(0, 5), reste = L.slice(5).reduce((a, x) => a + x.v, 0), dit = v => etat.options.masque ? `${signe(v)}${NF2.format(Math.abs(v / pf.av * 100))}\u00a0pt` : seur(v);
  const cac = C.pct(cours['^FCHI']), e = cac == null ? 0 : pf.pct - cac, ech = Math.max(Math.abs(pf.pct || 0), Math.abs(cac || 0), .2);
  const barre = (v, m, c) => `<span class="axe"><i class="${c}" style="${v < 0 ? 'right' : 'left'}:50%;width:${Math.max(1, Math.abs(v) / m * 50)}%"></i></span>`;
  return `<h2>Ce qui fait ta journée</h2><div class="apports">${montre.map(x => `<button data-ouvre="${esc(x.s)}">${jeton('ap' + x.s, C.pct(cours[x.s]), x.s)}<span class="nom">${esc(nom(x.s))}</span>${barre(x.v, max, cl(x.v))}<span class="chif ${cl(x.v)}">${dit(x.v)}</span></button>`).join('')}${L.length > 5 ? `<p class="sous">Les autres lignes, ${dit(reste)}</p>` : ''}</div>
  ${cac == null ? '' : `<h2>Face au CAC 40</h2><p class="vide-txt">${Math.abs(e) < .05 ? 'Tu fais jeu égal avec le CAC 40 aujourd’hui.' : `Tu fais ${NF2.format(Math.abs(e))} point${Math.abs(e) >= 2 ? 's' : ''} de ${e > 0 ? 'mieux' : 'moins'} que le CAC 40 aujourd’hui.`}</p><div class="apports duel"><div><span class="nom">Toi</span>${barre(pf.pct, ech, 'moi')}<span class="chif">${fpct(pf.pct)}</span></div><div><span class="nom">CAC 40</span>${barre(cac, ech, 'eux')}<span class="chif">${fpct(cac)}</span></div></div>`}`;
};
const vPortefeuille = () => {
  if (!etat.lignes.length) return `<h2>Ton portefeuille est vide</h2><p class="vide-txt">Ajoute tes actions et tes ETF avec la quantité et le prix d'achat. La courbe suivra alors ta journée à toi, pas celle du CAC 40.</p><button class="bouton" data-act="ajout">Ajouter une ligne</button>`;
  const pf = C.portefeuille(etat, cours), L = pf.lignes.slice().sort(TRIS[etat.options.tri] || TRIS.valeur);
  if (!L.length) return `<h2>Mes lignes</h2>${enCours ? '<p class="vide-txt">Chargement des cours.</p>' : '<p class="vide-txt">Aucun cours reçu. Vérifie ta connexion.</p><button class="bouton clair" data-act="recharge">Réessayer</button>'}${pf.manque.map(s => ligne(s, `${NQ.format(etat.lignes.find(l => l.s === s).q)} titres`)).join('')}`;
  const m = pf.manque.length ? `<p class="erreur">Cours manquant pour ${pf.manque.map(s => esc(nom(s))).join(', ')}. ${pf.manque.length > 1 ? 'Ces lignes ne comptent' : 'Cette ligne ne compte'} pas dans le total.</p>` : '';
  const puces = `<div class="puces" role="group" aria-label="Période">${PLAGES.filter(x => x[0] !== '5d' && x[0] !== '5y').map(([r, n]) => `<button class="puce" data-plage="${r}" aria-pressed="${r === plagePf}">${n}</button>`).join('')}${puceCac(plagePf)}</div>`;
  return `${puces}<div class="titre"><h2>Mes lignes</h2><button class="cycle" data-act="variation">${VARIATIONS[etat.options.variation]}</button></div>${m}${L.map(x => ligne(x.s, etat.options.masque ? esc(prix(x.q.p, x.q.c)) : `${NQ.format(x.l.q)} × ${esc(prix(x.q.p, x.q.c))}`, esc(eur(x.val)), variation(x))).join('')}${pf.manque.map(s => ligne(s, 'Cours indisponible')).join('')}
  ${L.length > 1 ? journee(pf) : ''}<h2>Depuis l'achat</h2><dl class="faits"><div><dt>Investi</dt><dd>${eur(pf.cout)}</dd></div><div><dt>Plus-value latente</dt><dd class="${cl(pf.gain)}">${seur(pf.gain)}<br>${fpct(pf.gainPct)}</dd></div></dl>
  <div class="actions"><button class="bouton clair" data-act="ajout">Ajouter une ligne</button></div>`;
};
const vMarches = () => {
  const F2 = FRANCE.map(([s, n]) => [s, n, C.pct(cours[s])]).filter(x => x[2] != null).sort((a, b) => b[2] - a[2]), max = F2.length ? Math.max(...F2.map(x => Math.abs(x[2])), .5) : 1;
  const bar = L => L.map(([s, n, p]) => `<button data-ouvre="${s}" class="${p < 0 ? 'neg' : ''}">${jeton('ba' + s, p, s)}<span class="nom">${esc(n)}</span><span class="piste"><i style="width:${Math.max(1.5, Math.abs(p) / max * 100)}%"></i></span><span class="chif" style="min-width:0">${fpct(p)}</span></button>`).join('');
  const up = F2.filter(x => x[2] > 0).slice(0, 5), dn = F2.filter(x => x[2] < 0).slice(-5).reverse();
  return `<div class="puces" role="group" aria-label="Indice affiché">${INDICES.map(([s, n]) => `<button class="puce" data-indice="${s}" aria-pressed="${s === indice}">${esc(n)}</button>`).join('')}</div>
  <div class="titre"><h2>Grandes valeurs françaises</h2>${F2.length ? `<div class="seg" role="group" aria-label="Présentation">${[['jetons', 'Jetons'], ['classement', 'Classement']].map(([v, n]) => `<button data-marches="${v}" aria-pressed="${etat.options.marches === v}">${n}</button>`).join('')}</div>` : ''}</div>${F2.length && etat.options.marches === 'jetons' ? `<div class="tuiles">${F2.map(([s, n, p]) => `<button data-ouvre="${s}">${jeton('tu' + s, p, s)}<span class="nom">${esc(n)}</span><span class="${cl(p)}">${fpct(p)}</span></button>`).join('')}</div>` : F2.length ? `<div class="barres" data-cle="barres">${up.length ? `<p class="sous">Plus fortes hausses</p>${bar(up)}` : ''}${dn.length ? `<p class="sous" style="margin-top:10px">Plus fortes baisses</p>${bar(dn)}` : ''}</div>` : `<p class="vide-txt">${enCours ? 'Chargement des cours.' : 'Aucun cours reçu. Vérifie ta connexion.'}</p>${enCours ? '' : '<button class="bouton clair" data-act="recharge">Réessayer</button>'}`}
  <h2>Indices</h2>${INDICES.map(([s]) => ligne(s, cours[s] ? (C.ouvert(cours[s], now()) ? 'Ouvert' : 'Fermé') : '')).join('')}<h2>Devises et matières</h2>${AUTRES.map(([s]) => ligne(s, esc(s.replace(/=.*/, '')))).join('')}`;
};
const WEB = window.__web, LMONT = `Montrer les montants ${WEB ? 'dans la notification' : "sur l'écran verrouillé"}`; // __web : le site, sinon l'application Android
const vFavoris = () => {
  if (!etat.favoris.length) return `<h2>Choisis des valeurs à suivre</h2><p class="vide-txt">Elles s'affichent ici et dans le widget, même si tu n'en possèdes pas.</p><div class="puces" style="flex-wrap:wrap">${FRANCE.slice(0, 6).map(([s, n]) => `<button class="puce" data-suivre="${s}">${esc(n)}</button>`).join('')}</div><button class="bouton" data-act="cherche">Chercher une valeur</button>`;
  return `<h2>Mes favoris</h2><div class="carreaux">${etat.favoris.map(s => {
    const q = cours[s], p = C.pct(q); let d = 'M0 130L170 130', x = 140, y = 130;
    if (q && q.sp.length > 1) { const c = C.courbeValeur(q), v = c.pts.map(k => k[1]).concat(c.base), lo = Math.min(...v), hi = Math.max(...v), e = Math.max(hi - lo, hi * .004), X = t => (t - c.de) / Math.max(1, c.a - c.de) * 140, Y = u => 134 - (u - lo) / e * 38; d = c.pts.map((k, i) => `${i ? 'L' : 'M'}${X(k[0]).toFixed(1)} ${Y(k[1]).toFixed(1)}`).join(''); const l = c.pts[c.pts.length - 1]; x = X(l[0]); y = Y(l[1]); d = d.replace('M', 'M0 ' + Y(c.pts[0][1]).toFixed(1) + 'L'); }
    const ciel = p == null || Math.abs(p) < .05 ? 'calme' : p > 0 ? 'hausse' : 'baisse';
    return `<button class="carreau" data-ouvre="${esc(s)}" style="background:var(--ciel-${ciel})"><svg viewBox="0 0 170 172" preserveAspectRatio="none" aria-hidden="true"><path d="${d}L172 ${y}V174H-2Z" fill="#fff"/><path d="${d}" fill="none" stroke="var(--${p < 0 ? 'baisse' : 'hausse'})" stroke-width="2" stroke-linejoin="round"/></svg>${jeton('fa' + s, p, s).replace('class="jeton"', `class="jeton" style="left:${(x / 170 * 100).toFixed(1)}%;top:${(y / 172 * 100).toFixed(1)}%"`)}<div><span class="nom" style="display:block">${esc(nom(s))}</span><span class="pct ${cl(p)}">${fpct(p)}</span></div><span class="prix">${q ? esc(prix(q.p, q.c, q.ty)) : '–'}</span></button>`; }).join('')}</div>
  <div class="actions"><button class="bouton clair" data-act="cherche">Chercher une valeur</button></div>`;
};
const cibleNom = () => etat.direct.cible === 'pf' ? 'Portefeuille' : nom(etat.direct.cible);
const apercuNotif = () => {
  let p, titre, base, pts, S, sous, sym;
  const pfOk = etat.direct.cible === 'pf' && etat.lignes.length, s = etat.direct.cible === 'pf' ? '^FCHI' : etat.direct.cible;
  if (pfOk) { const pf = C.portefeuille(etat, cours), c = C.courbe(pf); if (!c) return ''; p = pf.pct; base = c.base; pts = c.pts; S = [c.de, c.a]; sym = pf.lignes.reduce((a, b) => b.v > a.v ? b : a).s; titre = `Portefeuille ${fpct(p)}${etat.direct.montants && !etat.options.masque ? `  ${eur(pf.v)}` : ''}`; sous = pf.lignes.slice().sort((a, b) => Math.abs(C.pct(b.q)) - Math.abs(C.pct(a.q))).slice(0, 3).map(x => `${nom(x.s)} ${fpct(C.pct(x.q))}`).join(', '); }
  else { const q = cours[s]; if (!q) return ''; const c = C.courbeValeur(q); p = C.pct(q); base = c.base; pts = c.pts; S = [c.de, c.a]; sym = s; titre = `${nom(s)} ${fpct(p)}`; sous = `${prix(q.p, q.c, q.ty)}, veille ${prix(q.pc, q.c, q.ty)}`; }
  const seg = []; let av = base; for (let t = S[0]; t < S[1] - 60; t += 3600) { const f = Math.min(t + 3600, S[1]), k = pts.filter(x => x[0] >= t && x[0] < f); const v = k.length ? k[k.length - 1][1] : null; seg.push([f - t, v == null ? '' : v >= av ? 'h' : 'b']); if (v != null) av = v; }
  const x = F.lim((pts[pts.length - 1][0] - S[0]) / (S[1] - S[0]), 0, 1) * 100;
  return `<div class="notif" role="img" aria-label="Aperçu de la notification : ${esc(titre)}"><div class="tete"><svg viewBox="-60 -60 120 120"><path d="${F.chemin(F.mediator(.9))}" fill="var(--accent)"/><path d="M-20 14L-6 0L4 8L20 -12" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>Embellie, ${esc(etatSeance(pfOk ? etat.lignes.map(l => cours[l.s]) : [cours[s]]).toLowerCase())}</div><b>${esc(titre)}</b><div class="txt">${esc(sous)}</div><div class="heures">${seg.map(([l, c]) => `<i class="${c}" style="flex:${l}"></i>`).join('')}<svg viewBox="-60 -60 120 120" style="left:${x}%"><path d="${F.chemin(F.pour(p))}" fill="${F.css(F.teinte(p))}" stroke="#fff" stroke-width="6"/>${Logos.rond(sym, nom(sym))}</svg></div></div>`;
};
const inter = (act, on, lab) => `<button class="inter" role="switch" aria-checked="${!!on}" aria-label="${esc(lab)}" data-act="${act}"><svg viewBox="-60 -60 120 120" aria-hidden="true"><path d="${F.chemin(on ? F.trefle : F.cercle)}" fill="#fff"/></svg></button>`;
const texteAlerte = a => { const q = cours[a.s] || {}; return a.type === 'move' ? `Bouge de plus de ${NQ.format(a.v)} % dans la journée` : `Passe ${a.type === 'above' ? 'au-dessus' : 'en dessous'} de ${prix(a.v, q.c, q.ty)}`; };
const vAlertes = () => {
  const cibles = [['pf', 'Portefeuille'], ...[...new Set(['^FCHI', ...etat.lignes.map(l => l.s), ...etat.favoris, ...(etat.direct.cible === 'pf' ? [] : [etat.direct.cible])])].map(s => [s, nom(s)])];
  return `<div class="bloc"><h2>Notification en direct</h2><p>${WEB ? 'Reste dans tes notifications pendant la séance, tant qu’Embellie est ouvert, même derrière une autre application.' : "Reste sur l'écran verrouillé pendant la séance."} Chaque segment est une heure de cotation, en vert si elle a monté, en rouge si elle a baissé.</p>${apercuNotif()}
  <div class="rangee"><span>Afficher pendant la séance</span>${inter('direct', etat.direct.actif, 'Afficher pendant la séance')}</div>
  <div class="rangee"><label for="cible">Valeur suivie</label><select class="choix" id="cible">${cibles.map(([v, n]) => `<option value="${esc(v)}"${v === etat.direct.cible ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
  <div class="rangee"><span>${LMONT}</span>${inter('montants', etat.direct.montants, LMONT)}</div>
  ${infos.notif && !infos.promo ? '<div class="rangee"><span>Android bloque l’affichage en grand sur l’écran verrouillé.</span><button class="bouton clair" data-act="promo">Autoriser</button></div>' : ''}
  <div class="actions"><button class="bouton clair" data-act="apercu">Voir l'aperçu ${WEB ? 'de la notification' : 'sur mon téléphone'}</button></div></div>
  ${WEB ? WEB.installer(infos) : `<div class="bloc"><h2>Widget</h2><p>${infos.widget ? 'Il est sur ton écran d’accueil. Garde le doigt dessus pour changer sa taille.' : 'Ton portefeuille et tes favoris sur l’écran d’accueil, actualisés toutes les 15 minutes environ.'}</p><div class="actions"><button class="bouton clair" data-act="widget">${infos.widget ? 'Ajouter un autre widget' : 'Ajouter le widget'}</button></div></div>`}
  <h2>Alertes de cours</h2>${etat.alertes.length ? etat.alertes.map(a => `<div class="alerte">${jeton('al' + a.id, a.fait ? null : C.pct(cours[a.s]), a.s)}<div><span class="nom" style="display:block">${esc(nom(a.s))}</span><span class="sous" style="white-space:normal">${esc(texteAlerte(a))}${a.fait ? `. Déclenchée ${quand(a.fait)} à ${heure(a.fait)}` : ''}</span></div>${a.fait ? `<button class="rond" style="background:var(--brume)" data-relance="${a.id}" aria-label="Réactiver">${P('<path d="M5 12a7 7 0 1 1 2 5M5 19v-4h4"/>')}</button>` : ''}<button class="rond" style="background:var(--brume)" data-suppr="${a.id}" aria-label="Supprimer l'alerte sur ${esc(nom(a.s))}">${IC.croix}</button></div>`).join('') : '<p class="vide-txt">Ouvre une valeur pour créer une alerte, par exemple « LVMH passe au-dessus de 600 € ».</p>'}
  <div class="actions"><button class="bouton" data-act="alerte-cherche">Créer une alerte</button></div>
  <p class="sous" style="white-space:normal;margin-top:28px">Cours fournis par Yahoo Finance, parfois différés de 15 minutes. Logos fournis par Parqet et Financial Modeling Prep. Tes lignes sont enregistrées ${WEB ? 'seulement dans ce navigateur. Exporte-les depuis les réglages pour en garder une copie ou les ouvrir ailleurs.' : 'sur ce téléphone, et dans ta sauvegarde Android si elle est active.'}</p>`;
};
const vDetail = () => {
  const s = detail, q = cours[s], l = etat.lignes.find(x => x.s === s);
  const puces = `<div class="puces" role="group" aria-label="Période">${PLAGES.map(([r, n]) => `<button class="puce" data-plage="${r}" aria-pressed="${r === plage}">${n}</button>`).join('')}${s === '^FCHI' ? '' : puceCac(plage)}</div>`;
  if (!q) return `${puces}<p class="vide-txt">${enCours ? 'Chargement des cours.' : 'Aucun cours reçu pour cette valeur.'}</p>`;
  const pos = l && C.portefeuille({ ...etat, lignes: [l] }, cours).lignes[0], g = pos ? pos.val - pos.cout : 0;
  const ligneP = l ? `<h2>Ma ligne</h2><dl class="faits"><div><dt>Quantité</dt><dd>${etat.options.masque ? '••••' : NQ.format(l.q)}</dd></div><div><dt>Prix d'achat moyen</dt><dd>${prix(l.pru, q.c)}</dd></div>${pos ? `<div><dt>Valeur</dt><dd>${eur(pos.val)}</dd></div><div><dt>Plus-value latente</dt><dd class="${cl(g)}">${seur(g)}<br>${fpct(pos.cout ? (pos.val / pos.cout - 1) * 100 : null)}</dd></div>` : ''}</dl>` : '';
  const k = q.hi > q.lo ? F.lim((q.p - q.lo) / (q.hi - q.lo), 0, 1) * 100 : 50;
  return `${puces}${ligneP}<div class="actions">${l ? '<button class="bouton" data-act="acheter">Acheter</button><button class="bouton" data-act="vendre">Vendre</button><button class="bouton clair" data-act="ligne">Modifier</button>' : '<button class="bouton" data-act="ligne">Ajouter au portefeuille</button>'}<button class="bouton clair" data-act="alerte">Créer une alerte</button></div>
  <h2>Séance</h2>${q.hi ? `<div class="jauge" role="img" aria-label="Cours entre le plus bas ${prix(q.lo, q.c, q.ty)} et le plus haut ${prix(q.hi, q.c, q.ty)}"><i style="left:${k}%"></i></div><div class="bornes"><span>Plus bas ${prix(q.lo, q.c, q.ty)}</span><span>Plus haut ${prix(q.hi, q.c, q.ty)}</span></div>` : ''}
  ${blocAnnee(s, q)}<h2>Repères</h2><dl class="faits"><div><dt>Clôture de la veille</dt><dd>${prix(q.pc, q.c, q.ty)}</dd></div><div><dt>Dernier échange</dt><dd>${C.jour(q.t) === C.jour(now()) ? '' : quand(q.t) + ' '}${heure(q.t)}</dd></div><div><dt>Place</dt><dd>${esc(q.x || '–')}</dd></div><div><dt>Code</dt><dd>${esc(s)}</dd></div></dl>${Logos.livre(s) ? '' : '<div class="actions"><button class="bouton clair" data-act="logo">Changer de logo</button></div>'}`;
};
// les lignes qui changent de rang glissent jusqu'à leur nouvelle place
const glisse = (el, av) => $$('.ligne', el).forEach(b => { const d = (av[b.dataset.ouvre] ?? b.offsetTop) - b.offsetTop; if (d) b.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.9,.3,1.12)' }); });
const logosPrets = L => { for (const s of L) $$(`[data-logo="${CSS.escape(s)}"]`).forEach(g => { if (g.closest('#ciel')) return; const t = g.getAttribute('transform'); const d = document.createElementNS('http://www.w3.org/2000/svg', 'g'); d.innerHTML = Logos.rond(s, nom(s)); const n = d.firstChild; if (t) n.setAttribute('transform', t); g.replaceWith(n); if (!calme.matches) n.lastChild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320 }); }); Scene.repeint(); };
/* ---------- bilan ---------- */
let mois = null, jourSel = null, repart = 'valeurs', bilan = '';
const fiches = {};
const fiche = async s => { const f = fiches[s]; if (f && Date.now() - f.t < 6 * 3600e3) return f; const d = await natif('fiche', s); return fiches[s] = { ...d, t: Date.now() }; };
const midi = j => new Date(j + 'T12:00:00Z'), dit = (j, o) => midi(j).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...o });
const majus = t => t[0].toUpperCase() + t.slice(1);
// une valeur par jour de Bourse, comparée au jour gardé précédent
const parJour = pts => { const M = new Map(); for (const [t, v] of pts) { const j = C.jour(t), d = midi(j).getUTCDay(); if (d && d < 6) M.set(j, [t, v]); } return [...M].map(([j, [t, v]]) => ({ j, t, v })); };
const joursPf = pf => { const h = passe(pf, '6mo'); if (!h) return null; const J = parJour(h.pts); J.forEach((x, i) => { if (i) { x.av = J[i - 1].v; x.d = x.v - x.av; x.pct = x.av ? x.d / x.av * 100 : 0; } }); return J.slice(1); };
const moisVu = J => { const L = [...new Set(J.map(x => x.j.slice(0, 7)))]; if (!L.includes(mois)) mois = L[L.length - 1]; return L; };
const chargeBilan = async () => {
  const L = [...new Set(etat.lignes.map(l => l.s))].filter(s => cours[s]); if (!L.length) return;
  if (!bilan) { bilan = 'attend'; if (onglet === 'bilan') maj(); }
  const [h] = await Promise.all([Promise.allSettled(L.map(s => historique(s, '6mo'))), Promise.allSettled(L.filter(s => ['EQUITY', 'ETF', 'MUTUALFUND'].includes(cours[s].ty)).map(fiche))]);
  bilan = h.some(x => x.status === 'rejected') ? 'erreur' : 'ok'; if (onglet === 'bilan' && !detail) maj();
};
const sceneBilan = () => {
  const vague = { pct: null, vague: true, forme: F.bilan, teinte: accent() }, dire = (v, e) => { legende({ titre: 'Bilan', valeur: v, court: 'Bilan', etat: e, pct: null, forme: F.bilan, teinte: accent() }); return vague; };
  if (!etat.lignes.length) return dire('Rien à compter', 'Ajoute une ligne pour ouvrir ton calendrier');
  const pf = C.portefeuille(etat, cours), J = pf.lignes.length ? joursPf(pf) : null; if (!J || !J.length) return dire(bilan === 'erreur' ? 'Incomplet' : 'Calcul en cours', '');
  moisVu(J); const L = J.filter(x => x.j.startsWith(mois)), base = L[0].av, fin = L[L.length - 1], p = (fin.v / base - 1) * 100;
  legende({ titre: majus(dit(mois + '-15', { month: 'long', year: 'numeric' })), valeur: fin.v - base, fmt: seur, fmtLu: eur, delta: fpct(p), mini: fpct(p), court: majus(dit(mois + '-15', { month: 'long' })), sens: cl(p), pct: p, etat: 'Avec tes lignes d’aujourd’hui', forme: F.pour(p) });
  const pts = [[L[0].t - 86400, base], ...L.map(x => [x.t, x.v])];
  return { pts, base, de: pts[0][0], a: fin.t, pct: p, vivant: false, baseTxt: `Départ ${eur(base)}` };
};
const calendrier = (J, pf) => {
  const M = moisVu(J), i = M.indexOf(mois), par = Object.fromEntries(J.map(x => [x.j, x])), L = J.filter(x => x.j.startsWith(mois));
  const [a, m] = mois.split('-').map(Number), n = new Date(Date.UTC(a, m, 0)).getUTCDate(), cases = []; let k = 0;
  const deb = new Date(Date.UTC(a, m - 1, 1)).getUTCDay(); if (deb && deb < 6) for (let v = 1; v < deb; v++) { cases.push('<span></span>'); k++; }
  for (let d = 1; d <= n; d++) {
    const j = `${mois}-${String(d).padStart(2, '0')}`, w = midi(j).getUTCDay(); if (!w || w === 6) continue; const x = par[j];
    cases.push(x ? `<button data-jour="${j}" aria-pressed="${jourSel === j}" aria-label="${dit(j, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fpct(x.pct)}"><svg class="jeton" viewBox="-60 -60 120 120" aria-hidden="true" data-j="cal${k}" data-p="${x.pct}"><path></path><text y="10" text-anchor="middle">${d}</text></svg></button>` : `<span class="creux">${d}</span>`); k++;
  }
  const sel = par[jourSel] && jourSel.startsWith(mois) ? par[jourSel] : null, haut = L.filter(x => x.pct > 0).length, bas = L.filter(x => x.pct < 0).length, best = L.slice().sort((x, y) => y.pct - x.pct)[0], pire = L.slice().sort((x, y) => x.pct - y.pct)[0], court = j => dit(j, { weekday: 'short', day: 'numeric' });
  let bas2;
  if (sel) {
    const parts = pf.lignes.map(x => { const S = parJour((hist[x.s + '6mo'] || {}).pts || []), q = S.filter(y => y.j <= sel.j), u = q[q.length - 1], v = q[q.length - 2]; const K = x.q.p ? x.val / x.q.p : 0; return { s: x.s, v: u && v && u.j === sel.j ? (u.v - v.v) * K : 0 }; }).filter(x => Math.abs(x.v) >= .005).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 5);
    bas2 = `<div class="jour-dit"><p><b>${majus(dit(sel.j, { weekday: 'long', day: 'numeric', month: 'long' }))}</b><span class="${cl(sel.pct)}">${seur(sel.d)} (${fpct(sel.pct)})</span></p>${parts.map(x => `<button data-ouvre="${esc(x.s)}"><svg viewBox="-28 -28 56 56" aria-hidden="true">${Logos.rond(x.s, nom(x.s))}</svg><span class="nom">${esc(nom(x.s))}</span><span class="${cl(x.v)}">${seur(x.v)}</span></button>`).join('')}</div>`;
  } else bas2 = `<dl class="faits trois"><div><dt>Hausses</dt><dd>${haut} j</dd></div><div><dt>Baisses</dt><dd>${bas} j</dd></div><div><dt>${best.pct > 0 ? 'Meilleur jour' : 'Pire jour'}</dt><dd>${court((best.pct > 0 ? best : pire).j)}, <span class="${cl((best.pct > 0 ? best : pire).pct)}">${fpct((best.pct > 0 ? best : pire).pct)}</span></dd></div></dl>`;
  return `<div class="titre mois"><button class="rond" data-mois="${M[i - 1] || ''}" aria-label="Mois précédent" ${i > 0 ? '' : 'disabled'}>${IC.retour}</button><h2>${majus(dit(mois + '-15', { month: 'long', year: 'numeric' }))}</h2><button class="rond suiv" data-mois="${M[i + 1] || ''}" aria-label="Mois suivant" ${i < M.length - 1 ? '' : 'disabled'}>${IC.retour}</button></div>
  <div class="cal">${['lun.', 'mar.', 'mer.', 'jeu.', 'ven.'].map(x => `<i>${x}</i>`).join('')}${cases.join('')}</div>${bas2}`;
};
const but = pf => {
  const o = etat.objectif; if (!o) return `<h2>Objectif</h2><p class="vide-txt">Choisis un montant à atteindre. La forme se remplira avec ton portefeuille.</p><button class="bouton clair" data-act="objectif">Fixer un objectif</button>`;
  const k = F.lim(pf.v / o, 0, 1), d = F.chemin(F.mix(F.cercle, F.etoile, k)), y = 52 - 104 * k, onde = `M-60 ${y}q15 ${k < 1 ? -7 : 0} 30 0t30 0t30 0t30 0V60H-60Z`;
  return `<h2>Objectif</h2><div class="but"><svg viewBox="-54 -54 108 108" aria-hidden="true"><clipPath id="but-forme"><path d="${d}"/></clipPath><g clip-path="url(#but-forme)"><rect x="-60" y="-60" width="120" height="120"/><path d="${onde}"/></g></svg><div><b>${k < 1 ? `${NF0.format(Math.floor(k * 100))} %` : 'Atteint'}</b><p>${k < 1 ? `Il manque ${eur(o - pf.v)} pour arriver à ${eur(o)}.` : `Ton portefeuille a dépassé ${eur(o)}.`}</p><button class="lien" data-act="objectif">Changer l'objectif</button></div></div>`;
};
const REPART = { valeurs: 'Valeurs', types: 'Types', devises: 'Devises' }, DEVISES = { EUR: 'Euro', USD: 'Dollar', GBP: 'Livre sterling', JPY: 'Yen', CHF: 'Franc suisse' };
const repartition = pf => {
  const G = {}; for (const x of pf.lignes) { const c = repart === 'valeurs' ? x.s : repart === 'types' ? TYPES[x.q.ty] || 'Autre' : DEVISES[x.q.c] || x.q.c || 'Autre'; (G[c] = G[c] || { c, v: 0 }).v += x.val; }
  const L = Object.values(G).sort((a, b) => b.v - a.v), V = repart === 'valeurs', ton = i => (100 - 62 * i / L.length).toFixed(0);
  const barre = L.map((x, i) => { const p = x.v / pf.v, t = `${NF0.format(p * 100)} %`, large = p * Math.min(innerWidth - 40, 720), n = V ? nom(x.c) : x.c; return `<${V ? `button data-ouvre="${esc(x.c)}"` : 'span'} style="flex:${p} 1 0;--k:${ton(i)}%" aria-label="${esc(n)} ${t}">${V && large > 32 ? `<svg viewBox="-28 -28 56 56" aria-hidden="true">${Logos.rond(x.c, n)}</svg>` : ''}${large > (V ? 78 : 44) ? `<b>${t}</b>` : ''}</${V ? 'button' : 'span'}>`; }).join('');
  return `<div class="titre"><h2>Répartition</h2><div class="seg" role="group" aria-label="Répartir par">${Object.entries(REPART).map(([k, n]) => `<button data-repart="${k}" aria-pressed="${k === repart}">${n}</button>`).join('')}</div></div><div class="parts">${barre}</div>${V ? '' : `<ul class="cles">${L.map((x, i) => `<li><i style="--k:${ton(i)}%"></i>${esc(x.c)}<b>${eur(x.v)}</b></li>`).join('')}</ul>`}`;
};
const barresMois = (L, dit2) => { const m = Math.max(...L.map(x => x.v)); return `<div class="mois-barres" role="img" aria-label="${esc(L.filter(x => x.v).map(x => `${x.n} ${dit2(x.v)}`).join(', '))}">${L.map(x => `<span><b>${x.v && L.length < 7 ? esc(dit2(x.v)) : ''}</b><i style="height:${x.v ? Math.max(4, x.v / m * 72).toFixed(0) : 3}px" class="${x.v ? '' : 'nul'}"></i>${x.c}</span>`).join('')}</div>`; };
const dividendes = pf => {
  const j = C.jour(now()), [a, m] = j.split('-').map(Number), M = Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(a, m - 12 + i, 15)), k = d.toISOString().slice(0, 7); return { k, n: dit(k + '-15', { month: 'long' }), c: dit(k + '-15', { month: 'short' })[0].toUpperCase(), v: 0 }; });
  let vus = 0; for (const x of pf.lignes) { const f = fiches[x.s]; if (!f) continue; vus++; for (const [t, d] of f.div || []) { const c = M.find(y => y.k === C.jour(t).slice(0, 7)); if (c) c.v += d * (x.q.p ? x.val / x.q.p : 0); } }
  const T = M.reduce((s, x) => s + x.v, 0); if (!vus) return '';
  return `<h2>Dividendes</h2>${T ? `<p class="gros">${eur(T)}<span>sur douze mois, ${NF2.format(T / pf.v * 100)} % de rendement</span></p>${barresMois(M, eur)}<p class="note">Versements passés de tes valeurs, appliqués à tes quantités d'aujourd'hui, avant impôts.</p>` : '<p class="vide-txt">Tes valeurs n’ont versé aucun dividende sur douze mois.</p>'}`;
};
const vBilan = () => {
  const O = (etat.operations || []).slice().sort((a, b) => b.t - a.t || (b.id > a.id ? 1 : -1)), ventes = O.filter(o => o.type === 'vente'), G = ventes.reduce((s, o) => s + (o.g || 0), 0);
  const histo = `<h2>Achats et ventes</h2>${O.length ? O.map(o => `<button class="ope" data-ope="${esc(o.id)}"><svg viewBox="-28 -28 56 56" aria-hidden="true">${Logos.rond(o.s, nom(o.s))}</svg><span><span class="nom">${esc(nom(o.s))}</span><span class="sous">${o.type === 'vente' ? 'Vente' : 'Achat'}, ${new Date(o.t * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</span></span><span class="fin"><b>${etat.options.masque ? '••••' : NQ.format(o.q)} × ${esc(prix(o.p, o.c))}</b>${o.type === 'vente' ? `<span class="${cl(o.g)}">${seur(o.g)}</span>` : ''}</span></button>`).join('') : '<p class="vide-txt">Ouvre une valeur de ton portefeuille, puis « Acheter » ou « Vendre ». Le prix moyen et les gains réalisés se calculent seuls.</p>'}`;
  if (!etat.lignes.length) return `<h2>Ton bilan est vide</h2><p class="vide-txt">Le calendrier, les dividendes et l'objectif se calculent à partir de tes lignes.</p><button class="bouton" data-act="ajout">Ajouter une ligne</button>${O.length ? histo : ''}`;
  const pf = C.portefeuille(etat, cours); if (!pf.lignes.length) return `<p class="vide-txt">${enCours ? 'Chargement des cours.' : 'Aucun cours reçu. Vérifie ta connexion.'}</p>${histo}`;
  const J = joursPf(pf), cal = J && J.length ? calendrier(J, pf) : bilan === 'erreur' ? '<h2>Calendrier</h2><p class="erreur">L’historique d’une de tes lignes n’est pas arrivé.</p><button class="bouton clair" data-act="bilan">Réessayer</button>' : '<p class="vide-txt">Calcul de tes six derniers mois.</p>';
  return `${cal}${but(pf)}${repartition(pf)}<h2>Gains</h2><dl class="faits"><div><dt>Investi</dt><dd>${eur(pf.cout)}</dd></div><div><dt>Plus-value latente</dt><dd class="${cl(pf.gain)}">${seur(pf.gain)}<br>${fpct(pf.gainPct)}</dd></div>${ventes.length ? `<div><dt>Réalisé sur tes ventes</dt><dd class="${cl(G)}">${seur(G)}</dd></div><div><dt>Total</dt><dd class="${cl(G + pf.gain)}">${seur(G + pf.gain)}</dd></div>` : ''}</dl>${dividendes(pf)}${histo}`;
};
const blocAnnee = (s, q) => {
  const f = fiches[s]; if (!f) return ''; const lo = Math.min(f.lo, q.lo || q.p), hi = Math.max(f.hi, q.hi || q.p), k = hi > lo ? F.lim((q.p - lo) / (hi - lo), 0, 1) * 100 : 50, P = v => prix(v, q.c, q.ty);
  const G = f.hi > f.lo && f.lo > 0 ? `<h2>Sur un an</h2><div class="jauge" role="img" aria-label="Cours entre ${P(lo)} et ${P(hi)} sur un an"><i style="left:${k}%"></i></div><div class="bornes"><span>Plus bas ${P(lo)}</span><span>Plus haut ${P(hi)}</span></div>` : '';
  if (!(f.div || []).length) return G;
  const a = +C.jour(now()).slice(0, 4), A = Array.from({ length: 5 }, (_, i) => ({ n: a - 4 + i, c: a - 4 + i, v: 0 })); let an = 0;
  for (const [t, d] of f.div) { const x = A.find(y => y.n === +C.jour(t).slice(0, 4)); if (x) x.v += d; if (t > now() - 366 * 86400) an += d; }
  return `${G}<h2>Dividendes</h2><p class="gros">${P(an)}<span>par titre sur un an, ${NF2.format(an / q.p * 100)} % de rendement</span></p>${barresMois(A, P)}`;
};
const nombreQ = v => +(v.toFixed(8));
const formOp = (s, type) => {
  const l = etat.lignes.find(x => x.s === s), q = cours[s]; if (!l || !q) return toast('Il faut un cours pour enregistrer cette opération');
  const x = C.portefeuille({ ...etat, lignes: [l] }, cours).lignes[0], fx = x ? x.fx : null; if (!fx) return toast('Le taux de change manque. Réessaie dans un instant.');
  const V = type === 'vente', f = $('#feuille'), D = SIGNES[q.c] || q.c;
  feuille(`<h2>${V ? 'Vendre' : 'Acheter'} ${esc(nom(s))}</h2><p class="vide-txt">Note ici une opération passée chez ton courtier. Embellie n'envoie aucun ordre.</p><form><div class="deux"><label class="champ"><span>Quantité</span><input id="o-q" inputmode="decimal" autocomplete="off" placeholder="${V && !etat.options.masque ? NQ.format(l.q) : '10'}"></label><label class="champ"><span>Prix, en ${esc(D)}</span><input id="o-p" inputmode="decimal" autocomplete="off" value="${NQ.format(+q.p.toFixed(4))}"></label><label class="champ"><span>Frais, en €</span><input id="o-f" inputmode="decimal" autocomplete="off" placeholder="0"></label><label class="champ"><span>Date</span><input id="o-d" type="date" max="${C.jour(now())}" value="${C.jour(now())}"></label></div><p class="apres" aria-live="polite"></p><p class="erreur" role="alert"></p><div class="actions"><button class="bouton">${V ? 'Enregistrer la vente' : "Enregistrer l'achat"}</button>${V ? '<button type="button" class="bouton clair" id="o-t">Tout vendre</button>' : ''}</div></form>`);
  const lis = () => { const n = nombre($('#o-q').value), p = nombre($('#o-p').value), fr = $('#o-f').value.trim() ? nombre($('#o-f').value) : 0, qn = nombreQ(V ? l.q - n : l.q + n); return { n, p, fr, qn, pru: V ? l.pru : +((l.q * l.pru + n * p + fr / fx) / qn).toFixed(6), g: V ? +(n * (p - l.pru) * fx - fr).toFixed(2) : null }; };
  const dis = () => { const o = lis(), ok = o.n > 0 && o.p >= 0 && o.fr >= 0; $('.apres', f).innerHTML = !ok || o.qn < 0 ? '' : V ? `Gain réalisé <b class="${cl(o.g)}">${seur(o.g)}</b>, ${o.qn ? `il te restera ${NQ.format(o.qn)} titre${o.qn > 1 ? 's' : ''}` : 'la ligne quittera ton portefeuille'}.` : `Ton prix moyen passera de ${esc(prix(l.pru, q.c))} à <b>${esc(prix(o.pru, q.c))}</b>.`; };
  $('form', f).oninput = dis; if (V) $('#o-t').onclick = () => { $('#o-q').value = String(l.q).replace('.', ','); dis(); };
  $('form', f).onsubmit = e => {
    e.preventDefault(); const er = $('.erreur', f), o = lis(), j = $('#o-d').value, t = Math.floor(new Date(j + 'T12:00:00').getTime() / 1000);
    if (!(o.n > 0)) return er.textContent = 'Indique une quantité supérieure à zéro.'; if (!(o.p >= 0)) return er.textContent = 'Indique le prix par titre.'; if (!(o.fr >= 0)) return er.textContent = 'Indique les frais en euros, ou laisse vide.';
    if (V && o.qn < 0) return er.textContent = `Tu as ${NQ.format(l.q)} titres, pas plus.`; if (!isFinite(t) || j > C.jour(now())) return er.textContent = 'Choisis une date passée.';
    const av = { q: l.q, pru: l.pru }, ap = o.qn > 0 ? { q: o.qn, pru: o.pru } : null;
    if (ap) Object.assign(l, ap); else etat.lignes = etat.lignes.filter(y => y !== l);
    if (!etat.noms[s]) etat.noms[s] = nom(s);
    etat.operations = [...(etat.operations || []), { id: Date.now().toString(36), s, type, t, q: o.n, p: o.p, c: q.c, ...(o.fr ? { f: o.fr } : {}), ...(V ? { g: o.g } : {}), av, ap }].slice(-500);
    sauver(); fermeFeuille(); vibre(); toast(V ? `Vente enregistrée, ${seur(o.g)}` : 'Achat enregistré'); maj(); charger();
  };
};
const voirOpe = id => {
  const o = (etat.operations || []).find(x => x.id === id); if (!o) return; const l = etat.lignes.find(x => x.s === o.s), m = (a, b) => !a && !b || a && b && a.q === b.q && a.pru === b.pru, peut = o.av && m(l, o.ap);
  feuille(`<h2>${o.type === 'vente' ? 'Vente' : 'Achat'} ${esc(nom(o.s))}</h2><dl class="faits"><div><dt>Quantité</dt><dd>${etat.options.masque ? '••••' : NQ.format(o.q)}</dd></div><div><dt>Prix</dt><dd>${esc(prix(o.p, o.c))}</dd></div><div><dt>Date</dt><dd>${new Date(o.t * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>${o.f ? `<div><dt>Frais</dt><dd>${eur(o.f)}</dd></div>` : ''}${o.type === 'vente' ? `<div><dt>Gain réalisé</dt><dd class="${cl(o.g)}">${seur(o.g)}</dd></div>` : ''}</dl><p class="vide-txt" style="margin-top:16px">${peut ? 'Annuler remet ta ligne comme elle était avant.' : 'Ta ligne a changé depuis. Retirer l’opération ne modifie que l’historique.'}</p><div class="actions"><button class="bouton" id="x-oui">${peut ? "Annuler l'opération" : "Retirer de l'historique"}</button><button class="bouton clair" id="x-non">Fermer</button></div>`);
  $('#x-non').onclick = fermeFeuille;
  $('#x-oui').onclick = () => { if (peut) { if (l) Object.assign(l, o.av); else etat.lignes.push({ s: o.s, ...o.av }); } etat.operations = etat.operations.filter(x => x !== o); sauver(); fermeFeuille(); toast(peut ? 'Opération annulée' : 'Opération retirée'); maj(); charger(); };
};
const formObjectif = () => {
  const o = etat.objectif, f = $('#feuille');
  feuille(`<h2>Ton objectif</h2><form><label class="champ"><span>Valeur du portefeuille à atteindre, en €</span><input id="b-v" inputmode="decimal" autocomplete="off" placeholder="10 000" value="${o ? NQ.format(o) : ''}"></label><p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Enregistrer</button>${o ? '<button type="button" class="bouton fin" id="b-x">Supprimer l\'objectif</button>' : ''}</div></form>`);
  $('form', f).onsubmit = e => { e.preventDefault(); const v = nombre($('#b-v').value); if (!(v > 0)) return $('.erreur', f).textContent = 'Indique un montant supérieur à zéro.'; etat.objectif = v; sauver(); fermeFeuille(); toast('Objectif enregistré'); maj(); };
  if (o) $('#b-x').onclick = () => { etat.objectif = null; sauver(); fermeFeuille(); toast('Objectif supprimé'); maj(); };
};
const VUES = { portefeuille: vPortefeuille, bilan: vBilan, marches: vMarches, favoris: vFavoris, alertes: vAlertes, detail: vDetail };
const rendre = (eclore) => { const id = detail ? 'detail' : onglet, el = $('#p-' + id), av = {}; if (!eclore && !calme.matches) $$('.ligne', el).forEach(b => { av[b.dataset.ouvre] = b.offsetTop; });
  const ch = page(id, VUES[id]()); if (ch) { glisse(el, av); Logos.veut($$('[data-logo]', el).map(g => g.dataset.logo), natif, logosPrets); }
  if (eclore) { el.classList.add('eclot'); setTimeout(() => el.classList.remove('eclot'), 1300); }
  if (ch || eclore) { const b = $('.barres', el); if (b && !eclore) b.style.setProperty('--x', 0), $$('i', b).forEach(i => { i.style.animation = 'none'; }); jetons(el, eclore); } };

/* ---------- navigation ---------- */
const nav = $('#nav');
nav.insertAdjacentHTML('beforeend', ONGLETS.map(([id, n]) => `<button data-onglet="${id}">${IC[id]}<span>${n}</span></button>`).join(''));
const navF = $('#nav-forme'); let navX = null, navForme = F.cercle;
const placeNav = ms => {
  const i = ONGLETS.findIndex(o => o[0] === onglet), b = $$('button', nav)[i], x = b.offsetLeft + b.offsetWidth / 2 - 23, A = navForme, B = ONGLETS[i][2], x0 = navX ?? x;
  $$('button', nav).forEach((e, j) => j === i ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current'));
  anime(ms, k => { const r = k === 1 ? 1 : rebond(k), et = Math.sin(Math.PI * k) * Math.min(1, Math.abs(x - x0) / 80); navX = x0 + (x - x0) * r; navForme = F.mix(A, B, r);
    $('path', navF).setAttribute('d', F.chemin(navForme, 0, 0, .98, 0)); navF.style.transform = `translate(${navX}px,3px) scale(${1 + .45 * et},${1 - .28 * et})`; });
};
const defile = () => {
  const el = $('.page.vue'); if (!el) return; const y = el.scrollTop, h = $('#scene').offsetHeight;
  $('#scene').style.transform = `translateY(${-Math.min(y, h)}px)`;
  $('#legende').style.transform = `translateY(${-y * .75}px)`; $('#legende').style.opacity = Math.max(0, 1 - y / 110);
  document.body.style.setProperty('--plein', Math.max(0, Math.min(1, (y - 90) / 60)));
};
$$('.page').forEach(p => p.addEventListener('scroll', defile, { passive: true }));
const voir = (id) => { $$('.page').forEach(p => p.classList.toggle('vue', p.id === 'p-' + id)); defile(); };
const boutons = () => { document.body.classList.toggle('a-retour', !!detail); $('#b-retour').hidden = !detail; $('#b-fav').hidden = !detail; $('#b-plus').hidden = $('#b-reglages').hidden = !!detail; if (detail) { const f = etat.favoris.includes(detail); $('#b-fav').classList.toggle('actif', f); $('#b-fav').setAttribute('aria-label', f ? 'Ne plus suivre' : 'Suivre cette valeur'); } natif('retour', !!detail || !$('#feuille').hidden).catch(() => {}); };
const vibre = () => { if (etat.options.vibre) natif('vibre').catch(() => {}); };
const aller = id => { if (id === onglet && !detail) { $('.page.vue').scrollTo({ top: 0, behavior: 'smooth' }); return; } detail = null; onglet = id; $('#p-' + id).scrollTop = 0; voir(id); boutons(); placeNav(620); scene(); rendre(true); vibre(); if (id === 'alertes') majInfos(); if (id === 'bilan') chargeBilan(); };
let origine = null;
const vole = (s, de, vers, ms, fin) => {
  if (calme.matches) return fin(); const v = $('#vol'); v.hidden = false; $('g', v).innerHTML = Logos.rond(s, nom(s));
  anime(ms, k => { const r = 1 - Math.pow(1 - k, 3), arc = Math.sin(Math.PI * k) * -34, e = de.e + (vers.e - de.e) * r; peint(v, 0, F.mix(de.forme, vers.forme, r), F.mix(de.teinte, vers.teinte, r)); v.style.transform = `translate(${de.x + (vers.x - de.x) * r - 60}px,${de.y + (vers.y - de.y) * r - 60 + arc}px) scale(${e})`; }, () => { v.hidden = true; fin(); });
};
const ouvrir = (s, src) => {
  const j = src && $('.jeton', src), r = j && j.getBoundingClientRect(), p = C.pct(cours[s]);
  detail = s; plage = '1d'; serie = null; origine = { id: onglet, s };
  $('#p-detail').scrollTop = 0; voir('detail'); boutons(); if (r) Scene.cacherAstre(true); scene(); rendre(true);
  if (r) vole(s, { x: r.left + r.width / 2, y: r.top + r.height / 2, e: Math.max(.3, r.width / 120), forme: F.pour(p), teinte: F.teinte(p) }, Scene.position(), 520, () => Scene.cacherAstre(false));
  if (!cours[s]) charger([s]);
  fiche(s).then(() => { if (detail === s) rendre(); }).catch(() => {});
};
const fermer = () => {
  const s = detail, de = Scene.position(); detail = null; voir(onglet); boutons(); rendre(); scene();
  const src = $(`#p-${onglet} [data-ouvre="${CSS.escape(s)}"] .jeton`), r = src && src.getBoundingClientRect();
  if (r && r.top > 0 && r.bottom < innerHeight) { src.style.opacity = 0; const p = C.pct(cours[s]); vole(s, de, { x: r.left + r.width / 2, y: r.top + r.height / 2, e: r.width / 120, forme: F.pour(p), teinte: F.teinte(p) }, 460, () => { src.style.opacity = ''; }); }
};
window.__retour = () => { if (!$('#feuille').hidden) fermeFeuille(); else if (detail) fermer(); };

/* ---------- feuille ---------- */
const feuille = html => { const f = $('#feuille'); f.classList.remove('sort'); $('#voile').classList.remove('sort'); f.innerHTML = html; f.hidden = $('#voile').hidden = false; f.scrollTop = 0; boutons(); };
const fermeFeuille = () => { const f = $('#feuille'), v = $('#voile'); if (f.hidden) return; f.classList.add('sort'); v.classList.add('sort'); if (document.activeElement) document.activeElement.blur(); setTimeout(() => { f.hidden = v.hidden = true; f.innerHTML = ''; boutons(); }, calme.matches ? 0 : 210); };
let tToast; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('vu'); clearTimeout(tToast); tToast = setTimeout(() => t.classList.remove('vu'), 3200); };
const TYPES = { EQUITY: 'Action', ETF: 'ETF', INDEX: 'Indice', MUTUALFUND: 'Fonds', CRYPTOCURRENCY: 'Crypto', CURRENCY: 'Devise', FUTURE: 'Contrat à terme' };
const cherche = suite => {
  feuille(`<h2>${suite === 'ligne' ? 'Ajouter une ligne' : suite === 'alerte' ? 'Créer une alerte' : 'Chercher une valeur'}</h2><label class="champ"><span>Nom, code ou ISIN</span><input id="q" type="search" autocomplete="off" autocapitalize="off" enterkeyhint="search" placeholder="Air Liquide, CW8, FR0000120073"></label><div id="res" aria-live="polite"></div>`);
  const q = $('#q'); let n = 0, tm;
  const liste = L => { $('#res').innerHTML = L.map(r => `<button class="res" data-choix="${esc(r.s)}" data-nom="${esc(r.n)}"><svg class="jeton" viewBox="-28 -28 56 56" aria-hidden="true">${Logos.rond(r.s, r.n)}</svg><span><span class="nom" style="display:block">${esc(r.n)}</span><span class="sous">${esc([TYPES[r.t], r.s].filter(Boolean).join(', '))}</span></span><span class="place">${esc(r.x || '')}</span></button>`).join(''); Logos.veut(L.map(r => r.s), natif, logosPrets); };
  liste(FRANCE.slice(0, 5).map(([s, n]) => ({ s, n, t: 'EQUITY', x: 'Paris' })));
  q.oninput = () => { clearTimeout(tm); const v = q.value.trim(), moi = ++n; if (v.length < 2) return; tm = setTimeout(async () => { try { const L = await natif('cherche', v); if (moi !== n || !$('#res')) return; L.length ? liste(L) : $('#res').innerHTML = `<p class="vide-txt">Aucune valeur pour « ${esc(v)} ». Essaie avec le code ISIN.</p>`; } catch (e) { if (moi === n && $('#res')) $('#res').innerHTML = '<p class="erreur">Recherche impossible. Vérifie ta connexion.</p>'; } }, 300); };
  $('#res').onclick = async e => { const b = e.target.closest('[data-choix]'); if (!b) return; const s = b.dataset.choix; if (!NOMS[s]) etat.noms[s] = b.dataset.nom; if (!cours[s]) await charger([s]); if (suite === 'ligne') formLigne(s); else if (suite === 'alerte') formAlerte(s); else { fermeFeuille(); ouvrir(s); } };
  setTimeout(() => q.focus(), 350);
};
const formLigne = s => {
  const l = etat.lignes.find(x => x.s === s), q = cours[s], c = q ? SIGNES[q.c] || q.c : '';
  feuille(`<h2>${esc(nom(s))}</h2><form><label class="champ"><span>Quantité</span><input id="f-q" inputmode="decimal" autocomplete="off" placeholder="10" value="${l ? NQ.format(l.q) : ''}"></label><label class="champ"><span>Prix d'achat moyen, en ${esc(c || 'devise de cotation')}</span><input id="f-p" inputmode="decimal" autocomplete="off" placeholder="${q ? NF2.format(q.p) : '100,00'}" value="${l ? NQ.format(l.pru) : ''}"></label><p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Enregistrer</button>${l ? '<button type="button" class="bouton fin" id="f-x">Supprimer la ligne</button>' : ''}</div></form>`);
  $('form', $('#feuille')).onsubmit = e => { e.preventDefault(); const n = nombre($('#f-q').value), p = nombre($('#f-p').value); const er = $('.erreur', $('#feuille')); if (!(n > 0)) return er.textContent = 'Indique une quantité supérieure à zéro.'; if (!(p >= 0)) return er.textContent = "Indique le prix d'achat moyen."; if (l) { l.q = n; l.pru = p; } else etat.lignes.push({ s, q: n, pru: p }); sauver(); fermeFeuille(); toast('Ligne enregistrée'); charger(); };
  if (l) $('#f-x').onclick = () => { etat.lignes = etat.lignes.filter(x => x !== l); sauver(); fermeFeuille(); toast('Ligne supprimée'); maj(); };
};
const formAlerte = s => {
  const q = cours[s] || {}; let type = 'above';
  feuille(`<h2>Alerte sur ${esc(nom(s))}</h2><form><div class="puces" role="group" aria-label="Condition"><button type="button" class="puce" data-t="above" aria-pressed="true">Au-dessus de</button><button type="button" class="puce" data-t="below" aria-pressed="false">En dessous de</button><button type="button" class="puce" data-t="move" aria-pressed="false">Bouge de</button></div><label class="champ"><span id="a-l">Cours, en ${esc(SIGNES[q.c] || q.c || 'devise')}</span><input id="f-v" inputmode="decimal" autocomplete="off" placeholder="${q.p ? NF2.format(q.p * 1.05) : ''}"></label><p class="sous">Cours actuel ${esc(prix(q.p, q.c, q.ty))}</p><p class="erreur" role="alert"></p><div class="actions"><button class="bouton">Créer l'alerte</button></div></form>`);
  const f = $('#feuille');
  $$('[data-t]', f).forEach(b => b.onclick = () => { type = b.dataset.t; $$('[data-t]', f).forEach(x => x.setAttribute('aria-pressed', x === b)); $('#a-l').textContent = type === 'move' ? 'Variation dans la journée, en %' : `Cours, en ${SIGNES[q.c] || q.c || 'devise'}`; $('#f-v').placeholder = type === 'move' ? '3' : q.p ? NF2.format(q.p * (type === 'above' ? 1.05 : .95)) : ''; });
  $('form', f).onsubmit = async e => { e.preventDefault(); const v = nombre($('#f-v').value), er = $('.erreur', f); if (!(v > 0)) return er.textContent = 'Indique une valeur supérieure à zéro.';
    if (type === 'above' && q.p >= v) return er.textContent = 'Le cours est déjà au-dessus. Choisis un seuil plus haut.'; if (type === 'below' && q.p <= v) return er.textContent = 'Le cours est déjà en dessous. Choisis un seuil plus bas.';
    etat.alertes.push({ id: Date.now().toString(36), s, type, v }); sauver(); fermeFeuille(); const ok = await autoriseNotif(); toast(ok ? 'Alerte créée' : 'Alerte créée, mais les notifications sont bloquées'); maj(); };
};

/* ---------- actions ---------- */
const sauver = () => { for (const s of C.symboles(etat)) if (NOMS[s]) etat.noms[s] = NOMS[s]; return natif('sauver', JSON.stringify(etat)).catch(() => toast('Enregistrement impossible')); };
const majInfos = async () => { try { infos = await natif('infos'); if (onglet === 'alertes' && !detail) rendre(); } catch (e) { /* aperçu hors Android */ } };
const autoriseNotif = async () => { if (!infos.notif) { try { infos.notif = await natif('demandeNotif'); } catch (e) { /* refus */ } } return infos.notif; };
const bascule = s => { const i = etat.favoris.indexOf(s); i < 0 ? etat.favoris.push(s) : etat.favoris.splice(i, 1); sauver(); toast(i < 0 ? 'Ajouté aux favoris' : 'Retiré des favoris'); };
// réglages
const groupe = (cle, L) => `<div class="puces" role="group">${L.map(([v, n]) => `<button class="puce" data-opt="${cle}" data-v="${v}" aria-pressed="${etat.options[cle] === v}">${n}</button>`).join('')}</div>`;
const reglages = () => {
  const o = etat.options, y = $('#feuille').scrollTop, deja = !$('#feuille').hidden;
  feuille(`<h2>Réglages</h2>
  <h3>Couleur</h3><div class="teintes">${Object.entries(ACCENTS).map(([k, c]) => `<button data-opt="accent" data-v="${k}" aria-pressed="${o.accent === k}" aria-label="${{ cobalt: 'Cobalt', framboise: 'Framboise', emeraude: 'Émeraude', encre: 'Encre' }[k]}"><svg viewBox="-60 -60 120 120" aria-hidden="true"><path d="${F.chemin(o.accent === k ? F.mediator(.9) : F.cercle)}" fill="${F.css(c)}"/></svg></button>`).join('')}</div>
  <h3>Variation affichée sur mes lignes</h3>${groupe('variation', Object.entries(VARIATIONS))}
  <h3>Trier mes lignes par</h3>${groupe('tri', [['valeur', 'Valeur'], ['variation', 'Variation'], ['nom', 'Nom'], ['ajout', "Ordre d'ajout"]])}
  ${WEB ? '' : `<h3>Contenu du widget</h3>${groupe('widget', [['pf', 'Portefeuille'], ['fav', 'Favoris']])}`}
  <div class="rangee"><span>Masquer les montants<br><span class="sous">${WEB ? 'Sur l’écran, pour consulter en public' : "Dans l'application et le widget"}</span></span>${inter('masque', o.masque, 'Masquer les montants')}</div>
  <div class="rangee"><span>Vibrer au changement d'onglet</span>${inter('vibre', o.vibre, "Vibrer au changement d'onglet")}</div>
  <h3>Sauvegarde</h3><p class="vide-txt">Un fichier avec tes lignes, favoris, alertes et réglages, à garder où tu veux.</p>
  <div class="actions"><button class="bouton clair" data-fait="exporte">Enregistrer</button><button class="bouton clair" data-fait="importe">Restaurer</button></div>`);
  if (deja) $('#feuille').scrollTop = y;
};
// on ne garde d'un fichier restauré que ce qu'on sait lire
const propre = d => {
  const T = v => Array.isArray(v) ? v : [], code = v => typeof v === 'string' && /^[\w.^=\-&]{1,24}$/.test(v), N = v => typeof v === 'number' && isFinite(v) && v >= 0;
  if (!d || typeof d !== 'object' || !Array.isArray(d.lignes)) return null;
  const dir = d.direct || {}, op = d.options || {}, choix = (v, L, x) => L.includes(v) ? v : x;
  return {
    lignes: T(d.lignes).filter(l => l && code(l.s) && N(l.q) && N(l.pru)).map(l => ({ s: l.s, q: l.q, pru: l.pru })), favoris: T(d.favoris).filter(code),
    alertes: T(d.alertes).filter(a => a && code(a.s) && N(a.v) && ['above', 'below', 'move'].includes(a.type)).map((a, i) => ({ id: Date.now().toString(36) + i, s: a.s, type: a.type, v: a.v, ...(N(a.fait) ? { fait: a.fait } : {}) })),
    operations: T(d.operations).filter(o => o && code(o.s) && ['achat', 'vente'].includes(o.type) && N(o.t) && N(o.q) && N(o.p)).slice(-500).map((o, i) => { const e = v => v && N(v.q) && N(v.pru) ? { q: v.q, pru: v.pru } : null; return { id: Date.now().toString(36) + 'o' + i, s: o.s, type: o.type, t: o.t, q: o.q, p: o.p, c: typeof o.c === 'string' && /^[A-Za-z]{3}$/.test(o.c) ? o.c : 'EUR', ...(N(o.f) ? { f: o.f } : {}), ...(o.type === 'vente' ? { g: Number.isFinite(o.g) ? o.g : 0 } : {}), av: e(o.av), ap: e(o.ap) }; }),
    objectif: N(d.objectif) && d.objectif ? d.objectif : null,
    noms: Object.fromEntries(Object.entries(d.noms || {}).filter(([k, v]) => code(k) && typeof v === 'string').map(([k, v]) => [k, v.slice(0, 80)])),
    direct: { actif: !!etat.direct.actif, cible: code(dir.cible) ? dir.cible : 'pf', montants: !!dir.montants },
    options: { accent: choix(op.accent, Object.keys(ACCENTS), 'cobalt'), variation: choix(op.variation, Object.keys(VARIATIONS), 'pct'), tri: choix(op.tri, Object.keys(TRIS), 'valeur'), masque: !!op.masque, vibre: op.vibre !== false, widget: choix(op.widget, ['pf', 'fav'], 'pf'), marches: choix(op.marches, ['jetons', 'classement'], 'jetons') },
  };
};
const FAIT = {
  exporte: async () => { try { if (await natif('exporter')) toast('Sauvegarde enregistrée'); } catch (e) { toast('Le fichier n’a pas pu être enregistré'); } },
  importe: async () => {
    let t; try { t = await natif('importer'); } catch (e) { toast('Le fichier n’a pas pu être lu'); return; } if (!t) return;
    let d = null; try { d = propre(JSON.parse(t)); } catch (e) { /* pas du JSON */ }
    if (!d) { toast('Ce fichier n’est pas une sauvegarde d’Embellie'); return; }
    const n = (k, m) => `${k} ${m}${k > 1 ? 's' : ''}`;
    feuille(`<h2>Restaurer cette sauvegarde ?</h2><p class="vide-txt">Elle contient ${n(d.lignes.length, 'ligne')}, ${n(d.favoris.length, 'favori')}, ${n(d.alertes.length, 'alerte')} et ${n(d.operations.length, 'opération')}. Elle remplacera ce qui est dans l'application : ${n(etat.lignes.length, 'ligne')}, ${n(etat.favoris.length, 'favori')}, ${n(etat.alertes.length, 'alerte')} et ${n((etat.operations || []).length, 'opération')}.</p><div class="actions"><button class="bouton" id="r-oui">Restaurer</button><button class="bouton clair" id="r-non">Annuler</button></div>`);
    $('#r-non').onclick = fermeFeuille;
    $('#r-oui').onclick = () => { fusion(d); sauver(); fermeFeuille(); toast('Sauvegarde restaurée'); maj(); charger(); };
  },
};
const regle = (k, v) => { etat.options[k] = v; habille(); sauver(); rendre(); scene(); if (!$('#feuille').hidden) reglages(); };
$('#feuille').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.opt || d.act || d.fait) e.stopPropagation(); // la feuille est redessinée avant que le clic ne remonte
  if (d.opt) regle(d.opt, d.v); else if (d.act === 'masque' || d.act === 'vibre') { regle(d.act, !etat.options[d.act]); vibre(); } else if (d.fait) FAIT[d.fait]();
});
const historique = async (s, r) => { const k = s + r, h = hist[k]; if (h && Date.now() - h.t < 600000) return h.pts; const pts = await natif('graphe', s, r); if (!pts || !pts.length) throw 0; hist[k] = { t: Date.now(), pts }; return pts; };
const chargeCac = r => r === '1d' || !compare ? null : historique('^FCHI', r).catch(() => null);
const ACT = {
  logo: async () => { const s = detail; try { const u = await natif('autreLogo', s); Logos.change(s, u); logosPrets([s]); toast(u ? 'Logo changé' : 'Initiales affichées'); } catch (e) { toast('Logo introuvable. Vérifie ta connexion.'); } },
  compare: async () => { compare = !compare; await chargeCac(detail ? plage : plagePf); rendre(); scene(); if (compare && !affichee()) toast('Pas de séance commune avec le CAC 40 sur cette période'); },
  variation: () => { const K = Object.keys(VARIATIONS); regle('variation', K[(K.indexOf(etat.options.variation) + 1) % K.length]); vibre(); },
  recharge: () => charger(), bilan: () => { bilan = ''; chargeBilan(); }, objectif: () => formObjectif(), acheter: () => formOp(detail, 'achat'), vendre: () => formOp(detail, 'vente'),
  ajout: () => cherche('ligne'), cherche: () => cherche(), 'alerte-cherche': () => cherche('alerte'), ligne: () => formLigne(detail), alerte: () => formAlerte(detail),
  direct: async () => { const on = !etat.direct.actif; if (on && !await autoriseNotif()) { toast(WEB ? WEB.refus() : 'Autorise les notifications d’Embellie dans les réglages Android'); natif('reglagesNotif'); return; } etat.direct.actif = on; await sauver(); const m = await natif('direct'); toast(on ? m || 'Notification en direct activée' : 'Notification en direct coupée'); maj(); majInfos(); },
  montants: async () => { etat.direct.montants = !etat.direct.montants; await sauver(); rendre(); natif('direct'); },
  promo: () => natif('reglagesPromo'), widget: async () => { if (!await natif('epingle')) toast(WEB ? 'Ouvre le menu du navigateur, puis « Installer »' : 'Garde le doigt sur l’écran d’accueil, puis Widgets, Embellie'); },
  apercu: async () => { if (!await autoriseNotif()) { toast(WEB ? WEB.refus() : 'Autorise les notifications d’Embellie dans les réglages Android'); natif('reglagesNotif'); return; } toast(await natif('apercu') || (WEB ? 'Aperçu affiché pendant une minute dans tes notifications' : 'Aperçu affiché pendant une minute. Verrouille ton écran.')); majInfos(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.closest('#feuille')) return; const d = b.dataset;
  if (d.onglet) aller(d.onglet); else if (d.ouvre) ouvrir(d.ouvre, b); else if (d.act) ACT[d.act]();
  else if (d.indice) { indice = d.indice; scene(); $$('[data-indice]').forEach(x => x.setAttribute('aria-pressed', x.dataset.indice === indice)); }
  else if (d.jour) { jourSel = jourSel === d.jour ? null : d.jour; vibre(); rendre(); } else if (d.mois) { mois = d.mois; jourSel = null; vibre(); maj(); } else if (d.repart) { repart = d.repart; rendre(); } else if (d.ope) voirOpe(d.ope);
  else if (d.marches) regle('marches', d.marches); else if (d.plage) changePlage(d.plage); else if (d.suivre) { bascule(d.suivre); charger(); }
  else if (d.suppr) { etat.alertes = etat.alertes.filter(a => a.id !== d.suppr); sauver(); toast('Alerte supprimée'); maj(); }
  else if (d.relance) { const a = etat.alertes.find(x => x.id === d.relance); const p = (cours[a.s] || {}).p; if (a.type === 'above' && p >= a.v || a.type === 'below' && p <= a.v) toast('Le cours est encore au-delà du seuil'); else { delete a.fait; sauver(); toast('Alerte réactivée'); maj(); } }
  else if (b.id === 'b-retour') fermer(); else if (b.id === 'b-reglages') reglages(); else if (b.id === 'b-plus') cherche(onglet === 'portefeuille' ? 'ligne' : onglet === 'alertes' ? 'alerte' : undefined); else if (b.id === 'b-fav') { bascule(detail); boutons(); }
});
document.addEventListener('change', async e => { if (e.target.id === 'cible') { etat.direct.cible = e.target.value; await sauver(); rendre(); natif('direct'); } });
$('#voile').onclick = fermeFeuille;
const changePlage = async r => {
  const s = detail; if (s) plage = r; else plagePf = r;
  $$('.page.vue [data-plage]').forEach(x => x.setAttribute('aria-pressed', x.dataset.plage === r)); const bon = () => detail === s && (s ? plage : plagePf) === r;
  try {
    if (r !== '1d') { const L = s ? [s] : [...new Set(etat.lignes.map(l => l.s))].filter(x => cours[x]); const [pts] = await Promise.all([...L.map(x => historique(x, r)), chargeCac(r)]); if (!bon()) return; if (s) { if (pts.length < 2) throw 0; serie = { s, r, pts }; } }
    rendre(); scene();
  } catch (e) { if (!bon()) return; toast('Historique indisponible pour cette période'); if (!s) { plagePf = '1d'; rendre(); scene(); } }
};
// lecture au doigt sur le paysage
let doigt = null;
document.addEventListener('pointerdown', e => { if (e.target.classList.contains('gratte')) { doigt = e.pointerId; Scene.touche(e.clientX); } });
document.addEventListener('pointermove', e => { if (e.pointerId === doigt) Scene.touche(e.clientX); });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, e => { if (e.pointerId === doigt) { doigt = null; Scene.lache(); } });

/* ---------- gestes : balayer d'un onglet à l'autre, tirer pour actualiser ---------- */
const tire = $('#tire'), tireP = $('path', tire); let geste = null, avale = 0;
const SUITE = [F.cercle, F.mediator(.9), F.trefle, F.etoile, F.bilan, F.cercle];
const formeTire = k => { const x = F.lim(k, 0, .9999) * (SUITE.length - 1), i = Math.floor(x); return F.mix(SUITE[i], SUITE[i + 1], x - i); };
const poseTire = (k, y, rot) => { tireP.setAttribute('d', F.chemin(formeTire(k), 0, 0, 1, rot || 0)); tire.style.transform = `translate(-50%,${y}px) scale(${Math.min(1, .35 + y / 90)})`; tire.style.opacity = Math.min(1, y / 40); };
const tourne = async p => {
  let fini = false; p.finally(() => { fini = true; }); const t0 = performance.now(); tire.classList.add('la');
  const pas = t => { const s = (t - t0) / 900; if (fini && s > .7) { anime(260, k => poseTire(s % 1, 74 * (1 - k), s * 2.2), () => { tire.classList.remove('la'); tire.style.opacity = 0; }); return; } poseTire(calme.matches ? 0 : s % 1, 74, calme.matches ? 0 : s * 2.2); requestAnimationFrame(pas); };
  requestAnimationFrame(pas);
};
const navGlisse = (i, j, k) => {
  const B = $$('button', nav), x = b => b.offsetLeft + b.offsetWidth / 2 - 23, et = Math.sin(Math.PI * k); navX = x(B[i]) + (x(B[j]) - x(B[i])) * k; navForme = F.mix(ONGLETS[i][2], ONGLETS[j][2], k);
  $('path', navF).setAttribute('d', F.chemin(navForme, 0, 0, .98, 0)); navF.style.transform = `translate(${navX}px,3px) scale(${1 + .5 * et},${1 - .3 * et})`;
};
const corps = () => $('.page.vue .corps');
document.addEventListener('touchstart', e => {
  geste = null; if (e.touches.length > 1 || !$('#feuille').hidden || !e.target.closest('.page')) return; const t = e.touches[0];
  geste = { x: t.clientX, y: t.clientY, t: e.timeStamp, mode: '', gratte: e.target.classList.contains('gratte'), fixe: !!e.target.closest('.puces,select,input'), haut: $('.page.vue').scrollTop <= 0 };
}, { passive: true });
document.addEventListener('touchmove', e => {
  const g = geste; if (!g) return; const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
  if (!g.mode) {
    if (Math.hypot(dx, dy) < 9) return;
    if (Math.abs(dx) > Math.abs(dy) * 1.3 && !g.gratte && !g.fixe && !detail) g.mode = 'cote';
    else if (dy > Math.abs(dx) * 1.3 && g.haut && e.cancelable && !tire.classList.contains('la')) { g.mode = 'tire'; if (doigt !== null) { doigt = null; Scene.lache(); } }
    else { geste = null; return; }
  }
  if (e.cancelable) e.preventDefault(); g.dx = dx; g.dy = dy;
  if (g.mode === 'tire') { const y = Math.max(0, dy) * .5, k = y / 80; poseTire(Math.min(.95, k), Math.min(96, y), k); if (k >= 1 !== !!g.pret) { g.pret = k >= 1; if (g.pret) vibre(); tire.classList.toggle('pret', g.pret); } return; }
  const i = ONGLETS.findIndex(o => o[0] === onglet), j = i + (dx < 0 ? 1 : -1), a = !!ONGLETS[j], c = corps(); g.j = a ? j : -1;
  c.classList.add('glisse'); c.style.setProperty('--dx', dx * (a ? .55 : .15) + 'px'); c.style.setProperty('--op', a ? 1 - Math.min(.65, Math.abs(dx) / innerWidth) : 1);
  if (a) navGlisse(i, j, Math.min(1, Math.abs(dx) / (innerWidth * .55)));
}, { passive: false });
const revient = c => { c.classList.add('retour'); c.style.setProperty('--dx', '0px'); c.style.setProperty('--op', 1); setTimeout(() => c.classList.remove('glisse', 'retour'), 260); };
const finGeste = (e, annule) => {
  const g = geste; geste = null; if (!g || !g.mode) return; avale = performance.now();
  if (g.mode === 'tire') { tire.classList.remove('pret'); const y = Math.min(96, Math.max(0, g.dy) * .5); if (!annule && g.pret) { tourne(charger()); if (onglet === 'bilan') chargeBilan(); } else anime(200, k => poseTire(y / 80 * (1 - k), y * (1 - k), 0), () => { tire.style.opacity = 0; }); return; }
  const v = Math.abs(g.dx) / Math.max(1, e.timeStamp - g.t), c = corps();
  if (!annule && g.j >= 0 && (Math.abs(g.dx) > innerWidth * .28 || v > .45 && Math.abs(g.dx) > 36)) {
    c.classList.remove('glisse'); aller(ONGLETS[g.j][0]); const n = corps(), s = g.dx < 0 ? 1 : -1;
    if (n && !calme.matches) [...n.children].forEach((x, i) => i < 14 && x.animate([{ transform: `translateX(${s * (70 + i * 14)}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1.1)' }));
  } else { revient(c); placeNav(420); }
};
document.addEventListener('touchend', e => finGeste(e)); document.addEventListener('touchcancel', e => finGeste(e, true));
document.addEventListener('click', e => { if (performance.now() - avale < 350) { avale = 0; e.stopPropagation(); e.preventDefault(); } }, true);

/* ---------- actualisation ---------- */
const affichee = () => !!(scenePour() || {}).compare;
const maj = () => { rendre(); scene(); };
const charger = async plus => {
  dernierEssai = Date.now(); enCours = true;
  const base = plus || [...new Set([...C.symboles(etat), ...INDICES.map(x => x[0]), ...AUTRES.map(x => x[0]), ...FRANCE.map(x => x[0])])];
  try { const r = await natif('cours', base); Object.assign(cours, r); const fx = C.changes(etat, cours).filter(s => plus ? !cours[s] : true); if (fx.length) Object.assign(cours, await natif('cours', fx)); enCours = false; if (!Object.keys(r).length) toast('Cours introuvables. Vérifie ta connexion.'); }
  catch (e) { enCours = false; toast('Cours introuvables. Vérifie ta connexion.'); }
  maj(); if (onglet === 'bilan' && !plus) chargeBilan();
};
setInterval(() => { if (!document.hidden && Date.now() - dernierEssai > 29000 && !enCours && Object.values(cours).some(q => C.ouvert(q, now()))) charger(); }, 5000);
window.__reprise = async () => { try { const d = await natif('etat'); if (d.etat) fusion(JSON.parse(d.etat)); } catch (e) { /* on garde l'état affiché */ } majInfos(); if (Date.now() - dernierEssai > 15000) charger(); else maj(); };
window.__marges = (h, b, k) => { const r = document.documentElement.style; r.setProperty('--haut', h + 'px'); r.setProperty('--bas', b + 'px'); r.setProperty('--clavier', k + 'px'); r.setProperty('--scene', 372 + h + 'px'); Scene.mesure(); };
window.__ouvre = s => { if (!s || s === 'pf') return; if (s.startsWith('onglet:')) { const id = s.slice(7); if (ONGLETS.some(o => o[0] === id)) aller(id); } else if (s === 'ajout') cherche('ligne'); else if (s === 'cherche') cherche(); else ouvrir(s); };

(async () => {
  $('#b-retour').innerHTML = IC.retour; $('#b-plus').innerHTML = IC.plus; $('#b-reglages').innerHTML = IC.reglages; habille(); $('#b-fav').innerHTML = IC.favoris;
  try { const d = await natif('etat'); if (d.etat) fusion(JSON.parse(d.etat)); cours = d.cours || {}; } catch (e) { /* premier lancement */ }
  Scene.mesure(); voir(onglet); boutons(); placeNav(0); scene(1300); rendre(true); majInfos(); charger();
  const o = await natif('ouvrirSur').catch(() => ''); if (o) window.__ouvre(o);
})();
})();
