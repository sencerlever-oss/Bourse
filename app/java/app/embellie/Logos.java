package app.embellie;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.BitmapShader;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.util.LruCache;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Les logos (pendant de logos.js) : livrés avec l'application pour les indices, devises, matières premières et cryptos ; téléchargés une fois pour les entreprises. */
final class Logos {
    private Logos() {}
    static final int PX = 144;
    private static final String[] SOURCES = {"https://assets.parqet.com/logos/symbol/%s?format=png&size=200", "https://financialmodelingprep.com/image-stock/%s.png"};
    /** Valeurs pour lesquelles la première source donne le logo d'une autre société : on commence par la seconde. */
    private static final Set<String> INVERSE = new HashSet<>(Arrays.asList("OR.PA WLN.PA PUST.PA EWLD.PA".split(" ")));
    private static final long REESSAI = 14 * 86400000L;
    private static final Map<String, String> PAYS = table("^FCHI fr ^SBF120 fr ^STOXX50E eu ^STOXX eu ^GDAXI de ^FTSE gb ^GSPC us ^DJI us ^IXIC us ^NDX us ^RUT us ^VIX us ^N225 jp ^HSI hk ^IBEX es FTSEMIB.MI it ^SSMI ch ^AEX nl ^BFX be ^GSPTSE ca ^BVSP br ^NSEI in ^BSESN in ^KS11 kr ^AXJO au 000001.SS cn");
    private static final Map<String, String> DEVISES = table("EUR eu USD us GBP gb JPY jp CHF ch CAD ca AUD au CNY cn HKD hk SEK se NOK no DKK dk INR in BRL br KRW kr PLN pl TRY tr");
    private static final Map<String, String> MATIERES = table("GC=F or SI=F argent BZ=F petrole CL=F petrole NG=F gaz HG=F cuivre");
    private static final Set<String> CRYPTOS = new HashSet<>(Arrays.asList("BTC ETH SOL XRP ADA DOGE BNB LTC DOT LINK AVAX MATIC USDT USDC TRX XLM".split(" ")));
    private static final Pattern CHANGE = Pattern.compile("([A-Z]{3})([A-Z]{3})?=X"), CRYPTO = Pattern.compile("([A-Z]+)-(EUR|USD|GBP|CHF)");
    private static final LruCache<String, Bitmap> memoire = new LruCache<>(40);
    private static Typeface titre;

    private static Map<String, String> table(String s) { Map<String, String> m = new HashMap<>(); String[] t = s.split(" "); for (int i = 0; i < t.length; i += 2) m.put(t[i], t[i + 1]); return m; }

    /** Nom de l'image livrée avec l'application, ou null pour une entreprise. */
    static String livre(String s) {
        if (PAYS.containsKey(s)) return "pays-" + PAYS.get(s);
        if (MATIERES.containsKey(s)) return MATIERES.get(s);
        Matcher m = CHANGE.matcher(s);
        if (m.matches()) { String p = DEVISES.get(m.group(2) != null && "EUR".equals(m.group(1)) ? m.group(2) : m.group(1)); if (p != null) return "pays-" + p; }
        m = CRYPTO.matcher(s);
        return m.matches() && CRYPTOS.contains(m.group(1)) ? "crypto-" + m.group(1).toLowerCase(Locale.ROOT) : null;
    }

    static int ton(String s) { int h = 0; for (int i = 0; i < s.length(); i++) h = (h * 31 + s.charAt(i)) % 360; return h; }

    static String initiales(String s, String nom) {
        List<String> mots = new ArrayList<>();
        for (String m : (nom == null || nom.isEmpty() ? s : nom).replaceAll("[^\\p{L}\\p{N} ]", " ").split(" ")) if (!m.isEmpty() && !m.matches("(?i)de|du|des|la|le|les|the|et|of|sa|se|inc|corp|plc|nv")) mots.add(m);
        String t = mots.size() > 1 ? mots.get(0).substring(0, 1) + mots.get(1).charAt(0) : mots.isEmpty() ? s : mots.get(0);
        return t.substring(0, Math.min(2, t.length())).toUpperCase(Locale.FRANCE);
    }

