// Fabrique les images livrées avec l'application : drapeaux, cryptos, matières premières.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const N = process.argv[2], S = path.resolve(__dirname, '../app/assets/logos'); fs.mkdirSync(S, { recursive: true });
const D = N + '/x-flag-icons-7.9.0.tgz/package/flags/1x1/', C = N + '/x-cryptocurrency-icons-0.18.1.tgz/package/svg/color/';
const L = {};
for (const c of 'fr eu de gb us jp hk es it ch nl be ca br in kr au cn se no dk pl tr'.split(' ')) L['pays-' + c] = fs.readFileSync(D + c + '.svg', 'utf8');
for (const c of 'btc eth sol xrp ada doge bnb ltc dot link avax matic usdt usdc trx xlm'.split(' ')) L['crypto-' + c] = fs.readFileSync(C + c + '.svg', 'utf8');
const v = (f, d) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" fill="${f}"/>${d}</svg>`;
const lingot = (a, b, c) => `<path d="M36 30h24l7 18H29z" fill="${a}"/><path d="M18 51h24l7 19H11zM54 51h24l7 19H47z" fill="${b}"/><path d="M36 30h24l1.500 4H34.500zM18 51h24l1.500 4H16.500zM54 51h24l1.500 4H52.500z" fill="${c}"/>`;
L.or = v('#FFF3CC', lingot('#E9AE1B', '#D0930C', '#FFD766')); L.argent = v('#E9EDF3', lingot('#A4AFBF', '#8793A6', '#D3DAE4'));
L.cuivre = v('#FBE3D6', lingot('#CC7444', '#B25E31', '#EBA27B'));
L.petrole = v('#20242F', '<path d="M48 20C48 20 27 44 27 58a21 21 0 0 0 42 0C69 44 48 20 48 20z" fill="#fff"/><path d="M37 58a11 11 0 0 0 11 11" fill="none" stroke="#20242F" stroke-width="5" stroke-linecap="round"/>');
L.gaz = v('#2F6FE4', '<path d="M50 18c3 14 19 21 19 39a21 21 0 0 1-42 0c0-9 5-14 9-19 1 6 4 8 6 8 5-7 9-15 8-28z" fill="#fff"/><path d="M48 76a10 10 0 0 1-10-10c0-6 6-9 9-15 5 5 11 9 11 15a10 10 0 0 1-10 10z" fill="#2F6FE4"/>');
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 96, height: 96 } });
  for (const [k, s] of Object.entries(L)) { await p.setContent(`<style>*{margin:0}svg{width:96px;height:96px;display:block}</style>${s}`); await p.screenshot({ path: `${S}/${k}.png`, omitBackground: true }); }
  await b.close(); console.log(Object.keys(L).length); })();
