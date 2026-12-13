# Zeitfahren: dichtere Startfolge (14.12.)

**Auftrag (Chris, 13.12.):** Die Läufer sollen sich im Zeitfahren öfter einholen, damit es mehr Interaktion gibt. Ziel etwa ein sichtbarer Kontakt je Rennen. Die 2-m-Regel (PR #2225) bleibt, mehr Kontakte nur über dichtere Felder, nie über größere Abstände.

## Stand 14.12. (Chris: „verkürze mal auf 2 Sekunden Abstand sogar beim T-T“)

Chris hat nach der ersten Fassung (2,75 s) **2,0 s** verlangt. Die Regel `dicht` steht jetzt auf **2,0 s**. Alle Zahlen unten, die 2,75 s nennen, sind die Zwischenmessung.

## Was geändert ist

- Neue Regel `dicht` im bestehenden Stempel `seasonState.zeitfahrenStrecke` (neben `alt` und `lang`): dieselbe lange Strecke (Faktor 1,4), aber **Startabstand 2,0 s statt 3,0 s** (`ZEITFAHREN_STRECKE_PARAMETER.dicht`, Spiegel `ZF_STRECKE_KONSTANTE.dicht` in `arena-engine/62-09`).
- Neue Spiele und neue Saisons ziehen `dicht` (Standard). Eine Saison, die schon `lang` gestempelt trägt, fährt `lang` zu Ende. Gebuchte Spieltage behalten ihre Regel.
- **Rückweg:** `OLY_ZEITFAHREN_STRECKE=lang` (neue Saisons wieder 3,0 s), `=alt` (alte Strecke), Notbremse `=aus-sofort`.
- Die Motor-Vorgabe ohne Umschlag bleibt `lang`, damit GESAMT im Fingerabdruck unverändert ist. Die neue Regel steht als eigene Schutzsumme `ZEITFAHREN-DICHT` (6 Zeilen, mit Kontakt-Regel `neu`).

## Messung bei 2,0 s (Node-Motor, Kontakt `neu`, je 200 Spiele, zwei Saatstämme)

| | 3,0 s (`lang`) | 2,0 s (`dicht`) |
|---|---|---|
| sichtbare Kontakte je Spiel (Rausschub, Abprall, Sturz, Anschieben), Saatstamm 9000 | 0,10 | 1,86 |
| dasselbe, Saatstamm 20000 | 0,24 | 1,02 |
| Spiele mit mindestens einem Kontakt (9000 / 20000) | 20 / 46 von 200 | 199 / 114 von 200 |
| Begegnungen je Spiel (auch ruhiges Überholen) | 6,7 / 6,9 | 12,9 / 13,2 |
| größter Abstand bei einem Kontakt | 2,00 m | 2,00 m |
| rho je Spiel (80 Spiele) | 0,914 | 0,914 (Spannweite 0,036) |
| Pp-Abweichung Saatstamm 1 / 2 | 11,2 / 15,4 | 16,0 / 15,7 |
| Spieldauer (Wanduhr, k=6) | 3:27 | **2:47** |

**Die Spieldauer reißt die Mindestdauer von 3:00.** Grund: die Startstaffel wird mit der Zeitdehnung des Zeitfahrens (etwa 3,6 Wandsekunden je Sim-Sekunde) in Wanduhr umgerechnet, elf Abstände sparen also rund 40 s. Gemessener Ausweg: dieselbe Startfolge mit einer längeren Strecke (Faktor 1,7 statt 1,4) gibt **3:07**, dann aber 2,35 sichtbare Kontakte je Spiel (Faktor 1,9: 3:27 erwartet, aber 7,6 Kontakte, zu viele). Entscheidung steht aus.

## Zwischenstand 2,75 s (erste Fassung, Dauer 3:19)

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
