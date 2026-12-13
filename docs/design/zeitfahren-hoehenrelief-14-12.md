# Zeitfahren: echtes Höhenrelief (14.12.)

Auftrag (Chris, 13.12.): „Rahel rennt einen Berg hoch, aber optisch sieht es aus, als würde sie in ein Tal laufen. Ein Berg muss aussehen wie ein richtiger Berg, man muss Höhen klar unterscheiden können.“ Gilt später für jede Disziplin mit Höhe, deshalb ein allgemeiner Baustein: `arena-engine/61-10-zeitfahren-hoehenrelief.js`.

## Ursache

- Die Höhe der Strecke kam aus den Steigungs- und Gefälle-Zonen der Rechnung (`zfHoehe`, 4 bis 6 m), wurde aber nur mit 9 Bildpunkten je Meter gezeichnet. Der ganze Anstieg war 36 bis 54 Bildpunkte hoch.
- Das Gelände um den Weg war reines Rauschen (±35 Bildpunkte), unabhängig von der Rechnung. Das Rauschen war so hoch wie die Steigung, also war „bergauf“ im Bild nicht vom Zufall zu unterscheiden.

## Was jetzt gilt

- **Bild = Wertung.** Die Höhe des Weges bleibt `zfHoehe(pos)` aus `BA().gelaende`. Nur der Maßstab ist größer: `ZFR_PXM = 36` Bildpunkte je Profilmeter (vorher 9). Ein Meter des Profils ist eine Höhenlinie im Bild. Fingerabdruck `651201f3ecfb` unverändert, nichts im Node-Motor.
- **Bergmasse** (`zfRRelief`): Je Punkt der Welt die mit Gauß (6,5 m) gewichtete Wegehöhe ringsum. Sie fällt über einen Hang auf den Talboden: kurz und felsig oder breit und sanft, je nach Rauschen. Der Weg liegt damit auf einem Kamm, der mit der Steigung wächst; wo die Rechnung flach ist, liegt er im Tal. Dazu eigene Berge im Tal neben dem Weg, so hoch wie das Gebirge ringsum (breites Mittel, σ 13 m), nie näher als 6 m am Weg. Seen und Lava liegen nur im Tal.
- **Lesbarkeit:** Höhenlinien (eine je Meter, jede fünfte kräftiger), Hangschatten stärker (`K=9`), Höhenfarbe (oben hell je Gebiet, im Tal dunkel, `ZFR_TON`/`ZFR_TAL`), Felswand (`w_klippe`) an steilen Hängen. Zonenpfeile auf dem Weg in den Farben des Höhenprofils: Steigung orange, Gefälle blau, Pfeil in Laufrichtung.
- **Sockel der Insel** ist eben (`ZFR_SOCKEL = -170`), nicht mehr ein welliger Vorhang unter der Felswand.
- **Tiefensortierung:** Beim Backen des Atlas entsteht ein Tiefenbild (`gx+gy` je Bildpunkt, Int16, ×64) für Gelände und Weg. `zfRVerdeckung` zeichnet nach jedem Läufer und jedem Prop das Gelände wieder darüber, das **davor** liegt (Schwelle 0,9). Der Weg selbst verschwindet hinter einem Berg vor ihm (Atlas: Weg wird dort durch das Gelände ohne Weg ersetzt). Läufer: Fußpunkt-Schlüssel aus `zfIsoSchluessel`, Rechteck nach Zoom und Größe; verdeckt wird beim nächsten Läufer bzw. am Ende der Szene (`zfRRunde`).
- **Höhenprofil unten** ist 30 Bildpunkte höher (`ZFR_PROFIL_EXTRA`; Karte und Kopf rücken mit) und nennt je Steigung/Gefälle die Prozent (`▲ 25 %`, aus Zonenlänge und Höhenunterschied der Rechnung). Das Profil liest weiter dieselbe `zfHoehe`.
- Mini-Karte beginnt über dem höchsten Gipfel (`w.zMax`). Atlas: Kopfraum `ZFH_AY0 = 420`, unten +200.

## Prüfen

- Wächter `tests/zeitfahren-hoehenrelief.test.ts`; Sonde `window.__arena.zfRelief()` (höchster Punkt, Tiefenbild da, wie oft Gelände zugedeckt hat).
- Aufnahme ohne App: `node scripts/aufnahme-zeitfahren-hoehen-13-12.mjs <ordner> <präfix> --kulisse=etappe-pass --zeiten=2,20 --canvas=1 --dpr=2 --atlas=2688` (der Atlas als ganzes Bild zeigt das Relief am besten). In der echten App: `scripts/aufnahme-zeitfahren-iso-app.mjs` wie in `docs/design/zeitfahren-strecke-aus-seed-13-12.md`.
- Bilder: `/mnt/project-files/hoehen-sichtbar/`.

## Grenzen

- Die Felswand an den Hängen nutzt die vorhandene Klippen-Textur (`w_klippe`) des Höllenschlunds in allen Gebieten; eine eigene Felsstruktur je Gebiet wäre eine PixelLab-Bestellung (Kulisse, frei bestellbar).
- Das Pixelrauschen am Wegrand und die graue Dunstfläche waren schon vorher da.
- Bergmasse ist für die gemalten Zeitfahr-Welten gebaut; die Platzhalter-Welt „standard“ (Küstenkarten) hat weiter ihre Terrassen.
