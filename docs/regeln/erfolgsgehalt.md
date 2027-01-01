# Erfolgsgehalt (Chris, 31.12./01.01.)

Chris: „n dropdown gib mit ab top x so viel mio als bonus mit slider“, „statt top 15 wäre eher klassenerhalt das richtige“, „ja!“.

- Bis zu drei Boni je Vertrag: Liga 1 Meister, Top 3, Top 6, Top 10, Klassenerhalt; Liga 2 Aufstieg statt Meister, kein Klassenerhalt.
- Der Spieler rechnet die Chance mit (Rang der Kaderstärke in der Liga) und seinen Ehrgeiz; dafür verlangt er weniger Festgehalt (weiche Bremse).
- Meister und Klassenerhalt zahlen nur in Liga 1, Aufstieg nur in Liga 2 (nach Ligawechsel ruht der Bonus).
- Frühe Verlängerung: der Boden „nicht unter dem heutigen Gehalt“ sinkt um denselben Anteil.
- Auszahlung am letzten Spieltag, je Saison der Vertragslaufzeit; Verlassen des Klubs beendet die Boni. Neuer Vertrag ersetzt alte Boni.
- KI: nur reine KI-Klubs beim Verlängern, Ehrgeiz ab 65 und Kader Top 6, ein Top-6-Bonus (15 %).
- Bestehende Verträge unverändert. Rückweg `OLY_ERFOLGSGEHALT=alt`.
- Code: `lib/contracts/erfolgsgehalt*.ts`, Buchung `lib/finance/klauseln-buchung.ts`. Zahlen sind ungemessen.
- Noch nicht: Apron/Budget zählen nur das Festgehalt, keine Rücklage je Spieltag, keine Vorschau offener Boni in den Finanzen.
