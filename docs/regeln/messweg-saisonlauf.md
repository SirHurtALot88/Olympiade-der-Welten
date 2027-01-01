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

## Wochen ohne Spiel (29.12.)

Hat der Spielstand einen Saisonkalender, klickt der Lauf alles wie die App, über dieselben Route-Handler (`scripts/saisonlauf-wochen.ts`):

- „Fertig“ je Woche (`POST /api/kalender/fertig`): Preseason, Marktrunden, Winterpause, Postseason samt Leihen, Klub-Wochen, Rückkäufen, Nachlegen und Assistentin.
- Am Saisonende statt Saisonabschluss die drei Postseason-Wochen, dann „Saison beginnen“ wie `NeueSaison.tsx` (Fenster zum Saisonwechsel, `next_season_setup`, KI-Kauflauf).
- Ohne Kalender (alte Stände) bleibt der alte Weg.

Je Saison entstehen dazu:

- `funktionen-sN.md`: jede Funktion mit Zähler, 0 ist markiert und wird laut ins Log geschrieben; verschluckte Fehler („übersprungen“) stehen darunter (`scripts/saisonlauf-funktionen.ts`).
- `protokoll-sN.md`: je Woche und Spieltag, was passiert ist (Leihen, Marktrunden, Angebote mit Grund und Mitbietern, Klub-Wochen, Winterpause, Rückkäufe, Nachlegen, Vertragsauflösungen), mit Dauer und Speicher (`scripts/saisonlauf-protokoll.ts`).
- `kennzahlen.md`/`.json`: Netto Ausland, Weltstärke, Gehalt zu Einnahmen je Liga, Klassenverteilung, Einsätze und Playerpunkte im Ausland, Marktwerte der jungen und alten Gruppe (`kohorten.json`, einmal am Anfang festgelegt).

Grenzen: Der Ablehnungsgrund einer Vertragsauflösung wird nicht im Spielstand gespeichert. Die Zahlen sind nicht mit Läufen vor dem 29.12. vergleichbar.

Mit den Wochen dauert eine Saison in der Cloud grob ein Drittel länger; fünf Saisons rund 3 Stunden (Hochrechnung aus Kurzproben, kein ganzer Lauf gemessen).

## Kontrollpunkte (JSON und MD je Punkt)

`01-nach-draft`, je Saison `nach-mitte-sN` (nach dem Mittelfenster, sobald der KI-Lauf fertig ist), `saisonende-sN` (nach Abschluss, vor der Kette) und `saisonstart-sN+1` (nach Setup und KI-Kauflauf). Inhalt: gesetzte Stempel, Echtheit des Drafts (Status, Picks, Quellen der Transferhistorie), je Liga Kader, Gehalt zu festen Einnahmen, Kasse, Stars, Stärke; Ausland je Gebiet und Liga mit Stärke zur oberen Hälfte unserer Teams; Welt-Schnitt der zwölf Attribute; Top 10; `seasonState.verhandlungsZaehler` und Angebote nach Status; Transfers seit dem letzten Punkt je Quelle; Gebäudestufen; Ortswechsel der Spieler seit dem letzten Punkt (Olympiade Liga 1/2, die vier Auslandsgebiete je Liga, „frei“); unsere Transfers je Quelle, Art und Liga samt Gründen; Laufzeit je Schritt.

**Grund je Wechsel (21.12.):** `TransferHistoryEntry.grund` (nur Anzeige und Messung, ohne Wirkung auf Preis oder Wertung). Verkauf der KI-Kaderplanung: `kosten_nutzen`, `cash_verkauf`, `ausgleich`, `umbau`, `tausch_kredit`, `upgrade_churn`, `lore`; Kauf: Kaderplan-Grund mit Kader/Opt und Nutzen. Das Ausland handelt nur in der Runde zum Saisonende (`<saison>:ende`), nie zur Saisonmitte.

## Gesamtbericht (Ein-Saison-Test, Chris 21.12.)

Chris, 21.12.: Vorerst keine 3-bis-5-Saison-Läufe. Der **Standardtest** ist `--saisons 1`: eine Saison bis zum Start von Saison 2 (Transferfenster wieder zu). Am Ende schreibt das Skript zusätzlich `bericht.md` (Ampel oben) und `bericht.json` in den Ausgabeordner. Code: `scripts/saisonlauf-bericht.ts` (rein, getestet mit Kunstdaten in `tests/saisonlauf-bericht.test.ts`), Anbindung im Skript (`schreibeBericht`). Punkte: nach Draft, nach Mittelfenster, Saisonende, Start der Folgesaison; Gruppen: Olympiade L1/L2 und die vier Auslandsgebiete je Liga.

