# Scouts verteilen: Plan und Stand (Scheibe 1 gebaut 19.12.)

Anlass (Chris, 18.12.): Scouts als Größe, die man auf Aufträge verteilt; ohne Auftrag scouten sie zufällig; höchstens 5 Aufträge; die Poolgröße folgt den Filtern; Pflichtfilter Marktwert bis, Fit ab, Gehalt bis, damit nicht „eine Milliarde Spieler“ gescoutet werden.

## 1. Was heute gilt (Stand #2545/#2547)
- Office-Stufe 0 bis 5 gibt Plätze 1/2/2/3/3/4 und ein Tempo je Auftrag (mit Stempel `scoutTempo` 2/3/4/5/6/8 Sichtungen je Spieltag und Auftrag). Der erste Auftrag ist gratis, jeder weitere kostet 0,20 bis 0,05 C je Spieltag.
- Filter heute: Marktwert von/bis, Gehalt bis, „auch andere Teams“; alle freiwillig. Das Suchfeld (`scoutSuchfeldGroesse`) zählt nur öffentliche Kriterien.
- Chefscout/KI legt Aufträge an, wenn der Mensch nichts setzt; ein Handauftrag überschreibt sie (Chris, 13.12.).

## 2. Vorschlag: Scouts als verteilbare Größe
- **Scouts im Trupp:** 5 am Start, +2 je Office-Stufe, also 5/7/9/11/13/15 für Stufe 0 bis 5.
- **Ein Scout sichtet 2 Spieler je Spieltag** (Stellschraube `SICHTUNGEN_JE_SCOUT`). Gründe: Stufe 0 bringt dann 10 Sichtungen je Spieltag in einem Auftrag (heute 2, mit `scoutTempo` auch nur 2), Stufe 5 etwa 30 (heute bis 32 über vier Aufträge). Mit 1 Sichtung je Scout wäre das Spiel auf hoher Stufe langsamer als heute.
- **Verteilen:** je Auftrag ein Regler 0 bis N Scouts (Plus/Minus, Summe höchstens Trupp). Bis zu **5 Aufträge** gleichzeitig, unabhängig von der Stufe; die Stufe bestimmt nur die Zahl der Scouts. Ein Auftrag ohne Scout ruht.
- **Ohne Auftrag oder mit freien Scouts: Streifzug.** Nicht verteilte Scouts sichten zufällig aus dem öffentlich sichtbaren Pool (freie Spieler zuerst, dann Kader anderer Teams, nie schon gesichtete). Sie bringen Kurzberichte (Wissen), aber keine Funde und keine Marke „Fund“. Der Streifzug ist die Ruheposition: wer nichts einstellt, hat trotzdem etwas.
- **Chefscout:** bleibt Standard. Hat der Mensch nichts verteilt, verteilt der Chefscout den Trupp selbst (Aufträge nach Bedarf, Rest Streifzug). Verteilt der Mensch, gilt seine Verteilung; löscht er sie, übernimmt der Chefscout wieder.
- **Kosten:** Vorschlag ohne neue Gebühr je Auftrag: der Trupp gehört zum Office (kein Zusatzgehalt). Wer bei „Aufträge kosten ein bisschen“ bleiben will, kann je Scout über 5 eine kleine Gebühr je Spieltag nehmen (Zahlen nur in `scout-auftrag-tabelle.ts`). Entscheidung bei Chris (Frage 1).

## 3. Poolgröße und Pflichtfilter
- **Poolgröße live im Formular:** „Suchfeld 412 Spieler, mit 4 Scouts etwa 52 Spieltage“ (Suchfeld geteilt durch Scouts mal Sichtungen). Ab etwa 40 Spieltagen (zwei Saisons) steht eine gelbe Warnung „zu groß, Filter enger setzen“; ab 100 Spieltagen lässt sich der Auftrag nicht starten.
- **Pflichtfilter vor dem Start:** Marktwert bis, Gehalt bis, Fit ab (Team-Passung). Das Formular füllt sie vor: Marktwert bis = frei verfügbares Transferbudget, Gehalt bis = frei im Gehaltstopf, Fit ab = 0. Der Mensch ändert sie, löschen geht nicht (leer = Vorgabe).
- **Was „Fit“ heißt (Chris 19.12.):** die Team-Passung, der Wert am Transfermarkt aus Gesinnung, Traits usw. (`team-fit-matrix`, `transfermarkt-fit`), der auch die Verlängerungsbereitschaft steuert. Der Filter „Fit ab“ filtert nur nach dem Teil, den das Team sichtbar hat (Nebel: Spieler mit unbekanntem Fit werden nicht über den Filter verraten, sondern wie bei allen verdeckten Werten erst nach der Sichtung bewertet). Die Spalte „Top 6“ (Zuwachs der besten sechs auf der Leitachse) bleibt in der Fundliste als Zusatzinfo, ist aber kein Filter.
- Die Filter wirken wie bisher auf das Suchfeld und damit auf die Dauer; der Pflichtfilter ersetzt kein neues Konzept, er macht die vorhandenen Filter verbindlich.

