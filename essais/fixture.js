// Exporte les données fictives du simulateur web pour les essais Android.
const fs=require('fs'),vm=require('vm'),src=fs.readFileSync(__dirname+'/../dev/dev-mock.js','utf8');
const fais=q=>new Promise(r=>{const g={location:{search:q},URLSearchParams,performance:{now:()=>0},setTimeout,Date,Math,JSON,Object};g.window=g;g.__rep=(i,ok,d)=>r(d);vm.createContext(g);vm.runInContext(src,g);g.Natif.appel('1','etat','[]');});
(async()=>{for(const [n,q] of [['hausse',''],['baisse','?baisse=1'],['ferme','?ouvert=0'],['vide','?vide=1']]){const d=await fais(q);fs.writeFileSync(`${__dirname}/${n}.json`,JSON.stringify(d));console.log(n,Object.keys(d.cours).length)}})();
