package app.embellie;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/** Jours sans Bourse et séances écourtées, que Yahoo n'annonce pas toujours. */
final class Feries {
    private Feries() {}

    static LocalDate paques(int y) {
        int a = y % 19, b = y / 100, c = y % 100, h = (19 * a + b - b / 4 - (b - (b + 8) / 25 + 1) / 3 + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c / 4) - h - c % 4) % 7, m = (a + 11 * h + 22 * l) / 451, n = h + l - 7 * m + 114;
        return LocalDate.of(y, n / 31, n % 31 + 1);
    }

    private static boolean euronext(String tz) { return "Europe/Paris".equals(tz) || "Europe/Amsterdam".equals(tz) || "Europe/Brussels".equals(tz) || "Europe/Lisbon".equals(tz); }

    static boolean ferme(LocalDate d, String tz) {
        int j = d.getMonthValue() * 100 + d.getDayOfMonth(); LocalDate p = paques(d.getYear());
        if ("America/New_York".equals(tz)) return j == 101 || j == 1225 || d.equals(p.minusDays(2));
        boolean londres = "Europe/London".equals(tz);
        if (!euronext(tz) && !londres && !"Europe/Berlin".equals(tz)) return false;
        return j == 101 || j == 1225 || (j == 1226) || (j == 501 && !londres) || d.equals(p.minusDays(2)) || d.equals(p.plusDays(1)) || ("Europe/Berlin".equals(tz) && (j == 1224 || j == 1231));
    }

    /** Euronext ferme à 14 h 05 (heure de Paris) les 24 et 31 décembre. */
    static long fin(long debut, long fin, String tz) {
        if (!euronext(tz)) return fin;
        LocalDate d = jour(debut, tz); int j = d.getMonthValue() * 100 + d.getDayOfMonth();
        return j == 1224 || j == 1231 ? Math.min(fin, d.atTime(14, 5).atZone(Calcul.PARIS).toEpochSecond()) : fin;
    }

    static LocalDate jour(long t, String tz) { return Instant.ofEpochSecond(t).atZone(zone(tz)).toLocalDate(); }
    static ZoneId zone(String tz) { try { return ZoneId.of(tz); } catch (java.time.DateTimeException e) { return Calcul.PARIS; } }
}
