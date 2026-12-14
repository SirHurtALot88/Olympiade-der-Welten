# Interview: Arena-Technik, Übertragung, was man in der Arena sieht

Teil des Interview-Rohmaterials (Chris' Antworten wörtlich), am 14.12. aus `docs/design/spiel-bibel-interview.md` aufgeteilt; Inhalt unverändert. Neue Antworten unten an die passende Themen-Datei anhängen, nichts löschen. Verzeichnis: `docs/design/spiel-bibel-interview.md`.

## Zwischenrunde: Arena-Technik und Übertragung (09.12.)

- **Live-Eingriffe bei vorab gerechneten Partien:** Vorab gerechnet wird nur der Verlauf ohne Eingriff, als Startpuffer.
  - Ruft der Mensch etwas zu (z. B. „geht aufs Tackeln“), rechnet die Simulation ab genau diesem Zeitpunkt mit dem geänderten Verhalten neu weiter, schneller als Echtzeit.
  - Gebucht wird: Saat plus Liste der Eingriffe (Zeitpunkt, Befehl). Der Server rechnet nach und kommt exakt zum selben Ergebnis.
  - Die KI-Partien bleiben davon unberührt.
- **Rollenfeld in den Spielerdaten:** Chris gibt frei („kannst du dann also auch übernehmen“).
- **2,5D / isometrisch:** Chris sieht bei den bisherigen Kulissen verschenktes Potenzial (flach 2D, Time Trial nur seitlich). Gewünscht ist eine Art 3D-Perspektive.
- **Kamera:**
  - Zooms.
  - Klick auf einen Spieler im HUD (links/rechts): Die Kamera fährt zu ihm.
  - Time Trial: Die Streckenleiste unten ist klickbar, wie im **Pro Cycling Manager** (Peloton, Ausreißergruppe usw.).
- **Übertragungs-Prinzip (Grundsatz):** Die Arena ist eine **Sportübertragung**.
  - Keine zufälligen Zahlen über den Köpfen.
  - Position, Zeit und Rückstand stehen in einer sauberen Tabelle bzw. Einblendung, wie bei der **Formel 1**.
  - Man weiß jederzeit, wo man steht (Führende und eigene Position), auch wenn die Kamera einem einzelnen Spieler folgt.

## Block 6: Was man in der Arena sieht (09.12.)

1. **Tempo:** 3–5 Minuten je Disziplin, ca. 10 Minuten je Spieltag, keine Zeitlupe.
   - Höchstens **automatische Zooms**, sobald passende Animationen da sind: bei Verletzungen, krassen Plays oder einem knappen Ende („wer landet den Final Blow“).
2. **Kamera, zwei Modi:**
   - **Regie-Kamera**, die automatisch zum Geschehen geht.
   - **Freie Kamera**, Chris klickt selbst, was er sehen will.
3. **HUD:** orientiert an modernen Sportübertragungen. Immer sichtbar:
   - Stand und Ergebnis.
   - Tabelle mit eigener Position.
   - Spieler mit ihrer aktuellen Leistung.
   - **Das heutige HUD gefällt:** Spieler mit Bandbreite (auch beim Gegner sieht man grob, wer wie stark sein könnte), Über- oder Unterperformance und die PP daraus.
4. **Blut und Gore: alles erlaubt, kein Schalter.** „Die Olympiade ist ein brutaler Sport und darf all out gehen.“
   - Tode, Blutspritzer.
   - Theoretisch abgehackte Körperteile, dafür gibt es noch keine Animationen.
5. **Ton:**
   - Ja zu Arena-Geräuschen: Publikum, Treffer, Pfiffe.
   - Bei Highlights geht das Publikum mehr ab. **Heimpublikum ist bevorzugt** (es gibt immer Heim und Gast), relativ klassisch.
   - **Suno-Hymnen beim Einlauf: noch nicht**, für später merken.
6. **Publikum:** siehe Ton. Heim und Gast klassisch.
7. **Einlauf und Ende:** grundsätzlich gut, lohnt aber nur mit genügend Textbausteinen.
   - Die Kommentatoren sollen Zusammenhänge verstehen. Beispiel-Einführung: „Team X, momentan Platz 3, in dieser Disziplin stark gerankt“, „dieser Spieler ist einer der besten der Liga“.
   - Mit Variation.
   - „Auf der Audiospur kann man eine Menge rausholen.“

(Offen aus dem Kommentatoren-Teil: der Name für den Ork. Vorschläge: Gorrak Schädelspalter, Urzog „Eisenkiefer“ Morg, Thrak Zweimal-Tot.)

