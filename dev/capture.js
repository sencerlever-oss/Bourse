const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const A = path.resolve(__dirname, '../app/assets'), S = path.resolve(__dirname, 'vues'); fs.mkdirSync(S, { recursive: true });
fs.writeFileSync(A + '/../dev.html', fs.readFileSync(A + '/index.html', 'utf8').replace(/<meta[^>]*Content-Security[^>]*>/, '').replace(/(src|href)="(?=[a-z]+\.(js|css))/g, '$1="assets/').replace('<script src="assets/formes.js"', '<script src="../dev/dev-mock.js"></script><script src="assets/formes.js"'));
const url = q => 'file://' + path.resolve(A, '../dev.html') + (q ? '?' + q : '');
(async () => {
  const b = await chromium.launch(), err = [];
  const neuf = async (q, o = {}) => { const c = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, ...o }); const p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => err.push(q + ' : ' + e.stack)); p.on('console', m => m.type() === 'error' && err.push(q + ' c: ' + m.text())); await p.goto(url(q)); await p.waitForTimeout(100); await p.evaluate(() => window.__marges(36, 20, 0)); return p; };
  const vue = (p, n) => p.screenshot({ path: `${S}/${n}.png` });
  const main = async () => {
    const p = await neuf(''); await p.waitForTimeout(2300); await vue(p, '01-pf');
    await p.locator('#p-portefeuille').evaluate(e => e.scrollTo(0, 420)); await p.waitForTimeout(150); await vue(p, '02-pf-defile');
    for (const [i, o] of [['03', 'marches'], ['04', 'favoris'], ['05', 'alertes']]) { await p.click(`[data-onglet=${o}]`); if (o === 'marches') { await p.waitForTimeout(170); await vue(p, '03-transition'); } await p.waitForTimeout(1500); await vue(p, `${i}-${o}`); }
    await p.locator('#p-alertes').evaluate(e => e.scrollTo(0, 900)); await p.waitForTimeout(150); await vue(p, '05-alertes-bas');
    await p.click('[data-onglet=portefeuille]'); await p.waitForTimeout(900); await p.locator('#p-portefeuille').evaluate(e => e.scrollTo(0, 0));
    await p.locator('#p-portefeuille [data-ouvre="AI.PA"]').first().click(); await p.waitForTimeout(220); await vue(p, '06-vol'); await p.waitForTimeout(1300); await vue(p, '07-detail');
    await p.locator('[data-act=logo]').scrollIntoViewIfNeeded(); await p.click('[data-act=logo]'); await p.waitForTimeout(700); await vue(p, '07-logo-initiales'); await p.locator('#p-detail').evaluate(e => e.scrollTo(0, 0));
    await p.click('.page.vue [data-plage="1y"]'); await p.waitForTimeout(1200); await vue(p, '08-detail-1an');
    await p.mouse.move(90, 300); await p.mouse.down(); await p.waitForTimeout(400); await vue(p, '09-doigt'); await p.mouse.up();
    await p.click('[data-act=ligne]'); await p.waitForTimeout(500); await vue(p, '10-form'); await p.evaluate(() => __retour()); await p.waitForTimeout(400);
    await p.evaluate(() => __retour()); await p.waitForTimeout(900); await vue(p, '11-retour');
    await p.click('#b-plus'); await p.waitForTimeout(600); await p.fill('#q', 'air'); await p.waitForTimeout(600); await vue(p, '12-recherche');
    await p.evaluate(() => __retour()); await p.waitForTimeout(400); await p.click('#b-reglages'); await p.waitForTimeout(700); await vue(p, '13-reglages');
    await p.click('[data-v=framboise]'); await p.click('[data-opt=variation][data-v=achat]'); await p.click('[data-act=masque]'); await p.waitForTimeout(400); await vue(p, '14-reglages-change');
    await p.evaluate(() => __retour()); await p.waitForTimeout(500); await p.click('#p-portefeuille [data-act=compare]'); await p.waitForTimeout(900); await vue(p, '15-masque-cac');
    await p.click('#p-portefeuille [data-plage="6mo"]'); await p.waitForTimeout(1200); await vue(p, '16-pf-6mois');
    await p.click('#b-reglages'); await p.waitForTimeout(500); await p.click('[data-fait=importe]'); await p.waitForTimeout(700); await vue(p, '17-restaurer'); await p.click('#r-oui'); await p.waitForTimeout(1500); await vue(p, '18-restaure');
    await p.click('[data-onglet=marches]'); await p.waitForTimeout(800); await p.click('[data-marches=classement]'); await p.waitForTimeout(700); await p.locator('#p-marches').evaluate(e => e.scrollTo(0, 700)); await p.waitForTimeout(200); await vue(p, '19-classement');
    console.log('débordement', await p.evaluate(() => document.documentElement.scrollWidth), [...new Set(await p.evaluate(() => __journal))].join());
  };
  const un = async (q, n, f, o) => { const p = await neuf(q, o); if (f) await f(p); await p.waitForTimeout(2200); await vue(p, n); };
  const va = async (p, o) => { await p.click(`[data-onglet=${o}]`); await p.waitForTimeout(1300); };
  const bas = (p, y) => p.evaluate(y => { document.querySelector('.page.vue').scrollTop = y; }, y);
  const doigts = async (p, x0, y0, x1, y1, lache) => { const c = await p.context().newCDPSession(p), e = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await e('touchStart', x0, y0); for (let i = 1; i <= 10; i++) { await e('touchMove', x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await p.waitForTimeout(16); } if (lache) await e('touchEnd'); };
  const actif = p => p.evaluate(() => document.querySelector('.page.vue').id);
  await Promise.all([main(), un('promo=0', '26-promo', p => p.click('[data-onglet=alertes]')), un('', '27-form-alerte', async p => { await p.click('[data-onglet=alertes]'); await p.waitForTimeout(900); const b = p.locator('#p-alertes [data-act*=alerte]').first(); if (await b.count()) await b.click(); }), un('vide=1', '20-vide'), un('baisse=1', '21-baisse'), un('err=1', '22-erreur'), un('vide=1', '23-favoris-vide', p => p.click('[data-onglet=favoris]')), un('', '30-bilan', p => va(p, 'bilan')),
    un('', '31-bilan-jour', async p => { await va(p, 'bilan'); await p.locator('[data-jour]').nth(9).click(); await bas(p, 260); }),
    un('', '32-bilan-milieu', async p => { await va(p, 'bilan'); await bas(p, 760); }),
    un('', '33-bilan-bas', async p => { await va(p, 'bilan'); await p.click('[data-repart=types]'); await bas(p, 9999); }),
    un('', '34-mois', async p => { await va(p, 'bilan'); await p.locator('[data-mois]').first().click(); }),
    un('', '35-achat', async p => { await p.locator('[data-ouvre="AI.PA"]').first().click(); await p.waitForTimeout(900); await p.click('[data-act=acheter]'); await p.fill('#o-q', '6'); await p.fill('#o-p', '180'); }),
    un('', '36-vente', async p => { await p.locator('[data-ouvre="AI.PA"]').first().click(); await p.waitForTimeout(900); await p.click('[data-act=vendre]'); await p.click('#o-t'); await p.fill('#o-f', '1,5'); }),
    un('', '37-detail-bas', async p => { await p.locator('[data-ouvre="TTE.PA"]').first().click(); await p.waitForTimeout(900); await bas(p, 9999); }),
    un('', '38-balaye', async p => { await doigts(p, 340, 640, 190, 645, false); }),
    un('', '39-tire', async p => { await doigts(p, 200, 330, 203, 560, false); }),
    un('', '40-lache', async p => { await doigts(p, 340, 640, 150, 645, true); await p.waitForTimeout(900); console.log('balayage 1 =>', await actif(p)); await doigts(p, 340, 640, 150, 645, true); await p.waitForTimeout(900); console.log('balayage 2 =>', await actif(p)); await doigts(p, 60, 640, 260, 645, true); await p.waitForTimeout(900); console.log('retour =>', await actif(p)); await doigts(p, 200, 640, 180, 640, true); await p.waitForTimeout(600); console.log('trop court =>', await actif(p)); }),
    un('vide=1', '41-bilan-vide', p => va(p, 'bilan')),
    un('', '42-bilan-petit', async p => { await va(p, 'bilan'); await bas(p, 200); }, { viewport: { width: 320, height: 640 } }),
    un('', '43-objectif', async p => { await va(p, 'bilan'); await p.click('[data-act=objectif]'); }),
    un('', '44-vendu', async p => { await p.locator('[data-ouvre="AI.PA"]').first().click(); await p.waitForTimeout(900); await p.click('[data-act=vendre]'); await p.fill('#o-q', '99'); await p.click('#feuille form .bouton'); console.log('trop =>', await p.textContent('#feuille .erreur')); await p.click('#o-t'); await p.click('#feuille form .bouton'); await p.waitForTimeout(900); await p.goBack().catch(() => {}); }),
    un('ouvert=0', '24-ferme-calme', null, { reducedMotion: 'reduce' }), un('', '25-petit', null, { viewport: { width: 320, height: 640 } })]);
  await b.close(); console.log(err.length ? err.join('\n') : 'aucune erreur');
})();
