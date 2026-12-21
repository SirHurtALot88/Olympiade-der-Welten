# Zeitfahren: Tore nach Wegrichtung, Gestell neben dem Weg (21.12.)

Anlass (Chris, 21.12., Moorwald): Zieltor stand „gerade hingestellt“, Starttor falsch skaliert, ein Bergwertungs-Gestell (wie ein Tisch) stand auf der Fahrbahn. Nur Bild, Wertung und Fingerabdruck unberührt.

## Ursache
- Start und Ziel nutzten das schmale Frontal-Tor (`zf-tor/<gebiet>/tor.png`, etwa 3 m breit bei 7 m Weg) und spiegelten es nur nach `|tx| > |ty|`. Die Pfostenachse lag also nie quer zum Weg, außer zufällig.
- Das Bergwertungs-Gestell (`r_bergwertung`, 110 Bildpunkte breit) stand in der Wegmitte.

## Lösung (`arena-engine/61-09`, `zfHTorWahl`)
- Jedes Tor hat mehrere Iso-Ansichten (`ZFH_TOR_ANSICHTEN`, je Gebiet; `F` = Vektor linke zu rechter Pfostenfußmitte im Bild). Vorhanden: schräg (`tor_8`, Achse 26,6°, wird gespiegelt, damit 2 Richtungen), Moorwald zusätzlich frontal (`tor_front.png`, PixelLab Probe 21.12.).
- Der Setzer legt die Pfostenachse quer zur Wegrichtung am Ort, wählt die Ansicht mit der besten Achse (auch gespiegelt), schert den Rest nach (Pfosten bleiben senkrecht, Schwenk bis 60° aus der Waagerechten) und skaliert so, dass die Pfostenmitten `ZFH_TOR_RAND` (1,5 m) neben dem Wegrand stehen. Zeichnen: `zfHPropZeichnen`, Zweig `s.ta`.
- Start: hinter der Aufstellung (6 m vor der Linie), Ziel: auf der Linie.
- Bergwertungs-Gestell: neben dem Weg (Wegrand plus 3,2 bis 5,4 m), auf der Seite, auf der es im Bild nach oben ragt; Halt-Regel der Requisiten gilt.
- Sonde: `__arena.zfIsoWelt().tor` (Wegrichtung und Halbbreite an Start und Ziel).

## Neue Ansichten bestellen
`scripts/pixellab-tor-ansichten-21-12.py` (ein POST je Name, Obergrenze 5 Generationen). Probe Moorwald: `m_tor_front` (1 Gen., brauchbar, schmal im Pixelmaß), `m_tor_seite` (1 Gen., mit Wiesenplatte und nicht echt von der Seite, verworfen). Weitere Ansichten tragen sich in `ZFH_TOR_ANSICHTEN` und `bilder`/`fuss` des Gebiets ein.

Bilder: `/mnt/project-files/abnahme/zeitfahren-tore-21-12/` (Kontaktbogen `kontaktbogen.jpg`).
