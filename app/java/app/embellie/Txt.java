package app.embellie;

import java.text.NumberFormat;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Écriture des nombres et des heures, comme dans l'interface. */
final class Txt {
    private Txt() {}
    private static String n(double v, int d) { NumberFormat f = NumberFormat.getInstance(Locale.FRANCE); f.setMinimumFractionDigits(d); f.setMaximumFractionDigits(d); return f.format(v); }
    private static String signe(double v) { return Math.abs(v) < .005 ? "" : v > 0 ? "+" : "\u2212"; }
    static String pct(Double v) { return v == null || v.isNaN() ? "–" : signe(v) + n(Math.abs(v), 2) + "\u00a0%"; }
    static String eur(double v) { return n(v, Math.abs(v) >= 100000 ? 0 : 2) + "\u00a0€"; }
    static String seur(double v) { return signe(v) + eur(Math.abs(v)); }
    static String prix(Cote q, double v) {
        String s = n(v, Math.abs(v) < 5 && !"EUR".equals(q.c) ? 4 : 2);
        if ("INDEX".equals(q.ty) || "CURRENCY".equals(q.ty)) return s;
        return s + "\u00a0" + ("EUR".equals(q.c) ? "€" : "USD".equals(q.c) ? "$" : "GBP".equals(q.c) ? "£" : "JPY".equals(q.c) ? "¥" : q.c);
    }
    static String heure(long t) { return DateTimeFormatter.ofPattern("HH:mm").format(Instant.ofEpochSecond(t).atZone(java.time.ZoneId.systemDefault())); }
    static String jour(long t) { return DateTimeFormatter.ofPattern("EEEE d", Locale.FRANCE).format(Instant.ofEpochSecond(t).atZone(java.time.ZoneId.systemDefault())); }
}
