# Tempo je Disziplin angleichen (Punkt y, 28.11.)

Auslöser (Chris): „bei einigen diszis ist die pace viel zu hoch wie bei ispy“ und „bei anderen ist sie zu langsam von der
Bewegungsgeschwindigkeit her“. Gemeint ist die **gezeigte** Geschwindigkeit bei Tempo 1×. Die Wertung bleibt unberührt:
Fingerabdruck GESAMT `bcabd8088b9d` vorher wie nachher (auf main nach dem Merge mit Basketball, Verletzung und Kampf ebenso unverändert: `aaad43ff834a`), alle Schutzsummen gleich; Anzeige-Treue (gezeigt = gebucht) für I-Spy
und Eiskunstlauf 12/12.

## Messung

`scripts/miss-tempo-je-disziplin.mjs` (1920×1080, Tempo 1×, Motor-Seite `battle-mode.html`, kein Dev-Server). Die Engine wird
beim Laden um einen lesenden Haken am Eingang von `zeichnePixelFigur` ergänzt (Messung, kein Eingriff in die Datei). Je Figur
wird alle 250 ms die Strecke in **Figurenhöhen pro Sekunde** gemessen (Figurenhöhe = `HOEHEN_BEZUG × G`), dazu Ticker-Zeilen
pro Minute und die Anzeige-Dauer. „Lauf“ = Mittel aller Fenster über 1,0 Figurenhöhen/s. Die Messdaten stehen in
`data/generated/tempo-je-disziplin.json`. Messrauschen: etwa ±15 % von Lauf zu Lauf; Kampf-Disziplinen streuen auch in der
Dauer stark je Spiel (Battlefield 131–295 s ohne jede Änderung).

## Zielband

* **Dauer 50–300 s** (die bestehende E2-Leitplanke), Ausnahmen mit Chris-Vorgabe bleiben: Basketball, Hockey, Gewichtheben.
  Spurt hat zusätzlich sein Ziel 3:00 ± 15 %.
* **Laufen** der bewegten Figuren etwa 1–3 Figurenhöhen/s: darunter wirkt es kriechend, darüber hetzend.
* Das Band ist eine Leitlinie; Tempo und Dauer hängen an derselben Stellschraube (Zeit), deshalb gewinnt bei Konflikt die Dauer-Vorgabe.

## Ergebnis (Tempo 1×)

| Disziplin | Dauer vorher → nachher | Lauf vorher → nachher | Eingriff |
|---|---|---|---|
| I-Spy | 65 s → 141 s | 8,3 → 4,9 (p95 19 → 10) | ZEIT_DEHNUNG 2,1 |
| Eiskunstlauf | 62 s → 110 s | 4,3 → 3,5 | ZEIT_DEHNUNG 1,35 |
| Spurt (klassisch) | 216 s → 172 s | 1,4 → 1,4 (Spitze 1,24 → 1,29) | ANZEIGE_BREMSE 0,75 |
| Zeitfahren | 96 s → 72 s, **seit 28.11. 202 s** | 1,8 → 1,4, **seit 28.11. 1,76** | ~~ANZEIGE_BREMSE 0,7~~ zurückgenommen (s. unten) |
| Climbing (Canyon) | 32 s → 58 s | 1,5 → 1,6 | ANZEIGE_BREMSE 1,7 |
| Takeshi | 129 s | 1,5 | unverändert (Chris 22.11. wollte es langsamer, Bremse 2) |
| TDM | 56 s | Figuren stehen und schießen, Lauf kaum | unverändert |
| Mini-DM | 106 s | 2,2 | unverändert |
| Battlefield (Duell) | 131–295 s | 2,4 | unverändert (Pod-Ziel 3:30 läuft unter derselben Disziplin) |
| Basketball / Football / Hockey | 567 / 283 / 521 s | 2,6 / 4,2 / 2,1 | unverändert (Chris-Vorgaben, Dauer 4×-hochgerechnet) |
| Gewichtheben | 462 s | Figuren stehen | unverändert (Chris: 4–8 s je Versuch) |
| Showcase | 160 s | 6,3 (Spitzen) | unverändert |
| Breaking, Wettessen, Speed-Schach | 155 / 63 / 63 s | Figuren stehen | unverändert |
| Tennis, Fechten, Staffel | 62 / 111 / 226 s | 1–3 | unverändert |

