# Zeitfahren: dichtere Startfolge (14.12.)

**Auftrag (Chris, 13.12.):** Die Läufer sollen sich im Zeitfahren öfter einholen, damit es mehr Interaktion gibt. Ziel etwa ein sichtbarer Kontakt je Rennen. Die 2-m-Regel (PR #2225) bleibt, mehr Kontakte nur über dichtere Felder, nie über größere Abstände.

## Stand 14.12. (Chris: „verkürze mal auf 2 Sekunden Abstand sogar beim T-T“)

Chris hat nach der ersten Fassung (2,75 s) **2,0 s** verlangt. Bei 2,0 s und der alten Strecke fiel die Spieldauer auf 2:47 (Mindestdauer 3:00). Entscheidung des PM, Weg A: **Startabstand 2,0 s und Streckenfaktor 1,7 statt 1,4**. Die Regel `dicht` steht auf diesen beiden Werten. Alle Zahlen im Abschnitt „Zwischenstand“ sind frühere Messungen.

## Was geändert ist

- Neue Regel `dicht` im bestehenden Stempel `seasonState.zeitfahrenStrecke` (neben `alt` und `lang`): **Startabstand 2,0 s statt 3,0 s, Strecke Faktor 1,7 statt 1,4** (`ZEITFAHREN_STRECKE_PARAMETER.dicht`, Spiegel `ZF_STRECKE_KONSTANTE.dicht` in `arena-engine/62-09`). Die Mechanik rechnet je Meter wie vorher, die Strecke ist 21 % länger als `lang`.
- Neue Spiele und neue Saisons ziehen `dicht` (Standard). Eine Saison, die schon `lang` gestempelt trägt, fährt `lang` zu Ende. Gebuchte Spieltage behalten ihre Regel.
- **Rückweg:** `OLY_ZEITFAHREN_STRECKE=lang` (neue Saisons wieder 3,0 s und Faktor 1,4), `=alt` (alte Strecke), Notbremse `=aus-sofort`.
- Die Motor-Vorgabe ohne Umschlag bleibt `lang`, damit GESAMT im Fingerabdruck unverändert ist. Die neue Regel steht als eigene Schutzsumme `ZEITFAHREN-DICHT` (6 Zeilen, mit Kontakt-Regel `neu`).

## Messung (Node-Motor, Kontakt `neu`, je 200 Spiele, zwei Saatstämme)

| | `lang` (3,0 s, Faktor 1,4) | `dicht` (2,0 s, Faktor 1,7) |
|---|---|---|
| gegnerische Kontakte je Spiel (Rausschub, Abprall, Sturz), Saatstamm 9000 / 20000 | 0,10 / 0,24 | **1,82 / 2,03** |
| dazu Teamhilfe (Anschieben, Hilfe) je Spiel | 0 | 0,63 / 0,63 |
| Spiele mit mindestens einem Kontakt (ohne Teamhilfe) | 20 / 46 von 200 | 171 / 188 von 200 |
| Begegnungen je Spiel (auch ruhiges Überholen) | 6,7 / 6,9 | 19,1 / 18,8 |
| größter Abstand bei einem Kontakt | 2,00 m | **2,00 m** |
| rho je Spiel (80 Spiele) | 0,914 | **0,915** (Spannweite 0,032) |
| Pp-Abweichung Saatstamm 1 / 2 | 11,2 / 15,4 | **14,4 / 14,6** |
| Spieldauer (Wanduhr, k=6) | 3:27 | **3:06** |

Zwischenschritte zur Dauer bei 2,0 s: Faktor 1,4 gibt 2:47 (zu kurz, 1,9 gegnerische Kontakte), Faktor 1,7 gibt 3:06, Faktor 1,9 gäbe etwa 3:27, dann aber 7,6 Kontakte je Spiel (zu viele). Die Startstaffel wird mit der Zeitdehnung des Zeitfahrens (etwa 3,6 Wandsekunden je Sim-Sekunde) in Wanduhr umgerechnet, elf Abstände sparen sonst rund 40 s.

Chris' Ziel war etwa ein sichtbarer Kontakt je Rennen. Mit 2,0 s liegt es bei etwa zwei gegnerischen Kontakten, das ist Chris' ausdrücklicher Wunsch (2 Sekunden). Wer weniger will, nimmt 2,4 s.

## Abnahme

- **rho** 0,915 (Schranke 0,75, Ziel 0,80, angestrebt 0,85). **Pp** 14,4 und 14,6 (Pflichtschranke 25, Optimum unter 15 erfüllt). **Dauer** 3:06 (3 bis 5 Minuten). Größter Kontaktabstand 2,00 m, die 2-m-Regel hält.
- **Fingerabdruck:** GESAMT `651201f3ecfb` unverändert; `ZEITFAHREN-DICHT b511d15f55ac` (6 Zeilen) in `data/generated/wertung-fingerabdruck-soll.json`.
- **Tests:** `tests/zeitfahren-strecke-28-11.test.ts` (Stempel, Schalter, Rückweg, Konstanten, Umschlag `dicht`) und 23 Wächter-Dateien.

## Bildfolge (Sichtprüfung)

`battle-mode.html`, Höllenschlund, `dicht`, Kontakt `neu`, Saat 1, 1920×1080 bei zweifacher Auflösung: `/mnt/project-files/zeitfahren-startabstand/bildfolge-2s-faktor17-1876.jpg`, Protokoll `protokoll-2s-faktor17-saat1.json`. Krag'Zul holt Lava Golem ein (Nahaufnahme „Einholen: Krag'Zul 2 m dahinter“), beide stehen im Bild direkt nebeneinander, bei 11,58 s Abprall mit 1,99 m Abstand in der Rechnung, die Kamera bleibt auf dem Paar. Ein Rausschub bei 2,0 s und Faktor 1,4 ist in `bildfolge-kontakt-2s-1876.jpg` zu sehen (Tidesprinter und Draco, 1,77 m, „Rausgetackelt“). Im Live-Feld der Motor-Seite trat bei Faktor 1,7 in den geprüften Saaten kein Rausschub auf, die Zählung über 400 Spiele im Node-Motor zeigt 263 und 292 Rausschübe je 200 Spiele, alle mit Abstand höchstens 2,00 m.

