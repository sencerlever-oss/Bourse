// Aperçu de livraison : l'interface d'essai avec les vrais logos de essais/logos, plus les icônes.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), V = __dirname + '/vues', A = path.resolve(__dirname, '../app');
const L = Object.fromEntries(fs.readdirSync(__dirname + '/../essais/logos').map(f => [f.slice(0, -4), 'data:image/png;base64,' + fs.readFileSync(__dirname + '/../essais/logos/' + f, 'base64')]));
(async () => {
  const b = await chromium.launch(), err = [];
  const un = async f => { const p = await (await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', e => err.push(e)); p.setDefaultTimeout(6000);
    await p.addInitScript(L => { let n; Object.defineProperty(window, 'Natif', { get: () => n && { appel: (id, m, a) => m === 'logos' ? setTimeout(() => window.__rep(id, true, Object.fromEntries(JSON.parse(a)[0].filter(s => L[s]).map(s => [s, L[s]]))), 60) : n.appel(id, m, a) }, set: v => { n = v; } }); }, L);
    await p.goto('file://' + A + '/dev.html'); await p.waitForTimeout(2400); await f(p); };
  const vue = (p, n) => p.screenshot({ path: `${V}/ap-${n}.png` });
  const xml = f => { const s = fs.readFileSync(`${A}/res/drawable/${f}.xml`, 'utf8'); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${/viewportWidth="([\d.]+)/.exec(s)[1]} ${/viewportHeight="([\d.]+)/.exec(s)[1]}">${s.replace(/^[\s\S]*?<vector[^>]*>/, '').replace(/<\/vector>/, '').replace(/<group[^>]*translateX="([\d.]+)"[^>]*translateY="([\d.]+)"[^>]*>/g, '<g transform="translate($1 $2)">').replace(/<\/group>/g, '</g>').replace(/android:pathData/g, 'd').replace(/android:fillColor/g, 'fill').replace(/android:strokeColor/g, 'stroke').replace(/android:strokeWidth/g, 'stroke-width').replace(/android:strokeLineCap/g, 'stroke-linecap').replace(/android:strokeLineJoin/g, 'stroke-linejoin').replace(/#FF([0-9A-F]{6})/gi, '#$1').replace(/#00[0-9A-F]{6}/gi, 'none').replace(/<path(?![^>]*fill=)/g, '<path fill="none"')}</svg>`; };
  await Promise.all([
    un(async p => { await vue(p, 'pf'); await p.locator('#p-portefeuille [data-ouvre="AI.PA"]').first().click(); await p.waitForTimeout(1500); await vue(p, 'detail'); }),
    un(async p => { await p.click('[data-onglet=bilan]'); await p.waitForTimeout(1800); await p.locator('[data-mois]').first().click(); await p.waitForTimeout(1500); await vue(p, 'bilan'); await p.evaluate(() => { document.querySelector('.page.vue').scrollTop = 640; }); await p.waitForTimeout(900); await vue(p, 'bilan2'); }),
    ...['marches', 'favoris', 'alertes'].map(o => un(async p => { await p.click(`[data-onglet=${o}]`); await p.waitForTimeout(1500); await vue(p, o); })),
    un(async p => { await p.click('#b-reglages'); await p.waitForTimeout(900); await vue(p, 'reglages'); }),
    (async () => { const p = await b.newPage({ viewport: { width: 1200, height: 220 } }); await p.setContent(`<style>body{margin:20px;background:#889;display:flex;gap:30px}div{width:160px;height:160px;border-radius:50%;overflow:hidden}svg{width:240px;margin:-40px}.n svg{width:96px;margin:32px}</style><div style="background:#D3F3E4">${xml('ic_avant')}</div><div style="background:#ccd">${xml('ic_mono')}</div><div class=n style="background:#445">${xml('ic_notif')}</div>${['bilan', 'ajout', 'cherche'].map(r => `<div class=n style="background:#fff">${xml('r_' + r)}</div>`).join('')}`); await p.screenshot({ path: V + '/icones.png' }); })()]);
  await b.close(); console.log(err.join('\n') || 'aucune erreur');
})();
