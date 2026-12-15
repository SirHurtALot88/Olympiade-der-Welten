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

## Welle 3 (Freigabe Koordinator 15.12. 13:44, max. 10 Gen)

**Verbraucht in Welle 3: 7 von 10** (Fegearm, Kanone, Wippe, Zielband, Bank, Startgatter, Startgatter v2). **Gesamt 18, Takeshi-Rest-Rahmen ca. 27 von ca. 45** (Rahmen Chris insgesamt 750). Bilder: `/mnt/project-files/takeshi-assets/welle3-kontaktbogen.png`, `welle3-szene-a.png`, `welle3-szene-b.png` (Mockup links, Probe rechts, ×1,2).

| Name | Baustein | Gen | Urteil |
|---|---|---|---|
| `t_fegearm` | O01 Fegearm | 1 | **gut:** Balken auf Steinnabe mit Eisenbändern, roter Keil als Warnung; Bewegung (Drehen) später am Requisit. **Maßstab:** Nabe ist zu hoch, im Spiel eher ×0,8 zeichnen, der Balken soll auf Hüfthöhe laufen |
| `t_kanone` | O02 Kanone | 1 | **sehr gut:** Eisenkanone auf Rädern, Kugelstapel, saubere runde Steinplattform ohne Diorama, gleicher Maßstab wie Figur |
| `t_wippe_ohne_schatten` | O10 Balken-Wippe | 1 | **gut:** Balken auf Steinblock, Gegengewicht am Seil; die bestellten grauen Bodenschatten per Farbfilter entfernt (0 Gen) |
| `t_zielband_iso` | Zielband | 1 | **brauchbar:** das Bild kam frontal (Pfosten, Schachbrettband in der Bildebene); per Scherung in die Iso-Achse gebracht (0 Gen). Reicht für ein dünnes Band; ein Ziel-Banner auf Pfosten hat der Bogen (Welle 2) |
| `t_bank` | Wartebank | 1 | **gut:** einfache Holzbank in Iso. Bestellt **statt der Aus-Bank**, weil Chris am 15.12. (12:59) das Ausscheiden gestrichen hat (Sturz heißt von vorn, kein Raus): als Wartebank für Haltelinie und Zuschauer |
| `t_startgatter_ohne_boden` | Startkoppel | 1 | **brauchbar:** Holzzaun-Pferch, Erdboden per Farbfilter entfernt (0 Gen); es ist ein Koppel, kein Vier-Spuren-Gatter. Vier Boxen entstehen im Spiel durch Aufstellung mehrerer Zaunstücke |
| `t_startgatter2` | Startgatter v2 | 1 | **verworfen:** Plattform-Diorama mit Sockel und Boden; nicht weiter nachbestellt (3 Gen blieben frei) |

Lehren: Ein „closed row of stalls“-Prompt liefert Dioramen, ein einzelner Pferch ohne Boden ist durch einen Farbfilter (gesättigtes Zaunbraun gegen graubraunen Boden) gut zu retten. Frontal gelieferte, dünne Teile (Zielband) lassen sich per Scherung in die Iso-Achse bringen. Zuschnitt-Funktionen: `wippe`, `zielband`, `startgatter` in `scripts/baue-takeshi-welle1.py`.

## Stand Takeshi-Bausteine nach Welle 3

Bilder vorhanden (Iso, freigestellt): Pappwand, Dornenhecke, Gegenlauf-Band, Leuchtplattenfeld, Türenwand, Schlammgrube, Rätseltor, Start-/Zielbogen, Wegweiser, Fegearm, Kanone, Wippe, Zielband, Wartebank, Startkoppel; aus Probe #2328: Burgmauer, Tor mit Fallgitter, Hebel, Kletterseil, Fass. Fehlt noch: Kurbel mit Plattform (O12, aus Hebel plus Tor zusammensetzbar), Wasser-/Brückenstück in Iso für die Gabelung, Zustände (kaputt, brennt), Effekte.
