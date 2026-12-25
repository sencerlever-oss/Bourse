package app.embellie;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.IBinder;
import android.os.PowerManager;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Notification en direct pendant la séance : 30 s écran allumé, 10 min environ écran éteint. */
public final class DirectService extends Service {
    static volatile boolean vivant;
    private static volatile String vue; // cible choisie avec « Valeur suivante »
    private static volatile DirectService moi;
    private HandlerThread fil; private Handler h; private PowerManager pm; private long dernier; private final Runnable tour = this::tour;
    private final BroadcastReceiver ecran = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { if (System.currentTimeMillis() - dernier > 20000) plus(0); } };

    @Override public void onCreate() {
        Notif.canaux(this); vivant = true; moi = this; pm = getSystemService(PowerManager.class);
        fil = new HandlerThread("direct"); fil.start(); h = new Handler(fil.getLooper());
        registerReceiver(ecran, new IntentFilter(Intent.ACTION_SCREEN_ON), Context.RECEIVER_NOT_EXPORTED);
    }

    @Override public int onStartCommand(Intent i, int f, int id) {
        Etat e = new Etat(this); Notif.Vue v = Notif.vue(e, Etat.cours(this), cible(e)); Notification n = v == null ? Notif.attente(this) : Notif.direct(this, v, "En direct", false);
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(Notif.DIRECT, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(Notif.DIRECT, n); }
        catch (IllegalStateException x) { android.util.Log.w("Embellie", "premier plan refusé", x); stopSelf(); return START_NOT_STICKY; }
        Notif.nm(this).cancel(Notif.APERCU); Notif.nm(this).cancel(Notif.BILAN); plus(0); return START_STICKY;
    }

    private static String cible(Etat e) { String c = vue; return c == null ? e.cible : c; }
    private void plus(long ms) { h.removeCallbacks(tour); h.postDelayed(tour, ms); }

    private void tour() {
        PowerManager.WakeLock w = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "embellie:cours"); w.acquire(45000);
        try {
            dernier = System.currentTimeMillis(); Etat e = new Etat(this); boolean rate = false;
            if (!e.actif) { stopSelf(); return; }
            Set<String> s = new LinkedHashSet<>(e.suivies(e.cible)); s.addAll(e.suivies(cible(e))); s.addAll(e.symboles());
            try { Etat.actualise(this, s); Logos.essaie(this, s); } catch (java.io.IOException x) { rate = true; }
            Map<String, Cote> cours = Etat.cours(this); long now = Yahoo.maintenant(); Horaires o = Horaires.de(e.suivies(e.cible), cours, now);
            if (!vivant) return;
            Notif.alertes(this, e, cours); WidgetEmbellie.tous(this); Notif.Vue v = Notif.vue(e, cours, cible(e));
            if (!o.ouvert && !rate) { fin(Notif.vue(e, cours, e.cible)); return; }
            if (v != null) Notif.nm(this).notify(Notif.DIRECT, Notif.direct(this, v, rate ? "Hors connexion, cours de " + Txt.heure(cours.get(e.suivies(cible(e)).get(0)) == null ? now : cours.get(e.suivies(cible(e)).get(0)).at) : "En direct, ferme à " + Txt.heure(o.ferme), false));
            if (pm.isInteractive()) plus(30000); else reveil();
        } catch (RuntimeException x) { android.util.Log.e("Embellie", "direct", x); plus(60000);
        } finally { if (w.isHeld()) w.release(); }
    }

    /** Écran éteint : le téléphone dort, seul un réveil système relance l'actualisation. */
    private void reveil() {
        PendingIntent p = PendingIntent.getForegroundService(this, 0, new Intent(this, DirectService.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 600000, p);
    }

    private void fin(Notif.Vue v) { stopForeground(STOP_FOREGROUND_REMOVE); if (v != null && v.pct != null && v.c.t.length > 0 && Calcul.jour(v.c.de).equals(Calcul.jour(Yahoo.maintenant()))) Notif.bilan(this, v); vivant = false; Veille.applique(this, false); stopSelf(); }

    static void suivante(Context c) {
        Etat e = new Etat(c); List<String> l = new ArrayList<>(); l.add(e.cible); if (!l.contains("pf")) l.add("pf");
        for (String s : e.suivies("pf")) if (!l.contains(s)) l.add(s);
        for (String s : e.favoris) if (!l.contains(s)) l.add(s);
        vue = l.get((l.indexOf(cible(e)) + 1) % l.size()); DirectService d = moi; if (d == null) return;
        Notif.Vue v = Notif.vue(e, Etat.cours(c), vue); if (v != null) Notif.nm(c).notify(Notif.DIRECT, Notif.direct(c, v, "En direct", false)); d.plus(0);
    }

    /** « Arrêter » : plus rien jusqu'à la prochaine séance. */
    static void arret(Context c) {
        Etat e = new Etat(c); Horaires o = Horaires.de(e.suivies(e.cible), Etat.cours(c), Yahoo.maintenant());
        Etat.prefs(c).edit().putLong("pause", Math.max(o.ferme, Yahoo.maintenant() + 60)).commit(); c.stopService(new Intent(c, DirectService.class)); Veille.applique(c, false);
    }

    @Override public void onDestroy() {
        vivant = false; moi = null; vue = null; unregisterReceiver(ecran); h.removeCallbacksAndMessages(null); fil.quitSafely();
        PendingIntent p = PendingIntent.getForegroundService(this, 0, new Intent(this, DirectService.class), PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE); if (p != null) { getSystemService(AlarmManager.class).cancel(p); p.cancel(); }
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent i) { return null; }
}
