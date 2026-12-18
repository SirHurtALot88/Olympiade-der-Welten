# Scouting-Aufträge einfach nutzbar (18.12.)

Anlass (Chris, 18.12.): Scouting soll Spaß machen: ein Auftrag für POW, SPE, MEN, SOC in einem Klick, Potenzial der Gescouteten sichtbar (bei Fremden grob, etwa 30 Punkte Spanne), mehr gesichtete Spieler.

## Was neu ist (reine Anzeige plus ein Stempel)
- **Potenzial als Spanne** (`lib/scouting/scout-potenzial.ts`): Spalte „Potenzial“ in der Fundliste (sortierbar) und Kasten im Kurzbericht mit Balken (Fläche = Potenzial, Strich = Stärke heute). Breite je Wissen in % (die Zahl der Spalte „Wissen“): bis 25 % 30 Punkte, 50 % 20, 75 % 10, ab 95 % genau, dazwischen linear; Liste und Bericht zeigen dieselbe Spanne. Die Spanne ist nicht um den wahren Wert zentriert (fester, aus Spieler und Saison gewürfelter Versatz), der wahre Wert liegt immer drin, die engere Spanne liegt in der weiteren. Eigener Kader und „Nebel aus“: genau. Quelle `playerPotential[].hiddenPotentialScore`. „Talent“ (grün) heißt: schon die Untergrenze liegt 10 über der Stärke heute (CA aus den vier Achsen).
- **Schnell starten**: vier Knöpfe (POW, SPE, MEN, SOC) legen mit einem Klick einen Auftrag „ab 60, ohne Filter“ an (gleicher Weg wie „Neuer Auftrag“, gleiche Plätze und Regeln).
- **Scout-Tempo** (Stempel `seasonState.scoutTempo`, Rückweg `OLY_SCOUT_TEMPO=alt`, Modul `lib/resolve/scout-tempo.ts`): je Spieltag und Auftrag werden gesichtet (Office-Stufe 0 bis 5) statt 1/1/2/2/3/3 nun **2/3/4/5/6/8**; Kurzberichte je Team höchstens 100 statt 60. Plätze, Gebühren und Reifen bleiben. Zahlen nur in `scout-auftrag-tabelle.ts` (`SCOUT_TEMPO_NEU`). Laufender Spielstand: ab dem nächsten gewerteten Spieltag; gebuchte Tage behalten ihr altes Tempo. Gilt auch für Chefscout und KI-Aufträge (mehr Wissen der KI, nicht gemessen).

## Nicht gemessen
Kein Saisonlauf (Chris' Mess-Regel). Das Tempo ist ein Vorschlag; mit 32 KI-Teams wächst `scoutIntelByTeamId` bis zur Grenze von 100 Kurzberichten je Team.

## Offen
Potenzial auch im Transfermarkt aus dem Auftrags-Wissen (heute dort nur grob nach Büro-Stufe), Verträge und Abgänge ins Ausland, Spieler-Historie bei Fremdteams: Konzept getrennt.

Tests: `tests/scout-tempo-potenzial.test.ts`, `tests/scout-tempo-stempel.test.ts`. Bilder: `/mnt/project-files/scouting-check/`.

## Nachtrag 18.12. abends: Detail mit Kaderwirkung (nur Anzeige)
Chris, 18.12.: Potenzial niedriger als heute ist falsch; POW bis SOC sollen wie im Spiel als Bereich erscheinen, bis der Scout den Spieler voll kennt; Farben nach der eigenen Liga; statt „SOC im Vergleich zu deinem Kader“ die Wirkung auf den Kader je Disziplin wie beim Kauf.
- **Potenzial-Untergrenze** (`potenzialSpanne(..., heuteBis)`): die Spanne beginnt nie unter der Stärke heute (obere Grenze der gezeigten Stärke), bleibt eine Spanne (mindestens 2 Punkte), solange das Wissen nicht genau ist; liegt der wahre Wert unter heute, gilt heute.
- **Achsen als Bereich** (`ScoutAchsenWert`, `sichtbarerBereich` wie die Spalte „Gesucht“): Wissensstufe 0 = 10er-Bereich, 1 bis 4 = 5er-Bereich, ab 5, eigener Kader, Nebel aus = genau. Liste, Kurzbericht und Sortierung (Untergrenze) lesen dieselbe Zahl. Die Stärke heute folgt als Bereich aus den Achsen-Bereichen; Top-6-Spalte rechnet mit der Mitte des Bereichs (für alle im selben Bereich gleich, verrät nichts).
- **Farben nach eigener Liga** (`scoutLigaSpieler`): Schwellen aus den Spielern in den Kadern der Liga des aktiven Teams (ohne Liga-Split alle Kader); blau = oberste 10 % dieser Liga. Der Transfermarkt rechnet noch mit dem Pool aller Ligen (Frage an Chris, ob er mitziehen soll).
- **Wirkung auf deinen Kader** (`lib/scouting/scout-kaderwirkung.ts`): gleiche Rechnung wie der Transfermarkt (`transfermarkt-kaderstaerke.ts`, Ø der besten sechs, Verletzte zählen nicht, Rang gegen die eigene Liga) mit der gemeinsamen Komponente `WirkungAufKader` für die drei größten Sprünge und einer Tabelle über alle 20 Disziplinen (Platz im Kader, Ligarang vorher → nachher). Der Kandidat geht mit dem Bereich in die Rechnung, den der Scout jetzt sieht; unscharfes Wissen ergibt Rangspannen („4.–5.“).
Tests: `tests/scout-kaderwirkung.test.ts`, `tests/scout-tempo-potenzial.test.ts`, `tests/scout-auftraege-ansicht.test.tsx`. Bilder: `/mnt/project-files/scouting-check/fix3/`.
