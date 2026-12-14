# Zeitfahren: Tor, Tafel, Zentrum ohne Sockel (14.12.)

Chris, 14.12.: Start-/Ziel-Tor, Zwischenzeit-Tafel und Zentrum (Wahrzeichen) stehen noch auf Sockeln und wirken aufgesetzt. Neu: freigestellte Iso-Bilder wie die Requisiten in `zeitfahren-requisiten-14-12.md`, gleiche Lehren (pixflux, `isometric=true`, `view low top-down`, ein Gegenstand je Bild, nur positive Beschreibung, Stil „grimy, dark fantasy, gritty“).
Nur Bilder, Bestell- und Bauskript. Der Einbau in die Welt (`arena-engine/61-09`, `ZFH_GEBIET.<gebiet>.tor|tafel|zentrum`) ist ein eigener Auftrag.

- Bestellung: `flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-zeitfahren-tor-tafel-zentrum-14-12.py bestelle <name>` (ein Name = ein POST; Protokoll `data/generated/zeitfahren-tor-bestellung.json`, Rohbilder `data/generated/zeitfahren-tor-roh/`). Eigene Obergrenze 40 Generationen.
- Bau: `python3 -I scripts/baue-zeitfahren-tor-tafel-zentrum.py <gebiet> [--bogen]` nach `public/sprites/welten/zf-tor/<gebiet>/` (`tor.png`, `tafel.png`, `zentrum.png`, je mit `_schatten.png`, `index.json`, `quellen.json`). Schnitt von Platte und Schneefleck über `PLATTE` (Farbe ab Höhenanteil, dünne Reste öffnen) und `WEG` (Rechtecke), keine Neubestellung nötig.
- Kontaktbogen auf dem echten Boden: `/mnt/project-files/tor-tafel-zentrum/<gebiet>.jpg`.

## Stand

| Gebiet | Tor | Tafel | Zentrum |
|---|---|---|---|
| Frostpass | Tor: `tor2` freigegeben (Start/Ziel macht später der Einbau über eine karierte Linie am Boden; Banner nicht nachbestellt). Tafel: `f_tafel` (1 Versuch, Steinturm mit leuchtender Runenuhr). Zentrum: `f_zentrum` kam auf eckigem Felsblock, `f_zentrum2` wieder auf Block (kein Kristallkranz); gebaut wird `f_zentrum` mit `BLOCK_WEG` (Seitenflächen des Blocks je Spalte weg) und weich auslaufender Schneewehe. Davor Probe 1 `f_tor` (frontal, wirkte flach wie ein Pappaufsteller, nicht gewählt); Probe 2 `f_tor2` (um 45 Grad gedreht, Seitenflächen, Laternen; 2 Generationen insgesamt) | siehe links | siehe links |
| Wüstenpfad | `w_tor` (Sandsteinbogen, türkises Tuch, Schädel, Feuerschale) | `w_tafel` (Sandsteintafel mit türkiser Glyphenuhr) | `w_zentrum` (Pyramide mit Wächterfiguren) – je 1 Versuch, Fuß und Sandfläche laufen weich aus (`alle=True`) |
| Moorwald | `m_tor2` (Neubestellung nach Koordinator: Steinpfeiler mit Wurzelfüßen, schräg, violettes Banner; `m_tor` war frontal und unten gerade abgeschnitten, verworfen) | `m_tafel` (Steintafel mit grüner Runenuhr auf Wurzelpfosten) | `m_zentrum3` (düsterer Riesenbaum, giftgrün glühende Höhle; `m_zentrum` blaue flache Krone und „Karotten“-Höhle, `m_zentrum2` Höhle fiel mit dem Schnitt weg, beide verworfen); Platte per `BLOCK_WEG` (Farbe, Kante) weg, Fuß weich aus |
| Höllenschlund | `h_tor` (Basaltbogen, rotes Banner, Geröllfüße; Bodenfleck und Feuerstelle zwischen den Pfeilern per Farbe weg) | `h_tafel` (Basalttafel mit glühender Runenuhr; Steinplatte läuft aus) | `h_zentrum2` (massiger Kegel, glühender Krater; `h_zentrum` wirkte wie ein Vorhang mit grauem Rauchklumpen, verworfen; Felsblock per `kante` weg, Rauch per Farbe weg, Fuß weich aus) |

Probe 2 (`tor2.png`): Schneeplatte wird im Bauskript (`schnee_auslaufen`) zur Schneewehe, die weich (Deckkraft nach Randabstand; das Bayer-Raster sah auf dem Boden gepunktet aus) zum Rand hin ausläuft, dunkle Umrissreste werden entfernt; grauer Stein bleibt. Offen: Banner ist blau mit Zeichen, nicht kariert, das Start/Ziel-Zeichen müsste die Engine ergänzen oder eine weitere Generation bringen.

Probe 1 (frontal, `tor.png`): zwei Steinpfeiler mit Schneekappen, blau-weiß kariertes Start-/Ziel-Banner mit Eiszapfen, Kristall-Laterne; Pfeilerfüße enden flach (Schnitt), der Schatten kommt aus dem Bauskript.

Wüstenpfad-Nachbesserung (14.12.): Sandfleck unter der Tafel zum Bodenton abgedunkelt (`FLECK`), loses graues Becken am Tor weg (`WEG`).

Bauskript: `ROHWAHL` nennt je Gebiet und Teil das gültige Rohbild (z. B. Frostpass-Tor = `f_tor2`), Ausgabe immer `tor.png`, `tafel.png`, `zentrum.png`. Verbrauch gesamt 18 von 40 Generationen.
