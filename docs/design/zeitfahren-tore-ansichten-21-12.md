# Zeitfahren: Tore nach Wegrichtung, Gestell neben dem Weg (21.12.)

Anlass (Chris, 21.12., Moorwald): Zieltor stand „gerade hingestellt“, Starttor falsch skaliert, ein Bergwertungs-Gestell (wie ein Tisch) stand auf der Fahrbahn. Nur Bild, Wertung und Fingerabdruck unberührt.

## Ursache
- Start und Ziel nutzten das schmale Frontal-Tor (`zf-tor/<gebiet>/tor.png`, etwa 3 m breit bei 7 m Weg) und spiegelten es nur nach `|tx| > |ty|`. Die Pfostenachse lag also nie quer zum Weg, außer zufällig.
- Das Bergwertungs-Gestell (`r_bergwertung`, 110 Bildpunkte breit) stand in der Wegmitte.

## Lösung (`arena-engine/61-09`, `zfHTorWahl`)
- Jedes Tor hat mehrere Iso-Ansichten (`ZFH_TOR_ANSICHTEN`, je Gebiet; `F` = Vektor linke zu rechter Pfostenfußmitte im Bild). Vorhanden: schräg (`tor_8`, Achse 26,6°, wird gespiegelt, damit 2 Richtungen) und frontal (`tor_front.png`, PixelLab 21.12., Frost leicht schräg 9°) in allen vier Gebieten. Eine echte Seitenansicht (Achse senkrecht im Bild) fehlt.
- Der Setzer legt die Pfostenachse quer zur Wegrichtung am Ort und skaliert so, dass die Pfostenmitten `ZFH_TOR_RAND` (1,5 m) neben dem Wegrand stehen. **Seit der PM-Sichtung (21.12.) gilt immer der Pfostenpaar-Modus** (`ZFH_TOR_REST` = -1, `zfHTorPaar`): zwei einzelne Pfosten werden aus dem Frontal-Bild geschnitten (`ZFH_TOR_PAAR`, je Gebiet linkes und rechtes Teilbild mit Fußpunkt), jeder steht auf der Geländehöhe an seinem eigenen Ort (nach außen nur auf Boden, bis 2,8 m versetzt), Balken und Tuch werden gezeichnet (Zweige `s.pf` und `s.pb` in `zfHPropZeichnen`). Grund: Das schräge Gesamtbild (`tor_8`, Scherung bis 18°) wirkte bei Frostpass und Höllenschlund wie eine Rampe, weil beide Pfosten auf Wegmitten-Höhe standen. Die Ansichten `tor_8` und die Scherung (`zfHTorWahl`, Zweig `s.ta`) bleiben im Code für spätere Gebiete mit echter Seitenansicht, werden aber nicht mehr gewählt.
- PM-Sichtung 2 (21.12.): Pfosten höchstens etwa das 2- bis 2,5-Fache eines Läufers (`hmax` 175 Atlas-Punkte Bildhöhe bei Hölle und Wüste, dort vorher 1,7- bzw. 2,4-fach vergrößert; Frost und Moor unverändert). Beide Pfostenköpfe liegen auf gleicher Welthöhe: der Pfosten auf dem tieferen Gelände wird unter dem Kopf gestreckt (`ex`), der Balken folgt so der Iso-Kante (parallel zur Ziellinie) und setzt nie am höheren Pfosten an.
- Höhen: `zfIsoBild` nimmt Meter, `hAt` (Höhenfeld) liefert Bildpunkte; der Balken rechnet deshalb mit `hAt/ZFH_PX` (Fehler vom ersten Entwurf: 24-fach zu hoch, auf Bergstrecken ein langer dünner Strich).
- Start: hinter der Aufstellung (6 m vor der Linie), Ziel: auf der Linie.
- Bergwertungs-Gestell: neben dem Weg (Wegrand plus 3,2 bis 5,4 m), auf der Seite, auf der es im Bild nach oben ragt; Halt-Regel der Requisiten gilt.
- Sonde: `__arena.zfIsoWelt().tor` (Wegrichtung und Halbbreite an Start und Ziel).

## Neue Ansichten bestellen
`scripts/pixellab-tor-ansichten-21-12.py` (ein POST je Name, Obergrenze 5 Generationen). Verbrauch 10 Generationen (je 1): `m_tor_front`, `h_tor_front`, `w_tor_front2`, `f_tor_front2` sind eingebaut (Rauch, Schneeboden und Splitter im Bau entfernt, Rohbilder `data/generated/zeitfahren-tor-ansichten-roh/`). `f_tor_front`, `w_tor_front` (Mauer) und alle Seitenansichten (`m_tor_seite`, `seite2` bis `seite4`: immer schräg und auf Wiesen- oder Schleimplatte) sind verworfen. Frontal ist im Pixelmaß 1,7-fach (Wüste 2,4-fach) vergrößert, weil die Pfosten neben einem 7 m breiten Weg stehen müssen. Weitere Ansichten tragen sich in `ZFH_TOR_ANSICHTEN` und `bilder`/`fuss` des Gebiets ein.

Bilder: `/mnt/project-files/abnahme/zeitfahren-tore-21-12/` (Kontaktbogen `kontaktbogen.jpg`).
