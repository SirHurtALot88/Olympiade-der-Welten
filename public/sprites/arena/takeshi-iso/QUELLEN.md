# Takeshi-Iso-Bilder (Quellen)

Alle Bilder PixelLab (`create-image-pixflux`, Iso, freigestellt), Originalpixel, nur auf die Alpha-Box zugeschnitten (Rand > 4 px). Fußpunkt `fussX/fussY` in `index.json` = Mitte der Unterkante der Alpha-Box.

## Übernommen aus Welle 1 bis 3 (15.12., `docs/design/takeshi-welle1-15-12.md`)
Quelle `/mnt/project-files/takeshi-assets/`: bogen (t_bogen), startgatter (t_startgatter_ohne_boden), zielband (t_zielband_iso), wegweiser (t_wegweiser), tuerenwand (t_tuerenwand), fegearm (t_fegearm), kanone (t_kanone), schlamm (t_schlamm), wippe (t_wippe_ohne_schatten), bank (t_bank), pappwand (t_pappwand_iso_zugeschnitten), dornen (t_dornen2), band (t_band), platten (t_platten2_bereinigt), raetseltor (t_raetseltor_zugeschnitten). Verworfen und nicht übernommen: t_dornen, t_platten, t_startgatter2.

## Probe Burgmauer (18.12., 3 Generationen)
Skript `scripts/pixellab-takeshi-mauer-18-12.py`, Rohbilder `data/generated/takeshi-mauer-roh/`, Protokoll `data/generated/takeshi-mauer-bestellung.json`.
- `mauer` (t_mauer, Saat 18601): Burgmauer mit Zinnen, saubere Iso-Achse; kommt mit zwei Eck-Türmchen an den Enden (Mittelstück ca. 4 m).
- `seil` (t_seil, Saat 18602): Kletterseil mit Eisenhaken oben, Knoten und Quaste unten.
- `podest` (t_podest, Saat 18603): niedriges Steinpodest, Helferstand.

## Probe Torwächter (19.12., 2 Generationen)
Skript `scripts/pixellab-takeshi-waechter-19-12.py`, Rohbilder `data/generated/takeshi-waechter-roh/`, Protokoll `data/generated/takeshi-waechter-bestellung.json`.
- `waechter` (aus `t_waechter2`, Saat 19702): Troll-Wächter mit Hellebarde; die dünne Steinplatte unter den Füßen wurde per Farbmaske entfernt, freigestellt auf 76 x 101 px. `t_waechter` (Saat 19701, Wächter mit Sanduhrpfosten) hatte eine Bodenplatte und wird nicht benutzt.