- **Geld und Kader:** Kasse, Vermögen = Kasse + Marktwert des Kaders, Gehalt zu festen Einnahmen (nur Olympiade, `festeEinnahmenFuer`), Kadergröße (Soll 10 bis 16), je Team (JSON `teams`, MD: Olympiade am letzten Punkt) und je Gruppe (MD je Punkt).
- **Marktwert-Entwicklung** je Abschnitt: Kader-Marktwert vorher/nachher, Marktwert der gleichen Spieler (Δ und Prozent) getrennt von Zu- und Abgängen.
- **Spielerentwicklung nach Quelle** (Training, Einsätze, Einrichtung, Anlage, Team-Ausrichtung, Entfaltung, Alter, übriger Abbau) je Abschnitt, Team und Gruppe: gebuchte Trainingstage je Spieler aus `seasonTrainingAccumulator.verlauf`, aufgeteilt mit `lib/training/zuwachs-quellen.ts` (`gebuchteQuellen`) und den Faktoren vom Anfang des Abschnitts (`referenzQuellenFuerSpieler`, nur Messung). Der Verlauf kennt je Tag nur T/L/A: die Feinaufteilung ist eine Näherung (Spalte „mit Faktoren %“ zeigt die Abdeckung). **„nicht aus Verlauf“** = echte Attributänderung minus Verlauf (Saisonabschluss-Buchung, Saisonwechsel, Obergrenze); „erklärt %“ ist der Anteil, den der Verlauf trägt. Ausland und freier Pool haben keinen Verlauf: nur Δ Attribute und Δ Stärke (rating).
- **Gebäude:** Stufen je Gebäude und Gruppe, neue Stufen seit dem letzten Punkt, wer was gebaut hat. Das Ausland hat keine Gebäude (nicht modelliert). „Genutzt“ zeigt sich an der Quelle Einrichtung.
- **Transfers mit Grund je Gebiet:** Olympiade aus dem Transferverlauf (Quelle, Art, `grund`, Liga). Alle Gebiete zusätzlich als Spielerwechsel zwischen Teamzugehörigkeiten (Pool → Team, Team → Pool, Team → Team, Olympiade ↔ Ausland, neu in der Welt, aus der Welt); im Ausland ist der Grund aus dem Weg abgeleitet, weil dort kein Grundfeld geführt wird.
- **Ampel:** Schwellen in `AMPEL_SCHWELLEN` (Annahmen des Berichts, keine Spielregeln): Kader 12 bis 16, Gehalt/fest ≤ 100 % grün und ≤ 110 % (harte Sperre) gelb, Kasse im Minus, Vermögen und Marktwert gegen den Start, Stärke je Spieler im Korridor ±1, Anteil des erklärten Verlaufs. Je Gruppe zählt der schlechteste Wert über alle Punkte; „Befunde“ listet alles Nicht-Grüne mit Punkt und Zahl.
- **Grenzen:** Wechselt ein Spieler im Abschnitt das Team, zählt der Abschnitt für sein Team am Ende. Bei `--save` (Weiterlauf) beginnt der Bericht am ersten Punkt des Weiterlaufs. Der Bericht rechnet am Ende aus den Punkten dieses Aufrufs.

## Aufruf

```
OLY_LIGA_FORMAT=40 OLY_APP_SQLITE_PATH=/tmp/saisonlauf.sqlite npx tsx scripts/messe-saisonlauf-echt.ts --saisons 1 --ordner outputs/saisonlauf
```

- `--nur-draft`, `--save <id>` (weiter an einem vorhandenen Lauf), `--mess-modus manager`.
- Immer eine Wegwerf-Datenbank. Cloud: erst `npm ci --ignore-scripts`, dann im Ordner `node_modules/better-sqlite3` `npm run install` und `npx prisma generate`.
- **Schalter wie auf dem Server (22.12.):** Alle `OLY_…`-Schalter ohne eigenen Wert übernimmt das Skript aus `deploy/hetzner/docker-compose.yml` (`scripts/server-schalter.ts`); bewusste Abweichungen stehen als „ACHTUNG, anders als auf dem Server“ am Anfang des Logs. Anlass: `gehaltsMarkt`, `gehaltsModell` und `vertragsloseAngebot` sind im Code aus, auf dem Server an. Nicht übernommen: Pfade und `OLY_KI_DRAFT_CLAUDE*` (kostet Geld). Werte aus der `.env` auf dem Server sieht das Skript nicht.
- **Arena-Vorlauf braucht Chromium.** Cloud: `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` setzen, sonst fallen alle Arena-Disziplinen aus (`chromium_start`) und die Spieltage laufen ohne sie.
- **Arena-Ausfall bricht ab (29.12.):** wertet der erste Spieltag des Laufs eine Disziplin mit der Ersatzrechnung (`pps_duell`), endet der Lauf mit Meldung; später warnt er laut (`scripts/saisonlauf-arena-pruefung.ts`).
- Der Startdraft dauert rund 6,5 Minuten, eine Saison mit Saisonwechsel und KI-Kauflauf rund 23 Minuten (4 Kerne, Cloud).
- `Transfers seit letztem Punkt` zählt ab dem Start des Skripts; mit `--save` (Weiterlauf) beginnt die Zählung beim Stand des Weiterlaufs. Mehrsaison-Läufe nur nach Chris' Ja (Mess-Regel).

