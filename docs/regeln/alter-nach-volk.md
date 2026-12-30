# Altern nach Volk und hartes Training im Alter

Zwei Regeln, 29.12. Sie gehören zum Nachwuchs-Schub (`wachstums-formel.md`): die 5/10/15 %-Bremse beim
Altersabbau kommt erst zusammen mit dem Verletzungsrisiko ins Spiel.

## Chris, 28.12. (wörtlich, Auszug)

> „Ob zum Beispiel die Voidborn-Charaktere, die alt sind, sich da deutlich besser halten als […] junge Charaktere.
> Oder ob Zwerge sich anders entwickeln im Alter als Elfen oder als Gnome. Das müsste ja auch deutlich sichtbar sein.“

> „Aber es kann natürlich auch sein, wenn du alt bist, dass du durch solche Sachen verletzungsanfälliger wirst und
> dann immer mehr dich verletzt, weil du trotzdem versuchst, durch hartes Training und so noch dagegen anzuwirken.“

## A. Volk (Stempel `volkAlterung`, Rückweg `OLY_VOLK_ALTERUNG=alt`)

Tabelle: `lib/alter/volk-alterung.ts`. „Abbau“ und „Ende“ sind Jahre später (+) oder früher (−), höchstens zwei.
Tempo ist der Faktor auf den Abbau. Nach Spielerzahl gewichtet bleibt die Welt im Schnitt gleich.

| Volk | Abbau | Ende | Tempo |
|---|---|---|---|
| Göttliche | +2 | +2 | 0,9 |
| Elfen | +2 | +1 | 0,9 |
| Voidborn | +2 | +1 | 0,95 |
| Drachen | +1 | +1 | 0,9 |
| Zwerge | +1 | +1 | 0,85 |
| Pflanzen | +1 | +1 | 0,9 |
| Gnome | +1 | +1 | 0,95 |
| Konstrukte | +1 | 0 | 1,3 |
| Dämonen | 0 | +1 | 1 |
| Menschen | 0 | 0 | 1 |
| Aliens | −1 | 0 | 1 |
| Wasser | −1 | −1 | 1 |
| Echsen | −1 | −1 | 1 |
| Mutanten | −1 | −1 | 1,1 |
| Tauren | −1 | −1 | 1 |
| Orks | −2 | −2 | 1,1 |
| Tiermenschen | −2 | −2 | 1,1 |
| Goblins | −2 | −2 | 1,15 |

- Das Volk wirkt nur **beim Lesen** (`mitVolk`, `lebenslaufFuerSpieler`). Gespeicherte Lebensläufe bleiben unverändert.
- Persönliche Verlaufstypen (Frühblüher, Spätzünder, lange Spitze) bleiben stärker als das Volk.
- Mitdenken: Alterswissen (`alter-wissen.ts`), Laufzeit und Forderung, Kaufalter der KI. Die Akte zeigt einen Satz.
- **Der Marktwert bleibt unverändert** (Chris, 20.12.: Marktwert kommt nur aus den Werten).

## B. Hartes Training im Alter (Stempel `altersRisiko`, Rückweg `OLY_ALTERS_RISIKO=alt`)

Zahlen: `lib/verletzung/alters-training-risiko.ts`.

- Ab 33 (nach Volk verschoben) hebt **Hart** die Verletzungsgefahr um 33 %, je weiteres Jahr 7 Punkte mehr.
  **Mittel** um 2 %, je Jahr 2 Punkte. **Leicht** gar nicht.
- Gilt für Einsatz- und Ermüdungsverletzungen; Anzeige und Buchung lesen dieselbe Funktion. Ausland ebenso.
- **Trainingsverletzung** (29.12., auch auf der Bank, sonst wäre Hart dort geschenkt): nur Hart ab 33, je Spieltag 1,2 %,
  je Jahr 0,2 Punkte mehr (rund 0,24 Fälle je Saison mit 33, 0,36 mit 36). 80 % leicht (1 Spieltag), sonst mittel
  (2 bis 3), nie schwer, also nie ein Karriereende. Ausland ebenso.
- Die Trainingsseite zeigt „H!“ bzw. den Hinweis mit der Prozentzahl.
- KI: ehrgeizige alte Spieler dürfen hart trainieren, wenn sie ausgeruht sind und das Risiko klein bleibt.

## Nachrechnung ohne Saisonlauf

`scripts/entwicklung/welt-vorausrechnung.ts` (zehn Saisonwechsel) und `scripts/entwicklung/alters-risiko-rechnung.ts`.

- Weltschnitt nach zehn Wechseln: 605,5 ohne, 605,3 mit Volk. Top 50: 882 gegen 875. Karriereenden und
  Abbau ab 31 im Schnitt gleich (−11,4).
- Abbau je Saison ab 31 (ohne → mit): Elfen −12,6 → −7,5; Göttliche −11,3 → −7,9; Voidborn −10,1 → −5,5;
  Orks −12,1 → −19,6; Tiermenschen −10,9 → −17,7; Goblins −8,4 → −13,6.
- Einsatzverletzungen je Saison und Spieler, Hart gegen Mittel (33 bis 34 Jahre): 0,79 gegen 0,59.
- Bank, gerechnet: Hart fängt gegen Mittel 5 % mehr Abbau auf (etwa 0,5 bis 1 Attributpunkt je Saison) und kostet
  durch die Trainingsverletzung im Schnitt 0,3 bis 0,5 Spieltage.
