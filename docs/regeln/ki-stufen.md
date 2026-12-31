---
name: KI-Schwierigkeitsgrade
description: Vor Arbeit an Stufen, kiStufen, Können der KI-Manager lesen
---
# KI-Schwierigkeitsgrade (31.12.)

**Chris 31.12.** („ist ok“ zu: „Leichenschmaus“ und „Fegefeuer“ zuerst bauen, danach eine Saison zur Probe; „Höllenschlund“ später). Konzept: Claude Doc „KI-Schwierigkeitsgrade, neue Fassung“. Es ersetzt die Stufentabelle in `docs/design/ki-schwierigkeitsgrade-konzept-13-12.md`.

**Grundsatz:** Eine Stufe entscheidet besser oder schlechter. Sie bekommt nie bessere Werte, mehr Geld oder mehr Wissen. Preise, Verhandlungsgrenzen, Bluff, Tagesform und Auslandsklubs sind auf allen Stufen gleich.

| Bereich | Leichenschmaus | Blutzoll | Fegefeuer | Stelle |
|---|---|---|---|---|
| Startdraft | ohne „Draft mit Plan“ | wie heute | Plan und 35 % des Zufalls | `organic-squad/draft-adapter.ts` |
| Verträge | keine vorzeitige Verlängerung | wie heute (vorletztes Jahr) | auch schon bei 3 Restjahren | `contracts/ki-frueh-verlaengerung.ts` |
| Duelle | übersieht 25 bis 35 % | 3 bis 25 % | 3 bis 10 % | `ai/spieltags-lage.ts` |
| Transfers | plant nur, was heute geht | wie heute | alle planen bis zum Sommer | `ai/manager-planung.ts` |
| Training | folgt der Lage zu 25 bis 50 % | 45 bis 90 % | 75 bis 90 % | `ai/ki-training-lage.ts` |
| Zurufe (Zeitfahren) | 55 % daneben | 40 % | 25 % | `resolve/ki-stufen-zuruf.ts`, Motor 61-12b |

Zahlen: `lib/ai/ki-stufe-werte.ts` (`KI_STUFE_WERTE`), Startwerte. **Charakter und Können sind abseits von Blutzoll getrennt:** die Risikofreude wirkt dort nicht auf diese Werte, gute und schlechte Manager bleiben über einen festen Ausschlag je Sportchef.

**Spielstand:** `seasonState.kiStufen` (`lib/resolve/ki-stufen.ts`). Ohne Feld: Blutzoll, bitgleich zu vorher. Kein Stempel je Saison: die Wahl beim neuen Spiel oder jederzeit in Einstellungen → Spielregeln (`POST /api/team-settings/ki-stufe`). Sie gilt **ab sofort** (Chris 31.12.: nachträglich einschaltbar), bei mehreren Managern erst, wenn alle zugestimmt haben (bis dahin `naechste`). Im laufenden Spiel wirkt nur nicht mehr, was schon geschehen ist (Startdraft, gebuchte Spieltage). Menschen-Teams mit abgegebenen Bereichen: mindestens Blutzoll. Rückweg `OLY_KI_STUFEN=aus`.

**Nicht gebaut:** Höllenschlund, Abzeichen für Titel, Anzeige außerhalb der Einstellungen.

**Messen** (nur nach Chris' Ja): `scripts/messe-saisonlauf-echt.ts --saisons 1 --ki-stufen gemischt` mischt die Stufen je Liga; Ergebnis je Klub in `ki-stufen-<punkt>.json`.

## Probe-Saison 31.12. (eine Saison, ein Seed, 39 KI-Klubs gemischt, je Stufe 12 bis 14)

| Stufe | Top-6-Stärke nach Draft | Top-6-Stärke Saisonende | Punkte | Endplatz (1 bis 20) |
|---|---|---|---|---|
| Leichenschmaus | 44,0 | 43,9 | 47,0 | 10,8 |
| Blutzoll | 46,1 | 46,2 | 49,4 | 10,4 |
| Fegefeuer | 48,3 | 48,4 | 48,3 | 10,3 |

- Der Draft trennt die Stufen klar (rund 2 Stärkepunkte je Schritt).
- In der Tabelle der ersten Saison kommt das **nicht** an (Ziel waren rund zwei Plätze je Schritt). In Liga 1 landete Leichenschmaus im Schnitt sogar vorn (9,1 gegen 12,0 und 10,5). Sechs bis sieben Klubs je Zelle und ein Seed: Zufall nicht ausschließbar.
- Verträge wirken erst ab Saison 2 und sind nicht gemessen.
- Offen: warum die stärkeren Kader nicht mehr Punkte holen. Vor dem Scharfstellen nachgehen.
