package de.entenprinz.gameranking

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

data class Release(
    val appid: Long, val name: String, val bild: String?, val datum: String,
    val abstand: String, val tage: Int, val koop: Boolean,
)

data class Deal(
    val appid: Long, val name: String, val bild: String?, val key: Double, val steam: Double,
    val ersparnis: Double, val haendler: String, val link: String?,
)

data class WidgetDaten(
    val releases: List<Release>, val erschienen: List<Release>, val deals: List<Deal>, val stand: String,
    val dealsStand: String?, val wunsch: String,
)

/** Daten von /api/ranking/widget (Server: apps/LEC/src/lib/ranking/widget.ts), zwischengespeichert für den Start ohne Netz. */
object DatenQuelle {
    private fun JSONObject.str(k: String): String? = if (isNull(k)) null else optString(k, "").ifEmpty { null }
    private fun <T> JSONArray?.liste(f: (JSONObject) -> T): List<T> =
        if (this == null) emptyList() else (0 until length()).map { f(getJSONObject(it)) }

    private fun release(it: JSONObject) = Release(it.getLong("appid"), it.getString("name"), it.str("bild"), it.optString("datum"),
        it.optString("abstand"), it.optInt("tage", 999), it.optBoolean("koop"))

    fun parse(json: String): WidgetDaten {
        val o = JSONObject(json)
        return WidgetDaten(
            releases = o.optJSONArray("releases").liste(::release),
            erschienen = o.optJSONArray("erschienen").liste(::release),
            deals = o.optJSONArray("deals").liste {
                Deal(it.getLong("appid"), it.getString("name"), it.str("bild"), it.getDouble("key"),
                    it.getDouble("steam"), it.getDouble("ersparnis"), it.optString("haendler"), it.str("link"))
            },
            stand = o.optString("stand"),
            dealsStand = o.str("dealsStand"),
            wunsch = o.optString("wunsch", "ok"),
        )
    }

    private fun datei(c: Context) = File(c.filesDir, "widget.json")

    fun cache(c: Context): WidgetDaten? = runCatching { parse(datei(c).readText()) }.getOrNull()

    fun cacheSchreiben(c: Context, json: String) = datei(c).writeText(json)

    /** Nimmt einen ausgeblendeten Eintrag sofort aus dem Zwischenspeicher, damit das Widget nicht auf den Server wartet. */
    fun ohne(c: Context, key: String) {
        val o = runCatching { JSONObject(datei(c).readText()) }.getOrNull() ?: return
        val felder = if (key.startsWith("r:")) listOf("releases", "erschienen") else listOf("deals")
        val id = key.substring(2).toLongOrNull() ?: return
        for (feld in felder) {
            val alt = o.optJSONArray(feld) ?: continue
            val neu = JSONArray()
            for (i in 0 until alt.length()) alt.getJSONObject(i).let { if (it.optLong("appid") != id) neu.put(it) }
            o.put(feld, neu)
        }
        datei(c).writeText(o.toString())
    }

    fun holen(z: Zugang): String = http(z.datenUrl, "GET", null)

    fun ausblenden(z: Zugang, key: String, name: String) {
        http(z.ausblendenUrl, "POST", JSONObject().put("key", key).put("name", name).put("tage", 7).toString())
    }

    private fun http(adresse: String, methode: String, body: String?): String {
        val v = URL(adresse).openConnection() as HttpURLConnection
        try {
            v.requestMethod = methode
            v.connectTimeout = 15000
            v.readTimeout = 20000
            v.setRequestProperty("Accept", "application/json")
            if (body != null) {
                v.doOutput = true
                v.setRequestProperty("Content-Type", "application/json")
                v.outputStream.use { it.write(body.toByteArray()) }
            }
            val code = v.responseCode
            val text = (if (code in 200..299) v.inputStream else v.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (code == 404) throw ZugangFehler()
            if (code !in 200..299) throw RuntimeException("Server antwortet $code")
            return text
        } finally {
            v.disconnect()
        }
    }
}

class ZugangFehler : RuntimeException("Widget-Link ungültig oder abgeschaltet")
