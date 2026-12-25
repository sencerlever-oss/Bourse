// parcours complet sur les nouveautés : vente, annulation, raccourcis, actualisation, sauvegarde
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, 'capture.js'), 'utf8'), url = 'file://' + path.join(__dirname, '../app/', (src.match(/dev[\w-]*\.html/) || ['dev.html'])[0]);
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, locale: 'fr-FR' }), p = await c.newPage(), err = [];
  p.on('pageerror', e => err.push(e.message)); await p.goto(url); await p.waitForTimeout(1500);
  const dit = (n, v) => console.log(v ? 'ok ' : 'KO ', n), txt = s => p.textContent(s), page = () => p.evaluate(() => document.querySelector('.page.vue').id);
  const ouvre = async s => { await p.locator(`#p-portefeuille [data-ouvre="${s}"]`).first().click(); await p.waitForTimeout(900); };
  await ouvre('AI.PA'); await p.screenshot({ path: path.join(__dirname, 'vues/45-actions.png') }); await p.click('[data-act=vendre]'); await p.click('#o-t'); await p.click('#feuille form .bouton'); await p.waitForTimeout(900);
  await p.evaluate(() => __retour()); await p.waitForTimeout(900); dit('ligne retirée après vente totale', !/Air Liquide/.test(await txt('#p-portefeuille')));
  await p.evaluate(() => __ouvre('onglet:bilan')); await p.waitForTimeout(1300); dit('raccourci Bilan', await page() === 'p-bilan');
  await p.locator('[data-ope]').first().click(); await p.waitForTimeout(500); dit('annulation proposée', /Annuler/.test(await txt('#x-oui'))); await p.click('#x-oui'); await p.waitForTimeout(900);
  await p.click('[data-onglet=portefeuille]'); await p.waitForTimeout(1200); dit('ligne revenue', /24 × /.test(await txt('#p-portefeuille')));
  await ouvre('AI.PA'); await p.click('[data-act=acheter]'); await p.fill('#o-q', '6'); await p.fill('#o-p', '180'); await p.click('#feuille form .bouton'); await p.waitForTimeout(900); await p.evaluate(() => __retour()); await p.waitForTimeout(900);
  dit('achat ajouté à la ligne', /30 × /.test(await txt('#p-portefeuille')));
  await p.click('[data-onglet=bilan]'); await p.waitForTimeout(1000); await p.locator('[data-ope]').last().click(); await p.waitForTimeout(400); dit('ancienne opération : historique seul', /Retirer/.test(await txt('#x-oui'))); await p.click('#x-non'); await p.waitForTimeout(500);
  const h0 = await txt('.cal'); await p.locator('[data-mois]').first().click(); await p.waitForTimeout(700); dit('mois précédent', await txt('.cal') !== h0);
  await p.click('[data-onglet=portefeuille]'); await p.waitForTimeout(900);
  const n = () => p.evaluate(() => (window.__journal || []).length), cdp = await c.newCDPSession(p), e = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 200, y }] });
  await e('touchStart', 520); for (let i = 1; i <= 12; i++) { await e('touchMove', 520 + i * 18); await p.waitForTimeout(16); } dit('prêt à actualiser', await p.evaluate(() => document.querySelector('#tire').classList.contains('pret'))); await p.screenshot({ path: path.join(__dirname, 'vues/46-tire.png') });
  await e('touchEnd'); await p.waitForTimeout(200); dit('actualisation en cours', await p.evaluate(() => document.querySelector('#tire').classList.contains('la'))); await p.waitForTimeout(2500); dit('indicateur parti', await p.evaluate(() => { const t = document.querySelector('#tire'); return !t.classList.contains('la') && +t.style.opacity === 0; }));
  await p.evaluate(() => __ouvre('ajout')); await p.waitForTimeout(700); dit('raccourci Ajouter', await p.isVisible('#feuille input')); await p.evaluate(() => __retour()); await p.waitForTimeout(600);
  await p.evaluate(() => __ouvre('cherche')); await p.waitForTimeout(700); dit('raccourci Chercher', await p.isVisible('#feuille input'));
  console.log(err.length ? err.join('\n') : 'aucune erreur'); await b.close();
})().catch(e => { console.log('ARRÊT', e.message.slice(0, 500)); process.exit(1); });
