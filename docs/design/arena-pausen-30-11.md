# Arena-Pausen (30.11.)

Auftrag (Chris, 30.11.): „die Pausen haben auch nicht funktioniert zum Teil wie bei Basketball da gehts einfach weiter“, danach genauer:
im Basketball zeigt das HUD bei der Viertel- bzw. Halbzeitpause „Pause“, aber Figuren, Ball, Uhr und Punkte laufen weiter.
Nur Anzeige und Steuerung. Wertungs-Fingerabdruck vorher und nachher **GESAMT 14f05085891d** (93 Einträge, `--node`). Abspieltempo, `ANZEIGE_BREMSE` und `ZEIT_DEHNUNG` unberührt.

## Ursachen und Änderungen

| # | Fehler | Ursache | Änderung |
|---|---|---|---|
| 1 | **Spielpause (Viertel/Drittel/Halbzeit) läuft einfach weiter** (Basketball, Hockey, Football) | `starteViertelpause` blendet die Tafel in **Wandzeit** ein (`vpSichtbarBis`, 2 s, Halbzeit 3,6 s), die Simulation pausiert aber nur **1,0 s Sendezeit** (Rangtreue, `periodenPause` darf nicht wachsen). `loop()` sammelte hinter der Tafel weiter `acc` an: gemessen Uhr `Q2 1:21 → 1:19` und 95 % Bildänderung, während „Pause“ stand. | `loop()` (Engine): `spielpauseHaelt()` – solange die Tafel eingeblendet ist, wächst `acc` nicht und `stepFloats()` ruht. Die Ticks selbst (Festschritt 1/60) sind dieselben, die Sonden-/Wertungswege kennen die Haltung nicht (`sondenAktiv`/`done` schließen sie aus). |
| 2 | Tafel läuft bei **Leertasten-Pause** weiter ab | `vpSichtbarBis` ist Wandzeit. | `loop()` schiebt `vpSichtbarBis` bei `!running` um `dt` nach hinten: nach „Weiter“ steht der Rest der Tafel dort, wo er war. |
| 3 | **Leertaste greift nicht, wenn ein anderer Knopf den Fokus hat** (Tempo, Vollbild, Ton …) | `ArenaHudErlebnis` (`danach`) und `hudTaste` der Engine ließen Knöpfe ausdrücklich aus (`tagName === "BUTTON"`); der Browser klickte dann den fokussierten Knopf (z. B. Tempo statt Pause). | HUD nimmt die Leertaste in der **Fangphase** (`vorher`, wie 1-4/H/F) und löst `#play` bzw. `#mdffaStart` aus; `keyup` der Leertaste wird abgefangen (Browser-Klick beim Loslassen). Dasselbe in `hudTaste`/`hudTasteHoch` der Engine (ohne React-Hülle). |
| 4 | **Mini-DM hatte gar keine Pause** | Die Rundenshow ist eine `setTimeout`-Kette; `#mdffaStart` sperrt sich nach dem Start, die Leertaste fand keinen Knopf; die Eckkarten-Bühne zählt in Wandzeit. | `mdffaPlane()` statt `setTimeout` (Restzeit des laufenden Schritts bleibt), `mdffaPauseUmschalten()`, Bühnenuhr `jetzt()` friert ein, `#mdffaStart` bleibt als **Pause/Weiter** bedienbar, CSS `.mdffa-pausiert` hält Animationen an. |
| 5 | Banner/Einblender verschwinden oder erscheinen **während** der Pause von selbst (Fechten: „ZWISCHENSTAND – Periodenende“ tauchte 5 s nach dem Anhalten auf) | Wandzeit-Timer: Callout-Banner (`calloutTimer`), HUD-Einblender (`hudEinblenderTimer`), Fecht-Periodenbündel (`fechtPeriodenQuietT/MaxT`). | `ptSet/ptClear/ptPause`: dieselben Timer halten mit `running` an und laufen mit der Restzeit weiter; CSS-Animation von `#hudEinblender`/`#bbugcallout` pausiert. |

Alle neuen Zustände liegen in Modulvariablen, keine neuen Felder an Läufer-/Spielerobjekten.

