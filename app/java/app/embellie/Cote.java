package app.embellie;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Cours d'une valeur, au format partagé avec l'interface. */
final class Cote {
    String s, n = "", c = "EUR", ty = "EQUITY", x = "", tz = "Europe/Paris";
    double p, pc, hi, lo;
    long t, st, en, nst, nen, at;
    long[] ht = new long[0];
    double[] hp = new double[0];

    Double pct() { return pc == 0 ? null : (p / pc - 1) * 100; }
    boolean continu() { return "CRYPTOCURRENCY".equals(ty) || "CURRENCY".equals(ty) || "FUTURE".equals(ty); }

    boolean ouvert(long now) {
        return st > 0 && ((now >= st && now < en) || (now >= nst && now < Math.min(nst + 2700, nen)));
    }

    JSONObject json() throws JSONException {
        JSONArray sp = new JSONArray();
        for (int i = 0; i < ht.length; i++) sp.put(new JSONArray().put(ht[i]).put(arr(hp[i])));
        return new JSONObject().put("s", s).put("n", n).put("c", c).put("ty", ty).put("x", x).put("tz", tz).put("p", p).put("pc", pc).put("hi", hi).put("lo", lo)
                .put("t", t).put("st", st).put("en", en).put("nst", nst).put("nen", nen).put("at", at).put("sp", sp);
    }

    static double arr(double v) { return Math.round(v * 10000) / 10000.0; }

    static Cote de(JSONObject o) throws JSONException {
        Cote q = new Cote();
        q.s = o.getString("s"); q.n = o.optString("n"); q.c = o.optString("c", "EUR"); q.ty = o.optString("ty"); q.x = o.optString("x"); q.tz = o.optString("tz", "Europe/Paris");
        q.p = o.getDouble("p"); q.pc = o.optDouble("pc", 0); q.hi = o.optDouble("hi", 0); q.lo = o.optDouble("lo", 0);
        q.t = o.optLong("t"); q.st = o.optLong("st"); q.en = o.optLong("en"); q.nst = o.optLong("nst", q.st); q.nen = o.optLong("nen", q.en); q.at = o.optLong("at");
        JSONArray sp = o.optJSONArray("sp");
        if (sp != null) {
            q.ht = new long[sp.length()]; q.hp = new double[sp.length()];
            for (int i = 0; i < sp.length(); i++) { JSONArray k = sp.getJSONArray(i); q.ht[i] = k.getLong(0); q.hp[i] = k.getDouble(1); }
        }
        return q;
    }
}
