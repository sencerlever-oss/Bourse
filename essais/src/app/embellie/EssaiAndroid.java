package app.embellie;

import static org.junit.Assert.*;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.*;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.RemoteViews;
import java.io.*; import java.nio.file.Files; import java.util.*;
import org.json.*;
import org.junit.*; import org.junit.runner.RunWith;
import org.robolectric.*; import org.robolectric.annotation.*;

/** Fait tourner le vrai code Android sur des données fictives : widget, notification, calculs. */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 36, qualifiers = "fr-rFR-w412dp-h915dp-420dpi") @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class EssaiAndroid {
    static final File D = new File(System.getProperty("essais"));
    Context c;
    void pose(String nom, boolean sansCours) throws Exception {
        c = RuntimeEnvironment.getApplication(); JSONObject d = new JSONObject(new String(Files.readAllBytes(new File(D, nom + ".json").toPath()), "UTF-8"));
        java.lang.reflect.Field m = Etat.class.getDeclaredField("memoire"); m.setAccessible(true); m.set(null, null);
        Etat.prefs(c).edit().clear().putString("etat", noms(d.getString("etat"))).commit();
        Files.write(new File(c.getNoBackupFilesDir(), "cours.json").toPath(), (sansCours ? "{}" : d.getJSONObject("cours").toString()).getBytes("UTF-8"));
        File l = new File(D, "logos"); if (l.isDirectory()) for (File f : l.listFiles()) Files.copy(f.toPath(), Logos.fichier(c, f.getName().replaceAll("\\.png$", "")).toPath(), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
        Notif.canaux(c);
    }
    static void png(Bitmap b, String n) throws Exception { try (OutputStream o = new FileOutputStream(new File(D, "vues/" + n + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); } }
    /** Applique le RemoteViews comme le ferait le lanceur, puis le photographie. */
    void widget(String n, float w, float h) throws Exception {
        float e = c.getResources().getDisplayMetrics().density; RemoteViews r = WidgetEmbellie.vue(c, w, h); FrameLayout p = new FrameLayout(c); View v = r.apply(c, p); p.addView(v);
        int W = Math.round(w * e), H = Math.round(h * e); p.measure(View.MeasureSpec.makeMeasureSpec(W, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(H, View.MeasureSpec.EXACTLY)); p.layout(0, 0, W, H);
        Bitmap b = Bitmap.createBitmap(W, H, Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); Path rond = new Path(); rond.addRoundRect(0, 0, W, H, 28 * e, 28 * e, Path.Direction.CW); k.clipPath(rond); p.draw(k); png(b, "w-" + n);
        System.out.println("widget " + n + " | " + v.findViewById(R.id.image).getContentDescription());
    }
    @Test public void widgets() throws Exception {
        pose("hausse", false); widget("grand-hausse", 380, 330); widget("moyen-hausse", 380, 200); widget("bandeau", 380, 90); widget("carre", 180, 200); widget("haut", 180, 330); widget("mini", 110, 90);
        pose("baisse", false); widget("moyen-baisse", 380, 200); widget("carre-baisse", 180, 200);
        pose("ferme", false); widget("ferme", 380, 200);
        pose("vide", false); widget("sans-ligne", 380, 330); widget("apercu", 380, 292);
        pose("vide", true); widget("neuf", 380, 200); widget("neuf-bandeau", 380, 90);
    }
    @Test public void notification() throws Exception {
        pose("hausse", false); Etat e = new Etat(c); NotificationManager nm = Notif.nm(c);
        for (String cible : new String[]{"pf", "MC.PA", "KER.PA"}) for (boolean ap : new boolean[]{true, false}) {
            Notification n = Notif.direct(c, Notif.vue(e, Etat.cours(c), cible), "Séance ouverte", ap); Bundle_(n);
            assertTrue("promotable", (n.flags & Notification.FLAG_ONGOING_EVENT) != 0 && n.hasTitle() && n.hasPromotableStyle() && !n.containsCustomViews() && !n.isGroupSummary() && !n.extras.getBoolean("android.colorized") && n.extras.getBoolean("android.requestPromotedOngoing")); nm.notify(9, n);
            Notification.ProgressStyle s = (Notification.ProgressStyle) Notification.Builder.recoverBuilder(c, n).getStyle();
            StringBuilder t = new StringBuilder(); int tot = 0; for (Notification.ProgressStyle.Segment x : s.getProgressSegments()) { t.append(x.getColor() == Notif.VERT ? '+' : x.getColor() == Notif.ROUGE ? '-' : '.'); tot += x.getLength(); }
            System.out.println("   progression " + s.getProgress() + "/" + tot + " " + t); assertTrue(s.getProgress() > 0 && s.getProgress() <= tot);
        }
        png(Formes.jeton(c, 1.2, 288, false, "MC.PA", e.nom("MC.PA")), "j-hausse"); png(Formes.jeton(c, -1.2, 288, false, "KER.PA", e.nom("KER.PA")), "j-baisse"); png(Formes.jeton(c, 0.0, 288, false, "^FCHI", e.nom("^FCHI")), "j-plat"); png(Formes.jeton(c, 1.2, 96, true, "AI.PA", e.nom("AI.PA")), "j-suivi");
        Notif.alertes(c, e, Etat.cours(c)); System.out.println("notifs " + nm.getActiveNotifications().length); int k = nm.getActiveNotifications().length;
        for (android.service.notification.StatusBarNotification x : nm.getActiveNotifications()) Bundle_(x.getNotification());
        Notif.alertes(c, new Etat(c), Etat.cours(c)); assertEquals("pas de double", k, nm.getActiveNotifications().length); System.out.println(Etat.pourEcran(c));
    }
    static void Bundle_(Notification n) { System.out.println("notif | " + n.extras.getString("android.title") + " | " + n.extras.getString("android.text") + " | puce " + n.getShortCriticalText() + " | " + n.extras.getString("android.subText") + " | actions " + (n.actions == null ? 0 : n.actions.length)); }
    @Test public void calculs() throws Exception {
        JSONObject r = new JSONObject();
        for (String n : new String[]{"hausse", "baisse", "ferme"}) { pose(n, false); Etat e = new Etat(c); Calcul.Pf pf = Calcul.portefeuille(e.lignes, Etat.cours(c)); r.put(n, res(pf)); }
        // devise étrangère, valeur en retard d'un jour, valeur inconnue
        pose("hausse", false); Map<String, Cote> m = Etat.cours(c); Cote u = m.get("BNP.PA"); u.c = "USD"; Cote f = Cote.de(m.get("EURUSD=X").json()); f.s = "USDEUR=X"; f.p = .853; f.pc = .851; m.put("USDEUR=X", f); Cote v = m.get("OR.PA"); v.t -= 86400; 
        r.put("mixte", res(Calcul.portefeuille(Arrays.asList(new Calcul.Ligne("BNP.PA", 3, 50), new Calcul.Ligne("OR.PA", 2, 100), new Calcul.Ligne("AI.PA", 1, 9), new Calcul.Ligne("BTC-EUR", .1, 5), new Calcul.Ligne("ZZZ", 1, 1)), m)));
        Files.write(new File(D, "java.json").toPath(), r.toString().getBytes("UTF-8"));
    }
    static JSONObject res(Calcul.Pf pf) throws Exception { Calcul.Courbe k = Calcul.courbe(pf); JSONArray p = new JSONArray(); for (int i = 0; i < k.t.length; i++) p.put(new JSONArray().put(k.t[i]).put(k.v[i])); return new JSONObject().put("v", pf.v).put("av", pf.av).put("cout", pf.cout).put("pct", pf.pct()).put("manque", new JSONArray(pf.manque)).put("de", k.de).put("a", k.a).put("pts", p); }
    /** Les noms que l'application enregistre avec l'état. */
    static String noms(String e) throws Exception {
        JSONObject o = new JSONObject(e), n = o.optJSONObject("noms"); if (n == null) o.put("noms", n = new JSONObject());
        String[] v = {"AI.PA", "Air Liquide", "TTE.PA", "TotalEnergies", "AIR.PA", "Airbus", "MC.PA", "LVMH", "RMS.PA", "Hermès", "KER.PA", "Kering", "BTC-EUR", "Bitcoin"};
        for (int i = 0; i < v.length; i += 2) if (!n.has(v[i])) n.put(v[i], v[i + 1]);
        return o.toString();
    }
}
