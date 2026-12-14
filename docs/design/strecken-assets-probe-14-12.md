# Strecken-Assets: breites Start-/Ziel-Tor für vier Gebiete (14.12.)

Zu `docs/design/strecken-abschnitte-14-12.md` Abschnitt 9. Nur Bilder, Bestell- und Bauskript, **nichts eingebaut** (kein `arena-engine/`, Wertung und Fingerabdruck unberührt). Gesamtlimit des Threads 12 Generationen (Koordinator), je Gebiet höchstens 2 Versuche.

- Bestellung: `flock /tmp/pixellab-bestell.lock python3 -I scripts/pixellab-strecken-assets-probe-14-12.py bestelle <k>_tor_breit` (ein Name = ein POST, Protokoll `data/generated/strecken-assets-probe-bestellung.json`, Rohbilder `data/generated/strecken-assets-probe-roh/`).
- Bau: `python3 -I scripts/baue-strecken-assets-probe.py [gebiet] [--bogen]` nach `public/sprites/welten/zf-strecken/<gebiet>/`; Kontaktbogen auf dem echten Boden unter `/mnt/project-files/strecken-assets-probe/`.

## Verbrauch

| Name | Ergebnis |
|---|---|
| `f_tor_breit` (Frostpass, 320 × 300, 1 Generation) | gut im ersten Versuch, aber niedrig (Durchfahrt 115 bis 125 Bildpunkte); ersetzt, Rohbild bleibt |
| `f2_tor_breit` (Frostpass hoch, 320 × 400, 1 Generation) | Tor hoch, aber der Balken lag ganz hinter dem Tuch: als Mittelstück wurde eine Tuchwand daraus; verworfen, Rohbild bleibt |
| `f3_tor_breit` (Frostpass hoch, Versuch 2 von 2, 1 Generation) | **gilt**: dicker Steinbalken mit Schneekappe liegt frei, kleines Tuch links, Durchfahrt etwa 165 Bildpunkte |
| 4 Belag-Bestellungen `f_b_*` | **verworfen** (Koordinator 14.12.: wirken als gekachelte Muster mit hartem Rand). „road“ im Prompt lieferte Asphalt, Wegkreuz und Autos, nur „zugefrorener Fluss“ klappte. Bilder und Streifen sind aus dem PR entfernt, die Bestellungen stehen noch im Protokoll (zählen zum Limit). Belag kommt später im Einbau als Einfärbung des gemalten Wegs plus kleine freistehende Flecken |
| `w_tor_breit` (Wüstenpfad, 320 × 400, 1 Generation) | gut im ersten Versuch, **1,4-fach höher**: Durchfahrt etwa 160 bis 190 Bildpunkte, ein Riese (164) passt unter den Balken |
| `m_tor_breit` (Moorwald, 320 × 400, 1 Generation) | gut im ersten Versuch (Wurzelpfeiler mit grünen Laternen, violettes Tuch). Rohbild steigt nach rechts, wird im Bauskript gespiegelt |
| `h_tor_breit` (Höllenschlund, 320 × 400, 1 Generation) | gut im ersten Versuch (Basaltpfeiler mit Lavarissen, Hörnerschädel, rotes Tuch) |

Gesamt **10 von 12 Generationen**. Chris hat Moorwald und Höllenschlund auf der Entscheidungskarte freigegeben (14.12. 23:01 MEZ).

## Zwei Zusammenbau-Arten

- **„mitte“ (Wüstenpfad):** links | Balkenstücke | Tuchzone | Balkenstücke | rechts, das Tuch bleibt ungefähr mittig. Der Balken ist neben dem Tuch sichtbar und glatt.
- **„rechts“ (Frostpass, Moorwald, Höllenschlund):** Frostpass: Tuch am linken Pfeiler, rechts davon läuft der Steinbalken (Mittelstück = Balkenstück, Saum entlang der Balkenunterkante), Pfeilerfuß des rechten Pfeilers wandert mit (`zu_rechts`). links (bis `x_b1`) | a Mittelstücke | rechts. Moorwald: Tuch bleibt am linken Pfeiler, die Mittelstücke sind reines Holz (Tuch maschinell entfernt) und kommen rechts vom Tuch; Wurzelfüße des rechten Pfeilers, die unter das Tuch ragen, wandern mit dem rechten Pfeiler (`zu_rechts`). Höllenschlund: Der Balken liegt hinter dem Tuch, also besteht das Mittelstück aus Balken samt Tuch, das Tuch wird einfach länger, sein Saum ist eine Schräge (`saum`), die Zipfel am Tuchende bleiben rechts. Die Steigung des Balkens ist je Gebiet verschieden (0,4 bis 0,6), deshalb hat jedes Gebiet ein eigenes `dy` je Mittelstück.

## Tor: Bausteine statt Fertigteile

Das Bauskript schneidet das Rohbild in `tor_links.png` (linker Pfeiler), `tor_tuch.png` (Balken mit Tuch), `tor_mitte.png` (wiederholbares Balkenstück, um P × P/2 versetzt, Iso 2:1; Frostpass P = 20, Wüstenpfad P = 12) und `tor_rechts.png`. `tor_zusammen(gebiet, spuren)` setzt Tore für 2 bis 8 Spuren zusammen (Spur 36 Bildpunkte, 6 Spuren = 216), das Tuch bleibt ungefähr mittig. Regel und Tuchfläche (für Schrift und Teamfarbe) in `index.json`.

- Wüstenpfad: kein Boden im Rohbild; Pfeilerfuß und Balkenende, die über die Schnittlinie in die Tuchzone ragen, werden dort weggeschnitten (`splitter`, `oben_weg`).
- Maßstab: alle vier Tore haben eine Durchfahrt von etwa 165 Bildpunkten oder mehr, im Bogen passt der Riesenumriss unter den Balken.
- Der Balken zeigt im Frostpass alle 20 Bildpunkte eine Schneekappen-Kante (wirkt wie aneinandergereihte Platten), im Wüstenpfad ist er glatt. Der rechte Pfeiler steht in der Iso-Schräge tiefer im Bild, die Engine muss Linie und Figuren entlang derselben Achse legen.
- Der Fuß der Wüsten-Pfeiler steht auf einer flachen Stufe (kein Sockel im Sinn einer Platte, aber sichtbar). Die Sandfunken am Fuß sind Teil des Bildes.
