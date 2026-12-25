// Relais des cours pour le site Embellie. Yahoo n'autorise pas la lecture directe depuis une page web.
// Il ne reçoit que des symboles boursiers : jamais de quantité, de prix d'achat ni d'identité. Il n'écrit rien nulle part.
const ORIGINE = 'https://sencerlever-oss.github.io';
const YAHOO = ['https://query1.finance.yahoo.com', 'https://query2.finance.yahoo.com'];
const LOGOS = [s => `https://assets.parqet.com/logos/symbol/${s}?format=png&size=200`, s => `https://financialmodelingprep.com/image-stock/${s}.png`];
const PAS = { '5d': '15m', '1mo': '60m', '3mo': '1d', '6mo': '1d', ytd: '1d', '1y': '1d', '5y': '1wk' };
const SYMBOLE = /^[A-Z0-9^][A-Z0-9.^=&-]{0,19}$/;
const PAR_MINUTE = 150, CACHE_MAX = 200, IMAGE_MAX = 1 << 20;

const cache = new Map(), passages = new Map();
const entetes = { 'Access-Control-Allow-Origin': ORIGINE, Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' };
const erreur = (code, m) => new Response(JSON.stringify({ erreur: m }), { status: code, headers: { ...entetes, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

function trop(ip) {
  const m = Math.floor(Date.now() / 60000), p = passages.get(ip);
  if (!p || p.m !== m) { if (passages.size > 2000) passages.clear(); passages.set(ip, { m, n: 1 }); return false; }
  return ++p.n > PAR_MINUTE;
}

async function yahoo(chemin) {
  let der = 502;
  for (const h of YAHOO) {
    try {
      const r = await fetch(h + chemin, { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'application/json' }, signal: AbortSignal.timeout(9000) });
      if (r.status === 200) return { code: 200, corps: await r.text() };
      await r.body?.cancel();
      if (r.status === 404) return { code: 404 };
      der = r.status === 429 ? 429 : 502;
    } catch { der = 504; }
  }
  return { code: der };
}

// chemin Yahoo et durée de garde en secondes ; null si la demande n'est pas dans la liste
function demande(o, u) {
  const e = encodeURIComponent, s = u.get('s') || '';
  if (o === 'cherche') {
    const q = (u.get('q') || '').trim();
    return q && q.length <= 60 ? [`/v1/finance/search?q=${e(q)}&quotesCount=15&newsCount=0&listsCount=0&lang=fr-FR&region=FR`, 3600] : null;
  }
  const l = s.split(',');
  if (!l.length || l.length > (o === 'cours' ? 20 : 1) || !l.every(x => SYMBOLE.test(x))) return null;
  if (o === 'cours') return [`/v7/finance/spark?symbols=${l.map(e).join(',')}&range=1d&interval=5m`, 15];
  if (o === 'cote') return [`/v8/finance/chart/${e(s)}?range=1d&interval=5m`, 15];
  if (o === 'fiche') return [`/v8/finance/chart/${e(s)}?range=5y&interval=1mo&events=div`, 3600];
  const p = u.get('p') || '';
  return o === 'graphe' && Object.hasOwn(PAS, p) ? [`/v8/finance/chart/${e(s)}?range=${p}&interval=${PAS[p]}`, 300] : null;
}

async function logo(u) {
  const s = u.get('s') || '', i = u.get('i');
  if (!SYMBOLE.test(s) || (i !== '0' && i !== '1')) return erreur(400, 'demande inconnue');
  let r;
  try { r = await fetch(LOGOS[i](encodeURIComponent(s)), { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'image/png,image/*' }, signal: AbortSignal.timeout(8000) }); } catch { return erreur(504, 'source injoignable'); }
  const type = r.headers.get('content-type') || '';
  if (r.status !== 200 || !/^image\/(png|jpeg|webp|gif)/.test(type)) { await r.body?.cancel(); return erreur(r.status === 200 || r.status === 404 ? 404 : 502, 'pas de logo'); }
  const b = await r.arrayBuffer();
  return b.byteLength > IMAGE_MAX ? erreur(404, 'pas de logo') : new Response(b, { headers: { ...entetes, 'Content-Type': type, 'Cache-Control': 'public, max-age=604800' } });
}

export async function traite(req) {
  if (req.headers.get('origin') !== ORIGINE) return erreur(403, 'réservé au site Embellie');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...entetes, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
  if (req.method !== 'GET') return erreur(405, 'lecture seule');
  if (trop((req.headers.get('x-forwarded-for') || '').split(',')[0].trim())) return erreur(429, 'trop de demandes');
  const u = new URL(req.url).searchParams, o = u.get('o');
  if (o === 'logo') return logo(u);
  const d = demande(o, u);
  if (!d) return erreur(400, 'demande inconnue');
  const [chemin, garde] = d, now = Date.now();
  let c = cache.get(chemin);
  if (!c || c.fin < now) {
    const r = await yahoo(chemin);
    if (r.code !== 200) return erreur(r.code, r.code === 404 ? 'valeur inconnue' : 'cours indisponibles');
    if (cache.size >= CACHE_MAX) { for (const [k, v] of cache) if (v.fin < now) cache.delete(k); if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value); }
    c = { fin: now + garde * 1000, corps: r.corps }; cache.set(chemin, c);
  }
  return new Response(c.corps, { headers: { ...entetes, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': `public, max-age=${Math.max(0, Math.round((c.fin - now) / 1000))}` } });
}
