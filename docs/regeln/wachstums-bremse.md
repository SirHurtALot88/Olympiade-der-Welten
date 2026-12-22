# Wachstumsbremse (Stempel `wachstumsBremse`, 22.12.)

**Chris, 22.12.:** „Spielerwachstum stärker bremsen, ja.“

**Chris, 22.12., zur Kurve:** „ok dann max target 5 stärke pro season für ausnahmetalente 4 sind stark 3 sind gut aber hinten raus müsste es auch mal wieder runter gehen“ und „wenn es mir rein um die attribute geht will ich nu rsihcergehen dass der schnitt der reinen attribute nicht 80 irgendwann übersteigt und wir jemanden mit 12x99 haben weißt du?“, dazu „kein deckel also! Weli es muss möglich sein von nem 25er spieler sich auhc hoch zu arbeiten“.

**Chris, 22.12., zur Wiedergeburt:** „das heißt wir können doch noch was runter gehen auf vllt 58-63%? sonst übertrifft er sich ja recht leicht“ (ersetzt „ca 65% toleranz 62-68“).

**Chris, 22.12., zum Maß:** „aber achtung nicht den "gestreckten" schnitt nehmen sondern den realen schnitt der 12 attribute! der ist niemals 99 im aktuellen was den besten spieler angeht“

Maß ist überall der **echte Schnitt der zwölf Attribute** (Datenbank-Skala; bester Spieler heute 75), nicht der Gesamtwert aus `gesamtwertAusAttributen`. Neue Spiele strecken die Attribute nicht mehr (eigener PR). In schon gestreckten Spielen rechnet die Kurve vorher zurück (`schnittAufEchteSkala`) und die Wiedergeburt danach wieder in die Spielskala (`aufSpielSkala`).

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `wachstumsBremse` = "neu" (Zahlen `WACHSTUMS_KURVE` in `lib/training/wachstums-kurve.ts`):

1. **Zielhöhe je Spieler** (`zielSchnitt`): Grundschnitt aus der Datenbank (`playerBaselines`) × 1,14 × Talentart, plus 0,3 × (60 − Grundschnitt) für schwache Grundwerte. Über 78 wird sie weich und erreicht 81 nie. **Ausnahmetalente** (Potenzial ab 90) zielen mindestens auf 79,5.
2. **Ankommender Anteil:** Vom Zuwachs aus Training und Einsatz kommt Abstand zur Zielhöhe / 10 an, höchstens das 1,8-Fache (Aufholen weit darunter), mindestens 1 % (**kein Deckel**), ab 30 Jahren nur noch 1 %.
3. **Weiche Tempogrenze** je Saison: 4,5 Punkte Schnitt bis 23 Jahre, danach 3,6 und 2,7; Talentart 0,7 bis 1,2; schwache Zielhöhen langsamer (bis 70 %), nahe an der Zielhöhe höchstens 0,8 × Abstand. Darüber bleiben 2 % vom Zuwachs.
4. **Wiedergeborene** (`attributeAusGrundwerten`, `KARRIERE_ZAHLEN.wachstumsBremse`): Schnitt 58 bis 63 % (im Mittel 60,5 %) des Grundschnitts aus der Datenbank, nicht der angepassten Werte. Profil der Grundwerte, je Attribut ±5 %. Gleich für alle. Fehlen Grundwerte, gilt der neu8-Weg.
5. **Wunderkinder** (Potenzial 90 bis 99) bei der Wiedergeburt 3 % statt 0,4 %: aus ihnen entsteht die Spitze.

Gilt für Kader (`saisonRestFuer`, Buchung und Prognose) und Spieler ohne Kader (`entwickleOhneKaderNeu`). Altersabbau, Grundabbau und negative Leistung bleiben unverändert.

## Zahlen (Rechenmodell mit den echten Funktionen, kein Saisonlauf)

Abbild „Start Saison 6“ aus Lauf 7, auf ungestreckte Grundwerte zurückgesetzt. Alle Werte echt.

**Verlauf eines Wiedergeborenen** (Talentart normal). „viel“ = 1,5-fache übliche Menge aus Training und Einsatz, „wenig“ = ein Drittel.

| Alter | 18 | 20 | 22 | 24 | 26 | 28 | 30 | 32 | 34 | 36 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tyrael (Grundschnitt 72), viel | 44 | 53 | 62 | 68 | 72 | 73 | 73 | 72 | 69 | 62 |
| Tyrael, normal | 44 | 53 | 61 | 66 | 69 | 71 | 72 | 70 | 68 | 61 |
| Tyrael, wenig | 44 | 48 | 53 | 56 | 59 | 61 | 62 | 61 | 59 | 53 |
| Mittlerer (50), viel | 31 | 38 | 45 | 51 | 54 | 55 | 56 | 55 | 52 | 45 |
| Mittlerer, wenig | 31 | 35 | 39 | 42 | 44 | 46 | 47 | 46 | 43 | 37 |
| Schwacher (35), viel | 21 | 28 | 34 | 39 | 42 | 43 | 44 | 43 | 41 | 36 |
| 25er (Grundschnitt 24), viel | 18 | 25 | 32 | 37 | 39 | 40 | 41 | 39 | 37 | 32 |
| 25er, wenig | 18 | 22 | 26 | 29 | 31 | 32 | 33 | 32 | 30 | 26 |

Zwischen „viel“ und „normal“ liegen nur 1 bis 2 Punkte, weil beide nahe an der Zielhöhe zusammenlaufen; „wenig“ bleibt klar darunter.

**Welt, 40 Saisonwechsel** (`scripts/modell-wachstum-bremse-22-12.ts`, Weg der Spieler ohne Kader für alle, ungestreckt):

| Wechsel | 0 | 1 | 5 | 10 | 20 | 30 | 40 |
|---|---|---|---|---|---|---|---|
| Weltschnitt | 50,3 | 49,3 | 47,1 | 47,1 | 47,7 | 47,4 | 48,0 |
| höchster Schnitt | 75 | 76 | 77 | 79 | 79 | 79 | 79 |
| Spieler 75 bis 80 | 1 | 1 | 3 | 3 | 17 | 15 | 14 |
| Spieler über 80 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

**Frühere Tabellen dieses Tages waren zu hoch:** Sie rechneten ungestreckte Wiedergeburten in einem gestreckten Abbild (Zuwachs × 1,7).

## Stempel und Rückweg

Nur neue Spiele (`stempleWachstumsBremseNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `wachstumsBremseAktivFuer(gameState)`.

**Wiedergeburts-Start einzeln umstellbar:** `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel (wieder 62 bis 80 % vom Potenzial, die Kurve bleibt). Nie von `alt` zurück. Abfrage nur `wiedergeburtsStartNeuAktivFuer(gameState)`.

## Offen

Messung über echte Saisons nur mit Chris' Ja. Das Kadertraining ist im Modell nicht Tag für Tag nachgerechnet (Trainingsmenge als Faktor). Der Wirtschafts-Benchmark kennt den Stempel nicht.
