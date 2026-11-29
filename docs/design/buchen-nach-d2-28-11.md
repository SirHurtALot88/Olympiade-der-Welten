# Buchen nach D2 (Chris, 26.11.; Bau 28.11.)

Auftrag: „nach abschluss von D2 kann direkt schon in den saisonstand geschrieben werden damit der übergang schneller ist, der button unten dient dann nur um den screen zu verlassen."

## Befund (Stand vor dem Bau)

Die Buchung von Ergebnis und Tabelle lief **schon** automatisch: `commitFinishedDiscipline` (Arena) ruft nach dem Ende von D2
`commitArenaDiscipline("d2")`, das über `/api/season/matchday-auto-run` (`runCockpitMatchdayAutoRun`, `advanceAfterCashApply: false`)
Ergebnis und Standings-Apply bucht. Nur das **Weiterschalten** (`/api/season/advance-matchday`, `prepareMatchdayProgress`) und
der Sprung in den Saisonstand hingen am Knopf „Spieltag abschließen" (`finishMatchdayAndAdvance`). Sichtbar war das aber nicht:
die Meldung nach D2 sagte „Beide Disziplinen gewertet … Weiter geht es über Spieltag abschließen".

## Vorher / nachher

| | vorher | nachher |
|---|---|---|
| Buchung Ergebnis + Tabelle nach D2 | automatisch (derselbe Serverweg) | unverändert, keine zweite Buchungslogik |
| Rückmeldung | „Beide Disziplinen gewertet" | „In den Saisonstand geschrieben" (Toast + Zeile unter der Arena) |
| Ansichtswechsel nach D2 | keiner | keiner |
| Knopf „Spieltag abschließen" | Weiterschalten + Sprung | unverändert, Text sagt, dass schon gebucht ist; bei bereits erfolgtem Wechsel (`duplicate_matchday_advance_for_current_scope`) nur Sprung in den Saisonstand, keine Fehlermeldung (idempotent) |
| Fehler/Ablehnung | Toast „Punkte nicht gebucht" + `commitState=failed` mit Grund | unverändert |

## Entscheidung: Weiterschalten bleibt am Knopf

Es hängt **nicht** untrennbar an der Buchung: `advanceAfterCashApply: false` trennt beides bereits, und der Server
(`prepareMatchdayProgress`) prüft Ergebnis, Tabelle und Doppelwechsel unabhängig. Gegen automatisches Weiterschalten:

1. **Mehrspieler:** der Spieltag liegt im gemeinsamen Spielstand. Schaltete D2-Ende eines Menschen automatisch weiter, würde der
   Spieltag für Franky/Ramona (noch in D2 oder vor der Tabelle) unter den Füßen gewechselt. Gebucht wird je Spieltag einmal,
   weitergeschaltet nur auf ausdrückliche Handlung der eigenen Ansicht.
2. Die Arena zeigt den Spieltag der aktuellen Spielstandsdaten; ein automatischer Wechsel ließ die gerade gespielte Spieltagstabelle
   verschwinden (der ursprüngliche Grund für `advanceAfterCashApply: false`).

Fehlt nur die Tabelle, heilt der Knopf das weiterhin (`recoverMissingStandingsApply`).

## Tests / Prüfung

`tests/matchday-finish-button-wiring.test.ts` (neuer Block „Buchen nach D2"), Wertung unverändert (nur Anzeige/Handler).