## Zwischenstand 2,75 s und Strecke Faktor 1,4 (erste Fassung, Dauer 3:19)

Sehr steiler Hebel zwischen 3,0 und 2,6 s, dann flacher (bei 2,0 s etwa 1 bis 2 sichtbare Kontakte):

| Startabstand | Begegnungen je Spiel | Rempler (davon Rausschub, Sturz) | Abprall | Hilfe | sichtbar je Spiel |
|---|---|---|---|---|---|
| 3,0 s | 6,7 | 0,13 | 0,10 | 0,00 | 0,23 |
| 2,8 s | 8,1 | 0,59 | 0,10 | 0,00 | 0,69 |
| 2,75 s | 8,8 | 0,96 (0,74; 0,12) | 0,11 | 0,00 | 1,07 |
| 2,7 s | 9,3 | 1,43 | 0,15 | 0,01 | 1,59 |
| 2,6 s | 10,3 | 2,34 | 0,21 | 0,03 | 2,58 |
| 2,0 s (40 Spiele) | 13,1 | 1,50 | 0,20 | 0,25 | 1,95 |

„Sichtbar“ = Rempler + Abprall + Hilfe (Rausschub und Sturz sind Folgen eines Rempler). Bei 2,75 s: rho 0,914, Pp 14,8 / 16,6, Dauer 3:19.

## Abnahme (2,0 s)

- **rho:** 0,914, Schranke 0,75 / Ziel 0,80 / angestrebt 0,85 erfüllt. **Pp:** 16,0 und 15,7, Pflichtschranke 25 erfüllt, Optimum unter 15 verfehlt (vorher 11,2 / 15,4).
- **Dauer:** 2:47, Mindestdauer 3:00 **nicht** erfüllt (siehe oben).
- **Fingerabdruck:** GESAMT `651201f3ecfb` unverändert; `ZEITFAHREN-DICHT 714165c09891` (6 Zeilen) in `data/generated/wertung-fingerabdruck-soll.json`.
- **Tests:** `tests/zeitfahren-strecke-28-11.test.ts` (Stempel, Schalter, Rückweg, Konstanten, Umschlag `dicht`) und 23 Wächter-Dateien.

## Bildfolge (Sichtprüfung, 2,0 s)

`battle-mode.html`, Höllenschlund, `dicht`, Kontakt `neu`, Saat 6, 1920×1080 bei zweifacher Auflösung: `/mnt/project-files/zeitfahren-startabstand/bildfolge-kontakt-2s-1876.jpg`, Protokoll `protokoll-2s-saat6.json`. Tidesprinter holt Draco ein (Rechnung: 1,77 m), im Bild stehen beide direkt beieinander, Einblendung „RAUSGETACKELT“, die Kamera hält auf dem Paar, danach überholt Tidesprinter.
**Grenze:** Die Kamera schneidet erst beim Ereignis auf das Paar, die Annäherung läuft noch auf einem anderen Läufer (Regie aus #2207, eigener späterer Schritt).

## Gilt nicht für

Das Kader-Beispiel der Motor-Seite ist ein festes Demo-Feld. In der Liga hängt die Zahl der Kontakte an der Stärke-Streuung der beiden Teams. Nach dem Ausrollen die Kontakte je Spieltag nachzählen.
