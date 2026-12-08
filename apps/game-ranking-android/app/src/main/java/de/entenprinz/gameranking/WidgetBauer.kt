package de.entenprinz.gameranking

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.view.View
import android.widget.RemoteViews

enum class Art { HALB, GANZ }

/**
 * Baut die beiden Widgets im Look des Mockups „Game Ranking Widgets (S25 Ultra)“ (Chris 06.12.2026), ohne eigene Top 3.
 * Halbe Seite: Releases mit Datumsblock, Deals mit Prozent-Abzeichen. Ganze Seite: mit Covern und „Game Ranking öffnen“.
 * Jede Zeile ist eine eigene RemoteViews und damit einzeln antippbar:
 * Release → Steam-Seite; Deal: Name/Cover → Steam-Seite, Preis (halbe Seite auch Rabatt) → Key-Angebot (Chris 08.12.2026);
 * ⋯ → Menü (im Game Ranking öffnen, 7 Tage ausblenden).
 */
object WidgetBauer {
    const val AKTUALISIEREN = "de.entenprinz.gameranking.AKTUALISIEREN"

    /** Wie viele Releases und Deals passen in die Höhe (dp)? Ohne Angabe: 3 bzw. 6 wie im Mockup. */
    fun anzahl(art: Art, hoeheDp: Int?): Int {
        val (fest, paar, standard, max) = when (art) {
            Art.HALB -> listOf(115, 97, 3, 5)
            Art.GANZ -> listOf(196, 100, 6, 8)
        }
        if (hoeheDp == null || hoeheDp <= 0) return standard
        return ((hoeheDp - fest) / paar).coerceIn(1, max)
    }

    fun bauen(
        c: Context,
        art: Art,
        widgetId: Int,
        zugang: Zugang?,
        daten: WidgetDaten?,
        offline: Boolean,
        hoeheDp: Int?,
        cover: (Long) -> Bitmap? = { Bilder.lesen(c, it) },
    ): RemoteViews {
        val v = RemoteViews(c.packageName, R.layout.widget)
        val ganz = art == Art.GANZ
        if (zugang == null) {
            v.setViewVisibility(R.id.titel_rel, View.GONE)
            v.setViewVisibility(R.id.titel_deals_zeile, View.GONE)
            v.setViewVisibility(R.id.links, View.GONE)
            v.setViewVisibility(R.id.hinweis, View.VISIBLE)
            v.setTextViewText(R.id.hinweis, "Noch nicht eingerichtet. Tippen und den Widget-Link aus dem Game Ranking einfügen.")
            v.setOnClickPendingIntent(R.id.wurzel, appOeffnen(c, widgetId))
            return v
        }
        val n = anzahl(art, hoeheDp)
        // Halbe Seite: Link-Zeile nur, wenn neben den Zeilen noch Platz ist; die Überschriften führen ohnehin zum Forecast.
        val links = ganz || (hoeheDp != null && hoeheDp >= 115 + 48 + n * 97)
        v.setTextViewText(R.id.stand, if (daten == null) "lädt …" else (if (offline) "offline · " else "") + "Stand " + Text.uhrzeit(daten.stand))
        v.setOnClickPendingIntent(R.id.stand, aktualisieren(c, art, widgetId))
        v.setOnClickPendingIntent(R.id.kopf, ranking(c, zugang.rankingUrl, code(art, widgetId, 900)))
        v.setViewVisibility(R.id.trenner, if (ganz) View.VISIBLE else View.GONE)
        v.setViewVisibility(R.id.quelle, if (ganz) View.VISIBLE else View.GONE)
        v.setViewVisibility(R.id.knopf, if (ganz) View.VISIBLE else View.GONE)
        if (ganz) v.setOnClickPendingIntent(R.id.knopf, ranking(c, zugang.rankingUrl, code(art, widgetId, 901)))
        v.setOnClickPendingIntent(R.id.link_forecast, ranking(c, zugang.tabUrl("forecast"), code(art, widgetId, 902)))
        v.setOnClickPendingIntent(R.id.link_empf, ranking(c, zugang.tabUrl("empf"), code(art, widgetId, 903)))
        v.setOnClickPendingIntent(R.id.titel_rel, ranking(c, zugang.tabUrl("forecast"), code(art, widgetId, 904)))
        v.setOnClickPendingIntent(R.id.titel_deals_zeile, ranking(c, zugang.tabUrl("angebote"), code(art, widgetId, 905)))
        v.setViewVisibility(R.id.links, if (links) View.VISIBLE else View.GONE)

        v.removeAllViews(R.id.liste_rel)
        v.removeAllViews(R.id.liste_deals)
        if (daten == null) return v

        val rel = daten.releases.take(n)
        if (rel.isEmpty()) v.addView(R.id.liste_rel, leer(c, when (daten.wunsch) {
            "keine-id" -> "Steam-Profil im Game Ranking eintragen"
            "privat-oder-leer" -> "Wishlist ist privat oder leer"
            else -> "Keine Releases mit Datum"
        }))
        rel.forEachIndexed { i, r ->
            val z = RemoteViews(c.packageName, if (ganz) R.layout.row_rel_cover else R.layout.row_rel_kurz)
            z.setTextViewText(R.id.name, Text.kurz(r.name))
            if (ganz) {
                z.setImageViewBitmap(R.id.cover, cover(r.appid) ?: leeresCover())
                z.setTextViewText(R.id.unter, if (r.koop) Text.verbinde(r.datum, Text.farbig(" · Online-Koop", c.getColor(R.color.lila))) else r.datum)
            } else {
                val (oben, unten) = Text.datumBlock(r.datum)
                z.setTextViewText(R.id.oben, oben)
                z.setTextViewText(R.id.unten, unten)
                z.setTextViewText(R.id.unter, "Online-Koop")
                z.setViewVisibility(R.id.unter, if (r.koop) View.VISIBLE else View.GONE)
            }
            if (r.abstand.isBlank()) z.setViewVisibility(R.id.pille, View.GONE) else {
                val hell = r.tage <= 7
                z.setTextViewText(R.id.pille, r.abstand)
                z.setInt(R.id.pille, "setBackgroundResource", if (hell) R.drawable.bg_pille_gold else R.drawable.bg_pille_dunkel)
                z.setTextColor(R.id.pille, c.getColor(if (hell) R.color.grund else R.color.text))
            }
            z.setOnClickPendingIntent(R.id.zeile, link(c, "https://store.steampowered.com/app/${r.appid}/", code(art, widgetId, 10 + i)))
            z.setOnClickPendingIntent(R.id.mehr, menue(c, code(art, widgetId, 30 + i), "r", r.appid, r.name,
                r.datum + (if (r.abstand.isNotBlank()) " · " + r.abstand else ""), "https://store.steampowered.com/app/${r.appid}/"))
            v.addView(R.id.liste_rel, z)
        }

        val deals = daten.deals.take(n)
        if (deals.isEmpty()) v.addView(R.id.liste_deals, leer(c,
            if (daten.dealsStand == null) "Key-Preise werden geholt …" else "Gerade kein Key-Deal ab 40 %"))
        deals.forEachIndexed { i, d ->
            val z = RemoteViews(c.packageName, if (ganz) R.layout.row_deal_cover else R.layout.row_deal_kurz)
            z.setTextViewText(R.id.name, Text.kurz(d.name))
            z.setTextViewText(R.id.preis, Text.eur(d.key))
            z.setTextViewText(R.id.abzeichen, Text.prozent(d.ersparnis))
            if (ganz) {
                z.setImageViewBitmap(R.id.cover, cover(d.appid) ?: leeresCover())
                z.setTextViewText(R.id.unter, Text.verbinde("Steam ", Text.durchgestrichen(Text.eur(d.steam)), " · " + d.haendler))
            } else {
                z.setTextViewText(R.id.unter, Text.verbinde(Text.durchgestrichen(Text.eur(d.steam)), " · " + d.haendler))
            }
            val steam = "https://store.steampowered.com/app/${d.appid}/"
            val ziel = d.link ?: steam
            z.setOnClickPendingIntent(R.id.zeile, link(c, steam, code(art, widgetId, 50 + i)))
            z.setOnClickPendingIntent(R.id.preis_block, link(c, ziel, code(art, widgetId, 90 + i)))
            if (!ganz) z.setOnClickPendingIntent(R.id.abzeichen, link(c, ziel, code(art, widgetId, 110 + i)))
            z.setOnClickPendingIntent(R.id.mehr, menue(c, code(art, widgetId, 70 + i), "d", d.appid, d.name,
                Text.eur(d.key) + " bei " + d.haendler + " statt " + Text.eur(d.steam) + " auf Steam", ziel))
            v.addView(R.id.liste_deals, z)
        }
        return v
    }

