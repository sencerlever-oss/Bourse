// node --use-env-proxy essais/site.mjs [dossier des captures] : le site construit, dans un vrai navigateur, avec un relais local branché sur les vraies sources
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert'; import { createRequire } from 'node:module';
import { traite } from '../serveur/embellie-cours/relais.js';
const { chromium } = createRequire(import.meta.url)('playwright'), ICI = path.dirname(new URL(import.meta.url).pathname), DOCS = path.join(ICI, '../docs'), VUES = process.argv[2];
const SERVEUR = /https:\/\/wvitibyzpzxignwiqfmr\.supabase\.co/g, TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html; charset=utf-8', png: 'image/png', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
// La nuit, aucune séance n'est ouverte : l'horloge du moteur est alors avancée ou reculée à 14 h, heure de Paris.
const H = +new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', hourCycle: 'h23' }).format(new Date()).replace(/\D/g, ''), ECART = H >= 10 && H < 21 ? 0 : (14 - H) * 3600;
let demandes = [], panne = false; const memo = new Map();
const serveur = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://localhost');
  if (u.pathname.startsWith('/functions/')) {
    demandes.push(u.search); if (panne) return q.destroy(); let m = memo.get(u.search);
    if (!m) { const x = await traite(new Request('https://x.test/f' + u.search, { headers: { origin: 'https://sencerlever-oss.github.io', 'x-forwarded-for': String(Math.random()) } })); m = { s: x.status, t: x.headers.get('content-type'), b: Buffer.from(await x.arrayBuffer()) }; if (x.ok || x.status === 404) memo.set(u.search, m); }
    r.writeHead(m.s, { 'content-type': m.t || 'text/plain', 'access-control-allow-origin': '*' }); return r.end(m.b);
  }
  if (panne) return q.destroy();
  const f = path.join(DOCS, u.pathname.replace(/^\/Bourse/, '').replace(/\/$/, '/index.html')); if (!f.startsWith(DOCS) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  let b = fs.readFileSync(f); if (/\.(js|html)$/.test(f)) b = b.toString().replace(SERVEUR, `http://localhost:${serveur.address().port}`).replace('Math.floor(Date.now() / 1000)', `(Math.floor(Date.now() / 1000) + ${ECART})`); r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' }); r.end(b);
});
await new Promise(ok => serveur.listen(0, ok)); const URL_ = `http://localhost:${serveur.address().port}/Bourse/`;
const nav = await chromium.launch({ channel: 'chromium' }), erreurs = [], ouvre = async o => { const c = await nav.newContext({ locale: 'fr-FR', timezoneId: 'Europe/Paris', acceptDownloads: true, ...o }), p = await c.newPage(); p.on('pageerror', e => erreurs.push('page : ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|ERR_/.test(m.text())) erreurs.push('console : ' + m.text()); }); return [c, p]; };
const TEL = { viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true };
const dort = t => new Promise(ok => setTimeout(ok, t)), vue = async (p, n) => { if (VUES) { await dort(900); await p.screenshot({ path: path.join(VUES, n + '.png') }); } }, dit = m => console.log('ok  ' + m);
const onglet = (p, id) => p.evaluate(i => window.__ouvre('onglet:' + i), id), toast = p => p.locator('#toast').textContent();
const attend = async (f, m, t = 15000) => { const fin = Date.now() + t; for (;;) { const v = await f().catch(() => null); if (v) return v; assert(Date.now() < fin, 'attendu : ' + m); await dort(150); } };
const ids = [...fs.readFileSync(path.join(DOCS, 'index.html'), 'utf8').matchAll(/id="p-([a-z]+)"/g)].map(m => m[1]).filter(x => x !== 'detail');
const E = { lignes: [{ s: 'AI.PA', q: 10, pru: 150 }, { s: 'AAPL', q: 4, pru: 180 }, { s: 'BTC-EUR', q: .02, pru: 50000 }], favoris: ['MC.PA', '^GSPC', 'KER.PA', 'SHEL.L', 'ETH-EUR'], direct: { actif: false, cible: 'BTC-EUR', montants: false } };
const large = async () => {
  // refus des notifications, grand écran
  const [c2, q] = await ouvre({ viewport: { width: 1440, height: 900 } }); await q.addInitScript(() => { Object.defineProperty(Notification, 'permission', { get: () => 'denied' }); Notification.requestPermission = async () => 'denied'; }); await q.goto(URL_); await dort(1500); await q.evaluate(t => Moteur.sauver(t), JSON.stringify(E)); await q.reload(); await dort(3500);
  for (const i of ids) { await onglet(q, i); await dort(700); await vue(q, '9-large-' + i); assert(await q.evaluate(() => document.documentElement.scrollWidth) <= 1440); } await onglet(q, 'alertes'); await dort(500); await q.click('[data-act="direct"]'); await dort(300); assert.match(await toast(q), /réglages du navigateur/); await q.click('#b-reglages'); await dort(700); await vue(q, '9-large-feuille'); dit('grand écran, et message clair si les notifications sont refusées'); await c2.close();
};
try {
  const grand = large(); grand.catch(() => {});
  const [c, p] = await ouvre({ ...TEL, permissions: ['notifications'] });
  await p.goto(URL_); await attend(() => p.evaluate(() => !!navigator.serviceWorker.controller), 'service worker'); await vue(p, '1-vide');
  assert.equal(await p.evaluate(() => Moteur.lis('etat').then(e => !!(e && JSON.parse(e).lignes?.length))), false); dit('un visiteur arrive sur un portefeuille vide');
  // import, puis tous les onglets
  await p.click('#b-reglages'); await dort(500); await vue(p, '2-reglages'); assert.equal(await p.locator('#feuille').getByText('widget').count(), 0);
  const choix = p.waitForEvent('filechooser'); await p.locator('#feuille button', { hasText: /Importer|Restaurer/ }).click(); await (await choix).setFiles({ name: 'e.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(E)) });
  await dort(700); const conf = p.locator('#feuille button', { hasText: /^Restaurer$/ }); await conf.click();
  await attend(() => p.evaluate(() => Moteur.lis('etat').then(e => JSON.parse(e).lignes.length === 3)), 'import enregistré'); await attend(() => p.evaluate(() => Moteur.lis('cours').then(c => !!c['AI.PA'] && Object.keys(c).some(k => k.endsWith('=X')))), 'cours et devises'); dit('import d’un fichier de l’application, cours et devises reçus');
  await p.goto(URL_); await dort(2500);
  for (const i of ids) { await onglet(p, i); await dort(900); assert((await p.locator('#p-' + i).textContent()).trim().length > 40, i); await vue(p, '3-' + i); } dit('onglets : ' + ids.join(', '));
  await attend(() => p.evaluate(() => Moteur.lis('logos').then(l => !!l && Object.values(l).some(x => x.u?.startsWith('data:image/png')))), 'logo reçu', 30000); dit('logo absent du site, reçu par le relais et mis en forme');
  // fiche d'une valeur et touche retour
  await p.evaluate(() => window.__ouvre('MC.PA')); await attend(() => p.evaluate(() => /LVMH/.test(document.querySelector('#legende').textContent + document.querySelector('#barre').textContent)), 'détail'); await dort(1500); await vue(p, '4-detail'); await p.goBack(); await attend(() => p.evaluate(() => document.querySelector('#b-retour').hidden), 'retour au portefeuille'); assert(p.url() === URL_); dit('la touche retour ferme la fiche sans quitter le site');
  await p.evaluate(() => window.__ouvre('MC.PA')); await dort(700); await p.click('#b-retour'); await dort(700); assert.equal(await p.evaluate(() => !!history.state?.embellie), false); dit('le bouton retour du site remet l’historique en place');
  await p.evaluate(() => window.__ouvre('cherche')); await p.fill('#q', 'air liquide'); await attend(() => p.locator('#feuille', { hasText: 'Air Liquide' }).count(), 'recherche'); await vue(p, '5-recherche'); await p.goBack(); await dort(600); assert(await p.locator('#feuille').isHidden()); dit('recherche, fermée par la touche retour');
  // export
  await p.click('#b-reglages'); await dort(400); const dl = p.waitForEvent('download'); await p.locator('#feuille button', { hasText: /^Enregistrer$/ }).click(); const f = await dl; assert.match(f.suggestedFilename(), /^embellie-\d{4}-\d\d-\d\d\.json$/); assert.equal(JSON.parse(fs.readFileSync(await f.path(), 'utf8')).lignes.length, 3); dit('export : ' + f.suggestedFilename()); await dort(300); await p.evaluate(() => window.__retour()); await dort(500);
  // notification en direct
  const notifs = () => p.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map(n => ({ t: n.title, b: n.body, g: n.tag, i: n.icon.slice(0, 22), im: n.image?.slice?.(0, 22), a: n.actions.map(a => a.title), d: n.data, s: n.silent })));
  await onglet(p, 'alertes'); await dort(600); await p.click('[data-act="direct"]'); let n = await attend(async () => (await notifs()).find(x => x.g === 'direct'), 'notification en direct'); console.log('    ', JSON.stringify(n)); assert.match(n.t, /Bitcoin/); assert.match(n.b, /En direct/); assert.deepEqual(n.a, ['Valeur suivante', 'Arrêter']); assert.match(n.i, /^data:image\/png/); assert(n.s); await dort(300); assert.match(await toast(p), /en direct/i); dit('notification en direct affichée');
  if (VUES) { const im = await p.evaluate(async () => { const n = (await (await navigator.serviceWorker.ready).getNotifications())[0]; return [n.icon, n.image]; }); im.forEach((u, i) => u && fs.writeFileSync(path.join(VUES, `6-${i ? 'image' : 'icone'}.png`), Buffer.from(u.split(',')[1], 'base64'))); }
  const sw = c.serviceWorkers()[0], clic = (a, g) => sw.evaluate(async ([a, g]) => { const L = await self.registration.getNotifications({ tag: g }), balaye = a === 'balaye', e = new NotificationEvent(balaye ? 'notificationclose' : 'notificationclick', { notification: L[0], action: balaye ? '' : a }); let w; e.waitUntil = x => { w = x; }; self.dispatchEvent(e); await w; }, [a, g]);
  await clic('suivante', 'direct'); console.log('     après « Valeur suivante » :', JSON.stringify((await notifs()).map(x => x.t + ' | ' + x.b.replace(/\n/g, ' / ')))); { const D = (await notifs()).filter(x => x.g === 'direct'); assert.equal(D.length, 1); assert.doesNotMatch(D[0].t, /Bitcoin/); } dit('bouton Valeur suivante');
  await p.click('[data-act="direct"]'); await dort(500); assert.equal((await notifs()).filter(x => x.g === 'direct').length, 0); await p.click('[data-act="direct"]'); await attend(async () => (await notifs()).some(x => /Bitcoin/.test(x.t)), 'remise'); await clic('arreter', 'direct'); await dort(300); assert.equal((await notifs()).filter(x => x.g === 'direct').length, 0); assert(await p.evaluate(() => Moteur.lis('pause')) > Date.now() / 1000); dit('interrupteur, bouton Arrêter : la notification ne revient pas avant la prochaine séance');
  await dort(3200); await p.click('[data-act="apercu"]'); await attend(async () => (await notifs()).some(x => x.g === 'apercu'), 'aperçu'); await dort(300); assert.match(await toast(p), /Aperçu/); await vue(p, '7-apercu'); dit('aperçu');
  // alerte : seuil déjà franchi, elle doit sonner une seule fois
  await p.evaluate(async () => { const e = JSON.parse(await Moteur.lis('etat')); e.alertes = [{ id: 'a1', s: 'AAPL', type: 'above', v: 1 }]; await Moteur.sauver(JSON.stringify(e)); }); await p.reload(); n = await attend(async () => (await notifs()).find(x => /Apple/.test(x.t + x.b)), 'alerte'); console.log('    ', n.t, '|', n.b); assert.equal(n.d.ouvre, 'AAPL'); assert(!n.s); dit('alerte de cours affichée');
  await p.evaluate(async () => { for (const x of await (await navigator.serviceWorker.ready).getNotifications()) x.close(); }); await p.reload(); await dort(3500); assert.equal((await notifs()).filter(x => /Apple/.test(x.t)).length, 0); dit('elle ne sonne qu’une fois');
  await sw.evaluate(async () => { const e = JSON.parse(await Moteur.lis('etat')); e.alertes.push({ id: 'a2', s: 'BTC-EUR', type: 'above', v: 1 }); await Moteur.sauver(JSON.stringify(e)); await Avis.releve(self.registration); }); assert((await notifs()).some(x => /Bitcoin/.test(x.t))); dit('relève en arrière-plan par le service worker');
  await p.goto(URL_ + '?ouvre=AAPL'); await attend(() => p.evaluate(() => /Apple/.test(document.querySelector('#legende').textContent + document.querySelector('#barre').textContent)), 'ouverture par lien'); assert.equal(p.url(), URL_); dit('un appui sur une notification ouvre la valeur');
  // relais : jamais de quantités
  assert(demandes.every(d => [...new URLSearchParams(d).keys()].every(k => 'ospqi'.includes(k)))); dit(demandes.length + ' demandes au relais : codes, plages et recherches seulement');
  // coupure
  await grand; panne = true; await p.goto(URL_); await dort(2500); assert.match(await p.locator('body').textContent(), /€/); await vue(p, '8-hors-connexion'); dit('le site s’ouvre sans connexion, avec les derniers cours'); panne = false; await c.close();
  assert.deepEqual(erreurs, []); console.log('site : tout passe');
} catch (e) { console.error('ÉCHEC', e.message, erreurs); process.exitCode = 1; const p = nav.contexts()[0]?.pages()[0]; if (p && VUES) await p.screenshot({ path: path.join(VUES, 'echec.png') }).catch(() => {}); }
await nav.close(); serveur.close(); serveur.closeAllConnections();
