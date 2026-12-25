'use strict';
// Les notifications du site. Partagé par la page et par le service worker.
const Avis = (() => {
  const M = Moteur, F = Formes, C = Calcul, permis = () => typeof Notification !== 'undefined' && Notification.permission === 'granted';
  const toile = (l, h) => typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(l, h) : Object.assign(document.createElement('canvas'), { width: l, height: h });
  const enBlob = c => c.convertToBlob ? c.convertToBlob({ type: 'image/png' }) : new Promise(ok => c.toBlob(ok, 'image/png'));
  const enTexte = b => new Promise((ok, ko) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = () => ko(l.error); l.readAsDataURL(b); });
  const url = async c => enTexte(await enBlob(c));
  const octets = u => { const b = atob(u.slice(u.indexOf(',') + 1)), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return new Blob([o], { type: 'image/png' }); };
  const image = async s => {
    try { const l = Logos.livre(s); if (l) return await createImageBitmap(await (await fetch(`logos/${l}.png`)).blob()); const u = (await M.lis('logos'))?.[s]?.u; return u ? await createImageBitmap(octets(u)) : null; } catch { return null; }
  };
  // jeton : la forme dit la variation, le logo dit la valeur. Repère -60..60.
  const jeton = (x, p, img, s, nom, bord) => {
    const f = new Path2D(F.chemin(F.pour(p))); x.fillStyle = F.css(F.teinte(p)); x.fill(f); if (bord) { x.lineWidth = bord; x.strokeStyle = '#fff'; x.stroke(f); }
    x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 28, 0, 7); x.fill(); x.save(); x.beginPath(); x.arc(0, 0, 26, 0, 7); x.clip();
    if (img) x.drawImage(img, -26, -26, 52, 52);
    else { let t = 0; for (const c of s) t = (t * 31 + c.charCodeAt(0)) % 360; x.fillStyle = `hsl(${t} 42% 34%)`; x.fillRect(-26, -26, 52, 52); x.fillStyle = '#fff'; x.font = '700 24px Titre, sans-serif'; x.textAlign = 'center'; x.fillText(Logos.initiales(s, nom), 0, 8.5); }
    x.restore();
  };
  const icone = async v => { try { const c = toile(192, 192), x = c.getContext('2d'); x.translate(96, 96); x.scale(1.55, 1.55); jeton(x, v.pct, await image(v.sym), v.sym, v.nom); return await url(c); } catch { return 'icones/192.png'; } };
  // grande image de la notification dépliée : la courbe du jour et ses heures
  const dessin = async v => {
    try {
      const L = 1024, H = 400, c = toile(L, H), x = c.getContext('2d'), { pts, base, de, a } = v.c, X = t => 40 + F.lim((t - de) / (a - de), 0, 1) * (L - 80);
      const vs = [base, ...pts.map(p => p[1])], lo = Math.min(...vs), hi = Math.max(...vs), Y = y => 70 + (1 - (y - lo) / (hi - lo || 1)) * 190;
      const p = v.pct ?? 0; x.fillStyle = Math.abs(p) < .005 ? '#EAF0FA' : p > 0 ? '#D3F3E4' : '#FFDDE0'; x.fillRect(0, 0, L, H);
      x.strokeStyle = '#14213D55'; x.lineWidth = 3; x.setLineDash([3, 11]); x.lineCap = 'round'; x.beginPath(); x.moveTo(40, Y(base)); x.lineTo(L - 40, Y(base)); x.stroke(); x.setLineDash([]);
      x.strokeStyle = '#14213D'; x.lineWidth = 7; x.lineJoin = 'round'; x.beginPath(); pts.forEach(([t, y], i) => i ? x.lineTo(X(t), Y(y)) : x.moveTo(X(t), Y(y))); x.stroke();
      const h0 = de, pas = (a - de) > 50400 ? 7200 : 3600; let avant = base;
      for (let t = h0; t < a; t += pas) {
        const b = Math.min(a, t + pas), d = pts.filter(q => q[0] >= t && q[0] < b + 1), fin = d.length ? d[d.length - 1][1] : null;
        x.fillStyle = fin == null ? '#14213D22' : Math.abs(fin - avant) < 1e-9 ? '#8FA0BC' : fin > avant ? '#0A7A51' : '#C22C4B'; if (fin != null) avant = fin;
        x.beginPath(); const g = X(t) + 4, w = Math.max(6, X(b) - X(t) - 8); x.roundRect ? x.roundRect(g, 330, w, 16, 8) : x.rect(g, 330, w, 16); x.fill();
      }
      const d = pts[pts.length - 1]; if (d) { x.translate(F.lim(X(d[0]), 70, L - 70), F.lim(Y(d[1]), 66, 270)); jeton(x, v.pct, await image(v.sym), v.sym, v.nom, 6); }
      return await url(c);
    } catch { return undefined; }
  };
  const montre = async (reg, v, sous, tag, o = {}) => reg.showNotification(v.titre, { body: v.texte + '\n' + sous, tag, lang: 'fr', icon: await icone(v), image: await dessin(v), badge: 'icones/badge.png', silent: true, data: { ouvre: v.cible === 'pf' ? 'pf' : v.sym }, ...o });
  const ferme = async (reg, tag) => { const L = await reg.getNotifications({ tag }); L.forEach(n => n.close()); return L.length; };
  const alertes = reg => M.alertes(permis(), async (titre, o, v) => { try { await reg.showNotification(titre, { ...o, lang: 'fr', icon: await icone(v), badge: 'icones/badge.png', requireInteraction: true }); } catch { /* le navigateur refuse */ } });

  const charge = async () => { const v = await M.lis('etat', 'cours', 'pause', 'affiche'); return { e: M.complet(v.etat), cours: v.cours || {}, pause: v.pause || 0, affiche: v.affiche }; };
  const liste = e => [...new Set([e.direct.cible, 'pf', ...e.lignes.map(l => l.s), ...e.favoris])];
  const visee = (e, a) => a && liste(e).includes(a) ? a : e.direct.cible;
  // Prochaine valeur dont le marché est ouvert : passer à une valeur fermée ferait disparaître la notification.
  const autre = (e, cours, a, now) => { const L = liste(e), i = L.indexOf(visee(e, a)); return [...L.slice(i + 1), ...L.slice(0, i)].find(s => M.horaires(M.suivies(e, s), cours, now).ouvert); };
  // Affiche, met à jour ou retire la notification en direct. Rend 0 si elle est affichée, -1 si elle est coupée, sinon l'heure de la prochaine séance.
  let suite = Promise.resolve();
  const direct = (reg, options) => { const r = suite.then(() => applique(reg, options)); suite = r.catch(() => {}); return r; };
  const applique = async (reg, { relance } = {}) => {
    const now = M.maintenant(), { e, cours, pause, affiche } = await charge(); if (!permis() || !e.direct.actif) { await ferme(reg, 'direct'); return -1; }
    const cible = visee(e, affiche), h = M.horaires(M.suivies(e, cible), cours, now), v = M.vue(e, cours, cible);
    if (!h.ouvert || pause > now) {
      const etait = await ferme(reg, 'direct');
      if (etait && !h.ouvert && v && v.pct != null && v.c.pts.length && M.jourDe(v.c.pts[v.c.pts.length - 1][0], 'Europe/Paris') === M.jourDe(now, 'Europe/Paris')) await montre(reg, v, 'Séance terminée', 'bilan');
      return h.ouvert ? pause : h.prochaine;
    }
    if (!v) return h.prochaine;
    const q = cours[M.suivies(e, cible).find(s => cours[s])], vieux = !q || now - q.at > 300;
    await montre(reg, v, vieux ? `Hors connexion, cours de ${M.T.heure(q ? q.at : now)}` : `En direct, ferme à ${M.T.heure(h.ferme)}`, 'direct', { requireInteraction: true, renotify: !!relance, timestamp: now * 1000, actions: [...(autre(e, cours, affiche, now) ? [{ action: 'suivante', title: 'Valeur suivante' }] : []), { action: 'arreter', title: 'Arrêter' }] });
    return 0;
  };
  const suivante = async reg => { const { e, cours, affiche } = await charge(), s = autre(e, cours, affiche, M.maintenant()); if (s) await M.ecris('affiche', s); return direct(reg); };
  const arrete = async reg => { const now = M.maintenant(), { e, cours, affiche } = await charge(), h = M.horaires(M.suivies(e, visee(e, affiche)), cours, now); await M.ecris('pause', Math.max(h.ferme, now + 60)); return direct(reg); };
  const apercu = async reg => {
    const { e, cours } = await charge(), v = M.vue(e, cours, e.direct.cible); if (!v || !v.c.pts.length) return "Aucun cours reçu pour l'instant. Vérifie ta connexion.";
    if ((await reg.getNotifications({ tag: 'direct' })).length) return 'La notification en direct est déjà affichée';
    await montre(reg, v, `Aperçu, séance du ${M.T.jour(v.c.pts[v.c.pts.length - 1][0])}`, 'apercu'); return '';
  };
  // Relève des cours quand la page n'est pas devant : hors des heures de Bourse, seulement les cryptos et les cours très anciens.
  const releve = async reg => {
    const { e, cours } = await charge(), now = M.maintenant(), p = new Date(M.jourDe(now, 'Europe/Paris') * 864e5).getUTCDay(), h = (now - M.instant(M.jourDe(now, 'Europe/Paris'), 0, 'Europe/Paris')) / 3600;
    const creux = p === 0 || p === 6 || h < 7 || h >= 23, S = M.symboles(e).filter(s => { const q = cours[s]; return !creux || !q || C.continu(q) || now - q.at > 21600; });
    if (S.length) try { await M.actualise(S); } catch { /* prochaine fois */ }
    await alertes(reg); await direct(reg);
  };
  return { permis, alertes, direct, suivante, arrete, apercu, releve, ferme, octets, toile };
})();
