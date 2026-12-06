# Laufende Aufträge

Register der Hauptsitzung (Regel: `docs/regeln/arbeitsweise.md`, „Parallel arbeiten“). Jeder Auftrag mit Ort, Branch und
Stand. Erledigtes wandert mit PR-Nummer in die letzte Tabelle.

## Laufend

| Auftrag | Ort | Branch | Stand |
|---|---|---|---|
| Mini-DM: Spieldauer (Dauer-Regel neu2) fertigstellen | Agent, Hauptsitzung | `claude/dauer-minidm-01-12` | läuft seit 06.12. 00:40 |
| Takeshi: Pp unter 15 | Agent (Opus), Hauptsitzung | `claude/takeshi-pp-06-12` | läuft seit 06.12. 00:40 |
| TDM: Kantersiege zu kurz (~80 s) | Agent, Hauptsitzung | `claude/tdm-kantersieg-dauer-06-12` | läuft seit 06.12. 00:40 |
| I-Spy: Pp unter 15 | Cloud-Sitzung (Opus) | `claude/ispy-pp-06-12` | läuft seit 06.12. 00:43 |
| Spurt-Mischung: Pp unter 15 | Cloud-Sitzung (Opus) | `claude/spurt-mischung-pp-06-12` | läuft seit 06.12. 00:43 |
| Sichtprüfung Hatz-Zielbogen, Takeshi-Band, Goal-Line-Kopfzeile | Cloud-Sitzung (Sonnet) | `claude/sichtpruefung-bahn-goalline-06-12` | läuft seit 06.12. 00:43 |

## Warteschlange

| Auftrag | Warum wartet |
|---|---|
| Engine Phase 1b: Module sauber je Disziplin schneiden | kollidiert mit allen laufenden Disziplin-Branches; nach dieser Runde |
| Gezeigt = gebucht im echten Spielstand prüfen (Arena-Replay gegen Buchung) | nach Mini-DM/TDM |
| Mini-DM-FFA | Abnahme nicht bestanden; ob weiter, entscheidet Chris |

## Erledigt

| Auftrag | PR |
|---|---|
| Arena: Bühnen-Tafeln weichen den Spielerkarten aus | #1915 |
| Hockey kürzer (3 × 40 s, Torwart nach Güte) | #1924 |
| Hockey 0:0 / „Ergebnis 2 : 4“: Diagnose, Wertung korrekt, Testaufbau-Artefakt | – (Backlog: gezeigt = gebucht prüfen) |
