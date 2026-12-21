# Kader-Training nach Alter (Stempel `kaderTraining`, 21.12. abends)

**Anlass (Chris, 21.12.):** Das Ziel beim Training ist nicht mehr ein Liga-Schnitt 0, sondern der Schnitt der ganzen Welt. Kader mit +15 (Liga 1) und +25 (Liga 2) Attributpunkten je Spieler und Saison sind zu viel, alte Spieler bauen kaum ab.

## Ursache (Rechenmodell, kein Saisonlauf)

- Ein-Saison-Test 21.12. abends (`/mnt/project-files/messweg-saisonlauf/lauf-21-12-abend/bericht.md`): Summe der zwölf Attribute je Spieler und Saison, Liga 1 +15, Liga 2 +25, Ausland im Mittel +7,7, freier Pool −3,5. Die Attribut-Skala (#2885, offen) war **nicht** im Lauf (kein Stempel, Welt-Schnitt der Attribute 51).
- Training, Einsätze, Anlage und Team-Ausrichtung geben jedem Kader-Spieler rund **+21** je Saison, in jedem Alter gleich. Der übrige Abbau (Grundabbau, Marktwert-Druck) nimmt nur 5 bis 8 weg. Bei "neu5" bis "neu7" fing der Liga-Thermostat (`ligaAbbauFaktor`) den Rest auf; "neu8" hat ihn abgeschaltet (Welt-Weg statt Liga-Netto), ohne das Training auf den Welt-Weg zu eichen.
- Der Welt-Weg (Ausland, Pool: `entwickleOhneKaderNeu`) gibt dagegen nur Entfaltung, Alterskurve und `WELT_GRUND_NEU8` (im Mittel +3,6). Modell (`scripts/modell-entwicklung-welt-21-12.ts`, neues Spiel, ein Saisonwechsel, echte Funktionen): Welt-Weg Summe +2,8, Gesamtwert (Stärke) ±0 — die Welt hält. Der Kader lag bei etwa +13,6, also rund fünfmal höher. Bei 31 bis 34 Jahren hob das Training den Altersabbau fast ganz auf.

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `kaderTraining` = "neu" wirkt ein Alters-Fenster auf **Training** (Budget je Spieltag) und den **positiven Teil der Leistung** der Kader-Spieler (`KADER_TRAINING_NEU` in `lib/training/entwicklung-alter.ts`): bis 23 Jahre 0,62, bis 27 0,58, bis 30 0,50, bis 32 0,42, älter 0,30. Kein Deckel, nie 0. Entfaltung, Altersabbau, Grundabbau und negative Leistung bleiben. Ein Regler je Zeile.

Stellen: Training `spieltag-training.ts` (Budget) und `organic-season-progression.ts` (Rest-Prognose); Leistung `leistungFuerTag` (Buchung, Neuberechnung) und `leistungsErwartungJeTag` (Prognose); eine Frage `kaderTrainingFaktorFuer(gameState, spielerId)`.

## Zahlen (Modell, Summe der zwölf Attribute je Spieler und Saison, Weltalter-Mix)

| Alter | Welt-Weg | Kader vorher | Kader nachher |
|---|---|---|---|
| bis 20 | +21,7 | +28,9 | +20,9 |
| 21–23 | +13,0 | +23,1 | +15,1 |
| 24–27 | +7,6 | +18,3 | +9,4 |
| 28–30 | +2,6 | +14,7 | +4,2 |
| 31–32 | −4,2 | +8,8 | −3,4 |
| 33–34 | −12,7 | −0,1 | −14,8 |
| ab 35 | −45,3 | −32,2 | −46,9 |
| Mittel | +3,0 | +13,8 | +3,8 |

Mit den gemessenen Quellen des Ein-Saison-Tests gerechnet: Liga 1 etwa +15 → +3,5, Liga 2 etwa +25 → +15 (die Liga 2 ist jung, ihr Welt-Weg liegt bei Jungen ohnehin bei +12 bis +20). Näherung: Kader-Alter wie der Welt-Mix, Training +21 und Rest-Abbau −6,5 aus dem Bericht.

## Stempel und Rückweg

Nur neue Spiele (`stempleKaderTrainingNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_KADER_TRAINING=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaderTrainingAktivFuer(gameState)`.

## Offen

Messung über eine echte Saison nur mit Chris' Ja (Mess-Regel). Wiedergeburt (Original-Form) hebt den Welt-Schnitt der Attribute zusätzlich um etwa +2; ob das Ziel „Welt ±0" damit erreicht ist, zeigt erst der Saisonlauf. Der Wirtschafts-Benchmark kennt den Stempel nicht.
