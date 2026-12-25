package app.embellie;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;

/** Mêmes formes que formes.js : 120 rayons autour d'un centre. */
final class Formes {
    static final int N = 120; static final float LOGO = 28; // rayon du logo dans une forme de rayon 40
    private Formes() {}

    static double lim(double v, double a, double b) { return Math.min(b, Math.max(a, v)); }
    private static double angle(int i) { return i * 2 * Math.PI / N - Math.PI / 2; }

    static float[] cercle() { float[] r = new float[N]; java.util.Arrays.fill(r, 40); return r; }

    private static final float[][] memo = new float[102][];

    /** Médiator : enveloppe de trois disques. Pointe vers le haut en hausse, vers le bas en baisse, et s'effile avec la force. */
    static float[] mediator(double force, boolean bas) {
        int cle = (int) Math.round(force * 50); float[] r = memo[cle * 2 + (bas ? 1 : 0)]; if (r != null) return r;
        double f = cle / 50., D = 22 * f, ro = 40 - 14 * f, sens = bas ? Math.PI / 2 : -Math.PI / 2; double[] appui = new double[N];
        for (int i = 0; i < N; i++) {
            double n = i * 2 * Math.PI / N, h = -1e9; for (int k = 0; k < 3; k++) { double a = sens + k * 2 * Math.PI / 3; h = Math.max(h, D * (Math.cos(a) * Math.cos(n) + Math.sin(a) * Math.sin(n))); }
            appui[i] = h + ro;
        }
        r = new float[N];
        for (int i = 0; i < N; i++) {
            double m = 1e9; for (int j = 0; j < N; j++) { double d = Math.cos(angle(i) - j * 2 * Math.PI / N); if (d > 1e-6) m = Math.min(m, appui[j] / d); }
            r[i] = (float) m;
        }
        return memo[cle * 2 + (bas ? 1 : 0)] = r;
    }

    static float[] pour(Double pct) {
        if (pct == null || pct.isNaN()) return cercle();
        double f = Math.sqrt(lim(Math.abs(pct) / 4, 0, 1)), k = lim(Math.abs(pct) / .15, 0, 1);
        float[] a = cercle(), b = mediator(f, pct < 0);
        for (int i = 0; i < N; i++) a[i] += (b[i] - a[i]) * k;
        return a;
    }

    static int teinte(Double pct) {
        double k = pct == null || pct.isNaN() ? 0 : lim(Math.abs(pct) / .15, 0, 1);
        int[] n = {213, 220, 230}, c = pct != null && pct >= 0 ? new int[]{143, 227, 192} : new int[]{255, 179, 190};
        return Color.rgb((int) Math.round(n[0] + (c[0] - n[0]) * k), (int) Math.round(n[1] + (c[1] - n[1]) * k), (int) Math.round(n[2] + (c[2] - n[2]) * k));
    }

    static Path chemin(float[] r, float cx, float cy, float e) {
        float[] x = new float[N], y = new float[N];
        for (int i = 0; i < N; i++) { x[i] = (float) (cx + r[i] * e * Math.cos(angle(i))); y[i] = (float) (cy + r[i] * e * Math.sin(angle(i))); }
        Path p = new Path();
        p.moveTo((x[0] + x[1]) / 2, (y[0] + y[1]) / 2);
        for (int i = 1; i <= N; i++) { int a = i % N, b = (i + 1) % N; p.quadTo(x[a], y[a], (x[a] + x[b]) / 2, (y[a] + y[b]) / 2); }
        p.close();
        return p;
    }

    /** Jeton carré : sert d'icône de suivi et de grande icône dans la notification. */
    static Bitmap jeton(Context cx, Double pct, int px, boolean halo, String s, String nom) {
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        Path f = chemin(pour(pct), px / 2f, px / 2f, px / 116f);
        if (halo) { p.setColor(Color.WHITE); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(px * .09f); p.setStrokeJoin(Paint.Join.ROUND); c.drawPath(f, p); p.setStyle(Paint.Style.FILL); }
        p.setColor(teinte(pct));
        c.drawPath(f, p); if (s != null) Logos.dessine(cx, c, px / 2f, px / 2f, LOGO * px / 116f, s, nom);
        return b;
    }
}
