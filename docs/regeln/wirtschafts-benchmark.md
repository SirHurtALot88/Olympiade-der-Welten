# Wirtschafts-Benchmark über 30 Saisons (Chris, 20.12.)

**Regel:** Jede PR, die Wirtschaft, Transfers, Verträge, Gehälter, Entwicklung/Alter oder Ligageld ändert, zieht den Benchmark im selben PR nach: neue Regel als echten Aufruf (oder benannten Schalter in `Parameter`) in `scripts/wirtschafts-benchmark/modell.ts` eintragen und die Zeile in `ECHT_ODER_SCHALTER` ändern. Ein Schalter wird zum echten Aufruf, sobald das Regelmodul in `lib/` steht.

## Befehl

- Voller Lauf: `npx tsx scripts/wirtschafts-benchmark/lauf.ts` (30 Saisons, 200 Klubs, rund 5 Sekunden, kein API-Aufruf). Mehrere Saaten: `--seeds 4`.
- Vergleiche: `--pool-erloes 0.36` (Rückweg `OLY_GELD_KREISLAUF=alt`: Verkauf an den Pool für 36 % MW bei Rückfederung, Notverkauf, Ersetzen = Geld aus dem Nichts; Standard 0 = Abfindung, `--pool-abfindung`, Standard `ABFINDUNG_FAKTOR`) und `--vertragsende-erloes vk` (Vertragsende unserer Teams zum Verkaufswert statt 0), `--ohne-alter`, `--ohne-einsatz` (Rückweg `OLY_ENTFALTUNG_EINSATZ=alt`: Entfaltung ohne Einsatzquote), `--ohne-wiedergeburt`, `--preis konzept`, `--handgeld heute`, `--apron alle`, `--ohne-sponsor-konzept`.
- Weltfaktor (Salary-Faktor, Chris 20.12.): `--weltfaktor spiel` (Standard: je Saison gleichverteilt 0,82 bis 1,24 wie im Spiel), `aus` (immer 1), `boerse` (Vorschlag: bleibt eine Weile, mit Einbrüchen) oder eine feste Folge wie `1,1,1,0.8,0.85,0.9`; `--ausblick 1` (wie viel vom Faktor das Budget vorher einrechnet, Spiel zeigt 5 Saisons), `--angriff ab,anteil,schwelle,sonst` (Vorschlag: ehrgeizige Vorstände geben Kasse über der Reserve frei). Der Bericht hat die Tabelle „Weltfaktor und Weltkasse je Saison“.
- Krisen-Auswertung (Kredite, Folgen schlechter Jahre, Dämpfer, Vorschläge): `npx tsx scripts/wirtschafts-benchmark/krisen.ts --seeds 3` (rund 5 Minuten, schreibt `krisen.md`); Bericht 20.12. in `/mnt/project-files/wirtschafts-benchmark/krisen-kredite-20-12.md`.
- Ausgabe nach `outputs/wirtschafts-benchmark/` (nicht im Repo): `bericht.md` (Welt je Saison, Top-100, je Liga), `kennzahlen.json`, `ligen-saisons.csv`.
- Entwicklung und Start (20.12.): `--entwicklung neu6|neu7` (Standard neu7, Stempel `entwicklungsRegel`), `--start abbild|liste` (Standard `abbild`: Alter, Lebenslauf und Lücke zum Potenzial je Spieler aus `data/generated/generationen-start.json`, geschrieben von `scripts/wirtschafts-benchmark/export-start.ts` aus einem Spielstand-Abbild; `liste` = alte Fassung mit Lücke überall etwa 4), `--thermostat-max` (Standard wie im Spiel: neu6 1,6, neu7 2,0), `--wb-start 0.55,0.17 --wb-pot-zug 0.1 --wb-pot-streu 15` (Wiedergeburt). Der Bericht hat je Saison die Diagnose `entw` in `kennzahlen.json` (Reife je Altersband, Rating der Top-100/Top-10, Netto der Teams).
- Entwicklungsplätze (Chris, 20.12., Vorschlag): `--entw 2,23,0.8` (Plätze, Höchstalter, Lust), `--start-kader 14` (Kaderziel nach dem Draft), `--kader-plus`, `--lohnindex 0.6`, `--pool-band 150,300`; Vergleich aller Varianten: `npx tsx scripts/wirtschafts-benchmark/entwicklungsplaetze.ts` (4 Saaten, rund 4 Minuten, schreibt `bericht.md`). Bericht: `/mnt/project-files/wirtschafts-benchmark/entwicklungsplaetze-20-12/`.
- Vor dem Lauf einmal `npm ci --ignore-scripts` (Cloud). Der CI-Kurztest `tests/wirtschafts-benchmark.test.ts` rechnet 3 Saisons und prüft Geld-Erhaltung, Kadergrenzen, Determinismus.

