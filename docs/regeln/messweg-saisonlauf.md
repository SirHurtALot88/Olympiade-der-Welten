---
name: Messweg für echte Saisonläufe
description: Skript, das ein neues Spiel mit echtem Startdraft anlegt und Saisons mit echten KI-Käufen durchspielt
---
# Messweg für echte Saisonläufe (21.12.)

**Werkzeug:** `scripts/messe-saisonlauf-echt.ts`. Es ersetzt für Geld-, Gehalt- und Transfermessungen den Admin-Runner (`lib/admin/season-simulation-runner.ts`).

## Warum nicht der Admin-Runner

- Er legt keinen Startdraft an, sondern arbeitet auf einem fertigen Spielstand.
- `runMarketPhase` meldet „übersprungen“, solange `fullChurnStress` aus ist: **die KI kauft und verkauft dort nicht.**
- Er nutzt die Leichtbau-Transition (`applyPreSeasonNextSeasonSetupLightweight`) und eigene Schnellkäufe zum Auffüllen. Wirkungen von Stempeln auf Käufe, Gebote, Verhandlung und Fenster bleiben unsichtbar.

## Was das Skript fährt (dieselben Wege wie die App)

1. `applyNewGameSetup` + `kickoffLeagueSetupDraft` (echter Startdraft, 40 Teams bei `OLY_LIGA_FORMAT=40`), Sponsoren der KI.
2. Je Spieltag: KI-Aufstellung für Menschen, `runLocalMatchdayAutoRun`, `executeMatchdayAdvance`. Zur Saisonmitte startet der Advance den KI-Lauf im Hintergrund (Verkaufen, Kaufen, Angebote); das Skript wartet auf `aiPreseasonAutomationRuns["<saison>@mitte"]`.
3. Saisonende: `runLocalSeasonCompletion`, Übergangskette (`advanceSeasonTransitionStep`), Verlängern, `applyPreSeasonNextSeasonSetup`, dann der KI-Saisonstart-Kauflauf (`starteKiSaisonstartKaufLaufImHintergrund`, wie die Route `/api/season/preseason-workflow`).

## Kontrollpunkte (JSON und MD je Punkt)

`01-nach-draft`, je Saison `saisonende-sN` (nach Abschluss, vor der Kette) und `saisonstart-sN+1` (nach Setup und KI-Kauflauf). Inhalt: gesetzte Stempel, Echtheit des Drafts (Status, Picks, Quellen der Transferhistorie), je Liga Kader, Gehalt zu festen Einnahmen, Kasse, Stars, Stärke; Ausland je Gebiet und Liga mit Stärke zur oberen Hälfte unserer Teams; Welt-Schnitt der zwölf Attribute; Top 10; `seasonState.verhandlungsZaehler` und Angebote nach Status; Transfers seit dem letzten Punkt je Quelle; Gebäudestufen; Ortswechsel der Spieler seit dem letzten Punkt (Olympiade Liga 1/2, die vier Auslandsgebiete je Liga, „frei“); unsere Transfers je Quelle, Art und Liga samt Gründen; Laufzeit je Schritt.

**Grund je Wechsel (21.12.):** `TransferHistoryEntry.grund` (nur Anzeige und Messung, ohne Wirkung auf Preis oder Wertung). Verkauf der KI-Kaderplanung: `kosten_nutzen`, `cash_verkauf`, `ausgleich`, `umbau`, `tausch_kredit`, `upgrade_churn`, `lore`; Kauf: Kaderplan-Grund mit Kader/Opt und Nutzen. Das Ausland handelt nur in der Runde zum Saisonende (`<saison>:ende`), nie zur Saisonmitte.

## Aufruf

```
OLY_LIGA_FORMAT=40 OLY_APP_SQLITE_PATH=/tmp/saisonlauf.sqlite npx tsx scripts/messe-saisonlauf-echt.ts --saisons 1 --ordner outputs/saisonlauf
```

- `--nur-draft`, `--save <id>` (weiter an einem vorhandenen Lauf), `--mess-modus manager`.
- Immer eine Wegwerf-Datenbank. Cloud: erst `npm ci --ignore-scripts`, dann im Ordner `node_modules/better-sqlite3` `npm run install` und `npx prisma generate`.
- **Arena-Vorlauf braucht Chromium.** Cloud: `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` setzen, sonst fallen alle Arena-Disziplinen aus (`chromium_start`) und die Spieltage laufen ohne sie.
- Der Startdraft dauert rund 6,5 Minuten, eine Saison mit Saisonwechsel und KI-Kauflauf rund 23 Minuten (4 Kerne, Cloud).
- `Transfers seit letztem Punkt` zählt ab dem Start des Skripts; mit `--save` (Weiterlauf) beginnt die Zählung beim Stand des Weiterlaufs. Mehrsaison-Läufe nur nach Chris' Ja (Mess-Regel).
