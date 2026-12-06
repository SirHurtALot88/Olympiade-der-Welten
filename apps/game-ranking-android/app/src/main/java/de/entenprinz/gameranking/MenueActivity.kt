package de.entenprinz.gameranking

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import kotlin.concurrent.thread

/** Menü hinter dem ⋯ einer Widget-Zeile: öffnen (Steam bzw. Key-Angebot), im Game Ranking öffnen, 7 Tage ausblenden. */
class MenueActivity : Activity() {
    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        setContentView(R.layout.activity_menue)
        val art = intent.getStringExtra("art") ?: "r"
        val appid = intent.getLongExtra("appid", 0L)
        val name = intent.getStringExtra("name") ?: ""
        val ziel = intent.getStringExtra("ziel")
        val z = Konfig.zugang(this)
        findViewById<TextView>(R.id.titel).text = Text.kurz(name)
        findViewById<TextView>(R.id.unter).text = intent.getStringExtra("unter") ?: ""

        findViewById<Button>(R.id.haupt).apply {
            text = if (art == "d") "Key-Angebot öffnen" else "Auf Steam öffnen"
            setOnClickListener { oeffnen(ziel) }
        }
        findViewById<Button>(R.id.ranking).setOnClickListener {
            z?.let { startActivity(RankingActivity.intent(this, it.spielUrl(appid))) }
            finish()
        }
        findViewById<Button>(R.id.abbrechen).setOnClickListener { finish() }
        findViewById<Button>(R.id.ausblenden).setOnClickListener { knopf ->
            if (z == null) return@setOnClickListener finish()
            knopf.isEnabled = false
            val key = "$art:$appid"
            thread {
                val ok = runCatching { DatenQuelle.ausblenden(z, key, name) }.isSuccess
                if (ok) {
                    DatenQuelle.ohne(this, key)
                    Zeichner.alle(this)
                    Aktualisierung.jetzt(this)
                }
                runOnUiThread {
                    Toast.makeText(this, if (ok) "${Text.kurz(name)} ist 7 Tage ausgeblendet" else "Hat nicht geklappt, keine Verbindung?", Toast.LENGTH_SHORT).show()
                    finish()
                }
            }
        }
    }

    private fun oeffnen(url: String?) {
        if (url != null) startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        finish()
    }
}