**Nachtrag 28.11. (Zeitfahren, `docs/design/zeitfahren-laenger-28-11.md`):** Der Raffer 0,7 lief Chris' Wunsch entgegen („beim time
trial koennten die strecken noch was laenger werden und die zeitabstaende wo die spieler starten damit man mehr fokus auf einzelne
hat“) und ist zurückgenommen. **Das Zeitfahren bekommt keinen Anzeige-Faktor unter 1.** Die Dauer kommt jetzt aus der längeren
Strecke (×1,4) und dem größeren Startabstand (2,6 Sim-s) per Stempel `seasonState.zeitfahrenStrecke`: 202 s mit dem Beispielkader der
Motor-Seite, etwa 186 s mit echten Kadern, Lauf 1,76 Figurenhöhen/s (Messung in `data/generated/tempo-je-disziplin.json`).

**Nachtrag 29.11. (`docs/design/spieldauer-angleichen-29-11.md`):** Chris: Spurt, Staffel und Takeshi „sollen nicht unbedingt kürzer werden
... wenigstens irgendwo zwischen 3 und 5 Minuten“. Der Spurt-Raffer 0,75 ist zurückgenommen, Takeshi läuft mit Bremse 3,2, I-Spy mit
Dehnung 3,0, Tennis neu mit Dehnung 3,0. Die Dauer wird seitdem mit `scripts/miss-spieldauer.mjs` gemessen (Sechzigstel bis `vorbei()` × Bremse,
gegengeprüft mit der Playwright-Uhr). Mehrere Dauern oben waren unter Last zu lang gemessen (Showcase 160 s, tatsächlich 60 s; Eiskunstlauf 110 s,
tatsächlich 84 s); die Tabelle im neuen Dokument ersetzt sie.

## Wie

* `ANZEIGE_BREMSE` (nur `loop()`: weniger/mehr Sechzigstel je Wandsekunde, Ticks bleiben das feste 1/60 der Buchung; Kampf,
  Feld und Bahn laufen mit Render-Interpolation, also ohne Ruckeln). Neu: Faktoren < 1 („Raffer“), HUD-Wort „Zeitlupe ×k“ bzw.
  „Raffer ×k“ in allen Phasen-Anzeigen, Format-Weichen (Spurt nur klassisch, Climbing nur Canyon).
* Bühnen haben **keine** Render-Interpolation; eine Bremse gäbe dort Ticks nur in manchen Bildern. I-Spy und Eiskunstlauf laufen
  deshalb über `ZEIT_DEHNUNG` (kleinerer Zeitschritt in jedem Tick, gleichmäßig). Gebucht wird weiter mit festem 1/60; der
  Fingerabdruck bewegt sich nicht.

## Sichtprüfung

Bildfolgen (6 Bilder, 0,7 s Abstand, ab 14 s) vorher/nachher unter `docs/design/tempo-je-disziplin-28-11/<disziplin>-vorher|nachher.jpg`
für I-Spy, Eiskunstlauf, Spurt, Zeitfahren, Climbing. Angesehen: I-Spy rückt in derselben Wandzeit von Zug 7→9 auf Zug 4→5
(Figuren legen je Bild die gut halbe Strecke zurück, Laufwege lesbar), Spurt und Climbing zeigen keine Sprünge oder
Doppelbilder, Bewegung gleichmäßig. Eine Flüssigkeits-Messung am Bildabstand wurde nicht gesondert gefahren.

## Offen / für Chris

* Spurt/Staffel/Takeshi laufen wegen der Dauer-Vorgaben (3:00, Takeshi „zu schnell vorbei“) weiter mit nur ~1,4 Figurenhöhen/s;
  schneller geht nur, wenn die Dauer kürzer wird (Entscheidung nötig).
* I-Spy läuft nach der Dehnung immer noch mit ~5 Figurenhöhen/s im Lauf (Halle ≈ 25 Figurenhöhen breit); 3 würde ~200 s Dauer kosten.
* TDM/Mini-DM/Battlefield: Figuren bewegen sich im Gefecht wenig; das ist Mechanik, keine Anzeige-Frage.
* Messung neu fahren: `node scripts/miss-tempo-je-disziplin.mjs [disziplin ...] --fenster=400 --ohne-dauer`; Bildfolge:
  `node scripts/screenshot-tempo-folge.mjs <disziplin> <ordner> [--engine-alt=<datei>]`.