## 4. Bauscheiben (je ein kleiner PR, Stempel `scoutTrupp`, Rückweg `OLY_SCOUT_TRUPP=alt`)
1. **Kern:** Trupp-Größe aus Office-Stufe, Verteilung je Auftrag im Spielstand (`scoutAuftraegeByTeamId`), Sichtungen je Spieltag aus Scouts statt Tempo; ohne Stempel altes Verhalten. Tests, Umstellung laufender Aufträge (alte Aufträge bekommen Scouts nach altem Tempo).
2. **Seite:** Scout-Regler je Auftrag, „frei: 3 Scouts“-Zähler im Kopf, fünf Plätze, Streifzug-Karte.
3. **Streifzug und Chefscout:** zufällige Sichtung freier Scouts, Chefscout verteilt den Trupp.
4. **Formular:** Pflichtfilter mit Vorgaben, Poolgröße und Dauer live, Warnstufen.
5. **KI-Teams:** nutzen denselben Trupp (Standardverteilung durch den Chefscout); danach Messung nur nach Chris' Ja (Spielstandgröße, Wissen je Team).

## 5. Fragen und PM-Entscheide (19.12.)
1. Gebühr: Trupp gehört zum Office (kostenlos) oder kostet jeder Scout über 5 etwas?
   **Entschieden (PM 19.12.):** Bis 5 Scouts kostet der Trupp nichts, jeder Scout darüber kostet eine kleine Gebühr je Spieltag (0,02 C, Zahl nur in `scout-auftrag-tabelle.ts`, bei Stufe 5 also 0,2 C je Spieltag). Die alte Gebühr je Auftrag entfällt unter dem Stempel.
2. „Fit ab“: ist das der Top-6-Zuwachs der Leitachse (Vorschlag) oder etwas anderes (z. B. Rang im Kader einer Disziplin)?
   **Entschieden (Chris 19.12., korrigiert den PM-Entscheid):** „Fit“ ist die **Team-Passung**, der vorhandene Wert am Transfermarkt aus Gesinnung, Traits, Rasse und Unterklasse (`lib/market/team-fit-matrix.ts`, `lib/market/transfermarkt-fit.ts`), der auch bestimmt, wie lange jemand verlängern will. Der Filter „Fit ab“ (Scheibe 4) nutzt diesen Wert, **mit Nebel**: er filtert nur so weit, wie der Wert für das Team sichtbar ist (nie nach verdeckten Anteilen). Der Top-6-Zuwachs der Leitachse bleibt als eigene Spalte der Fundliste, ist aber nicht mehr der Filter.
3. Sichtungen je Scout: 2 (Vorschlag) oder 1 mit mehr Scouts?
   **Entschieden (PM 19.12.):** 2 Sichtungen je Scout (`SCOUT_SICHTUNGEN_JE_SCOUT`).
4. Streifzug auch in Kader anderer Teams, oder nur freie Spieler?
   **Entschieden (PM 19.12.):** Der Streifzug geht auch in die Kader anderer Teams (Scheibe 3).
5. Achsen vor der ersten Sichtung: im Pool-Filter bleiben sie öffentlich (heutige Regel, nötig für „Bereich Achse ab 60“), angezeigt werden sie erst nach der Sichtung als Bereich. In Ordnung?
   **Entschieden (PM 19.12.):** Die Achsen bleiben im Pool-Filter öffentlich (Scheibe 4).

Zahlen sind Vorschläge ohne Messung. Aufwand grob: Scheiben 1 bis 4 je ein kurzer Sonnet-Thread, Scheibe 5 mit Messung.

## 6. Stand Bau
- **Scheibe 1 (Kern) gebaut 19.12.**: Stempel `scoutTrupp` (Rückweg `OLY_SCOUT_TRUPP=alt`), Trupp 5/7/9/11/13/15, 5 Aufträge, `scouts` je Auftrag im Spielstand, Sichtungen = Scouts mal 2, Gebühr nur über 5 Scouts. Altes Tempo wird zur Standardzuteilung (Tempo/2 aufgerundet, Stufe 0: 2 Scouts je Auftrag). Der Chefscout füllt nur so viele Aufträge, wie der Trupp mit der Standardzuteilung versorgt (Stufe 0: 3). Die Seite zeigt Trupp, Scouts je Auftrag und die Trupp-Gebühr; Regler (Scheibe 2) und Streifzug (Scheibe 3) fehlen noch. Doku: `docs/design/scouts-verteilen-19-12.md`.
