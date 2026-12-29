# Wachstumsbremse (Stempel `wachstumsBremse`, 22.12.)

**Chris, 22.12.:** „Spielerwachstum stärker bremsen, ja.“

**Chris, 22.12., zur Kurve:** „ok dann max target 5 stärke pro season für ausnahmetalente 4 sind stark 3 sind gut aber hinten raus müsste es auch mal wieder runter gehen“ und „wenn es mir rein um die attribute geht will ich nu rsihcergehen dass der schnitt der reinen attribute nicht 80 irgendwann übersteigt und wir jemanden mit 12x99 haben weißt du?“, dazu „kein deckel also! Weli es muss möglich sein von nem 25er spieler sich auhc hoch zu arbeiten“.

**Chris, 22.12., zur Wiedergeburt:** „das heißt wir können doch noch was runter gehen auf vllt 58-63%? sonst übertrifft er sich ja recht leicht“ (ersetzt „ca 65% toleranz 62-68“).

**Chris, 22.12., zum Maß:** „aber achtung nicht den "gestreckten" schnitt nehmen sondern den realen schnitt der 12 attribute! der ist niemals 99 im aktuellen was den besten spieler angeht“

**Chris, 22.12., zur doppelten Bremse:** „Zuwachs limitieren je mehr man am Potential ist hatten wir doch eh PRO attribut schon oider nicht? ist das nun doppelt drin?“

**Chris, 22.12., zu den Quellen:** „ich würde sagen 40% aus talent + alter 30% aus Leistung 30% training ca“

**Chris, 22.12., zur Grenze:** „ok sagen wir 78 ist im AVG die absolute grenze“ (ersetzt „nie über 80“ und „ca 75“).

Maß ist überall der **echte Schnitt der zwölf Attribute** (Datenbank-Skala; bester Spieler heute 75), nicht der Gesamtwert aus `gesamtwertAusAttributen`. Neue Spiele strecken die Attribute nicht mehr (eigener PR). In schon gestreckten Spielen rechnet die Kurve vorher zurück (`schnittAufEchteSkala`) und die Wiedergeburt danach wieder in die Spielskala (`aufSpielSkala`).

## Regel

Unter `entwicklungsRegel` "neu8" und Stempel `wachstumsBremse` = "neu" (Zahlen `WACHSTUMS_KURVE` und `WACHSTUMS_QUELLEN` in `lib/training/wachstums-kurve.ts`):

1. **Zielhöhe je Spieler** (`zielSchnitt`): Grundschnitt aus der Datenbank (`playerBaselines`) × Förderung × Talentart, plus 0,3 × (60 − Grundschnitt) für schwache Grundwerte. **Förderung** nach Einsatzquote: 0,87 (kaum Einsätze) über 1,097 (Liga-Mittel) bis 1,20 ab Quote 0,7, also ab etwa 15 von 20 Spieltagen; mehr Einsätze heben die Zielhöhe nicht weiter (Chris, 22.12.: „ein spieler das max dann auch mit 15-16 einsätzen erreichen können müsste“). Verletzungstage zählen nicht in die Quote, kosten aber den Zuwachs des Tages. Ohne Team zählt „kaum Einsätze“, Ausland nach seiner Quote (ohne Wertung: Mittel). Über 73 wird die Höhe weich und erreicht 78 nie. Wunderkinder mit Potenzial ab 90 zielen mindestens auf 77.
2. **Absolute Grenze 78:** ab echtem Schnitt 78 kommt kein Zuwachs mehr an (`platz`). Sie ist die einzige harte Grenze, von Chris ausdrücklich verlangt; die Kurve flacht vorher von selbst aus.
3. **Ankommender Anteil:** Abstand zur Zielhöhe / 10, höchstens das 1,8-Fache (Aufholen weit darunter), mindestens 1 %, ab 30 Jahren nur noch 1 %.
4. **Weiche Tempogrenze** je Saison: 4,5 Punkte Schnitt bis 23 Jahre, danach 3,6 und 2,7; Talentart 0,7 bis 1,2; schwache Zielhöhen langsamer (bis 70 %), nahe an der Zielhöhe höchstens 0,8 × Abstand. Darüber bleiben 2 % vom Zuwachs.
5. **Eine Bremse für die Menge:** Die Kurve ersetzt die neu8-Saisonbremse. Die Abflachung je Attribut nahe der Obergrenze (`ertragsFaktor`) entscheidet nur noch, **welche** Attribute wachsen, nicht wie viel (`verteileOhneMengenVerlust`); die Obergrenze je Attribut bleibt.
6. **Quellen im Kader** (Ziel 40 % Talent und Alter, 30 % Leistung, 30 % Training bei mittlerem Training): Talent × 0,45, Training × 1,56, Leistung × 1,85 (auch die negative). Zum Talent gehört jetzt auch die Grundentwicklung nach der Lücke zum Potenzial, die bisher nur Spieler ohne Team bekamen.
7. **Kader nie langsamer als ohne Team:** Liegt das gewichtete Talent unter Entfaltung plus Grundentwicklung eines Spielers ohne Team (abzüglich 75 % des Trainings), wird es angehoben (`kaderTalentTag`).
8. **Wiedergeborene** (`attributeAusGrundwerten`, `KARRIERE_ZAHLEN.wachstumsBremse`): Schnitt 58 bis 63 % (im Mittel 60,5 %) des Grundschnitts aus der Datenbank, nicht der angepassten Werte. Profil der Grundwerte, je Attribut ±5 %. Gleich für alle. Fehlen Grundwerte, gilt der neu8-Weg. Seit 29.12. ersetzt der Stempel `nachwuchsSchub` diese Spanne durch 72 bis 77 % (`wachstums-formel.md`, „Nachwuchs-Schub“).
9. **Wunderkinder** bei der Wiedergeburt 3 % statt 0,4 %.

