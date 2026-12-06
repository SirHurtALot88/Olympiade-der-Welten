package de.entenprinz.gameranking

import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StrikethroughSpan
import java.text.NumberFormat
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

/** Texte wie im Mockup bzw. auf der Seite (gleiche Regeln wie apps/LEC/src/lib/ranking/widgetBild.tsx). */
object Text {
    private val de = Locale.GERMANY
    private val zahl = NumberFormat.getNumberInstance(de).apply { minimumFractionDigits = 2; maximumFractionDigits = 2 }

    fun eur(x: Double): String = zahl.format(x) + " €"

    fun prozent(ersparnis: Double): String = "−" + Math.round(ersparnis * 100) + " %"

    fun kurz(name: String): String = name.replace(Regex("[™®]"), "")
        .replace(Regex("^Warhammer 40,000: "), "WH40K: ")
        .replace(Regex("^Tom Clancy.s "), "")
        .trim()

    /** „Di, 08.12.“ → („08.12“, „Di“); „Januar 2027“ → („Jan“, „2027“). */
    fun datumBlock(datum: String): Pair<String, String> {
        Regex("^(\\w+), (\\d\\d\\.\\d\\d)\\.").find(datum)?.let { return it.groupValues[2] to it.groupValues[1] }
        val teile = datum.split(" ")
        return teile.getOrElse(0) { "" }.take(3) to teile.getOrElse(1) { "" }
    }

    fun uhrzeit(iso: String, zone: ZoneId = ZoneId.of("Europe/Berlin")): String =
        runCatching { DateTimeFormatter.ofPattern("HH:mm").withZone(zone).format(Instant.parse(iso)) }.getOrDefault("–")

    fun durchgestrichen(text: String): CharSequence =
        SpannableStringBuilder(text).apply { setSpan(StrikethroughSpan(), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }

    fun farbig(text: String, farbe: Int): CharSequence =
        SpannableStringBuilder(text).apply { setSpan(ForegroundColorSpan(farbe), 0, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE) }

    fun verbinde(vararg teile: CharSequence): CharSequence = SpannableStringBuilder().apply { teile.forEach { append(it) } }
}