    // ---- fichiers ----
    private static File dossier(Context c) { File d = new File(c.getNoBackupFilesDir(), "logos"); d.mkdirs(); return d; }
    private static String nomFichier(String s) { try { return URLEncoder.encode(s, "UTF-8"); } catch (java.io.UnsupportedEncodingException e) { throw new IllegalStateException(e); } }
    static File fichier(Context c, String s) { return new File(dossier(c), nomFichier(s) + ".png"); }
    private static File absent(Context c, String s) { return new File(dossier(c), nomFichier(s) + ".non"); }

    /** Rang de la source affichée (0 ou 1), 2 si l'utilisateur a choisi les initiales, -1 si rien n'a encore été reçu. */
    private static File choix(Context c, String s) { return new File(dossier(c), nomFichier(s) + ".src"); }
    private static int rang(Context c, String s) { try { return Files.readAllBytes(choix(c, s).toPath())[0] - '0'; } catch (IOException | RuntimeException e) { return -1; } }
    private static void note(Context c, String s, int i) throws IOException { Files.write(choix(c, s).toPath(), new byte[]{(byte) ('0' + i)}); }

    /** Mauvais logo : passe à la source suivante, puis aux initiales, puis revient au début. Vrai si une image est affichée. */
    static synchronized boolean change(Context c, String s) throws IOException {
        if (livre(s) != null) return true;
        int d = rang(c, s); IOException der = null;
        for (int i = d < 0 || d > 1 ? 0 : d + 1; i < 2; i++) { try { if (prend(c, s, i)) return true; } catch (IOException e) { der = e; } }
        if (der != null) throw der; // sans réseau on garde le logo actuel
        note(c, s, 2); fichier(c, s).delete(); memoire.remove(s); return false;
    }

    /** Logo déjà présent sur le téléphone ; ne touche jamais au réseau. */
    static Bitmap lis(Context c, String s) {
        Bitmap b = memoire.get(s); if (b != null) return b;
        String l = livre(s);
        if (l != null) { try (InputStream in = c.getAssets().open("logos/" + l + ".png")) { b = BitmapFactory.decodeStream(in); } catch (IOException e) { b = null; } }
        else if (fichier(c, s).exists()) b = BitmapFactory.decodeFile(fichier(c, s).getPath());
        if (b != null) memoire.put(s, b);
        return b;
    }

    /** Télécharge ce qui manque. Rend les symboles dont le logo est disponible ; lève une erreur si le réseau a manqué et que rien n'est venu. */
    static Set<String> charge(Context c, Collection<String> syms) throws IOException {
        Set<String> ok = new LinkedHashSet<>(); Map<String, Future<Boolean>> f = new java.util.LinkedHashMap<>(); IOException der = null;
        ExecutorService ex = null;
        for (String s : new LinkedHashSet<>(syms)) {
            if (s == null || s.isEmpty() || livre(s) != null) continue;
            if (fichier(c, s).exists()) { ok.add(s); continue; }
            if (rang(c, s) == 2) continue;
            File non = absent(c, s); if (non.exists() && System.currentTimeMillis() - non.lastModified() < REESSAI) continue;
            if (ex == null) ex = Executors.newFixedThreadPool(4);
            f.put(s, ex.submit(() -> cherche(c, s)));
        }
        if (ex != null) ex.shutdown();
        for (Map.Entry<String, Future<Boolean>> x : f.entrySet()) {
            try { if (x.getValue().get()) ok.add(x.getKey()); }
            catch (ExecutionException e) { der = e.getCause() instanceof IOException ? (IOException) e.getCause() : new IOException(e.getCause()); }
            catch (InterruptedException e) { Thread.currentThread().interrupt(); throw new IOException(e); }
        }
        if (ok.isEmpty() && der != null) throw der;
        return ok;
    }

