package de.entenprinz.gameranking

import android.content.Context
import android.net.Uri

/**
 * Zugang zum Server: Adresse und Widget-Schlüssel aus dem Widget-Link, den Chris im Game Ranking
 * (Reiter „Handy & Widget“) erzeugt. Der Schlüssel kann nur Widget-Daten lesen und Einträge ausblenden.
 */
data class Zugang(val basis: String, val token: String) {
    val datenUrl get() = "$basis/api/ranking/widget?t=$token"
    val ausblendenUrl get() = "$basis/api/ranking/widget/ausblenden?t=$token"
    val rankingUrl get() = "$basis/game-ranking"
    fun spielUrl(appid: Long) = "$basis/game-ranking#app=$appid"
    fun tabUrl(tab: String) = "$basis/game-ranking#tab=$tab"
}

object Konfig {
    private fun prefs(c: Context) = c.getSharedPreferences("game-ranking", Context.MODE_PRIVATE)

    /** Nimmt jeden Widget-Link (Bild- oder Daten-Adresse) und zieht Server und Schlüssel heraus. */
    fun ausLink(text: String): Zugang? {
        val u = runCatching { Uri.parse(text.trim()) }.getOrNull() ?: return null
        if (u.scheme != "https" && u.scheme != "http") return null
        val host = u.host ?: return null
        val t = u.getQueryParameter("t")?.trim() ?: return null
        if (!Regex("^[A-Za-z0-9_-]{16,128}$").matches(t)) return null
        val port = if (u.port > 0) ":${u.port}" else ""
        return Zugang("${u.scheme}://$host$port", t)
    }

    fun zugang(c: Context): Zugang? {
        val p = prefs(c)
        val b = p.getString("basis", null) ?: return null
        val t = p.getString("token", null) ?: return null
        return Zugang(b, t)
    }

    fun speichern(c: Context, z: Zugang) {
        prefs(c).edit().putString("basis", z.basis).putString("token", z.token).apply()
    }

    fun linkText(c: Context): String = zugang(c)?.datenUrl ?: ""

    var Context.letzterFehler: Boolean
        get() = prefs(this).getBoolean("fehler", false)
        set(v) = prefs(this).edit().putBoolean("fehler", v).apply()

    var Context.letzterAbruf: Long
        get() = prefs(this).getLong("abruf", 0L)
        set(v) = prefs(this).edit().putLong("abruf", v).apply()
}
