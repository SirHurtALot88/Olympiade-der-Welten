# Verkaufsbewertung nach eigener Leistung (Stempel `kiVerkaufLeistung`, 23.12.)

Anlass: die Verkaufsbewertung der KI verglich PP je Einsatz mit 12 / 25 / 40 und teilte durch 75. Auf der heutigen PP-Skala (Median ~1,3,
höchstens ~5) war damit jeder Spieler „schwach“ und keiner „stark“.

Regel `neu`: PP je Einsatz als Anteil am Liga-Median der Marktwert-Klasse (`anteilAmSollFuer`, dieselbe Rechnung wie `moral-leistung.md`),
ab 3 Einsätzen.

| Anteil am Soll | Urteil |
|---|---|
| unter 0,5 | schwach (mit schwachem Tagesscore: „unter Erwartung“) |
| ab 1,5 | stark |
| stufenlos 0 bis 2,0 | Verkaufsdruck sinkt, je höher der Anteil |

Nur neue Spiele. Rückweg `OLY_KI_VERKAUF_LEISTUNG=alt` (nächster Spieltag), Notbremse `alt-sofort`. Urteil: `lib/ai/verkaufs-leistung.ts`.

**Nur Anzeige, alle Spielstände:** die Leistungssätze im Verkaufsfenster („bisher wenig Punkte“, „bisher viele Punkte“) rechnen immer nach der
neuen Regel (`verkaufsGruendeFuerAnzeige`). Priorität, Vorstandsreaktion und KI bleiben im laufenden Spiel unverändert.

Wen die KI wirklich abgibt, entscheidet `ai-composite-sell-score.ts` (ohne diese Schwellen); die Bewertung hier wirkt auf die Vorschau und den
Tausch-Weg (Verkauf plus Kauf).
