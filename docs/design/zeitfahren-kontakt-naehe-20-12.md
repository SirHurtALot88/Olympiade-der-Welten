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
- Etappe 2 und 3 der Rundfahrt sind seit der PM-Sichtung vom 20.12. ebenfalls als Spur im CI-Wächter (siehe unten). Der Blick im Zeitfahren der Rundfahrt (Etappe 2) ist seit der zweiten Runde behoben (siehe „Zweite Runde“ unten).

## Nachbesserung nach PM-Sichtung (20.12., Punkt 1: Nähe im Bild)

Die Sichtung der Ereignisbilder (Frostpass flach, Saat 11) fiel durch: im Bild standen Akteur und Ziel mehrere hundert Pixel auseinander. Befund:

1. **Das Bild entstand zu spät.** Das Abnahme-Skript nahm das Bild erst nach dem nächsten Abfragetakt auf (bei 4-facher Geschwindigkeit bis zu 0,5 Rennsekunden nach dem Kontakt); der Angreifer war da schon weitergelaufen. Jetzt hält ein Wächter im Browser das Rennen im ersten Bild nach dem Ereignis an (beim Abprall bei +0,03 s und +0,13 s), das Skript macht das Bild und misst im selben Zustand (Rechnung, Boden, Bild, beide im Bild). Das Rennen läuft dafür mit 1× durch, solange noch Bilder fehlen.
2. **Die Buchung stand nicht auf Abstand.** Alle 8 gezeigten Kontakte haben Rechnungsabstand höchstens 1,37 m, Bodenabstand höchstens 1,71 m und im Bild höchstens 0,64 Figurenhöhen.
3. **Etappe 2 und 3 waren von der Spur nicht gedeckt** (sie gilt nur der ersten Etappe; vier der acht gezeigten Kontakte der ersten Aufnahme stammten aus Etappe 2). Die Spur nimmt jetzt `etappe` (0-basiert): die ersten Etappen laufen stumm vorweg. Etappe 3 (Feld, Frostpass flach, Saaten 7, 11, 23): alte Regel 42 Kontakte und 20 Nähe-Befunde, neue Regel 25 Kontakte und 0; Etappe 2 (Zeitfahren): Nähe 0 mit Stempel (Saaten 7, 11, 23, 5, 13), alte Regel 8. Beide stehen mit Gegenprobe in `tests/arena-sicht-waechter.test.ts`.
4. **Im Pulk war nicht zu erkennen, wer wen trifft.** Neu (nur Anzeige, nur mit Stempel, solange die Kamera einen Kontakt hält): ein Ring unter beiden Figuren (Akteur orange, Ziel weiß), eine Linie am Boden dazwischen und ein kleines Schild „AKTEUR > ZIEL“ mit denselben Kürzeln wie an den Namensschildern (`zfKoMarkeZeichnen`, 61-12). Der Fingerabdruck der Wertung bleibt gleich Soll.
5. Im Skript werden Namen jetzt mit der Streckenposition des Ereignisses auf Läufer abgebildet (Etappe 2 und 3 haben andere Teilnehmer als der Prüfkader, Namen können doppelt vorkommen).

**Server-Standard in compose: „neu“** (PM-Sichtung v2 am 20.12. freigegeben); Rückweg `OLY_ZEITFAHREN_KONTAKT_NAEHE=alt`.

## Zweite Runde (20.12.): Blick im Zeitfahren der Rundfahrt, Kontakt-Kamera wirklich nah

Reine Anzeige, kein Stempel, Fingerabdruck der Wertung gleich Soll.