    /** Même chose sans jamais gêner l'appelant : un logo manquant n'empêche pas d'afficher un cours. */
    static void essaie(Context c, Collection<String> s) { try { charge(c, s); } catch (IOException | RuntimeException e) { android.util.Log.w("Embellie", "logos", e); } }

    private static boolean cherche(Context c, String s) throws IOException {
        IOException der = null;
        for (int i = 0; i < 2; i++) { try { if (prend(c, s, i)) return true; } catch (IOException e) { der = e; } }
        if (der != null) throw der;
        File non = absent(c, s); if (!non.createNewFile()) non.setLastModified(System.currentTimeMillis());
        return false;
    }

    private static boolean prend(Context c, String s, int i) throws IOException {
        byte[] o = telecharge(String.format(SOURCES[INVERSE.contains(s) ? 1 - i : i], nomFichier(s))); Bitmap b = o == null ? null : decode(o), n = b == null ? null : normalise(b);
        if (n == null) return false;
        File tmp = new File(fichier(c, s).getPath() + "." + Thread.currentThread().getId());
        try (FileOutputStream w = new FileOutputStream(tmp)) { n.compress(Bitmap.CompressFormat.PNG, 100, w); }
        Files.move(tmp.toPath(), fichier(c, s).toPath(), StandardCopyOption.REPLACE_EXISTING); note(c, s, i); memoire.remove(s); absent(c, s).delete(); return true;
    }

