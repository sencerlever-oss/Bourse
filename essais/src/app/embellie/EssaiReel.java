package app.embellie;

import static org.junit.Assert.*;
import java.io.File; import java.nio.file.Files; import java.util.*;
import org.json.*;
import org.junit.*; import org.junit.runner.RunWith;
import org.robolectric.*; import org.robolectric.annotation.*;

/** Fait passer de vraies réponses de Yahoo (essais/reel, 24/12/2026 à 20 h 45 UTC) dans le lecteur de cours, puis dans le widget et la notification. */
@RunWith(RobolectricTestRunner.class) @Config(sdk = 36, qualifiers = "fr-rFR-w412dp-h915dp-420dpi") @GraphicsMode(GraphicsMode.Mode.NATIVE)
public class EssaiReel {
    static final long NOW = 1798145144L; // 24/12/2026 20:45:44 UTC
    static String lis(String n) throws Exception { return new String(Files.readAllBytes(new File(EssaiAndroid.D, "reel/" + n + ".json").toPath()), "UTF-8"); }
    static void dit(Cote q) { System.out.printf(Locale.FRANCE, "%-9s %-28.28s %12.4f %s  %+.2f %%  %d pts  bas %.4f haut %.4f  ouvert %b%n", q.s, q.n, q.p, q.c, q.pct(), q.hp.length, q.lo, q.hi, q.ouvert(NOW)); }
    @Test public void fiches() throws Exception {
        String txt = "{\"chart\":{\"result\":[{\"meta\":{\"currency\":\"GBp\",\"fiftyTwoWeekHigh\":4000,\"fiftyTwoWeekLow\":2500},\"events\":{\"dividends\":{\"200\":{\"amount\":30,\"date\":200},\"100\":{\"amount\":25,\"date\":100}}}}]}}";
        JSONObject f = Yahoo.ficheDe(txt); assertEquals(40, f.getDouble("hi"), 1e-9); assertEquals(25, f.getDouble("lo"), 1e-9);
        assertEquals("[[100,0.25],[200,0.3]]", f.getJSONArray("div").toString());
        assertEquals(0, Yahoo.ficheDe("{\"chart\":{\"result\":[{\"meta\":{\"currency\":\"EUR\"}}]}}").getJSONArray("div").length());
        if (System.getenv("RESEAU") != null) for (String s : new String[]{"MC.PA", "SHEL.L", "AAPL", "CW8.PA"}) {
            JSONObject r = Yahoo.fiche(s); JSONArray d = r.getJSONArray("div"); System.out.println("fiche " + s + " " + r.get("lo") + "–" + r.get("hi") + ", " + d.length() + " dividendes" + (d.length() > 0 ? ", dernier " + d.getJSONArray(d.length() - 1) : ""));
            assertTrue(r.getDouble("hi") > r.getDouble("lo") && r.getDouble("lo") > 0); if (!s.equals("CW8.PA")) assertTrue(d.length() >= 5);
        }
    }

