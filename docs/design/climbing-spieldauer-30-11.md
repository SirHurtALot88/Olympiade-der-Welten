# Climbing (Canyon): Spieldauer, Messung und Befund (30.11.)

Auftrag: Climbing ins Zielband (Chris 29.11.: mindestens 3 Minuten, etwa 3 bis 5, hoechstens 6), bevorzugt als reine Anzeige.
**Ergebnis: als reine Anzeige nicht ohne Zeitlupen-Eindruck erreichbar. Engine unveraendert, Fingerabdruck unberuehrt. Empfehlung:
Inhaltsausbau (Abschnitt 4), nicht gebaut, weil er die Wertung bewegt.**

## 1. Stimmt die Messung? Ja.

`miss-spieldauer.mjs` zaehlt Sechzigstel bis `vorbei()` mal Bremse; Anpfiff-Countdown, Endstand-Nachlauf und Figuren-Warten sind
bewusst nicht enthalten (feste Zuschlaege, fuer alle gleich). Die Gegenprobe `--uhr` (Playwright-Uhr, 60 Bilder/s) liegt bei
Climbing **niedriger**, 56-58 s statt 88 s, und das ist erklaert: `bahnRestRaffer()` (18.11.) laesst den Rest 3-fach laufen, sobald der
Erste oben ist und man 4 s Zuschauzeit seinen Moment gesehen hat. Vorlauf und Vorstellung zaehlen in keiner der beiden Messungen mit.
Beide Zahlen liegen weit unter 180 s.

## 2. Alle zwanzig bei 1x (Sechzigstel x Bremse / Wandzeit `--uhr`)

| Disziplin | Sechzigstel x Bremse | Wand (`--uhr`) | | Disziplin | Sechzigstel x Bremse | Wand (`--uhr`) |
|---|---:|---:|---|---|---:|---:|
| tdm | 57 s | 60 s | | speed-schach | 222 s | 222 s |
| mini-dm | 74 s | 74 s | | i-spy | 186 s | 186 s |
| battlefield | 162 s | 160 s | | tennis | 182 s | 182 s |
| basketball | 355 s | 356 s | | fechten | 98 s | 98 s |
| football | 284 s | 284 s | | spurt | 219 s | 214 s |
| hockey | 484 s | 484 s | | time-trial | 220 s | 220 s |
| gewichtheben | 442 s | 442 s | | **climbing** | **88 s** | **58 s** |
| showcase | 186 s | 186 s | | staffel | 213 s | 212 s |
| eiskunstlauf | 84 s | 84 s | | takeshis-castle | 214 s | 212 s |
| breaking | 125 s | 132 s | | wettessen | 188 s | 188 s |

Unter 180 s liegen ausser Climbing: **TDM 57, Mini-DM 74, Eiskunstlauf 84, Fechten 98, Breaking 125-132** und das Battlefield-Duell
(162; der Vierer-Pod, den die Liga zeigt, steht bei ~218 s). Ueber 360 s: Hockey 484 und Gewichtheben 442 (Basketball 355 knapp im Band).
Das sind Duell-Messungen; Pod-Anzeigen (Staffel, Takeshi, Battlefield, Bahn-Pod) wurden hier nicht neu gemessen.

## 3. Reine Anzeige (ANZEIGE_BREMSE.climbing) gegen Bewegung

Die Zahl der Sechzigstel ist fest (31 Sim-s Canyon mal Dehnung 1,6). Nur die Bremse streckt. Gemessen mit `--engine-alt` und
`--saaten=1,7`; Figurentempo nach der Doku vom 28.11. (1,61 Figurenhoehen/s bei Bremse 1,7; Band 1-3, darunter kriechend):

| Bremse | Restraffer | Sechzigstel x Bremse | Wand (`--uhr`) | Figurentempo (umgerechnet) |
|---:|---:|---:|---:|---:|
| 1,7 (heute) | 3 | 88 s | 58 s | 1,6 |
| 2,5 | 3 | 130 s | - | 1,1 |
| 2,5 | 1,5 | - | 106 s | 1,1 |
| 2,5 | 1 | 130 s | 130 s | 1,1 |
| 3,5 | 1 | 182 s | **180 s** | **0,78** |

Nur Bremse 3,5 ohne Restraffer erreicht 3 Minuten, und das mit 0,78 Figurenhoehen/s, also unter dem Band. Die Bildfolge
(`vorher-00..04.jpg` gegen `nachher-b3.5-00..04.jpg`, 1920x1080, je 1 s Abstand ab 20 s) zeigt es: im Original rueckt das Feld
in vier Sekunden sichtbar die Wand hinauf, mit Bremse 3,5 bleibt die Gruppe fast an derselben Stelle, die Kletterer wirken zaeh.
Einzelbilder ohne Sprung, Stapel oder Zittern, aber Bewegung und Ticker (4 gegen 27 Ereignisse/min) werden duenn: 180 s lang
dasselbe Bild mit halber Geschwindigkeit. Mit Bremse 2,5 bleibt die Bewegung im Band, die Dauer aber bei 106-130 s.

**Einschaetzung: reine Dehnung ist hier die falsche Stellschraube.** Der Inhalt (eine Wand, ~31 Sim-s) ist fuer drei Minuten zu kurz;
Dasselbe hatte `spieldauer-angleichen-29-11.md` Abschnitt 5 schon vermerkt (`ausnahmeDauer` in `tempo-je-disziplin.json`).
Deshalb **keine Engine-Aenderung** in diesem Commit; `GESAMT 14f05085891d` und alle Schutzsummen sind damit unveraendert.

## 4. Vorschlag (nicht gebaut, braucht Rueckmeldung)

Muster Buehnen-Inhalt vom 29.11.: **zwei bis drei Durchgaenge am Canyon**, z. B. Aufstieg Nord (Kraftweg betont), Aufstieg Sued
(Technik/Ausdauer-Weg) und optional ein kurzer Finale-Anstieg, Punkte je Durchgang nach Platz, Summe entscheidet; zwischen den
Durchgaengen 3 Sim-s Zwischenstand. Rechnung: 2 Durchgaenge x ~58 s Wand + Pause ~ 2:05, 3 Durchgaenge ~ 3:05 bei Bremse 1,7 und
heutigem Restraffer, ohne Zeitlupe. Das bewegt `spiele climbing` (Wertung, Fingerabdruck, rho-/Pp-Neumessung, neue Stempelregel mit
Rueckweg-Schalter nach dem Muster `buehneInhalt`); darum erst nach Chris' Okay. Alternative ohne Wertungsaenderung: Bremse 2,5 und
Restraffer 1 (130 s), Figuren bleiben im Band, Ziel aber nur zu etwa 70 % erreicht.

## 5. Dateien

Bilder: `docs/design/climbing-spieldauer-30-11/`. Messhebel: `scripts/miss-spieldauer.mjs climbing [--uhr] [--engine-alt=datei]`.
