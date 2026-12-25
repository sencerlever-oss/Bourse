'use strict';
// Garde le site pour l'ouvrir sans connexion, répond aux boutons des notifications et relève les cours quand le navigateur le permet.
const VERSION = '__VERSION__', FICHIERS = ['__FICHIERS__'];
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
