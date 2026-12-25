'use strict';
// Les logos. Entreprises : téléchargés une fois par l'application et gardés sur le téléphone.
// Indices, devises, matières premières, cryptos : images livrées avec l'application. Sinon : initiales.
const Logos = (() => {
  const BASE = window.__base || '', recus = {};
  const PAYS = { '^FCHI': 'fr', '^SBF120': 'fr', '^STOXX50E': 'eu', '^STOXX': 'eu', '^GDAXI': 'de', '^FTSE': 'gb', '^GSPC': 'us', '^DJI': 'us', '^IXIC': 'us', '^NDX': 'us', '^RUT': 'us', '^VIX': 'us',
    '^N225': 'jp', '^HSI': 'hk', '^IBEX': 'es', 'FTSEMIB.MI': 'it', '^SSMI': 'ch', '^AEX': 'nl', '^BFX': 'be', '^GSPTSE': 'ca', '^BVSP': 'br', '^NSEI': 'in', '^BSESN': 'in', '^KS11': 'kr', '^AXJO': 'au', '000001.SS': 'cn' };
  const DEVISES = { EUR: 'eu', USD: 'us', GBP: 'gb', JPY: 'jp', CHF: 'ch', CAD: 'ca', AUD: 'au', CNY: 'cn', HKD: 'hk', SEK: 'se', NOK: 'no', DKK: 'dk', INR: 'in', BRL: 'br', KRW: 'kr', PLN: 'pl', TRY: 'tr' };
  const MATIERES = { 'GC=F': 'or', 'SI=F': 'argent', 'BZ=F': 'petrole', 'CL=F': 'petrole', 'NG=F': 'gaz', 'HG=F': 'cuivre' };
  const CRYPTOS = 'BTC ETH SOL XRP ADA DOGE BNB LTC DOT LINK AVAX MATIC USDT USDC TRX XLM'.split(' ');
  const livre = s => {
    if (PAYS[s]) return 'pays-' + PAYS[s];
    if (MATIERES[s]) return MATIERES[s];
    let m = /^([A-Z]{3})([A-Z]{3})?=X$/.exec(s); // la monnaie qui n'est pas l'euro
    if (m) { const p = DEVISES[m[2] && m[1] === 'EUR' ? m[2] : m[1]]; if (p) return 'pays-' + p; }
    m = /^([A-Z]+)-(EUR|USD|GBP|CHF)$/.exec(s);
    if (m && CRYPTOS.includes(m[1])) return 'crypto-' + m[1].toLowerCase();
    return null;
  };
  const src = s => { const l = livre(s); return l ? `${BASE}logos/${l}.png` : recus[s] || null; };
  const initiales = (s, nom) => {
    const mots = String(nom || s).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(m => m && !/^(de|du|des|la|le|les|the|et|of|sa|se|inc|corp|plc|nv)$/i.test(m));
    const t = mots.length > 1 ? mots[0][0] + mots[1][0] : (mots[0] || s).slice(0, 2);
    return t.toUpperCase();
  };
  const ton = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const ech = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // contenu svg d'un logo rond, centré sur 0,0
  const rond = (s, nom, r = 28) => {
    if (!s) return '';
    const u = src(s), k = r / 28;
    const c = u ? `<image href="${u}" x="-26" y="-26" width="52" height="52" clip-path="url(#coupe)" preserveAspectRatio="xMidYMid slice"/>`
      : `<circle r="26" fill="hsl(${ton(s)} 42% 34%)"/><text class="mono" y="8.5">${ech(initiales(s, nom))}</text>`;
    return `<g class="logo" data-logo="${ech(s)}"${k === 1 ? '' : ` transform="scale(${k})"`}><circle r="28" fill="#fff"/>${c}</g>`;
  };
  // demande à l'application les logos qui manquent, puis prévient
  const demandes = new Set();
  const veut = async (syms, natif, pret) => {
    const m = [...new Set(syms)].filter(s => s && !livre(s) && !recus[s] && !demandes.has(s));
    if (!m.length) return;
    m.forEach(s => demandes.add(s));
    for (let i = 0; i < m.length; i += 8) {
      try {
        const r = await natif('logos', m.slice(i, i + 8)), n = Object.keys(r || {}).filter(s => r[s]);
        n.forEach(s => { recus[s] = r[s]; }); if (n.length) pret(n);
      } catch (e) { m.slice(i, i + 8).forEach(s => demandes.delete(s)); }
    }
  };
  const change = (s, u) => { demandes.add(s); if (u) recus[s] = u; else delete recus[s]; };
  return { change, src, rond, veut, livre, initiales };
})();
