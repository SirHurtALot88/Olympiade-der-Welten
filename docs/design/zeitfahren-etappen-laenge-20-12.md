# Zeitfahren: lange Zeitfahr-Etappe und ruhigeres Gruppenbild (20.12.)

Aus der Sichtung Runde 3 (19.12., `/mnt/project-files/benchmark-runde-3/bericht.md`): Mangel **Z1** (Etappe 3 nur 0:14 Siegerzeit gegen 0:49 in den Feld-Etappen) und **Z5** (Kamera „Gruppenbild weit“, Figuren unter 50 px). Z2, Z3 und Z4 standen seit #2642 schon auf main.

## Z1: Stempel `zeitfahrenEtappenLaenge`

- **Stempel** `seasonState.zeitfahrenEtappenLaenge` (`alt` | `neu`), **Standard im Code alt**, Rückweg `OLY_ZEITFAHREN_ETAPPEN_LAENGE=alt`, Notbremse `=aus-sofort`. Server-Standard in `docker-compose.yml` ist `neu`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihre Regel. Code: `lib/resolve/zeitfahren-etappen-laenge.ts`, Kette in `stempleRundfahrtUndAbschnitte`, Umschlag-Feld `formatByDisciplineId.zeitfahrenEtappenLaenge = "lang"`, Motor `arena-engine/61-12` (`zfElAn`, `ZF_EL_F`, in `zfRfStrecke`), Messhebel `__arena.zeitfahrenEtappenLaenge(true|false|null)`.
- **Wirkung:** nur die Zeitfahr-Etappe der Rundfahrt (mit Strecken-Abschnitten): Streckenfaktor mal 2,5. Puste je Meter, Einzelstart-Abstand (2,0 Anzeige-s) und die Feld-Etappen bleiben. Ohne Rundfahrt oder ohne Abschnitte ist der Umschlag byte-gleich, Fingerabdruck gleich Soll (GESAMT e66607abe917).
- **Warum 2,5:** Ziel Siegerzeit etwa 0:35 (Bericht: 35 bis 45 s), ohne die Rundfahrt über die Obergrenze 6:30 (Rundfahrt-Doku Abschnitt 10) zu schieben.

### Messung (Node-Motor, kleine Probe, kein Saisonlauf)

5 Kaderfamilien aus dem Live-Abbild mal 3 Saaten, Satz Feld flach, Feld bergig, Zeitfahren klassisch als Etappe 3, Etappenprofil an. Median je Zelle:

| | kurz (alt) | lang (neu) |
|---|---|---|
| Siegerzeit Zeitfahr-Etappe (Sim-s) | 5,39 | 13,63 |
| Rennuhr aller drei Etappen zusammen (Sim-s, mal 4,38 = Zuschauzeit) | 69,2 (5:03) | 79,5 (5:48) |
| rho Eignung zu Zeitfahr-Etappe | 0,70 | 0,68 |
| rho Eignung zu Gesamtzeit | 0,87 | 0,85 |
| Eignungsbester auch Etappensieger | 53 % | 47 % |

Lesart: Die Etappe dauert im Bild etwa 46 Sekunden länger und die Siegerzeit liegt bei dem 2,5-fachen (im Endstand etwa 0:36 statt 0:14). Die Rangtreue bleibt praktisch gleich (kleine Probe, n = 15, Unterschiede im Rauschen). **Nicht gemessen:** offizielles rho in einem Spiel (`miss-alle-disziplinen.mjs`) und Pp-Abweichung der Rundfahrt (nach der Mess-Regel nur mit Chris' Ja). Mehr Strecke heißt mehr Gewicht für Ausdauer; Hebel dafür ist `ZF_EL_F` (eine Zahl).

## Z5: Gruppenbild bleibt auf „mittel“

`zfRfR7Feldbild` (61-12): die Gruppe darf bis 70 % der Bildbreite und 34 % der Bildhöhe einnehmen (vorher 55 % und 30 %), bevor die Kamera auf „weit“ geht. Nur Kamera, keine Wertung.

## Nicht angefasst

Z6 (Schiri/Persönlichkeit im Rennen gezielt prüfen), Z7 (Etappe im Hintergrund vorladen), Höhenprofil über dem Weltrand.

## Aufnahme

`flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-etappe-r4.mjs <ordner> --saat=7 --abschnitte [--lang]` (neu: `--lang`). Bilder unter `/mnt/project-files/abnahme/zeitfahren-20-12/`.
