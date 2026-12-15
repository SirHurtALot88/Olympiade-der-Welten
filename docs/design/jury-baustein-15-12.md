# Jury-Baustein mit Streichwerten (15.12., Bauplan A6 / B2)

Erste Bau-Scheibe der Welle nach dem Bauplan (`docs/design/bauplan-disziplinen-15-12.md`). Sie berührt weder die Zeitfahren- noch die TDM-Arena.

**Warum diese Scheibe:** A1 (Besetzung 2 bis 6) braucht je Disziplin eine Rollentabelle, die noch nicht entschieden ist, und fasst die Aufstellungs-Anzeige an. A2 (Schiri) wartet auf das Regelwerk Schiri/Bestechung. A6 (Jury) ist durch Chris' Entscheidung vom 15.12. vollständig festgelegt, steht für sich und wird sofort von Eiskunstlauf und Showcase gebraucht.

**Regel (Chris, 15.12.):** Fünf Juroren, die beste und die schlechteste Note fallen weg, die drei mittleren zählen. Jeder Juror hat eine Vorliebe (Technik, Mut und Kraft, Charme) als kleiner Zuschlag.

**Was gebaut ist**
- `lib/resolve/jury-wertung.ts`: rein, keine Spielstand-Abfrage. Besetzung aus Saat (alle drei Vorlieben kommen vor), Note je Juror (80 % Leistung, 20 % Vorliebe, kleine Strenge, kleine Tagesform), Streichwerte (bei Gleichstand fällt links die schlechteste, rechts die beste weg), Tafel mit „durchgestrichen“ für die Anzeige, Teamwertung für jede Auftrittszahl ab 1 (im Spiel 2 bis 6).
- `lib/resolve/jury-regel.ts`: Stempel `seasonState.juryRegel`, Schalter `OLY_JURY`, **Standard aus** (alte Jury mit drei Juroren, jede Note zählt). `juryParameterFuer(gameState, spieltag)` ist die eine Stelle, die ein Motor später liest. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel; im neuen Spiel, beim Laden und beim Spieltag eingehängt; Prüfskript `scripts/pruefe-saisonwechsel-stempel.ts` kennt die Zeile.
- Tests: `tests/jury-wertung.test.ts`, `tests/jury-regel-stempel.test.ts`.

**Was bewusst fehlt:** Anschluss an die Motoren (Eiskunstlauf, Showcase), Anzeige der Tafeln, Publikum-Gunst und Kippen (noch nicht abgenommen), Betrug und Strafe je Schiri (Baustein B1). Keine Messung, keine Eignungsmatrix berührt.

**Rückweg:** `OLY_JURY` leer oder `alt`. Fingerabdruck GESAMT unverändert (`c955c324e0e6`).
