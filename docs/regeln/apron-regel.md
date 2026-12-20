# Apron-Regel (Stempel `apronRegel`, Chris 20.12.)

**Anlass:** Ein paar Klubs horten, der Rest ist klamm. Chris: die Aprons sollen die Teams zusammenhalten, auch im Ausland; Sponsorquoten bleiben unangetastet.

**Messung (Rechenmodell, 40 Saisons, 3 Saaten, `scripts/wirtschafts-benchmark/apron-wirkung.ts`, Bericht `/mnt/project-files/wirtschafts-benchmark/apron-wirkung-20-12/`):**
bei Median × 1,20/1,40 zahlt je Liga rund 1 Team, Topf 0,2 % der Einnahmen. Bei 1,05/1,20: rund 5 Zahler (1 im 2. Apron), Topf 1,4 %, Top 5 im Gehalt zahlen etwa 5 % ihrer Einnahmen. Im Ausland (alle Ligen mit 1,05/1,20) sinkt der Kassen-Gini der Welt nur von 0,366 auf 0,361, die Notkredite im Ausland bleiben bei 3,5 bis 3,9 je Saison (Ursache: niedrige Grundeinnahmen der schwachen Kontinente, nicht der Abstand zwischen Klubs).

## Regel

- Stempel `seasonState.apronRegel` (`lib/resolve/apron-regel.ts`, `nurBattle`, `neuErstAbSaisonwechsel`): neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Rückweg `OLY_APRON_REGEL=alt` (compose, nur Server).
- `neu`: Linien Median × **1,05 / 1,20** (`apronLinienFaktoren(gameState)` in `lib/season/apron-service.ts`, Konstanten `APRON_LINE_*_MEDIAN_FACTOR_NEU`), Sätze 0,8/1,6, Deckel, Konjunkturhebel (Stufe 0,88) unverändert.
- `neu`: **auch die 8 Auslandsligen** haben einen Apron. Er läuft im Jahresabschluss der Schatten-Welt (`schattenJahresabschluss`, Eingabe `apron`), je Liga (Kontinent × Stufe) mit eigenem Median der Jahresgehälter und eigenem Topf (bleibt in der Liga). Deckel: 30 % der Einnahmen als Wertungsanteil (kein Endrang im Ausland). Konjunktur = Weltfaktor der Saison.
- Kontobuch: Umlauf `apron_gezahlt` / `apron_erhalten` (Gruppe je Liga und Saison, hebt sich auf).
- Anzeige in Finanzen liest die Linien aus dem Modell (`line1 / Median`), nicht mehr aus der Konstante.

## Prüfen

`tests/apron-regel-stempel.test.ts`, `tests/apron-ausland.test.ts`, `npx tsx scripts/wirtschafts-benchmark/apron-wirkung.ts` (Parameter `apronLinien`, `apron alle`).
