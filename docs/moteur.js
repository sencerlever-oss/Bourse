'use strict';
// Le moteur du site : lecture des cours, horaires, alertes et notifications.
// Partagé par la page et par le service worker. Mêmes règles que l'application Android (vérifié sur les mêmes réponses).
const Moteur = (() => {
  const C = typeof Calcul !== 'undefined' ? Calcul : require('../app/assets/calcul.js');
  const RELAIS = 'https://wvitibyzpzxignwiqfmr.supabase.co/functions/v1/embellie-cours';
  const PARIS = 'Europe/Paris', maintenant = () => Math.floor(Date.now() / 1000);
  const arr = v => Math.round(v * 1e4) / 1e4;

  // ---- dates ----
  const formats = {};
  const zone = tz => { if (formats[tz]) return formats[tz]; try { return formats[tz] = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch { return zone(PARIS); } };
  const morceaux = (t, tz) => { const o = {}; for (const p of zone(tz).formatToParts(new Date(t * 1000))) o[p.type] = +p.value; return o; };
  const jourDe = (t, tz) => { const m = morceaux(t, tz); return Date.UTC(m.year, m.month - 1, m.day) / 864e5; }; // jours depuis 1970, à l'heure de la Bourse
  const instant = (jour, secondes, tz) => { // heure locale vers heure universelle
    const vise = jour * 86400 + secondes; let t = vise;
    for (let i = 0; i < 3; i++) { const m = morceaux(t, tz), e = Date.UTC(m.year, m.month - 1, m.day, m.hour, m.minute, m.second) / 1000 - vise; if (!e) break; t -= e; }
    return t;
  };
  const Feries = {
    paques(y) {
      const e = Math.floor, a = y % 19, b = e(y / 100), c = y % 100, h = (19 * a + b - e(b / 4) - e((b - e((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * e(c / 4) - h - c % 4) % 7, m = e((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
      return Date.UTC(y, e(n / 31) - 1, n % 31 + 1) / 864e5;
    },
    euronext: tz => ['Europe/Paris', 'Europe/Amsterdam', 'Europe/Brussels', 'Europe/Lisbon'].includes(tz),
    mmjj: d => { const x = new Date(d * 864e5); return (x.getUTCMonth() + 1) * 100 + x.getUTCDate(); },
    ferme(d, tz) {
      const j = Feries.mmjj(d), p = Feries.paques(new Date(d * 864e5).getUTCFullYear()), berlin = tz === 'Europe/Berlin', londres = tz === 'Europe/London';
      if (tz === 'America/New_York') return j === 101 || j === 1225 || d === p - 2;
      if (!Feries.euronext(tz) && !londres && !berlin) return false;
      return j === 101 || j === 1225 || j === 1226 || (j === 501 && !londres) || d === p - 2 || d === p + 1 || (berlin && (j === 1224 || j === 1231));
    },
    // Euronext ferme à 14 h 05 (heure de Paris) les 24 et 31 décembre.
    fin(debut, fin, tz) { if (!Feries.euronext(tz)) return fin; const d = jourDe(debut, tz), j = Feries.mmjj(d); return j === 1224 || j === 1231 ? Math.min(fin, instant(d, 50700, PARIS)) : fin; },
  };
  // Même heure locale de la Bourse, jour ouvré suivant.
  const suivante = (nst, tz, now) => {
    const m = morceaux(nst, tz), s = m.hour * 3600 + m.minute * 60 + m.second; let d = Date.UTC(m.year, m.month - 1, m.day) / 864e5;
    for (;; d++) { const s7 = (d + 4) % 7, t = instant(d, s, tz); if (t > now && s7 && s7 !== 6 && !Feries.ferme(d, tz)) return t; }
  };
  const horaires = (syms, cours, now) => {
    const b = []; let inconnue = false;
    for (const s of syms) { const q = cours[s]; if (!q || !q.st) inconnue = true; else if (!C.continu(q)) b.push(q); }
    const j = jourDe(now, PARIS), neuf = instant(j, 32400, PARIS);
    if (!b.length && !inconnue) { const f = instant(j, 79200, PARIS); return { ouvert: now >= neuf && now < f, ferme: f, prochaine: now < neuf ? neuf : instant(j + 1, 32400, PARIS) }; }
    let ferme = 0, prochaine = Infinity;
    for (const q of b) { if (C.ouvert(q, now)) ferme = Math.max(ferme, now < q.en && now >= q.st ? q.en : q.nen); prochaine = Math.min(prochaine, suivante(q.nst, q.tz, now)); }
    if (!b.length) prochaine = suivante(neuf, PARIS, now);
    return { ouvert: ferme > 0, ferme, prochaine };
  };

  // ---- lecture des réponses ----
  const num = (o, ...k) => { for (const c of k) { const v = o[c] == null ? NaN : Number(o[c]); if (v && !Number.isNaN(v)) return v; } return NaN; };
  const court = n => n.replace(/^Amundi Index Solutions - /, '').replaceAll(' UCITS', '').replace(/,? (Société (Européenne|Anonyme|européenne|anonyme)|Inc\.?|Incorporated|Corporation|Corp\.?|plc|PLC|S\.?A\.?|SE|N\.?V\.?|S\.p\.A\.|AG|SCA|Ltd\.?|Limited)$/, '').trim() || n;
  const CENTIEMES = { GBp: 'GBP', GBX: 'GBP', ILA: 'ILS', ZAc: 'ZAR' };
  const points = (r, d) => { const T = r.timestamp || [], P = r.indicators?.quote?.[0]?.close || [], a = []; for (let i = 0; i < Math.min(T.length, P.length); i++) if (P[i] != null && Number.isFinite(+P[i])) a.push([T[i], P[i] / d]); return a; };
  const cote = (s, res, now) => {
    const m = res.meta, dev = m.currency || 'EUR', d = CENTIEMES[dev] ? 100 : 1; let sp = points(res, d);
    const q = { s, n: court(m.longName ?? m.shortName ?? ''), c: CENTIEMES[dev] || dev, ty: m.instrumentType ?? 'EQUITY', x: m.fullExchangeName ?? m.exchangeName ?? '', tz: m.exchangeTimezoneName ?? PARIS, at: now };
    const der = () => sp[sp.length - 1];
    const p = num(m, 'regularMarketPrice'); if (Number.isNaN(p)) { if (!sp.length) return null; q.p = der()[1]; } else q.p = p / d;
    const pc = num(m, 'previousClose', 'chartPreviousClose'); q.pc = Number.isNaN(pc) ? 0 : pc / d;
    q.t = m.regularMarketTime ?? (sp.length ? der()[0] : now);
    const reg = m.currentTradingPeriod?.regular; q.nst = reg ? reg.start : sp.length ? sp[0][0] : q.t; q.nen = reg ? reg.end : q.nst + 30600;
    // Avant l'ouverture, Yahoo annonce la prochaine séance avec les cours de la précédente.
    const rec = q.t < q.nst ? Math.floor((q.nst - q.t + 86399) / 86400) * 86400 : 0; q.st = q.nst - rec; q.en = q.nen - rec;
    if (!C.continu(q)) {
      q.en = Feries.fin(q.st, q.en, q.tz); q.nen = Feries.fin(q.nst, q.nen, q.tz);
      if (rec > 0 && Feries.ferme(jourDe(q.nst, q.tz), q.tz)) { q.nst = q.st; q.nen = q.en; }
      let k = sp.length; while (k > 1 && sp[k - 1][0] > q.en) k--; sp = sp.slice(0, k); // un indice est encore diffusé après la clôture
    }
    const hi = num(m, 'regularMarketDayHigh'), lo = num(m, 'regularMarketDayLow');
    if (Number.isNaN(hi) || Number.isNaN(lo)) { const v = [q.p, ...sp.map(x => x[1])]; q.hi = Math.max(...v); q.lo = Math.min(...v); } else { q.hi = hi / d; q.lo = lo / d; }
    if (sp.length) { if (q.t > der()[0] && q.t <= q.en) sp.push([q.t, q.p]); else der()[1] = q.p; }
    q.sp = sp.map(([t, v]) => [t, arr(v)]); return q;
  };
  const lotDe = (o, now) => { const r = {}; for (const x of o.spark?.result || []) { const a = x.response?.[0]; if (!a) continue; try { const q = cote(x.symbol, a, now); if (q) r[q.s] = q; } catch { /* reprise individuelle */ } } return r; };
  const seulDe = (s, o, now) => { const a = o.chart?.result?.[0]; return a ? cote(s, a, now) : null; };
  const grapheDe = o => { const r = o.chart.result[0], p = points(r, CENTIEMES[r.meta.currency] ? 100 : 1), saut = Math.max(1, Math.floor(p.length / 400)); return p.filter((_, i) => i % saut === 0 || i === p.length - 1).map(([t, v]) => [t, arr(v)]); };
  const ficheDe = o => {
    const r = o.chart.result[0], m = r.meta, d = CENTIEMES[m.currency] ? 100 : 1, T = new Map();
    for (const x of Object.values(r.events?.dividends || {})) if (x.amount > 0 && x.date > 0) T.set(x.date, (T.get(x.date) || 0) + x.amount / d);
    return { div: [...T].sort((a, b) => a[0] - b[0]).map(([t, v]) => [t, arr(v)]), hi: arr((m.fiftyTwoWeekHigh || 0) / d), lo: arr((m.fiftyTwoWeekLow || 0) / d) };
  };
  const TYPES = ['EQUITY', 'ETF', 'INDEX', 'MUTUALFUND', 'CRYPTOCURRENCY', 'CURRENCY', 'FUTURE'];
  const chercheDe = o => (o.quotes || []).filter(x => x.symbol && TYPES.includes(x.quoteType)).map(x => ({ s: x.symbol, n: court(x.longname ?? x.shortname ?? x.symbol), t: x.quoteType, x: x.exchDisp ?? '' }));

  // ---- réseau ----
  class Inconnu extends Error {}
  const demande = async (p, brut) => {
    const r = await fetch(RELAIS + '?' + new URLSearchParams(p), { signal: AbortSignal.timeout(15000), credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 404) throw new Inconnu(p.s); if (!r.ok) throw new Error('HTTP ' + r.status);
    return brut ? r.blob() : r.json();
  };
  const parCinq = async (L, f, n = 5) => { const file = [...L]; await Promise.all(Array.from({ length: Math.min(n, file.length) }, async () => { while (file.length) await f(file.shift()); })); };
  const charge = async syms => {
    const S = [...new Set(syms)], r = {}, now = maintenant(); let err = null; if (!S.length) return r;
    if (S.length > 3) { const lots = []; for (let i = 0; i < S.length; i += 20) lots.push(S.slice(i, i + 20)); await parCinq(lots, async l => { try { Object.assign(r, lotDe(await demande({ o: 'cours', s: l.join(',') }), now)); } catch (e) { err = e; } }); }
    const reste = S.filter(s => !r[s]);
    // Relais injoignable pour tout un lot : inutile d'insister valeur par valeur.
    if (!(err && !Object.keys(r).length && S.length > 3)) await parCinq(reste, async s => { try { const q = seulDe(s, await demande({ o: 'cote', s }), now); if (q) r[s] = q; } catch (e) { if (!(e instanceof Inconnu)) err = e; } });
    if (!Object.keys(r).length && err) throw err;
    return r;
  };

  // ---- ce qui est gardé dans le navigateur ----
  let base; const ouvreBase = () => base ||= new Promise((ok, ko) => { const r = indexedDB.open('embellie', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); base = null; }; ok(r.result); }; r.onerror = () => { base = null; ko(r.error); }; });
  // Lit puis écrit les clés données d'un seul tenant : la page et le service worker ne s'effacent pas l'un l'autre.
  const modifie = async (cles, f) => {
    const db = await ouvreBase();
    return new Promise((ok, ko) => {
      const t = db.transaction('v', f ? 'readwrite' : 'readonly'), s = t.objectStore('v'), v = {}; let rendu, n = cles.length;
      for (const c of cles) { const r = s.get(c); r.onsuccess = () => { v[c] = r.result; if (--n) return; if (!f) { rendu = v; return; } try { rendu = f(v); for (const k of cles) v[k] === undefined ? s.delete(k) : s.put(v[k], k); } catch (e) { t.abort(); ko(e); } }; }
      t.oncomplete = () => ok(rendu); t.onerror = t.onabort = () => ko(t.error);
    });
  };
  const lis = async (...c) => { const v = await modifie(c); return c.length === 1 ? v[c[0]] : v; };
  const ecris = (c, x) => modifie([c], v => { v[c] = x; });

  const INDICES = { '^FCHI': 'CAC 40', '^STOXX50E': 'Euro Stoxx 50', '^GSPC': 'S&P 500', '^IXIC': 'Nasdaq', '^GDAXI': 'DAX', 'EURUSD=X': 'Euro en dollars' };
  const complet = t => { let o = {}; try { o = JSON.parse(t || '{}') || {}; } catch { /* premier lancement */ } return { ...o, lignes: o.lignes || [], favoris: o.favoris || [], alertes: o.alertes || [], direct: { actif: false, montants: false, cible: 'pf', ...o.direct }, options: o.options || {}, noms: o.noms || {} }; };
  const nom = (e, cours, s) => e.noms[s] ?? INDICES[s] ?? (cours[s]?.n || s);
  const symboles = e => [...new Set([...e.lignes.map(l => l.s), ...e.favoris, ...e.alertes.map(a => a.s), ...(e.direct.cible === 'pf' ? [] : [e.direct.cible]), '^FCHI', ...(e.lignes.length + e.favoris.length < 4 ? Object.keys(INDICES) : [])])];
  const suivies = (e, c) => c !== 'pf' ? [c] : e.lignes.length ? e.lignes.map(l => l.s) : ['^FCHI'];
  const actualise = async syms => {
    const r = await charge(syms), fx = [...new Set(Object.values(r).filter(q => q.c !== 'EUR' && q.ty !== 'INDEX' && !C.continu(q)).map(q => C.paire(q.c)).filter(s => !r[s]))];
    if (fx.length) try { Object.assign(r, await charge(fx)); } catch { /* on garde le dernier change connu */ }
    await modifie(['cours'], v => { v.cours = { ...v.cours, ...r }; });
    return r;
  };
  // Alertes déclenchées : tenues à part pour qu'un enregistrement de la page ne les efface pas.
  const pourEcran = () => modifie(['etat', 'faits'], v => {
    if (!v.etat) return ''; const o = JSON.parse(v.etat), f = v.faits || {};
    for (const a of o.alertes || []) if (f[a.id]) { a.fait = f[a.id].t; f[a.id].vu = true; }
    v.faits = f; return JSON.stringify(o);
  });
  const sauver = t => modifie(['etat', 'faits'], v => {
    const f = v.faits || {}, g = {};
    for (const a of JSON.parse(t).alertes || []) if (f[a.id] && ('fait' in a || !f[a.id].vu)) g[a.id] = f[a.id];
    v.etat = t; v.faits = g;
  });

  // ---- écriture ----
  const nf = d => new Intl.NumberFormat('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const NF = { 0: nf(0), 2: nf(2), 4: nf(4) }, signe = v => Math.abs(v) < .005 ? '' : v > 0 ? '+' : '\u2212';
  const T = {
    pct: v => v == null || Number.isNaN(v) ? '–' : signe(v) + NF[2].format(Math.abs(v)) + '\u00a0%',
    eur: v => NF[Math.abs(v) >= 1e5 ? 0 : 2].format(v) + '\u00a0€',
    prix: (q, v) => { const s = NF[Math.abs(v) < 5 && q.c !== 'EUR' ? 4 : 2].format(v); return q.ty === 'INDEX' || q.ty === 'CURRENCY' ? s : s + '\u00a0' + ({ EUR: '€', USD: '$', GBP: '£', JPY: '¥' }[q.c] || q.c); },
    heure: t => new Date(t * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    jour: t => new Date(t * 1000).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' }),
  };

  // ---- notifications ----
  const vue = (e, cours, cible) => {
    let v; const ab = q => Math.abs(C.pct(q) ?? 0);
    if (cible === 'pf' && e.lignes.length) {
      const pf = C.portefeuille(e, cours); if (!pf.lignes.length) return null;
      const phare = pf.lignes.reduce((m, x) => x.val > m.val ? x : m).s;
      v = { c: C.courbe(pf), pct: pf.pct, sym: phare, titre: 'Portefeuille ' + T.pct(pf.pct) + (e.direct.montants && !e.options.masque ? '  ' + T.eur(pf.v) : ''), texte: [...pf.lignes].sort((a, b) => ab(b.q) - ab(a.q)).slice(0, 3).map(x => nom(e, cours, x.s) + ' ' + T.pct(C.pct(x.q))).join(', ') };
    } else {
      const s = cible === 'pf' ? '^FCHI' : cible, q = cours[s]; if (!q) return null;
      v = { c: C.courbeValeur(q), pct: C.pct(q), sym: s, titre: nom(e, cours, s) + ' ' + T.pct(C.pct(q)), texte: T.prix(q, q.p) + ', veille ' + T.prix(q, q.pc) };
    }
    return !v.c || v.c.a <= v.c.de ? null : { ...v, cible, nom: nom(e, cours, v.sym) };
  };
  const declenche = (q, id, type, v) => {
    const cree = /^[0-9a-z]+$/i.test(id) ? parseInt(id, 36) / 1000 : 0; if (q.t < Math.floor(cree)) return false; // aucun échange depuis la création de l'alerte
    return type === 'above' ? q.p >= v : type === 'below' ? q.p <= v : C.pct(q) != null && Math.abs(C.pct(q)) >= v;
  };
  const alertes = async (peutSonner, affiche) => {
    const { etat, cours = {}, faits = {} } = await lis('etat', 'cours', 'faits'), e = complet(etat); let n = 0;
    for (const a of e.alertes) {
      const q = cours[a.s]; if (a.fait || faits[a.id] || !q || !declenche(q, a.id, a.type, a.v)) continue;
      const neuf = await modifie(['faits'], v => { v.faits ||= {}; if (v.faits[a.id]) return false; v.faits[a.id] = { t: maintenant() }; return true; });
      if (!neuf) continue; n++; if (!peutSonner) continue; // déjà annoncée par l'autre côté
      const nm = nom(e, cours, a.s), p = C.pct(q);
      await affiche(a.type === 'move' ? `${nm} bouge de ${T.pct(p)}` : `${nm} passe ${a.type === 'above' ? 'au-dessus' : 'en dessous'} de ${T.prix(q, a.v)}`,
        { body: `Cours ${T.prix(q, q.p)}, ${T.pct(p)} aujourd'hui`, tag: 'alerte-' + a.id, vibrate: [90, 60, 90], data: { ouvre: a.s } }, { pct: p, sym: a.s, nom: nm });
    }
    return n;
  };
  return { C, RELAIS, INDICES, Feries, Inconnu, T, maintenant, jourDe, instant, suivante, horaires, court, cote, lotDe, seulDe, grapheDe, ficheDe, chercheDe, demande, charge, parCinq, actualise, lis, ecris, modifie, complet, nom, symboles, suivies, pourEcran, sauver, vue, declenche, alertes };
})();
if (typeof module !== 'undefined') module.exports = Moteur;
