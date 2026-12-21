# Marktwert-Modell: Leistungswert und Marktwert (Stempel `marktwertModell`, Chris 20./21.12.)

**Anlass:** Marktwert-Rework Fassung 2 (Papier `/mnt/project-files/transferwelt/marktwert-rework-fable-20-12.md`, Bauplan Abschnitt 16, Speicher `marktwert-rework.md`). Chris 20./21.12.: Der Marktwert entsteht wie im Football Manager aus Stärke, Alter, Potenzial, gezeigter Leistung und Ruf; **der Markt schaut 3 Saisons voraus**; **junge Spieler entfalten sich ×1,5 schneller, dafür bauen andere im Alter auch stärker ab** (Schritt E1, Generationen-Thread); **der Marktwert wird für alle Spieler genau angezeigt (auch fremde, Chris 21.12., ersetzt die Spanne)**; **der Draft-Preis nutzt den neuen Marktwert**; **das Gehalt liest weiter den Leistungswert**; **der VK entfällt**; **alles gilt zuerst nur für neue Spiele**.

## Regel

- **Zwei Zahlen:** Der **Leistungswert** (LW) ist der heutige `player.marketValue` (Rang je Disziplin, wird weiter am Saisonende gerechnet, unsichtbar, das Backup). Der **Marktwert** (MW) ist neu: `LW × Zukunft × Leistung × Ruf` (`lib/marktwert/marktwert-kern.ts`, Zahlen `MW_ZAHLEN`).
  - **Zukunft** = Wert der nächsten 3 Saisons (Gewichte 1 / 0,85 / 0,72) im Verhältnis zu einem 26-Jährigen ohne Luft; Wachstum mit dem **echten** Trainingstempo (7,5 % der Lücke mit 18 bis 2,3 % mit 26, ab 27 null), Abbau und Karriereende typisch (der Markt kennt den verdeckten Lebenslauf nicht). Der Markt sieht vom wahren Potenzial mit 18 nur 30 %, ab 24 alles, der Rest ist Hype (fest je Spieler, `altersZufall`).
  - **Leistung** ±12 % aus den Einheiten `y` der letzten 4 Einsatz-Spieltage (`leistungVon`, Skala 2). **Ruf** −5…+15 %, bis M7 neutral (`RUF_NEUTRAL`).
  - Anker ohne Eichung: 26 Jahre, keine Lücke, normale Leistung, neutraler Ruf ⇒ MW = LW. Keine harten Deckel.
- **Buch:** `seasonState.marktwertBuch` (`[gezeigt, Ziel, Stärke zu Saisonbeginn, Stärke zu Beginn der Vorsaison]` je Spieler). **Je Spieltag** geht der gezeigte Wert 20 % der Lücke auf den Zielwert zu, bei einem Ereignis die Hälfte (`MW_ZAHLEN.daempfung`/`sprung`; Ereignisse je Spieltag: Wechsel und schwere Verletzung aus `ereignisseDesSpieltags`, Talentsprung und Einbruch ab 15 % Abweichung im Buch, Medaille/Rekord/Titel mit dem Ruf M7); das Alter gleitet mit dem Saisonanteil (ein Zwanzigstel je Spieltag, keine Klippe).
- **Abfrage:** nur `marktwertFuer(gameState, spieler)` (`lib/marktwert/marktwert-spielstand.ts`); Stempel `alt` liefert den Leistungswert. Gehalt, Lohnklasse, Kaderstärke, Saisonziele lesen `leistungswertFuer`, **nie** den Marktwert (Wächter `tests/lohn-hoehe.test.ts`, `tests/marktwert-spielstand.test.ts`).
- **Stempel:** `seasonState.marktwertModell` (`lib/resolve/marktwert-modell.ts`, Abfrage `marktwertModellFuer`/`marktwertModellAktivFuer`), Rückweg `OLY_MARKTWERT=alt`, Notbremse `alt-sofort`. **Nur neue Spiele:** ein laufender Spielstand bleibt für immer `alt`. Weltfaktor wirkt nie auf den Marktwert (Chris 20.12.).
- **Nicht im Marktwert:** Vertrag, Nachfrage, Wechselwunsch, Abgabedruck, Bietgefecht (bleiben in der Ablöse, `lib/market/abloese-modell.ts`).

