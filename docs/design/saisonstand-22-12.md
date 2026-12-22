# Saisonstand auf dem Niveau der neuen Seiten (Mockup, 22.12.)

**Stand:** Entwurf der Tabelle, kein Einbau. Mockup `public/mockups/saisonstand-22-12/tabelle.html`
(`?liga=1|2`, `?team=<Kürzel>`, `?sort=<Spalte>`), Bilder in den Projektdateien unter `saisonstand/`.
Alle Zahlen sind Beispielwerte: `saison.js` spielt 13 Spieltage mit festem Zufall durch, damit jede Zahl zur anderen passt.

## 1. Anlass

Chris, 22.12.: „unsere neuen seiten sehen wirklich sehr stark aus, auf das level können wir den saisonstand zb auch noch bringen,
da gefällt mir das rechts noch nicht und oben ist viel ungenutzter platz“.

Vorbild sind die Bestenlisten (`public/mockups/bestenlisten-22-12/`) und die Profilseiten (`docs/design/profilseiten-22-12.md`).
`basis.css`, `basis.js` und `listen.css` sind unverändert von dort kopiert, eigene Teile stehen in `saison.css` und `saison.js`.

## 2. Aufbau

| Bereich | Heute | Entwurf |
|---|---|---|
| Kopf | Block mit Wappen, Liga-Schalter, nächstem Gegner, darunter eigene Reiterzeile (fast ein Viertel der Höhe) | Eine Zeile: Titel, Reiter, Liga 1 / Liga 2, Welt-Wahl. Darunter acht Kacheln mit Inhalt |
| Kacheln | keine | Saison, Tabellenführer, Titelrennen, Abstiegskampf, In Form, Gewinner des Spieltags, nächster Spieltag, eigenes Team |
| Tabelle | 15 von 20 Teams sichtbar, Legende unten | Alle 20 ohne Rollen (37 px je Zeile bei 1920 × 1080), Erklärungen im Hover, Zonen als Strich am Platz und gestrichelte Linie |
| Rechts | Name und Wappen doppelt, „Was auf dem Spiel steht“, drei Paarungen, unten abgeschnitten | „Das Rennen“ (Punkteleiste), „Spieltag 14“ (alle zehn Paarungen), gewähltes Team mit Lage und Restprogramm |

**Tabelle, Spalten:** Platz, Veränderung, Team (Marken Du, Mitspieler, Rivale), Punkte, Abstand, 3P-2P-U-N, Verhältnis,
Summe der Ergebnisse, letzte 6 Spieltage als Kästchen mit den Punkten des Tages, Platzverlauf als Linie, Punkte je Bereich
(Kopf in Bereichsfarbe, Wert in der Stufenfarbe nach Rang unter den 20), Rang der Kaderstärke, Formkarten, Verletzungen,
nächster Gegner. Jede Spalte sortiert, hinter jedem Wert steht im Hover die Auflistung.

**Rechts:**
- *Das Rennen:* jedes Wappen steht bei seinen Punkten, Gleichstand stapelt. Man sieht auf einen Blick, wie eng es oben und unten ist.
- *Spieltag 14:* alle Paarungen. Oben das Spiel des gewählten Teams, dann die Spiele seiner direkten Konkurrenten (höchstens 3 Punkte
  Abstand, goldener Punkt am Namen), dann der Rest. In der Mitte je Disziplin ein Balken zum stärkeren Kader.
- *Gewähltes Team:* Abstand zum Titel und zur Relegation, Tabellenplatz gegen Rang der Kaderstärke, Restprogramm mit Gegner, dessen Platz
  und dem Vergleich der Kaderstärke in beiden Disziplinen. Klick auf eine Zeile, ein Wappen oder eine Paarung wählt das Team.

**Reiter:** Tabelle, Disziplin-Matrix, Saisonverlauf bleiben und bekommen denselben Rahmen (Kopfzeile, Kacheln, große Tafel, rechte Spalte).
Der Reiter „Bestenliste“ entfällt: Spieler, Teams, Awards und Rekorde stehen auf der neuen Seite Bestenliste; im Kopf bleibt nur der Sprung dorthin.
Der Schalter Sport / Verein bleibt in der Tafel; „Verein“ ist noch nicht entworfen. Die Ansicht „Klassisch“ fällt beim Einbau weg.

## 3. Werteliste

**A, gibt es im Spiel:** Platz in der Liga, 3P-2P-U-N, Verhältnis, Summe der Ergebnisse, Form der letzten 6 Spieltage,
Formkarten übrig / Stapel, Verletzungen der Saison, Platz je Spieltag, Punkte je Bereich, nächster Gegner, Abstand, Punkte,
Kaderstärke je Team gesamt und je Disziplin (Wert und Rang), alle Paarungen jedes Spieltags mit beiden Disziplinen
(`lib/foundation/season-matchday-fixtures-overview.ts`), Zonen samt Relegation (`lib/season/aufstieg-playoff.ts`),
größtmögliche Restpunkte (`lib/season/saisonstand-modern-logik.ts`), Rivalen, menschliche Manager.

**B, aus A zu rechnen (nur Anzeige):** die acht Kacheln, die Punkteleiste, „Tabelle gegen Kader“, Schnitt und Rang des Restprogramms,
direkte Konkurrenten, Rang und Stufenfarbe je Bereich, höchster Sieg und höchste Niederlage im Hover.

**C, fehlt oder ist zu klären:**
- Vierer-Gruppen (Pods): der Entwurf zeigt nur Duelle. Bei Pods zeigt die Seite heute „Kaderstärke #x · #y“.
- Die Veränderung „±“ zählt heute laut Typkommentar den Gesamtrang über beide Ligen, nicht den Platz in der Liga. Der Entwurf meint den Platz in der Liga.
- Eine Siegchance rechnet das Spiel nicht aus. Der Entwurf vergleicht nur die Kaderstärke und sagt das im Hover.

## 4. Nebenbefunde aus der Bestandsaufnahme

- **POW überall 0 in Chris' Bild ist kein Fehler.** In jeder Zeile ergeben SPE + MEN + SOC genau die Punkte; in den ersten vier Spieltagen kam
  keine Power-Disziplin dran (der Spielplan mischt die 20 Disziplinen ohne Rücksicht auf die Bereiche, Wahrscheinlichkeit etwa 5 %).
- Der Kopf-Hover der Spalte „Verl.“ sagt heute „Verletzte Spieler im Kader“, gezählt werden aber die Verletzungen der Saison.
- Nur klassische Ansicht: `lib/standings/standings-verhaeltnis.ts` baut die Bereichs-Zuordnung aus den Schlüsseln statt aus den Katalog-Ids;
  im Verhältnis je Bereich fehlen dadurch `mini-dm`, `time-trial`, `speed-schach`, `takeshis-castle`, `i-spy`, `eiskunstlauf`.

## 5. Offen

1. Rechte Spalte: passen die drei Tafeln so, oder soll eine davon etwas anderes zeigen?
2. Bleiben „Karten“ und „Verl.“ in der Tabelle, oder reichen sie im Hover des Teams?
3. Danach: Disziplin-Matrix und Saisonverlauf im selben Rahmen, dann die Ansicht „Verein“.

## 6. Rezept

Statischer Server auf `public/`, Aufnahme mit Playwright bei 1920 × 1080, 2560 × 1440 und 1710 × 1112, unter `flock /tmp/oly-aufnahme.lock`.
Geprüft: kein Seitenrollen, kein gekürzter Text, nichts ragt aus einer Tafel, 20 Zeilen sichtbar.
