package app.embellie;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.util.SizeF;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public final class WidgetEmbellie extends AppWidgetProvider {
    static final String RAFRAICHIR = "app.embellie.RAFRAICHIR";
    private static final int[] ZONES = {R.id.z0, R.id.z1, R.id.z2, R.id.z3, R.id.z4, R.id.z5, R.id.z6, R.id.z7};

    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { Veille.travail(c); for (int id : ids) un(c, m, id); charge(c); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { un(c, m, id); }
    @Override public void onReceive(Context c, Intent i) { if (RAFRAICHIR.equals(i.getAction())) charge(c); else super.onReceive(c, i); }

    private void charge(Context c) {
        PendingResult r = goAsync();
        new Thread(() -> { try { Etat e = new Etat(c); Etat.actualise(c, e.symboles()); tous(c); Logos.essaie(c, e.symboles()); Notif.alertes(c, e, Etat.cours(c)); } catch (Exception x) { android.util.Log.w("Embellie", "widget", x); } finally { tous(c); if (r != null) r.finish(); } }).start();
    }

    static void tous(Context c) { AppWidgetManager m = AppWidgetManager.getInstance(c); for (int id : m.getAppWidgetIds(new ComponentName(c, WidgetEmbellie.class))) un(c, m, id); }

    private static void un(Context c, AppWidgetManager m, int id) {
        try {
            Bundle o = m.getAppWidgetOptions(id); ArrayList<SizeF> t = o.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES); Map<SizeF, RemoteViews> v = new HashMap<>();
            if (t != null) for (SizeF s : t) if (s.getWidth() > 0 && v.size() < 4) v.put(s, vue(c, s.getWidth(), s.getHeight()));
            m.updateAppWidget(id, v.isEmpty() ? vue(c, 320, 180) : new RemoteViews(v));
        } catch (RuntimeException x) { android.util.Log.e("Embellie", "widget", x); }
    }

    static RemoteViews vue(Context c, float w, float h) {
        Paysage p = new Paysage(c, w, h); RemoteViews r = new RemoteViews(c.getPackageName(), R.layout.widget);
        r.setImageViewBitmap(R.id.image, p.dessine()); r.setContentDescription(R.id.image, p.description); r.setOnClickPendingIntent(R.id.image, Notif.ouvre(c, "pf"));
        r.setOnClickPendingIntent(R.id.maj, PendingIntent.getBroadcast(c, 0, new Intent(c, WidgetEmbellie.class).setAction(RAFRAICHIR), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        List<String> l = p.montrees;
        for (int i = 0; i < ZONES.length; i++) {
            if (i >= l.size()) { r.setViewVisibility(ZONES[i], View.GONE); continue; }
            r.setViewVisibility(ZONES[i], View.VISIBLE); r.setViewLayoutHeight(ZONES[i], Paysage.RANG, TypedValue.COMPLEX_UNIT_DIP); r.setViewLayoutMargin(ZONES[i], RemoteViews.MARGIN_TOP, p.hautRangs + i * Paysage.RANG, TypedValue.COMPLEX_UNIT_DIP);
            r.setOnClickPendingIntent(ZONES[i], Notif.ouvre(c, l.get(i))); r.setContentDescription(ZONES[i], p.textes.get(i));
        }
        return r;
    }
}