## M0: wer liest `marketValue`? (Stand 21.12., nach Dateiname und Stichprobe, in M4 je Datei bestätigt; wer eine Stelle ändert, trägt sie hier nach)

Rund 270 Dateien in `lib`, `app`, `components` nennen `marketValue`/`marktwert`. Sie fallen in sechs Gruppen. **`resolvePlayerEconomyContract` (74 Nutzer) leitet Marktwert UND Gehalt aus `player.marketValue` ab und bleibt auf dem Leistungswert**; Preis-Leser holen den Marktwert deshalb über `marktwertFuer`, nicht über den Vertrag.

| Gruppe | Meint | Was geschieht | Dateien (Auswahl) |
|---|---|---|---|
| A Quelle | Leistungswert schreiben | bleibt | `player-formulas/market-value-apply.ts`, `imported-player-economy.ts`, `progression/season-end-xp-apply-service.ts`, `players/player-baseline-service.ts`, `player-generator/*`, `player-import/character-import-service.ts`, `db/seed/mappers.ts`, `data/dataAdapter.ts`, `foundation/player-economy-contract.ts`, `data/player-economy-display.ts` |
| B Gehalt, Vertrag | Leistung | bleibt (Leistungswert) | `contracts/gehalts-lage*.ts`, `gehaltskurve.ts`, `lohn-klassen-spielstand.ts`, `gehalts-markt*.ts`, `selbstangebot*.ts`, `vertragswert*.ts`, `contract-renewal-service.ts`, `laufzeit-forderung-spielstand.ts`, `marktgehalt-spanne.ts`, `contract-recommendation.ts`, `salary-benchmark-league.ts`, `verhandlungs-info.ts`, `schatten/schatten-lohn.ts` und das Gehalt in `schatten/schatten-kern.ts`, `ai/team-sell-runway-pressure.ts` (Verkaufsdruck) |
| C Preis | Preis in C | **M4** (Draft: M9) | Ablöse `market/abloese-modell.ts`, `angebot-preis.ts`, `angebot-vorgang.ts`; Kauf und Verkauf `market/transfermarkt-local-service.ts`, `transfermarkt-sale-factor.ts`, `transfermarkt-sell-service.ts`, `transfermarkt-sell-pricing-policy.ts`, `transferliste*.ts`, `spielervermittler.ts`, `vereinslos-kaufpreis.ts`, `markt-preis-gleich.ts`, `kauf-vormerkung.ts`, `verkauf-vormerkung.ts`, `vormerk-*.ts`, `transfer-recap-service.ts`, `contract-negotiation-preview.ts`; Ausland `schatten/auslands-angebote.ts`, `auslands-preis.ts`; Handgeld `contracts/handgeld-spielstand.ts`; Kreditlinie und Kaderwert `finance/vorstand-budgetfreigabe.ts`, `finance/office-modell.ts`, `season/season-snapshot-service.ts`, `season/transfer-finance-audit.ts`; Bilanz `board/transfer-bilanz.ts`; Draft `draft/liga-draft-dienst.ts`, `liga-draft-ansicht.ts`, `liga-draft-ki.ts`, `ai/organic-squad/draft-adapter.ts`, `draft-builder.ts`, `draft-story.ts` |
| D KI | Auswahl nach Stärke und Preis | **M6** | `ai/ai-picks-run-service.ts`, `chunked-redraft-topup-service.ts`, `ai-needs-picks-compare-service.ts`, `ai-transfermarkt-preview-service.ts`, `ai-market-plan-*.ts`, `market-pick-engine/*`, `ai-buy-decision-engine.ts`, `ai-sell-decision-engine.ts`, `ai-composite-sell-score.ts`, `kaeufer-gebot*.ts`, `ki-vormerken.ts`, `ki-merkliste.ts`, `auto-roster-fill-service.ts`, `ai-mindestkader-service.ts`, `planner-*.ts` |
| E Anzeige | Spalte, Hover, Sortierung | **M3** (Marktwert mit Trendpfeil, für alle genau) | `foundation/player-detail-drawer.ts`, `foundation/tabs/*`, `app/foundation/**` (Transfermarkt, Draft, Teams, Spielerprofil, Scouting, Postfach), `components/foundation/**` |
| F Historie | Snapshot der Saison | bleibt (Leistungswert der Saison) | `awards/awards-historie.ts`, `foundation/all-time-table.ts`, `league-records-hall-of-fame.ts`, `historie-*.ts`, `career-series.ts`, `season/season-review-service.ts` |