    /** null = le site répond que ce logo n'existe pas. */
    private static byte[] telecharge(String u) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(u).openConnection();
        try {
            h.setConnectTimeout(6000); h.setReadTimeout(8000); h.setRequestProperty("User-Agent", "Mozilla/5.0"); h.setRequestProperty("Accept", "image/png,image/*");
            int code = h.getResponseCode(); if (code == 404) return null; if (code != 200) throw new IOException("HTTP " + code);
            try (InputStream in = h.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
                while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 1 << 20) return null; }
                return o.toByteArray();
            }
        } finally { h.disconnect(); }
    }

    static Bitmap decode(byte[] o) {
        BitmapFactory.Options t = new BitmapFactory.Options(); t.inJustDecodeBounds = true; BitmapFactory.decodeByteArray(o, 0, o.length, t);
        if (t.outWidth < 16 || t.outHeight < 16) return null;
        t.inJustDecodeBounds = false; t.inSampleSize = Math.max(1, Math.max(t.outWidth, t.outHeight) / 512); return BitmapFactory.decodeByteArray(o, 0, o.length, t);
    }

    // ---- mise en rond ----
    private static int ecart(int a, int b) { return Math.max(Math.max(Math.abs(Color.red(a) - Color.red(b)), Math.abs(Color.green(a) - Color.green(b))), Math.abs(Color.blue(a) - Color.blue(b))); }

    /** Ramène n'importe quel logo à un carré qui se découpe en rond sans rien perdre. */
    static Bitmap normalise(Bitmap b) {
        int w = b.getWidth(), h = b.getHeight(); int[] p = new int[w * h]; b.getPixels(p, 0, w, 0, 0, w, h);
        int[] coins = {p[0], p[w - 1], p[(h - 1) * w], p[h * w - 1]}; boolean opaques = true, unis = true;
        for (int k : coins) { if (Color.alpha(k) < 250) opaques = false; if (ecart(k, coins[0]) > 14) unis = false; }
        if (opaques && !unis) { int c = Math.min(w, h); return pose(b, new Rect((w - c) / 2, (h - c) / 2, (w + c) / 2, (h + c) / 2), Color.WHITE, false, PX); }
        int fond = opaques ? coins[0] | 0xFF000000 : Color.WHITE, x0 = w, y0 = h, x1 = -1, y1 = -1; double lum = 0, poids = 0;
        for (int y = 0, i = 0; y < h; y++) for (int x = 0; x < w; x++, i++) {
            int a = Color.alpha(p[i]); if (opaques ? ecart(p[i], fond) < 18 : a < 24) continue;
            x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
            lum += a * (.2126 * Color.red(p[i]) + .7152 * Color.green(p[i]) + .0722 * Color.blue(p[i])) / 255; poids += a;
        }
        if (x1 < x0) return null; // image vide
        Rect r = new Rect(x0, y0, x1 + 1, y1 + 1);
        if (!opaques) {
            int plein = 0; for (int i = 0; i < 72; i++) { int x = (int) (r.exactCenterX() + .47 * r.width() * Math.cos(i * Math.PI / 36)), y = (int) (r.exactCenterY() + .47 * r.height() * Math.sin(i * Math.PI / 36)); if (Color.alpha(p[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]) > 200) plein++; }
            if (plein > 68 && Math.abs(r.width() - r.height()) < .08 * r.width()) return pose(b, r, Color.WHITE, false, PX); // déjà un disque ou un carré plein
            if (lum / poids > .85) fond = 0xFF14213D; // logo blanc : il lui faut un fond sombre
        }
        return pose(b, r, fond, true, PX);
    }

    /** contenu = garder tout le dessin dans le cercle (sinon il remplit le carré). */
    private static Bitmap pose(Bitmap b, Rect r, int fond, boolean contenu, int px) {
        Bitmap s = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888); Canvas c = new Canvas(s); c.drawColor(fond);
        float k = contenu ? px * .84f / (float) Math.hypot(r.width(), r.height()) : px / (float) Math.max(r.width(), r.height());
        if (contenu) k = Math.min(k, px * .66f / Math.max(r.height(), r.width() * .85f)); // un carré ne doit pas toucher le bord
        float l = r.width() * k / 2, m = r.height() * k / 2;
        c.drawBitmap(b, r, new RectF(px / 2f - l, px / 2f - m, px / 2f + l, px / 2f + m), new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG)); return s;
    }

    /** Disque blanc de rayon r, logo dedans ; à défaut de logo, les initiales. */
    static void dessine(Context cx, Canvas c, float x, float y, float r, String s, String nom) {
        if (s == null) return;
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG); p.setColor(Color.WHITE); c.drawCircle(x, y, r, p);
        float q = r * 26 / 28; Bitmap b = lis(cx, s);
        if (b != null) {
            float[] e = new float[9]; c.getMatrix().getValues(e); // réductions par moitiés : pas de crénelage en petit
            while (b.getWidth() > q * 4 * Math.max(.1f, e[0])) b = Bitmap.createScaledBitmap(b, b.getWidth() / 2, b.getHeight() / 2, true);
            BitmapShader t = new BitmapShader(b, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP); Matrix m = new Matrix(); m.setRectToRect(new RectF(0, 0, b.getWidth(), b.getHeight()), new RectF(x - q, y - q, x + q, y + q), Matrix.ScaleToFit.FILL); t.setLocalMatrix(m);
            p.setShader(t); c.drawCircle(x, y, q, p); return;
        }
        if (titre == null) titre = Typeface.createFromAsset(cx.getAssets(), "titre.ttf");
        p.setColor(hsl(ton(s), .42f, .34f)); c.drawCircle(x, y, q, p);
        p.setColor(Color.WHITE); p.setTypeface(titre); p.setTextAlign(Paint.Align.CENTER); p.setTextSize(r * 24 / 28); c.drawText(initiales(s, nom), x, y + r * 8.5f / 28, p);
    }
    private static int hsl(float h, float s, float l) { float v = l + s * Math.min(l, 1 - l); return Color.HSVToColor(new float[]{h, v == 0 ? 0 : 2 * (1 - l / v), v}); }
}
