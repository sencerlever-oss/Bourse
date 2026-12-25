package app.embellie;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/** Lecture des cours sur Yahoo Finance (service public non officiel, parfois différé). */
final class Yahoo {
    private Yahoo() {}
    private static final String[] HOTES = {"https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"};
    private static final int LOT = 20;

    private static String lis(String chemin) throws IOException {
        IOException der = null;
        for (String h : HOTES) {
            HttpURLConnection c = (HttpURLConnection) new URL(h + chemin).openConnection();
            try {
                c.setConnectTimeout(8000); c.setReadTimeout(10000);
                c.setRequestProperty("User-Agent", "Mozilla/5.0"); c.setRequestProperty("Accept", "application/json");
                int code = c.getResponseCode();
                if (code == 404) throw new java.io.FileNotFoundException(chemin);
                if (code != 200) { der = new IOException("HTTP " + code); continue; }
                try (InputStream in = c.getInputStream()) {
                    ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
                    while ((n = in.read(b)) > 0) o.write(b, 0, n);
                    return new String(o.toByteArray(), StandardCharsets.UTF_8);
                }
            } catch (java.io.FileNotFoundException e) { throw e;
            } catch (IOException e) { der = e;
            } finally { c.disconnect(); }
        }
        throw der;
    }

    private static String enc(String s) { try { return URLEncoder.encode(s, "UTF-8"); } catch (java.io.UnsupportedEncodingException e) { throw new AssertionError(e); } }

    /** Cours du jour. Les valeurs introuvables manquent simplement dans la réponse ; exception si rien n'a répondu. */
    static Map<String, Cote> charge(Collection<String> symboles) throws IOException {
        List<String> S = new ArrayList<>(symboles);
        Map<String, Cote> r = new LinkedHashMap<>();
        if (S.isEmpty()) return r;
        ExecutorService ex = Executors.newFixedThreadPool(5);
        IOException der = null;
        try {
            List<Future<Map<String, Cote>>> f = new ArrayList<>();
            if (S.size() > 3) for (int i = 0; i < S.size(); i += LOT) { List<String> l = S.subList(i, Math.min(S.size(), i + LOT)); f.add(ex.submit(() -> lot(l))); }
            for (Future<Map<String, Cote>> k : f) try { r.putAll(k.get()); } catch (Exception e) { /* repris un par un ci-dessous */ }
            Map<String, Future<Cote>> un = new LinkedHashMap<>();
            for (String s : S) if (!r.containsKey(s)) un.put(s, ex.submit(() -> seul(s)));
            for (Map.Entry<String, Future<Cote>> e : un.entrySet()) try { r.put(e.getKey(), e.getValue().get()); }
            catch (java.util.concurrent.ExecutionException x) { if (x.getCause() instanceof IOException && !(x.getCause() instanceof java.io.FileNotFoundException)) der = (IOException) x.getCause(); }
            catch (InterruptedException x) { Thread.currentThread().interrupt(); throw new IOException(x); }
        } finally { ex.shutdownNow(); }
        if (r.isEmpty() && der != null) throw der;
        return r;
    }

    private static Map<String, Cote> lot(List<String> l) throws Exception {
        StringBuilder b = new StringBuilder(); for (String s : l) b.append(b.length() > 0 ? "," : "").append(enc(s));
        return lotDe(lis("/v7/finance/spark?symbols=" + b + "&range=1d&interval=5m"), maintenant());
    }

