# Hindernis-Kern: Probe Mauer, Fass, Pappwand (15.12.)

Grundlage: `assetbedarf-disziplinen-15-12.md` (PR #2324) Abschnitte 3 und 8, Schritt 1. Auftrag: nur die Probe, hartes Limit 5 Generationen, danach Halt. **Schritt 1 (Probe): 3 Generationen. Schritt 2 (Freigabe Koordinator 13:28, max. 8): 5 Generationen. Schritt 3 (Freigabe Koordinator 13:31, max. 4): 2 Generationen. Gesamt 10 von 15 erlaubten** (je 1,0 laut `usage.generations`).

| Name | Baustein | Größe | Gen | Urteil |
|---|---|---|---:|---|
| `t_mauer` | Takeshi O04 Burgmauer, gerades Stück mit zwei Ecktürmen | 320×240 | 1,0 | sehr gut, passt zu Burgturm und Pflaster des Mockups |
| `t_fass` | G5 Sprengfass, heil | 160×160 | 1,0 | gut; die Zündschnur liest sich als Holzgriff |
| `t_pappwand` | G6 Pappwand, heil | 320×240 | 1,0 | brauchbar, liest sich aber als Bretterzaun zwischen Pfosten |

Rohbilder: `data/generated/hindernis-kern-probe-roh/`, Protokoll `data/generated/hindernis-kern-probe-bestellung.json`, Skript `scripts/pixellab-hindernis-kern-probe-15-12.py` (ein Aufruf = ein Asset, Limit im Skript). Bilder und Vergleich: `/mnt/project-files/asset-probe/`. Nichts ist im Spiel verdrahtet.

## Befunde

1. **Stil stimmt.** Grauer Stein, schwarze Kontur und Moos passen zu Burgturm, Pflaster und Wiese des Takeshi-Mockups; freigestellt ohne Sockel, echte Iso-Achse (die Mauer läuft wie bestellt, aber von links unten nach rechts oben, im Spiel einfach spiegeln).
2. **Pixeldichte ist der Hebel.** Figur 128 px (rund 119 px Körper) entspricht 1,8 m. Eine 2,6 m hohe Mauer hätte bei gleicher Dichte eine Wand von rund 170 px; bestellt ist sie 85 px und wird im Spiel ×2,2 vergrößert (im Vergleichsbild noch stimmig). Das Fass ist dagegen mit 160 px viel zu fein (0,9 m ≙ 60 px) und müsste mit 64 px bestellt oder ×0,5 gezeichnet werden. **Regel für die Masse: Bildgröße proportional zur echten Größe bestellen, kleine Teile klein.**
3. **Mauer:** die Ecktürme gehören zum Bild. Für eine durchlaufende Mauer fehlt ein türmeloses Mittelstück (1 Gen.) und ein Stück mit Tor/Seilhaken für das Kletterseil (G7).
4. **Pappwand:** nächster Versuch mit Riss-Zustand und Pappkarton-Wellung ohne Pfosten wäre der Weg (2 Gen.).
5. **Konto:** der Kontostand fiel je Bestellung um 2,0, `usage` meldet 1,0. Wahrscheinlich bestellen andere Threads gleichzeitig; nicht geklärt. Gezählt wird nach `usage`.

Herkunft: PixelLab `create-image-pixflux` (Iso, freigestellt), Saaten 15401 bis 15403, Prompts im Protokoll.

## Schritt 2 (Pappwand neu, Tor, Hebel, Seil)

Maßstab laut PM-Hinweis: Requisiten im Spiel ×1,6 (Mauer ×2,2 wirkte zu wuchtig und verdeckte Figuren), bestellt wird mit rund 40 px je Meter. Bilder: `/mnt/project-files/asset-probe/hindernis-kern-schritt2-*.png`.

| Name | Baustein | Größe | Urteil |
|---|---|---|---|
| `t_pappwand2` | Pappwand ohne Pfosten, heil | 192×160 | **durchgefallen:** Pappe mit Streben ist da, aber auf einer Bodenplatte, keine Ziegelzeichnung |
| `t_pappwand2_riss` | Pappwand Riss | 192×160 | **durchgefallen:** Bodenplatte, kein Loch, nur eine Klappe |
| `t_tor` | G4 Tor mit Fallgitter, zu | 224×208 | Tor selbst gut (Fallgitter lesbar), aber als Eck-Diorama mit Pflasterplatte und zwei Seitenmauern, so nicht nutzbar; Zuschneiden kostet Substanz |
| `t_hebel` | G3 Hebel | 80×80 | brauchbar, im Maßstab ×1,6 passt es zur Hüfthöhe; Hebelgriff dünn |
| `t_seil` | G7 Seil | 96×160 | **Achtung:** die Schlaufe am Balken liest sich als Henkersschlinge; so nicht ins Spiel |

Lehren: pixflux macht aus „Wand“ oder „Tor“ gern ein Diorama mit Boden (Platten-Problem wie in #2259). Das Bauskript muss Platten wegschneiden, oder der Prompt beschreibt nur das Teil von der Seite („one piece, nothing else“ half beim Riss nicht). Ein Riss-Zustand wird besser als Variante des guten Bildes erzeugt (Bild-zu-Bild, falls der Endpunkt es kann), nicht per Neuprompt.

## Schritt 3 (Tor zuschneiden, Pappwand, Seil)

Bilder: `/mnt/project-files/asset-probe/hindernis-kern-schritt3-*.png`. Gen: 2 (Pappwand 3, Seil 2); Tor und Riss kosten 0.

| Name | Baustein | Urteil |
|---|---|---|
| `t_tor_zugeschnitten` (106×117) | Tor mit Fallgitter, aus `t_tor` geschnitten (Platte, Seitenmauern, Gras weg) | Schnitt sauber, Fallgitter gut lesbar. Das Tor ist ein Turm mit frontaler Fläche, im Iso steht er nicht quer zur Laufrichtung: als Torturm brauchbar, als Mauerdurchgang nicht |
| `t_pappwand3` | Pappplatte per Neuprompt | **durchgefallen:** gebogene Rampe, nicht Wand |
| `t_pappwand_ohne_pfosten` (131×188) | Pappwand heil, aus dem ersten Bild `t_pappwand` ohne Pfosten | brauchbar, liest sich als Pappwand mit Zackenrand, 0 Gen. |
| `t_pappwand_riss_geschnitten` | Riss-Zustand: Loch in Figurform (Läufer, entlang der Wand geschert) per Skript in die Alpha-Maske | gut, 0 Gen., das Loch lässt den Boden durchscheinen |
| `t_seil2` (80×128) | Kletterseil an Mauerkante, ohne Schlaufe | gut, kein Galgen-Eindruck; Steinpfeiler gehört zum Bild (Seil-Pfeiler) |

Lehre: Zustände (Riss, Loch) werden besser aus dem guten Bild geschnitten als neu bestellt; spart Generationen und bleibt stilgleich. Kein Zuschnittsskript im Repo: die Schnitte stehen in dieser Doku (Polygon `(56,8)-(164,8)-(164,56)-(147,56)-(147,126)-(74,126)-(74,56)-(56,56)` auf `t_tor`, Pfosten bei x < 97 und x > 227 auf `t_pappwand`); bei Übernahme in die Masse als `scripts/baue-hindernis-kern.py` bauen.

## Bekannte Punkte für die Masse (PM-Sichtung 15.12. 13:33)

- **Pappwand steht frontal statt in der Iso-Achse** (Planken und Zackenrand laufen im Bild senkrecht). Für die Masse neu als Iso-Schräge bestellen oder per Verzerrung (Scherung entlang der Laufrichtung) in die Achse bringen. Bis dahin nicht ins Spiel einbauen.
- **Torturm** ist frontal; als Durchgang quer in der Mauer fehlt noch ein Bild mit Iso-Achse.
- **Zuschnitt-Rezept für Zustände (gut, übernehmen):** erst ein gutes Bild bestellen, dann Zustände ohne Generation schneiden: Pfosten, Platten, Gras über Polygon-Maske und Farbfilter entfernen; Riss oder Loch als Figurform (Läufer) in die Alpha-Maske schneiden, entlang der Wand gescherrt, Rand leicht ausgefranst; zugeschnitten wird mit Pillow, danach `getbbox()` beschneiden. Als Skript `scripts/baue-hindernis-kern.py` umsetzen.
