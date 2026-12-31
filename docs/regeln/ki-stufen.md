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

**Spielstand:** `seasonState.kiStufen` (`lib/resolve/ki-stufen.ts`). Ohne Feld: Blutzoll, bitgleich zu vorher. Kein Stempel je Saison: die Wahl beim neuen Spiel bzw. der Vorschlag (`naechste`), der zum Saisonwechsel gilt, wenn alle menschlichen Besitzer zugestimmt haben (`POST /api/team-settings/ki-stufe`, Einstellungen → Spielregeln). Menschen-Teams mit abgegebenen Bereichen: mindestens Blutzoll. Rückweg `OLY_KI_STUFEN=aus`.

**Nicht gebaut:** Höllenschlund, Abzeichen für Titel, Anzeige außerhalb der Einstellungen.

**Messen** (nur nach Chris' Ja): `scripts/messe-saisonlauf-echt.ts --saisons 1 --ki-stufen gemischt` mischt die Stufen je Liga; Ergebnis je Klub in `ki-stufen-<punkt>.json`.
