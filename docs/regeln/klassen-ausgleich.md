# Klassen-Ausgleich (29.12., Stempel `klassenAusgleich`)

Chris, 28.12.: „ich will schon, dass Klassen wechseln können und dass es darüber eine Benachrichtigung gibt … die Farbe muss ja für die Season bleiben, wenn man damit plant. Und es muss klar ausgewiesen werden, wer wechselt. … beim Training … vorher, nachher“ und: „Alle Klassen ungefähr gleich besetzt, Hero und Badass zählen zusammen. Wer klar in der ersten Klasse liegt, bleibt; wer die ersten drei nah beieinander hat, kriegt eine unterbesetzte.“

## Regel
- Laufende Spiele: Die Lade-Migration stempelt nur die Regel. Den Anker setzt der nächste komplett gewertete Spieltag (vor dem Training), damit kein Klick zusätzlich alle Spieler neu schreibt.
- Die Klasse steht die ganze Saison. Gewechselt wird genau einmal am Saisonwechsel, über alle Spieler der Welt (`lib/training/klassen-saisonwechsel.ts`, Rechnung `klassen-balance.ts`).
- Jede Klasse bekommt je Abrechnung einen Zuschlag, mit dem die reine Rangfolge alle gleich besetzen würde. Die Klassengewichte bleiben unangetastet.
- Wechsel nur, wenn sich die Werte seit Erhalt der Klasse verschoben haben (Anker `player.klassenAnker`). Klarer Fall (Abstand zur zweiten Klasse ≥ 14, `klar`): nur bei deutlicher Verschiebung (`schubKlar`). Knapp: in eine nahe Klasse, solange die Besetzung im Rahmen bleibt oder besser wird.
- Wer in der Vorsaison gewechselt hat, bleibt. Startklassen bleiben, wie sie sind.
- Stand das Training auf der alten Klasse, zieht es mit.
- Neue Figuren (Wiedergeburt, Werkstatt): beste Klasse, bei engem Rennen die schwächer besetzte (`ordneNeueFigurEin`, `klasseFuerNeueFigur`). Nachfolger (PR #3642) müssen `ordneNeueFigurEin` aufrufen.
- Anzeige: Trainingsprognose („Wechselt“ / „Auf der Kippe“), Liste im Training, ein Brief mit allen eigenen Wechseln, Tafel „Klassenwechsel“ in der Akte.
- Laufende Spiele ab dem nächsten Spieltag (mitten in der Saison ändert sich nur die Prognose); schon das laufende Saisonende gleicht aus. Ausnahme: sind alle Spieltage der Saison gebucht, erst ein Saisonende später. Rückweg `OLY_KLASSEN_AUSGLEICH=alt` (am Saisonende zählt wieder stur die beste Klasse).

## Nachweis
`npx tsx scripts/klassen/nachweis.ts <Stände 0-start, s2-start … s6-start>` (entpackte Kopien). Stand 29.12.: Welt je Klasse höchstens ±6 % um 1/12, Wechsel 2,0 / 3,8 / 5,7 / 5,4 / 4,7 %. Unsere 40 Klubs erben die Schieflage aus dem Draft (−35 bis +49 % beim Start, −29 bis +45 % nach Saison 5); der Ausgleich wirkt weltweit, nicht je Liga. Stellschrauben `KLASSEN_AUSGLEICH_ZAHLEN`.
