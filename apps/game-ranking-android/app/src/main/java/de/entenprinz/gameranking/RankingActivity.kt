package de.entenprinz.gameranking

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.TextView

/**
 * Chris 06.12.2026: „Bisher komme ich immer nur auf dieser Seite raus, das hat keinen Mehrwert.“
 * Die App öffnet deshalb das Game Ranking selbst (WebView, Anmeldung bleibt gespeichert); Zurück folgt dem Verlauf der Seite.
 * Steam, Key-Shops und andere fremde Seiten gehen im Browser bzw. in der Steam-App auf. ⚙ führt zur Einrichtung.
 */
class RankingActivity : Activity() {
    private lateinit var web: WebView
    private val basis get() = Konfig.zugang(this)?.basis ?: "https://game-rankings.duckdns.org"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(s: Bundle?) {
        super.onCreate(s)
        setContentView(R.layout.activity_ranking)
        web = findViewById(R.id.web)
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, false)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.setSupportMultipleWindows(false)
        web.setBackgroundColor(getColor(R.color.grund))
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                val u = r.url
                if (u.host == Uri.parse(basis).host) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, u)) }
                return true
            }

            override fun onPageFinished(v: WebView, url: String) {
                CookieManager.getInstance().flush()
            }
        }
        findViewById<TextView>(R.id.einstellungen).setOnClickListener {
            startActivity(Intent(this, HauptActivity::class.java))
        }
        if (s != null) web.restoreState(s) else web.loadUrl(ziel(intent))
        if (Konfig.zugang(this) == null && s == null) startActivity(Intent(this, HauptActivity::class.java))
    }

    private fun ziel(i: Intent?): String {
        val d = i?.data
        return if (d != null && d.host == Uri.parse(basis).host) d.toString() else "$basis/game-ranking"
    }

    override fun onNewIntent(i: Intent) {
        super.onNewIntent(i)
        if (i.data != null) web.loadUrl(ziel(i))
    }

    override fun onSaveInstanceState(out: Bundle) {
        super.onSaveInstanceState(out)
        web.saveState(out)
    }

    @Deprecated("Zurück-Taste: erst im Verlauf der Seite zurück, dann App verlassen")
    override fun onBackPressed() {
        if (web.canGoBack()) web.goBack() else @Suppress("DEPRECATION") super.onBackPressed()
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    companion object {
        fun intent(c: android.content.Context, url: String): Intent =
            Intent(c, RankingActivity::class.java).setData(Uri.parse(url))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    }
}
