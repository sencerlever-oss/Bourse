package app.embellie;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;
import android.text.TextPaint;
import android.text.TextUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Le widget : le même paysage que dans l'app, dessiné à la taille exacte de l'emplacement. */
final class Paysage {
    static final float RANG = 38;
    private static Typeface titre, texte;
    private final Context cx; private final float w, h; private Canvas c;
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private final TextPaint tp = new TextPaint(Paint.ANTI_ALIAS_FLAG | Paint.SUBPIXEL_TEXT_FLAG);
    final List<String> montrees = new ArrayList<>(), textes = new ArrayList<>(); float hautRangs; String description = "";

    Paysage(Context cx, float w, float h) {
        this.cx = cx; this.w = w; this.h = h;
        if (titre == null) { titre = Typeface.createFromAsset(cx.getAssets(), "titre.ttf"); texte = Typeface.createFromAsset(cx.getAssets(), "texte.ttf"); }
    }

    private float ecrit(String s, float x, float y, float taille, int coul, Typeface f, boolean droite, float max) {
        tp.setTypeface(f); tp.setTextSize(taille); tp.setColor(coul); tp.setTextAlign(Paint.Align.LEFT);
        while (f == titre && tp.measureText(s) > max && taille > 13) tp.setTextSize(--taille);
        CharSequence t = TextUtils.ellipsize(s, tp, max, TextUtils.TruncateAt.END); float l = tp.measureText(t, 0, t.length());
        c.drawText(t, 0, t.length(), droite ? x - l : x, y, tp); return l;
    }
    /** Un nom trop long perd ses derniers mots plutôt que d'être coupé en plein milieu. */
    private String court(String s, float max) {
        tp.setTypeface(texte); tp.setTextSize(14.5f); String t = s;
        while (tp.measureText(t) > max) { int i = t.lastIndexOf(' '); if (i < 3) return tp.measureText(t) > max ? s : t; t = t.substring(0, i).replaceAll("[\\s\\-&,.]+$", ""); }
        return t;
    }
    private float larg(String s, float taille) { tp.setTypeface(titre); tp.setTextSize(taille); return tp.measureText(s); }
    private static int coul(Double v) { return v == null || Math.abs(v) < .005 ? 0xFF54607A : v > 0 ? Notif.VERT : Notif.ROUGE; }

