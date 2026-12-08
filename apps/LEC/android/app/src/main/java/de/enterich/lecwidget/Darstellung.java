package de.enterich.lecwidget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.RectF;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.RelativeSizeSpan;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;

/**
 * Baut das Widget aus dem zuletzt geholten /api/widget-Stand. Passt Schrift und Bildhöhen an die Widget-Größe an
 * und blendet bei wenig Platz zuerst Top-Seller, dann Tagesbalken, dann die Renner-Liste aus.
 */
final class Darstellung {
    private static final int GUT = 0xFF3FC488, SCHLECHT = 0xFFEF6B6B, WARN = 0xFFE0A84A, LEISE = 0xFFA79EB7, SCHRIFT = 0xFFECE7F3;
    private static final int SPUR = 0xFF342A44, ZUKUNFT = 0xFF2C2338, VIOLETT = 0xFF8F78E0, PLANLINIE = 0xFFE6B94F;
    private static final String[] MONATE = {"Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"};
    private static final int[] R_ZEILE = {R.id.r0, R.id.r1, R.id.r2, R.id.r3, R.id.r4};
    private static final int[] R_NAME = {R.id.r0_name, R.id.r1_name, R.id.r2_name, R.id.r3_name, R.id.r4_name};
    private static final int[] R_WERT = {R.id.r0_wert, R.id.r1_wert, R.id.r2_wert, R.id.r3_wert, R.id.r4_wert};
    private static final int[] S_ZEILE = {R.id.s0, R.id.s1, R.id.s2};
    private static final int[] S_NAME = {R.id.s0_name, R.id.s1_name, R.id.s2_name};
    private static final int[] S_WERT = {R.id.s0_wert, R.id.s1_wert, R.id.s2_wert};

    /** Grundschriftgrößen (sp) je Feld, werden mit dem Größenfaktor multipliziert. */
    private static final int[][] SCHRIFTEN = {
            {R.id.marke, 11}, {R.id.titel, 14}, {R.id.stand, 11}, {R.id.hinweis, 13},
            {R.id.monat_titel, 11}, {R.id.monat_betrag, 28}, {R.id.monat_abw, 15}, {R.id.monat_fuss, 11},
            {R.id.tage_titel, 11},
            {R.id.t_k_n, 11}, {R.id.t_k_u, 11}, {R.id.t_k_d, 11}, {R.id.t_k_q, 11},
            {R.id.t_h_n, 13}, {R.id.t_h_u, 13}, {R.id.t_h_d, 13}, {R.id.t_h_q, 13},
            {R.id.t_w_n, 13}, {R.id.t_w_u, 13}, {R.id.t_w_d, 13}, {R.id.t_w_q, 13},
            {R.id.t_m_n, 13}, {R.id.t_m_u, 13}, {R.id.t_m_d, 13}, {R.id.t_m_q, 13},
            {R.id.versand_titel, 11}, {R.id.versand_zahl, 22}, {R.id.versand_fuss, 11},
            {R.id.renner_titel, 11}, {R.id.renner_zahl, 22}, {R.id.renner_fuss, 11},
            {R.id.renner_liste_titel, 11}, {R.id.top_liste_titel, 11},
            {R.id.r0_name, 14}, {R.id.r1_name, 14}, {R.id.r2_name, 14}, {R.id.r3_name, 14}, {R.id.r4_name, 14},
            {R.id.r0_wert, 14}, {R.id.r1_wert, 14}, {R.id.r2_wert, 14}, {R.id.r3_wert, 14}, {R.id.r4_wert, 14},
            {R.id.s0_name, 14}, {R.id.s1_name, 14}, {R.id.s2_name, 14},
            {R.id.s0_wert, 14}, {R.id.s1_wert, 14}, {R.id.s2_wert, 14},
    };

    private Darstellung() {}

    private static float zeile(float sp) {
        return sp * 1.32f;
    }

    /** Welche Teile Platz haben und wie groß gezeichnet wird. */
    static final class Plan {
        float faktor;
        boolean tage, rennerListe, top;
        int rennerZeilen;
    }

