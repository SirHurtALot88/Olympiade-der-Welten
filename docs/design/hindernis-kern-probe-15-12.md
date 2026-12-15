# Hindernis-Kern: Probe Mauer, Fass, Pappwand (15.12.)

Grundlage: `assetbedarf-disziplinen-15-12.md` (PR #2324) Abschnitte 3 und 8, Schritt 1. Auftrag: nur die Probe, hartes Limit 5 Generationen, danach Halt. **Verbraucht: 3 Generationen** (je 1,0 laut `usage.generations`), Reserve 2 unbenutzt.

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