    Bitmap dessine() {
        float e = (float) Math.min(cx.getResources().getDisplayMetrics().density, Math.sqrt(900000 / (w * h)));
        Bitmap b = Bitmap.createBitmap(Math.max(1, Math.round(w * e)), Math.max(1, Math.round(h * e)), Bitmap.Config.ARGB_8888); c = new Canvas(b); c.scale(e, e);
        Etat s = new Etat(cx); boolean fav = s.widget.equals("fav"); Map<String, Cote> cours = Etat.cours(cx); long now = Yahoo.maintenant();
        Calcul.Pf pf = fav || s.lignes.isEmpty() ? null : Calcul.portefeuille(s.lignes, cours); if (pf != null && pf.lignes.isEmpty()) pf = null;
        String une = "^FCHI"; if (fav) for (String f : s.favoris) if (cours.containsKey(f)) { une = f; break; }
        Cote cac = cours.get(une); String nom, val, delta, sym = null; Double pct; Calcul.Courbe k; long quand;
        if (pf != null) { nom = "Portefeuille"; sym = Calcul.phare(pf); val = s.masque ? "•••• €" : Txt.eur(pf.v); pct = pf.pct(); delta = s.masque ? "" : Txt.seur(pf.v - pf.av); k = Calcul.courbe(pf); quand = 0; for (Calcul.Pos x : pf.lignes) quand = Math.max(quand, x.q.at); }
        else if (cac != null) { sym = une; nom = s.nom(une); val = Txt.prix(cac, cac.p); pct = cac.pct(); delta = ""; k = Calcul.courbe(cac); quand = cac.at; }
        else { nom = "Embellie"; val = "Touche pour charger"; pct = null; delta = ""; k = null; quand = 0; }
        description = nom + (pf != null && s.masque ? "" : " " + val) + (pct == null ? "" : ", " + Txt.pct(pct));
        int ciel = pct == null || Math.abs(pct) < .05 ? 0xFFE4E6F5 : pct > 0 ? 0xFFD3F3E4 : 0xFFFBDDE3; c.drawColor(ciel);

        boolean bas = h < 105, etroit = w < 210; // bandeau d'une rangée / petit carré
        List<String> R = new ArrayList<>(); if (!fav) for (Calcul.Ligne l : s.lignes) if (cours.containsKey(l.s) && !R.contains(l.s)) R.add(l.s);
        for (String f : s.favoris) if (cours.containsKey(f) && !R.contains(f) && (pf != null || !f.equals(une))) R.add(f);
        if (R.size() < 3) for (String[] i : Etat.INDICES) if (cours.containsKey(i[0]) && !R.contains(i[0]) && !(pf == null && i[0].equals(une))) R.add(i[0]);
        int n = bas ? 0 : (int) Math.min(Math.min(R.size(), 8), Math.max(0, Math.floor((h - 162) / RANG)));
        float sol = h - n * RANG - (n > 0 ? 12 : 0); hautRangs = sol; // en dessous : les lignes, sur le blanc

        boolean mini = bas && w < 170; // plus de place pour le relief : juste la forme du jour
        if (mini) { jeton(pct, 32, h / 2 - 14, .38f, sym, nom); }
        else if (bas) { paysage(k, pct, w * .5f, w, 18, h - 12, h, .4f, 0, sym, nom); }
        else paysage(k, pct, 0, w, etroit ? 88 : 84, sol - 14, h, etroit ? .42f : .56f, 24 + (etroit ? Math.max(larg(val, 14), pct == null ? 0 : larg(Txt.pct(pct), 28)) : Math.max(larg(val, 29), pct == null ? 0 : larg(Txt.pct(pct) + "   " + delta, 15.5f))), sym, nom);
        float m = 16; int encre = 0xFF14213D, encre2 = 0xFF54607A;
        if (bas) {
            float l = mini ? w - 2 * m + 6 : w * .48f - m;
            tp.setTypeface(texte); tp.setTextSize(13);
            if (!mini) ecrit(nom, m, h / 2 - 8, 13, encre2, texte, false, l); else if (tp.measureText(nom) <= w - 66) ecrit(nom, 56, h / 2 - 9, 13, encre2, texte, false, w - 66);
            ecrit(pct == null ? val : Txt.pct(pct), m, h / 2 + (mini ? 26 : 17), mini ? 23 : 25, pct == null ? encre : coul(pct), titre, false, l);
        } else {
            ecrit(nom, m, 27, 13.5f, encre2, texte, false, w - 62);
            if (etroit) { ecrit(pct == null ? val : Txt.pct(pct), m, 56, 28, pct == null ? encre : coul(pct), titre, false, w - 2 * m); if (pct != null) ecrit(val, m, 76, 14, encre, texte, false, w - 2 * m); }
            else { ecrit(val, m, 57, 29, encre, titre, false, w - 2 * m - 30); if (pct != null) ecrit(Txt.pct(pct) + (delta.isEmpty() ? "" : "   " + delta), m, 79, 15.5f, coul(pct), titre, false, w - 2 * m); }
            if (quand > 0) { rond(w - 24, 23); if (!etroit) ecrit(Txt.heure(quand), w - 38, 27, 12, encre2, texte, true, 50); }
        }
        for (int i = 0; i < n; i++) {
            String x = R.get(i); Cote q = cours.get(x); float y = sol + i * RANG; Double v = q.pct();
            if (i > 0) { p.setStyle(Paint.Style.FILL); p.setColor(0xFFE3E7F0); c.drawRect(m + 40, y, w - m, y + .8f, p); }
            jeton(v, m + 14, y + RANG / 2, .36f, x, s.nom(x));
            float l = ecrit(Txt.pct(v), w - m, y + RANG / 2 + 5, 14.5f, coul(v), titre, true, 90), pr = 0;
            if (!etroit) pr = ecrit(Txt.prix(q, q.p), w - m - 74, y + RANG / 2 + 5, 13.5f, encre2, texte, true, 100) + 74 - l;
            ecrit(court(s.nom(x), w - 2 * m - 40 - l - pr - 10), m + 40, y + RANG / 2 + 5, 14.5f, encre, texte, false, w - 2 * m - 40 - l - pr - 10);
            montrees.add(x); textes.add(s.nom(x) + " " + Txt.pct(v));
        }
        return b;
    }

