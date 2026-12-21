# Zeitfahren: Zuschauer blicken zur Strecke (21.12.)

Anlass (Chris, 21.12.): Die Zuschauer am Streckenrand schauten immer nach vorn, nicht zur Strecke. Die Strecken sind prozedural, die Bilder aber fest; also braucht jedes Gebiet mehrere Blickrichtungen. Nur Bild, Wertung und Fingerabdruck unberührt.

## Antwort auf Chris' Frage (Drehung der Assets)
- Die Welt ist 2D-isometrisch, ein Bild ist kein 3D-Objekt. Eine Figur kann man nicht drehen, nur in anderen Blickrichtungen neu erzeugen.
- In der Iso-Raute laufen alle Wege entlang der Gitterachsen, die im Bild als vier Diagonalen erscheinen. Vier Blickrichtungen (SO, SW, NO, NW) reichen darum; **zwei werden erzeugt (SO, NO), zwei gespiegelt (SW, NW)**. Das Spiegeln kostet nichts und ist im Setzer schon vorhanden (`spiegel`).
- Je prozedural gesetztem Gegenstand heißt das: Gegenstände, die eine Blickrichtung haben (Zuschauer, später Tische, Tafeln), brauchen 2 Bilder je Gebiet, rotationssymmetrische (Bäume, Felsen) keines. Tore nutzen das Pfostenpaar (siehe `zeitfahren-tore-ansichten-21-12.md`).

## Bilder (`public/sprites/welten/zf-zuschauer/<gebiet>/`)
- `zuschauer_so` (blickt im Bild nach rechts unten, Richtung +gx) und `zuschauer_no` (blickt nach rechts oben, Richtung -gy), je mit Schatten. Je Gebiet eine Dreier-Gruppe.
- PixelLab, 9 Generationen (je 1, Obergrenze 10): Frostpass, Wüste, Hölle, Moor je so und no, dazu 1 Nachbestellung Hölle so (Protokoll `data/generated/zeitfahren-zuschauer-bestellung.json`, Skript `scripts/pixellab-zuschauer-ansichten-21-12.py`, Rohbilder `data/generated/zeitfahren-zuschauer-roh/`).
- Bau: `python3 -I scripts/baue-zeitfahren-zuschauer.py [gebiet]` (`--bogen` für den Kontaktbogen). Die Modelle lieferten Wüste, Hölle und Moor auf Platten bzw. Rasenfleck: Platte per Palette (Frost, Moor) oder per Fusslinie je Figur (Wüste, Hölle, Moor no, weil Plattenfarbe = Kleidung) weggeschnitten.
- **Hölle so** kam im ersten Anlauf als Vulkan mit Dämonen (nicht freizustellen). Nachbestellung `h_zusch_so2` ohne das Wort Vulkan: drei kleine Dämonen auf einer Platte, per Palette und Fusslinie freigestellt. `h_zusch_so3` blieb ungenutzt.

## Setzer (`arena-engine/61-09`, `zfHReqSetzen`, Abschnitt 2)
- Gruppen an **Start, Ziel (beiderseits des Tors) und je Bergwertung** (vor und hinter dem Gestell), beide Wegseiten, je 2 bis 3 Dreiergruppen. Die alten Zufalls-Abschnitte entfallen.
- Position: neben dem Weg, Abstand mindestens Halbbreite + 2,5 m und `ok(p, Halbbreite + 1,8)`, plus Halt-Regel der Requisiten: nie auf der Fahrbahn.
- Ansicht nach der Wegnormale am Ort: der Zuschauer blickt von seiner Seite quer zum Weg, auf die nächste Gitterachse gerundet (+gx: so, +gy: so gespiegelt, -gy: no, -gx: no gespiegelt).
- Maßstab je Gebiet und Ansicht in `ZFH_ZUS_SK` (Figurengröße der Rohbilder angleichen). Nach PM-Sichtung 21.12. vergrößert: mittlere Figur etwa so groß wie ein Läufer (Frost 1,65/2,3, Wüste 2,6/1,4, Hölle 1,6/2, Moor 1,75/1,55).
- Dichte: bis zu 3 Bilder je Gruppe (bis 9 Figuren), Abstand 3,6 m, versetzt zum Weg; Start und beide Zielstellen immer, Berg zusätzlich an Steigungen.
- Torpfosten: `hmax` je Gebiet in `ZFH_TOR_PAAR` (Moor und Frost neu), Pfosten höchstens etwa 2,5 Läuferhöhen.
- Sichtbarkeit: eine Gruppe wird nur gesetzt, wenn das Gelände vor ihr (Richtung +gx+gy, zur Kamera) nicht steiler als 1 m je Kachel ansteigt; sonst stünde sie hinter einer Kante und wäre nicht zu sehen (erster Entwurf: viele gespiegelte Gruppen unsichtbar). Dazu bis zu 12 Versuche je Gruppe (versetzt, weiter vom Weg). Auf Bergstrecken bleibt dadurch oft nur eine Wegseite übrig, je Gebiet entstehen 5 bis 7 Gruppen. Gruppen werden vor dem Dekor gesetzt, das ihnen ausweicht.
- Sonde: `__arena.zfIsoWelt().requisiten` (Zähler `zuschauer`, Ablehnungen `zo` Boden/Weg, `zv` verdeckt, `zn` zu nah, `zh` Halt) und `__arena.zfZuschauerSonde(i, zoom)` (Liste der Gruppen bzw. freie Kamera auf Gruppe i). Aufnahme: `scripts/aufnahme-zeitfahren-zuschauer.mjs` (Nahaufnahmen), Gesamtbilder `scripts/abnahme-zeitfahren.mjs`.

## Tor-Banner
Das Tuch am Tor ist um den Faktor 1,35 größer (`ZFH_TUCH_GROESSE`, Breite und Fall).

Bilder: `/mnt/project-files/abnahme/zeitfahren-zuschauer-21-12/`.

## Prüfung
- Fingerabdruck der Wertung gleich Soll (GESAMT e66607abe917), reine Anzeige. Keine Messläufe.
- Kontaktbogen je Gebiet (`kontaktbogen-<gebiet>.jpg`, Nahaufnahmen) und Gesamtbilder (`gesamt-<gebiet>-start|ziel|berg-gipfel.jpg`); die vier Ansichten auf dem Boden: `zuschauer-<gebiet>.jpg`.
- Offen: Wüsten-Zuschauer (so) sind kleine, gesichtslose Figuren, bei Bedarf Neubestellung; Zuschauer-Gruppen an einer Wegseite fehlen, wo dort ein Abhang liegt.
