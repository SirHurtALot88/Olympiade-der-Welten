package de.entenprinz.gameranking

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import de.entenprinz.gameranking.Konfig.letzterAbruf
import de.entenprinz.gameranking.Konfig.letzterFehler
import java.util.concurrent.TimeUnit

abstract class BasisWidget(private val art: Art) : AppWidgetProvider() {
    override fun onUpdate(c: Context, m: AppWidgetManager, ids: IntArray) {
        ids.forEach { Zeichner.zeichnen(c, m, it, art) }
        Aktualisierung.planen(c)
        // Nur bei altem Stand sofort holen; verhindert die bekannte onUpdate-Schleife mit WorkManager.
        if (System.currentTimeMillis() - c.letzterAbruf > 20 * 60_000L) {
            val fertig = goAsync()
            Thread {
                try { Aktualisierung.holen(c, mitCovern = false) } finally { fertig.finish() }
                Aktualisierung.jetzt(c)
            }.start()
        }
    }

    override fun onAppWidgetOptionsChanged(c: Context, m: AppWidgetManager, id: Int, neu: Bundle) =
        Zeichner.zeichnen(c, m, id, art)

    override fun onEnabled(c: Context) = Aktualisierung.planen(c)

    override fun onReceive(c: Context, intent: Intent) {
        if (intent.action == WidgetBauer.AKTUALISIEREN) {
            // Direkt holen (Chris 06.12.: „aktualisiert auch nicht“): Hintergrundjobs hält Android oft zurück.
            val fertig = goAsync()
            Thread {
                try { Aktualisierung.holen(c, mitCovern = false) } finally { fertig.finish() }
                Aktualisierung.jetzt(c)
            }.start()
            return
        }
        super.onReceive(c, intent)
    }
}

class HalbWidget : BasisWidget(Art.HALB)
class GanzWidget : BasisWidget(Art.GANZ)

object Zeichner {
    fun alle(c: Context) {
        val m = AppWidgetManager.getInstance(c)
        m.getAppWidgetIds(ComponentName(c, HalbWidget::class.java)).forEach { zeichnen(c, m, it, Art.HALB) }
        m.getAppWidgetIds(ComponentName(c, GanzWidget::class.java)).forEach { zeichnen(c, m, it, Art.GANZ) }
    }

    fun zeichnen(c: Context, m: AppWidgetManager, id: Int, art: Art) {
        val h = m.getAppWidgetOptions(id)?.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT)?.takeIf { it > 0 }
        m.updateAppWidget(id, WidgetBauer.bauen(c, art, id, Konfig.zugang(c), DatenQuelle.cache(c), c.letzterFehler, h))
    }
}

object Aktualisierung {
    private val netz = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

    fun planen(c: Context) {
        val r = PeriodicWorkRequestBuilder<AktualisierenWorker>(30, TimeUnit.MINUTES).setConstraints(netz).build()
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("game-ranking-takt", ExistingPeriodicWorkPolicy.KEEP, r)
    }

    /** Sofort im aufrufenden Faden holen (nicht im Hauptfaden aufrufen). */
    fun holen(c: Context, mitCovern: Boolean = true) = Holen.ausfuehren(c, mitCovern)

    fun jetzt(c: Context) {
        val r = OneTimeWorkRequestBuilder<AktualisierenWorker>().setConstraints(netz).build()
        WorkManager.getInstance(c).enqueueUniqueWork("game-ranking-jetzt", ExistingWorkPolicy.REPLACE, r)
    }
}

/** Holt die Widget-Daten und Cover vom Server und zeichnet alle Widgets neu. */
class AktualisierenWorker(c: Context, p: WorkerParameters) : Worker(c, p) {
    override fun doWork(): Result {
        Aktualisierung.holen(applicationContext)
        return Result.success()
    }
}

private object Holen {
    fun ausfuehren(c: Context, mitCovern: Boolean) {
        val z = Konfig.zugang(c) ?: return
        try {
            val json = DatenQuelle.holen(z)
            val d = DatenQuelle.parse(json)
            DatenQuelle.cacheSchreiben(c, json)
            c.letzterFehler = false
            c.letzterAbruf = System.currentTimeMillis()
            Zeichner.alle(c)
            if (!mitCovern) return
            d.releases.forEach { runCatching { Bilder.laden(c, it.appid, it.bild) } }
            d.erschienen.forEach { runCatching { Bilder.laden(c, it.appid, it.bild) } }
            Bilder.aufraeumen(c, (d.releases.map { it.appid } + d.erschienen.map { it.appid }).toSet())
        } catch (e: Exception) {
            c.letzterFehler = true
        }
        Zeichner.alle(c)
    }
}
