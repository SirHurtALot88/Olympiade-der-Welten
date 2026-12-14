# Olympiade der Welten — Kern für Agenten

Diese Datei wird bei jedem Schritt jedes Agenten geladen, deshalb steht hier nur der Kern. Alles andere steht in `docs/regeln/*.md` (Verzeichnis `docs/regeln/README.md`): **nur die Datei zum Thema lesen, nie alle.** Die Spiel-Bibel nie ganz lesen, nur die Themen-Datei, die der Auftrag nennt (`docs/design/spiel-bibel.md` ist nur das Inhaltsverzeichnis). Verlauf und Überholtes: `docs/CLAUDE-ALT.md` (nur zum Nachschlagen).

## Pflege dieser Datei
- Höchstens 25.000 Zeichen (Wächter `tests/claude-md-groesse.test.ts`), Ziel unter 7.000. Kein `@`-Import in irgendeiner CLAUDE.md. Unterordner-CLAUDE.md: 2 bis 5 Zeilen mit Verweis.
- Neue Chris-Regel: wörtlich mit Datum in die passende `docs/regeln/*.md`, hier höchstens ein Einzeiler. Neue Fachdatei in `docs/regeln/README.md` und in die Tabelle unten eintragen. Neue Stände ersetzen alte; keine Messprotokolle in der Wurzel.

## Harte Verbote und Pflichten
- **Arbeitsweise (Chris, 13./14.12.):** eine Aufgabe = ein frischer Thread, höchstens 1 PR, dann Schluss. **Nicht im Thread auf CI warten** (Auto-Merge setzen, kurzer Bericht). **Teure Messläufe nur nach Chris' Ja.** Nur lesen, was der Auftrag braucht. Vitest gezielt: `npx vitest run <datei> --pool=forks --maxWorkers=2`.
- **Sichtung vor „fertig“:** Sichtbares (Assets, UI, Disziplinen) gilt erst nach selbst angesehener Aufnahme am aktuellen Spielstand, bei 1920×1080 und 2560×1440, mit Mockup-Abgleich. Bei Disziplinen: Akteur und Ziel zusammen im Bild, jede gerechnete Aktion sichtbar (`docs/regeln/ui-stil.md`, `sicht-waechter.md`).
- **Stempel statt Prozessvariable:** Regeln stehen im Spielstand (`seasonState.<regel>`), Abfrage über `…Fuer(gameState)` in `lib/resolve/`, nie `process.env`. Rückweg `OLY_…=alt`/`aus`. Neue Regel: `node scripts/neue-regel.mjs` (`docs/regeln/regel-stempel-vorlage.md`).
- **Fingerabdruck der Wertung:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`. Reine Anzeige darf ihn nicht bewegen (neue Felder in WeakMap/modulweite Arrays). Absichtliche Änderung: `--soll-schreiben`, geänderte Zeilen im PR nennen.
- **Disziplin-Abnahme:** rho ≥ 0,75 in einem Spiel, Pp-Abweichung ≤ 25, 3 bis 5 Minuten, keine Zeitlupe. Eignungsmatrix `lib/player-generator/official-discipline-weights.ts` nie anfassen, nicht nachfragen (`abnahme-arena.md`).
- **Arena-Engine nie direkt bearbeiten:** Modul unter `arena-engine/` ändern, dann `node scripts/engine-zusammensetzen.mjs`. Arena immer 2D-isometrisch. Kontakte (Tackle, Sturz, Windschatten) nur bei echter Nähe in Rechnung und Bild.
- **Mehrspieler ist Pflicht:** bis zu drei Menschen (Chris, Franky, Ramona). Nie hart Chris, `user_local`, `teams[0]`; aktives Team `activeManagerTeamId`, Besitz `ownerId`, Schreibwege über `authorizeServerRoomWrite`; Zustände je Team getrennt; Bereiche delegierbar (`arbeitsweise.md`).
- **PixelLab:** keine neuen Figuren oder Animationen ohne ausdrückliche Chris-Freigabe für genau diesen Fall; jedes neue Asset aus PixelLab, lokal unter `public/sprites/`; ein POST nie wiederholen (`pixellab.md`).
- **Wirtschaft:** Verkaufen immer erlaubt, kein harter Gehaltsdeckel, keine Geldstrafen durch den Vorstand (`wirtschaft.md`).
- **Server:** Spielstand liegt nur auf dem Hetzner-Server; nie von Hand zurückspielen (nur `deploy/hetzner/pull-repaired-save.sh`); nie Passwörter, Schlüssel oder `.env` ins Repo. Lokal nur `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run dev`. Befehle für Chris ohne nachgestellte `#`-Kommentare (zsh). Alles Weitere `server-betrieb.md`.
- **Kein Force-Push** auf `main` oder fremde Branches; PRs nur mit grüner CI mergen. Neuer CI-Job braucht die Weiche `needs: weiche` (`arbeitsweise.md`).
- **Stil:** neuer Stil überall, Seite für Seite, nicht mischen; größere Konzepte zuerst Mockup, erst nach Chris' „bau das“ bauen; Schrift RaniraSeason und Barlow Condensed. Breaking ist Folter, nicht Breakdance.
- **Modelle:** Opus führt, Sonnet baut, Fable berät; höchstens 5 Agenten, Opus/Fable nur mit `Modell-Grund:`-Zeile; Konzept-Aufträge nennen die passende Bibel-Themen-Datei.

## Fachregeln: Thema → Datei
| Thema | Datei |
|---|---|
| Abnahme (rho, Pp), Matrix-Sperre, Spieldauer, Format-Varianten, Fingerabdruck | `docs/regeln/abnahme-arena.md` |
| Bild = Wertung: Nähe, Blick, Kamera, Weg | `docs/regeln/sicht-waechter.md` |
| Form, Moral, Karten, Verletzung, PP, Training, Entwicklung | `docs/regeln/wertung-spieler.md` |
| Finanzen, Verträge, Sponsoren, Vorstand, Scouting | `docs/regeln/wirtschaft.md` |
| Stil, Mockup-Abgleich, Sichtprüfung, Zielbildschirme | `docs/regeln/ui-stil.md` |
| PixelLab und Assets | `docs/regeln/pixellab.md` |
| Server, Spielstände, Deploy, Meldungen | `docs/regeln/server-betrieb.md` |
| Modelle, Mehrspieler, PR/Merge, CI, Kosten | `docs/regeln/arbeitsweise.md` |
| Neue Regel-Stempel, ESLint, Sicherung | `docs/regeln/regel-stempel-vorlage.md`, `lint-regeln.md`, `backup.md` |
| Agentenauftrag bauen | `docs/bereiche/README.md`, `docs/regeln/agent-grundregeln.md` |
| Spiel-Bibel (nur die Themen-Datei) | `docs/design/spiel-bibel.md` (Verzeichnis) |

Unterordner-`CLAUDE.md` (automatisch geladen, sobald dort gelesen wird) verweisen auf dieselben Dateien.