## Zählwerk Verträge und Transfers (22.12.)

- Läuft immer mit, auch ohne `--claude`: `scripts/claude-mitspieler/zaehler.ts` schreibt `zaehl.jsonl` in den Ausgabeordner (Angebote, Vorverträge, Verlängerungen, Wechsel, Kader, Kassen, Kredite, Verletzungen, Auslandsklubs ohne Ziel). Nur lesend.
- Auswertung: `python3 scripts/werte-claude-lauf-aus.py <Ausgabeordner>` schreibt `zahlen.md`.
- `--sichern <Ordner>` legt den Spielstand laufend gepackt ab, `--save <Id> --ab-saison 2 --saisons 3` spielt daran weiter, `--spieltage-max 1` ist die Kurzprobe.
- Mit Claude (kostet Geld, nur nach Chris' Ja): `--claude`, Deckel `--claude-deckel-usd` und je Kassenbuch `OLY_CLAUDE_DECKEL_USD`.


## Neue Spieler im Testlauf (Chris, 1.1.)
„wieos nur auf dem server dann soll der langlauf etc sich das rein zeihen“: Vor dem Anlegen eines Testspiels übernimmt der Lauf die freigeschalteten Werkstatt-Figuren und -Änderungen (`lib/werkstatt/testlauf-bestand.ts`): `data/online-saves/werkstatt-freigaben.json` vom Branch `live-save` (schreibt `push-live-save.sh`), sonst der Lese-Zugang der Live-Seite (nur Cloud). Anzahl, Datum und Quelle stehen im Log und in `neue-spieler.txt`; scheitert es, steht dort „WARNUNG“. `OLY_WERKSTATT_BESTAND=<datei>` nimmt ein Paket aus einer Datei, `=aus` rechnet ohne (Vergleich mit alten Läufen). Fortgesetzte Läufe behalten ihre Spieler.

## Wirkungs-Tracking (Chris, 1.1.)

Chris, 1.1.: „1-9 fürs tracking hinzufügen momentan lieber zu viel als zu wenig wenn wir sehen dass manche dinge gut funktionieren können wir die dann wieder vernachlässigen“. Zu Disziplinen zählt die Eignung, nicht der Marktwert (Zielwert Eignung zu Spielerpunkten rund 0,75).

Die Zählerliste sagt, wie oft etwas passiert; `wirkung.md` / `wirkung.json` sagen, was es bringt: Moral, Leihen, Trainerwechsel, Vorstandsziele, gescheiterte Verlängerungen, Talente und Scouting, Disziplinen, Kapitäne/Beziehungen/Ansprachen, Ausland, dazu Einnahmen und Ausgaben je Klub und Liga, Kaderwert gekommen gegen gegangen, Gehalt gewachsener Stars, Vertragsrolle gegen Marktwert, Gebäude je Ligahälfte, Verletzungen und Leiden, Käufe mit Ablöse. Oben steht eine Warnung je Saison ohne Vorstandsprämien oder ohne Luxussteuer (bis Wirtschaftsfaktor 0,88 fällt laut Regel keine Steuer an, dann keine Warnung).

- Der Messlauf schreibt den Bericht nach jedem Saisonende neu. Was der Spielstand vergisst (Moral je Spieltag, Kapitäne, Ansprachen, Ansagen, Derbys, Leiden, Beziehungen, Stärke je Auslandsliga), hält er in `wirkung-mitschrieb.jsonl` fest.
- Alte Läufe: `npx tsx scripts/werte-wirkung-aus.ts --db <Kopie>.sqlite --ordner outputs/wirkung` (ohne Mitschrieb; diese Punkte nur für die letzte Saison oder gar nicht).
- Code: `scripts/wirkung/` (`daten.ts`, `mitschrieb.ts`, `auswertung.ts`), Test `tests/saisonlauf-wirkung.test.ts`. Alles nur lesend, keine Spielregel.
- Grenzen: Vergleiche sind Beobachtungen, kein Versuch. Scouting-Stufe und Wohlstand hängen zusammen, Moral und Leistung wirken in beide Richtungen.