## Was er misst

Je Liga und Saison: Kasse (Mittel, Median, min, max, Gini), Notkredite, Investor-Rettungen („Pleiten“), Minus und Sanierung, Gehaltsquote, Kadergröße, Kader-MW, Top 6, Alter, Gehalt, Top-100-Anteil, Zugänge und Käufe, Ablöse ÷ MW, Handgeld, Abfindung, Apron, Transferbudget. Welt: Inflation von Marktwert und Gehalt (je Saison und gesamt), Lohnindex, Wechsel (Klub↔Klub, Pool), Verlängerungsquote, Laufzeiten (neu, Rest, Verteilung), Top-100-Verteilung und Gini, Alter, Rentner, Pool. Wächter `rest` = Σ Kasse neu − Σ Kasse alt − Σ Buchungen, muss 0 sein.

## Echt oder Schalter

Die Liste steht im Code (`ECHT_ODER_SCHALTER`) und im Kopf jedes Berichts. Echt: Abgabe an den Pool mit Abfindung, Vertragsende ablösefrei und Käufer übernimmt ab dem Wechsel (W1, Stempel `geldKreislauf`, Standard wie im Spiel), Lebenslauf (`lib/alter/lebenslauf.ts`), Entfaltung und Altersabbau (`lib/training/entwicklung-alter.ts`), Ablöse-Richtpreis (`lib/market/abloese-modell.ts` + `verkaufsfaktor-kern.ts`), Handgeld heute (`lib/contracts/handgeld.ts`), Apron (`lib/season/apron-service.ts`), Liga-Tabelle der 40 Teams. Schalter (Konzept 20.12. Abschnitt 15 bis 17, noch kein Code): Geldkraft, Lohnindex, Sponsor-Topf = Ligagehälter + Überschuss, Handgeld-Staffel, Abfindung, Kredite zwischen Klubs, Investor-Rettung, Ausbau, Wiedergeburt, Training-Thermostat. Nicht modelliert: Ablöse in Raten, Weiterverkaufsbeteiligung, Leihe, Vorvertrag.

## Grenzen

Die 160 Auslandsklubs sind synthetisch (Ruf aus Rang plus Streuung); die 40 unseren Teams nehmen Liga und Ruf aus `LIGA_40_TABELLE`. Marktwert und Gehaltsforderung folgen einer Kurve über das Rating (aus der echten Spielerliste), nicht den Disziplinwerten. Training ist eine Summenformel, kein Spieltag-Training. Ergebnisse sind Richtwerte zum Vergleichen von Regelständen, kein Beweis für das Verhalten im echten Spiel; teure Messläufe am echten Spiel brauchen weiter Chris' Ja.

## Auslands-Topf (20.12.)

Schalter `--ausland-sponsor aus|ueberschuss|alles`, `--ausland-mf 30,25`, `--ausland-gk-exp 0.7`, `--ausland-bremse 0.06`, `--ausland-basis 1`, `--ausland-plan 2.2` (Erstverteilung plant Plätze wie das Spiel). Standard aus (alte Rechnung, Baselines unverändert). Empfohlener Aufruf für den Stand im Spiel: `--ausland-sponsor ueberschuss --ausland-mf 30,25 --ausland-gk-exp 0.7 --ausland-plan 2.2`. Auswertung je Kontinent: Kader, Kasse, Einnahmen nach Saison 1/5/10/30 (Bericht `ligen-saisons.csv`). Siehe `docs/regeln/schatten-welt.md`, Abschnitt „Topf folgt den Gehältern“.
