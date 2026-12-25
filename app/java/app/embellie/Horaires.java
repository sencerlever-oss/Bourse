package app.embellie;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Séance en cours ou à venir pour un groupe de valeurs. */
final class Horaires {
    final boolean ouvert; final long ferme, prochaine;
    private Horaires(boolean o, long f, long p) { ouvert = o; ferme = f; prochaine = p; }

    static Horaires de(List<String> s, Map<String, Cote> cours, long now) {
        List<Cote> b = new ArrayList<>(); boolean inconnue = false;
        for (String x : s) { Cote q = cours.get(x); if (q == null || q.st == 0) inconnue = true; else if (!q.continu()) b.add(q); }
        ZonedDateTime z = Instant.ofEpochSecond(now).atZone(Calcul.PARIS);
        if (b.isEmpty() && !inconnue) { // devises, cryptos : de 9 h à 22 h
            long d = z.toLocalDate().atTime(9, 0).atZone(Calcul.PARIS).toEpochSecond(), f = z.toLocalDate().atTime(22, 0).atZone(Calcul.PARIS).toEpochSecond();
            return new Horaires(now >= d && now < f, f, now < d ? d : z.toLocalDate().plusDays(1).atTime(9, 0).atZone(Calcul.PARIS).toEpochSecond());
        }
        long ferme = 0, pro = Long.MAX_VALUE;
        for (Cote q : b) { if (q.ouvert(now)) ferme = Math.max(ferme, now < q.en && now >= q.st ? q.en : q.nen); pro = Math.min(pro, suivante(q.nst, q.tz, now)); }
        if (b.isEmpty()) pro = suivante(z.toLocalDate().atTime(9, 0).atZone(Calcul.PARIS).toEpochSecond(), "Europe/Paris", now);
        return new Horaires(ferme > 0, ferme, pro);
    }

    /** Même heure locale de la Bourse, jour ouvré suivant. */
    static long suivante(long nst, String tz, long now) {
        java.time.ZoneId id = Feries.zone(tz);
        ZonedDateTime d = Instant.ofEpochSecond(nst).atZone(id);
        while (d.toEpochSecond() <= now || d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY || Feries.ferme(d.toLocalDate(), tz)) d = d.plusDays(1);
        return d.toEpochSecond();
    }
}