    /** Höhe in dp: fester Teil (Abstände) + skalierbarer Teil (Schrift, Bilder) × Faktor. */
    static Plan plane(float breiteDp, float hoeheDp, int rennerEintraege) {
        int n = Math.max(1, Math.min(5, rennerEintraege));
        int drei = Math.min(n, 3);
        // tage, rennerListe, top, Renner-Zeilen; der Reihe nach, bis der Platz für Faktor >= 0,92 reicht.
        int[][] stufen = {{1, 1, 1, n}, {1, 1, 1, drei}, {1, 1, 0, drei}, {0, 1, 0, drei}, {0, 1, 0, 1}, {0, 0, 0, 0}};
        Plan p = new Plan();
        for (int[] st : stufen) {
            boolean t = st[0] == 1, rl = st[1] == 1, top = st[2] == 1;
            int zeilen = st[3];
            float fest = 24f + 16f + (t ? 14f : 0f) + 32f + 26f + (rl ? 26f + 2f * zeilen : 0f) + (top ? 26f + 6f : 0f) + 8f;
            float skal = Math.max(zeile(14), zeile(11) + 8f) // Kopf
                    + zeile(11) + 28f * 1.2f + 10f + zeile(11) // Monat
                    + (t ? zeile(11) + 44f : 0f)
                    + zeile(11) + 3f * zeile(13) // Tabelle
                    + zeile(11) + zeile(22) + 2f * zeile(11) // Kästen
                    + (rl ? zeile(11) + zeilen * zeile(14) : 0f)
                    + (top ? zeile(11) + 3f * zeile(14) : 0f);
            p.faktor = Math.min(1.7f, Math.min((hoeheDp - fest) / skal, breiteDp / 330f));
            p.tage = t;
            p.rennerListe = rl;
            p.top = top;
            p.rennerZeilen = zeilen;
            if (p.faktor >= 0.92f) return p;
        }
        p.faktor = Math.max(0.7f, p.faktor);
        return p;
    }

