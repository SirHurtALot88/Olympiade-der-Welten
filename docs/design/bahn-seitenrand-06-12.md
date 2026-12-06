# Bahn-Chassis: Bahnfläche unter den Spielerkarten (06.12.)

## Problem

Befund aus `docs/design/sichtpruefung-06-12.md` (Zeile „Hatz, Zielbogen“): die halbtransparenten Spielerkarten der App (`.kol.l` / `.kol.r`,
Unterkante bei 1920×1080 etwa Bildschirm-y 449) lagen über dem oberen Teil von Start- und Zielbogen, über den Stationsetiketten
(„HÜRDE“, „MAUER“ …) und über den obersten ein bis zwei Bahnen. Die Bahnfläche begann bei `H*0.14` (logisch ~66 von 470).
Vorher-Bilder: `docs/design/bahn-seitenrand-06-12/vorher-*`.

## Lösung (reine Anzeige)

Dieselbe Meldung wie bei den Bühnen (`docs/design/arena-seitenleisten-05-12.md`): der Host ruft `__arena.seitenRand(l, r, ul, ur)`; die Engine
kennt damit `SEITEN_RAND_L/R` und `SEITEN_UNTEN_L/R`. Neu: `bahnOben()` (Modul `arena-engine/64-bahn-canyon-und-schritte.js`, neben `bahnY`):

- ohne Karten (0/0, Pod, Motor-Seite, Tests): `H*0.14`, bit-gleich zu vorher;
- mit Karten: `max(H*0.14, min(H*0.34, Kartenunterkante + 16))`. Die 16 lassen den Stationsetiketten (bei `oben-13`) Platz unter den Karten.

Nur die gerade Bahn wird verschoben, weil sie Breite braucht (Start links, Ziel rechts, die Karten stehen genau dort): eine seitliche Einrückung
würde die ganze Strecke um zwei Drittel Kartenbreite stauchen, die vertikale Stauchung der Bahnen kostet etwa 15 bis 18 %.

Alle Leser derselben Zahl: `bahnY(b)` (Läufer, Schwebetexte, Stationen, Etiketten) und die drei Bodenzeichner in `61-boden-kulissen.js`
(`bodenSpurtGerade` = Spurt/Hatz/HYROX/Staffel-Gerade, `bodenZeitfahren`, `zfStreckenbild`). Start-/Zielbogen, Stationskacheln, Bahnlinien,
Scheinwerferkegel, Etiketten, Feuer und Fegearm hängen an `oben` bzw. `bahnY`, rücken also mit. Der über `oben` frei gewordene Streifen zeigt den
blauen Belag der Kulisse ohne Linien (Auslauf vor den Rängen).

Nicht verschoben, weil nicht betroffen: Takeshi und Staffel im Vier-Team-Pod (Karten aus, Rand 0: `vorher-`/`nachher-takeshi-*` und `-staffel-*` sind bildgleich; Takeshi läuft als Route auf der Karte), die Staffel-Ovalbahn im Zwei-Team-Spiel (Oval steht unter den Karten frei, geprüft in der Messung 144/136 Kartenunterkante), Climbing (Wand mit Spalten statt Bahnen).

**Nichts bewegt sich in der Wertung:** `bahnOben()` liest nur die vom Host gesetzten Anzeige-Variablen, kein `rr()`, kein neues Feld an
Läufer-Objekten; der Node-Motor hat den Rand 0. Fingerabdruck gleich Soll (`--node --soll-pruefen`, vor und nach dem Merge von origin/main, GESAMT zuletzt `7149de1b9551`).

## Abnahme

- Wächter: `tests/arena-seitenrand-vertrag.test.ts` (neuer Fall „Bahn-Chassis“), `tests/engine-module-konsistent.test.ts`.
- Aufnahmen aus der echten App auf einer Kopie des Spielstands (Death Peaches, `season-2-matchday-2`), `scripts/bahn-seitenrand-aufnahmen.mjs`,
  1920×1080 und 2560×1440 vor dem Start und im Lauf, `vorher-*` (alte Engine per Routen-Austausch, `BS_ENGINE_ALT`) neben `nachher-*`
  in `docs/design/bahn-seitenrand-06-12/`. Hatz mit Format-Stempel `hatz` in der Kopie. Messwerte je Aufnahme in `*-messung.jsonl`
  (`scroll` = Fenstergröße, also kein Seitenscroll; `kolL/kolR` = Kartenrechtecke; `seitenRand` = was die Engine kennt).

## Ergebnis der Bilder

- Spurt (Hürdenlauf, `vorher-/nachher-spurt-*`) und Hatz (`vorher-/nachher-hatz-*`, Format-Stempel in der Kopie): Start- und Zielbogen, Stationsetiketten (HÜRDE … STROHBALLEN) und alle Bahnen liegen jetzt unter den Karten; bei 1920×1080 und 2560×1440 kein Seitenscroll, nichts abgeschnitten, keine Überlappung mit den Karten. Preis: die Bahnflächenhöhe schrumpft um etwa 15 %, die Figuren stehen etwas enger.
- Zeitfahren und HYROX-Halle nicht eigens aufgenommen; Zeitfahren liest über `bodenZeitfahren`/`zfStreckenbild` dieselbe Oberkante, die HYROX-Halle läuft im Hallen-Koordinatensystem und ist nicht verändert.
