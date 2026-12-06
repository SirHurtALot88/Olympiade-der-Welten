package de.enterich.lecwidget;

import android.content.Context;
import android.content.SharedPreferences;

/** Einstellungen und letzter Abruf, nur auf dem Handy (privater App-Speicher, kein Backup). */
final class Speicher {
    static final String STANDARD_BASIS = "https://leccards.duckdns.org";

    private Speicher() {}

    private static SharedPreferences p(Context c) {
        return c.getSharedPreferences("lec", Context.MODE_PRIVATE);
    }

    static String basis(Context c) {
        String b = p(c).getString("basis", STANDARD_BASIS);
        return b == null || b.trim().isEmpty() ? STANDARD_BASIS : b.trim();
    }

    static String schluessel(Context c) {
        return p(c).getString("schluessel", "");
    }

    static boolean eingerichtet(Context c) {
        return !schluessel(c).isEmpty();
    }

    static void setzeZugang(Context c, String basis, String schluessel) {
        p(c).edit().putString("basis", basis).putString("schluessel", schluessel).remove("fehler").apply();
    }

    static String json(Context c) {
        return p(c).getString("json", null);
    }

    static long abgerufenUm(Context c) {
        return p(c).getLong("abgerufenUm", 0L);
    }

    static String fehler(Context c) {
        return p(c).getString("fehler", null);
    }

    static void merkeErfolg(Context c, String json) {
        p(c).edit().putString("json", json).putLong("abgerufenUm", System.currentTimeMillis()).remove("fehler").apply();
    }

    static void merkeFehler(Context c, String fehler) {
        p(c).edit().putString("fehler", fehler).apply();
    }
}