    static RemoteViews baue(Context c, AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        // Hochkant auf dem Handy: Breite = kleinste Breite, Höhe = größte Höhe.
        float breite = o != null ? o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
        float hoehe = o != null ? o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) : 0;
        return baue(c, breite > 0 ? breite : 360, hoehe > 0 ? hoehe : 560);
    }

    static RemoteViews baue(Context c, float breite, float hoehe) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        float dichte = c.getResources().getDisplayMetrics().density;
        String basis = Speicher.basis(c);

        v.setOnClickPendingIntent(R.id.kopf, link(c, basis, "/", 10));
        v.setOnClickPendingIntent(R.id.stand, aktualisieren(c));

        String json = Speicher.json(c);
        if (!Speicher.eingerichtet(c) || json == null) {
            nurHinweis(c, v, Speicher.eingerichtet(c) ? "Lädt … (Internet nötig). Tippen öffnet die Einrichtung." : "Noch nicht eingerichtet. Tippen und Widget-Schlüssel aus LEC eintragen.");
            skaliere(v, Math.min(1.4f, Math.max(0.9f, breite / 330f)));
            return v;
        }

        try {
            JSONObject d = new JSONObject(json);
            JSONObject renner = d.optJSONObject("renner");
            JSONArray rTop = renner != null ? renner.optJSONArray("top") : null;
            Plan p = plane(breite, hoehe, rTop != null ? rTop.length() : 1);
            skaliere(v, p.faktor);
            // Der Startbildschirm wendet Updates oft auf die schon angezeigte Ansicht an (gleiches Layout), statt sie neu
            // aufzubauen: darum jeden Teil ausdrücklich ein- bzw. ausblenden, nie auf den Layout-Standard verlassen.
            v.setViewVisibility(R.id.hinweis, View.GONE);
            for (int id : new int[]{R.id.monat, R.id.tabelle, R.id.boxen}) v.setViewVisibility(id, View.VISIBLE);
            v.setOnClickPendingIntent(R.id.hinweis, link(c, basis, "/", 31));

            JSONObject links = d.optJSONObject("links");
            String lBest = links != null ? links.optString("bestellungen", "/bestellungen") : "/bestellungen";
            String lEink = links != null ? links.optString("einkauf", "/einkauf") : "/einkauf";
            String lFore = links != null ? links.optString("forecast", "/forecast") : "/forecast";
            v.setOnClickPendingIntent(R.id.monat, link(c, basis, lFore, 11));
            v.setOnClickPendingIntent(R.id.tage, link(c, basis, lBest, 12));
            v.setOnClickPendingIntent(R.id.tabelle, link(c, basis, "/cockpit", 13));
            v.setOnClickPendingIntent(R.id.box_versand, link(c, basis, lBest, 14));
            v.setOnClickPendingIntent(R.id.box_renner, link(c, basis, lEink, 15));
            v.setOnClickPendingIntent(R.id.renner_liste, link(c, basis, lEink, 16));
            v.setOnClickPendingIntent(R.id.top_liste, link(c, basis, "/sortiment", 17));

            standZeile(c, v, d);
            monat(v, d, p, breite, dichte);
            tage(v, d, p, breite, dichte);
            tabelle(v, d);
            kaesten(v, d);
            rennerListe(c, basis, lEink, v, rTop, p);
            topListe(c, basis, v, d.optJSONArray("topSeller"), d.optString("topSellerTitel", "Top-Seller"), p);
        } catch (Exception e) {
            nurHinweis(c, v, "Antwort von LEC nicht lesbar. Tippen auf „Stand“ lädt neu.");
        }
        return v;
    }

    private static void nurHinweis(Context c, RemoteViews v, String text) {
        for (int id : new int[]{R.id.monat, R.id.tage, R.id.tabelle, R.id.boxen, R.id.renner_liste, R.id.top_liste}) v.setViewVisibility(id, View.GONE);
        v.setViewVisibility(R.id.hinweis, View.VISIBLE);
        v.setTextViewText(R.id.hinweis, text);
        v.setTextViewText(R.id.stand, "↻");
        Intent i = new Intent(c, EinrichtenActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.hinweis, PendingIntent.getActivity(c, 30, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
    }

    private static void skaliere(RemoteViews v, float f) {
        for (int[] s : SCHRIFTEN) v.setTextViewTextSize(s[0], TypedValue.COMPLEX_UNIT_SP, s[1] * f);
    }

    private static PendingIntent link(Context c, String basis, String pfad, int code) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(basis + pfad)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static PendingIntent aktualisieren(Context c) {
        Intent i = new Intent(c, LecWidget.class).setAction(LecWidget.AKTUALISIEREN);
        return PendingIntent.getBroadcast(c, 20, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static void standZeile(Context c, RemoteViews v, JSONObject d) {
        String standText = d.optString("standText", "");
        String uhr = standText.contains(" ") ? standText.substring(standText.indexOf(' ') + 1) : standText;
        String f = Speicher.fehler(c);
        boolean alt = System.currentTimeMillis() - Speicher.abgerufenUm(c) > 2 * 60 * 60 * 1000L;
        String t = "Stand " + uhr + (f != null ? " · " + f : "") + " ↻";
        v.setTextViewText(R.id.stand, t);
        v.setTextColor(R.id.stand, f != null || alt ? WARN : LEISE);
    }

    private static String monatsName(JSONObject d) {
        try {
            ZonedDateTime z = Instant.parse(d.getString("stand")).atZone(ZoneId.of("Europe/Berlin"));
            return MONATE[z.getMonthValue() - 1];
        } catch (Exception e) {
            return "Monat";
        }
    }

    private static void monat(RemoteViews v, JSONObject d, Plan p, float breiteDp, float dichte) {
        String name = monatsName(d);
        JSONObject monat = d.optJSONObject("monat");
        JSONObject pl = d.optJSONObject("monatGegenPlan");
        if (pl != null) {
            v.setTextViewText(R.id.monat_titel, name + " bis heute · Plan bis heute " + pl.optString("planBisHeuteText"));
            v.setTextViewText(R.id.monat_betrag, pl.optString("umsatzIstText"));
            if (!pl.isNull("abweichungProzent")) {
                double abw = pl.optDouble("abweichungProzent", 0);
                v.setViewVisibility(R.id.monat_abw, View.VISIBLE);
                v.setTextViewText(R.id.monat_abw, pl.optString("abweichungText"));
                v.setTextColor(R.id.monat_abw, abw >= 0 ? GUT : SCHLECHT);
            } else {
                v.setViewVisibility(R.id.monat_abw, View.GONE);
            }
            double anteil = pl.optDouble("anteilErreichtProzent", 0);
            double planBisHeute = pl.optDouble("planBisHeute", 0);
            double planMonat = pl.optDouble("planMonat", 0);
            double strich = planMonat > 0 ? planBisHeute / planMonat * 100.0 : -1;
            float hoehe = 10f * p.faktor;
            setzeHoehe(v, R.id.plan_balken, hoehe);
            v.setImageViewBitmap(R.id.plan_balken, planBalken(px(breiteDp - 24f, dichte), px(hoehe, dichte), anteil, strich, dichte));
            v.setViewVisibility(R.id.plan_balken, View.VISIBLE);
            v.setViewVisibility(R.id.monat_fuss, View.VISIBLE);
            v.setTextViewText(R.id.monat_fuss, pl.optString("anteilErreichtText") + " vom Monatsplan " + pl.optString("planMonatText") + " · Strich = heute laut Plan");
        } else {
            v.setTextViewText(R.id.monat_titel, name + " bis heute");
            v.setTextViewText(R.id.monat_betrag, monat != null ? monat.optString("umsatzText", "–") : "–");
            v.setViewVisibility(R.id.monat_abw, View.GONE);
            v.setViewVisibility(R.id.plan_balken, View.GONE);
            v.setViewVisibility(R.id.monat_fuss, View.GONE);
        }
    }

    private static void tage(RemoteViews v, JSONObject d, Plan p, float breiteDp, float dichte) {
        JSONObject tage = d.optJSONObject("tage");
        if (!p.tage || tage == null) {
            v.setViewVisibility(R.id.tage, View.GONE);
            return;
        }
        v.setViewVisibility(R.id.tage, View.VISIBLE);
        v.setTextViewText(R.id.tage_titel, "Umsatz je Tag im " + monatsName(d) + " · gestrichelt = Plan je Tag");
        float hoehe = 44f * p.faktor;
        setzeHoehe(v, R.id.tage_bild, hoehe);
        v.setImageViewBitmap(R.id.tage_bild, tagesBalken(px(breiteDp - 24f, dichte), px(hoehe, dichte), tage, dichte));
    }

    private static void tabelle(RemoteViews v, JSONObject d) {
        zeileTabelle(v, d.optJSONObject("heute"), R.id.t_h_u, R.id.t_h_d, R.id.t_h_q);
        zeileTabelle(v, d.optJSONObject("woche"), R.id.t_w_u, R.id.t_w_d, R.id.t_w_q);
        zeileTabelle(v, d.optJSONObject("monat"), R.id.t_m_u, R.id.t_m_d, R.id.t_m_q);
    }

    private static void zeileTabelle(RemoteViews v, JSONObject z, int u, int db, int q) {
        v.setTextViewText(u, z != null ? z.optString("umsatzText", "–") : "–");
        v.setTextViewText(db, z != null ? z.optString("db2Text", "–") : "–");
        v.setTextViewText(q, z != null ? z.optString("quoteText", "–") : "–");
        if (z != null && !z.isNull("db2")) v.setTextColor(db, z.optDouble("db2", 0) < 0 ? SCHLECHT : SCHRIFT);
    }

    private static void kaesten(RemoteViews v, JSONObject d) {
        JSONObject vs = d.optJSONObject("versand");
        if (vs != null) {
            int offen = vs.optInt("offen", 0);
            v.setTextViewText(R.id.versand_zahl, String.valueOf(offen));
            v.setTextColor(R.id.versand_zahl, offen > 0 ? WARN : GUT);
            v.setTextViewText(R.id.versand_fuss, offen > 0 ? "älteste " + vs.optString("aeltesteText", "") : "nichts offen");
        } else {
            v.setTextViewText(R.id.versand_zahl, "–");
            v.setTextViewText(R.id.versand_fuss, "");
        }
        JSONObject r = d.optJSONObject("renner");
        if (r != null) {
            int leer = r.optInt("leer", 0);
            SpannableString s = new SpannableString(leer + " leer");
            int ab = String.valueOf(leer).length();
            s.setSpan(new RelativeSizeSpan(0.6f), ab, s.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            v.setTextViewText(R.id.renner_zahl, s);
            v.setTextColor(R.id.renner_zahl, leer > 0 ? SCHLECHT : GUT);
            String fuss = (leer > 0 ? "entgeht " + r.optString("entgehtWocheText") + "/Woche\n" : "") + r.optInt("baldLeer", 0) + " bald leer";
            v.setTextViewText(R.id.renner_fuss, fuss);
        } else {
            v.setTextViewText(R.id.renner_zahl, "–");
            v.setTextViewText(R.id.renner_fuss, "");
        }
    }

    /** Zeilenlink: Artikel in LEC (dort weiter zu Cardmarket), sonst die Ersatzseite. */
    private static String zeilenLink(JSONObject z, String ersatz) {
        if (z == null || z.isNull("link")) return ersatz;
        String l = z.optString("link", "");
        return l.isEmpty() ? ersatz : l;
    }

    private static void rennerListe(Context c, String basis, String ersatz, RemoteViews v, JSONArray top, Plan p) {
        if (!p.rennerListe) {
            v.setViewVisibility(R.id.renner_liste, View.GONE);
            return;
        }
        v.setViewVisibility(R.id.renner_liste, View.VISIBLE);
        int n = top != null ? top.length() : 0;
        for (int i = 0; i < R_ZEILE.length; i++) {
            if (i < p.rennerZeilen && i < Math.max(n, 1)) {
                v.setViewVisibility(R_ZEILE[i], View.VISIBLE);
                if (n == 0) {
                    v.setTextViewText(R_NAME[i], "Kein Renner leer.");
                    v.setTextColor(R_NAME[i], LEISE);
                    v.setTextViewText(R_WERT[i], "");
                } else {
                    JSONObject z = top.optJSONObject(i);
                    v.setTextViewText(R_NAME[i], z != null ? z.optString("name") : "");
                    v.setTextColor(R_NAME[i], SCHRIFT);
                    v.setTextViewText(R_WERT[i], z != null ? z.optString("entgehtWocheText") : "");
                    v.setOnClickPendingIntent(R_ZEILE[i], link(c, basis, zeilenLink(z, ersatz), 40 + i));
                }
            } else {
                v.setViewVisibility(R_ZEILE[i], View.GONE);
            }
        }
    }

    private static void topListe(Context c, String basis, RemoteViews v, JSONArray ts, String titel, Plan p) {
        if (!p.top || ts == null) {
            v.setViewVisibility(R.id.top_liste, View.GONE);
            return;
        }
        v.setViewVisibility(R.id.top_liste, View.VISIBLE);
        // Überschrift kommt vom Server (seit 07.12.2026 „Top-Seller Dezember · Umsatz“), damit eine neue Sortierung kein App-Update braucht.
        v.setTextViewText(R.id.top_liste_titel, titel);
        int n = ts.length();
        for (int i = 0; i < S_ZEILE.length; i++) {
            if (i < Math.max(n, 1)) {
                v.setViewVisibility(S_ZEILE[i], View.VISIBLE);
                if (n == 0) {
                    v.setTextViewText(S_NAME[i], "Noch keine Verkäufe in diesem Monat.");
                    v.setTextColor(S_NAME[i], LEISE);
                    v.setTextViewText(S_WERT[i], "");
                } else {
                    JSONObject z = ts.optJSONObject(i);
                    v.setTextViewText(S_NAME[i], z != null ? z.optString("name") : "");
                    v.setTextColor(S_NAME[i], SCHRIFT);
                    v.setTextViewText(S_WERT[i], z != null ? z.optString("wertText", z.optString("stueckText")) : "");
                    v.setOnClickPendingIntent(S_ZEILE[i], link(c, basis, zeilenLink(z, "/sortiment"), 50 + i));
                }
            } else {
                v.setViewVisibility(S_ZEILE[i], View.GONE);
            }
        }
    }

    private static void setzeHoehe(RemoteViews v, int id, float dp) {
        if (Build.VERSION.SDK_INT >= 31) v.setViewLayoutHeight(id, dp, TypedValue.COMPLEX_UNIT_DIP);
    }

    private static int px(float dp, float dichte) {
        return Math.max(1, Math.min(1600, Math.round(dp * dichte)));
    }

    static Bitmap planBalken(int w, int h, double anteilProzent, double strichProzent, float dichte) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        float spur = Math.max(3f, h * 0.6f);
        float oben = (h - spur) / 2f;
        p.setColor(SPUR);
        cv.drawRoundRect(new RectF(0, oben, w, oben + spur), spur / 2f, spur / 2f, p);
        float voll = (float) Math.max(0, Math.min(100, anteilProzent)) / 100f * w;
        if (voll > 0) {
            p.setColor(GUT);
            cv.drawRoundRect(new RectF(0, oben, Math.max(voll, spur), oben + spur), spur / 2f, spur / 2f, p);
        }
        if (strichProzent >= 0) {
            float x = (float) Math.min(100, strichProzent) / 100f * w;
            p.setColor(SCHRIFT);
            float sb = Math.max(2f, 1.5f * dichte);
            cv.drawRect(Math.max(0, x - sb / 2f), 0, Math.min(w, x + sb / 2f), h, p);
        }
        return b;
    }

    static Bitmap tagesBalken(int w, int h, JSONObject tage, float dichte) {
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        JSONArray werte = tage.optJSONArray("werte");
        int n = werte != null ? werte.length() : 0;
        if (n == 0) return b;
        double plan = tage.optDouble("planJeTag", 0);
        double max = Math.max(tage.optDouble("max", 0), plan) * 1.08;
        if (max <= 0) max = 1;
        float luecke = Math.max(1f, 2f * dichte * 0.75f);
        float bw = (w - luecke * (n - 1)) / n;
        float boden = Math.max(2f, 3f * dichte * 0.75f);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int i = 0; i < n; i++) {
            JSONObject t = werte.optJSONObject(i);
            if (t == null) continue;
            boolean zukunft = t.optBoolean("zukunft", false);
            double u = t.optDouble("umsatz", 0);
            float x = i * (bw + luecke);
            float bh = zukunft || u <= 0 ? boden : Math.max(boden, (float) (u / max) * h);
            p.setColor(zukunft || u <= 0 ? ZUKUNFT : VIOLETT);
            float r = Math.min(bw / 4f, 2f * dichte);
            cv.drawRoundRect(new RectF(x, h - bh, x + bw, h + r), r, r, p);
        }
        if (plan > 0) {
            float y = h - (float) (plan / max) * h;
            Paint l = new Paint(Paint.ANTI_ALIAS_FLAG);
            l.setColor(PLANLINIE);
            l.setStyle(Paint.Style.STROKE);
            l.setStrokeWidth(Math.max(1.5f, dichte));
            l.setPathEffect(new DashPathEffect(new float[]{3f * dichte, 3f * dichte}, 0));
            cv.drawLine(0, y, w, y, l);
        }
        return b;
    }
}
