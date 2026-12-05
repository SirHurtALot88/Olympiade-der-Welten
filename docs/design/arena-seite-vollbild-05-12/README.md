# Arena-Seite ohne Seitenscroll (05.12.)

Messung: `scripts/arena-seite-vollbild-aufnahmen.mjs` (Spielstand-Kopie, Death Peaches, Spieltag season-2-matchday-2, Disziplinen Basketball, TDM, Spurt, Mini-DM).
Messwert `scroll` = [scrollWidth, scrollHeight, innerWidth, innerHeight]; Soll scrollHeight == innerHeight.

## Ursache
Die Vollfläche (`ArenaVollflaecheBuehne`) liegt als `position:fixed` über dem Fenster; die Seite dahinter (App-Kopf, Statuskarten, Spieltags-Panel) bleibt im Fluss und baut die Dokumenthöhe auf. `html{overflow:hidden}` verhindert nur das Scrollen, nicht die Höhe. Im laufenden TDM stand ein Block im Fluss bis 2177 px (1440er Fenster), im Mini-DM bis 1865 px (1112er Fenster). Die 1947/2221 px vom 01.12. waren auf dem heutigen main vor dem Start nicht mehr zu reproduzieren (Basketball, TDM, Spurt, Mini-DM bei 1080, 1440, 1112 = Fensterhöhe); der Überlauf tritt im laufenden TDM und im laufenden Mini-DM auf.

## Änderung
Nur CSS in `app/foundation/battle-arena/arena-hud-erlebnis.css`: solange `.oly-arena-buehne[data-voll="1"]` aktiv ist, sind html/body auf `100dvh` gekappt und die Seitenblöcke dahinter auf `max-height:100dvh; overflow:hidden`. Keine Änderung an Engine oder Wertung.

## Messwerte (scrollHeight / innerHeight)
| Fall | vorher | nachher |
|---|---|---|
| Mini-DM laufend, 1710x1112 | 1865 / 1112 | 1112 / 1112 |
| TDM laufend 2560x1440 | Fluss bis 2177 | 1440 / 1440 |
| TDM laufend 1710x1112 | Fluss bis 1817 | 1112 / 1112 |
| Basketball, Spurt, alle Viewports, bereit und laufend | = Fensterhöhe | = Fensterhöhe |

Dateien: `vorher-*`, `nachher-*`, `nachher2-*` (Bilder und `*-messung.jsonl`). Die Plakette "N" unten links ist das Next-Dev-Zeichen, kein App-Element.
