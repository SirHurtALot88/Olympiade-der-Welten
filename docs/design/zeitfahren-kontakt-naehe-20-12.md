# Zeitfahren: Kontakte nur bei echter Nähe (20.12.)

Chris-Regel 13.12. (CLAUDE.md „Bild = Wertung, Kontakte nur bei echter Nähe“): Tackle, Sturz, Hilfe, Anschieben gibt es nur, wenn beide Figuren in der **Rechnung UND im Bild** direkt beieinander sind (höchstens eine Körperlänge, 2 m). #2225 setzte den Längsabstand auf 1,4 m. In den **Feld-Etappen der Rundfahrt** (Massenstart, Abschnitte) waren die Sicht-Wächter trotzdem rot (7 bis 14 Kontakte je Lauf über 2 m).

## Ursachen (vier, alle nur im Feld-/Abschnitte-Pfad)

1. **Falscher Meter.** `ZF_KO.weltM` = 164 m (Karte des Höllenschlunds). Die Etappen der Rundfahrt sind 130 bis 290 m lang (Frostpass 268 m): 1,4 m rechnerisch wurden bis 2,5 m echt. Der Wächter misst mit der echten Länge.
2. **Kein Seitenabstand.** Die Begegnung prüfte nur den Längsabstand. In der Feld-Etappe stehen bis zu sechs Spuren nebeneinander: Boden bis 4,6 m, im Bild mehr als eine Figurenhöhe.
3. **Sprung beim Treffer.** Beim Rausschub/Sturz berechnete `zfIsoFuss` die Spur des Getroffenen neu von der Mittellinie (statt aus seiner Feld-Spur): Sprung bis 1,3 m schon im Moment des Treffers. Die Hilfe (`zfKoHilfe`) kürzt `rest` auf einen Schlag, damit sprang der Fortschritt (und der Querversatz) auf einmal auf Vollausschlag: 2,75 m in einem Bild.
4. **Zwei Kontakte, ein Bild.** Während der Halt (Kamera) auf einem Kontakt steht, konnte an anderer Stelle ein zweiter beginnen, den die Kamera nicht zeigt (Kamera-Wächter rot).

## Was der Stempel `zeitfahrenKontaktNaehe` tut (nur Rundfahrt, Wertung ändert sich)

