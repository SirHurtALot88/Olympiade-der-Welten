# Steckbrief: KI und GMs

## Ziel
Die KI spielt nach denselben Regeln und mit derselben Information wie der Mensch, mit nachvollziehbaren Entscheidungen und klarer Team-Identität. Schwierigkeitsgrade sind erwünscht, das Konzept ist offen.

## Bibel-Leitplanken
- „Manager, Eingriffe, KI“: KI nutzt alle Features wie der Mensch, sieht beim Scouting nur Bereiche, Upgrades machen auch sie besser; GMs haben Investitionsvorlieben; Entscheidungen erscheinen in den Liga-News; kein Gummiband.
- „Teams, Welt, Rivalität“: Jedes Team hat eine klare Identität; Transfers sind nie zufällig; fester Spielstil, den auch die KI befolgt.
- „Dreck-System“: KI darf dopen und bestechen, mit Risiko.

## Chris-Entscheidungen
- 09.12.: „Die KI nutzt alle Features genauso wie der Mensch.“ Beim Scouting verschwommene Werte (Bereiche), ein Scouting-Upgrade macht auch die KI besser.
- 09.12.: GMs mit Vorlieben bei Investitionen (Scouting, Training, Reha); die Gebäude-Entscheidung kommt auch vom GM.
- 12.12.: KI-Entscheidungen nachvollziehbar in den Liga-News (Gerüchte, echte Transfers, „warum geboostet“; Beispiel Zero Heroes gegen Mavericks).
- 12.12.: **Nie zufällige Transfers**; sie spiegeln die Identität (Last Ride Untote, Hell Raisers Dämonen, Peaches Succubi mit „Bad-Bitch-Energy“). Fehlende Team-Rating-Werte Chris vorschlagen.
- 12.12.: **Kein Gummiband.** Sponsoren sichern die unteren Plätze so ab, dass man mit Sparen im Plus bleibt; ob das in der 2. und 3. Liga trägt, ist zu prüfen.
- 12.12.: Schwierigkeitsgrade „cool“, aber auszuarbeiten (nur Zahlen-Tuning oder anders?). Leitplanke: höhere Stufe trifft **bessere Entscheidungen** (Transfers, Training, Einsatz), bekommt **nie bessere Zahlen** und schummelt nie.
- Test- und Messläufe: 32 KI-Teams von Anfang an (`wirtschaft.md`).

## Stand
KI-Module liegen unter `lib/ai/` (Kauf, Verkauf, Aufstellung, Training, Reha). Teamprofil aus vorhandenen Daten (`data/source/team-identities.json`, `team-fit-matrix.json`, Ratings, Board Confidence) ist **nicht als Teamprofil zusammengeschrieben**. Schwierigkeitsgrade: **offen**. Liga-News aus KI-Entscheidungen: **nicht gebaut**.

## Offene Aufgaben
1. Teamprofile aus vorhandenen Daten schreiben (Identität, Spielstil, Lieblings- und Hass-Traits); fehlende Werte an Chris.
2. Konzept Schwierigkeitsgrade (Fable): Stufen über Entscheidungsqualität, nicht über Zahlen.
3. Liga-News mit KI-Gründen (zusammen mit `zwischen-den-spieltagen.md`).
4. Gummiband-Check in tieferen Ligen (zusammen mit `wirtschaft-sponsoren.md`).

## Wichtige Dateien und Regeln
- `lib/ai/CLAUDE.md`, `docs/regeln/wirtschaft.md`, `docs/regeln/arbeitsweise.md`
- `lib/rivalries/team-rivalries.ts`, `data/source/team-identities.json`
- `docs/design/spiel-bibel.md`

## Was ein Agent hier NIE tun darf
- Der KI bessere Zahlen, versteckte Boni oder mehr Information geben als dem Menschen.
- Ein Gummiband einbauen oder KI-Teams anders rechnen als menschliche.
- Zufällige Transfers; Scouting-Nebel für die KI aufheben.
- Hart ein Team oder `teams[0]` annehmen; ein Menschenteam nachträglich auf KI umstellen (Messläufe: 32 KI-Teams von Anfang an).
