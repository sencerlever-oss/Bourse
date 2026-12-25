// node --use-env-proxy essais/relais.mjs : le relais contre les vraies sources
import assert from 'node:assert';
import { traite } from '../serveur/embellie-cours/relais.js';
const O = 'https://sencerlever-oss.github.io';
const va = (q, h = { origin: O }, method = 'GET') => traite(new Request('https://x.test/f?' + q, { headers: h, method }));
for (const [q, code, h, m] of [['o=cours&s=AAPL', 403, {}], ['o=cours&s=AAPL', 403, { origin: 'https://ailleurs.test' }], ['o=cours&s=AAPL', 405, undefined, 'POST'], ['o=rien&s=AAPL', 400], ['o=cours&s=', 400], ['o=cote&s=AAPL,MC.PA', 400], ['o=cote&s=../x', 400], ['o=cours&s=' + Array(21).fill('AAPL'), 400], ['o=graphe&s=AAPL&p=__proto__', 400], ['o=graphe&s=AAPL&p=max', 400], ['o=logo&s=AAPL&i=2', 400], ['o=cherche&q=' + 'a'.repeat(61), 400], ['', 204, undefined, 'OPTIONS'], ['o=cote&s=ZZZZQQQ9', 404]]) assert.equal((await va(q, h, m)).status, code, `${m || ''} ${q}`);
const spark = await (await va('o=cours&s=AAPL,MC.PA,BTC-EUR,^FCHI,EURUSD=X')).json(); assert.equal(spark.spark.result.length, 5);
for (const p of ['5d', '1mo', '1y', '5y']) assert((await (await va('o=graphe&s=MC.PA&p=' + p)).json()).chart.result[0].timestamp.length > 5, p);
assert((await (await va('o=fiche&s=MC.PA')).json()).chart.result[0].events.dividends);
assert((await (await va('o=cherche&q=air liquide')).json()).quotes.length);
for (const i of [0, 1]) { const r = await va('o=logo&i=' + i + '&s=AAPL'); assert.equal(r.status, 200); assert.match(r.headers.get('content-type'), /^image/); }
let n = 0; while ((await va('o=rien')).status !== 429) assert(++n < 200); console.log('relais : tout passe, limite atteinte après', n);