Nicht angefasst: die ältere Stage-Arena (`DisciplineStageNativeArena.tsx`, Etappen-Enthüllung im normalen Spieltagsablauf). Sie hat eine eigene, **abgeschaltete** Perioden-Pause (Häkchen „Nach jedem Viertel pausieren“, Etappen statt Spielminuten); das echte Spiel läuft in der Battle-Arena. Falls Chris sie dort ebenfalls wünscht, wäre das ein eigener Auftrag.

Restbeobachtung: Das HUD schreibt „· PAUSE“ aus der Sim-Phase `fsLive.viertelpause`; nach der Tafel läuft diese 1,0 s Sendezeit noch zu Ende (Figuren stellen sich auf), wie zuvor.

## Prüfung im echten Spiel (1920×1080, Dev-Server auf Spielstand-Kopie, Playwright)

`scripts/pruefe-arena-pausen.mjs` (unter `flock /tmp/oly-aufnahme.lock`): Spiel starten, Tempo 4×, Leertaste, 3 s warten, zwei Aufnahmen der Leinwand im Abstand 2 s plus Uhr/Fortschritt/Ticker/Punkte, danach zweite Leertaste und Fortsetzung prüfen. Varianten: Fokus auf dem Spiel, Fokus auf einem anderen Knopf (Tempo), Vollbild (Stichprobe Basketball, Hockey, Mini-DM, Spurt). Spielpause: Tafel abwarten, in ihrem Fenster nur lesen (Uhr, Fortschritt, Punkte unverändert), danach Tafel weg und Spiel weiter. TDM bei Tempo 1× (bei 4× endet das Gefecht vor dem Test; ein Leertasten-Druck nach Ende startet ein neues Spiel). Aufnahmen und Messzeilen: `docs/design/arena-pausen-30-11/` (`*-pause-a/b.jpg` = Bildpaar im Abstand 2 s unter Pause, `*.jsonl` = Rohmessung).

| Disziplin | Leertaste hält | setzt fort | Fokus auf anderem Knopf | Spielpause sichtbar (Spiel steht, danach weiter) |
|---|---|---|---|---|
| Hockey | ja | ja | ja | ja, „Ende 1. Drittel“, Tafel ~2,0 s |
| Basketball | ja | ja | ja | ja, „Ende 1. Viertel – Stand 11:9“, ~2,0 s; **vorher: Uhr lief weiter** |
| Football | ja | ja | ja | ja, „Ende 1. Viertel – Stand 14:7“, ~2,1 s |
| TDM (1×) | ja | ja | ja | entfällt |
| Battlefield | ja | ja | ja | entfällt |
| Mini-DM | ja (neu) | ja | ja | entfällt |
| Tennis | ja | ja | ja | entfällt |
| Fechten | ja (nach Fix 5) | ja | ja | entfällt |
| Breaking | ja | ja | ja | entfällt |
| Gewichtheben | ja | ja | ja | entfällt |
| Showcase | ja | ja | ja | entfällt |
| Wettessen | ja | ja | ja | entfällt |
| Speed-Schach | ja | ja | ja | entfällt |
| Eiskunstlauf | ja | ja | ja | entfällt |
| Time Trial | ja | ja | ja | entfällt |
| Staffel | ja | ja | ja | entfällt |
| Spurt | ja | ja | ja | entfällt |
| Takeshi's Castle | ja | ja | ja | entfällt |
| Climbing | ja | ja | ja | entfällt |
| I-Spy | ja | ja | ja | entfällt |

Vollbild (Leertaste hält + setzt fort): Basketball, Hockey, Mini-DM, Spurt ja. Vor dem Fix (origin/main): Mini-DM hielt nicht (`vorher-pausen.jsonl`), Basketball-Spielpause lief durch (Uhr `Q2 1:21 → 1:19`).
Unter 1 % Rauschen zählt nicht als „Bewegung“ (Fechten vor Fix 5: 0,9 % wegen des nachträglich erscheinenden Banners).

Nicht gemessen: die Halbzeit-Tafel (3,6 s) im echten Spiel (Q2-Ende dauert mit Tempo 4× lange); sie nimmt denselben Codepfad (`vpSichtbarBis`), nur mit längerer Frist.