Altersabbau und Grundabbau bleiben unverändert.

## Zahlen (Rechenmodell mit den echten Funktionen, kein Saisonlauf)

Abbild „Start Saison 6“ aus Lauf 7, auf ungestreckte Grundwerte zurückgesetzt. Alle Werte echt.

**Mit Einsatzzahlen gerechnet (Tyrael, Höhepunkt):** 10 Einsätze 74, 15 oder 16 Einsätze 75 bis 76, 20 Einsätze 76.

**Wiedergeborene im Kader, Spieltag für Spieltag über die echte Buchung** (`scripts/modell-wachstum-kader-22-12.ts`, mittleres Training, Talentart normal, Obergrenzen offen; die Leistung ist mit den in Lauf 7 gemessenen Werten je Einsatzgruppe eingesetzt):

| Alter | 18 | 20 | 22 | 24 | 26 | 28 | 30 | 32 | 34 | 36 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tyrael (72), viel Einsatz | 44 | 53 | 63 | 72 | 75 | 75 | 76 | 75 | 71 | 63 |
| Tyrael, mittel | 44 | 53 | 63 | 70 | 72 | 73 | 73 | 72 | 69 | 60 |
| Tyrael, wenig | 44 | 52 | 60 | 65 | 66 | 66 | 66 | 66 | 63 | 55 |
| Tyrael, ohne Team | 44 | 52 | 60 | 62 | 63 | 63 | 63 | 63 | 60 | 53 |

**Anteile am positiven Zuwachs**, Kader bis 29, ohne Kurve (Punktsumme je Spieler und Saison in Spielpunkten):

| Training | Talent und Alter | Training | Leistung | Summe |
|---|---|---|---|---|
| vorher, mittel | 16,1 (53 %) | 7,7 (25 %) | 6,7 (22 %) | 30,5 |
| neu, leicht | 19,4 (46 %) | 10,1 (24 %) | 12,4 (30 %) | 41,9 |
| neu, mittel | 18,2 (42 %) | 12,6 (29 %) | 12,4 (29 %) | 43,2 |
| neu, hart | 16,9 (36 %) | 18,1 (38 %) | 12,4 (26 %) | 47,4 |

Der einsatzabhängige Teil der Entfaltung bewegt nur wenige Punkte; der Einfluss der Einsätze kommt vor allem aus der Leistung und der Förderung.

**Welt, 40 Saisonwechsel** (`scripts/modell-wachstum-bremse-22-12.ts`, Kader und Ausland je Saison neu besetzt, Einsätze gemischt):

| Wechsel | 0 | 1 | 10 | 20 | 40 |
|---|---|---|---|---|---|
| Weltschnitt | 50,3 | 49,2 | 46,3 | 46,7 | 46,9 |
| höchster Schnitt | 75 | 74,8 | 71,4 | 74,3 | 73,6 |
| Spieler über 70 | 8 | 6 | 6 | 11 | 6 |
| Spieler über 73 | 2 | 3 | 0 | 3 | 1 |

Haben alle Kaderspieler viel Einsatz: höchster Schnitt 74,9 / 76,0 / 76,7 in Saison 10 / 20 / 40, über 70 sind es 23 / 22 / 17, über 75 höchstens 3, über 78 niemand.

## Stempel und Rückweg

Nur neue Spiele (`stempleWachstumsBremseNeuesSpiel`), nur mit "neu8"; Laden, Saisonwechsel und Spieltag führen fort. Rückweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `wachstumsBremseAktivFuer(gameState)`.

**Wiedergeburts-Start einzeln umstellbar:** `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel (wieder 62 bis 80 % vom Potenzial, die Kurve bleibt). Nie von `alt` zurück. Abfrage nur `wiedergeburtsStartNeuAktivFuer(gameState)`.

## Offen

Messung über echte Saisons nur mit Chris' Ja. Den Abstand zwischen leicht, mittel und hart regelt `docs/regeln/trainings-haerte.md`. Der Wirtschafts-Benchmark kennt den Stempel nicht.
