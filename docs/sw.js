'use strict';
// Garde le site pour l'ouvrir sans connexion, répond aux boutons des notifications et relève les cours quand le navigateur le permet.
const VERSION = 'd11928a3b2', FICHIERS = ["./","app.js","avis.js","calcul.js","formes.js","icones/180.png","icones/192.png","icones/512.png","icones/badge.png","icones/mono.png","icones/pleine.png","logos/argent.png","logos/crypto-ada.png","logos/crypto-avax.png","logos/crypto-bnb.png","logos/crypto-btc.png","logos/crypto-doge.png","logos/crypto-dot.png","logos/crypto-eth.png","logos/crypto-link.png","logos/crypto-ltc.png","logos/crypto-matic.png","logos/crypto-sol.png","logos/crypto-trx.png","logos/crypto-usdc.png","logos/crypto-usdt.png","logos/crypto-xlm.png","logos/crypto-xrp.png","logos/cuivre.png","logos/gaz.png","logos/or.png","logos/pays-au.png","logos/pays-be.png","logos/pays-br.png","logos/pays-ca.png","logos/pays-ch.png","logos/pays-cn.png","logos/pays-de.png","logos/pays-dk.png","logos/pays-es.png","logos/pays-eu.png","logos/pays-fr.png","logos/pays-gb.png","logos/pays-hk.png","logos/pays-in.png","logos/pays-it.png","logos/pays-jp.png","logos/pays-kr.png","logos/pays-nl.png","logos/pays-no.png","logos/pays-pl.png","logos/pays-se.png","logos/pays-tr.png","logos/pays-us.png","logos/petrole.png","logos.js","manifest.webmanifest","moteur.js","scene.js","style.css","texte.woff2","titre.woff2","web.css","web.js"];
self.window = self; // logos.js lit window.__base
importScripts('formes.js', 'calcul.js', 'moteur.js', 'logos.js', 'avis.js');
const CACHE = 'embellie-' + VERSION;
self.addEventListener('install', e => e.waitUntil((async () => { const c = await caches.open(CACHE); await c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' }))); await self.skipWaiting(); })()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('embellie-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  e.respondWith((async () => { const c = await caches.open(CACHE), g = await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }); return g || fetch(r); })());
});
const va = async s => {
  const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }), c = L.find(x => x.visibilityState === 'visible') || L[0];
  if (c) { try { await c.focus(); c.postMessage({ ouvre: s }); return; } catch { /* fenêtre fermée entre-temps */ } }
  await self.clients.openWindow('./?ouvre=' + encodeURIComponent(s));
};
self.addEventListener('notificationclick', e => {
  const n = e.notification, r = self.registration;
  if (e.action === 'suivante') return e.waitUntil(Avis.suivante(r));
  if (e.action === 'arreter') { n.close(); return e.waitUntil(Avis.arrete(r)); }
  if (n.tag !== 'direct') n.close();
  e.waitUntil(va(n.data?.ouvre || 'pf'));
});
// Balayée par la personne : on ne la remet pas avant la prochaine séance.
self.addEventListener('notificationclose', e => { if (e.notification.tag === 'direct') e.waitUntil(Avis.arrete(self.registration)); });
self.addEventListener('periodicsync', e => { if (e.tag === 'cours') e.waitUntil(Avis.releve(self.registration)); });
