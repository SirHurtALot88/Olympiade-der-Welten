package de.entenprinz.gameranking

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

/** Cover der Steam-Spiele: einmal laden, auf Widget-Größe (92 × 43 dp, dreifach) zuschneiden, Ecken runden. */
object Bilder {
    const val BREITE = 276
    const val HOEHE = 129
    private const val RADIUS = 24f

    private fun datei(c: Context, appid: Long) = File(File(c.filesDir, "cover").apply { mkdirs() }, "$appid.png")

    fun lesen(c: Context, appid: Long): Bitmap? =
        datei(c, appid).takeIf { it.exists() }?.let { runCatching { BitmapFactory.decodeFile(it.path) }.getOrNull() }

    fun laden(c: Context, appid: Long, url: String?) {
        if (url.isNullOrBlank() || datei(c, appid).exists()) return
        val v = URL(url).openConnection() as HttpURLConnection
        try {
            v.connectTimeout = 10000
            v.readTimeout = 15000
            if (v.responseCode !in 200..299) return
            val roh = v.inputStream.use { BitmapFactory.decodeStream(it) } ?: return
            datei(c, appid).outputStream().use { runden(roh).compress(Bitmap.CompressFormat.PNG, 100, it) }
        } finally {
            v.disconnect()
        }
    }

    /** Mittig zuschneiden (wie centerCrop) und mit runden Ecken zeichnen. */
    fun runden(roh: Bitmap): Bitmap {
        val aus = Bitmap.createBitmap(BREITE, HOEHE, Bitmap.Config.ARGB_8888)
        val s = maxOf(BREITE.toFloat() / roh.width, HOEHE.toFloat() / roh.height)
        val m = Matrix().apply {
            setScale(s, s)
            postTranslate((BREITE - roh.width * s) / 2f, (HOEHE - roh.height * s) / 2f)
        }
        val shader = BitmapShader(roh, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP).apply { setLocalMatrix(m) }
        val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { this.shader = shader }
        Canvas(aus).drawRoundRect(RectF(0f, 0f, BREITE.toFloat(), HOEHE.toFloat()), RADIUS, RADIUS, p)
        return aus
    }

    /** Alte Cover wegräumen, die in keinem Eintrag mehr vorkommen. */
    fun aufraeumen(c: Context, behalten: Set<Long>) {
        File(c.filesDir, "cover").listFiles()?.forEach { f ->
            if (f.nameWithoutExtension.toLongOrNull() !in behalten) f.delete()
        }
    }
}
