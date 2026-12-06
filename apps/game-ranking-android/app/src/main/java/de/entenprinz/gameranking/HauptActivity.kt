package de.entenprinz.gameranking

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import de.entenprinz.gameranking.Konfig.letzterAbruf
import de.entenprinz.gameranking.Konfig.letzterFehler
import kotlin.concurrent.thread

/** Einrichtung: Widget-Link einfügen und prüfen, Widgets auf den Startbildschirm legen, Game Ranking öffnen. */
class HauptActivity : Activity() {
    private lateinit var link: EditText
    private lateinit var status: TextView

    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        setContentView(R.layout.activity_haupt)
        link = findViewById(R.id.link)
        status = findViewById(R.id.status)
        link.setText(Konfig.linkText(this))
        findViewById<TextView>(R.id.version).text = "Version " + packageManager.getPackageInfo(packageName, 0).versionName
        zeigeStand()

        findViewById<Button>(R.id.einfuegen).setOnClickListener {
            val cm = getSystemService(ClipboardManager::class.java)
            val t = cm.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this)?.toString()
            if (t.isNullOrBlank()) Toast.makeText(this, "Zwischenablage ist leer", Toast.LENGTH_SHORT).show() else link.setText(t.trim())
        }
        findViewById<Button>(R.id.speichern).setOnClickListener { speichern() }
        findViewById<Button>(R.id.halb).setOnClickListener { anheften(HalbWidget::class.java) }
        findViewById<Button>(R.id.ganz).setOnClickListener { anheften(GanzWidget::class.java) }
        findViewById<Button>(R.id.oeffnen).setOnClickListener {
            val z = Konfig.zugang(this)
            startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(z?.rankingUrl ?: "https://game-rankings.duckdns.org/game-ranking")))
        }
        ausAufruf(intent)
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        ausAufruf(i)
    }

    /** Knopf „In der App einrichten“ auf der Seite: übernimmt den Link und prüft ihn sofort. */
    private fun ausAufruf(i: Intent?) {
        val d = i?.data ?: return
        if (d.scheme != "gameranking" || d.host != "einrichten") return
        val u = d.getQueryParameter("u") ?: return
        // Nur der eigene Server darf so eingerichtet werden; fremde Seiten könnten sonst die Datenquelle umbiegen.
        if (Konfig.ausLink(u)?.basis != "https://game-rankings.duckdns.org") {
            status.text = "Dieser Einrichtungs-Link kommt nicht vom Game Ranking und wurde ignoriert."
            return
        }
        link.setText(u)
        speichern()
    }

    private fun zeigeStand() {
        val d = DatenQuelle.cache(this)
        status.text = when {
            Konfig.zugang(this) == null -> "Noch kein Widget-Link gespeichert."
            d == null -> "Gespeichert, Daten werden geholt …"
            else -> (if (letzterFehler) "Zuletzt nicht erreichbar. " else "Verbunden. ") +
                "Stand ${Text.uhrzeit(d.stand)} · ${d.releases.size} Releases, ${d.deals.size} Key-Deals"
        }
    }

    private fun speichern() {
        val z = Konfig.ausLink(link.text.toString())
        if (z == null) {
            status.text = "Das ist kein Widget-Link. Er sieht so aus: https://game-rankings.duckdns.org/api/ranking/widget/bild?t=…"
            return
        }
        status.text = "Prüfe den Link …"
        thread {
            val text = try {
                val json = DatenQuelle.holen(z)
                val d = DatenQuelle.parse(json)
                Konfig.speichern(this, z)
                DatenQuelle.cacheSchreiben(this, json)
                letzterFehler = false
                letzterAbruf = System.currentTimeMillis()
                Aktualisierung.planen(this)
                Aktualisierung.jetzt(this)
                Zeichner.alle(this)
                "Verbunden. ${d.releases.size} Releases und ${d.deals.size} Key-Deals. Jetzt die Widgets hinzufügen."
            } catch (e: ZugangFehler) {
                "Der Link ist ungültig oder wurde abgeschaltet. Im Game Ranking einen neuen erzeugen."
            } catch (e: Exception) {
                "Server nicht erreichbar: ${e.message ?: e.javaClass.simpleName}"
            }
            runOnUiThread { status.text = text }
        }
    }

    private fun anheften(klasse: Class<*>) {
        val m = AppWidgetManager.getInstance(this)
        if (m.isRequestPinAppWidgetSupported) m.requestPinAppWidget(ComponentName(this, klasse), null, null)
        else Toast.makeText(this, "Startbildschirm lange drücken → Widgets → Game Ranking", Toast.LENGTH_LONG).show()
    }
}
