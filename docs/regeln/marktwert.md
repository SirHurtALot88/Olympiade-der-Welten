# Marktwert-Modell: Leistungswert und Marktwert (Stempel `marktwertModell`, Chris 20./21.12.)

**Anlass:** Marktwert-Rework Fassung 2 (Papier `/mnt/project-files/transferwelt/marktwert-rework-fable-20-12.md`, Bauplan Abschnitt 16, Speicher `marktwert-rework.md`). Chris 20./21.12.: Der Marktwert entsteht wie im Football Manager aus Stärke, Alter, Potenzial, gezeigter Leistung und Ruf; **der Markt schaut 3 Saisons voraus**; **junge Spieler entfalten sich ×1,5 schneller, dafür bauen andere im Alter auch stärker ab** (Schritt E1, Generationen-Thread); **fremde Spieler zeigen den Marktwert als Spanne**; **der Draft-Preis nutzt den neuen Marktwert**; **das Gehalt liest weiter den Leistungswert**; **der VK entfällt**; **alles gilt zuerst nur für neue Spiele**.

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
| E Anzeige | Spalte, Hover, Sortierung | **M3** (Marktwert mit Trendpfeil, Spanne bei Fremden) | `foundation/player-detail-drawer.ts`, `foundation/tabs/*`, `app/foundation/**` (Transfermarkt, Draft, Teams, Spielerprofil, Scouting, Postfach), `components/foundation/**` |
| F Historie | Snapshot der Saison | bleibt (Leistungswert der Saison) | `awards/awards-historie.ts`, `foundation/all-time-table.ts`, `league-records-hall-of-fame.ts`, `historie-*.ts`, `career-series.ts`, `season/season-review-service.ts` |

**Vorsicht, Falle:** Nach `docs/regeln/lohn-klassen.md` darf **kein** Gehalts-Rechenweg den Marktwert lesen; ein Preis-Rechenweg, der intern auch Gehalt rechnet (Kauf, Verlängerung, Handgeld), bekommt nur den Preis über `marktwertFuer`, das Gehalt über den Leistungswert.

## Prüfen

`tests/marktwert-kern.test.ts` (Formeln, Zahlen des Papiers), `tests/marktwert-spielstand.test.ts` (Abfrage, Buch, Fortschreibung), `tests/marktwert-modell-stempel.test.ts` (Stempel, nur neue Spiele, Rückweg). Messung am echten Spiel erst nach Chris' Ja (Rechenmodell `transferwelt/marktwert-rework-fable-20-12-skripte/mw-lauf.ts`).

## Anzeige (M3, Chris 21.12.)

- Eigene Spieler: exakter Marktwert. Fremde: Spanne (`lib/marktwert/marktwert-anzeige.ts`), Breite nach Scouting-Stufe (0–1: ±20 %, 2–3: ±10 %, 4: ±7 %, 5: ±4 %); der wahre Wert liegt nie in der Mitte. Bei ausgeschaltetem Nebel überall exakt.
- Gerechnet wird **serverseitig je Betrachter** (`lib/marktwert/marktwert-sicht.ts`, in `foundation-browser-state-cache.ts`): setzt `players[].marktwertAnzeige` und entfernt `seasonState.marktwertBuch` (sonst verriete es die verdeckte Stärke). Nur Lieferung, nie gespeichert; `rehydrateGameStateAfterCompactPut` wirft das Feld weg.
- Sortieren, Filtern, Summen lesen den unteren Rand (`getPlayerDisplayMarketValue`); Profil und Kurzprofil zeigen „von bis“ (`marktwertGeld`).
- Offen: Gehaltsspanne Fremder.
