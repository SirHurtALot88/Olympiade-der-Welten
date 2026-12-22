# Auf-/Abstiegs-Playoff (Scheibe AUF1, 19.12.)

Stempel `seasonState.aufstiegPlayoff` (`lib/resolve/aufstieg-playoff.ts`, `aufstiegPlayoffFuer(gameState)`), Rückweg `OLY_AUFSTIEG_PLAYOFF=alt` (nur Server, compose + `deploy/hetzner/.env`). **Standard ist `neu`** (seit 22.12.); `OLY_AUFSTIEG_PLAYOFF=alt` kehrt zum Tausch von je 3 zurück. Nur Battle-Modus (nur dort gibt es den Liga-Split). Neues Spiel: ab Saison 1, laufender Spielstand: **ab dem nächsten Saisonwechsel** (`neuErstAbSaisonwechsel`), nie mitten in der Saison. Der Auf-/Abstieg einer Saison liest den Stempel dieser Saison.

**Chris (18.12. 23:42, Konzept `transferwelt/gesamtkonzept.md` Abschnitt 11e):** „ein kleines Playoff-Element um Aufstieg und Abstieg, damit am Ende der Saison Spannung drin ist“.

## Regel „neu“ (2 Ligen à N Teams, im Spiel 2 × 20)
- **Fest:** Liga 2 Platz 1 und 2 steigen auf, Liga 1 Platz N-1 und N (19, 20) steigen ab.
- **Playoff:** Liga 1 Platz N-3 (17) gegen Liga 2 Platz 4 und Liga 1 Platz N-2 (18) gegen Liga 2 Platz 3. Der Sieger spielt in der nächsten Saison in Liga 1, der Verlierer in Liga 2. Die Ligen bleiben je N Teams.
- **Best of 3 mit ausgelosten Disziplinen:** je Duell drei eigene Disziplinen, ausgelost aus den 20 (`losePlayoffDisziplinen`, fester Hash aus Saison und Disziplin, kein `Math.random`). Zwei Siege entscheiden. Gelost wird nur aus Disziplinen, die zwei Teams in der Arena gegeneinander spielen (ohne Mini-DM und Battlefield; ohne Zeitfahren, weil die Arena dort andere Punkte zeigt als gerechnet werden, Stand 22.12.). Auch Disziplinen, die am Spieltag zu viert laufen (Staffel, Takeshi), sind im Playoff ein Duell. **Nur noch als Notweg** (wenn die Arena-Rechnung beim Saisonwechsel scheitert) entscheidet die Kaderstärke in dieser Disziplin (Ø der besten sechs Eignungswerte, Verletzte zählen nicht, dieselbe Rechnung wie `transfermarkt-kaderstaerke.ts`), Siegchance `1 / (1 + e^(-d / 6))`, der Wurf kommt aus einem festen Hash (Saison, beide Teams, Spielnummer). Jede Neuberechnung liefert dasselbe Ergebnis. Zahlen sind **Startwerte, nicht gemessen**.
- **Arena (22.12., Teil 2):** jedes Spiel rechnet dieselbe Engine wie ein Spieltag (`lib/season/playoff-arena.ts`, Node-Runner). Aufstellung wie am Spieltag (siehe unten); Verletzte fehlen, außer ein Team hätte dann keine sechs, neue Verletzungen gibt es im Playoff nicht (Anzeige 0 %); wer im Duell schon gespielt hat, ist je Einsatz 5 % schwächer. Unentschieden zählt für keinen, Gleichstand nach drei Spielen gewinnt das Liga-1-Team (`lib/season/playoff-serie.ts`). Keine PP, Punkte oder Preisgelder, die Tabelle bleibt unberührt.
- **Ablauf:** mit dem Buchen des **letzten Spieltags** stehen Paarungen und Disziplinen im Spielstand (`seasonState.playoffSerie`). Spiele rechnet `POST /api/season/playoff` über „Weiter“ oder per Knopf im Saisonstand (das eigene Duell nur durch ein beteiligtes Team); offene Spiele rechnet der Saisonwechsel selbst, niemand wird abgewartet. Sind beide Duelle entschieden, steht `seasonState.aufstiegPlayoffErgebnis`, das der Saisonwechsel bucht (`applyLeagueMovementOnce`, Cockpit-Lauf und Saisonende-Seite). Die Ansicht spielt die gespeicherten Eingaben ab (gezeigt = gebucht). Dafür gehen Arena-Rechnung und Ansicht dieselben Mutatoren mit, und die Ansicht zeigt kein Vierer-Rennen (`spieltag.ohnePods`). Am 22.12. für die 17 auslosbaren Disziplinen in der App gegengeprüft.