**Vorsicht, Falle:** Nach `docs/regeln/lohn-klassen.md` darf **kein** Gehalts-Rechenweg den Marktwert lesen; ein Preis-Rechenweg, der intern auch Gehalt rechnet (Kauf, Verlängerung, Handgeld), bekommt nur den Preis über `marktwertFuer`, das Gehalt über den Leistungswert.

## Prüfen

`tests/marktwert-kern.test.ts` (Formeln, Zahlen des Papiers), `tests/marktwert-spielstand.test.ts` (Abfrage, Buch, Fortschreibung), `tests/marktwert-modell-stempel.test.ts` (Stempel, nur neue Spiele, Rückweg). Messung am echten Spiel erst nach Chris' Ja (Rechenmodell `transferwelt/marktwert-rework-fable-20-12-skripte/mw-lauf.ts`).

## Anzeige (M3, Chris 21.12.)

- **Der Marktwert ist für alle Spieler genau zu sehen, auch für fremde, ohne Spanne nach Scouting-Stufe** (Chris 21.12.: er ist ohnehin nur ein Anhaltspunkt; die erste Fassung mit Spanne ±20/10/7/4 % ist ersetzt). Verdeckt bleiben weiter Stärke, Potenzial, Alter und Gehalt Fremder (Nebel).
- Gerechnet wird **serverseitig** (`lib/marktwert/marktwert-sicht.ts`, in `foundation-browser-state-cache.ts`): setzt `players[].marktwertAnzeige` (immer `exakt: true`, `von` = `bis`) und entfernt `seasonState.marktwertBuch` (sonst verriete es die verdeckte Stärke); der Browser bekommt nur die fertige Zahl. Nur Lieferung, nie gespeichert; `rehydrateGameStateAfterCompactPut` wirft das Feld weg.
- Sortieren, Filtern, Summen lesen den genauen Wert (`getPlayerDisplayMarketValue`). Das Feld `exakt` und der Spannen-Text (`marktwertGeld`) bleiben im Code als Reserve, werden aber nie mit `exakt: false` gefüttert.
- Offen: Gehaltsspanne Fremder.

## Zukunftsaufschlag für Wunderkinder (Stempel `marktwertAufschlag`, Chris 21.12.)

**Anlass:** Im Football Manager sind Wunderkinder teuer. Im Marktwert-Modell kostete ein 18-Jähriger mit Potenzial 99 nur etwa 17 statt 15 wie ein normaler Junger, weil der Zukunftsfaktor nur 3 Saisons vorausschaut und der Markt vom Potenzial mit 18 nur 30 % sieht.

