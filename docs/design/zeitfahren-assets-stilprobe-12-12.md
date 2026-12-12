# Zeitfahren-Assets: Stilprobe Raster und Iso-Winkel (12.12.)

Auftrag: Stilprobe für `docs/design/iso-alle-20-konzept-12-12.md` 3.1. Chris' Vorgabe vom selben Abend (PM-Nachricht): keine irdischen Landschaften, Welten sind Dark-Fantasy-Sci-Fi (Hölle, Himmel, Raumstation, Untoten-Sumpf). Deshalb **nur Stilprobe, keine Landschafts-Sätze bestellt** (Strand/Berg/Wüste usw. entfallen bis zum Welten-Konzept).

## Verbrauch

Konto vorher 2700,05, nachher 2672,05 = **28 Generationen** (Protokoll `data/generated/zeitfahren-assets-bestellung.json`, Skript `scripts/pixellab-zeitfahren-assets-12-12.py`, Rohbilder `data/generated/zeitfahren-assets-roh/`). Davon 13 für verworfene Erd-Proben (Wiese/Weg/Sand/Pflaster 10, drei Palmen 3), 15 für die Dark-Fantasy-Proben. Zwei Bestellungen für ein Höhen-Set (`create-tiles-pro` mit `elevation`) wurden von der API abgelehnt (HTTP 422), nicht berechnet. Ein Kaktus-Auftrag wurde durch den Stopp abgebrochen, nicht berechnet.

| Auftrag | Endpunkt | Preis |
|---|---|---|
| 4 Boden-Kacheln-Typen, je 4 Varianten (16 Bilder, 48×48-Feld, Raute 48×24) | `create-tiles-pro`, `isometric`, `tile_size 48`, `tile_view_angle 30` | **10** |
| Requisit 48 bis 96 Punkte | `create-image-pixen` (`view high top-down`, `direction south`, `no_background`) | **1** |
| Requisit | `create-image-pixflux` mit `isometric` | 1 |

## Ergebnis (Prüfbogen `public/sprites/kulissen/zeitfahren/stilprobe/pruefbogen.png`)

- **Kachel 48×24 passt exakt:** Raute misst 48×24 (bbox 0,12 bis 48,36), 2:1, jede Variante 4-fach. Bodensets: Basalt mit Lavaritzen, Himmelswolken, Stationsgitter mit Cyan-Streifen, Untoten-Sumpf mit Knochen. Gleiche Pixelgröße wie die Figuren (Linienstärke 1 Punkt, Außenlinie dunkel).
- **`pixen` ist der richtige Weg für Requisiten:** Chibi, dicke Formen, dunkle Außenlinie, Dreck lesbar. `pixflux` (isometric) liefert gröbere Pixel ohne Außenlinie, passt schlechter.
- **Mängel:** `pixen` malt gern einen **Sockel** (Gras/Erde unter dem Objekt) trotz „no base“ im Prompt (Wolkensäule, Zuschauergruppe). Abhilfe vor dem Einbau: Sockel per Maske abschneiden oder Prompt ohne Wort „ground“ und mit Schlagworten „floating object cutout“. Requisiten sind detailreicher schattiert als die Figuren (3 Stufen werden überschritten) und teils zu groß (Zuschauergruppe 96 breit, Kiste 64).
- **Höhen-Baukasten:** `create-tiles-pro tileset` kennt `elevation` nur **0 bis 6 Punkte bei 48er Kacheln** (API-Meldung). Eine Meter-Stufe von 24 Punkten kommt damit nicht aus dem Tileset. Als Weg taugt der **Höhenblock als Objekt** (`probe_block`: Deckel 48×24 plus Wand 24, Basalt mit Lava, 1 Generation, sieht gut aus); Klippen-Ecken und Rampen wären weitere Objektaufträge oder Pixel-Operationen im Raster.
- Tiles-Preis Iso 48: **10 Generationen je Satz mit 16 Kacheln** (Annahme im Konzept 10 bis 20 bestätigt, unterer Wert).

## Kurzprüfung PixelLab-Neuerungen (12.12., nur lesen)

`openapi.json` abgerufen. Relevant: `create-image-pixen` (Seiten bis 768, empfohlener Standard, `view`/`direction`), `create-tiles-pro` mit `tile_feature tileset/roads/building`, `elevation` (siehe oben), `keep_terrain_from`, `target_palette`; `create-isometric-tile` (bis 64 Punkte). Unsere Skripte bleiben gültig. Beobachtung: der Download der Kachel-Bilder (`storage_urls`) lieferte einmal HTTP 503 nach bezahltem Auftrag; Download ist ein GET und wird wiederholt (Funktion `lade`/`holen`), der POST nie.

## Offen für ein vollständiges Zeitfahren

Welten-Konzept (Hölle, Himmel, Station, Sumpf usw.), je Welt Bodensatz (Pfad, Rand, Übergänge), Höhen-Baukasten (Block, Klippenecken, Rampen, Steg/Brücke), Requisiten (Startrampe, Zeitmesstor, Zwischenzeit-Tafel, Zuschauer, Fahnen, Deko), Sockel-Entfernung, Kontaktbogen je Welt.
