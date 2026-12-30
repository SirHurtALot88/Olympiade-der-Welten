# Schiris bestechen (Stempel `bestechung`, 30.12.)

Chris 30.12.: „… dass manchmal Spieler eigenmächtig versuchen, Schiris zu bestechen, was dann entweder eine Strafe geben kann oder es funktioniert.“ Und zur Freigabe: „bestechen kann manchmal auch im spiel selber passieren aber sonst klingt das schon mal nach nem guten konzept bitte umsetzen“.

Neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel. Rückweg `OLY_BESTECHUNG=alt`. Konzept-Seite: https://claude.ai/artifact/4yWiEHTxpfcbcJQ3C13En7

**Stand: Schritt 3 von 6.** Schiri, Sperre, Liga-Strafe und Kabinenbrief wirken zusammen. Bild fehlt noch. Alle Zahlen sind Startwerte.

Der Stempel liegt seit Schritt 3 in `seasonState.bestechungBrief`. Spiele, die vorher angelegt wurden und schon einen gewerteten Spieltag haben, bekommen Wirkung und Brief erst ab dem nächsten Saisonwechsel. Ohne Ereignis-Briefe (`ereignisse`) passiert nichts, weil sonst die Erklärung fehlte.

## Rechnung

- Kandidat: Eigenschaft „Betrügerisch“ oder Fairness bis 35. Der Manager kann nichts befehlen.
- Je Team und Spieltag 7 %, nach einer Niederlage 9 %, höchstens 2 Fälle je Saison, mal Neigung aus früheren Antworten. Käufliche Schiris locken: die Chance wächst mit (0,2 + Bestechlichkeit) / 0,41, im Mittel über alle Schiris bleibt sie gleich.
- Nur Disziplinen mit Schiri oder Jury (`tdm`, `time-trial`, die Streit-Disziplinen). Climbing erst ab 3 je Team.
- Mitten im Spiel nur bei Disziplinen mit Unterbrechung (Basketball, Football, Hockey, Speed-Schach, Climbing), dort in 75 % der Fälle. Kommt es im Spiel zu keinem Anlass, verfällt der Fall (Schritt 2).
- Preis: ein Fünftel des Jahresgehalts, 0,3 bis 3 C.
- Ausgang: Der Schiri nimmt mit seiner `bestechlichkeit`. Sonst meldet er es (unbestechlich 50 %, unter 0,5 noch 15 %) oder behält das Geld. Gewirkt fliegt in 15 % der Fälle einen Spieltag später auf. Im Spiel zusätzlich 15 % sofort, und die Wirkung gilt erst ab diesem Moment.

## Gezählt (30.12., `scripts/zaehle-bestechung.ts`, Spielstand „Vigilante Wranglers“, Spieltag 13)

Von 602 Kaderspielern kommen 208 in Frage (je Team in der Mitte 6, höchstens 10, ein Team ohne). Hochgerechnet (200 Saisons, ganzer Kader, zwei Schiri-Disziplinen je Spieltag): je Team und Saison 0 Fälle 21 %, 1 Fall 32 %, 2 Fälle 47 %; Ausgang 40 % wirkt (davon 6 Punkte mit späterem Auffliegen), 46 % Geld weg, 15 % sofort aufgeflogen.

Anlässe für die Erziehung werden noch nicht gespeichert und sind deshalb nicht gezählt. Gezählt sind die Einsätze in Disziplinen mit Schiri, auf 20 Spieltage hochgerechnet: je Spieler in der Mitte 8, im oberen Viertel 12. Vier Anlässe je Saison verlangen beim Stammspieler also an jedem dritten Einsatz einen.

## Am Spieltag (Schritt 2, `lib/resolve/bestechung-spieltag.ts`)

