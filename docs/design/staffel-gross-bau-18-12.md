# Die Große Staffel (Variante D), Scheibe 1: der Motor (18.12.)

Quelle der Wahrheit: `public/mockups/staffel-varianten-15-12.html` (Reiter D) und `docs/design/staffel-varianten-15-12.md`.
Diese Scheibe ist **nur die Rechnung**: kein Zeichnen (Scheibe 2), keine Anzeige, kein Spielplan, keine Stempelkette.
Sie ist an keine bestehende Stelle angeschlossen; Fingerabdruck der Wertung unverändert.

## Dateien

| Datei | Inhalt |
|---|---|
| `arena-engine/84-02-staffel-gross-motor.js` | der Motor (zwischen `84-01-bahn-pod.js` und `90-01`, Etikett `staffel`) |
| `arena-engine/reihenfolge.json` | ein neuer Eintrag |
| `public/mockups/battle-mode.engine.js` | erzeugt (`node scripts/engine-zusammensetzen.mjs`) |
| `lib/battle/sicht-waechter.ts` | `KONTAKT_ARTEN` um `ellbogen`, `verhaken`, `foul`, `uebergabe` erweitert |
| `tests/staffel-gross-motor.test.ts` | Motortests (Node-Motor, kein Chromium) |

## Was das Rennen ist

16 Teams, ein Rundkurs, 12 Runden. Nach jeder Runde Stabübergabe in der Wechselgasse; bei k Slots läuft in Runde r der Slot `r mod k`. Massenstart mit 16 (4 mal 4 versetzt), Wartende stehen in zwei Reihen je Seite der Gasse. Ergebnis Platz 1 bis 16.

Kurs: die 12 Wegpunkte `WP` aus dem Mockup, Catmull-Rom, geschlossen, **162,7 m**, stärkste Krümmung 0,12 (etwa 8 m Radius). Strecke 7,2 m breit, in der Gasse 12,8 m (Rampe 4 m). Start/Ziel/Wechsel bei `linieS = 20`, Gasse 17 m davor bis 9 m danach. Acht Iso-Richtungen über `richtungBei(s)`.

## Wiederverwendet (nichts nachgebaut)

- Läufer, Aufstellung, Form, Mutator, Rezept: `bauSpurt()` im Pod-Format (`bahnPodKader`, 16 Seiten); die Eignungsmatrix kommt über `staffelMengeAusEignung()` an, Gewichte unangetastet.
- Tempo: `tempoVon(u)` (63-07); `sgGeschw()` macht Meter je Sekunde daraus (`vMitte 5,75`, `vRef 112`, `spreiz 0,45`, begrenzt 2,0 bis 8,5 m/s).
- Kurven: `KURVE_KOSTEN` und WENDIGKEIT-Rückgabe (63-06), verteilt nach der echten Krümmung des Kurses.
- Puste: dieselbe Zehrformel wie `stepSpurt`, `staffelPlanNachPuste()`. Eine Runde ist k/12 eines alten Beins (`legAnteil 0,5`), Nichtlaufende erholen sich.
- Wechsel: `WECHSEL_*` und Formel aus `staffelWechsel` (64-03); weil es elf statt fünf Wechsel gibt, zählt jeder mit 5/11.
- Windschatten: nur Kraft, Zahlen aus `ZF_RF_SCHATTEN` (61-12); nur direkt dahinter, höchstens 1,4 m.
- Kontakt: **nur** der Kontakt-Regler (20-02): `kontaktBahnVersuch` mit Stufe 3, Profil aus Persönlichkeit/Traits; Versuch nur bei echter Nähe (Rechnung = Bild, höchstens `SG.kontaktM = 1,4 m`).
- Zufall: eigener Strom aus der Saat (`sgZufall`); gleiche Saat gleiches Rennen. Zeit läuft in echten Sekunden, keine Zeitlupe.

Neu in dieser Scheibe: Kurs, Spur- und Überhollogik (Wunschspur Innenseite, Spurwechsel nur bei freier Spur, Blockade = Tempo des Vordermanns, Überrundete machen Platz oder bleiben breit nach Profil), Gedränge in der Gasse, Stab fällt.

## Einstiege (Modul-intern)

`staffelGrossKurs()`, `staffelGrossBauen(teamKader, saat, opt)`, `staffelGrossSchritt(dt)` (feste Schrittweite 1/60), `staffelGrossStand(S)`, `staffelGrossErgebnis(S)`, `staffelGrossLauf(teamKader, saat, opt)` (headless, stellt `place`/`persOf` wieder her; `opt`: `k`, `platzJeTeam`, `formSaat`, `startFolge`, `maxT`, `beiSchritt`), `staffelGrossPunkte(platz)`, `staffelGrossBilanz(platz, n)`.

Entwickler-Haken: `window.__arena.staffelGross = {kurs, bauen, schritt, stand, lauf, punkte, bilanz, ergebnis, konstanten}`, **nicht aufzählbar** (einmaliger Setter auf `window.__arena`); `Object.keys` und `tests/fixtures/arena-sonden-schluessel.json` bleiben gleich.

## Vertrag für die Scheiben 2 bis 4

