# Apron schärfer (Stempel `apronScharf`, Chris 20.12.)

**Anlass:** Nach #2742 (kleine Notreserve, Klubs investieren den Überhang) ziehen die starken Klubs im Rechenmodell weiter davon. Chris: starke Teams sollen nicht immer stärker werden. Der Ausgleich läuft über den Apron, **nicht** über Sponsorquoten, ohne harte Deckel, gleiche Regeln für alle 200 Klubs.

**Messung (Rechenmodell, 40 Saisons, Konjunktur-Szenario, 6 Saaten, `scripts/wirtschafts-benchmark/apron-nachschaerfen.ts`, Bericht `/mnt/project-files/wirtschafts-benchmark/apron-nachschaerfen-20-12/`):**
Abstand = Top-6-Stärke der sechs stärksten Klubs einer Liga minus Ligamittel (Stärke = Summe der sechs besten Marktwerte je Klub). Vergleich mit dem Stand vor #2742 und alter Apron (1,2/1,4 nur unsere Ligen).
Ohne Apron wächst der Abstand um 7 bis 11 %; mit den Linien 1,05/1,20 (#2743) bleiben OLY-1 +1 %, OLY-2 +3 %, VES-1 +3 %, AUR-1 aber +8 %; mit 1,00/1,15 liegen alle vier Ligen bei höchstens +2,5 % (OLY-1 −1 %). Notkredite, Klubs im Minus und Kassen-Gini ändern sich nicht.

## Regel

- Stempel `seasonState.apronScharf` (`lib/resolve/apron-scharf.ts`, `nurBattle`, `neuErstAbSaisonwechsel`): neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Rückweg `OLY_APRON_SCHARF=alt` (compose, nur Server).
- `neu` (nur mit `apronRegel` = neu): Linie 1 = Median × **1,00**, Linie 2 = Median × **1,15** (`apronLinienFaktoren(gameState)`, Konstanten `APRON_LINE_*_MEDIAN_FACTOR_SCHARF` in `lib/season/apron-service.ts`); gilt auch im Ausland (`schattenJahresabschluss`, Eingabe `apronScharf`). Sätze 0,8/1,6, Deckel und Konjunkturhebel bleiben.
- Weich: gezahlt wird nur auf den Überschuss über der Linie, die obere Hälfte der Liga zahlt anteilig, die untere Hälfte bekommt den Topf zu gleichen Teilen zurück. Kein Klub wird gesperrt oder gedeckelt.

## Prüfen

`tests/apron-scharf-stempel.test.ts`, `tests/apron-regel-stempel.test.ts`, `npx tsx scripts/wirtschafts-benchmark/apron-nachschaerfen.ts --seeds 6` (Fälle H2, N0, N1, V1 bis V4).
