# Zeitfahren-Rundfahrt: echte Berge (14.12.)

Chris, 14.12.: „Die Berge sollen richtig krasse Berge sein, man soll unterscheiden können, wo ein Berg ist und wo ein Hügel. Bei 90 Sekunden Etappe darf es auch mal 30 Sekunden bergauf gehen, oder zwei Berge. Jetzt sind das nur Hügel.“

## Ursache

Jede Steigung hatte feste 50 Höhenpunkte (4 m, `ZF_SEITE_STEIG`), jede Abfahrt 25 (2 m), die Zone war 12 bis 14 % der Strecke lang. Ein Berg war also nur ein Hügel mit ein paar Sekunden Anstieg.

## Was jetzt gilt (nur Rundfahrt, Stempel `zeitfahrenRundfahrt=rundfahrt`)

- **Zonen tragen ihre eigene Höhe** (`h`, Höhenpunkte, 1 Punkt = 0,08 m). Ohne `h` gelten die festen 50/25 wie bisher (`zfHoehe` in `61-06`). Keine andere Etappen-Art, kein heutiges Zeitfahren und kein Streckentyp ändert sich; Fingerabdruck GESAMT `651201f3ecfb` bleibt.
- **Zwei Berg-Profile** für Etappen vom Typ „bergig“ (`ZF_RF_PROFILE` in `arena-engine/61-12`), je Etappe deterministisch aus dem Saatwert gewählt (kein `rr()`):
  - **zwei:** Berg 1 (5,6 m, 16 % der Strecke), runter bis zur Brücke, Hügel (2,4 m), dann die **Bergankunft** (11 m, 28 % der Etappe bergauf).
  - **abfahrt:** Hügel (2,6 m), Brücke, dann **ein langer Berg** (8,4 m, 26 %), danach steil ins Ziel.
  - Die Brücke bleibt in der flachen Kurvenzone 0,42 bis 0,55 (Rechnung `ZF_KO.bruecke`).
- **Berg oder Hügel:** ab 5 m Höhe heißt eine Steigung Berg (Profil unten: „▲ 26 % · BERG“, darunter „· Hügel“). Die Prozente rechnet die Anzeige aus echter Höhe und Länge.
- **Rechnung:** Zonenlänge entscheidet, wie lange die Steigung dauert (Staerke, `bergKosten`, `bergZehr` des Typs „bergig“ unverändert). Die Bergzonen sind drei- bis viermal so lang wie ein Hügel, die Etappe wird dadurch länger. Nicht gemessen (Chris 14.12.: keine Messläufe); Dauer, rho und Pp gehören in die Rundfahrt-Abnahme R8.

## Bild

- **Berge zeigen nach hinten:** der Streckengenerator (`zfHStreckeBauen`, `61-09`) wählt unter den passenden Drehungen und Spiegelungen eine, bei der jeder Berg von der Kamera weg führt (x+y wird kleiner), sonst sieht der Berg wie eine Platte aus. Bergzonen dürfen bis 50 Grad Serpentine laufen (sonst fand der Generator für lange Berge keine Strecke und fiel auf die feste Notstrecke zurück).
- **Kopfraum des Atlas** (`w.AY0`) wächst mit dem höchsten Wegpunkt (vorher fest 420 Bildpunkte), damit 11 m (396 Bildpunkte) samt Gelände ins Bild passen.
- **Kulissen** (PixelLab, 14 Generationen, keine Figuren): je Gebiet Bergwertungs-Bogen (quer über den Weg kurz vor dem Gipfel), Gipfelmarke daneben und Felsnadeln an den Hängen, `public/sprites/welten/zf-berge/<h|f|w|m>_<bergwertung|gipfel|fels>.png`. Bestellung `scripts/pixellab-zeitfahren-berge-14-12.py`, Zuschnitt `scripts/baue-zeitfahren-berge.py`, Protokoll `data/generated/zeitfahren-berge-bestellung.json`. Die Requisiten stehen nur, wenn die Zonenliste einen Berg hat.

## Prüfen

- `node scripts/abnahme-zeitfahren.mjs --gebiet=frostpass --typ=bergig --rundfahrt --profil=zwei|abfahrt` (neu: `--rundfahrt`, `--profil=`): zusätzlich Bilder `berg-fuss`, `berg-mitte`, `berg-gipfel` und `huegel`. Bei Rundfahrt gelten für alle festen Bilder Positionen des Führenden statt Rennuhr-Zeiten (die Live-Seite weicht von der Spur ab).
- `scripts/aufnahme-zeitfahren-hoehen-13-12.mjs … --rundfahrt --profil=…` zeigt die ganze Welt (Atlas), Protokoll enthält `strecke` (erzeugt oder feste Notstrecke).
- Bilder: `/mnt/project-files/echte-berge/`.

## Bekannt, offen

- Kamera-Wächter meldet bei Rundfahrt-Läufen mit Kontakt an der Brücke „Akteur und Ziel nicht im Bild“ (Nachzügler-Kontakt); Ursache nicht geklärt. Die drei Vergleichsläufe ohne Rundfahrt waren grün, hatten aber keinen Kontakt, sind also kein Beweis, dass die Zonen schuld sind. Gehört zur Rundfahrt-Regie (R7).
- Felswand an steilen Hängen nutzt weiter die Klippen-Textur des Gebiets (gestreift, wo sie gestreckt wird); eine eigene Fels-Textur je Gebiet wäre die nächste Bestellung.
- Die zweite Zeitfahr-Etappe und Feld-Etappen außer „bergig“ haben weiter nur Hügel (4 m).
