package app.embellie;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Réglages, lignes et derniers cours, gardés sur le téléphone. */
final class Etat {
    static final String[][] INDICES = {{"^FCHI", "CAC 40"}, {"^STOXX50E", "Euro Stoxx 50"}, {"^GSPC", "S&P 500"}, {"^IXIC", "Nasdaq"}, {"^GDAXI", "DAX"}, {"EURUSD=X", "Euro en dollars"}};
    private static final Object VERROU = new Object();
    private static Map<String, Cote> memoire;

    final Context cx; final JSONObject o;
    final List<Calcul.Ligne> lignes = new ArrayList<>(); final List<String> favoris = new ArrayList<>();
    boolean actif, montants, masque; String cible = "pf", widget = "pf";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("embellie", Context.MODE_PRIVATE); }

    Etat(Context c) {
        cx = c.getApplicationContext(); JSONObject j;
        try { j = new JSONObject(prefs(c).getString("etat", "{}")); } catch (JSONException e) { j = new JSONObject(); }
        o = j;
        JSONArray l = j.optJSONArray("lignes"), f = j.optJSONArray("favoris"); JSONObject d = j.optJSONObject("direct");
        for (int i = 0; l != null && i < l.length(); i++) { JSONObject x = l.optJSONObject(i); if (x != null) lignes.add(new Calcul.Ligne(x.optString("s"), x.optDouble("q", 0), x.optDouble("pru", 0))); }
        for (int i = 0; f != null && i < f.length(); i++) favoris.add(f.optString(i));
        if (d != null) { actif = d.optBoolean("actif"); montants = d.optBoolean("montants"); cible = d.optString("cible", "pf"); }
        JSONObject p = j.optJSONObject("options"); if (p != null) { masque = p.optBoolean("masque"); widget = p.optString("widget", "pf"); }
    }

    String nom(String s) {
        JSONObject n = o.optJSONObject("noms"); if (n != null && n.has(s)) return n.optString(s);
        for (String[] i : INDICES) if (i[0].equals(s)) return i[1];
        Cote q = cours(cx).get(s); return q == null || q.n.isEmpty() ? s : q.n;
    }

    /** Tout ce qu'il faut actualiser en arrière-plan. */
    Set<String> symboles() {
        Set<String> r = new LinkedHashSet<>();
        for (Calcul.Ligne l : lignes) r.add(l.s);
        r.addAll(favoris); JSONArray a = o.optJSONArray("alertes");
        for (int i = 0; a != null && i < a.length(); i++) r.add(a.optJSONObject(i).optString("s"));
        if (!"pf".equals(cible)) r.add(cible);
        r.add("^FCHI"); if (lignes.size() + favoris.size() < 4) for (String[] i : INDICES) r.add(i[0]);
        return r;
    }

    /** Valeurs suivies par la notification pour une cible donnée. */
    List<String> suivies(String c) {
        List<String> r = new ArrayList<>();
        if (!"pf".equals(c)) r.add(c); else if (lignes.isEmpty()) r.add("^FCHI"); else for (Calcul.Ligne l : lignes) r.add(l.s);
        return r;
    }

    // ---- cours ----
    private static File fichier(Context c) { return new File(c.getNoBackupFilesDir(), "cours.json"); }

    static Map<String, Cote> cours(Context c) {
        synchronized (VERROU) {
            if (memoire == null) {
                memoire = new LinkedHashMap<>();
                try { JSONObject j = new JSONObject(new String(Files.readAllBytes(fichier(c).toPath()), StandardCharsets.UTF_8)); for (java.util.Iterator<String> i = j.keys(); i.hasNext(); ) { String k = i.next(); memoire.put(k, Cote.de(j.getJSONObject(k))); } }
                catch (IOException | JSONException e) { /* premier lancement */ }
            }
            return new LinkedHashMap<>(memoire);
        }
    }

    /** Charge les cours et les devises qui vont avec, puis les garde. */
    static Map<String, Cote> actualise(Context c, Collection<String> s) throws IOException {
        Map<String, Cote> r = Yahoo.charge(s); Set<String> fx = new LinkedHashSet<>();
        for (Cote q : r.values()) if (!"EUR".equals(q.c) && !q.ty.equals("INDEX") && !q.continu() && !r.containsKey(q.c + "EUR=X")) fx.add(q.c + "EUR=X");
        if (!fx.isEmpty()) try { r.putAll(Yahoo.charge(fx)); } catch (IOException e) { /* on garde le dernier change connu */ }
        synchronized (VERROU) {
            cours(c); memoire.putAll(r);
            try {
                JSONObject j = new JSONObject(); for (Cote q : memoire.values()) j.put(q.s, q.json());
                File tmp = new File(fichier(c).getPath() + ".tmp"); Files.write(tmp.toPath(), j.toString().getBytes(StandardCharsets.UTF_8));
                Files.move(tmp.toPath(), fichier(c).toPath(), StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException | JSONException e) { android.util.Log.w("Embellie", "cours non gardés", e); }
        }
        return r;
    }

    // ---- alertes déclenchées : tenues à part pour qu'un enregistrement de l'écran ne les efface pas ----
    private static JSONObject faits(Context c) { try { return new JSONObject(prefs(c).getString("faits", "{}")); } catch (JSONException e) { return new JSONObject(); } }

    static void declenche(Context c, String id, long t) {
        synchronized (VERROU) { try { JSONObject f = faits(c); f.put(id, new JSONObject().put("t", t)); prefs(c).edit().putString("faits", f.toString()).commit(); } catch (JSONException e) { throw new IllegalStateException(e); } }
    }

    static boolean faite(Context c, JSONObject a) { return a.has("fait") || faits(c).has(a.optString("id")); }

    static String pourEcran(Context c) throws JSONException {
        synchronized (VERROU) {
            String t = prefs(c).getString("etat", ""); if (t.isEmpty()) return "";
            JSONObject o = new JSONObject(t), f = faits(c); JSONArray a = o.optJSONArray("alertes");
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject x = a.getJSONObject(i), k = f.optJSONObject(x.optString("id")); if (k != null) { x.put("fait", k.getLong("t")); k.put("vu", true); } }
            prefs(c).edit().putString("faits", f.toString()).commit(); return o.toString();
        }
    }

    static void sauver(Context c, String t) throws JSONException {
        synchronized (VERROU) {
            JSONObject o = new JSONObject(t), f = faits(c), g = new JSONObject(); JSONArray a = o.optJSONArray("alertes");
            // réactivée par l'utilisateur = l'écran connaissait le déclenchement et ne le porte plus
            for (int i = 0; a != null && i < a.length(); i++) { JSONObject x = a.getJSONObject(i); String id = x.optString("id"); JSONObject k = f.optJSONObject(id); if (k != null && (x.has("fait") || !k.optBoolean("vu"))) g.put(id, k); }
            prefs(c).edit().putString("etat", t).putString("faits", g.toString()).commit();
        }
    }
}