    private fun leer(c: Context, text: String) = RemoteViews(c.packageName, R.layout.row_leer).apply { setTextViewText(R.id.text, text) }

    private var leer: Bitmap? = null
    private fun leeresCover(): Bitmap = leer ?: Bitmap.createBitmap(Bilder.BREITE, Bilder.HOEHE, Bitmap.Config.ARGB_8888).also {
        android.graphics.Canvas(it).drawRoundRect(android.graphics.RectF(0f, 0f, Bilder.BREITE.toFloat(), Bilder.HOEHE.toFloat()), 24f, 24f,
            android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply { color = 0xFF151C2A.toInt() })
        leer = it
    }

    /** Eindeutige Anfrage-Nummer je Widget, Art und Knopf, damit sich die PendingIntents nicht überschreiben. */
    private fun code(art: Art, widgetId: Int, knopf: Int) = widgetId * 1000 + art.ordinal * 100 + knopf

    private const val FLAGS = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

    fun link(c: Context, url: String, code: Int): PendingIntent =
        PendingIntent.getActivity(c, code, Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS)

    private fun ranking(c: Context, url: String, code: Int): PendingIntent =
        PendingIntent.getActivity(c, code, RankingActivity.intent(c, url), FLAGS)

    private fun appOeffnen(c: Context, widgetId: Int): PendingIntent =
        PendingIntent.getActivity(c, widgetId * 1000 + 999, Intent(c, HauptActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FLAGS)

    private fun aktualisieren(c: Context, art: Art, widgetId: Int): PendingIntent {
        val ziel = if (art == Art.GANZ) GanzWidget::class.java else HalbWidget::class.java
        val i = Intent(c, ziel).setAction(AKTUALISIEREN).setComponent(ComponentName(c, ziel))
        return PendingIntent.getBroadcast(c, code(art, widgetId, 998), i, FLAGS)
    }

    private fun menue(c: Context, code: Int, art: String, appid: Long, name: String, unter: String, ziel: String): PendingIntent {
        val i = Intent(c, MenueActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            .putExtra("art", art).putExtra("appid", appid).putExtra("name", name)
            .putExtra("unter", unter).putExtra("ziel", ziel)
        return PendingIntent.getActivity(c, code, i, FLAGS)
    }
}
