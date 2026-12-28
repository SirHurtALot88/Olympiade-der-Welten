package de.entenprinz.gameranking

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.view.View
import android.widget.FrameLayout
import androidx.test.core.app.ApplicationProvider
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.io.File

/**
 * Zeichnet beide Widgets so, wie der Startbildschirm sie aus den RemoteViews aufbaut, und legt sie als PNG unter
 * app/build/vorschau ab (Abgleich mit dem Mockup). Cover: GR_COVER_DIR/<appid>.jpg, sonst Farbverläufe.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [34], qualifiers = "w411dp-h891dp-xxhdpi")
class VorschauTest {
    private val c: Context = ApplicationProvider.getApplicationContext()
    private val zugang = Zugang("https://game-rankings.duckdns.org", "a".repeat(48))

    private val json = """
    {"releases":[
      {"appid":1,"name":"Guns of Eschaton","bild":null,"release":0,"datum":"Di, 08.12.","abstand":"in 2 Tagen","tage":2,"koop":true},
      {"appid":2,"name":"Citystate Metropolis","bild":null,"release":0,"datum":"Do, 10.12.","abstand":"in 4 Tagen","tage":4,"koop":false},
      {"appid":3,"name":"HELLCARD II","bild":null,"release":0,"datum":"Do, 21.01.2027","abstand":"in 46 Tagen","tage":46,"koop":true},
      {"appid":4,"name":"Warhammer 40,000: Dark Heresy","bild":null,"release":0,"datum":"Do, 28.01.2027","abstand":"in 53 Tagen","tage":53,"koop":false},
      {"appid":5,"name":"Tropico 7","bild":null,"release":0,"datum":"Januar 2027","abstand":"","tage":53,"koop":false},
      {"appid":6,"name":"Some Extremely Long Game Name That Overflows","bild":null,"release":0,"datum":"Fr, 05.02.2027","abstand":"in 61 Tagen","tage":61,"koop":false}],
     "erschienen":[
      {"appid":21,"name":"Hades II","bild":null,"release":0,"datum":"Fr, 04.12.","abstand":"vor 2 Tagen","tage":-2,"koop":false},
      {"appid":22,"name":"Mewgenics","bild":null,"release":0,"datum":"Di, 24.11.","abstand":"vor 12 Tagen","tage":-12,"koop":true},
      {"appid":23,"name":"Some Extremely Long Game Name That Overflows","bild":null,"release":0,"datum":"Mo, 02.11.","abstand":"vor 5 Wochen","tage":-34,"koop":false}],
     "deals":[
      {"appid":11,"name":"Tom Clancy's Ghost Recon® Breakpoint","bild":null,"key":7.19,"steam":59.99,"ersparnis":0.88,"haendler":"Loaded","link":"https://www.keyforsteam.de/x"},
      {"appid":12,"name":"The Division 2","bild":null,"key":4.91,"steam":29.99,"ersparnis":0.84,"haendler":"Instant Gaming","link":null},
      {"appid":13,"name":"7 Days to Die","bild":null,"key":6.87,"steam":44.99,"ersparnis":0.85,"haendler":"Loaded","link":null},
      {"appid":14,"name":"Ready or Not","bild":null,"key":12.48,"steam":49.99,"ersparnis":0.75,"haendler":"Gamesplanet","link":null},
      {"appid":15,"name":"Manor Lords","bild":null,"key":11.27,"steam":39.99,"ersparnis":0.72,"haendler":"Loaded","link":null},
      {"appid":16,"name":"Darktide","bild":null,"key":9.5,"steam":39.99,"ersparnis":0.76,"haendler":"Loaded","link":null}],
     "stand":"2026-12-06T08:41:00.000Z","dealsStand":"2026-12-06T08:00:00.000Z","wunsch":"ok"}
    """.trimIndent()

    private val namen = mapOf(1L to "eschaton", 2L to "citystate", 3L to "hellcard", 4L to "darkheresy", 5L to "tropico",
        11L to "breakpoint", 12L to "division", 13L to "7days", 14L to "readyornot", 15L to "manorlords")

    private fun cover(appid: Long): Bitmap? {
        val dir = System.getenv("GR_COVER_DIR")
        val f = namen[appid]?.let { File(dir ?: "-", "$it.jpg") }
        if (f != null && f.exists()) return Bilder.runden(BitmapFactory.decodeFile(f.path))
        if (appid == 6L || appid == 16L) return null
        val b = Bitmap.createBitmap(Bilder.BREITE, Bilder.HOEHE, Bitmap.Config.ARGB_8888)
        val p = Paint().apply { shader = LinearGradient(0f, 0f, 276f, 129f, (0xFF203050 + appid * 0x090311).toInt(), 0xFF101820.toInt(), Shader.TileMode.CLAMP) }
        Canvas(b).drawRect(0f, 0f, 276f, 129f, p)
        return Bilder.runden(b)
    }

    private fun zeichne(art: Art, hDp: Int, daten: WidgetDaten?, z: Zugang? = zugang, datei: String): View {
        val rv = WidgetBauer.bauen(c, art, 7, z, daten, false, hDp) { cover(it) }
        val d = c.resources.displayMetrics.density
        val w = (388 * d).toInt()
        val h = (hDp * d).toInt()
        val eltern = FrameLayout(c)
        val v = rv.apply(c, eltern)
        eltern.addView(v, FrameLayout.LayoutParams(w, h))
        eltern.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY))
        eltern.layout(0, 0, w, h)
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        Canvas(bmp).apply { drawColor(0xFF33363D.toInt()) ; eltern.draw(this) }
        val ziel = File("build/vorschau").apply { mkdirs() }
        File(ziel, datei).outputStream().use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return v
    }

    @Test
    fun halbeSeite() {
        val v = zeichne(Art.HALB, 420, DatenQuelle.parse(json), datei = "halb.png")
        assertEquals(3, (v.findViewById<android.widget.LinearLayout>(R.id.liste_rel)).childCount)
        assertEquals(3, (v.findViewById<android.widget.LinearLayout>(R.id.liste_neu)).childCount)
    }

    @Test
    fun ganzeSeite() {
        val v = zeichne(Art.GANZ, 820, DatenQuelle.parse(json), datei = "ganz.png")
        assertEquals(6, (v.findViewById<android.widget.LinearLayout>(R.id.liste_rel)).childCount)
    }

    @Test
    fun kleinereGanzeSeiteZeigtWeniger() {
        val v = zeichne(Art.GANZ, 600, DatenQuelle.parse(json), datei = "ganz-600.png")
        assertEquals(5, (v.findViewById<android.widget.LinearLayout>(R.id.liste_rel)).childCount)
    }

    @Test
    fun hoheHalbeSeiteMitLinks() {
        val v = zeichne(Art.HALB, 580, DatenQuelle.parse(json), datei = "halb-580.png")
        assertEquals(android.view.View.VISIBLE, v.findViewById<android.view.View>(R.id.links).visibility)
    }

    @Test
    fun leerUndUneingerichtet() {
        val leer = DatenQuelle.parse("""{"releases":[],"erschienen":[],"deals":[],"stand":"2026-12-06T08:41:00Z","dealsStand":null,"wunsch":"keine-id"}""")
        zeichne(Art.HALB, 420, leer, datei = "leer.png")
        zeichne(Art.HALB, 420, null, z = null, datei = "nicht-eingerichtet.png")
    }

    @Test
    fun linkUndTexte() {
        val z = Konfig.ausLink(" https://game-rankings.duckdns.org/api/ranking/widget/bild?t=${"b".repeat(48)}&g=halb ")
        assertNotNull(z)
        assertEquals("https://game-rankings.duckdns.org/api/ranking/widget?t=${"b".repeat(48)}", z!!.datenUrl)
        assertEquals("https://game-rankings.duckdns.org/game-ranking#app=42", z.spielUrl(42))
        assertNull(Konfig.ausLink("https://game-rankings.duckdns.org/api/ranking/widget?t=kurz"))
        assertNull(Konfig.ausLink("ftp://x/y?t=${"b".repeat(48)}"))
        assertEquals("08.12" to "Di", Text.datumBlock("Di, 08.12."))
        assertEquals("Jan" to "2027", Text.datumBlock("Januar 2027"))
        assertEquals("7,19 €", Text.eur(7.19))
        assertEquals("−88 %", Text.prozent(0.88))
        assertEquals("Ghost Recon Breakpoint", Text.kurz("Tom Clancy's Ghost Recon® Breakpoint"))
        assertEquals("09:41", Text.uhrzeit("2026-12-06T08:41:00.000Z"))
    }
}
