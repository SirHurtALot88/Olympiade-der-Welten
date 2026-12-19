# Auf-/Abstiegs-Playoff (Scheibe AUF1, 19.12.)

Stempel `seasonState.aufstiegPlayoff` (`lib/resolve/aufstieg-playoff.ts`, `aufstiegPlayoffFuer(gameState)`), Rückweg `OLY_AUFSTIEG_PLAYOFF=alt` (nur Server, compose + `deploy/hetzner/.env`). **Standard ist `alt`**: die neue Regel gilt erst, wenn der Server `OLY_AUFSTIEG_PLAYOFF=neu` setzt. Nur Battle-Modus (nur dort gibt es den Liga-Split). Neues Spiel: ab Saison 1, laufender Spielstand: **ab dem nächsten Saisonwechsel** (`neuErstAbSaisonwechsel`), nie mitten in der Saison. Der Auf-/Abstieg einer Saison liest den Stempel dieser Saison.

**Chris (18.12. 23:42, Konzept `transferwelt/gesamtkonzept.md` Abschnitt 11e):** „ein kleines Playoff-Element um Aufstieg und Abstieg, damit am Ende der Saison Spannung drin ist“.

## Regel „neu“ (2 Ligen à N Teams, im Spiel 2 × 20)
- **Fest:** Liga 2 Platz 1 und 2 steigen auf, Liga 1 Platz N-1 und N (19, 20) steigen ab.
- **Playoff:** Liga 1 Platz N-3 (17) gegen Liga 2 Platz 4 und Liga 1 Platz N-2 (18) gegen Liga 2 Platz 3. Der Sieger spielt in der nächsten Saison in Liga 1, der Verlierer in Liga 2. Die Ligen bleiben je N Teams.
- **Best of 3 mit ausgelosten Disziplinen:** je Duell drei eigene Disziplinen, ausgelost aus den 20 (`losePlayoffDisziplinen`, fester Hash aus Saison und Disziplin, kein `Math.random`). Zwei Siege entscheiden. Jede Disziplin entscheidet die Kaderstärke in dieser Disziplin (Ø der besten sechs Eignungswerte, Verletzte zählen nicht, dieselbe Rechnung wie `transfermarkt-kaderstaerke.ts`), Siegchance `1 / (1 + e^(-d / 6))`, der Wurf kommt aus einem festen Hash (Saison, beide Teams, Spielnummer). Jede Neuberechnung liefert dasselbe Ergebnis. Zahlen sind **Startwerte, nicht gemessen**.
- **Schnell-Wertung für alle Duelle** in dieser Scheibe, auch mit menschlichen Teams (Arena-Variante für Duelle mit Menschen und die eigentliche Schnell-Wertung nach Konzept 11c kommen später).
- **Zeitpunkt:** im Saisonwechsel, vor dem Transferfenster, im selben Schritt wie bisher (`applyLeagueMovementOnce`, beide Wege: Cockpit-Lauf und Saisonende-Seite). Einmal je Saison (Idempotenz-Log). Das Protokoll steht in `leagueMovementLogs[].playoff` (nur IDs und Ränge).
- „alt“ = bisheriger einfacher Tausch von je `RELEGATION_COUNT` = 3 Teams.

## Anzeige
- **Saisonstand** (`SeasonStandingsModern`): Zone `playoff` (blau) neben Aufstieg/Abstieg, Marke „Playoff“ am Saisonende, Legende mit den Plätzen, Trennlinie unter dem letzten sicheren Platz. Quelle der Regel: Prop `aufstiegPlayoff` aus `aufstiegPlayoffFuer(gameState)`; `bestimmeZone(..., mitPlayoff)` in `lib/season/saisonstand-modern-logik.ts`.
- **Postfach** (`lib/foundation/inbox-aufstieg-playoff.ts`, aus dem Protokoll abgeleitet): jedes menschliche Team, das in einem Duell stand oder fest auf-/absteigt, bekommt eine Meldung mit Ergebnis (Best-of-3-Stand, Disziplinen, Folge). Sie steht im Saisonwechsel und in den ersten zwei gewerteten Spieltagen der neuen Saison.

## Noch nicht gebaut / bewusst offen
- Anzeigen, die noch die alte Zählung (3 Plätze) zeigen: Startseite (`startseite-modern.ts`), `HomeModern`-Legende, Saisonende-Feier, Historie-Zeile, Titelrennen (`title-race.ts`), „Lage“-Sätze im Saisonstand („Zur Rettung“, „Zum Aufstieg“) und Rangverlauf-Streifen. Sie lesen `RELEGATION_COUNT`; unter „neu“ weichen sie ab, bis eine Folge-Scheibe sie auf `playoffPlaetze` stellt.
- Die KI-Rechnung `lib/arena/arena-stand.ts` (Aufstiegs-/Abstiegsdruck) und die Sponsor-Ligaleiter zählen weiter mit 3 Plätzen.
- Arena-Duell für menschliche Teams, Ausfälle (Verletzte zählen schon nicht), Preisgeld oder Ruf-Wirkung des Playoffs: nicht Teil von AUF1. Die Klauseln Abstiegsklausel/Aufstiegsprämie (V6) setzen AUF1 voraus.
- Keine Messung der Liga-Wirkung (Messläufe nur nach Chris' Ja).