    static Map<String, Cote> lotDe(String txt, long now) throws JSONException {
        Map<String, Cote> r = new LinkedHashMap<>();
        JSONArray a = new JSONObject(txt).getJSONObject("spark").optJSONArray("result");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i); JSONArray rep = o.optJSONArray("response");
            if (rep == null || rep.length() == 0) continue;
            try { Cote q = cote(o.getString("symbol"), rep.getJSONObject(0), now); if (q != null) r.put(q.s, q); } catch (JSONException e) { /* reprise individuelle */ }
        }
        return r;
    }

    private static Cote seul(String s) throws Exception {
        Cote q = seulDe(s, lis("/v8/finance/chart/" + enc(s) + "?range=1d&interval=5m"), maintenant());
        if (q == null) throw new java.io.FileNotFoundException(s);
        return q;
    }

    static Cote seulDe(String s, String txt, long now) throws JSONException {
        JSONArray a = new JSONObject(txt).getJSONObject("chart").optJSONArray("result");
        return a == null || a.length() == 0 ? null : cote(s, a.getJSONObject(0), now);
    }

    private static double num(JSONObject o, String... cles) { for (String k : cles) { double v = o.optDouble(k, Double.NaN); if (!Double.isNaN(v) && v != 0) return v; } return Double.NaN; }
    /** « LVMH Moët Hennessy - Louis Vuitton, Société Européenne » → « LVMH Moët Hennessy - Louis Vuitton ». */
    static String court(String n) {
        String r = n.replaceFirst("^Amundi Index Solutions - ", "").replace(" UCITS", "").replaceFirst(",? (Société (Européenne|Anonyme|européenne|anonyme)|Inc\\.?|Incorporated|Corporation|Corp\\.?|plc|PLC|S\\.?A\\.?|SE|N\\.?V\\.?|S\\.p\\.A\\.|AG|SCA|Ltd\\.?|Limited)$", "").trim();
        return r.isEmpty() ? n : r;
    }
    /** Londres, Tel-Aviv et Johannesburg cotent en centièmes. */
    private static double diviseur(String c) { return "GBp".equals(c) || "GBX".equals(c) || "ILA".equals(c) || "ZAc".equals(c) ? 100 : 1; }

    static Cote cote(String s, JSONObject res, long now) throws JSONException {
        JSONObject m = res.getJSONObject("meta"); Cote q = new Cote();
        String dev = m.optString("currency", "EUR"); double d = diviseur(dev);
        q.s = s; q.c = "GBp".equals(dev) || "GBX".equals(dev) ? "GBP" : "ILA".equals(dev) ? "ILS" : "ZAc".equals(dev) ? "ZAR" : dev;
        q.n = court(m.optString("longName", m.optString("shortName", ""))); q.ty = m.optString("instrumentType", "EQUITY"); q.x = m.optString("fullExchangeName", m.optString("exchangeName", ""));
        q.tz = m.optString("exchangeTimezoneName", "Europe/Paris"); q.at = now;
        points(res, d, q);
        double p = num(m, "regularMarketPrice"); int n = q.hp.length;
        if (Double.isNaN(p)) { if (n == 0) return null; q.p = q.hp[n - 1]; } else q.p = p / d;
        double pc = num(m, "previousClose", "chartPreviousClose"); q.pc = Double.isNaN(pc) ? 0 : pc / d;
        q.t = m.optLong("regularMarketTime", n > 0 ? q.ht[n - 1] : now);
        JSONObject cp = m.optJSONObject("currentTradingPeriod"), reg = cp == null ? null : cp.optJSONObject("regular");
        q.nst = reg == null ? (n > 0 ? q.ht[0] : q.t) : reg.optLong("start"); q.nen = reg == null ? q.nst + 30600 : reg.optLong("end");
        // Avant l'ouverture, Yahoo annonce la prochaine séance avec les cours de la précédente.
        long rec = q.t < q.nst ? (q.nst - q.t + 86399) / 86400 * 86400 : 0;
        q.st = q.nst - rec; q.en = q.nen - rec;
        if (!q.continu()) {
            q.en = Feries.fin(q.st, q.en, q.tz); q.nen = Feries.fin(q.nst, q.nen, q.tz);
            if (rec > 0 && Feries.ferme(Feries.jour(q.nst, q.tz), q.tz)) { q.nst = q.st; q.nen = q.en; }
            int k = n; while (k > 1 && q.ht[k - 1] > q.en) k--; // un indice est encore diffusé après la clôture
            if (k < n) { q.ht = java.util.Arrays.copyOf(q.ht, k); q.hp = java.util.Arrays.copyOf(q.hp, k); n = k; }
        }
        double hi = num(m, "regularMarketDayHigh"), lo = num(m, "regularMarketDayLow");
        if (Double.isNaN(hi) || Double.isNaN(lo)) { q.hi = q.lo = q.p; for (double v : q.hp) { q.hi = Math.max(q.hi, v); q.lo = Math.min(q.lo, v); } } else { q.hi = hi / d; q.lo = lo / d; }
        if (n > 0 && q.t > q.ht[n - 1] && q.t <= q.en) { q.ht = java.util.Arrays.copyOf(q.ht, n + 1); q.hp = java.util.Arrays.copyOf(q.hp, n + 1); q.ht[n] = q.t; q.hp[n] = q.p; }
        else if (n > 0) q.hp[n - 1] = q.p;
        return q;
    }

    private static void points(JSONObject res, double d, Cote q) {
        JSONArray T = res.optJSONArray("timestamp"); JSONObject ind = res.optJSONObject("indicators");
        JSONArray qu = ind == null ? null : ind.optJSONArray("quote"); JSONObject q0 = qu == null ? null : qu.optJSONObject(0); JSONArray C = q0 == null ? null : q0.optJSONArray("close");
        if (T == null || C == null) return;
        int k = 0, max = Math.min(T.length(), C.length()); long[] t = new long[max]; double[] v = new double[max];
        for (int i = 0; i < max; i++) { double c = C.optDouble(i, Double.NaN); if (Double.isNaN(c)) continue; t[k] = T.optLong(i); v[k++] = c / d; }
        q.ht = java.util.Arrays.copyOf(t, k); q.hp = java.util.Arrays.copyOf(v, k);
    }

    static JSONArray graphe(String s, String plage) throws IOException, JSONException {
        String pas = "5d".equals(plage) ? "15m" : "1mo".equals(plage) ? "60m" : "5y".equals(plage) ? "1wk" : "1d";
        return grapheDe(lis("/v8/finance/chart/" + enc(s) + "?range=" + plage + "&interval=" + pas));
    }

    static JSONArray grapheDe(String txt) throws JSONException {
        JSONObject r = new JSONObject(txt).getJSONObject("chart").getJSONArray("result").getJSONObject(0);
        Cote q = new Cote(); points(r, diviseur(r.getJSONObject("meta").optString("currency", "EUR")), q);
        JSONArray a = new JSONArray(); int saut = Math.max(1, q.ht.length / 400);
        for (int i = 0; i < q.ht.length; i++) if (i % saut == 0 || i == q.ht.length - 1) a.put(new JSONArray().put(q.ht[i]).put(Cote.arr(q.hp[i])));
        return a;
    }

    /** Dividendes versés sur cinq ans et bornes du cours sur un an. */
    static JSONObject fiche(String s) throws IOException, JSONException {
        return ficheDe(lis("/v8/finance/chart/" + enc(s) + "?range=5y&interval=1mo&events=div"));
    }

    static JSONObject ficheDe(String txt) throws JSONException {
        JSONObject r = new JSONObject(txt).getJSONObject("chart").getJSONArray("result").getJSONObject(0), m = r.getJSONObject("meta");
        double d = diviseur(m.optString("currency", "EUR"));
        java.util.TreeMap<Long, Double> T = new java.util.TreeMap<>(); JSONObject ev = r.optJSONObject("events"), div = ev == null ? null : ev.optJSONObject("dividends");
        if (div != null) for (java.util.Iterator<String> i = div.keys(); i.hasNext(); ) {
            JSONObject x = div.optJSONObject(i.next()); if (x == null) continue;
            double v = x.optDouble("amount", 0); long t = x.optLong("date"); if (v > 0 && t > 0) T.merge(t, v / d, Double::sum);
        }
        JSONArray a = new JSONArray(); for (java.util.Map.Entry<Long, Double> e : T.entrySet()) a.put(new JSONArray().put((long) e.getKey()).put(Cote.arr(e.getValue())));
        return new JSONObject().put("div", a).put("hi", Cote.arr(m.optDouble("fiftyTwoWeekHigh", 0) / d)).put("lo", Cote.arr(m.optDouble("fiftyTwoWeekLow", 0) / d));
    }

    static JSONArray cherche(String v) throws IOException, JSONException {
        return chercheDe(lis("/v1/finance/search?q=" + enc(v) + "&quotesCount=15&newsCount=0&listsCount=0&lang=fr-FR&region=FR"));
    }

    static JSONArray chercheDe(String txt) throws JSONException {
        JSONArray a = new JSONObject(txt).optJSONArray("quotes"), r = new JSONArray();
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject o = a.getJSONObject(i); String s = o.optString("symbol"), t = o.optString("quoteType");
            if (s.isEmpty() || !"EQUITY ETF INDEX MUTUALFUND CRYPTOCURRENCY CURRENCY FUTURE".contains(t) || t.isEmpty()) continue;
            r.put(new JSONObject().put("s", s).put("n", court(o.optString("longname", o.optString("shortname", s)))).put("t", t).put("x", o.optString("exchDisp")));
        }
        return r;
    }

    static long maintenant() { return System.currentTimeMillis() / 1000; }
}