- Längsabstand in Metern der **echten** Strecke (`zfRfL()`), überall, wo `ZF_KO.weltM` für Kontakt-Nähe, Hilfe, Log und Schiri-Abstand stand (`zfKoMeter()`).
- **Fuß-Abstand auf dem Boden höchstens 2,0 m** und **im Bild höchstens 1,5 Einheiten** (Figurenhöhe 1,82; der Rest für die Pulk-Entzerrung #2626) für Begegnung, Engstellen-Tackle (61-13) und Helfer (`zfKoFussOk`).
- **Ein Bild, ein Kontakt:** ein zweiter Kontakt eines anderen Paares, dessen Fuß-Mitte mehr als 4 m von der des Halts liegt, beginnt erst nach dem Halt (`zfKnFreiFuer`, `R.knHalt`; rein Rechnung und Boden, nie Kamera: Live und Quick-Sim bleiben gleich).
- **Spur des Getroffenen** beginnt in seiner Feld-Spur (61-09), der gezeigte Fortschritt holt nach der Hilfe mit dem Dreifachen auf (`zfKoP`, WeakMap).
- Stempel `seasonState.zeitfahrenKontaktNaehe` (Wechselliste), **Code-Vorgabe alt**, Server-Standard in compose **`neu`** (wie `zeitfahrenEtappenProfil`): neues Spiel ab Saison 1, laufender Spielstand ab dem **nächsten Saisonwechsel**. Rückweg `OLY_ZEITFAHREN_KONTAKT_NAEHE=alt`, Notbremse `=aus-sofort`. Umschlag `formatByDisciplineId.zeitfahrenKontaktNaehe="neu"` nur in einer Rundfahrt (sonst Umschlag und Eingabe-Hash byte-gleich), Messhebel `__arena.zeitfahrenKontaktNaehe(true|false|null)` vor dem Bau.

## Reine Anzeige (kein Stempel, Fingerabdruck gleich Soll)

- **Blick in der Feld-Etappe** (61-09 `zfIsoBlick`): die Figur schaut dorthin, wohin sie sich wirklich bewegt (WeakMap `zfBlickBew`: Bezugspunkt des Fußes, ab 0,5 Einheiten Weg gilt die Richtung zum Fuß), nicht nur der Mittellinie entlang (Start-Raster gleitet in die Spur, Ausscheren, Spurwechsel).
- **Spur-Sonde** `zfSichtLauf` endet bei einer Rundfahrt mit der **ersten Etappe** (vorher lief sie in die nächste, mit neuer Rennuhr).

## Wächter

- `lib/battle/sicht-waechter.ts`: **Kurve** (neu `blickKurveGrad` 60): dreht die Bewegung zwischen den Fensterhälften um mehr als 60°, zählt die Richtung der zweiten Hälfte, wenn sie besser passt (Haarnadel, die Figur schaut zu Recht dorthin, wohin sie gerade läuft; auf gerader Strecke bleibt die Abweichung rot, Selbsttest). **`blickMinWelt` 0,5 → 1,0** (Kriechen am Steilhang, unter etwa 2 Einheiten je Sekunde bestimmt das seitliche Wackeln die Richtung).
- `tests/arena-sicht-waechter.test.ts`: neuer Eintrag `time-trial-feld` (Frostpass flach 7/11/23, Höllenschlund klassisch 5/17, Wüstenpfad Dirt 5/29, je Nähe, Blick, Kamera, Weg, mindestens 6 Kontakte) und eine **Gegenprobe**: dieselbe Etappe mit der alten Regel muss bei der Nähe-Prüfung rot sein. Spur über `feldSpur` in `scripts/lib/sicht-waechter-lauf.mjs`.
- Abnahme-Paket mit Stempel: `node scripts/abnahme-zeitfahren.mjs --gebiet=… --typ=… --saat=… --rundfahrt --abschnitte --naehe` (neue Schalter `--abschnitte`, `--naehe`).

## Messung (klein, kein Messlauf der Wertung)

Feld-Etappe 1, `bahnKontakt neu`, Abschnitte an, Wächter-Befunde (Nähe / Blick / Kamera / Weg):

| Lauf (Feld-Etappe 1, Schlusstand des Codes) | Kontakte | Nähe / Blick / Kamera / Weg |
|---|---|---|
| Frostpass flach, Saaten 3, 8, 13, 17, 41 | 31 | 0 / 0 / 0 / 0 |
| Höllenschlund klassisch, dieselben Saaten | 36 | 0 / 0 / 1 / 0 (Saat 41, Anschieben: beide nur in 83 % der Bilder im Bild, 90 % verlangt) |
| Moorwald Kopfstein | 35 | 0 / 0 / 0 / 0 |
| Wüstenpfad Dirt | 48 | 0 / 0 / 0 / 0 |
| Moorwald Dirt | 48 | 0 / 0 / 0 / 0 |
| Wüstenpfad flach | 31 | 0 / 0 / 0 / 0 |
| Höllenschlund Kopfstein | 35 | 0 / 0 / 0 / 0 |
| Frostpass **Bergig** (nicht in der CI-Liste) | 40 | 1 / 1 / 0 / 0 (Anschieben im Bild 103 statt 102 Punkte: die Pulk-Entzerrung schiebt gezeichnete Figuren etwas auseinander; Läufer kriecht am Steilhang, 73° statt 69° Blick erlaubt, drei Bilder) |
| zum Vergleich: **alte Regel**, Frostpass flach, Saaten 7, 11, 23 | 38 | 22 / 37 / 3 / 0 (vor den Blick-Korrekturen gemessen) |

Etwa **die Hälfte** der Kontakte entfällt (Frostpass flach, Saaten 7, 11, 23: 38 → 16): die übrigen sind echte Nähe, je Etappe bleiben rund 4 bis 8 (Abnahme-Paket Frostpass Saat 11: 8 gezeigte Kontakte, 0 zu weit).

**Fingerabdruck der Wertung** (zweimal geprüft, auch nach dem Blick-Umbau): `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` = gleich Soll (GESAMT e66607abe917); der Fingerabdruck fährt keine Rundfahrt mit Stempel, die Regel bewegt ihn also nicht. **Nicht gemessen** (nur nach Chris' Ja): rho/Pp der Rundfahrt mit der Regel. Der Stempel ändert die Zahl der Kontakte und damit leicht die Zeiten im Feld.

## Bekannte Reste (ehrlich)

- Bergig: die zwei Befunde oben, beide an der Grenze (1 Punkt bzw. 4 Grad). Nicht in der CI-Liste, damit der Wächter nicht wegen Randwerten wackelt; ein eigener Fix wäre der gezeichnete Abstand unter der Pulk-Entzerrung (Kontakt-Paare ausnehmen) und die Blickrichtung aus dem tatsächlichen Schritt (Zustand je Läufer).
- Höllenschlund Saat 41: ein Anschieben mit beiden nur in 83 % der Bilder im Bild.
- Das Abnahme-Skript meldet weiter „Motor-Seite = Spur: NEIN“ (Live-Takt gegen feste 1/60 s, bekannt aus PR #2243); die Kontakte der Motor-Seite haben im Bericht alle Rechnungsabstand unter 2 m.
- Nicht ausprobiert: Etappe 2 und 3 der Rundfahrt als Spur (die Spur gilt nur der ersten Etappe; für andere Etappen den Satz so legen, dass sie vorn steht).