**Zustand** (`staffelGrossStand`): `{t, fertig, sieger, anzahlWechsel, teams[], laeufer[]}`.
- `teams[]` (nach Platz sortiert): `team, name, platz, runde, rundenGelaufen, traeger, traegerId, x, y, s, sKurs, d, v, richtung, richtungIndex, stab, anlauf, fertig, zielzeit, P, ruecksSek, ruecksRunden, ueberrundet, puste`.
- `laeufer[]`: `id, n, team, bein, st` (`warte | anlauf | lauf | aus | bank`), `x, y, s, d, v, richtung, runden, puste, leer, stolpert, imSog`.
- Koordinaten in Metern auf dem Kurs (`x`,`y` wie `WP`); `s` Weg entlang des Kurses, `d` Seitenversatz.

**Ereignisse** (`S.ereignisse`, jeweils mit `t`): `start`, `wechsel` (`ein, aus, gasseDauerS, verlustS, gedraenge, abstandM`), `stab_faellt`, `stab_aufgehoben`, `ueberrundung` (`wer, wen, runden, reaktion, abstandM`), `fuehrungswechsel`, `ellbogen | verhaken | foul | abprall` (`rechnungM, bodenM`), `windschatten` (Pause 25 s je Läufer), `ziel` (`platz, zielzeit, runden`).

**Ergebnis** (`staffelGrossErgebnis`): `teams[]` mit `side, name, platz, zielzeit, runden, ueberrundet, ligaPunkte, bilanz, stabStuerze, rundenZeiten, startPlatz`; `laeufer[]` im `bahnPodLauf`-Format (`n, side, eig, wert, punkte, fertig, raus, bein`, dazu `runden, rundenZeiten, puste`); `ereignisse`; `statistik`; `dauerSieger`, `dauerGesamt`.

**Reine Zahlen**: Punkte-Leiter 4,5 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 (Summe 36,5); Bilanz-Viertel Platz 1 bis 4 = 3P, 5 bis 8 = 2P, 9 bis 12 = U, 13 bis 16 = N. Halbe Punkte sind **nicht** in Tabelle/Anzeige verdrahtet.

## Gemessene Zahlen (headless, je 3 Saaten 11/12/13)

| k | Sieger-Zeit (s) | letztes Team (s) | Überrundungs-Ereignisse | Kontakte (Ellbogen) | Stabstürze |
|---|---|---|---|---|---|
| 6 | 349 / 338 / 363 | 383 / 373 / 382 | 2 / 17 / 0 | 10 (3) / 6 (6) / 5 (4) | 1 / 0 / 1 |
| 4 | 369 / 364 / 359 | 408 / 397 / 397 | 11 / 20 / 15 | 11 / 9 / 8 | 3 / 0 / 2 |
| 2 | 364 / 336 / 358 | 399 / 373 / 392 | 20 / 23 / 48 | 8 / 8 / 9 | 0 / 2 / 1 |

Rundenmittel 30 bis 33 s, 165 bis 176 Wechsel, größter Kontaktabstand 1,25 bis 1,39 m (unter 1,4 m). Windschatten 75 bis 99 Ereignisse je Rennen. Rechenzeit 1 bis 2 s je Rennen.

Ziel war 330 bis 390 s: die **Siegerzeit** liegt bei allen neun Läufen darin (336 bis 369 s). Das letzte Team kommt bei k=4 und k=2 teils bis 408 s (Rest beendet seine laufende Runde an der Linie). Überrundungen zählen jedes Paar einzeln (k=2 bis 48 Ereignisse).

## Bewusst NICHT angeschlossen

`stepSpurt`, `bauSpurt`-Änderungen, `BAHN_ART`, Stempelkette, Spielplan, `90-03`, HUD, Zeichnung, Punkte-/Bilanzspalte im Spiel, Abnahme (rho/Pp, Fingerabdruck über viele Spiele), Dauer-Ausnahme. Zeitfahren-Dateien nur gelesen.

## Haken für die Anschluss-Scheibe

1. Entwickler-Haken löschen, dafür `sondenStaffelGross()` in 90-03, Eintrag in `SONDEN_JE_DISZIPLIN` und `tests/fixtures/arena-sonden-schluessel.json`.
2. Zeichnung (Scheibe 2): Zustand/Ereignisse oben; Sicht-Spur (Mapping Läufer-id, Bildposition) für `tests/arena-sicht-waechter.test.ts`; `ERWARTET_ROT` nur mit Grund. `uebergabe` ist in `KONTAKT_ARTEN` ohne Kamera-Prüfung eingetragen, `ellbogen/verhaken/foul` mit Nähe und Kamera.
3. Stempel `staffelFormat` (Regel-Stempel-Muster, `node scripts/neue-regel.mjs`), Rückweg `OLY_STAFFEL_FORMAT=alt`; neues Spiel ab Saison 1, laufender Spielstand ab nächstem Saisonwechsel.
4. Spielplan: eine 16er-Gruppe statt Duellen; alle Abnehmer von Staffel-Ergebnissen (Boxscore, Tabelle, Halbe Punkte) müssen den Zweig kennen (Wertung nur über `calculateFormModifierForSide`, Karten eingeschlossen).
5. Punkte und Bilanz: `staffelGrossPunkte`/`staffelGrossBilanz` an Tabelle, Bilanzspalte (3P-2P-U-N) und PP-Skala anbinden; Dauerausnahme der Spieldauer (6 Minuten statt 3 bis 5) eintragen.
6. Abnahme (rho, Pp-Abweichung, Fingerabdruck-Soll) erst nach Chris' Ja.
