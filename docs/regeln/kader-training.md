# Kader-Training nach Alter (Stempel `kaderTraining`, 21.12. abends)

**Anlass (Chris, 21.12.):** Das Ziel beim Training ist nicht mehr ein Liga-Schnitt 0, sondern der Schnitt der ganzen Welt. Kader mit +15 (Liga 1) und +25 (Liga 2) Attributpunkten je Spieler und Saison sind zu viel, alte Spieler bauen kaum ab.

## Ursache (Rechenmodell, kein Saisonlauf)

- Ein-Saison-Test 21.12. abends (`/mnt/project-files/messweg-saisonlauf/lauf-21-12-abend/bericht.md`): Summe der zwölf Attribute je Spieler und Saison, Liga 1 +15, Liga 2 +25, Ausland im Mittel +7,7, freier Pool −3,5. Die Attribut-Skala (#2885, offen) war **nicht** im Lauf (kein Stempel, Welt-Schnitt der Attribute 51).
- Training, Einsätze, Anlage und Team-Ausrichtung geben jedem Kader-Spieler rund **+21** je Saison, in jedem Alter gleich. Der übrige Abbau (Grundabbau, Marktwert-Druck) nimmt nur 5 bis 8 weg. Bei "neu5" bis "neu7" fing der Liga-Thermostat (`ligaAbbauFaktor`) den Rest auf; "neu8" hat ihn abgeschaltet (Welt-Weg statt Liga-Netto), ohne das Training auf den Welt-Weg zu eichen.
- Der Welt-Weg (Ausland, Pool: `entwickleOhneKaderNeu`) gibt dagegen nur Entfaltung, Alterskurve und `WELT_GRUND_NEU8` (im Mittel +3,6). Modell (`scripts/modell-entwicklung-welt-21-12.ts`, neues Spiel, ein Saisonwechsel, echte Funktionen): Welt-Weg Summe +2,8, Gesamtwert (Stärke) ±0 — die Welt hält. Der Kader lag bei etwa +13,6, also rund fünfmal höher. Bei 31 bis 34 Jahren hob das Training den Altersabbau fast ganz auf.

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `kaderTraining` = "neu" wirkt ein Alters-Fenster auf **Training** (Budget je Spieltag) und den **positiven Teil der Leistung** der Kader-Spieler (`KADER_TRAINING_NEU` in `lib/training/entwicklung-alter.ts`): bis 23 Jahre 0,37, bis 27 0,35, bis 30 0,30, bis 32 0,25, älter 0,18 (Fassung 2, Chris 21.12. 20:08: Liga-Netto −2,5 bis +5 je Spieler und Saison; Fassung 1 hatte 0,62/0,58/0,50/0,42/0,30). Kein Deckel, nie 0. Entfaltung, Altersabbau, Grundabbau und negative Leistung bleiben. Ein Regler je Zeile.

Stellen: Training `spieltag-training.ts` (Budget) und `organic-season-progression.ts` (Rest-Prognose); Leistung `leistungFuerTag` (Buchung, Neuberechnung) und `leistungsErwartungJeTag` (Prognose); eine Frage `kaderTrainingFaktorFuer(gameState, spielerId)`.

## Zahlen (Modell, Summe der zwölf Attribute je Spieler und Saison, Weltalter-Mix)

| Alter | Welt-Weg | Kader vorher | Kader nachher (Fassung 2) |
|---|---|---|---|
| bis 20 | +20,7 | +28,1 | +14,9 |
| 21–23 | +12,1 | +22,7 | +9,4 |
| 24–27 | +7,4 | +18,9 | +5,3 |
| 28–30 | +2,5 | +14,0 | −0,7 |
| 31–32 | −3,7 | +8,8 | −7,0 |
| 33–34 | −13,9 | −1,5 | −18,7 |
| ab 35 | −38,3 | −26,2 | −43,5 |
| Mittel | +3,1 | +14,0 | −0,4 |

Mit den gemessenen Quellen des Ein-Saison-Tests gerechnet (Näherung): **Liga 1 +15 → −0,5, Liga 2 +25 → +10,6, beide zusammen +5,1** (Chris-Korridor −2,5 bis +5). Liga 2 bleibt über +5, weil sie jung ist: schon ohne Training liegt ihr Welt-Weg bei etwa +5, dazu kommt die Entfaltung der Talente (+12, von Chris gewollt). Mit einer einheitlichen Regel sind Liga 1 ≥ −2,5 und Liga 2 ≤ +5 zugleich nicht erreichbar (der Abstand der beiden Ligen liegt bei etwa 12, der Korridor ist 7,5 breit); dafür bräuchte es eine Regelung je Liga.

## Warum wächst Liga 2 so stark? (Modell am frischen Spiel mit echtem Startdraft, `scripts/modell-potenzial-luecke-21-12.ts`)

| Gruppe | Ø Alter | Ø Stärke | Ø Potenzial | Ø Lücke | Lücke ≥ 15 |
|---|---|---|---|---|---|
| Liga 1 | 24,3 | 57,2 | 64,7 | 8,9 | 28 % |
| Liga 2 | 23,3 | 51,4 | 59,2 | 10,0 | 30 % |
| Pool | 27,1 | 59,4 | 64,5 | 6,6 | 11 % |

Liga 2 ist jünger (45 % bis 20 Jahre, Liga 1 34 %), nicht von höherem Potenzial: Die Lücke ist nur 1,1 größer, das Potenzial sogar niedriger. Die Lücke fällt mit dem Alter von 14 (bis 20) auf 3,5 (ab 33). Die KI-Teams ziehen im Draft allerdings mehr Spieler mit Luft (Kader-Lücke 9 bis 10 gegen 6,6 im Pool).

**Startverteilung des Potenzials:** Ältere haben kaum Luft (ab 33: 56 % unter 3, nur 8 % ab 10; 28 bis 30: 16 % ab 10). Schwache Ältere haben meist niedriges Potenzial (28 bis 30: 74 %, ab 31: 83 bis 90 % unter 3). Das Alter wird beim neuen Spiel aus Stärke geteilt durch Potenzial gewürfelt (`lib/alter/lebenslauf.ts`), darum passt es schon. Offen bleibt: Junge schwache mit niedrigem Potenzial gibt es kaum (bis 20 Jahre: 9 % unter 3, bis 23: 27 %). Der Potenzial-Zug (gleichverteilt zwischen Stärke und 5 Sternen, `deriveHiddenPotentialScore`) ist der Regler; nicht geändert.

## 40 Saisons Welt-Modell (Variante neu8 mit 0,4 % Wunderkindern, 2 Läufe, Abbild live-save)

| Saison | Schnitt | Streuung | schwächste 10 % | stärkste 10 % | Top 10 | Zahl ab 70 |
|---|---|---|---|---|---|---|
| 0 | 58,6 | 7,2 | 49,3 | 67,4 | 78,3 | 143 |
| 10 | 55,9 | 9,3 | 43,4 | 67,9 | 82,8 | 169 |
| 20 | 55,7 | 9,3 | 43,7 | 67,8 | 87,8 | 194 |
| 40 | 55,7 | 8,6 | 44,5 | 66,9 | 88,1 | 151 |

Die Welt klumpt nicht in der Mitte (Streuung steigt von 7,2 auf 8,6), der Schnitt sinkt in zehn Saisons um etwa 3 und bleibt dann stabil; unten fehlen rund 5 Punkte, oben kommen etwa 10 dazu (Wunderkinder, Regler).

## Stempel und Rückweg

Nur neue Spiele (`stempleKaderTrainingNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_KADER_TRAINING=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaderTrainingAktivFuer(gameState)`.

## Offen

Messung über eine echte Saison nur mit Chris' Ja (Mess-Regel). Wiedergeburt (Original-Form) hebt den Welt-Schnitt der Attribute zusätzlich um etwa +2; ob das Ziel „Welt ±0" damit erreicht ist, zeigt erst der Saisonlauf. Der Wirtschafts-Benchmark kennt den Stempel nicht.

## Folge 22.12.: Kader-Symmetrie

Das Fenster galt nur für Training und den positiven Teil der Leistung; negative Leistung und übriger Abbau blieben ungekürzt (Liga 1 −22,7 gegen Ausland +5,4). Stempel `kaderSymmetrie` dehnt dasselbe Fenster auf beide aus, siehe `docs/regeln/kader-symmetrie.md`. Die Modell-Näherung oben (Kader nachher, Liga 1 −0,5) setzte das schon voraus, der Bau hatte es nicht.

## Folge 22.12.: Wachstumsbremse

In neuen Spielen bremst die Wachstumskurve statt der neu8-Bremse, siehe `docs/regeln/wachstums-bremse.md`.
