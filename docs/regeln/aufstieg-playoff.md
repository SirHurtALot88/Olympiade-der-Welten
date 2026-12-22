# Auf-/Abstiegs-Playoff (Scheibe AUF1, 19.12.)

Stempel `seasonState.aufstiegPlayoff` (`lib/resolve/aufstieg-playoff.ts`, `aufstiegPlayoffFuer(gameState)`), Rückweg `OLY_AUFSTIEG_PLAYOFF=alt` (nur Server, compose + `deploy/hetzner/.env`). **Standard ist `alt`**: die neue Regel gilt erst, wenn der Server `OLY_AUFSTIEG_PLAYOFF=neu` setzt. Nur Battle-Modus (nur dort gibt es den Liga-Split). Neues Spiel: ab Saison 1, laufender Spielstand: **ab dem nächsten Saisonwechsel** (`neuErstAbSaisonwechsel`), nie mitten in der Saison. Der Auf-/Abstieg einer Saison liest den Stempel dieser Saison.

**Chris (18.12. 23:42, Konzept `transferwelt/gesamtkonzept.md` Abschnitt 11e):** „ein kleines Playoff-Element um Aufstieg und Abstieg, damit am Ende der Saison Spannung drin ist“.

## Regel „neu“ (2 Ligen à N Teams, im Spiel 2 × 20)
- **Fest:** Liga 2 Platz 1 und 2 steigen auf, Liga 1 Platz N-1 und N (19, 20) steigen ab.
- **Playoff:** Liga 1 Platz N-3 (17) gegen Liga 2 Platz 4 und Liga 1 Platz N-2 (18) gegen Liga 2 Platz 3. Der Sieger spielt in der nächsten Saison in Liga 1, der Verlierer in Liga 2. Die Ligen bleiben je N Teams.
- **Best of 3 mit ausgelosten Disziplinen:** je Duell drei eigene Disziplinen, ausgelost aus den 20 (`losePlayoffDisziplinen`, fester Hash aus Saison und Disziplin, kein `Math.random`). Zwei Siege entscheiden. Jede Disziplin entscheidet die Kaderstärke in dieser Disziplin (Ø der besten sechs Eignungswerte, Verletzte zählen nicht, dieselbe Rechnung wie `transfermarkt-kaderstaerke.ts`), Siegchance `1 / (1 + e^(-d / 6))`, der Wurf kommt aus einem festen Hash (Saison, beide Teams, Spielnummer). Jede Neuberechnung liefert dasselbe Ergebnis. Zahlen sind **Startwerte, nicht gemessen**.
- **Schnell-Wertung für alle Duelle** in dieser Scheibe, auch mit menschlichen Teams (Arena-Variante für Duelle mit Menschen und die eigentliche Schnell-Wertung nach Konzept 11c kommen später).
- **Zeitpunkt:** die Duelle werden mit dem Buchen der Tabelle am **letzten Spieltag festgeschrieben** (`seasonState.aufstiegPlayoffErgebnis`, `schreibePlayoffErgebnisFest`). Der Wechsel selbst bleibt im Saisonwechsel (`applyLeagueMovementOnce`, beide Wege: Cockpit-Lauf und Saisonende-Seite) und bucht genau das Festgeschriebene, auch wenn sich Kader danach ändern. Einmal je Saison (Idempotenz-Log). Das Protokoll steht in `leagueMovementLogs[].playoff`.
- **Gezeigt = gebucht:** jede Anzeige liest `playoffErgebnisFuer` bzw. `aufAbErgebnis`/`aufAbGrenzen` aus `lib/season/auf-abstieg.ts` (eine Quelle).
- „alt“ = bisheriger einfacher Tausch von je `RELEGATION_COUNT` = 3 Teams.

**Chris (22.12.):** „playoffs -> ja wie machst du die pairings?“ und „bitte playoffs wenn du sie einbindest auch in der arena sichtbar machen“. Darum in zwei Schritten: erst Anzeige und feste Plätze (Regel noch aus), dann die Arena-Duelle mit dem Einschalten.

## Anzeige
- **Saisonstand** (`SeasonStandingsModern`): Zone `playoff` (blau) neben Aufstieg/Abstieg, Marke „Playoff“ am Saisonende, Legende mit den Plätzen, Trennlinie unter dem letzten sicheren Platz, Lage-Sätze, Rangverlauf-Streifen und ein Block mit den Paarungen (vor dem Saisonende nach heutigem Stand) bzw. den Ergebnissen (`SaisonstandPlayoff.tsx`, auch für archivierte Saisons). Quelle der Regel: `saisonstandPlayoff(...)` aus `lib/season/playoff-anzeige.ts`.
- **Startseite**, **Saisonende-Feier** (Fazit, Rückblick mit den Duellen), **Historie**, **Ewige Tabelle**, **Titelrennen** und die Arena-Stimmung (`lib/arena/arena-stand.ts`) zählen unter „neu“ mit denselben Plätzen.
- **Postfach** (`lib/foundation/inbox-aufstieg-playoff.ts`, aus dem Protokoll abgeleitet): jedes menschliche Team, das in einem Duell stand oder fest auf-/absteigt, bekommt eine Meldung mit Ergebnis (Best-of-3-Stand, Disziplinen, Folge). Sie steht im Saisonwechsel und in den ersten zwei gewerteten Spieltagen der neuen Saison.

## Noch nicht gebaut / bewusst offen
- Die Sponsor-Ligaleiter (`SPONSOR_ZONE_*_RANKS = 3`) zählt weiter mit 3 Plätzen: Wirtschaft, erwartete Wechsler 2 + 2 × 0,5 = 3.
- Arena-Duell für menschliche Teams (Folge-PR), Ausfälle (Verletzte zählen schon nicht), Preisgeld oder Ruf-Wirkung des Playoffs: nicht Teil von AUF1. Die Klauseln Abstiegsklausel/Aufstiegsprämie (V6) setzen AUF1 voraus.
- Keine Messung der Liga-Wirkung (Messläufe nur nach Chris' Ja).
