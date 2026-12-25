// Le moteur du site lit-il les réponses comme l'application Android ? node essais/moteur.js
const fs = require('fs'), M = require('../site/moteur.js'), J = n => JSON.parse(fs.readFileSync(__dirname + '/' + n, 'utf8')), R = J('moteur.json'), N = 1798145144; let n = 0, ko = 0;
const eg = (a, b, o) => { n++; if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(a))) dit(a, b, o); } else if (a && b && typeof a === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) eg(a[k], b[k], o + '.' + k); } else if (a !== b) dit(a, b, o); };
const dit = (a, b, o) => { if (ko++ < 25) console.log('ÉCART', o, 'site', a, 'Android', b); };
const lot = M.lotDe(J('reel/spark.json'), N); eg(lot, R.lot, 'lot');
const f = { '^FCHI': 'fchi', 'MC.PA': 'mc', 'BTC-EUR': 'btc', 'SHEL.L': 'shel', AAPL: 'aapl' };
for (const s in f) { eg(M.seulDe(s, J(`reel/${f[s]}.json`), N), R.seul[s], s); for (let d = 1; d < 9; d++) { const j = J(`reel/${f[s]}.json`), r = j.chart.result[0].meta.currentTradingPeriod.regular; r.start += 86400 * d; r.end += 86400 * d; eg(M.seulDe(s, j, N), R.decale[s + '/' + d], s + '+' + d); } }
eg(M.seulDe('X', J('reel/inconnu.json'), N), null, 'inconnu');
for (const g of ['g5d', 'g1mo', 'g1y', 'g5y']) eg(M.grapheDe(J(`reel/${g}.json`)), R[g], g);
for (const g of ['r1', 'r2', 'r3', 'r4']) eg(M.chercheDe(J(`reel/${g}.json`)), R[g], g);
const G = [['MC.PA'], ['MC.PA', 'AAPL'], ['BTC-EUR'], ['^FCHI', 'SHEL.L'], ['XXX'], ['XXX', 'AAPL'], ['BTC-EUR', 'XXX']];
for (const [i, t, o, fe, p] of R.h) { const h = M.horaires(G[i], lot, t); eg([h.ouvert, h.ferme, h.prochaine], [o, fe, p], `horaires ${G[i]} ${t}`); }
const F = []; for (const tz of ['Europe/Paris', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo', 'Rien/Du_Tout']) for (let d = 20000; d < 24000; d++) if (M.Feries.ferme(d, tz)) F.push(tz + d); eg(F, R.f, 'fériés');
const S = []; for (const tz of ['Europe/Paris', 'America/New_York', 'Asia/Tokyo']) for (let k = 0; k < 500; k++) { const t = 1735000000 + k * 170000; S.push(M.suivante(t, tz, t + k * 911)); } eg(S, R.s, 'suivante');
eg(['LVMH Moët Hennessy - Louis Vuitton, Société Européenne', "L'Air Liquide S.A.", 'Apple Inc.', 'Shell plc', 'Amundi Index Solutions - Amundi MSCI World Swap UCITS ETF EUR Acc', 'AXA SA', 'Bitcoin EUR', 'SE', 'Airbus SE', 'NVIDIA Corporation'].map(M.court), R.c, 'noms');
const T = []; for (const v of [0, 1.2345, -1234.5, 99999.994, 123456.7, -.004, 3.5]) { T.push(M.T.pct(v), M.T.eur(v)); for (const q of ['AAPL', '^FCHI', 'EURUSD=X', 'SHEL.L', 'MC.PA']) if (lot[q]) T.push(M.T.prix(lot[q], v)); } eg(T, R.t, 'écriture');
eg(M.ficheDe(J('reel/fichex.json')), R.fiche, 'fiche');
// alertes et notification : mêmes règles
const q = lot['MC.PA'], id = t => (t * 1000).toString(36);
for (const [type, v, r] of [['above', q.p, true], ['above', q.p + 1, false], ['below', q.p, true], ['below', q.p - 1, false], ['move', 0, true], ['move', 50, false]]) eg(M.declenche(q, id(q.t - 60), type, v), r, type);
eg(M.declenche(q, id(q.t + 60), 'move', 0), false, 'créée après le dernier échange');
const e = M.complet(JSON.stringify({ lignes: [{ s: 'MC.PA', q: 4, pru: 350 }], direct: { montants: true } })), v = M.vue(e, lot, 'pf'); eg(v.titre.startsWith('Portefeuille ') && v.titre.includes('€') && v.sym === 'MC.PA', true, 'vue');
e.options.masque = true; eg(M.vue(e, lot, 'pf').titre.includes('€'), false, 'montants masqués'); eg(M.vue(M.complet('{}'), lot, 'pf').titre.startsWith('CAC 40'), true, 'sans ligne'); eg(M.vue(e, lot, 'RIEN'), null, 'inconnue');
console.log(`${n} comparaisons, ${ko} écart${ko > 1 ? 's' : ''}`); process.exit(ko ? 1 : 0);
