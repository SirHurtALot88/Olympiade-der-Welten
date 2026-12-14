# Zeitfahren: weitere Gebiete (13.12.)

Chris, 13.12.: „Die Strecken sollten mal bergig, mal flach, mal mit Kopfstein oder Dreck sein … und dann lieber verschiedene Gebiete, da haben wir doch einige.“
Dieser Teil: **verschiedene Gebiete** (Welt, Farben, Wetter, Gefahr). Die Streckentypen (Anstieg, Abfahrt, Untergrund) baut der Thread „Strecken-Seeds stärker variieren“, hier nicht angefasst.

## Was neu ist (nur Darstellung)

Die gemalte Iso-Welt des Höllenschlunds (`arena-engine/61-09`, PR #2212: Seed-Strecke, Atlas, Brücke, Props) ist jetzt ein **Baukasten**: alles, was ein Gebiet vom anderen unterscheidet, steht als Daten in `ZFH_GEBIET` (Bilderliste, Himmel, Dunst, Weg-/Ufer-/Schlundfarben, Geröll, Brückenfarben, Lichtschein, Wetter, Gefahr). Der Generator (`zfHStreckeBauen`), Atlas, Kamera und Läuferführung sind unverändert und gelten für jedes Gebiet.

| Gebiet | Welt-Id | Karten (Kulissen) | See und Schlund-Grund | Wetter | Sturz |
|---|---|---|---|---|---|
| Höllenschlund | `hoellenschlund` | etappe-vulkan | Lava (glüht) | Funken, Asche | Lava-Sturz |
| Frostpass | `frostpass` | bergzeitfahren-alpen, etappe-pass, abfahrt-kamm | eisiges Wasser zwischen Schollen (schimmert kalt) | Schneefall | Spalten-Sturz (Gletscherspalte) |
| Wüstenpfad | `wuestenpfad` | wueste-hitze, etappe-strade-bianche | Treibsand | Sandwehen | Treibsand-Sturz |
| Moorwald | `moorwald` | etappe-mittelgebirge, huegel-weinberge | giftgrüner Sumpf (glimmt grün) | Irrlichter | Sumpf-Sturz |

Die zwei Küstenkarten und `standard` bleiben auf der Platzhalter-Welt (zeigen jetzt „Schlucht“ statt „Lava“ im Sturz-Text).

## Bild = Wertung, Fingerabdruck

- Rechnung, Zonen, Tackle, Sturz und Wertung unberührt. Der Sturz-Text („stürzt von der Brücke …“), der Regie-Titel und der Ticker-Titel lesen `zfGefahr()`; im Node-Motor (keine Kulisse, `zfSeite()` falsch) liefert sie immer die Lava, dort ändert sich kein Zeichen.
- Sichtbar bleibt alles: Regie-Halt, Spritzer am Aufschlag, Blasen, Wiedereinstieg funktionieren in jedem Gebiet; nur Farben und Wörter wechseln (Eissplitter, Sandfontäne, grünes Spritzen).

## Bilder

PixelLab (`create-image-pixen`), Skript `scripts/pixellab-zeitfahren-gebiete-13-12.py`, Protokoll `data/generated/zeitfahren-gebiete-bestellung.json`, Rohbilder `data/generated/zeitfahren-gebiete-roh/`, Zuschnitt `scripts/baue-zeitfahren-gebiete.py` → `public/sprites/welten/zf-<gebiet>/` (je Gebiet 16 Dateien: boden, weg, steg, gefahr, klippe, horizont, zentrum, tor, tafel, fünf Requisiten, zwei ruhende Zuschauer-Gruppen). Keine Figuren, keine Animationen. Herkunft in `quellen.json` je Ordner.

## Neues Gebiet anlegen

1. Bilder bestellen (Skript, ein Block `gebiet(...)`), zuschneiden (`baue-zeitfahren-gebiete.py`).
2. `ZFH_ORDNER`, `ZFH_GEBIET`-Eintrag (Farben, Wetter, Gefahr), `zfHGebietEintrag(...)` in `ZF_ISO_WELTEN`, Kulissen in `ZF_ISO_WELT_JE_KULISSE`.
3. Wächter `tests/zeitfahren-iso-welt.test.ts` (Gruppe „Gebiete“).

## QA

`window.__arena.zfIsoWelt("frostpass"|"wuestenpfad"|"moorwald"|"hoellenschlund"|null)` erzwingt ein Gebiet; `kulisseQa("<kartenid>")` wählt es über die Karte. Aufnahmen: `scripts/aufnahme-zeitfahren-iso-app.mjs --welt=<id> --kulisse=<karte>`.

## Zahlen und Rückweg

- 54 PixelLab-Bestellungen (je 1 Generation, davon 12 Nachbestellungen wegen Gitter-Look oder Rahmen), Reserve unberührt; Stand im Protokoll.
- Aufnahmen aus der echten App (1920×1080, Lauf und Sturz je Gebiet): `/mnt/project-files/zeitfahren-gebiete/`.
- Rückweg: Eintrag in `ZF_ISO_WELT_JE_KULISSE` entfernen, dann nutzt die Karte wieder die Platzhalter-Welt. Eine Wertung gibt es nicht zurückzunehmen.
- Fingerabdruck: gleich Soll (GESAMT 651201f3ecfb).
- Server-Stolperstein: neue Dateien unter `public/` liefert ein laufender Produktions-Server erst nach Neustart aus.
