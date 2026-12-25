package app.embellie;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/** Mêmes règles que calcul.js, vérifiées sur les mêmes données. */
final class Calcul {
    private Calcul() {}
    static final ZoneId PARIS = ZoneId.of("Europe/Paris");
    static LocalDate jour(long t) { return Instant.ofEpochSecond(t).atZone(PARIS).toLocalDate(); }

    static final class Ligne { String s; double q, pru; Ligne(String s, double q, double pru) { this.s = s; this.q = q; this.pru = pru; } }
    /** Symbole de la plus grosse ligne : son logo représente le portefeuille. */
    static String phare(Pf pf) { Pos m = null; for (Pos x : pf.lignes) if (m == null || x.val > m.val) m = x; return m == null ? null : m.l.s; }

    static final class Pos { Ligne l; Cote q; double val, avant, cout, fx; boolean vieux; }
    static final class Pf { double v, av, cout; List<Pos> lignes = new ArrayList<>(); List<String> manque = new ArrayList<>(); Double pct() { return av == 0 ? null : (v / av - 1) * 100; } }
    static final class Courbe { long[] t; double[] v; double base; long de, a; }

    static Pf portefeuille(List<Ligne> lignes, Map<String, Cote> cours) {
        Pf r = new Pf(); LocalDate dernier = LocalDate.MIN; List<double[]> fx = new ArrayList<>();
        for (Ligne l : lignes) {
            Cote q = cours.get(l.s), f = q == null || "EUR".equals(q.c) ? null : cours.get(q.c + "EUR=X");
            if (q == null || (!"EUR".equals(q.c) && (f == null || f.p == 0))) { r.manque.add(l.s); continue; }
            Pos p = new Pos(); p.l = l; p.q = q; r.lignes.add(p);
            fx.add(f == null ? new double[]{1, 1} : new double[]{f.p, f.pc == 0 ? f.p : f.pc});
            if (!q.continu() && jour(q.t).isAfter(dernier)) dernier = jour(q.t);
        }
        for (int i = 0; i < r.lignes.size(); i++) {
            Pos p = r.lignes.get(i); double[] f = fx.get(i);
            p.vieux = !p.q.continu() && jour(p.q.t).isBefore(dernier); p.fx = f[0];
            p.val = p.l.q * p.q.p * f[0]; p.avant = p.vieux ? p.val : p.l.q * p.q.pc * f[1]; p.cout = p.l.q * p.l.pru * f[0];
            r.v += p.val; r.av += p.avant; r.cout += p.cout;
        }
        return r;
    }

    static long[] seance(List<Cote> qs) {
        boolean bourse = false; for (Cote q : qs) bourse |= !q.continu();
        LocalDate j = LocalDate.MIN; for (Cote q : qs) if (bourse != q.continu() && jour(q.st > 0 ? q.st : q.t).isAfter(j)) j = jour(q.st > 0 ? q.st : q.t);
        long de = Long.MAX_VALUE, a = 0;
        for (Cote q : qs) if (bourse != q.continu() && q.st > 0 && jour(q.st).equals(j)) { de = Math.min(de, q.st); a = Math.max(a, q.en); }
        return a == 0 ? null : new long[]{de, a};
    }

    static Courbe courbe(Pf pf) {
        List<Cote> qs = new ArrayList<>(); for (Pos p : pf.lignes) qs.add(p.q);
        long[] S = seance(qs); if (S == null) return null;
        TreeSet<Long> T = new TreeSet<>();
        for (Pos p : pf.lignes) if (!p.vieux) for (long t : p.q.ht) if (t >= S[0] && t <= S[1]) T.add(t);
        Courbe c = new Courbe(); c.base = pf.av; c.de = S[0]; c.a = S[1]; c.t = new long[T.size()]; c.v = new double[T.size()];
        int[] idx = new int[pf.lignes.size()]; java.util.Arrays.fill(idx, -1); int k = 0;
        for (long t : T) {
            double s = 0;
            for (int i = 0; i < idx.length; i++) {
                Pos p = pf.lignes.get(i);
                if (p.vieux) { s += p.val; continue; }
                while (idx[i] + 1 < p.q.ht.length && p.q.ht[idx[i] + 1] <= t) idx[i]++;
                s += idx[i] < 0 ? p.avant : p.l.q * p.q.hp[idx[i]] * p.fx;
            }
            c.t[k] = t; c.v[k++] = s;
        }
        if (k > 0) c.v[k - 1] = pf.v;
        return c;
    }

    static Courbe courbe(Cote q) {
        int k = 0; long[] t = new long[q.ht.length]; double[] v = new double[q.ht.length];
        for (int i = 0; i < t.length; i++) if (q.ht[i] >= q.st && q.ht[i] <= q.en) { t[k] = q.ht[i]; v[k++] = q.hp[i]; }
        Courbe c = new Courbe(); c.base = q.pc;
        if (k > 0) { c.t = java.util.Arrays.copyOf(t, k); c.v = java.util.Arrays.copyOf(v, k); c.de = q.st; c.a = q.en; }
        else { c.t = q.ht; c.v = q.hp; c.de = q.ht.length > 0 ? q.ht[0] : q.t; c.a = q.t; }
        return c;
    }

    /** Heures de cotation : {durée, sens} ; sens 1 = a monté, -1 = a baissé, 0 = pas encore cotée. */
    static List<int[]> heures(Courbe c) {
        List<int[]> r = new ArrayList<>(); double av = c.base;
        for (long t = c.de; t < c.a - 60; t += 3600) {
            long f = Math.min(t + 3600, c.a); double v = Double.NaN;
            for (int i = 0; i < c.t.length; i++) if (c.t[i] >= t && c.t[i] < f) v = c.v[i];
            r.add(new int[]{(int) (f - t), Double.isNaN(v) ? 0 : v >= av ? 1 : -1}); if (!Double.isNaN(v)) av = v;
        }
        if (r.isEmpty()) r.add(new int[]{1, 0});
        return r;
    }
}