### Das Playoff ist ein Extra-Spieltag (22.12.)
Chris: „ja im endeffekt ist das nichts andferes als ein extra spieltag“.
- **Weg:** Nach Spieltag 20 führt „Weiter“ ins Playoff (`lib/season/playoff-lage.ts`): Einsatzliste, Arena, Ergebnis, erst dann „Saison abschließen“. Dazu eine Meldung unter „Handeln“ im Postfach. Wer in keinem Duell steht, bekommt nur „Weiter: Playoff-Ergebnis“; die KI-Duelle werden dabei gerechnet.
- **Aufstellung:** die normale Einsatzliste mit Formkarten und Kapitän. Sie kennt zwei Disziplinen, darum zwei Runden: erst Spiel 1 und 2, das Entscheidungsspiel nur bei 1:1 und dann mit eigener Aufstellung. KI-Teams und delegierte Teams stellt die KI wie an jedem Spieltag auf (mit Karten und Kapitän).
- **Spieltag nur in einer Kopie:** `playoffSicht` (`lib/season/playoff-spielstand.ts`) hängt `…-playoff-<duell>-r<runde>` an eine Kopie des Spielstands; diese Kopie wird nie gespeichert. Gespeichert werden nur die Aufstellungen und Kartenpläne mit dieser Kennung.
- **Mehrspieler:** fehlt die Aufstellung eines anderen Menschen, wartet „Weiter“. Der Saisonwechsel wartet nie, er rechnet Fehlendes mit der KI.
- **Kein Geld:** keine Gehälter, keine Sponsorbuchung, keine Zuschauereinnahmen (dafür wäre ein eigener Buchungsweg nötig).

- „alt“ = bisheriger einfacher Tausch von je `RELEGATION_COUNT` = 3 Teams.

**Chris (22.12.):** „playoffs -> ja wie machst du die pairings?“ und „bitte playoffs wenn du sie einbindest auch in der arena sichtbar machen“. Darum in zwei Schritten: erst Anzeige und feste Plätze (Regel noch aus), dann die Arena-Duelle mit dem Einschalten.

## Anzeige
- **Saisonstand** (`SeasonStandingsModern`): Zone `playoff` (blau) neben Aufstieg/Abstieg, Marke „Playoff“ am Saisonende, Legende mit den Plätzen, Trennlinie unter dem letzten sicheren Platz, Lage-Sätze, Rangverlauf-Streifen und ein Block mit den Paarungen (vor dem Saisonende nach heutigem Stand) bzw. den Ergebnissen (`SaisonstandPlayoff.tsx`, auch für archivierte Saisons). Ab dem letzten Spieltag je Duell die drei Disziplinen mit Ergebnis, „Spiel n in der Arena“, „ansehen“ und das Ergebnisbild mit Auf-, Absteigern und Geretteten (`PlayoffArena.tsx`). Quelle der Regel: `saisonstandPlayoff(...)` aus `lib/season/playoff-anzeige.ts`.
- **Startseite**, **Saisonende-Feier** (Fazit, Rückblick mit den Duellen), **Historie**, **Ewige Tabelle**, **Titelrennen** und die Arena-Stimmung (`lib/arena/arena-stand.ts`) zählen unter „neu“ mit denselben Plätzen.
- **Sponsor-Ligaleiter** (±6 C × Gehaltsfaktor): zählt unter „neu“ dieselben vier Plätze (Liga 2 Platz 1 bis 4, Liga 1 Platz 17 bis 20), sonst drei (`sponsorZonenRaengeFuer`). Über alle Teams bleibt die Summe gleich; nicht im Wirtschafts-Benchmark gemessen.
- **Postfach** (`lib/foundation/inbox-aufstieg-playoff.ts`, aus dem Protokoll abgeleitet): jedes menschliche Team, das in einem Duell stand oder fest auf-/absteigt, bekommt eine Meldung mit Ergebnis (Best-of-3-Stand, Disziplinen, Folge). Sie steht im Saisonwechsel und in den ersten zwei gewerteten Spieltagen der neuen Saison.

## Noch nicht gebaut / bewusst offen
- Offen: Zuschauereinnahmen, Preisgeld oder Ruf-Wirkung. Die Schnellläufe ohne Oberfläche (`applyPreSeasonNextSeasonSetupLightweight`: Simulation, Debug) nutzen den Notweg.
- Keine Messung der Liga-Wirkung (Messläufe nur nach Chris' Ja).
