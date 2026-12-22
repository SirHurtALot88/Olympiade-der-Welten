# Abgeschlossene Saisons kompakt archivieren (AR1, 19.12.)

Stempel `seasonState.archivSaisons` (`lib/resolve/archiv-saisons.ts`, `archivSaisonsFuer(gameState)`), Rückweg `OLY_ARCHIV=alt` (nur Server, compose + `deploy/hetzner/.env`). Gilt in jedem Spielmodus. Reine Ablageform, **keine Spielregel**: Wertung, Fingerabdruck und `GameState` im Speicher bleiben, es wird nichts neu berechnet, jede Stat bleibt erhalten.

**Auftrag (Chris, 18.12., Scheibe AR1 aus `transferwelt/gesamtkonzept.md` Abschnitt 11d und 18):** abgeschlossene Saisons sauber und platzsparend speichern, getrennt vom Hauptspielstand, nur bei Bedarf laden, nie bei jedem Klick.

## Was passiert
- Der Saison-Schnappschuss (`seasonState.seasonSnapshots[]`, ein Eintrag je abgeschlossener Saison) liegt je Saison in **einer Zeile der Tabelle `season_archiv`** (`save_id`, `season_id`, `payload_json` gzip Stufe 9, `roh_bytes`, `hash`). Im Hauptspielstand (`season_states`) steht dann `seasonSnapshots: []` plus die Marke `seasonSnapshotsArchiviert: ["season-1", …]` (die Marke steht nur im gespeicherten Blob, nie im `GameState`).
- **Schreiben** (`schreibeArchivSaisons`, in der Speicher-Transaktion): eine Archiv-Zeile wird nur geschrieben, wenn ihr Hash vom Inhalt im Speicher abweicht (neue Saison oder nachträglich geänderter Schnappschuss, nichts geht verloren). Saisons, die der Stand nicht mehr kennt, werden entfernt. Doppelte Saison-Ids lagern nicht aus.
- **Lesen versteht alt und neu** (`holeArchivSaisons`): ohne Marke ist es ein Altstand mit Schnappschüssen im Hauptspielstand. Mit Marke werden die Saisons in derselben Reihenfolge an dieselbe Stelle gesetzt, Zeichen für Zeichen gleich dem Gespeicherten. Fehlt eine Archiv-Zeile, bricht das Laden mit klarer Meldung ab (nie still mit weniger Saisons weitermachen, sonst gingen sie beim nächsten Speichern verloren).
- **Nur bei Bedarf:** der Kopf-Lesepfad (`readSaveSliceHeadProjection`, Ableitungs-Projektion) liest nur den Hauptspielstand und fasst `season_archiv` nie an. Die volle Materialisierung (`getSaveById`) holt die Saisons einmal und liegt danach im Session-Cache.
- **Stempel:** laufender Spielstand wechselt ab dem nächsten Spieltag auf „neu“ und lagert beim nächsten Speichern aus; neue Spiele ab Saison 1. **Rückweg:** `OLY_ARCHIV=alt` (Stempel wechselt beim nächsten Laden bzw. Spieltag), der nächste Speichervorgang holt alle Saisons zurück in den Hauptspielstand und leert `season_archiv`.
- **Nie auf ein Image von vor AR1 zurückgehen**, solange ausgelagerte Saisons liegen (erst `OLY_ARCHIV=alt` setzen, laden, einmal speichern lassen). Ein älteres Image kennt die Marke nicht und würde die Saisons als leer lesen.

## Wo es sonst anfasst
- `lib/persistence/save-repository.ts`: `loadSeasonStateMitArchiv` an den drei Voll-Lesestellen (Materialisierung, Slice-Spielstand, Versionsdaten), `schreibeArchivSaisons` vor `replaceSingleton("season_states")`, `SAVE_CHILD_TABLES` enthält `season_archiv` (Löschen eines Spielstands räumt die Zeilen mit ab).
- `lib/persistence/overwrite-save-from-source-db.ts` (`pull-repaired-save.sh`): kopiert die Archiv-Zeilen mit; eine Quelle von vor AR1 ohne die Tabelle gilt als leer, ein Ziel ohne die Tabelle bei archivierter Quelle bricht ab.
- Wer `season_states` selbst per SQL liest, sieht bei archivierten Ständen `seasonSnapshots: []`; die Saisons stehen in `season_archiv` (gzip). Werkzeug: `scripts/messe-spielstand-blob.mjs`, Probe `scripts/pruefe-archiv-am-abbild.ts`.

## Messung (Live-Abbild 19.12., CF1, Saison 1 Spieltag 9; vergangene Saisons als echte Schnappschüsse mit verschobenen Zahlen nachgebaut)
- Ein Schnappschuss: **3,29 MB JSON, 0,33 MB gepackt** (Stufe 6; Stufe 9: 0,31 MB). Davon `playerDisciplinePerformances` 1,53 MB, `disciplineResults` 0,47, `playerPerformances` 0,92, `transferSnapshots` 0,22.
- Fünf Saisons: Hauptspielstand **3,04 MB → 1,37 MB**, Gesamtgröße (Hauptspielstand + Archiv) **gleich 3,04 MB**: gzip packte die Schnappschüsse im Hauptspielstand schon auf ein Zehntel, es geht also um Struktur, nicht um weniger Bytes. Der Hauptspielstand wächst nicht mehr mit den Saisons.
- Kopf-Lesepfad 189 → 57 ms, volles Laden etwa 1,4 → 0,95 s, Speichern ohne Änderung etwa gleich (0,6 s, andere Tabellen dominieren).
- Fortsetzung bei Bedarf (nicht gebaut): Brotli packt eine Saison auf 0,22 MB (minus 35 %), bräuchte aber eine eigene Formkennung je Zeile; Tracking, Chronik und GuV der Schatten-Teams (Gesamtkonzept 11d) sollen von Anfang an in diese Tabelle (weitere Zeilenarten statt weiterer Blob-Felder).
