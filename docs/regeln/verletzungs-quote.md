# Verletzungs-Quote (Chris, 22.12., Stempel `verletzungsQuote`)

Chris, 22.12.: „rein vom bauchgefühl hätte ich gesagt bei 2 ligen müssten die verletzungen fast doppelt so hoch sein also eher 250-300“ und „wir müssten uns irgendwo zwischen fußball und rugby einpendeln, tendenz richtung rugby würde ich fast sagen bei unserem dirty sport“.

Gemeint ist hier die Verletzung durch **Erschöpfung** (ein Spieltag Ausfall). Die echten Verletzungen mit längerer Ausfallzeit kommen oben drauf und haben ihre eigene Regel.

## Die Kurve (Risiko je Einsatz nach Erschöpfung vor dem Einsatz)

| Erschöpfung | bis 25 | 50 | 80 | 100 |
|---|---|---|---|---|
| `alt` | 0 % | 3 % | 25 % | 33 % |
| `neu` | 0 % | 8 % | 35 % | 47 % |

Zahlen nur in `lib/fatigue/fatigue-calibration.ts` (`FATIGUE_INJURY_RISK_ANCHORS_NEU`, `@stellschraube`). Die neue Kurve löst für neue Spiele die ältere Vorgabe „bis 50 nur 2–3 %“ ab.

## Stempel und Rückweg

- Nur neue Spiele. Laufende Spielstände behalten `alt`.
- Abfrage nur `verletzungsQuoteWirksam(gameState, matchdayId)` (`lib/resolve/verletzungs-quote.ts`).
- Rückweg `OLY_VERLETZUNGS_QUOTE=alt`, Notbremse `alt-sofort` (nur Server).
- Buchung, Einsatzliste, Spielerprofil, Training und Inbox zeigen die Kurve des Spielstands.
- **Die KI rechnet beim Aufstellen und Schonen weiter mit der alten Kurve.** Ihre Schwellen sind darauf geeicht; mit den höheren Prozentwerten würde sie deutlich mehr schonen und die Quote wieder drücken.

## Rechenwerte (22.12., Modell mit echter Buchung, kein Saisonlauf)

40 Teams, 20 Spieltage, Battle. Das Modell ist auf den Messlauf 7 geeicht (dort 134 bis 173 Verletzungen je Saison, mit `alt` rechnet es 157). Die Aufstellung ist darin vereinfacht nachgebildet, die Zahlen sind Richtwerte.

| | je Saison (40 Teams) | je Einsatz | Spieltag 1–4 | Spieltag 17–20 |
|---|---|---|---|---|
| `alt` | 157 | 2,5 % | 1,1 % | 3,2 % |
| `neu` | 286 | 4,5 % | 2,2 % | 5,9 % |
| `neu`, alle Reha Stufe 1 | 334 | 5,2 % | 2,5 % | 7,1 % |
| `neu`, alle Reha Stufe 3 | 249 | 3,9 % | 1,9 % | 4,9 % |
| `neu`, alle Reha Stufe 5 | 158 | 2,5 % | 1,2 % | 2,9 % |

Kleine Kader: Anteil der Team-Spieltage, an denen nicht alle Plätze besetzt werden können.

| Kader | `alt` | `neu` |
|---|---|---|
| 11 (Pflichtkader) | 5,5 % | 6,7 % |
| 13 | 0 % | 0,1 % |
| 15 | 0 % | 0 % |

## Ausland (Stempel `auslandsVerletzungen`)

Bis 22.12. verletzte sich in den 160 Auslandsklubs niemand. Neue Spiele:

- **Ausdauerverletzung:** Risiko je Einsatz von 2 % am ersten auf 7 % am letzten Spieltag (`lib/schatten/schatten-parameter.ts`, `@stellschraube`), im Schnitt wie bei uns. Erschöpfung gibt es dort nicht. Halbe Leistung in der Disziplin, ein Spieltag Pause.
- **Echte Verletzungen:** derselbe Wurf und dieselbe Tabelle wie bei unseren Teams (`lib/verletzung/`, Erschöpfung fest 35, keine Reha), Pause 1 bis 16 Spieltage, kein Abzug in der laufenden Disziplin. Nur wenn auch `verletzungsFolgen` gilt.
- **Kleine Kader:** Bleiben wegen Verletzter Plätze leer, springt eine Aushilfe ein (halbe mittlere Klub-Eignung, kein PP, nicht gespeichert). Kein Klub wird handlungsunfähig. `AUSLAND_AUSHILFE_STAERKE` ist die Schraube.
- Gespeichert wird nur, wer sich verletzt hat (`schattenWelt.wertung.verletzungen`, je Verletzung Spieler, Spieltag, Ausfall), je Saison neu.
- Sichtbar an der Bestenliste der Welt (Hinweis mit Diagnose und restlicher Pause) und am Spieler selbst (`getPlayerAvailabilityView`). Wer verletzt zu uns wechselt, bleibt verletzt, bis die Pause um ist.
- Rückweg `OLY_AUSLANDS_VERLETZUNGEN=alt`, Notbremse `alt-sofort`.
