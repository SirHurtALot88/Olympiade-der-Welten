# Was heißt „spielbar und macht Spaß“? Zielliste mit Zahlen

Stand 24.12. (nur die mit 24.12. belegten Zeilen neu; die übrigen „Stand“-Werte sind vom 21.12. und inzwischen teils überholt). Gehört zur Spiel-Bibel (`docs/design/spiel-bibel.md`, Vision je System dort). Diese Liste ist der Maßstab, an dem der Koordinator jeden Messlauf auswertet (Chris, 21.12. 18:44: „nicht nur Zahlen liefern, sondern gegen die Vision auswerten und Verbesserungen vorschlagen“). Sie ersetzt keine Regel, sie sagt, wann das Ergebnis gut genug ist.

## So liest man die Liste

- **Ziel** ist der Wert, den das Spiel erreichen soll. **Stand** ist der letzte bekannte Messwert mit Quelle (Rechenmodell, Startdraft oder Kurztest; nichts davon ist ein echter Mehrsaisonlauf). **Art**: **C** = Chris hat die Zahl genannt oder entschieden, **M** = Messwert aus der Eichung, **V** = Vorschlag des Koordinators, gilt bis Chris widerspricht.
- **Richtwerte, keine Kappen** (Chris: keine Hardcaps, Zahlen als Richtwert, Absicht verstehen). Eine Abweichung von ein paar Prozent ist kein Fehler; ein Wert, der außerhalb des Bandes liegt, ist ein Befund für den Koordinator, kein Grund zum Deckeln. Ausreißer wie Wunderkinder sind gewollt.
- **Standardtest** ist eine Saison bis Start Saison 2 mit echtem Draft (`scripts/messe-saisonlauf-echt.ts`, Bericht mit Ampel `bericht.md`). Mehr Saisons nur nach Chris' Ja. **Die Wirtschaft wird am Vermögen gemessen** (Chris, 24.12.): Kasse + Marktwert + Gebäudewert zu Beginn der Folgesaison nach den Transfers, gegen den Faktor, auch im Ausland. Das 12-Saisons-Rechenmodell ist Stand 24.12. nicht belastbar. Gemessen wird immer mit `OLY_LIGA_FORMAT=40`.
- Die Ampel-Schwellen im Bericht (`AMPEL_SCHWELLEN`) sind noch Annahmen; sie sollen aus dieser Liste kommen, sobald Chris sie bestätigt hat.

## 1. Kader und Gehalt

| Größe | Ziel | Stand | Art |
|---|---|---|---|
| Kader je Klub, Mindest | nie unter 12, überall (Chris, 22.12.) | gebaut (`docs/regeln/kader-minimum.md`) | C |
| Kader je Klub, Ø | 14 bis 16 (Chris, 24.12.); Höchstzahl 16 plus 2 Entwicklungsplätze | erste gespielte Saison (24.12.): Ø 15,9 | C |
| Vermögen zu Faktor | Änderung des Vermögens aller 40 Klubs folgt dem Faktor (Richtwert ± 4 Punkte) | 24.12., Faktor 1,08: +6,4 % (ohne Kredite +4,0 %) | C (Messpunkt), V (Band) |
| Kassen zu Faktor | Faktor 1,00: Summe der Kassen beider Ligen bleibt gleich, 1,01 etwa +1 % | noch nicht über mehrere Saisons gemessen (5-Saisons-Test läuft) | C |
| Gehalt zu festen Einnahmen (Gehaltsquote) | Liga-1-Schnittkader nach dem Draft bei etwa 100 %; Vorstandsrahmen Basis 75 bis 110 %, mit Boost bis 150 % nur bei gedecktem Polster | nach Startdraft 117 bis 123 % (Liga 1), 115 bis 116 % (Liga 2); Kurztest Liga 2: 140 bis 149 % | V (Review 21.12.) |
| Gehalt eines schwachen Spielers | billig, aber nie null (Lohn unten, Boden 0,40 am Regler) | im Spiel gesetzt, Wirkung nur im Modell gemessen | V (PM-Entscheid 21.12.; Chris fand eine frühe, starke Senkung zu krass) |
| Teams im Notkredit, Pleiten | Notkredit nur einzelne Teams, **keine Pleite**, Investor-Rettung nur am Limit | Modell: Notkredit 1 und 3 %, 0 Pleiten, 0 Investor-Rettungen | M |
| Kasse | klein halten, nicht horten (Notreserve; 60 bis 130 C in einer Kasse ist „viel zu hoch“); Weltkasse bleibt flach | Ausland hortet etwa 15 bis 17 % je Jahr (Befund), unser Weltfaktor 0,82 = −18 % Weltvermögen trifft | C (Horten), M |
| Geld bleibt erhalten | jede Buchung hat Gegenpartei, kein „Loch“ | Wächter `lib/schatten/kontobuch.ts` | C |

