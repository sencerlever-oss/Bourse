package app.embellie;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

final class Notif {
    private Notif() {}
    static final int DIRECT = 1, BILAN = 2, APERCU = 3;
    static final int VERT = 0xFF0A7A51, ROUGE = 0xFFC22C4B, GRIS = 0xFFD5DCE6, ENCRE = 0xFF14213D;

    static NotificationManager nm(Context c) { return c.getSystemService(NotificationManager.class); }

    static void canaux(Context c) {
        NotificationChannel d = new NotificationChannel("direct", "Séance en direct", NotificationManager.IMPORTANCE_DEFAULT);
        d.setDescription("Ton portefeuille sur l'écran verrouillé pendant la séance"); d.setSound(null, null); d.enableVibration(false); d.setShowBadge(false);
        d.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        NotificationChannel a = new NotificationChannel("alertes", "Alertes de cours", NotificationManager.IMPORTANCE_HIGH);
        a.setDescription("Quand un cours franchit un de tes seuils");
        nm(c).createNotificationChannels(java.util.Arrays.asList(d, a));
    }

    static PendingIntent ouvre(Context c, String s) {
        Intent i = new Intent(c, MainActivity.class).putExtra("s", s).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).setAction("ouvre:" + s);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static Notification.Action action(Context c, String libelle, String a) {
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Veille.class).setAction(a), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(Icon.createWithResource(c, R.drawable.ic_notif), libelle, p).build();
    }

    /** Ce que montre la notification pour une cible ; null tant qu'aucun cours n'est connu. */
    static final class Vue { String titre, texte, cible, sym, nom; Double pct; Calcul.Courbe c; }

    static Vue vue(Etat e, Map<String, Cote> cours, String cible) {
        Vue v = new Vue(); v.cible = cible;
        if ("pf".equals(cible) && !e.lignes.isEmpty()) {
            Calcul.Pf pf = Calcul.portefeuille(e.lignes, cours); if (pf.lignes.isEmpty()) return null;
            v.c = Calcul.courbe(pf); v.pct = pf.pct(); v.sym = Calcul.phare(pf); v.nom = e.nom(v.sym); v.titre = "Portefeuille " + Txt.pct(v.pct) + (e.montants && !e.masque ? "  " + Txt.eur(pf.v) : "");
            List<Calcul.Pos> l = new ArrayList<>(pf.lignes); l.sort((a, b) -> Double.compare(ab(b.q.pct()), ab(a.q.pct())));
            StringBuilder t = new StringBuilder(); for (int i = 0; i < Math.min(3, l.size()); i++) t.append(i > 0 ? ", " : "").append(e.nom(l.get(i).l.s)).append(' ').append(Txt.pct(l.get(i).q.pct()));
            v.texte = t.toString();
        } else {
            String s = "pf".equals(cible) ? "^FCHI" : cible; Cote q = cours.get(s); if (q == null) return null;
            v.c = Calcul.courbe(q); v.pct = q.pct(); v.sym = s; v.nom = e.nom(s); v.titre = v.nom + " " + Txt.pct(v.pct); v.texte = Txt.prix(q, q.p) + ", veille " + Txt.prix(q, q.pc);
        }
        return v.c == null || v.c.a <= v.c.de ? null : v;
    }
    private static double ab(Double d) { return d == null ? 0 : Math.abs(d); }

    static Notification direct(Context c, Vue v, String etat, boolean apercu) {
        Notification.Builder b = base(c, v).setSubText(etat).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setCategory(Notification.CATEGORY_PROGRESS);
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        List<int[]> h = Calcul.heures(v.c); int total = 0; for (int[] x : h) total += x[0];
        long fin = v.c.t.length > 0 ? v.c.t[v.c.t.length - 1] : v.c.de; int k = (int) Formes.lim(fin - v.c.de, 0, total);
        if (Build.VERSION.SDK_INT >= 36) {
            Notification.ProgressStyle s = new Notification.ProgressStyle().setStyledByProgress(false).setProgress(k).setProgressTrackerIcon(Icon.createWithBitmap(Formes.jeton(c, v.pct, 96, true, v.sym, v.nom)));
            for (int[] x : h) s.addProgressSegment(new Notification.ProgressStyle.Segment(x[0]).setColor(x[1] > 0 ? VERT : x[1] < 0 ? ROUGE : GRIS));
            b.setStyle(s).setShortCriticalText(Txt.pct(v.pct).replace("\u00a0", ""));
        } else b.setStyle(new Notification.BigTextStyle().bigText(v.texte)).setProgress(total, k, false);
        Bundle x = new Bundle(); x.putBoolean("android.requestPromotedOngoing", true); b.addExtras(x);
        if (apercu) b.setTimeoutAfter(60000);
        else b.addAction(action(c, "Valeur suivante", Veille.SUIVANTE)).addAction(action(c, "Arrêter", Veille.ARRET));
        return b.build();
    }

    private static Notification.Builder base(Context c, Vue v) {
        return new Notification.Builder(c, "direct").setSmallIcon(R.drawable.ic_notif).setColor(ENCRE).setContentTitle(v.titre).setContentText(v.texte)
                .setLargeIcon(Icon.createWithBitmap(Formes.jeton(c, v.pct, 192, false, v.sym, v.nom))).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(ouvre(c, v.cible));
    }

    static Notification attente(Context c) {
        return new Notification.Builder(c, "direct").setSmallIcon(R.drawable.ic_notif).setColor(ENCRE).setContentTitle("Embellie").setContentText("Chargement des cours").setOngoing(true).setContentIntent(ouvre(c, "pf")).build();
    }

    static void bilan(Context c, Vue v) { nm(c).notify(BILAN, base(c, v).setSubText("Séance terminée").setAutoCancel(true).build()); }

    /** Vérifie les alertes ; chacune ne sonne qu'une fois, jusqu'à ce qu'on la réactive. */
    static void alertes(Context c, Etat e, Map<String, Cote> cours) {
        JSONArray a = e.o.optJSONArray("alertes");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i); if (x == null || Etat.faite(c, x)) continue;
            Cote q = cours.get(x.optString("s")); String id = x.optString("id"), type = x.optString("type"); double v = x.optDouble("v", 0);
            if (q == null || !declenche(q, id, type, v)) continue;
            Etat.declenche(c, id, Yahoo.maintenant()); if (!nm(c).areNotificationsEnabled()) continue;
            String n = e.nom(q.s), t = "move".equals(type) ? n + " bouge de " + Txt.pct(q.pct()) : n + " passe " + ("above".equals(type) ? "au-dessus" : "en dessous") + " de " + Txt.prix(q, v);
            nm(c).notify("alerte", id.hashCode(), new Notification.Builder(c, "alertes").setSmallIcon(R.drawable.ic_notif).setColor(ENCRE).setContentTitle(t)
                    .setContentText("Cours " + Txt.prix(q, q.p) + ", " + Txt.pct(q.pct()) + " aujourd'hui").setLargeIcon(Icon.createWithBitmap(Formes.jeton(c, q.pct(), 192, false, q.s, n))).setAutoCancel(true).setContentIntent(ouvre(c, q.s)).build());
        }
    }

    static boolean declenche(Cote q, String id, String type, double v) {
        long cree; try { cree = Long.parseLong(id, 36) / 1000; } catch (NumberFormatException e) { cree = 0; }
        if (q.t < cree) return false; // aucun échange depuis la création de l'alerte
        return "above".equals(type) ? q.p >= v : "below".equals(type) ? q.p <= v : q.pct() != null && Math.abs(q.pct()) >= v;
    }
}
