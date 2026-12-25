const C=require('../app/assets/calcul.js'),J=require('./java.json'),assert=require('assert');
const ok=(n,etat,cours)=>{const pf=C.portefeuille(etat,cours),k=C.courbe(pf),j=J[n],pr=(a,b,q)=>assert(Math.abs(a-b)<1e-6*Math.max(1,Math.abs(a)),`${n} ${q}: ${a} / ${b}`);
 for(const q of ['v','av','cout','pct'])pr(pf[q],j[q],q);assert.deepEqual(pf.manque,j.manque);pr(k.de,j.de,'de');pr(k.a,j.a,'a');assert.equal(k.pts.length,j.pts.length);k.pts.forEach((p,i)=>{pr(p[0],j.pts[i][0],'t');pr(p[1],j.pts[i][1],'pt'+i)});console.log(n,'identique',pf.v.toFixed(2),pf.pct.toFixed(3),k.pts.length,'points')};
for(const n of ['hausse','baisse','ferme']){const d=require(`./${n}.json`);ok(n,JSON.parse(d.etat),d.cours)}
const m=JSON.parse(JSON.stringify(require('./hausse.json').cours));m['BNP.PA'].c='USD';m['USDEUR=X']={...m['EURUSD=X'],p:.853,pc:.851};m['OR.PA'].t-=86400;
ok('mixte',{lignes:[['BNP.PA',3,50],['OR.PA',2,100],['AI.PA',1,9],['BTC-EUR',.1,5],['ZZZ',1,1]].map(([s,q,pru])=>({s,q,pru}))},m);
// logos et formes : mêmes correspondances, mêmes initiales, mêmes contours des deux côtés
if(require('fs').existsSync(__dirname+'/java-logos.json')){const fs=require('fs'),vm=require('vm'),K=require('./java-logos.json');globalThis.window=globalThis;
 vm.runInThisContext(['formes','logos'].map(f=>fs.readFileSync(`${__dirname}/../app/assets/${f}.js`,'utf8')).join('\n')+';globalThis.LL=Logos;globalThis.FF=Formes');
 for(const[s,v]of Object.entries(K.livre))assert.equal(LL.livre(s),v,s);for(const[k,v]of Object.entries(K.initiales)){const[s,n]=k.split('|');assert.equal(LL.initiales(s,n),v.split(' ')[0],k)}
 for(const[p,r]of Object.entries(K.formes))FF.pour(+p).forEach((v,i)=>assert(Math.abs(v-r[i])<.01,`forme ${p} ${i} ${v} ${r[i]}`));console.log('logos et formes identiques',Object.keys(K.livre).length,Object.keys(K.initiales).length,Object.keys(K.formes).length)}