    @Test public void lecture() throws Exception {
        Map<String, Cote> m = Yahoo.lotDe(lis("spark"), NOW); for (Cote q : m.values()) dit(q);
        assertEquals(7, m.size()); assertFalse(m.containsKey("ZZZZINCONNU"));
        assertEquals(38.36, m.get("SHEL.L").p, 1e-9); assertEquals("GBP", m.get("SHEL.L").c); assertEquals(38.215, m.get("SHEL.L").pc, 1e-9);
        String[][] un = {{"^FCHI", "fchi"}, {"MC.PA", "mc"}, {"BTC-EUR", "btc"}, {"SHEL.L", "shel"}, {"AAPL", "aapl"}};
        for (String[] u : un) { Cote a = Yahoo.seulDe(u[0], lis(u[1]), NOW), b = m.get(u[0]); assertEquals(u[0], a.p, b.p, 1e-6); assertEquals(u[0], a.pc, b.pc, 1e-6); assertEquals(a.c, b.c); assertEquals(a.st, b.st);
            for (int i = 0; i < a.hp.length; i++) { assertTrue(u[0] + " point " + i, a.hp[i] > a.p * .8 && a.hp[i] < a.p * 1.2); if (i > 0) assertTrue(a.ht[i] >= a.ht[i - 1]); } }
        assertNull(Yahoo.seulDe("ZZZZINCONNU", lis("inconnu"), NOW));
        for (String g : new String[]{"g5d", "g1mo", "g1y", "g5y"}) { JSONArray a = Yahoo.grapheDe(lis(g)); System.out.println(g + " " + a.length() + " points, " + a.getJSONArray(0) + " → " + a.getJSONArray(a.length() - 1)); assertTrue(a.length() > 100); }
        for (String r : new String[]{"r1", "r2", "r3", "r4"}) { JSONArray a = Yahoo.chercheDe(lis(r)); StringBuilder b = new StringBuilder(); for (int i = 0; i < a.length(); i++) b.append(a.getJSONObject(i).getString("s")).append(" [").append(a.getJSONObject(i).getString("x")).append("] "); System.out.println(r + " " + b); assertTrue(a.length() > 0); }
        Horaires h = Horaires.de(Arrays.asList("MC.PA", "AIR.PA"), m, NOW); System.out.println("Paris : ouvert " + h.ouvert + ", prochaine " + java.time.Instant.ofEpochSecond(h.prochaine)); assertFalse(h.ouvert); assertEquals("2026-12-28T08:00:00Z", java.time.Instant.ofEpochSecond(h.prochaine).toString());
        Cote mc = m.get("MC.PA"), cac = m.get("^FCHI"); assertEquals("2026-12-24T13:05:00Z", java.time.Instant.ofEpochSecond(mc.en).toString()); assertEquals("2026-12-24T18:00:00Z", java.time.Instant.ofEpochSecond(m.get("AAPL").en).toString());
        assertTrue(cac.ht[cac.ht.length - 1] <= cac.en); assertEquals(cac.p, cac.hp[cac.hp.length - 1], 0); assertTrue(mc.ouvert(mc.en - 60)); assertFalse(mc.ouvert(mc.en + 60));
        // le lendemain matin (férié), Yahoo peut annoncer une séance qui n'aura pas lieu
        JSONObject j = new JSONObject(lis("mc")); JSONObject reg = j.getJSONObject("chart").getJSONArray("result").getJSONObject(0).getJSONObject("meta").getJSONObject("currentTradingPeriod").getJSONObject("regular"); reg.put("start", reg.getLong("start") + 86400).put("end", reg.getLong("end") + 86400);
        Cote noel = Yahoo.seulDe("MC.PA", j.toString(), NOW + 43200); assertFalse(noel.ouvert(reg.getLong("start") + 60)); assertEquals(mc.st, noel.st); assertEquals(mc.en, noel.en);
        // un lendemain ordinaire s'ouvre normalement
        reg.put("start", reg.getLong("start") + 3 * 86400).put("end", reg.getLong("end") + 3 * 86400); Cote lundi = Yahoo.seulDe("MC.PA", j.toString(), NOW + 3 * 86400); assertTrue(lundi.ouvert(reg.getLong("start") + 60)); assertEquals("2026-12-28T16:30:00Z", java.time.Instant.ofEpochSecond(lundi.nen).toString());
        assertEquals("2026-04-05", Feries.paques(2026).toString()); assertEquals("2027-03-28", Feries.paques(2027).toString()); assertEquals("2028-04-16", Feries.paques(2028).toString());
        for (String x : new String[]{"LVMH Moët Hennessy - Louis Vuitton, Société Européenne", "L'Air Liquide S.A.", "Apple Inc.", "Shell plc", "Amundi Index Solutions - Amundi MSCI World Swap UCITS ETF EUR Acc", "AXA SA", "Bitcoin EUR"}) System.out.println(Yahoo.court(x));
    }
    @Test public void affichage() throws Exception {
        EssaiAndroid a = new EssaiAndroid(); a.pose("vide", true); Map<String, Cote> m = Yahoo.lotDe(lis("spark"), NOW);
        m.put("USDEUR=X", taux(m.get("EURUSD=X"))); JSONObject o = new JSONObject(); for (Cote q : m.values()) o.put(q.s, q.json());
        Etat.prefs(a.c).edit().putString("etat", "{\"lignes\":[{\"s\":\"MC.PA\",\"q\":4,\"pru\":350},{\"s\":\"AIR.PA\",\"q\":6,\"pru\":141},{\"s\":\"AAPL\",\"q\":3,\"pru\":180}],\"favoris\":[\"BTC-EUR\",\"SHEL.L\"],\"alertes\":[],\"noms\":{},\"direct\":{\"actif\":true,\"cible\":\"pf\",\"montants\":true}}").commit();
        java.lang.reflect.Field f = Etat.class.getDeclaredField("memoire"); f.setAccessible(true); f.set(null, null);
        Files.write(new File(a.c.getNoBackupFilesDir(), "cours.json").toPath(), o.toString().getBytes("UTF-8"));
        Files.write(new File(EssaiAndroid.D, "reel/cours.json").toPath(), o.toString().getBytes("UTF-8")); a.widget("reel-grand", 380, 330); a.widget("reel-moyen", 380, 200); a.widget("reel-carre", 180, 200);
        Etat e = new Etat(a.c); Calcul.Pf pf = Calcul.portefeuille(e.lignes, m); System.out.printf(Locale.FRANCE, "portefeuille %.2f  veille %.2f  coût %.2f  %+.3f %%  manque %s%n", pf.v, pf.av, pf.cout, pf.pct(), pf.manque);
        double t = 1 / 1.0707, tv = 1 / 1.068, v = 4 * 373.2 + 6 * 210.2 + 3 * 345.67 * t; assertEquals(v, pf.v, .02);
        for (String c : new String[]{"pf", "MC.PA"}) EssaiAndroid.Bundle_(Notif.direct(a.c, Notif.vue(e, Etat.cours(a.c), c), "Séance terminée", false));
    }
    static Cote taux(Cote u) throws Exception { Cote q = Cote.de(u.json()); q.s = "USDEUR=X"; q.p = 1 / u.p; q.pc = 1 / u.pc; q.c = "EUR"; q.ht = new long[0]; q.hp = new double[0]; return q; }
}
