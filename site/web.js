'use strict';
// Fait tourner l'interface de l'application dans un navigateur : même pont « Natif », réécrit pour le web.
(() => {
  const M = Moteur, D = document, W = window;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installe = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  let reg = null, invite = null;
  const pret = 'serviceWorker' in navigator ? navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(r => reg = r).catch(() => null) : Promise.resolve(null);
  const avecAvis = async f => { const r = reg || await Promise.race([pret, new Promise(ok => setTimeout(ok, 10000, null))]); return r && Avis.permis() ? f(r) : null; };
  const fond = async () => { try { const p = await navigator.permissions.query({ name: 'periodic-background-sync' }); if (p.state === 'granted') await (await pret).periodicSync.register('cours', { minInterval: 9e5 }); } catch { /* pas prévu par ce navigateur */ } };
  W.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; W.__reprise?.(); });
  W.addEventListener('appinstalled', () => { invite = null; fond(); W.__reprise?.(); });

  // ---- logos ----
  const INVERSE = ['OR.PA', 'WLN.PA', 'PUST.PA', 'EWLD.PA'];
  const surface = (l, h) => { const c = D.createElement('canvas'); c.width = l; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  const normalise = b => {
    const k = Math.min(1, 512 / Math.max(b.width, b.height)); let w = Math.round(b.width * k), h = Math.round(b.height * k); if (Math.min(b.width, b.height) < 16) return null;
    let [c, x] = surface(w, h); x.drawImage(b, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, P = (i, j) => { const o = (j * w + i) * 4; return [d[o], d[o + 1], d[o + 2], d[o + 3]]; };
    const coins = [P(0, 0), P(w - 1, 0), P(0, h - 1), P(w - 1, h - 1)], plein = coins.every(p => p[3] >= 250), ecart = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])), f = coins[0];
    if (plein && coins.some(p => ecart(p, f) > 14)) { const m = Math.min(w, h); return pose(c, (w - m) / 2, (h - m) / 2, m, m, '#fff', false); }
    let g = w, t = h, r = -1, bas = -1, lum = 0, poids = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const p = P(i, j); if (plein ? ecart(p, f) < 18 : p[3] < 24) continue; if (i < g) g = i; if (i > r) r = i; if (j < t) t = j; if (j > bas) bas = j; lum += (.299 * p[0] + .587 * p[1] + .114 * p[2]) / 255 * p[3]; poids += p[3]; }
    if (r < 0) return null; const lw = r - g + 1, lh = bas - t + 1;
    if (!plein) {
      let n = 0; for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, X = Math.round(g + lw / 2 + Math.cos(a) * lw * .47), Y = Math.round(t + lh / 2 + Math.sin(a) * lh * .47); if (X >= 0 && Y >= 0 && X < w && Y < h && P(X, Y)[3] > 200) n++; }
      if (n > 68 && Math.abs(lw - lh) < .08 * lw) return pose(c, g, t, lw, lh, '#fff', false); // déjà une pastille
    }
    return pose(c, g, t, lw, lh, plein ? `rgb(${f[0]},${f[1]},${f[2]})` : lum / poids > .85 ? '#14213D' : '#fff', true);
  };
  const pose = (c, g, t, w, h, fond, entier) => { const T = 144, [o, x] = surface(T, T), k = entier ? Math.min(T * .84 / Math.hypot(w, h), T * .66 / Math.max(h, w * .85)) : T / Math.max(w, h); x.fillStyle = fond; x.fillRect(0, 0, T, T); x.imageSmoothingQuality = 'high'; x.drawImage(c, g, t, w, h, (T - w * k) / 2, (T - h * k) / 2, w * k, h * k); return o.toDataURL('image/png'); };
  const prend = async (s, i) => { let b; try { b = await M.demande({ o: 'logo', s, i: INVERSE.includes(s) ? 1 - i : i }, true); } catch (e) { if (e instanceof M.Inconnu) return null; throw e; } try { return normalise(await createImageBitmap(b)); } catch { return null; } };
  const garde = (s, v) => M.modifie(['logos'], o => { o.logos = { ...o.logos, [s]: { ...v, t: M.maintenant() } }; });
  const logos = async S => {
    const g = await M.lis('logos') || {}, r = {}; let err = null, bon = 0;
    await M.parCinq(S.filter(s => !Logos.livre(s)), async s => {
      const v = g[s]; if (v?.u) { r[s] = v.u; bon++; return; } if (v && (v.i === 2 || M.maintenant() - v.t < 1209600)) { bon++; return; }
      try { for (const i of [0, 1]) { const u = await prend(s, i); if (u) { r[s] = u; bon++; await garde(s, { i, u }); return; } } await garde(s, { i: -1 }); bon++; } catch (e) { err = e; }
    }, 4);
    if (!bon && err) throw err; return r;
  };
  // source suivante, puis initiales, puis retour au début
  const autreLogo = async s => {
    if (Logos.livre(s)) return ''; const v = (await M.lis('logos') || {})[s]; let err = null;
    for (let i = v && (v.i === 0 || v.i === 1) ? v.i + 1 : 0; i < 2; i++) try { const u = await prend(s, i); if (u) { await garde(s, { i, u }); return u; } } catch (e) { err = e; }
    if (err) throw err; await garde(s, { i: 2 }); return ''; // sans réseau, le logo actuel reste
  };

  // ---- touche et geste de retour ----
  let veutRetour = false, arme = !!history.state?.embellie, attend = false;
  const accorde = () => { if (attend || veutRetour === arme) return; if (veutRetour) { history.pushState({ embellie: 1 }, ''); arme = true; } else { attend = true; history.back(); } };
  W.addEventListener('popstate', () => { arme = !!history.state?.embellie; if (attend) { attend = false; return accorde(); } if (veutRetour && !arme) { veutRetour = false; W.__retour?.(); } });

  const ADRESSE = /^(pf|ajout|cherche|onglet:[a-z]+|[A-Z0-9^][A-Z0-9.^=&-]{0,19})$/;
  let depart = new URLSearchParams(location.search).get('ouvre') || ''; if (location.search) history.replaceState(history.state, '', location.pathname);
  navigator.serviceWorker?.addEventListener('message', e => { const s = e.data?.ouvre; if (ADRESSE.test(s)) W.__ouvre?.(s); });

  const demandeNotif = async () => { if (typeof Notification === 'undefined') return false; const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission; if (p === 'granted') fond(); return p === 'granted'; };
  const A = {
    etat: async () => ({ etat: await M.pourEcran(), cours: await M.lis('cours') || {} }),
    sauver: async t => { await M.sauver(t); if (!protege) { protege = true; navigator.storage?.persist?.().catch(() => {}); } },
    cours: async S => { const r = await M.actualise(S); avecAvis(async x => { await Avis.alertes(x); await Avis.direct(x); }).then(n => n === null && M.alertes(false)).catch(() => {}); return r; },
    logos, autreLogo,
    exporter: async () => { const t = JSON.stringify(JSON.parse(await M.pourEcran() || '{}'), null, 1), u = URL.createObjectURL(new Blob([t], { type: 'application/json' })), a = Object.assign(D.createElement('a'), { href: u, download: `embellie-${new Date().toLocaleDateString('sv-SE')}.json` }); D.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return true; },
    importer: () => new Promise((ok, ko) => { const i = Object.assign(D.createElement('input'), { type: 'file', accept: '.json,application/json,text/plain' }); i.oncancel = () => ok(null); i.onchange = () => { const f = i.files[0]; if (!f) return ok(null); if (f.size > 1 << 20) return ko(new Error('fichier trop gros')); f.text().then(ok, ko); }; i.click(); }),
    fiche: async s => M.ficheDe(await M.demande({ o: 'fiche', s })), graphe: async (s, p) => M.grapheDe(await M.demande({ o: 'graphe', s, p })), cherche: async q => q.trim() ? M.chercheDe(await M.demande({ o: 'cherche', q: q.trim().slice(0, 60) })) : [],
    infos: async () => ({ notif: Avis.permis(), promo: true, widget: false, installe: installe(), invite: !!invite, ios }),
    demandeNotif,
    direct: async () => {
      await M.modifie(['pause', 'affiche'], v => { v.pause = v.affiche = undefined; });
      const n = await avecAvis(r => Avis.direct(r)); if (n == null || n < 0) return ''; if (!n) return 'Notification en direct affichée';
      return n === Infinity ? '' : `C'est noté : elle s'affichera ${M.T.jour(n)} à ${M.T.heure(n)} si Embellie est ouvert`;
    },
    apercu: async () => { const t = await avecAvis(r => Avis.apercu(r)); if (t === null) return 'Ce navigateur ne sait pas afficher la notification'; if (!t) setTimeout(() => reg && Avis.ferme(reg, 'apercu'), 60000); return t; },
    reglagesNotif: () => {}, reglagesPromo: () => {},
    epingle: async () => { if (!invite) return false; const i = invite; invite = null; i.prompt(); await i.userChoice.catch(() => {}); return true; },
    retour: v => { veutRetour = v; accorde(); }, vibre: () => { try { navigator.vibrate?.(12); } catch { /* sans vibreur */ } },
    ouvrirSur: () => { const s = depart; depart = ''; return ADRESSE.test(s) ? s : ''; },
  };
  let protege = false;
  // appelé tout de suite, sans délai : le navigateur n'ouvre une demande que pendant l'appui
  W.Natif = { appel: (id, m, a) => { let p; try { p = Promise.resolve(A[m](...JSON.parse(a))); } catch (e) { p = Promise.reject(e); } p.then(v => W.__rep(id, true, v), e => W.__rep(id, false, String(e?.message || e))); } };
  W.__web = {
    refus: () => typeof Notification === 'undefined' ? (ios && !installe() ? 'Sur iPhone, ajoute d’abord Embellie à l’écran d’accueil' : 'Ce navigateur ne gère pas les notifications') : 'Autorise les notifications de ce site dans les réglages du navigateur',
    installer: i => i.installe ? '' : `<div class="bloc"><h2>Sur l’écran d’accueil</h2><p>${i.ios ? 'Dans Safari, touche Partager puis « Sur l’écran d’accueil ». Embellie s’ouvre alors en plein écran et peut t’envoyer des notifications.' : i.invite ? 'Embellie s’ouvre en plein écran, avec son icône, même sans connexion.' : 'Dans le menu du navigateur, choisis « Ajouter à l’écran d’accueil » ou « Installer ».'}</p>${i.invite ? '<div class="actions"><button class="bouton clair" data-act="widget">Installer Embellie</button></div>' : ''}</div>`,
  };

  // ---- écran ----
  const sonde = D.createElement('div'); sonde.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)'; D.body.append(sonde);
  let marges = ''; const mesure = () => { const s = getComputedStyle(sonde), v = W.visualViewport, k = v && v.scale < 1.05 ? Math.max(0, Math.round(innerHeight - v.height - v.offsetTop)) : 0, m = [parseFloat(s.paddingTop) || 0, parseFloat(s.paddingBottom) || 0, k > 80 ? k : 0]; if (marges !== m + '') { marges = m + ''; W.__marges(...m); } };
  W.addEventListener('DOMContentLoaded', mesure); W.addEventListener('resize', mesure); W.visualViewport?.addEventListener('resize', mesure);
  let cache = 0;
  D.addEventListener('visibilitychange', () => { if (D.hidden) cache = Date.now(); else W.__reprise?.(); });
  // Page ouverte mais derrière : les alertes et la notification continuent tant que le navigateur ne l'endort pas.
  setInterval(() => { if (D.hidden && Date.now() - cache > 25000) { cache = Date.now(); avecAvis(r => Avis.releve(r)).catch(() => {}); } }, 30000);
  pret.then(r => { if (r && Avis.permis()) { fond(); Avis.direct(r).catch(() => {}); } });
})();
