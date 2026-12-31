# Saison-Rückblicke kompakt (19.12.)

Auftrag: Der Spielstand wuchs je Saison um etwa 9 MB, davon 8,7 MB Rückblicke (`seasonState.seasonSnapshots`). Nichts Sichtbares darf verloren gehen.

## Was passiert
- Beim Schreiben (`slimGameStateForWrite`, `lib/persistence/save-payload-slimming.ts`) verdichtet `lib/season/rueckblick-kompakt.ts` jeden Schnappschuss einer **vergangenen** Saison (nicht `season.id`). Die laufende Saison bleibt voll.
- Weg fallen: `playerDisciplinePerformances` (Auftrittszeilen, 47 % des Rückblicks), `disciplineHighlights` (niemand liest sie), und `disciplineResults` schrumpft auf Spieltag, Team, Disziplin, Formwirkung.
- Dafür kommen dazu: `auftrittsSummen` (je Spieler und Team Auftritte und Punkte, gerundet wie die Ewige Spielertabelle), `einsatzSpieltage` (je Spieler die Spieltage mit Auftritt, für die Ermüdungs-Anzeige) und die Marke `verdichtet`.
- Leser: `eternal-player-table.ts` (nimmt `auftrittsSummen`), `player-season-fatigue-stats.ts` und `team-history-health-metrics.ts` (nehmen `einsatzSpieltage`), `pp-area-form-bonus.ts` liest unverändert (die vier Felder bleiben).
- Verdichtet wird nur, wenn jede Spielerzeile des Rückblicks Bereichswerte trägt und jeder Spieler mit Auftritt eine Spielerzeile hat; sonst bleibt der Rückblick voll (die Rekonstruktion in `snapshot-player-performance.ts` bräuchte die Zeilen). Idempotent, ohne Uhr.
- Bestehende Spielstände schrumpfen beim nächsten Speichern nach dem ersten Saisonwechsel von selbst; CF1 liegt noch in Saison 1, es gibt noch nichts zu verdichten.

## Volle Zeilen: Saison-Chronik (31.12.)
Seit der Saison-Chronik (`saison-chronik.md`) liegen die vollen Zeilen vor dem Verdichten in der Tabelle `saison_chronik`. Verloren ist nur, was vor ihrem Einbau verdichtet wurde.

## Rückweg
`OLY_RUECKBLICK_KOMPAKT=alt` (compose und `deploy/hetzner/.env`): es wird nicht mehr verdichtet. Schon Verdichtetes lässt sich nicht zurückholen (die Zeilen sind weg), dafür gibt es die Sicherung (`docs/regeln/backup.md`).

## Wer neue Leser für Schnappschuss-Zeilen schreibt
Auftrittszeilen vergangener Saisons gibt es nach dem Verdichten nicht mehr. Wer mehr braucht als Summen je Spieler und Team, Einsatz-Spieltage oder die vier Felder der Disziplin-Ergebnisse, muss die Zusammenfassung in `rueckblick-kompakt.ts` erweitern und den Test `tests/rueckblick-kompakt.test.ts` mit vorher/nachher-Vergleich ergänzen.

## Messung (Abbild 19.12., CF1 Saison 1, 10 gebuchte Spieltage, 32 Teams, `scripts/pruefe-rueckblick-am-abbild.ts`)
| | voll | verdichtet |
|---|---|---|
| Schnappschuss JSON | 3,73 MB | 1,58 MB (−58 %) |
| Schnappschuss gepackt (gzip) | 0,37 MB | 0,17 MB |
| Rest: Spielerzeilen 1,00 · Transfers 0,30 · Disziplin-Ergebnisse 0,10 · Summen und Einsatztage 0,08 | | |

Alle Anzeigen vorher/nachher Zeichen für Zeichen gleich (Ewige Tabelle Liga und alle 32 Teams, Team- und Spieler-Ermüdung für 434 Spieler, Formbonus je Spieltag, Spielerzeilen, Abschlusstabelle). Hochgerechnet auf eine volle Saison mit 40 Teams (voll etwa 8,7 MB) bleiben etwa 3 MB je vergangene Saison. Der Rest steckt in den Spielerzeilen (`playerPerformances`, 2,3 KB je Spieler) und den Transfers (`transferSnapshots`); beides wird in mehreren Ansichten gelesen und ist hier bewusst nicht angefasst.
