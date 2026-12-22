# Kader-Symmetrie (Stempel `kaderSymmetrie`, 22.12.)

**Anlass (Messlauf 22.12., Saison 1, Summe der zwölf Attribute je Spieler nach Alter):** Das Alters-Fenster aus `kaderTraining` kürzte nur Training und den positiven Teil der Leistung. Die negative Leistung (Liga 1 im Mittel −12,5 je Spieler und Saison) und der übrige Abbau (Grundabbau plus Marktwert-Druck, Liga 1 −8,7) blieben ungekürzt, Ausland und freie Spieler tragen beides nicht. Ergebnis: Liga 1 −22,7, Liga 2 −2,0, Ausland +5,4. Das ältere Rechenmodell hatte beides mitgefenstert und −0,5 erwartet. Rohdaten: `/mnt/project-files/messweg-saisonlauf/nacht-21-12/entwicklung-kader-varianten.md`.

## Regel (Variante a, Chris/PM 22.12.)

Dasselbe Alters-Fenster (`kaderTrainingFaktorFuer`: bis 23 Jahre 0,37 … ab 33 Jahren 0,18) gilt für
- Training und positive Leistung (wie bisher),
- die **negative Leistung** (`leistungFuerTag`, `leistungsErwartungJeTag`, Prognose `restLeistung`),
- den **übrigen Abbau** je Spieltag (`zeile.abbauTag` in `spieltag-training.ts`, Prognose `abbauJeSpieltag` in `organic-season-progression.ts`).
Altersabbau und Entfaltung bleiben wie für alle. Gut spielen bringt etwas, schlecht spielen kostet etwas, beides gleich gedämpft. Kein Deckel, nie 0.

## Zahlen (gemessene Quellen, Summe der zwölf Attribute je Spieler und Saison)

| Gruppe | Ausland | Liga 1 heute | Liga 1 neu | Liga 2 heute | Liga 2 neu |
|---|---|---|---|---|---|
| bis 20 | +37 | +22 | +32 | +22 | +31 |
| 21–23 | +24 | +14 | +27 | +20 | +29 |
| 24–27 | +11,5 | +3 | +17 | 0 | +12 |
| 28–30 | +5 | −20 | −4 | −5 | +5 |
| 31–32 | −8 | −28 | −11 | −19 | −8 |
| 33–34 | −24 | −49 | −29 | −40 | −25 |
| ab 35 | −76 | −88 | −70 | −92 | −83 |
| alle | +5,4 | −22,7 | −7,8 | −2,0 | +7,9 |

Weltschnitt Saison 1: heute +2,5, neu etwa +4,9 (Korridor −2,5 bis +5). 40-Saisons-Modell (2 Saatstämme): Schnitt 58,0 → 55,7, Welt-Netto im Gleichgewicht +5,1 (heute +3,7), keine Entartung.

## Stempel und Rückweg

Nur neue Spiele (`stempleKaderSymmetrieNeuesSpiel`, Marke `ursprung: "neu"`), nur zusammen mit aktivem `kaderTraining` (also `entwicklungsRegel` „neu8“). Laden, Saisonwechsel und Spieltag führen fort, schalten nie von `alt` auf `neu`. Rückweg `OLY_KADER_SYMMETRIE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaderSymmetrieAktivFuer(gameState)`, Faktor `kaderSymmetrieFaktorFuer`. Gezeigt = gebucht: Buchung, Vorschau und Trainingsseite lesen dieselbe Funktion (Wächter in `tests/kader-symmetrie-stempel.test.ts`).
