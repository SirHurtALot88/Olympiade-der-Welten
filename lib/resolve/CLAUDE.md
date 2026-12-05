# Regel-Stempel im Spielstand

Bevor du hier etwas änderst, lies `docs/regeln/abnahme-arena.md`, `docs/regeln/arbeitsweise.md`. Wichtigste Verbote:
- Regeln stehen im Spielstand (`seasonState.<regel>`), nie in einer Prozessvariable; Abfrage nur über die `…Fuer(gameState)`-Funktion des Moduls; Rückweg `OLY_…=alt`/`aus`, Notbremse `…-sofort` (Tabelle der Rückwege in `abnahme-arena.md`).
- Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel; eine Wertungsänderung bewegt den Fingerabdruck absichtlich: `--soll-schreiben` und Zeilen im PR nennen.
