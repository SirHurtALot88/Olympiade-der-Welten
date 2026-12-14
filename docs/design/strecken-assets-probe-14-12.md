# Strecken-Assets Probe Frostpass: breites Tor und Beläge (14.12.)

Probe zu `docs/design/strecken-abschnitte-14-12.md` Abschnitt 9 (Chris hat die Probe am 14.12. freigegeben, hartes Limit 5 Generationen, danach Halt). Nur Bilder, Bestell- und Bauskript, **nichts eingebaut** (kein `arena-engine/`, Wertung und Fingerabdruck unberührt). Weitere Gebiete erst nach Freigabe des Koordinators.

- Bestellung: `flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-strecken-assets-probe-14-12.py bestelle <name>` (ein Name = ein POST, Obergrenze 5; Protokoll `data/generated/strecken-assets-probe-bestellung.json`, Rohbilder `data/generated/strecken-assets-probe-roh/`).
- Bau: `python3 -I scripts/baue-strecken-assets-probe.py [--bogen]` nach `public/sprites/welten/zf-strecken/frostpass/`; Kontaktbogen auf dem echten Boden unter `/mnt/project-files/strecken-assets-probe/`.

## Verbrauch: 5 von 5 Generationen

| Name | Art | Ergebnis |
|---|---|---|
| `f_tor_breit` | pixflux 320 × 300 (1 Generation, nicht 2) | **gut**, ein Versuch: zwei Pfeiler, Balken mit Schneekappe, Eistuch, Laternen |
| `f_b_geraeumt` | pixen 384 × 256 | Wegkreuz mit Asphalt und Mittelstrich, nur der Wegarm nutzbar |
| `f_b_schnee` | pixen 384 × 256 | Wegkreuz mit Asphalt, unbrauchbar (Schneewehen aus dem Geräumt-Bild genommen) |
| `f_b_eis` | pixen 384 × 256 | Asphalt mit Eisrissen und **drei Autos**, unbrauchbar |
| `f_b_eis2` | pixen 384 × 256 | zugefrorener Fluss, Eis sehr gut, aber diagonal statt waagerecht (Ausschnitt genommen) |

## Tor: Bausteine statt Fertigteile

Das Bauskript schneidet das Rohbild (Schneeplatte unter dem Tor weich weggenommen, kein Sockel) in vier Teile: `tor_links.png` (linker Pfeiler mit Balkenansatz), `tor_tuch.png` (Balken mit Eistuch), `tor_mitte.png` (wiederholbares Balkenstück, 20 × 10 Bildpunkte versetzt, also genau Iso 2:1 und ohne Naht), `tor_rechts.png`. `tor_zusammen(spuren)` setzt Tore für 2 bis 8 Spuren zusammen (Durchgang 60 + 20·k Bildpunkte, Spur 36 Bildpunkte, 6 Spuren = 8 Mittelstücke, Tuch mittig). Die Zusammenbau-Regel steht in `index.json` (`tor.regel`), die Tuchfläche für Schrift und Teamfarbe in `tor.tuch_flaeche`.

- Maßstab: 82 px = Normalfigur (Größe 5), 164 px = Riese. Das Tor lässt unter dem Balken rund 115 bis 125 Bildpunkte frei (Rohgröße). Für einen Riesen (165) muss die Engine das Tor um etwa 1,4 vergrößern oder höher bestellen; in der Mitte der Torachse passt der Riesenumriss im Bogen gerade eben.
- Zwei Beobachtungen: Der Balken zeigt alle 20 Bildpunkte eine Schneekappen-Kante (wirkt wie aneinandergereihte Platten, gewollt akzeptabel). Der rechte Pfeiler steht weit tiefer im Bild als der linke (Iso-Schräge), das ist richtig, die Engine muss Start-/Ziellinie und Figuren entlang derselben Achse legen.

## Beläge: Wortlaut war der Fehler

Das Wort „road“ liefert in PixelLab Asphaltstraßen mit Mittelstrich und Fahrzeugen, zwei von drei Bildern kamen als Wegkreuz (wie schon bei `b_bergig`). Der vierte Versuch mit **„zugefrorener Fluss“ ohne Straßenwortlaut** lieferte sofort Eis ohne Autos und Striche. Für die Masse: Wege als Naturband beschreiben (zugefrorener Fluss, Schneeband, geräumte Schneise), nie „road“, „lane“, „marking“.

Gebaut sind trotzdem drei Ausschnitte, ungespiegelt wie `b_flach` (die Welt spiegelt beim Legen):
- `b_geraeumt.png` 108 × 96: linker Wegarm, Mittelstrich und Randstriche aus den Nachbarpixeln wegretuschiert (wirkt als dunkler nasser Schiefer mit Schneewall; kleine Randpfosten bleiben als Leitpfosten). Brauchbar, aber fleckig.
- `b_schnee.png` 68 × 80: Schneewehen aus dem Geräumt-Bild, gespiegelt ein Bogenmuster. Nur Notbehelf.
- `b_eis.png` 166 × 96: reines Eis aus dem Fluss. Sehr dunkel gegenüber dem türkisen Eis des Bodens; gespiegelt entsteht in der Mitte ein symmetrisches „Gesicht“. Gut genug als Probe, nicht als Ergebnis.

Empfehlung: Tor ist reif für die Masse (je Gebiet 1 bis 2 Generationen). Beläge neu bestellen mit Naturband-Wortlaut, Eis und Schnee je 1 Generation, geräumten Weg als „von Schnee freigeschaufelte Schneise aus dunklem nassem Schiefer“; Probe-Maßstab 1 Bild je Belag, dann sichten.
