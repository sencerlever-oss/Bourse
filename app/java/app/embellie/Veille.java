package app.embellie;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;

/** Réveils : ouverture de séance, redémarrage du téléphone, boutons de la notification. */
public final class Veille extends BroadcastReceiver {
    static final String OUVERTURE = "app.embellie.OUVERTURE", SUIVANTE = "app.embellie.SUIVANTE", ARRET = "app.embellie.ARRET";

    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction());
        switch (a) {
            case SUIVANTE: DirectService.suivante(c); break;
            case ARRET: DirectService.arret(c); break;
            case OUVERTURE: case Intent.ACTION_BOOT_COMPLETED: case Intent.ACTION_MY_PACKAGE_REPLACED: travail(c); applique(c, OUVERTURE.equals(a)); break;
            default: break;
        }
    }

    /** Affiche la notification si la séance est ouverte, sinon programme l'ouverture. Rend l'heure du prochain réveil, 0 si affichée, -1 si coupée. */
    static long applique(Context c, boolean force) {
        Etat e = new Etat(c); AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 0, new Intent(c, Veille.class).setAction(OUVERTURE), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (!e.actif) { am.cancel(p); c.stopService(new Intent(c, DirectService.class)); return -1; }
        long now = Yahoo.maintenant(); Horaires h = Horaires.de(e.suivies(e.cible), Etat.cours(c), now);
        // le réveil suivant est posé dans tous les cas : si le service est tué, la séance d'après repart quand même
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, h.prochaine * 1000 + 5000, p);
        boolean pause = Etat.prefs(c).getLong("pause", 0) > now;
        if ((force || h.ouvert) && !pause && Notif.nm(c).areNotificationsEnabled()) {
            try { c.startForegroundService(new Intent(c, DirectService.class)); return 0; } catch (IllegalStateException x) { android.util.Log.w("Embellie", "démarrage refusé", x); }
        }
        return h.prochaine;
    }

    static void travail(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class); if (js.getPendingJob(1) != null) return;
        js.schedule(new JobInfo.Builder(1, new ComponentName(c, CoursJob.class)).setPeriodic(15 * 60 * 1000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }
}
