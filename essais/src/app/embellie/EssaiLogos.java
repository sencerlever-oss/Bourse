package app.embellie;

import static org.junit.Assert.*;
import android.content.Context;
import android.graphics.*;
import java.io.*; import java.nio.file.*; import java.util.*;
import org.json.*;
import org.junit.*; import org.junit.runner.RunWith;
import org.robolectric.*; import org.robolectric.annotation.*;

/** Logos : correspondances, téléchargement réel (-Dreseau=1), normalisation, initiales. */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 36, qualifiers = "fr-rFR-w412dp-h915dp-420dpi") @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class EssaiLogos {
    static final String[] LIVRES = "^FCHI ^SBF120 ^STOXX50E ^GDAXI ^FTSE ^GSPC ^IXIC ^N225 ^HSI FTSEMIB.MI 000001.SS EURUSD=X EUR=X GBPUSD=X EURGBP=X USDEUR=X JPY=X GC=F SI=F BZ=F CL=F NG=F HG=F BTC-EUR ETH-USD SOL-EUR XLM-EUR PEPE-EUR BRK-B MC.PA AAPL".split(" ");
    static final String[] NOMS = {"MC.PA", "LVMH", "ZZ.PA", "Société Générale", "EL.PA", "EssilorLuxottica", "X", "", "OR.PA", "L’Oréal", "CW8.PA", "Amundi MSCI World", "DG.PA", "Vinci SA"};
    @Test public void correspondances() throws Exception {
        JSONObject r = new JSONObject(), l = new JSONObject(), i = new JSONObject(); for (String s : LIVRES) l.put(s, Logos.livre(s) == null ? JSONObject.NULL : Logos.livre(s));
        for (int k = 0; k < NOMS.length; k += 2) i.put(NOMS[k] + "|" + NOMS[k + 1], Logos.initiales(NOMS[k], NOMS[k + 1]) + " " + Logos.ton(NOMS[k]));
        Context c = RuntimeEnvironment.getApplication(); for (String s : LIVRES) if (Logos.livre(s) != null) assertNotNull(s, Logos.lis(c, s));
        JSONObject f = new JSONObject(); for (double p : new double[]{0, .05, .1, .4, 1.2, 4, 9, -.1, -1.2, -7}) { JSONArray a = new JSONArray(); for (float v : Formes.pour(p)) a.put(v); f.put(String.valueOf(p), a); }
        Files.write(new File(EssaiAndroid.D, "java-logos.json").toPath(), r.put("livre", l).put("initiales", i).put("formes", f).toString().getBytes("UTF-8"));
    }
    @Test public void reseau() throws Exception {
        Assume.assumeTrue(System.getProperty("reseau") != null); Context c = RuntimeEnvironment.getApplication();
        List<String> s = new ArrayList<>(Arrays.asList("MC.PA TTE.PA OR.PA RMS.PA SAN.PA AIR.PA SU.PA AI.PA BNP.PA CS.PA SAF.PA EL.PA DG.PA BN.PA KER.PA ACA.PA CW8.PA AAPL MSFT NVDA SHEL.L SAP.DE BRK-B ZZZZQQ.PA ^FCHI".split(" ")));
        long t = System.currentTimeMillis(); Set<String> ok = Logos.charge(c, s); System.out.println("reçus " + ok.size() + "/" + s.size() + " en " + (System.currentTimeMillis() - t) + " ms : " + ok);
        assertFalse(ok.contains("ZZZZQQ.PA")); assertTrue(ok.contains("MC.PA") && ok.contains("SHEL.L"));
        t = System.currentTimeMillis(); assertEquals(ok, Logos.charge(c, s)); System.out.println("relus en " + (System.currentTimeMillis() - t) + " ms");
        JSONObject j = MainActivity.logos(c, new JSONArray(s)); for (String x : s) if (ok.contains(x) && Logos.livre(x) == null) assertTrue(x, j.getString(x).startsWith("data:image/png;base64,iVBOR"));
        byte[] un = Files.readAllBytes(Logos.fichier(c, "AIR.PA").toPath()); assertTrue(Logos.change(c, "AIR.PA")); assertFalse(Arrays.equals(un, Files.readAllBytes(Logos.fichier(c, "AIR.PA").toPath())));
        assertFalse(Logos.change(c, "AIR.PA")); assertNull(Logos.lis(c, "AIR.PA")); assertFalse(Logos.charge(c, Arrays.asList("AIR.PA")).contains("AIR.PA")); // initiales choisies : on ne redemande pas
        assertTrue(Logos.change(c, "AIR.PA")); assertArrayEquals(un, Files.readAllBytes(Logos.fichier(c, "AIR.PA").toPath())); assertFalse(Logos.change(c, "ZZZZQQ.PA"));
        File d = new File(EssaiAndroid.D, "logos"); d.mkdirs(); for (String x : ok) if (Logos.livre(x) == null) Files.copy(Logos.fichier(c, x).toPath(), new File(d, x + ".png").toPath(), StandardCopyOption.REPLACE_EXISTING);
    }
    @Test public void planche() throws Exception {
        EssaiAndroid a = new EssaiAndroid(); a.pose("hausse", false); Etat e = new Etat(a.c); String[] s = "MC.PA TTE.PA OR.PA RMS.PA SAN.PA AIR.PA SU.PA AI.PA BNP.PA CS.PA SAF.PA EL.PA DG.PA BN.PA KER.PA ACA.PA CW8.PA AAPL MSFT NVDA SHEL.L SAP.DE BRK-B ZZZZQQ.PA ^FCHI BTC-EUR GC=F EURUSD=X".split(" ");
        Bitmap b = Bitmap.createBitmap(7 * 150, 4 * 150, Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); k.drawColor(0xFFD3F3E4);
        for (int i = 0; i < s.length; i++) k.drawBitmap(Formes.jeton(a.c, (i % 5 - 2) * 1.1, 150, false, s[i], e.nom(s[i])), i % 7 * 150, i / 7 * 150, null);
        EssaiAndroid.png(b, "logos");
    }
    /** Montants masqués : plus aucun euro, ni dans le widget, ni dans son texte lu à voix haute, ni dans la notification. Puis widget des favoris, puis sauvegarde. */
    @Test public void options() throws Exception {
        EssaiAndroid a = new EssaiAndroid(); a.pose("hausse", false); JSONObject o = new JSONObject(Etat.prefs(a.c).getString("etat", "{}"));
        o.getJSONObject("direct").put("montants", true); regle(a, o, new JSONObject()); assertTrue(titre(a).contains("€")); Paysage p = new Paysage(a.c, 380, 200); p.dessine(); assertTrue(p.description, p.description.contains("€"));
        regle(a, o, new JSONObject().put("masque", true)); assertFalse(titre(a).contains("€")); p = new Paysage(a.c, 380, 200); p.dessine(); assertFalse(p.description, p.description.contains("€")); a.widget("masque", 380, 200); a.widget("masque-carre", 180, 200);
        regle(a, o, new JSONObject().put("widget", "fav")); p = new Paysage(a.c, 380, 330); p.dessine(); assertTrue(p.description, p.description.startsWith(new Etat(a.c).nom("MC.PA") + " ")); assertFalse(p.montrees.contains("MC.PA")); assertEquals("RMS.PA", p.montrees.get(0)); a.widget("favoris", 380, 330);
        o.put("favoris", new JSONArray()); regle(a, o, new JSONObject().put("widget", "fav")); p = new Paysage(a.c, 380, 330); p.dessine(); assertTrue(p.description, p.description.startsWith("CAC 40"));
        File f = new File(a.c.getCacheDir(), "s.json"); assertTrue(MainActivity.ecris(a.c, android.net.Uri.fromFile(f))); JSONObject lu = new JSONObject(MainActivity.lisTexte(a.c, android.net.Uri.fromFile(f))); System.out.println("sauvegarde " + lu.names());
    }
    static void regle(EssaiAndroid a, JSONObject o, JSONObject opt) throws Exception { Etat.prefs(a.c).edit().putString("etat", o.put("options", opt).toString()).commit(); }
    static String titre(EssaiAndroid a) { return Notif.vue(new Etat(a.c), Etat.cours(a.c), "pf").titre; }
}