## 2. Liga, Wettbewerb, Welt

| Größe | Ziel | Stand | Art |
|---|---|---|---|
| Einnahmen Liga 1 zu Liga 2 | **1,75 : 1** auf alle Einnahmen (Chris, 24.12., feste Vorgabe) | erste gespielte Saison: 1,59 (Liga 1 erreicht weniger Sponsorboni als geplant) | C |
| Klassenerhalt eines Aufsteigers | mindestens 40 % | Modell: Vorstand des Aufsteigers plant mit Mittelfeld 41 % (weltweit 37 %), Fahrstuhl 42 %; ohne den Hebel 23 % | C (Ziel), M |
| Stärke je Gebiet, Verhältnis zu uns = 1,0 | Aurelien 1,6, Solmara 1,3, Olympiade 1,0, Brumeval 0,85, Vesperia 0,65 | nach #2873 und Startdraft: 1,70 / 1,26 / 0,91 / 0,64 (Reihenfolge Aurelien, Solmara, Brumeval, Vesperia) | C (Ziel), M |
| Stars bei uns | Anteil der Spieler mit Marktwert 40 und mehr bei uns etwa 20 % | 12 bis 14 %; etwa 3 Stars je Liga-1-Klub, Sättigung durch die Pick-Logik | V (Ziel „etwa 20 %“ aus PM-Entscheid 21.12.) |
| Top-50-Stars | haben immer einen Klub | im Spiel erzwungen (#2736) | C |
| Draft-Vielfalt | jedes Spiel anders; Team-Übereinstimmung zwischen zwei Drafts niedrig | Ø 19,6 % über 4 Drafts | C, M |
| Handel zwischen Teams | spürbar vorhanden (reger Handel, loyale Spieler), über das ganze Jahr, auch im Ausland | Kurztest: 0 Verkäufe zwischen Teams, nur freier Markt (Mittelfenster 103 Käufe und 133 Verkäufe); Ausland nur zum Saisonende | C |
| Verhandlungs-Zähler | je Saison Angebote, angenommen, abgelehnt, abgebrochen sichtbar; Scheitern kommt vor, auch KI gegen KI | Zähler im Kurztest 0 | C (Zähler gewünscht) |

## 3. Spieler: Entwicklung, Alter, Wert

| Größe | Ziel | Stand | Art |
|---|---|---|---|
| Entwicklung je Saison | Verteilung 10/20/40/20/10 %; Top-Talente bis etwa +15 Stärke in einer Saison, keine Kappe; Ausreißer nach oben und unten gewollt | Regel neu8 gebaut, Modell hält die Verteilung; Messung am Spiel offen | C |
| Welt-Schnitt der Stärke | bleibt über Saisons stabil (Modell: Schnitt 55,5, Top 10 etwa 78, etwa 145 Spieler ab 70, schwächste 10 % etwa 45) | Welt-Start: Schnitt 58,6, p10 49,3, Top 10 78,3, ab 70: 143; ohne Gegenmaßnahme sinkt der Schnitt auf 45 | M, V (Korridor = Welt-Schnitt) |
| Netto-Entwicklung Ø je Saison | früher Liga-Korridor −1 bis +1; heute Welt-Schnitt (Wiedergeburt schiebt etwa +5 an) | Messlauf S1 bis S3: −0,08 / −0,25 / −0,27 | M |
| Altersverlauf | Wachstum 18 bis 23, Hochphase 24 bis 29, Abbau ab etwa 30, Ende 32 bis 40; kein Spieler erreicht mit 23 schon sein Potenzial | Alter gebaut; Probe Ausland jung +1,09, alt −1,61 je Saison | C |
| Beispiel alter Star | Stärke 71 mit 32 J.: 71 → 70 → 68 → 65 → 61 → 57 über fünf Jahre, Marktwert 60 → 51 → 41 → 30 → 21 → 15 | heute 71 → 70,5 → 69 → 67,5 → 65 → 63 (Abbau zu mild) | V (Modell) |
| Einbrüche im Alter | ab 35 gibt es Einbrüche von 6 und mehr Punkten (etwa 3 % je Saison), mehr 4er-Einbrüche | heute 0 % | V |
| Potenzial erreichen | nicht jeder; Wunderkinder selten (Wunder-Chance 0,4 % bei Wiedergeburt) | Messung offen | C |
| Spitze über Generationen | die Spitze hält über 30 bis 40 Saisons, Karriere etwa 18 bis 20 Saisons, neue Stars kommen nach | nur im Modell geprüft | C |
| Karriereende und Wiedergeburt | je Saison nur einzelne Karriereenden, nie die halbe Liga; Wiedergeborene starten mit 55 bis 72 % des Potenzials | gebaut, Saisonende nur per Tests geprüft | C |
| Marktwert zu Leistungswert | MW/LW am Draft etwa 0,95 (bis 20 J. 1,08, 33 bis 35 J. 0,83, ab 36 J. 0,70) | 0,954; nach 3 Saisons 0,935 / 0,906 / 0,879 | M |
| Wunderkind verschleiert | ungescoutet breite Spanne (Halbbreite bis 45 %, Jugend bis ×1,375), mit Scouten enger, in der Verhandlung exakt | gebaut (#2867); nach 1 Saison etwa 63 %, nach 2 etwa 86 % bekannt | M |

## 4. Verletzung und Leiden

| Größe | Ziel | Stand | Art |
|---|---|---|---|
| Einsatzverletzungen je Team und Saison | etwa 1,4 (56 in 40 Teams); die Bibel verlangt „ein Team etwa alle 3 bis 5 Spieltage, Ausdauer eingerechnet“ | geeicht auf 1,40; im 4-Spieltage-Kurztest 16 Einsatz + 7 Ausdauer. **Zählweise Bibel gegen Eichung ungeklärt** | M, offen für Chris |
| Verletzungen mit bleibendem Schaden | etwa 9,5 von 55 je Saison in der Liga | Modell Fassung 3; nach Eichung 1,3 statt 2 etwas weniger | M |
| Summe der Punktverluste | etwa 171 Attributpunkte je Saison in der Liga (86 bleibend), 0,32 je Spieler | Modell | M |
| Schwerste Verletzung | bleibend etwa −12 % Marktwert, Erholung 10 Spieltage nach der Rückkehr (sehr schwer 20) | entschieden 21.12., V1 gebaut | C |
| Tags „Verletzungsanfällig“ / „Robust“ | je etwa 3 % der Spieler beim Start, Faktor ×1,5 bzw. ×0,7 | entschieden | C |
| Reha | Stufe 5 senkt Dauer und Chance je um 30 % (6 % je Stufe) | gebaut (PR #2843, gestapelt) | C |
| Leiden | etwa 25 neue Fälle je Saison in einer Liga, etwa 4,4 % der Spieler gleichzeitig betroffen, 18 von 40 Teams, etwa 4,5 chronisch; in allen Ligen skaliert | gebaut (neue Spiele); am echten Spiel nicht gemessen | M, C (alle Ligen) |
| Behandlung Leiden | laufend 15 % Tagesgehalt je Spieltag und Fall | gebaut | V |

## 5. Gebäude, Scouting, Zeit zwischen den Spieltagen

| Größe | Ziel | Stand | Art |
|---|---|---|---|
| Gebäude-Rendite | etwa 15 % der Einnahmen fließen in Ausbau und Betrieb (alle sieben lebenden Gebäude auf Stufe 5 wären rund 37 % der Ø-Einnahme Liga 1, das ist die Obergrenze, nicht das Ziel) | Live-Stand Saison 1: fast nichts gebaut; Modell mit Überschuss-Bau: Rendite 15 %, Kasse 116 und 57 | V (PM-Entscheid 21.12.), M |
| Reha-Wirkung | Ausfalltage durch Einsatzverletzungen von 4,6 auf 2,4 je Team und Saison bei Stufe 5 | Modell | M |
| Scouting | Nebel stark, Aufträge laufen automatisch, nie „~Zahl“ | gebaut | C |
| Zeit zwischen den Spieltagen | 3 bis 5 Minuten zu tun, kein Zwang | Ereignis-Briefe und Zeitung gebaut; Zeit nicht gemessen | C |
| Saisondauer | etwa 3 Stunden je Saison; Saisonende mit Transfers ist der Höhepunkt | nicht gemessen | C |

## 6. Disziplinen und Technik

| Größe | Ziel | Stand | Art |
|---|---|---|---|
| Rangtreue rho (ein Spiel) | harte Schranke 0,75, Ziel über 0,80, angestrebt 0,85; nur gegen reine Eignung | Wächter `scripts/pruefe-rangtreue-schranke.mjs` | C |
| Pp-Abweichung | höchstens 25 (Pflicht), Optimum unter 15 | Messung `scripts/messe-arena-einfluss.mjs` | C |
| Spieldauer | 3 bis 5 Minuten, Ziel etwa 4, keine Zeitlupe | `scripts/miss-spieldauer-gebucht.mjs` | C |
| Bild gleich Wertung | Kontakt nur bei echter Nähe, jede gerechnete Aktion sichtbar | Sicht-Wächter nur Zeitfahren und Große Staffel | C |
| Messlatte der 20 Disziplinen | **etwa 80 % je Disziplin** in einer guten Fassung (Chris, 23.12.) | 23.12.: Mittel 44 %, TDM 55, Zeitfahren 59; seitdem gebaut, nicht neu gezählt | C (Ziel), M |
| Bildrate und Start | Bildrate nicht unter 30, Start der Arena höchstens 10 Sekunden; Ruckeln gemessen an Bildzeit-Ausreißern, nicht an fps | Ursache des Ruckelns offen (Chris: RTX 4070 Super ruckelt trotzdem) | V |
| Stabilität | keine Abstürze, eine ganze Saison per Leertaste durchspielbar, Transfers über mehrere Saisons funktionieren | Saisonlauf-Skript (30 Minuten je Saison) läuft; früher brach ein Lauf an Spieltag 11 ab (Arena-Eingabe-Divergenz) | C |
| Mehrspieler | bis zu drei Menschen gleichzeitig; KI-Partien rechnet der Server im Hintergrund in höchstens 2 Minuten | Konzept in der Bibel; jede neue Seite und Mechanik muss für drei Menschen und Delegation gebaut sein | C |

## Wann ist es „spielbar“?

Chris spielt selbst, sobald der Koordinator nach der echten Schlussmessung meldet: keine Abstürze, die Zeilen der Tabellen 1 und 2 liegen im Band (Kader, Vermögen und Kassen zum Faktor, Gehalt zu Einnahmen, kein Pleite-Team, Stärke-Verhältnis der Gebiete), die Entwicklung der Welt ist stabil (Tabelle 3) und die beiden Benchmark-Disziplinen (Zeitfahren, TDM) erfüllen die Pflichtschranken (Tabelle 6). Chris hat seit 24.12. ein neues Spiel zum Spielen bekommen; die Liste bleibt der Maßstab für weitere Messungen.

## Pflege

Wer eine Zahl ändert oder neu misst, trägt Wert und Quelle in „Stand“ ein und lässt die Art stehen. Eine neue Chris-Entscheidung ersetzt eine V-Zeile und bekommt Art C mit Datum in der Quelle des Regeldokuments. Die Wurzel-`CLAUDE.md` bekommt dafür keine Zeilen (Zeichenlimit); sie verweist über die Bibel hierher.
