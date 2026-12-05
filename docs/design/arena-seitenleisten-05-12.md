# Arena: Bühnen-Anzeige unter den Spielerkarten (05.12.)

## Problem

In der App liegen links und rechts halbtransparente Spielerkarten (`.kol.l` / `.kol.r`) über der Engine-Leinwand. Die Engine
zeichnete ihre Seitenblöcke ganz außen, also unter diese Karten: Standzeit- und HP-Balken, "PEINIGT"/"HÄLT AUS", Tafeln
schienen durch und waren verdeckt. Vorher-Bilder: `docs/design/dauer-breaking-ispy-01-12/app-breaking-*.jpg`.

## Lösung (reine Anzeige)

- **Host** (`app/foundation/battle-arena/ArenaHudErlebnis.tsx`, 250-ms-`tick()`): misst die beiden Kartenspalten und meldet über
  `__arena.seitenRand(l, r, ul, ur)` in **logischen Leinwand-Pixeln** (Leinwand 1240 breit) die Breite je Seite (+6) und die
  Unterkante des Kartenstapels je Seite (auf 8 aufgerundet, damit nichts bei jeder Kartenhöhe wackelt). Karten aus, Pod oder
  keine Leinwand: 0/0/0/0.
- **Engine** (`arena-engine/40-buehne-chassis.js`): modulweite `SEITEN_RAND_L/R` und `SEITEN_UNTEN_L/R`, gesetzt von der Sonde
  (`90-sonden-protokoll-export.js`). Nie in `rr()`, nie in der Wertung; der Node-Motor hat den Rand 0, der Fingerabdruck bleibt gleich.
- **Regel für die Zeichner:** was unter den Karten liegt, rückt nach innen (Breite) oder, wo innen kein Platz ist, unter die
  Kartenunterkante. Figuren in der Mitte und Hintergründe bleiben.

## Mitgezogene Bühnen

| Bühne | Was | Wie |
|---|---|---|
| Breaking Gauntlet | Seitentafeln, Ketten, HP-Balken, Standzeit-Text | nach innen (`SEITEN_RAND_L/R`) |
| Breaking Tag-Team | Kopf, Mitte, Bank | nach innen, Namen kürzen sich mit der Kartenbreite |
| Gewichtheben | Anzeigetafel rechts (Übung, Versuch, kg, Uhr) | unter die Kartenunterkante |
| Eiskunstlauf | Zwischenstand links, Wiederholungs-PIP rechts | unter die Kartenunterkante |
| Showcase | Top-3-Tafel links, Applaus-Meter rechts | unter die Kartenunterkante |
| Wettessen | Menü-Plakette links | unter die Kartenunterkante |

Geprüft, ohne Änderung nötig: Fechten (Bahn und Tafel liegen unter den Karten frei, 1920 und 2560), Tennis, Speed-Schach, I-Spy;
Stichproben Basketball und Spurt (Feld- und Bahnchassis, keine Seitenblöcke unter den Karten).

## Abnahme

Aufnahmen aus der echten App auf einer Kopie des aktuellen Spielstands (Death Peaches, Spieltag `season-2-matchday-2`), Bilder unter
`docs/design/arena-seitenleisten-05-12/`. Wächter: `tests/arena-seitenrand-vertrag.test.ts` (Quelltext-Vertrag) und
`tests/engine-module-konsistent.test.ts`.
