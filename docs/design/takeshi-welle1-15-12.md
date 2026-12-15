# Takeshi Asset-Welle 1 (15.12.)

Grundlage: `assetbedarf-disziplinen-15-12.md` Abschnitt 4.3 und 8, Probe `hindernis-kern-probe-15-12.md`. Auftrag: Pappwand als Iso-Schräge plus die drei wichtigsten fehlenden Takeshi-Hindernisse, höchstens 6 Generationen, dann Halt. **Verbraucht: 5 von 6** (je 1,0 laut `usage.generations`, Takeshi-Gesamtrahmen ca. 45). Nichts ist im Spiel verdrahtet.

Bilder: `/mnt/project-files/takeshi-assets/` (`welle1-kontaktbogen.png`, `welle1-szene-mockup-vs-probe.png`). Rohbilder `data/generated/takeshi-welle1-roh/`, Protokoll `data/generated/takeshi-welle1-bestellung.json`, Bestellskript `scripts/pixellab-takeshi-welle1-15-12.py`, Zuschnitt `scripts/baue-takeshi-welle1.py`.

| Name | Baustein | Größe | Gen | Urteil |
|---|---|---|---:|---|
| `t_pappwand_iso` (zugeschnitten 131×138) | G6 Pappwand heil, Iso-Achse | 256×192 | 1 | **brauchbar:** läuft sauber in der Iso-Achse (Fix zur frontalen Probe), Pappe mit Zackenrand und Pfeilern; Stein-Pfeiler und Sockel per Farbfilter weggeschnitten (0 Gen). Liest sich als Pappe, nicht als Ziegelmuster; im Spiel gegen Pflaster kontrastarm. |
| `t_dornen` | O09 Dornenhecke v1 | 160×112 | 1 | **verworfen:** Pflanzkasten mit Gras und rosa Blüten |
| `t_dornen2` | O09/G9 Dornenhecke v2 | 160×112 | 1 | **gut:** kahles Dorngestrüpp, freigestellt ohne Platte, liest sich als Hindernis; dunkel auf braunem Schlamm |
| `t_band` | O11 Gegenlauf-Band | 192×128 | 1 | **sehr gut:** Holzrahmen, Lederband, Zahnräder; Rollen und Bewegung kommen später als Effekt am Requisit |
| `t_platten` | O08 Leuchtplattenfeld 3×3 | 160×128 | 1 | **brauchbar mit Vorbehalt:** gute Rissplatten, aber als hohe Klötze statt flacher Platten, und nur eine Platte leuchtet (Scheibe). Zustände „aus/leuchtet“ per Einfärbung der Scheiben im Bauskript, nicht neu bestellen. |

## Befunde

1. **Iso-Achse erzwingen:** der Mauer-Prompt (Laufrichtung „lower left to upper right“, „both faces visible“) kam in der Achse; für die Pappwand umgeschrieben hat es geklappt, Schlussbaustein `no floor, no ground plate, no base` im Stil-Block hilft gegen Dioramen (Dornen v2, Band, Pappwand ohne Platte). Beim Plattenfeld ist der Boden das Motiv, dort ohne diesen Zusatz.
2. **Wörter wie „hedge“ rufen Gartenbeete:** Dornen erst im zweiten Versuch mit „dead leafless black thorn branches… no leaves, no flowers, no planter box“.
3. **Maßstab ×1,2 gegen die Mockup-Szene** (Figur 128 px ≙ 1,8 m, bestellt ca. 40 px je Meter, Mockup zeigt 0,75-fach, also ×1,6·0,75). Szene: `welle1-szene-mockup-vs-probe.png`. Plattenfeld wirkt dort zu wuchtig, Pappwand zu blass.
4. **Konto:** laut Konto fiel jede Bestellung um 1,0 (wie `usage`).

## Offen für die Freigabe weiterer Wellen

Noch nicht bestellt: Türenwand und Wegweiser (O03), Rätseltor (O06), Fegearm/Kanone/Wippe (Takt, Seitenbilder vorhanden), Schlammgrube als Iso-Stück, Start-/Zielbogen, Aus-Bank. Reserve 1 Generation aus Welle 1.

## Welle 2 (Freigabe Koordinator 15.12. 13:40, max. 8 Gen)

PM-Sichtung Welle 1: Band und Dornen gut; Pappwand Kontrast anheben (0 Gen); Plattenfeld als **flache Bodenplatten bündig im Pflaster** neu. **Verbraucht in Welle 2: 6 von 8** (Platten, Türenwand, Schlamm, Rätseltor, Bogen, Wegweiser), **Gesamt 11, Rest-Rahmen Takeshi ca. 34 von ca. 45.** Bilder: `/mnt/project-files/takeshi-assets/welle2-kontaktbogen.png`, `welle2-szene-a.png`, `welle2-szene-b.png` (Mockup links, Probe rechts, ×1,2).

| Name | Baustein | Gen | Urteil |
|---|---|---|---|
| `t_pappwand_iso_zugeschnitten` | Pappwand mit Kontrast | 0 | Pappe um 25 % dunkler und satter, dunkle Kontur rundum (Zuschnittsskript); hebt sich jetzt vom Pflaster ab |
| `t_platten2_bereinigt` | O08 Leuchtplattenfeld v2 | 1 | **gut:** flache Platten, passen ins Pflaster. Die bestellte rote Rune-Figur in einer Ecke habe ich zu einem grauen Stein-Fleck übermalt (kleiner Rest, im Spiel sichtbar, besser per Einfärbung/Overlay „leuchtet/aus“ zu lösen) |
| `t_tuerenwand` | O03 Türenwand, drei Türen | 1 | **gut:** lange Steinwand, drei Holztüren (eine mit rotem Kreuz, eine mit Eisen), Iso-Achse stimmt; Wand sehr niedrig und lang |
| `t_schlamm` | O05 Schlammgrube Iso | 1 | **brauchbar:** flacher Schlamm mit Steinrand und Spritzern, liest sich als gemauerte Grube; Spuren kommen als Overlay |
| `t_raetseltor_zugeschnitten` (184×130) | O06 Rätseltor | 1 | **gut nach Zuschnitt:** Pflasterboden per Polygon entfernt (0 Gen), Scheiben mit Runen und Tür mit Scheibe bleiben; Eck-Stück (zwei Wände), Scheiben-Drehen später als Effekt |
| `t_bogen` | Start-/Zielbogen | 1 | **sehr gut:** Holzpfosten auf Steinsockeln, rotes Banner, freigestellt ohne Platte; Teamfarbe per Einfärbung |
| `t_wegweiser` | O03 Wegweiser | 1 | **sehr gut:** drei leere Schilder (Text ist Code); kleine Erdscholle am Fuß |

Lehren: „flat … no height, no thickness“ plus „laid flush with the ground“ im Prompt liefert Bodenplatten statt Klötze; „closed gate with turnable discs“ liefert ein Eck-Diorama, Boden lässt sich sauber per Polygon abschneiden; Stein- und Holz-Bausteine kommen mit dem Stil-Block (ohne Boden/Sockel) fast immer freigestellt. Weiter offen: Fegearm, Kanone, Wippe als Iso-Bilder (Takt-Familie), Zielband, Aus-Bank, Startgatter.
