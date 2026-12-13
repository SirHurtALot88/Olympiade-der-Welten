# Budgetgespräch mit vier Hebeln, Bau (13.12.)

Konzept und Mockup: PR #2024 (`docs/design/budget-gespraech-hebel-07-12.md`). Auftrag Chris 13.12.: „Das Budgetgespräch soll auch verbessert werden.“
Regel `budgetHebel` (Stempel `seasonState.budgetHebel`, Rückweg `OLY_BUDGET_HEBEL=alt`, Notbremse `alt-sofort`/`aus-sofort`). Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel; Modul `lib/resolve/budget-hebel.ts`.

## Abgleich mit den Regeln seit 07.12.
- Vorstand-Budgetstufen nach Vertrauen: Basis bleibt, die Hebel stellen nur Schritte relativ zum Vorschlag.
- Transfer-Bilanz: unberührt, wirkt weiter getrennt aufs Vertrauen.
- Bauzeit: Investitionen binden Geld für Arena/Gebäude (Baubeginn bezahlt), keine zweite Bremse.
- Liga-Faktor, Sponsor-Sterne: wirken auf die Einnahmen, die Hebel rechnen auf dem Ergebnis des Vorstandsstands.

## Abweichungen vom Konzept
- Leiter 50/70/80/90/100/110 %, höchstens zwei Schritte vom Vorschlag, nie unter 70 %, in Saison 1 nie unter 80 %, nie über 110 %.
- 110 % ist ein Vorgriff aus der Rücklage (höchstens 95 % der Kasse), Gehaltstopf bleibt bei 100 %.
- Rücklage: eisern/vorsichtig ändern den Rücklageanteil, locker/mutig nutzen das bestehende Anzapfen (¼, ½). Saison 2 bleibt „halbes erstes Fenster“.
- Gehaltsrahmen ist nur eine freiwillige Zusage (weich), kein Deckel; Sparkurs nie unter 75 % der Basis.
- Investitionen: 5/10/15 % des Transfertopfs gebunden für Arena/Gebäude; Pflichtkader nie gesperrt; nicht Ausgegebenes bleibt in der Kasse, nur Vertrauensziel am Saisonende, keine Strafe.
- Gegenangebot als Schrittliste, Ambition wird nie angefasst. Urteilsregel unverändert (Gewicht gegen Preis, kein Würfel).
- KI wählt über dieselbe Funktion (`kiHebelWahl`) nach Charakter, bei Ablehnung Rückfallkette.
- Das Gespräch zählt nicht als eines der zwei Büro-Gespräche.
- Punktwerte der Hebel sind Startwerte, noch nicht über Saisons gemessen.
