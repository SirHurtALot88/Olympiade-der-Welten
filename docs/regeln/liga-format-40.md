# Liga-Format 40 Teams (2 × 20)

Chris, 18.12.: Neue Spiele starten mit **40 Teams** (2 Ligen zu je 20), der Draft läuft für alle 40, die Große Staffel hat 20 Läufer. „16 Teams“ darf nirgends mehr als feste Zahl stehen.

## Regel

- **Der Stempel ist die Teamzahl im Spielstand.** Jeder Rechenweg liest Ligagröße und Teamzahl aus dem Spielstand (`ligaGroesseFuer`, `teamAnzahlFuer`, `rangraumFuer` in `lib/season/league-split.ts`), nie aus einer Prozessvariable. Laufende 32-Team-Spielstände (z. B. CF1) bleiben unberührt.
- **Schalter `OLY_LIGA_FORMAT`** entscheidet nur, welche Teamliste ein NEUES Spiel bekommt: `40`/`an`/`neu` = 40 Teams, leer/`alt`/`aus` = 32 Teams (Rückweg). Im Code ist 32 der Standard; `deploy/hetzner/docker-compose.yml` setzt `:-40`. Nur Server (compose + `deploy/hetzner/.env`).
- Code und Tabelle: `lib/season/liga-format.ts` (`LIGA_40_TABELLE`: Liga, Startkasse, abgeleitetes Budget je Team; Quelle Chris' xlsx, Blatt „Übersicht“, Spalten „Liga nachher“ und „Startkasse nachher“).
- **Liga-Zuordnung (Chris/PM 19.12.):** Die 32 Bestandsteams behalten ihre bisherige Liga (nicht die xlsx-Spalte „Liga nachher“); die Tabelle gilt nur für die 8 neuen Teams: Liga 1 L-D, W-D, C-D, C-K, Liga 2 H-T, P-I, L-B, S-E. Test `tests/liga-format-40.test.ts` vergleicht mit der Zuordnung des 32er-Spiels.
- **Budget aus der Startkasse** (Chris: „nur noch auf Startkasse verweisen, alles andere ist alt“): Startkasse = Budget + Staffel-Zuschlag (`20 + 2 × (40 − Platz)`, `lib/resolve/startbudget-staffel.ts`) + Kader-Zuschlag 40; Platz = Rang nach Startkasse. Daraus wird `team.budget` abgeleitet, die Kasse im neuen Spiel ist genau die Startkasse. Die Geld-Haltungs-Änderungen der xlsx sind NICHT übernommen.
- Profile der 8 neuen Teams: `team-profile-vorschlag.json` (Klassen, Eigenschaften, Gesinnung noch nicht in einer Passungstabelle; Typ F/C offen).
- Draft (`lib/draft/*`) und Spielplan (`season-fixture-schedule.ts`, `mini-dm-pod-schedule.ts`) sind teamzahl-neutral; 20 Teams = 19 Runden, doppelte Runde bei mehr Spieltagen.
- Große Staffel mit 20 Läufern und 20er-Leiter: `lib/standings/punkte-format.ts` (`STAFFEL_GROSS_GROESSEN`), Engine 84-xx (eigener PR).

Tests: `tests/liga-format-40.test.ts`, `tests/liga-draft-40.test.ts`.

## Große Staffel und Texte (PR2, 18.12.)

- Die Staffel-Engine (84-xx) lief schon mit 2 bis 20 Läufern; im 40er-Spiel bildet `getPodsForMatchday` bei Stempel `staffelFormat` = gross je Liga einen Pod mit 20 Teams (nachgemessen: zwei Pods à 20 an `matchday-4` und `matchday-15`). Wertung unverändert, Fingerabdruck GESAMT gleich Soll.
- Rangturm (84-04): Trennlinien an den Bilanz-Grenzen (16 Teams Viertel, 20 Teams 8/4/4/4), Tooltip-Satz aus `staffelGrossBilanz`; TS-Gegenstücke `staffelLeiterSpanne` und `staffelBilanzText` in `lib/standings/punkte-format.ts` (Legende Saisonstand-Matrix, Hinweis im Arena-Host).
- Neues-Spiel-Regelstand „Battle Mode, 2 × N Klubs“ aus dem Spielstand. Warteraum (Online): `onlineRoomTeamIds()` (32, mit `OLY_LIGA_FORMAT=40` plus die acht neuen), die Seite nimmt die Teams aus der Vorschau des Servers und die Besitzliste.
- Nachweis Draft: `tests/liga-draft-40.test.ts` (40 Sitze, Reihenfolge deckt 40 Teams ab); Bild der Draft-Seite mit Kette aller 40 in `/mnt/project-files/seitencheck-40/draft/`.

## Prüfung 20.12. (Chris: „wieder nur 16 Teams, alte Werte?“)

- **Ursache der 32 im Bild:** Der Code-Standard ist 32, nur der Server setzt `OLY_LIGA_FORMAT=40` (compose `:-40`). Eine Aufnahme aus der Cloud oder ein lokaler `npm run dev` ohne den Schalter zeigt deshalb „Liga 1 16/16“ und die alten Startkassen (M-M 447 statt 442). **Jede Aufnahme von „Neues Spiel“, Draft oder Teamlisten braucht `OLY_LIGA_FORMAT=40`** (zusätzlich `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0`). Der Server selbst ist richtig: der aktive Live-Stand hat 40 Teams, Test `tests/liga-format-40.test.ts` sichert den compose-Standard.
- **Soll-Zustand geprüft:** Liga 1 = bisherige 16 plus L-D, W-D, C-D, C-K; Liga 2 = bisherige 16 plus H-T, P-I, L-B, S-E (Chris' Liste, im Test). Startkassen und Budgets der 40 stimmen Zeile für Zeile mit der xlsx (Spalte „Startkasse nachher“) überein. Bild: `/mnt/project-files/abnahme/neues-spiel-40-20-12/`.
- **Offen 1, Live-Stand „CF new“ (angelegt 19.12. 09:46):** hat noch die alte, falsche Zuordnung: W-L, T-T, V-D in Liga 2 und R-C, S-C, B-B in Liga 1 (xlsx-Spalte „Liga nachher“). Neue Spiele sind richtig. Den Stand nicht von Hand ändern; entweder neues Spiel starten oder Chris entscheidet über eine Reparatur.
- **Offen 2, Stadiongrößen:** `data/source/team-arena-start.json` (Stadion, Fanbasis, Feld `liga`) folgt derselben alten Spalte: R-C (8.000 Plätze, 400 Logen), S-C und B-B (je 7.000) haben Liga-1-Stadien, spielen aber in Liga 2; W-L (4.500), T-T (6.500), V-D (4.000) haben Liga-2-Stadien, spielen aber in Liga 1. Der Wächter `tests/arena-start-tabelle.test.ts` prüft gegen das Feld `liga` der Datei, nicht gegen die echte Liga. Chris entscheidet, ob die Stadien so bleiben (Story) oder angepasst werden.