- **Regel:** `MW = LW × Zukunft × Aufschlag × Leistung × Ruf`. Aufschlag = `1 + Gewicht(Alter) × Überhang`, Überhang = gesehenes Potenzial (Stärke + Lücke, wie der Markt sie sieht) über dem üblichen Potenzial 70, nie unter null. Alter unter 24, Gewicht 0,125 (18) / 0,11 / 0,095 / 0,075 / 0,055 / 0,035 (23) / 0 ab 24, zwischen den Altern linear (das Alter gleitet je Spieltag, keine Klippe). **Keine Obergrenze** (Potenzial 120 gäbe ×4 und mehr). Zahlen in `MW_ZAHLEN.aufschlag`, Funktion `aufschlagFaktorFuer` (`lib/marktwert/marktwert-kern.ts`), Anschluss in `marktwertZerlegungFuer`.
- **Nur Marktwert:** Gehalt, Lohnklasse, Forderung und Kaderstärke lesen den Leistungswert und merken nichts (Handgeld-Staffel liest wie bisher das Größere aus LW und MW, ein Wunderkind bekommt also mehr Handgeld).
- **Kein exaktes Potenzial:** Der Marktwert wird für alle genau gezeigt (Chris 21.12., #2822). Der Markt sieht die wahre Lücke nur zu 70 % (18) bis 100 % (ab 23), der Rest ist der feste Hype des Spielers. Bei gleicher Stärke streut der Faktor dadurch um etwa ±0,3 (18 Jahre, Potenzial 80: ×1,4 bis ×2,1), das Potenzial lässt sich aus dem Preis nur auf rund ±4 Punkte erraten.
- **Stempel:** `seasonState.marktwertAufschlag` (`lib/resolve/marktwert-aufschlag.ts`, Abfrage `marktwertAufschlagAktivFuer`), **nur neue Spiele** (Marke `ursprung`), Rückweg `OLY_MARKTWERT_AUFSCHLAG=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Ohne Stempel `marktwertModell` gibt es keinen Marktwert und damit keinen Aufschlag.
- **Prüfen:** `tests/marktwert-aufschlag.test.ts`, `tests/marktwert-aufschlag-stempel.test.ts`; Messwerkzeug `OLY_APP_SQLITE_PATH=... npx tsx scripts/marktwert-aufschlag-tabelle.ts` (reine Rechnung am Abbild, kein Saisonlauf). Tabelle vom 21.12.: `/mnt/project-files/marktwert-aufschlag/tabelle-21-12.md`.

**Marktwert nach Alter und Potenzial** (Abbild 21.12., Hype 0,5, ohne → mit Aufschlag; Leistungswert Stärke 51 = 13,7):

| Alter | Pot 66 | Pot 70 | Pot 80 | Pot 90 | Pot 99 |
|---|---|---|---|---|---|
| 18 | 15,3 → 15,3 | 15,4 → 15,4 | 15,6 → 27,0 (×1,72) | 15,9 → 41,3 (×2,60) | 16,2 → 55,0 (×3,39) |
| 20 | 14,7 → 14,7 | 14,9 → 14,9 | 15,2 → 24,1 (×1,59) | 15,6 → 36,5 (×2,35) | 15,9 → 48,2 (×3,03) |
| 22 | 14,5 → 14,5 | 14,7 → 14,7 | 15,0 → 21,5 (×1,43) | 15,4 → 29,7 (×1,93) | 15,8 → 37,5 (×2,38) |
| 24 | 14,3 → 14,3 | 14,4 → 14,4 | 14,7 → 14,7 | 14,9 → 14,9 | 15,2 → 15,2 |

**Welt am Abbild (Saisonbeginn, Rechenmodell):** Summe MW 80.387 → 82.827 (+3,0 %, Leistungswert-Summe 84.110). Median der Faktoren je Altersgruppe 1,00; 18-Jährige p90 ×1,55, Max ×2,2 (heute hat kein Junger Potenzial über 78, deshalb ist der Aufschlag im Startpool mäßig; die Spitze kommt mit der Wiedergeburt aus Potenzial-Zug). Anstieg nach Preislage: MW unter 15 +1,3 %, 15 bis 30 +4,9 %, 30 bis 60 +2,6 %, ab 60 unverändert (dort ist keiner unter 24). 25 % der 18-Jährigen bekommen ×1,2 oder mehr, ihr Median-Preis bleibt 12,7 → 13,2.

**Frage Chris 21.12. „Welche Stärke hat ein Spieler mit MW 15 bis 20?“** Alle Spieler mit Leistungswert 15 bis 20 (506 am Abbild): Stärke Median 54,8, p10 bis p90 50,4 bis 58,9. Der 18-Jährige mit Stärke 51 liegt am unteren Rand (LW 13,7, MW 15,3), der **Median-18-Jährige hat Stärke 50 und MW 12,7**; ein 18-Jähriger mit Stärke 55 kostet etwa 18 bis 19. Weitere Stufen: LW 8 bis 12 → Stärke 48, LW 20 bis 30 → 59, LW 30 bis 50 → 64.
