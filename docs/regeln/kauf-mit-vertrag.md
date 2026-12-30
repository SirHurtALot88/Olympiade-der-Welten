# Kauf nur mit Vertrag (Stempel `kaufMitVertrag`, 29.12.)

Anlass (Fünf-Saisons-Lauf 3): 45-mal kaufte ein KI-Klub einen Spieler mit einem Vertrag bis zum Saisonende und verlor ihn dort ablösefrei (833 C bezahlt). Der Kauf legt einen neuen Vertrag an, die Laufzeit kam aber oft auf 1 (Staffelung der Vertragsenden, Kasse eng, Vertragswert). Beim Winterkauf ist das eine halbe Saison; die Haltefrist verhindert in dieser Zeit den Weiterverkauf.

## Regel

Zahlt ein **KI-Klub** mehr als 25 % Marktwert, bekommt der Spieler mindestens 2 Jahre (laufende Saison plus eine). Unterschreibt er das nicht (oder ist er laut Klub-Plan zu alt für mehr als 1 Jahr), kauft der Klub nicht (`kauf_ohne_neuen_vertrag`). Gilt am Kaufweg selbst, also für Angebot, Vermittler, Sommer und Winter.

Ausgenommen: Menschen-Klubs, Auslandsklubs, Startdraft, Auffüllen auf den Pflichtkader, eine schon geschlossene Zusage (sie trägt ihre Laufzeit).

Code: `lib/market/kauf-mit-vertrag.ts` (Werte `@stellschraube`).

## Stempel

Nur neue Spiele (`seasonState.kaufMitVertrag`), Abfrage `kaufMitVertragAktivFuer`. Rückweg `OLY_KAUF_MIT_VERTRAG=alt`, Notbremse `alt-sofort`.
