package app.embellie;

import android.app.job.JobParameters;
import android.app.job.JobService;

import java.time.DayOfWeek;
import java.time.ZonedDateTime;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;

/** Toutes les 15 minutes environ : cours, widget, alertes. */
public final class CoursJob extends JobService {
    private volatile Thread fil;

    @Override public boolean onStartJob(JobParameters p) {
        fil = new Thread(() -> { boolean rate = false; try { passe(); } catch (Exception e) { android.util.Log.w("Embellie", "cours", e); } if (fil != null) jobFinished(p, rate); }); fil.start(); return true;
    }
    @Override public boolean onStopJob(JobParameters p) { fil = null; return false; }

    private void passe() throws Exception {
        Etat e = new Etat(this); Map<String, Cote> av = Etat.cours(this); Set<String> s = new LinkedHashSet<>(e.symboles());
        ZonedDateTime z = ZonedDateTime.now(Calcul.PARIS); boolean we = z.getDayOfWeek() == DayOfWeek.SATURDAY || z.getDayOfWeek() == DayOfWeek.SUNDAY, creux = we || z.getHour() < 7 || z.getHour() >= 23;
        long now = Yahoo.maintenant(); if (creux) s.removeIf(x -> { Cote q = av.get(x); return q != null && !"CRYPTOCURRENCY".equals(q.ty) && now - q.at < 6 * 3600; });
        if (!s.isEmpty()) Etat.actualise(this, s); Logos.essaie(this, e.symboles());
        Notif.alertes(this, e, Etat.cours(this)); WidgetEmbellie.tous(this);
        if (e.actif && !DirectService.vivant) Veille.applique(this, false);
    }
}
