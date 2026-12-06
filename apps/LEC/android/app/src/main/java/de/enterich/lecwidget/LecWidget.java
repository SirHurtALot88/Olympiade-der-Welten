package de.enterich.lecwidget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

public class LecWidget extends AppWidgetProvider {
    static final String AKTUALISIEREN = "de.enterich.lecwidget.AKTUALISIEREN";

    static int anzahl(Context c) {
        return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, LecWidget.class)).length;
    }

    /** Zeichnet alle LEC-Widgets aus dem gespeicherten Stand neu (ohne Netz). */
    static void alleZeichnen(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (int id : m.getAppWidgetIds(new ComponentName(c, LecWidget.class))) {
            m.updateAppWidget(id, Darstellung.baue(c, m, id));
        }
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, Darstellung.baue(c, m, id));
        Planer.regelmaessig(c);
        if (System.currentTimeMillis() - Speicher.abgerufenUm(c) > 2 * 60 * 1000L) Planer.sofort(c);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle neu) {
        m.updateAppWidget(id, Darstellung.baue(c, m, id));
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        super.onReceive(c, intent);
        if (AKTUALISIEREN.equals(intent.getAction())) {
            Planer.sofort(c);
        }
    }

    @Override
    public void onEnabled(Context c) {
        Planer.regelmaessig(c);
        Planer.sofort(c);
    }

    @Override
    public void onDisabled(Context c) {
        Planer.allesStoppen(c);
    }
}
