// Fabrique docs/, le dossier que GitHub Pages publie : l'interface de l'application et ce que le site y ajoute. node site/construit.js
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), A = path.join(R, 'app/assets'), D = path.join(R, 'docs');
const SERVEUR = 'https://wvitibyzpzxignwiqfmr.supabase.co';
fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D);
const copie = (de, noms) => { for (const n of noms) { fs.mkdirSync(path.dirname(path.join(D, n)), { recursive: true }); fs.copyFileSync(path.join(de, n), path.join(D, n)); } };
const png = (d, s) => fs.readdirSync(path.join(d, s)).filter(f => f.endsWith('.png')).sort().map(f => `${s}/${f}`);
copie(A, ['app.js', 'calcul.js', 'formes.js', 'logos.js', 'scene.js', 'style.css', 'texte.woff2', 'titre.woff2', ...png(A, 'logos')]);
copie(__dirname, ['moteur.js', 'avis.js', 'web.js', 'web.css', 'manifest.webmanifest', ...png(__dirname, 'icones')]);
let h = fs.readFileSync(path.join(A, 'index.html'), 'utf8');
const change = (a, b) => { if (h.split(a).length !== 2) throw new Error('index.html a changé : ' + a); h = h.replace(a, () => b); };
change(h.match(/<meta http-equiv="Content-Security-Policy"[^>]*>/)[0], `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' ${SERVEUR}; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'">
<meta name="description" content="Suis ton portefeuille de Bourse et tes valeurs. Tes lignes restent dans ton navigateur.">
<meta name="theme-color" content="#EAF0FA">
<meta name="referrer" content="strict-origin">
<meta name="apple-mobile-web-app-title" content="Embellie">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icones/192.png">
<link rel="apple-touch-icon" href="icones/180.png">`);
change('<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="web.css">');
change('<script src="logos.js"></script>', '<script src="moteur.js"></script>\n<script src="logos.js"></script>\n<script src="avis.js"></script>\n<script src="web.js"></script>');
fs.writeFileSync(path.join(D, 'index.html'), h); fs.writeFileSync(path.join(D, '.nojekyll'), '');
// la version est l'empreinte du contenu : tout changement remplace le cache des visiteurs
const tous = []; (function lit(d) { for (const f of fs.readdirSync(path.join(D, d)).sort()) { const p = d ? `${d}/${f}` : f; if (fs.statSync(path.join(D, p)).isDirectory()) lit(p); else if (f !== '.nojekyll') tous.push(p); } })('');
const e = require('crypto').createHash('sha256'), sw = fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8'); e.update(sw); for (const f of tous) e.update(f).update(fs.readFileSync(path.join(D, f)));
const v = e.digest('hex').slice(0, 10), garde = ['./', ...tous.filter(f => f !== 'index.html')];
fs.writeFileSync(path.join(D, 'sw.js'), sw.replace('__VERSION__', () => v).replace("['__FICHIERS__']", () => JSON.stringify(garde)));
console.log(`docs/ : ${tous.length + 1} fichiers, version ${v}`);
