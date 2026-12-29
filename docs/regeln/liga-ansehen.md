# Liga-Ansehen: unsere Ligen holen langsam auf (29.12.)

Chris, 28./29.12.: „deswegen war meine idee, dass sich unsere welt leicht positiv entwickelt im vergleich zum ausland über dauer damit wir mehr und mehr zugang zu
besseren spielern bekommen“.

Teil `liga-ansehen` der Spur Menschen (`menschen.md`): neue Spiele haben ihn, markierte laufende Spiele bekommen ihn beim Saisonwechsel.
Rückweg `OLY_MENSCHEN_AUS=liga-ansehen`. Code: `lib/liga/liga-ansehen.ts`, Stand in `seasonState.ligaAnsehen`.

## Stufe (nur am Saisonwechsel)

`(1 − 0,75^Saisonwechsel) × Bremse`. Nach 1 / 5 / 10 Wechseln also höchstens 0,25 / 0,76 / 0,94. Die Bremse ist 1, solange unser Anteil an den 300
Stärksten der Welt höchstens halb so groß ist wie unser Anteil an allen Spielern, und 0 bei gleichem Anteil. Kein Deckel, das Ausland wird nicht verändert.

## Wirkung

1. **Ausbildung:** Zuwachs unserer Kaderspieler × (1 + 0,15 × Stufe). Sichtbar als Faktor „Liga-Ansehen“ in der Wachstumsrechnung. Altersabbau unverändert.
2. **Halten:** Ein KI-Klub gibt einen seiner Besten ans Ausland erst ab (1 + 0,15 × Stufe)-mal so viel ab. Gelistete und freigegebene Spieler, auslaufende
   Verträge und Klubs im Minus sind nicht betroffen; die Forderungs-Obergrenze (2 × bzw. 1,6 × Marktwert) gilt weiter. Menschen entscheiden selbst.
3. **Arenabote** (Saisonende): wie viele der 300 Stärksten und der Spieler ab 40 Mio. bei uns stehen, nur gezählt.

## Messung (29.12., Vorausrechnung über zehn Wechsel, `welt-vorausrechnung.ts --ansehen`, Start: Teststand des Fünf-Saisons-Laufs)

| nach | 300 Stärkste bei uns ohne / mit | ab 40 Mio. bei uns ohne / mit | Stärke-Summe je Spieler, Welt ohne / mit |
|---|---|---|---|
| Start | 24 / 24 | 62 / 62 | 603,1 / 603,1 |
| 5 Wechseln | 42 / 46 | 92 / 92 | 607,0 / 607,4 |
| 10 Wechseln | 49 / 55 | 106 / 107 | 601,9 / 602,4 |

Die Vorausrechnung kennt keine Transfers, also nur die Wirkung 1. Wirkung 2 (Halten) misst erst ein Saisonlauf.