1. **Blick in Etappe 2 (Zeitfahren der Rundfahrt).** Ursache: Die Läufer stehen dort seitlich versetzt zur Mittellinie (`dd` bis 6 Einheiten). In der Haarnadel fährt der Fuß eine ganz andere Bahn als die Mittellinie, die Figur schaute aber nach der Mittellinie („oben“), lief jedoch nach rechts (bis 98° daneben, Wächter 4 bis 5 Befunde je Saat). Die Blickrichtung aus der **tatsächlichen Bewegung** (WeakMap `zfBlickBew`, 61-09 `zfIsoBlick`) galt nur im Massenstart; sie gilt jetzt auch in jeder Rundfahrt-Etappe (`zfRfGridAn()||zfRfAn()`). Etappe 2, Frostpass flach, Saaten 7/11/23: Blick 4/5/5 Befunde → 0. `frostpass-flach-etappe2` prüft in der CI jetzt **Nähe und Blick**.
2. **Kontakt-Kamera („TACKLE · nah“ war eine Totale).** Ursache: Beim Regie-Halt sprang die Bildmitte hart auf den Kontakt, der **Maßstab aber glitt** in etwa 0,3 s zur Stufe (`k.T += (Tz-k.T)*dt*3`). Das erste Bild nach dem Ereignis (und das Bild, das die Abnahme aufnimmt) stand noch im vorherigen Maßstab (Figur 76 px statt 131 px). Jetzt springt der Maßstab beim Schnitt mit (nur Rundfahrt, `zfRfGridAn()||zfAbsListe`). `zfKontaktMass(halt)` begrenzt ihn so, dass Akteur und Ziel höchstens 55 % der kurzen Bildkante füllen und ein zweiter Kontakt bis 4 m um den Halt im Bild bleibt (Höhe durch 10; bei 1080 px kein Deckel, im Messausschnitt der Spur 470 px etwa 47). Rausschub und Abprall: Stufe `kontakt` (Figur 131 px bei 1080), Anschieben und Hilfe: `nah` (102 px). Abnahme-Bericht nennt je Bild jetzt Stufe und Figurenhöhe in px.
3. **Frostpass bergig** (Rest aus der ersten Runde, nur gemessen, nicht geändert): Saaten 3/8/13/17/41 Etappe 1: Nähe 1/0/0/0/0, Blick 0 (der eine Blick-Befund von vorher ist mit Punkt 1 verschwunden), Kamera 1 in Saat 13 (Anschieben, Ziel nur in 67 % der Bilder im Bild), Weg 0. Weiter nicht in der CI-Liste.
4. **Bekannter Rest, Etappe 2 (Zeitfahren), Kamera:** Saat 23 Anschieben (83 %). In Saat 11 stand früher ein zweiter Kontakt (`raus`) während des Halts auf einem Treibsand-Sturz außerhalb des Bildes; mit dem engeren Deckel ist sie grün. Die Kamera dieser Etappe ist nicht in der CI-Liste.

## Dritte Runde (20.12.): Frostpass bergig sichtbar hoch, Kontakt-Bild 05 nachgeprüft

Reine Anzeige, kein Stempel, Fingerabdruck der Wertung gleich Soll (GESAMT e66607abe917).

1. **Bergig sah flach aus.** Ursache: Echte Berge (Zonen mit `h`, ab 62 Punkten = 5 m „BERG“, Bergwertung, Gipfelmarke, Felsnadeln) gab es nur in der Rundfahrt (Profile in 61-12). Der Streckentyp „Bergig“ im Einzel-Zeitfahren hatte weiter die festen 50/25 Punkte (4 m und 2 m), im Höhenprofil „+4 m auf 18 m“, im Bild eine sanfte Terrassenlandschaft. Jetzt tragen die Zonen des Typs eigene Höhen (61-11, `h`: Berg 70 = 5,6 m, Abfahrt 50, Hügel 70 mit Abfahrt 35, Bergankunft 105 = 8,4 m; am Ziel 12,8 m). Lage und Art der Zonen bleiben gleich, die Rechnung liest `h` nirgends (nur `zfHoehe` in 61-06/61-09/61-10), `bergKosten` und `bergZehr` unverändert. In der Rundfahrt ändert sich nichts (dort ersetzen die Profile aus 61-12 die Zonen). Wächter: `tests/zeitfahren-streckentyp.test.ts` („Bergig … echte Berghöhen“).
2. **Kontakt-Bild 05 (Tidesprinter > Krolach, Frostpass flach, Saat 11).** In der zweiten Aufnahme (v2) standen beide Figuren winzig im Bild („TACKLE · nah“ als Totale); mit dem Maßstab-Schnitt aus der zweiten Runde steht die Kamera mittig auf beiden (Figur 131 px bei 1080, Marke „TID > KRO“). Abstand Rechnung 1,27 m, Boden 1,06 m, im Bild 47 px (0,35 Figurenhöhen), beide im Bild, Blick Abweichung 26° und 22° (erlaubt 69°).
3. **Blick in Etappe 2** (Punkt 2 des Auftrags): nur nachgeprüft, die Behebung steckt in der zweiten Runde (Blick-Wächter grün).

### Nachbesserung nach PM-Sichtung der dritten Runde (20.12.)

- **Kamera im Kontakt-Halt wirklich nah:** Beim Kontakt war die Figur nur 131 px hoch (bei 1080), gefühlt eine Totale. `ZF_KONTAKT_STUFEN` (61-09): im Kontakt-Halt der Rundfahrt nah 56 → 84, kontakt 72 → 108 (Figur 197 px). Der Deckel in `zfKontaktMass` (beide Figuren im Bild, zweiter Kontakt bis 4 m im Bild, Höhe/10) bleibt; im Messausschnitt der Spur (470 px) bleibt er bei 47, die CI-Wächter sehen also dasselbe wie vorher. Nur Bild.
- **Ziel im Ereignisbild:** In Bild 05 war Krolach (Ziel, großer dunkler Golem) zu sehen, der Akteur Tidesprinter stand fast ganz dahinter (Sprite-Überdeckung bei 1,27 m Abstand). Das Abnahme-Skript macht bei „raus“ und „sturz“ jetzt ein zweites Bild 0,15 s nach dem Ereignis (`ereignis-NN-raus-flug.jpg`): das Ziel liegt schon am Boden bzw. wird weggestoßen, der Akteur steht frei daneben, die Linie AKTEUR > ZIEL verbindet beide.