    /** La forme du jour, logo au centre. */
    private void jeton(Double pct, float x, float y, float e, String sym, String nom) {
        if (sym == null) return; // rien de chargé : pas de forme vide
        p.setStyle(Paint.Style.FILL); p.setColor(Formes.teinte(pct)); c.drawPath(Formes.chemin(Formes.pour(pct), x, y, e), p);
        Logos.dessine(cx, c, x, y, Formes.LOGO * e, sym, nom);
    }

    private void rond(float x, float y) { // flèche d'actualisation
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1.8f); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); p.setColor(0xFF54607A); c.drawArc(x - 6, y - 6, x + 6, y + 6, 20, 290, false, p);
        Path f = new Path(); f.moveTo(x + .2f, y - 4.2f); f.lineTo(x + 4.4f, y - 4.2f); f.lineTo(x + 3.9f, y - 8.4f); c.drawPath(f, p); p.setStyle(Paint.Style.FILL);
    }

    /** Bord gauche du relief : droit au bord du widget, en pente douce quand il commence au milieu. */
    private static void flanc(Path s, float x, float y, float fond) { if (x > 0) { s.moveTo(x - 70, fond + 1); s.cubicTo(x - 35, fond, x - 32, y, x, y); } else s.moveTo(x, y); }

    private void paysage(Calcul.Courbe k, Double pct, float x0, float x1, float haut, float bas, float fond, float e, float libre, String sym, String nom) {
        float r = 0; for (float v : Formes.pour(pct)) r = Math.max(r, v); // la forme flotte au-dessus du dernier point : hh, sommet du relief, lui garde sa place
        float hh = Math.max(haut + 12, 2 * r * e + 14);
        if (k != null && k.t.length > 0 && k.a > k.de) {
            float x = x0 + (float) ((k.t[k.t.length - 1] - k.de) / (double) (k.a - k.de)) * (x1 - x0) * .82f;
            if (Math.min(x, x1 - r * e - 6) - r * e < libre) { e = Math.min(e, bas - haut < 66 ? .34f : .4f); hh = haut + 2 * r * e + 11; } // sous les chiffres : plus petite, et le relief descend d'autant
        }
        hh = Math.min(hh, bas - 10);
        Path sol = new Path(), trait = new Path(); float xm = x0 + (x1 - x0) * .7f, ym = (haut + bas) / 2 + 10; boolean plein = k != null && k.t.length > 1 && k.a > k.de;
        float yb = 0;
        if (plein) {
            double lo = k.base, hi = k.base; for (double v : k.v) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
            double min = Math.abs(hi) * .004; if (hi - lo < min) { double c0 = (hi + lo) / 2; lo = c0 - min / 2; hi = c0 + min / 2; }
            for (int i = 0; i < k.t.length; i++) {
                float x = x0 + (float) ((k.t[i] - k.de) / (double) (k.a - k.de)) * (x1 - x0) * .82f, y = bas - (float) ((k.v[i] - lo) / (hi - lo)) * (bas - hh);
                if (i == 0) { flanc(sol, x0, y, fond); trait.moveTo(x0, y); } sol.lineTo(x, y); trait.lineTo(x, y); xm = x; ym = y;
            }
            yb = bas - (float) ((k.base - lo) / (hi - lo)) * (bas - hh);
        } else flanc(sol, x0, ym, fond);
        sol.lineTo(x1 + 1, ym); sol.lineTo(x1 + 1, fond + 1); if (x0 == 0) sol.lineTo(0, fond + 1); sol.close(); p.setColor(0xFFFFFFFF); c.drawPath(sol, p);
        r *= e; float ax = Math.max(x0 + r + 6, Math.min(xm, x1 - r - 6)), ay = ym - r - 9;
        if (!plein) { jeton(pct, ax, ay, e, sym, nom); return; }
        p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(1); p.setColor(0x8014213D); p.setPathEffect(new DashPathEffect(new float[]{4, 4}, 0)); c.drawLine(x0 + (x0 > 0 ? 4 : 0), yb, x1, yb, p); p.setPathEffect(null);
        p.setStrokeWidth(2); p.setStrokeJoin(Paint.Join.ROUND); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(coul(pct)); c.drawPath(trait, p);
        p.setStyle(Paint.Style.FILL); p.setColor(0xFFFFFFFF); c.drawCircle(xm, ym, 5.5f, p); p.setColor(coul(pct)); c.drawCircle(xm, ym, 3.6f, p); jeton(pct, ax, ay, e, sym, nom);
    }
}
