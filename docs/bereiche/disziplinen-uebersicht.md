# Steckbrief: Die 20 Disziplinen (Übersicht)

## Ziel
Jede der 20 Disziplinen besteht den Kontakt-Check der Bibel, hat mindestens zwei klar verschiedene Varianten und Team- und Solo-Wertung, läuft im 2,5D-Look und dauert höchstens 3, eher 2 Minuten (Chris 26.12.). Details je Disziplin folgen später als eigene Steckbriefe (Gruppen, Opus-Konzepte).

## Bibel-Leitplanken
- „Jede Disziplin muss bestehen (Kontakt-Check)“ Punkte 1 bis 9, besonders 8: mindestens zwei Varianten; ergibt Solo keinen Sinn, kommt eine dritte dazu (Basketball Streetball 1v1).
- „Arena als Sportübertragung“ (2,5D für alle), „Arbeitsweise zu Konzepten“ (Konzept, „bau das“, Sonnet baut, Abnahme, Balancing einmal am Ende).

## Chris-Entscheidungen
- 09.12.: Konzepte zuerst für jede Disziplin; Balancing (rho ≥ 0,75, Pp ≤ 25, Dauer) **einmal am Ende** für alle 20. Neue Mechaniken hinter einem Stempel.
- 09.12.: Format wird je Spiel gezogen (`FORMAT_VARIANTEN`); Wertungsmodus Team-Score oder Solo-Duelle (`lib/resolve/wertungs-modus.ts`). Einsatzliste zeigt, welcher gilt.
- 12.12.: 2,5D für alle 20; Gewichtheben und Wettessen komplett neu. Schiedsrichter überall.
- Eignungsmatrix gesperrt.

## Stand (Registry `lib/resolve/format-varianten.ts`, freigegeben: Spurt, Hockey, Breaking, Basketball, Football, Gewichtheben; 14 Disziplinen ohne Variante)

| Disziplin | Formate heute | Wertung heute | Chris' Varianten-Wunsch (Interview Block 7) |
|---|---|---|---|
| TDM | nur Standard | Team | Respawn; zweite: Last Team Standing |
| Mini-DM | nur Standard | Gruppe/Platz | Grube mit Fallen wie Robot Wars; zweite: **offen** (kein Käfig) |
| Fechten | nur Standard | Solo (Team zulässig) | zweite nach Nidhogg (mehrere Areale, Respawn) |
| Breaking | Tag-Team, Gauntlet | Team | Folter, optisch offen |
| Battlefield | nur Standard | Gruppe/Platz | Domination; zweite Capture the Flag; Solo: Duell um einen Punkt |
| Basketball | Mannschaftsspiel, Dreier-Shootout | Team (Dreier auch Solo) | dazu Streetball 1v1 (Konzept) |
| Football | Mannschaftsspiel, Goal-Line-Stand | Team (Goal-Line auch Solo) | Mean-Ugly-Arenen mit Gefahren: ersetzt Goal-Line oder dritte, **offen** |
| Hockey | Feldspiel, Shootout | Team (Shootout auch Solo) | Schlägereien, Strafbank |
| Tennis | nur Standard | Solo (Team zulässig) | Einzel solo, Doppel Team; Aufteilung bei 5v5/3v3 **offen** |
| Spurt | Hürdenlauf, Hatz, HYROX | Team (Solo zulässig) | bleibt |
| Staffel | nur Standard | Gruppe/Platz | zweite **offen** (keine Hindernis-Staffel) |
| Time Trial | nur Standard | Team (Solo zulässig) | zweite **offen** (Ausscheidung ist schon die Hatz) |
| Takeshi | nur Standard | Gruppe/Platz | Vierergruppen; zweite K.-o.-Parcours |
| Climbing | nur Standard | Team (Solo zulässig) | Speed-Duell und Lead |
| Gewichtheben | Hantel-Duell, Die Schicht | Solo (Team zulässig) | Strongman wie Physical 100; Neubau, keine Altlast |
| Wettessen | nur Standard | Team (Solo zulässig) | sichtbare, bewegte Speisen; zweite „Höllenschärfe“ |
| Eiskunstlauf | nur Standard | Team (Solo zulässig) | Duo/Solo, beide gleichzeitig auf dem Eis |
| Showcase | nur Standard | Team (Solo zulässig) | Buzzer oder Jury 1 bis 10 |
| I Spy | nur Standard | Team (Solo zulässig) | Mystery-Fall, Verstecke je Attribut |
| Speedschach | nur Standard | Solo | Dreck: Uhr, Ablenken; zweite Variante: **offen** (Opus; Schachboxen nein) |

## Offene Aufgaben
1. Disziplin-Steckbriefe in 4 Gruppen (Opus): A Kampf, B Ball und Schläger, C Rennen und Parcours, D Kraft, Bühne, Kopf.
2. Umbau Disziplin für Disziplin (Sonnet, 2,5D, Kontaktbogen); Reihenfolge: TDM-Pilot, Fechten, Basketball, Staffel/Bahn, Football.
3. Offene Varianten (siehe Tabelle) entscheiden; `docs/design/stand-aller-disziplinen.md` für rho/Pp-Stand.

## Wichtige Dateien und Regeln
- `lib/resolve/format-varianten.ts`, `lib/resolve/wertungs-modus.ts`, `docs/design/format-varianten-bau-29-11.md`
- `docs/regeln/abnahme-arena.md`, `docs/regeln/ui-stil.md`, `docs/design/stand-aller-disziplinen.md`
- `node scripts/engine-zusammensetzen.mjs --liste <disziplin>`

## Was ein Agent hier NIE tun darf
- Eine Disziplin „fertig“ melden ohne Kontaktbogen; Breaking als Breakdance auffassen (es ist Folter).
- Messläufe in der Konzeptphase; die Eignungsmatrix ändern.
- Eine Variante ohne Stempel, Rückweg-Schalter und Schutzsumme freigeben.
- Ein Konzept eigenmächtig ändern; Konzeptänderungen nur über Chris, mit Datum.
