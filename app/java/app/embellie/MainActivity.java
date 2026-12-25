package app.embellie;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Notification;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private WebView web; private boolean pret, retourPose; private String marges, ouvrir = "", demande;
    private final ExecutorService fil = Executors.newCachedThreadPool();
    private final OnBackInvokedCallback retour = () -> js("__retour()");

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); Notif.canaux(this); Veille.travail(this); getWindow().setDecorFitsSystemWindows(false);
        WindowInsetsController ic = getWindow().getInsetsController(); int clair = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; if (ic != null) ic.setSystemBarsAppearance(clair, clair);
        FrameLayout racine = new FrameLayout(this); web = new WebView(this); web.setBackgroundColor(0xFFE4E6F5); racine.addView(web, -1, -1); setContentView(racine);
        web.getSettings().setJavaScriptEnabled(true); web.getSettings().setAllowFileAccess(false); web.getSettings().setAllowContentAccess(false); web.getSettings().setTextZoom(100); web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            @Override public void onPageFinished(WebView v, String u) { pret = true; if (marges != null) js(marges); }
        });
        racine.setOnApplyWindowInsetsListener((v, i) -> {
            Insets s = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()), k = i.getInsets(WindowInsets.Type.ime()); float d = getResources().getDisplayMetrics().density;
            marges = "__marges(" + Math.round(s.top / d) + "," + Math.round(s.bottom / d) + "," + Math.round(k.bottom / d) + ")"; js(marges); return WindowInsets.CONSUMED;
        });
        web.addJavascriptInterface(new Pont(), "Natif"); lit(getIntent()); web.loadUrl("file:///android_asset/index.html");
    }

    private void lit(Intent i) { String s = i == null ? null : i.getStringExtra("s"); ouvrir = s == null ? "" : s; if (i != null) i.removeExtra("s"); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); lit(i); js("__ouvre(" + JSONObject.quote(ouvrir) + ")"); ouvrir = ""; }
    @Override protected void onResume() { super.onResume(); web.onResume(); js("__reprise()"); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onDestroy() { fil.shutdownNow(); web.destroy(); super.onDestroy(); }
    private void js(String s) { if (pret) runOnUiThread(() -> web.evaluateJavascript(s, null)); }
    private void rep(String id, boolean ok, Object v) { runOnUiThread(() -> { if (!isDestroyed()) web.evaluateJavascript("__rep(" + JSONObject.quote(id) + "," + ok + "," + (v instanceof String ? JSONObject.quote((String) v) : String.valueOf(v)) + ")", null); }); }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { if (demande != null) { rep(demande, true, r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED); demande = null; } }

    // ---- sauvegarde dans un fichier choisi par l'utilisateur ----
    private static final int EXPORT = 2, IMPORT = 3;
    private String fichier;
    private void choisis(String id, int code, Intent i) {
        runOnUiThread(() -> {
            if (fichier != null) rep(fichier, true, code == EXPORT ? (Object) false : null);
            fichier = id; try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); } catch (android.content.ActivityNotFoundException e) { fichier = null; rep(id, false, "aucune application de fichiers"); }
        });
    }
    @Override protected void onActivityResult(int code, int r, Intent d) {
        String id = fichier; fichier = null; Uri u = r == RESULT_OK && d != null ? d.getData() : null; if (id == null) return;
        if (u == null) { rep(id, true, code == EXPORT ? (Object) false : null); return; }
        fil.execute(() -> { try { rep(id, true, code == EXPORT ? (Object) ecris(this, u) : lisTexte(this, u)); } catch (Exception e) { android.util.Log.w("Embellie", "fichier", e); rep(id, false, String.valueOf(e.getMessage())); } });
    }
    static boolean ecris(android.content.Context c, Uri u) throws Exception {
        try (OutputStream o = c.getContentResolver().openOutputStream(u, "wt")) { if (o == null) throw new java.io.IOException("fichier fermé"); o.write(new JSONObject(Etat.pourEcran(c)).toString(1).getBytes(StandardCharsets.UTF_8)); } return true;
    }
    static String lisTexte(android.content.Context c, Uri u) throws Exception {
        try (InputStream in = c.getContentResolver().openInputStream(u)) {
            if (in == null) throw new java.io.IOException("fichier fermé"); ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n;
            while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > 1 << 20) throw new java.io.IOException("fichier trop gros"); } return new String(o.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** Logos demandés par l'écran, en images prêtes à afficher. */
    static JSONObject logos(android.content.Context c, JSONArray a) throws Exception {
        List<String> s = new ArrayList<>(); for (int i = 0; i < a.length(); i++) s.add(a.getString(i)); JSONObject r = new JSONObject();
        for (String x : Logos.charge(c, s)) r.put(x, "data:image/png;base64," + Base64.getEncoder().encodeToString(java.nio.file.Files.readAllBytes(Logos.fichier(c, x).toPath()))); return r;
    }

    private final class Pont {
        @JavascriptInterface public void appel(String id, String m, String args) {
            fil.execute(() -> { try { Object v = fais(id, m, new JSONArray(args)); if (v != Pont.this) rep(id, true, v); } catch (Exception e) { android.util.Log.w("Embellie", m, e); rep(id, false, String.valueOf(e.getMessage())); } });
        }

        private Object fais(String id, String m, JSONArray a) throws Exception {
            MainActivity c = MainActivity.this;
            switch (m) {
                case "etat": { JSONObject q = new JSONObject(); for (Cote x : Etat.cours(c).values()) q.put(x.s, x.json()); return new JSONObject().put("etat", Etat.pourEcran(c)).put("cours", q); }
                case "sauver": Etat.sauver(c, a.getString(0)); WidgetEmbellie.tous(c); return true;
                case "cours": {
                    List<String> s = new ArrayList<>(); for (int i = 0; i < a.getJSONArray(0).length(); i++) s.add(a.getJSONArray(0).getString(i));
                    Map<String, Cote> r = Etat.actualise(c, s); JSONObject q = new JSONObject(); for (Cote x : r.values()) q.put(x.s, x.json());
                    Notif.alertes(c, new Etat(c), Etat.cours(c)); WidgetEmbellie.tous(c); return q;
                }
                case "logos": { JSONObject r = logos(c, a.getJSONArray(0)); if (r.length() > 0) WidgetEmbellie.tous(c); return r; }
                case "autreLogo": { String s = a.getString(0); boolean image = Logos.change(c, s); WidgetEmbellie.tous(c); return image ? logos(c, new JSONArray().put(s)).optString(s) : ""; }
                case "exporter": choisis(id, EXPORT, new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, "embellie-" + java.time.LocalDate.now() + ".json")); return this;
                case "importer": choisis(id, IMPORT, new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"})); return this;
                case "fiche": return Yahoo.fiche(a.getString(0));
                case "graphe": return Yahoo.graphe(a.getString(0), a.getString(1));
                case "cherche": return Yahoo.cherche(a.getString(0));
                case "infos": return new JSONObject().put("notif", Notif.nm(c).areNotificationsEnabled()).put("promo", Build.VERSION.SDK_INT < 36 || Notif.nm(c).canPostPromotedNotifications())
                        .put("widget", AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, WidgetEmbellie.class)).length > 0);
                case "demandeNotif":
                    if (Notif.nm(c).areNotificationsEnabled()) return true; if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return false;
                    runOnUiThread(() -> { demande = id; requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1); }); return this;
                case "reglagesNotif": startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); return true;
                case "reglagesPromo":
                    try { startActivity(new Intent("android.settings.MANAGE_APP_PROMOTED_NOTIFICATIONS").setData(Uri.parse("package:" + getPackageName())).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); }
                    catch (android.content.ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); } return true;
                case "epingle": { AppWidgetManager w = AppWidgetManager.getInstance(c); return w.isRequestPinAppWidgetSupported() && w.requestPinAppWidget(new ComponentName(c, WidgetEmbellie.class), null, null); }
                case "direct": {
                    Etat.prefs(c).edit().remove("pause").commit(); long t = Veille.applique(c, false);
                    return t < 0 ? "" : t == 0 ? "Notification en direct affichée" : "C'est noté : elle s'affichera " + Txt.jour(t) + " à " + Txt.heure(t);
                }
                case "apercu": {
                    if (DirectService.vivant) return "La notification en direct est déjà affichée"; Etat e = new Etat(c); Notif.Vue v = Notif.vue(e, Etat.cours(c), e.cible); if (v == null) return "Aucun cours reçu pour l'instant. Vérifie ta connexion.";
                    Notification n = Notif.direct(c, v, "Aperçu, séance du " + Txt.jour(v.c.de), true); Notif.nm(c).notify(Notif.APERCU, n); return "";
                }
                case "retour": { boolean v = a.getBoolean(0); runOnUiThread(() -> { if (v == retourPose) return; retourPose = v; if (v) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, retour); else getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(retour); }); return true; }
                case "vibre": runOnUiThread(() -> web.performHapticFeedback(HapticFeedbackConstants.SEGMENT_TICK)); return true;
                case "ouvrirSur": { String s = ouvrir; ouvrir = ""; return s; }
                default: throw new IllegalArgumentException(m);
            }
        }
    }
}