- Fälle werden aus den Aufstellungen gerechnet (gezeigt = gebucht). Die Charakterwerte zählen hier **ohne Attributbögen**, weil der Browser die fremder Klubs nicht hat. „Nach einer Niederlage 9 %“ ist noch nicht angeschlossen, es gilt 7 %.
- Zusätzlich muss in der Disziplin der Schiri gelten (`schiriRegel` bzw. `dirtySport`).
- Zum Motor reist `formatByDisciplineId.bestechung` (auch im Eingabe-Hash), nur wenn an dem Spieltag etwas zu tun ist.
- **Wirkt:** Pfiffe gegen die bestochene Seite fallen zu 60 % weg (auch Duell-Karten), in TDM und Zeitfahren sieht der Schiri sie mit 40 % seiner Sehschärfe. Den ersten Grenzfall des Gegners pfeift er sicher; in TDM und Speed-Schach nur in 10 %, im Zeitfahren in 15 % der Spiele (`BESTECH.grenz`), sonst gäbe es dort weit mehr Gegnerkarten als anderswo. Showcase und Eiskunstlauf: 3 % auf die Leistung. Mauersturm: der eigene Werfer lädt in 75 % der Zeit nach.
- **Im Spiel:** erst wenn der Schiri gegen den Spieler pfeift. Wirkt: Ermahnung. Geld weg: Karte bleibt. Fliegt auf: eine Stufe härter. Ohne Pfiff verfällt der Fall. Mauersturm: immer vor dem Anpfiff.
- **Fliegt auf:** nach dem komplett gewerteten Spieltag 1 Spieltag Sperre (`kartenKonto`, Grund `bestechung`), doppelter Preis aus der Klubkasse in den Liga-Topf. „Später“: einen gewerteten Spieltag danach (am letzten Spieltag sofort).
- Gebuchte Fälle stehen in `seasonState.bestechungsBuch`.
- **Tabellenabzug ab dem 3. Fall ist nicht gebaut:** bei höchstens 2 Fällen je Team und Saison kann er nie eintreten.

## Probe (30.12., Wegwerf-Skript, 100 Paarungen je Disziplin, gleiche Saat mit und ohne)

Ein Fall „wirkt, vor dem Anpfiff“ je Spiel, also der stärkste Fall. „Kippt“ heißt: anderer Sieger oder Remis. Verschiebung: Abstand aus Sicht des Bestechers.

| Disziplin | kippt | Abstand verschoben, Betrag Ø (üblicher Abstand Ø) |
|---|---|---|
| Hockey | 10 (5 dafür, 5 dagegen) | 0,37 (2,27) |
| Climbing | 8 (5 / 3) | 1,80 (7,39) |
| Football | 5 (3 / 2) | 4,25 (19,57) |
| Basketball | 5 (1 / 4) | 1,20 (17,44) |
| Showcase | 4 (2 / 2) | 131 (1721) |
| TDM | 1 (0 / 1) | 0,20 (19,28) |
| Eiskunstlauf | 1 (1 / 0) | 70 (2786) |
| Zeitfahren | 0 | 0,08 (14,30) |
| Speed-Schach | 0 | 0 (Karten ändern dort das Ergebnis nicht) |

## Kabinenbrief (B01, Schritt 3)

Nach dem gewerteten Spieltag liegt je Fall ein Brief im Postfach (zusätzlich, er belegt keinen Platz im Brief-Takt), am letzten Spieltag ebenfalls. Text aus den am 30.12. freigegebenen Bausteinen (`lib/ereignisse/bestechung-texte*.ts`); Absätze mit „vor dem Spiel“ fallen weg, wenn mitten im Spiel bestochen wurde. Vor der Wahl stehen nur die Kosten da.

| Antwort | Geld | Moral einsichtig / normal / stur | Neigung | Prägung (Saisonende) |
|---|---|---|---|---|
| Zahlen und loben | Klubkasse zahlt den Preis | +3 / +6 / +8 | ×1,5 | Fairness −8, Teamgeist +2 |
| Zahlen und verbieten | Klubkasse | 0 / −2 / −6 | ×0,5 | Fairness +8, Loyalität +2 |
| Nicht zahlen | Spieler bleibt auf den Kosten | −6 / −10 / −14 | ×0,75 | Fairness +4, Loyalität −4 |
| Nicht zahlen und bestrafen | dazu der Preis in den Liga-Topf (wie die Klubstrafe bei Karten) | −8 / −15 / −22 | ×0,4 | Fairness +8, stur: Loyalität −6 |

- Nach einem Sieg beim Nichtzahlen noch −4 Moral. Ergebnis = Duell der Disziplin.
- Zweimal in einer Saison nicht bezahlt: Wechselwunsch bis zum Saisonwechsel (`wechselWuensche`, `beschwerde: "bestechung"`).
- Neigung wirkt ab dem Spieltag nach der Antwort (die laufende Arena bleibt unverändert). Prägung läuft mit den normalen Bremsen und Grenzen (±10 je Saison); der eigene Erziehungs-Topf ist Schritt 6.
- KI-Klubs: Manieren ab 8 bestrafen, ab 5,5 verbieten, bis 3 loben, sonst nicht zahlen (auch, wenn die Kasse nicht reicht). Delegierte Manager: nicht zahlen. Ohne Antwort nach der Frist: nicht zahlen.

## Noch nicht gebaut

4 Bild, 5 Erziehungs-Briefe, 6 Erziehungs-Topf und Eigenschaftswechsel.
