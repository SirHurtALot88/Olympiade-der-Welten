# Zeitfahren: Tore nach Wegrichtung, Gestell neben dem Weg (21.12.)

Anlass (Chris, 21.12., Moorwald): Zieltor stand „gerade hingestellt“, Starttor falsch skaliert, ein Bergwertungs-Gestell (wie ein Tisch) stand auf der Fahrbahn. Nur Bild, Wertung und Fingerabdruck unberührt.

## Ursache
- Start und Ziel nutzten das schmale Frontal-Tor (`zf-tor/<gebiet>/tor.png`, etwa 3 m breit bei 7 m Weg) und spiegelten es nur nach `|tx| > |ty|`. Die Pfostenachse lag also nie quer zum Weg, außer zufällig.
- Das Bergwertungs-Gestell (`r_bergwertung`, 110 Bildpunkte breit) stand in der Wegmitte.

## Lösung (`arena-engine/61-09`, `zfHTorWahl`)
- Jedes Tor hat mehrere Iso-Ansichten (`ZFH_TOR_ANSICHTEN`, je Gebiet; `F` = Vektor linke zu rechter Pfostenfußmitte im Bild). Vorhanden: schräg (`tor_8`, Achse 26,6°, wird gespiegelt, damit 2 Richtungen) und frontal (`tor_front.png`, PixelLab 21.12., Frost leicht schräg 9°) in allen vier Gebieten. Eine echte Seitenansicht (Achse senkrecht im Bild) fehlt.
- Der Setzer legt die Pfostenachse quer zur Wegrichtung am Ort, wählt die Ansicht mit der besten Achse (auch gespiegelt), schert den Rest nach (Pfosten bleiben senkrecht, höchstens `ZFH_TOR_SCHERUNG` = 18°, darüber bleibt eine kleine Schieflage) und skaliert so, dass die Pfostenmitten `ZFH_TOR_RAND` (1,5 m) neben dem Wegrand stehen. Zeichnen: `zfHPropZeichnen`, Zweig `s.ta`.
- Start: hinter der Aufstellung (6 m vor der Linie), Ziel: auf der Linie.
- Bergwertungs-Gestell: neben dem Weg (Wegrand plus 3,2 bis 5,4 m), auf der Seite, auf der es im Bild nach oben ragt; Halt-Regel der Requisiten gilt.
- Sonde: `__arena.zfIsoWelt().tor` (Wegrichtung und Halbbreite an Start und Ziel).

## Neue Ansichten bestellen
`scripts/pixellab-tor-ansichten-21-12.py` (ein POST je Name, Obergrenze 5 Generationen). Verbrauch 10 Generationen (je 1): `m_tor_front`, `h_tor_front`, `w_tor_front2`, `f_tor_front2` sind eingebaut (Rauch, Schneeboden und Splitter im Bau entfernt, Rohbilder `data/generated/zeitfahren-tor-ansichten-roh/`). `f_tor_front`, `w_tor_front` (Mauer) und alle Seitenansichten (`m_tor_seite`, `seite2` bis `seite4`: immer schräg und auf Wiesen- oder Schleimplatte) sind verworfen. Frontal ist im Pixelmaß 1,7-fach (Wüste 2,4-fach) vergrößert, weil die Pfosten neben einem 7 m breiten Weg stehen müssen. Weitere Ansichten tragen sich in `ZFH_TOR_ANSICHTEN` und `bilder`/`fuss` des Gebiets ein.

Bilder: `/mnt/project-files/abnahme/zeitfahren-tore-21-12/` (Kontaktbogen `kontaktbogen.jpg`).
