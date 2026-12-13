# Zeitfahren: dichtere Startfolge (14.12.)

**Auftrag (Chris, 13.12.):** Die Läufer sollen sich im Zeitfahren öfter einholen, damit es mehr Interaktion gibt. Ziel etwa ein sichtbarer Kontakt je Rennen. Die 2-m-Regel (PR #2225) bleibt, mehr Kontakte nur über dichtere Felder, nie über größere Abstände.

## Was geändert ist

- Neue Regel `dicht` im bestehenden Stempel `seasonState.zeitfahrenStrecke` (neben `alt` und `lang`): dieselbe lange Strecke (Faktor 1,4), aber **Startabstand 2,75 s statt 3,0 s** (`ZEITFAHREN_STRECKE_PARAMETER.dicht`, Spiegel `ZF_STRECKE_KONSTANTE.dicht` in `arena-engine/62-09`).
- Neue Spiele und neue Saisons ziehen `dicht` (Standard). Eine Saison, die schon `lang` gestempelt trägt, fährt `lang` zu Ende. Gebuchte Spieltage behalten ihre Regel.
- **Rückweg:** `OLY_ZEITFAHREN_STRECKE=lang` (neue Saisons wieder 3,0 s), `=alt` (alte Strecke), Notbremse `=aus-sofort`.
- Die Motor-Vorgabe ohne Umschlag bleibt `lang`, damit GESAMT im Fingerabdruck unverändert ist. Die neue Regel steht als eigene Schutzsumme `ZEITFAHREN-DICHT` (6 Zeilen, mit Kontakt-Regel `neu`).

## Warum 2,75 s

Die Fahrer starten im Abstand je Startplatz, Favorit zuletzt, die Teams im Wechsel. Ein schnellerer Hintermann holt den Vordermann ein, sobald seine Zeitvorgabe größer ist als der Startabstand. Das Feld ist nach Stärke geordnet, deshalb liegt die Einholrate genau um den Startabstand herum und reagiert **sehr steil**:

| Startabstand | Begegnungen je Spiel | Rempler (davon Rausschub, Sturz) | Abprall | Hilfe | sichtbar je Spiel |
|---|---|---|---|---|---|
| 3,0 s (vorher) | 6,7 | 0,13 | 0,10 | 0,00 | 0,23 |
| 2,8 s | 8,1 | 0,59 | 0,10 | 0,00 | 0,69 |
| **2,75 s (neu)** | 8,8 | 0,96 (0,74; 0,12) | 0,11 | 0,00 | **1,07** |
| 2,7 s | 9,3 | 1,43 | 0,15 | 0,01 | 1,59 |
| 2,6 s | 10,3 | 2,34 | 0,21 | 0,03 | 2,58 |
| 2,0 s | 13,1 | 1,50 | 0,20 | 0,25 | 1,95 |

„Sichtbar“ = Rempler + Abprall + Hilfe (Rausschub und Sturz sind Folgen eines Rempler und nicht doppelt gezählt). Begegnungen enthalten auch ruhiges Überholen (Platz machen, Tür zu).

(Node-Motor, 120 bis 200 Spiele je Zeile, Saaten ab 7000, Kontakt-Regel `neu`; `scripts/miss-bahn-kontakt.mjs` bzw. Messhebel `zeitfahrenStrecke({faktor:1.4,startAbstand:x})`.) **Nicht unter 2,7 s gehen**, sonst werden es sofort vier bis fünf Tackles je Rennen. Die Kette ist selbstverstärkend: wer rausgeschoben wird, steht, und der nächste Hintermann holt auf.

Zweite Messung mit anderen Saaten (200 Spiele ab 9000): `lang` 0,11 sichtbare Kontakte je Spiel (Rausschub 7, Abprall 14, 20 von 200 Spielen mit einem Kontakt), `dicht` **1,05 je Spiel** (Rausschub 176, Lava-Sturz 13, Abprall 20; 147 von 200 Spielen mit mindestens einem Kontakt). Größter gemessener Abstand bei Kontakt in allen Läufen: 2,00 m.

## Abnahme

- **rho je Spiel:** 0,914 (3,0 s) und 0,914 (2,75 s), Spannweite 0,032 und 0,030 (`miss-alle-disziplinen.mjs 40 time-trial --node`, Kontakt `neu`). Schranke 0,75 / Ziel 0,80 / angestrebt 0,85 erfüllt.
- **Pp-Abweichung:** Saatstamm 1: 11,2 (3,0 s) und 14,8 (2,75 s); Saatstamm 2 (`--saat-versatz=10000000`): 15,4 und 16,6. Pflichtschranke 25 erfüllt, das Optimum unter 15 knapp verfehlt (vorher schon bei 15,4 im zweiten Stamm).
- **Spieldauer** (`miss-spieldauer-gebucht.mjs time-trial --k=6`, Wanduhr, Kontakt `neu`): 3:27 (3,0 s) und 3:19 (2,75 s). Beide im Rahmen 3 bis 5 Minuten, keine Zeitlupe.
- **Fingerabdruck:** GESAMT `651201f3ecfb` unverändert; neu `ZEITFAHREN-DICHT f3dc8830619d` (6 Zeilen) in `data/generated/wertung-fingerabdruck-soll.json`.
- **Tests:** `tests/zeitfahren-strecke-28-11.test.ts` (Stempel, Schalter, Rückweg, Motor-Konstanten, Umschlag `dicht`), dazu 273 Tests der Format- und Stempel-Wächter grün.

## Bildfolge (Sichtprüfung)

Aufnahme der Motor-Seite `battle-mode.html`, Höllenschlund-Welt, `dicht`, Kontakt `neu`, Saat 1, 1920×1080 bei zweifacher Auflösung, Bilder in `/mnt/project-files/zeitfahren-startabstand/` (`bildfolge-kontakt-dicht-1876.jpg`, Protokoll `protokoll-saat1.json`):

- Tidesprinter holt Draco bei 54,5 % der Strecke ein, Abstand in der Rechnung 1,93 m, Rausschub. Im Bild stehen beide direkt beieinander, nach dem Schnitt der Regie liegt Draco am Wegrand, Tidesprinter überholt (Abstand wächst danach in der Rechnung von 0,8 m auf 8,8 m über 1,4 s).
- Die gerechnete Aktion ist sichtbar: Einblendung „RAUSGETACKELT“, Kamera hält auf beiden, Zielzeit-Einblender folgt erst danach.
- **Grenze:** Die Kamera schneidet erst beim Ereignis auf das Paar, die Annäherung davor läuft noch auf einem anderen Läufer (bestehende Regie aus #2207, nicht Teil dieses PRs). Ein eigener Regie-Fix, der schon beim Einholen (Abstand unter etwa 6 m) umschaltet, wäre die sinnvolle Folge.

## Gilt nicht für

Das Kader-Beispiel der Motor-Seite ist ein festes Demo-Feld (dort trifft fast immer Tidesprinter auf Draco). In der Liga hängt die Zahl der Kontakte an der Stärke-Streuung der beiden echten Teams; die Messung oben läuft über die Kader-Familie des Messskripts. Nach dem Ausrollen die Zählung je Spieltag in den echten Spielständen nachsehen (`bahnKontaktStand()` bzw. Buchung) und bei Bedarf den Abstand in Zehntelschritten nachziehen (Stempelwert, kein Neubau).
