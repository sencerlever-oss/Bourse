// Dessine les icônes du site à partir de celles d'Android. À relancer seulement si elles changent : node site/icones.js
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), R = path.join(__dirname, '..'), res = n => fs.readFileSync(path.join(R, 'app/res/drawable', n), 'utf8');
const svg = (n, cadre, fond, arrondi) => { const p = [...res(n).matchAll(/<path ([^>]*)\/>/g)].map(m => { const a = k => (m[1].match(new RegExp(`android:${k}="([^"]*)"`)) || [])[1]; return `<path d="${a('pathData')}" fill="${a('fillColor') || 'none'}" fill-rule="${a('fillType') === 'evenOdd' ? 'evenodd' : 'nonzero'}" stroke="${a('strokeColor') || 'none'}" stroke-width="${a('strokeWidth') || 0}" stroke-linecap="round" stroke-linejoin="round"/>`; }).join(''); const o = 54 - cadre / 2; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${o} ${o} ${cadre} ${cadre}">${fond ? `<rect x="${o}" y="${o}" width="${cadre}" height="${cadre}" rx="${arrondi * cadre}" fill="${fond}"/>` : ''}${p}</svg>`; };
(async () => {
  const nav = await chromium.launch(), page = await nav.newPage(), d = path.join(__dirname, 'icones'); fs.mkdirSync(d, { recursive: true });
  for (const [nom, t, s] of [['192', 192, svg('ic_avant.xml', 74, '#D3F3E4', .24)], ['512', 512, svg('ic_avant.xml', 74, '#D3F3E4', .24)], ['pleine', 512, svg('ic_avant.xml', 92, '#D3F3E4', 0)], ['180', 180, svg('ic_avant.xml', 78, '#D3F3E4', 0)], ['mono', 512, svg('ic_mono.xml', 92)], ['badge', 96, svg('ic_mono.xml', 60)]]) {
    await page.setViewportSize({ width: t, height: t }); await page.setContent(`<style>body{margin:0}svg{display:block;width:${t}px;height:${t}px}</style>${s}`); await page.screenshot({ path: path.join(d, nom + '.png'), omitBackground: true });
  }
  await nav.close();
})();
