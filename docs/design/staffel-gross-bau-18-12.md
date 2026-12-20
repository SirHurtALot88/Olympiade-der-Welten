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

`staffelGrossKurs()`, `staffelGrossBauen(teamKader, saat, opt)`, `staffelGrossSchritt(dt)` (feste Schrittweite 1/60), `staffelGrossStand(S)`, `staffelGrossErgebnis(S)`, `staffelGrossLauf(teamKader, saat, opt)` (headless, stellt `place`/`persOf` wieder her; `opt`: `k`, `platzJeTeam`, `formSaat`, `startFolge`, `maxT`, `beiSchritt`), `staffelGrossPunkte(platz, n)`, `staffelGrossBilanz(platz, n)` (seit 18.12. nachmittags nur Tabelle je Teamzahl, s. Abschnitt „Teamzahl 2 bis 20“).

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
7. **Teamzahl = Zahl der Teams der Liga** (Liga-Schnitt in den Spielplan): der Spielplan übergibt `teams.length` (2 bis 20); für jede Zahl ohne festgelegte Leiter bleiben Punkte und Bilanz `null` und die Tabelle schreibt „–“, bis Chris eine Leiter entscheidet (Vorschläge für 20 unten).

## Scheibe 2: Zeichnung (18.12.)

**Dateien.** `arena-engine/84-03-staffel-gross-zeichnen.js` (Etikett `staffel`, Präfix `sgz`, Eintrag in `reihenfolge.json` nach 84-02), erzeugte Gesamtdatei `public/mockups/battle-mode.engine.js`, Aufnahme `scripts/aufnahme-staffel-gross.mjs`. Sonst nichts angefasst; Motor 84-02, Zeitfahren, Chassis, `stepSpurt`, Stempel, Spielplan und HUD unberührt, Fingerabdruck gleich Soll.

**Haken.** Der Zeichner hängt am schon vorhandenen, nicht aufzählbaren `window.__arena.staffelGross` (das Modul wickelt den einmaligen Setter ein und ersetzt das Objekt durch ein erweitertes, eingefrorenes). Neu: `zeigen(opt)`, `anhalten()`, `vor(sek)`, `bild()`, `kamera({karte, folge, sofort, zoom, lesen})`, `sichtSpur()`, `fps()`, `zustand()`, `pause()`.
- `zeigen`-Optionen: `teams, k, saat, formSaat, platzJeTeam, namen, farben, kuerzel, karte, auto (Standard true), tempo, spur, stempel, messen, warteMs, startFolge, maxT`.
- Eigene Überlagerungs-Leinwand `#staffelGrossLw` (`position:fixed`, z-index 99998), eigene requestAnimationFrame-Schleife, Motor in festen Schritten 1/60, Kamera in festen 1/30; Abspieltempo natürlich (`tempo` nur für Aufnahmen). `anhalten()` stellt den Engine-Zustand (MOTOREN.staffel, place, persOf, FORMKARTE, stumm, bahnPod*) wieder her.

**Bild = Wertung.** Gezeichnet wird die Motorposition (`x,y,d`), Blickrichtung aus `richtungIndex` über `blickAusWinkel8`. Neue Anzeigefelder liegen in Map/Objekten des Moduls (`sgz.figuren`), nie an Läufer-Objekten. Schilder nur für Stabträger (Teamkürzel, Teamfarbe); Wartende ohne Schild; Überrundete „n Runde(n) zurück“. Kontakt-Stern nur bei Ellbogen/Verhaken/Foul/Abprall.

**Kamera (einfach, Regie folgt in Scheibe 3).** Gruppe = Führender plus Teams bis 18 m dahinter plus Wartende der Wechselteams; weicher Exponentialfilter, Zoom 0,95 bis 2,1 nach Streuung, Vorausblick. Kontakt-Fokus 2,6 s nach Ellbogen/Verhaken/Foul/Abprall (sonst läge der Kontakt außerhalb der Spitzengruppe). Kartenmodus zeigt den ganzen Kurs (Zoom 0,86 bei 1920×1080) mit Streckenmetern.

**Welt.** Wüstenpfad-Ausschnitt im Mockup-Aufbau (HALB 24, PPT 20, 98×78 m), einmal in einen Atlas gemalt: gespiegelte Boden-Kacheln, Weg als Textur-Band, Wechselgasse mit Zone, Pfeilen und Querlinien, Start/Ziel als Schachbrettlinie mit `bergwertung`-Toren, 440 Requisiten, Zuschauer-Reihen, Licht/Schatten, Höhennetz (2-m-Maschen). Je Bild nur Atlas-Ausschnitt, Figuren, Schilder, Vignette (vier Randstreifen).

**SichtSpur.** `staffelGrossSichtSpur()` (auch `sichtSpur()` am Haken) liefert Messbilder alle 0,05 s und Ereignisse (ellbogen, verhaken, foul, abprall; Wechsel als `uebergabe`) im Format von `lib/battle/sicht-waechter.ts`. Der Eintrag in `tests/arena-sicht-waechter.test.ts` ist NICHT gemacht (Anschluss-Scheibe).

**Aufnahme-Rezept.**
`flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-gross.mjs /mnt/project-files/disziplin-bau/staffel/`
Der Skript startet einen statischen Server auf `public/` (Figuren laden nur über http), nimmt Chromium aus `OLY_CHROME` oder `/opt/pw-browsers/chromium-1243/chrome-linux64/chrome` (`--no-sandbox`) und fährt je k (6 und 2) das Rennen mit `vor(sek)` (kein Echtzeit-Warten). Erst ein Durchgang zum Finden der Ereigniszeiten (dichtester Wechsel, erste Überrundung, erster Kontakt, Sieger), dann derselbe Lauf mit Fotos. Umgebung: `BILDRATE=1` (15 s Echtzeit), `MESSEN=1` (Abschnittsmessung), `NUR=<szene>`, `K=`. Kader aus `data/generated/kaderfamilie-arena-erweitert.json`.

**Fallen.**
- `draw()` der Seite überschreibt die Engine-Leinwand weiter; darum eigene Überlagerung.
- `filter="blur()"` auf 163 Strichen kostete 9 s im Atlas-Bau; der Saum besteht jetzt aus vier weichen Ring-Füllungen. Vollbild-Radial-Vignette kostet 3,5 ms je Bild; deshalb Randstreifen.
- Bank-Läufer (`st:"bank"`) werden nicht gezeichnet (der Motor stapelt sie am Rand).
- Platzhalter-Figur für fehlende Bilder ist ungetestet (alle 32 Kaderteams haben volle Figuren).
- Browser-Start ohne Optionen schlägt hier fehl (Headless-Shell 1259 fehlt), daher der feste Pfad.

**Befund am Motor 84-02 (nicht geändert).** Die Stab-Übergabe löst bei großem Seitenabstand aus (`dl<-0.9`) und setzt B danach nach vorn (`sAbs=max(...)`): Abstand A zu B bei Übergabe bei k=6 im Mittel 2,5 m, p90 5,7 m, max 7,5 m (82 von 173 über 1,4 m); bei k=2 ähnlich. Das verletzt die Nähe-Schranke der Wächterliste für `uebergabe` (Rechnung 2,0 m, Boden 2,5 m) und zeigt sich in der SichtSpur als große `bildPx`. Folgearbeit am Motor: Übergabe nur bei echter Nähe auslösen (Wartender läuft an, Träger kommt zu ihm), kein Vorspringen.

**Bildrate (Cloud-Chromium, Software-Raster, 1920×1080, 15 s Echtzeit, k=6).** Zeichnen im Mittel 4,2 ms (mit erzwungenem Fertigmalen etwa 13 ms: Boden 3 bis 4, Figuren 6 bis 7, Rest 2 bis 3). RAF-Abstand Median 33,3 ms, p95 33,4 ms, Mittel 26,7 ms, also etwa 37 fps im Mittel (Seite allein: 60 Hz). Ziel 60 fps in der Software-Umgebung nicht erreicht; die darunter weiterlaufende Seiten-Schleife und die Software-Rasterung teilen sich das Bild. Auf echter GPU nicht gemessen.

**Was fehlt.** Anschluss an `draw()`/`step()`, Rangturm, Mini-Karte, Einblendungen und HUD des Mockups (Scheibe 3), Regie-Kamera, Zielfeier, Bank-Läufer, Eintrag im Sicht-Wächter-Test, Stempel, Spielplan, Abnahme.

## Scheibe 3: Anzeige und Regie (18.12.)

**Dateien.** `arena-engine/84-04-staffel-gross-anzeige.js` (Rangturm, Mini-Karte, Regie-Chips, Einblendungen; DOM nur bei Änderung, höchstens 4 mal je Sekunde, Karte 10 mal), `arena-engine/84-05-staffel-gross-regie.js` (reine Funktionen: Regie-Kamera über die Kern-Regie 61-10, Einblendungs-Daten, `staffelGrossKommentarEreignisse()`, `staffelGrossHudDaten()`), beide Etikett `staffel`, Einträge in `reihenfolge.json`, erzeugte Gesamtdatei, `tests/staffel-gross-regie.test.ts`, `scripts/aufnahme-staffel-gross-anzeige.mjs`. Haken in `84-03` (7 kleine Stellen, s. unten); `61-10`, Zeitfahren, 70-02, 71-01, 90-03, Chassis, Stempel, Spielplan unberührt; Fingerabdruck gleich Soll.

**Haken in 84-03 (alle hinter `sgz.anzeige`, ohne Anzeige verhält sich Scheibe 2 wie vorher).** `sgz.anzeige` im Zustand; `sgzKameraSchritt` fragt zuerst `anzeige.kamera(dt, karte)`; Kontakt-Fokus aus Scheibe 2 nur ohne Anzeige; `sgzBildZeichnen` ruft nach den Schildern `anzeige.zeichnen(...)` (Einblendungen, DOM-/Kartenauffrischung); Messbild der SichtSpur mischt `anzeige.messInfo()` ein (`einstellung`, `stufe`, `kamId`, `fokus`, `ansage`, `halt`, `frei`); `sgzZeigen` startet die Anzeige (Option `anzeige:false` schaltet sie ab, Stempeltext nur noch mit `stempel:true`), `sgzAnhalten` beendet sie.

**Haken-Optionen** (`zeigen(opt)`): `eigenesTeam` (Team-Index, golden im Rangturm, größer in der Karte; die Engine kennt im Pod nur Heim und Gast, nicht „mein Team“, die Anschluss-Scheibe setzt es aus `activeManagerTeamId`), `anzeige:false`. Neu am Haken: `regie {neu, ansicht, schritt, frei, projektion, imBild}`, `kommentarEreignisse()`, `hudDaten()`, `anzeige {info, frei, eigenesTeam, rangturm, regie, schnitte}`.

**Rangturm** (Mockup Reiter D, `#rang.gross`): Kopf „Rangturm · Runde n von 12“, je Zeile Platz, Teamfarbe, Kürzel, Name, Abstand (führt / +x,x s / „+1 Runde“ rot für Überrundete, ab Ziel die Zeit bzw. der Abstand), Punkte des Platzes (4,5 bis 0,5, nur bei 16 Teams) und Bilanz-Eintrag (3P/2P/U/N); Erklärungen nur als Tooltip (`title`). Der Abstand in Sekunden ist Meter durch das Rennschnitts-Tempo des Führenden (nicht das Augenblickstempo, das beim Wechsel einbricht). Klick auf eine Zeile = freier Modus (Kamera folgt diesem Team, gestrichelter Rahmen), „Regie“-Knopf im Chip oben zurück.

**Regie.** Der Motor rechnet live, die Kern-Regie braucht Ereignisse im Voraus. 84-05 liefert (a) aus Weg und Tempo **vorhergesagt**: Wechselgasse (mindestens 3 Wechsel innerhalb 2 s), Überrundung (ein Spitzenteam läuft auf einen Überrundeten auf), Führungswechsel (der Zweite hinter höchstens 9 m und schneller), Schlusssprint und Zieleinlauf; (b) **gemeldet** (Kern-Regie schneidet 1 s danach, hält mindestens 2 s): Kontakt (Akteur und Ziel zusammen im Bild), Stab fällt, Führungswechsel. Ohne Ereignis: Spitzengruppe wie in Scheibe 2, jetzt mit dem Rangturm als linker Bildkante (die Bildmitte liegt rechts davon). `ende.knapp` (letzte Runde, Spitze unter 14 m) hält die Totale. Wache: nach dem Weichfilter steht der Gefilmte immer in der Innenzone des sichtbaren Bildes; harte Schnitte setzen die Kamera sofort, Fahrten und Rückfahrt zur Spitzengruppe laufen weich. Die Ansage 1 s vor dem Schnitt steht als Chip („Gleich: Schnitt → Wechselgasse“), der Grund als Tooltip. Das „kleine Fenster“ der Kern-Regie ist ein Chip unten („Auch gerade: …“, Klick = Kamera dorthin), kein zweites Bild (zweite Kamera wäre ein zweiter Zeichenlauf; als Folgearbeit offen).

**Einblendungen** (an der Bodenstelle, gold wie im Mockup): „Ellbogen! {Team} fällt zurück“, „Verhakt! …“, „Foul von {Team}“, „Stab fällt!“, „{Team}: von Platz a auf b“, „Überrundet“ (mit „macht sich breit“/„macht Platz“ nach Reaktion), „Führungswechsel: {Team} vorn“, „drei Wechsel in einer Sekunde“, „{Team} gewinnt“, „Platz 2/3: …“, „Massenstart: 16 Teams“. Nicht über Rangturm und Karte, übereinander gestapelt, höchstens 4 gleichzeitig.

**Messung der Regie** (Node, `tests/staffel-gross-regie.test.ts`, Saat 11, k=6, alle 0,05 s ein Messbild, Bild = Fuß des Gefilmten im sichtbaren Bild links der Rangtafel): Gefilmter im Bild 100 % (verlangt 95 %); stehende Kamera als Selbsttest unter 50 %; alle Figuren der mehrfigurigen Einstellungen im Bild 89 % (verlangt 80 %); 41 harte Schnitte in 349 s = 7,5 je Minute, kleinster Abstand 3,07 s, 41 Ansagen. Weitere Läufe (Saat 12, k=6: 6,9 je Minute, Saat 11 k=2: 7,9, Saat 13 k=4: 8,7) ebenfalls 100 % im Bild, kleinster Abstand 3,0 s.

**Bildrate** (Cloud-Chromium, Software-Raster, 1920×1080, 15 s Echtzeit, k=6): Zeichnen im Mittel 4,6 bis 5,1 ms mit Anzeige gegen 4,9 ms ohne, RAF-Abstand Median 33,3 ms, 31 bis 33 fps im Mittel (Scheibe 2 allein war 37; die Messung lief hier teils parallel zum Fingerabdruck, mit und ohne Anzeige ist sie gleich). Die Anzeige kostet im Bild nichts Messbares.

**Mockup-Abgleich (Aufnahmen `/mnt/project-files/disziplin-bau/staffel/03-*.jpg`).** Drin: Rangturm links mit Platz, Farbstreifen, Kürzel, Name, Abstand, Punkten, Bilanz, goldener Rahmen fürs eigene Team, Vierer-Trennlinien, „+1 Runde“ rot; Mini-Karte oben rechts mit allen Punkten und größerem eigenen Punkt; goldene Einblendungen an der Bodenstelle; Schilder nur für Stabträger. Angepasst: Erklärungstext unter dem Rangturm ist ein Tooltip (Chris-Regel), die Karte trägt zusätzlich Start/Ziel-Marke und das Sichtfenster der Kamera, kein Weichzeichner-Hintergrund (Bildrate), Platz-/Abstandsspalte etwas enger (lange Namen mit „+1 Runde“ werden mit … gekürzt). Fehlt: Zeitleiste, Momente-Karten und Minutenstreifen des Mockups (gehören dem Varianten-Mockup, nicht dem Spiel), echte Logos statt Farbstreifen (Pod-Kader haben nur Namen), zweites Kamerabild.

**Haken-Liste für die Anschluss-Scheibe (Kommentar und HUD).**
1. `arena-engine/70-02`, Zeile 27 `KOM_DISZIPLINEN`: `"staffel"` eintragen (`kommentarAn()` Zeile 106 liest sie).
2. `70-02`, `KOM_EV` (Zeile 32 bis 65, vor der schließenden `});`): neue Einträge nach dem Muster der TDM-Zeilen: `sg_ansage:{art:"allg_vor_start",prio:2,wartS:8,kuehlS:0}`, `sg_verhaken:{art:"allg_aufreger",nur:["allg_aufreger__gorrak_4","allg_aufreger__vex_1","allg_aufreger__vex_3","allg_aufreger__vex_4"],prio:2,wartS:3,kuehlS:20}`, `sg_stab:` wie `sg_verhaken`, `sg_fuehrung:{art:"allg_comeback",prio:2,wartS:5,kuehlS:0}`, `sg_wechselgasse:{art:"allg_wow",nur:["allg_wow__gorrak_2","allg_wow__gorrak_3","allg_wow__vex_1","allg_wow__vex_2"],prio:3,wartS:3,kuehlS:40}`. Schon vorhanden und gelesen: `allg_foul`, `zf_einholen`, `zf_sprint_finale`, `zf_ziel_knapp`, `allg_ergebnis`, `allg_verabschiedung`, `hs_silas_ende`.
3. `70-02`: neue Funktion `kommentarStaffelBeobachten()` nach dem Muster von `kommentarZeitfahrenBeobachten` (Zeile 419): ruft je Schritt `staffelGrossKommentarEreignisse()`, merkt sich den Zeiger auf die schon gemeldeten Einträge (nach Index, die Liste ist nach `t` sortiert und wächst nur hinten, `allg_ergebnis` und die zwei Folgeeinträge erst bei `S.fertig`) und ruft `kommentarEreignis(e.key,e.ctx)` für jeden neuen; Kennung des Rennens = `S` (neues Rennen setzt Zeiger und `komGesprochen` zurück wie dort).
4. Aufruf der Funktion aus dem Schritt: `sgzFortschritt` (84-03) nach `staffelGrossSchritt(d)` (Zeile um 440) oder, angeschlossen an `draw()`, wo die Staffel gesteuert wird.
5. `71-01`, `hudErlebnisStand` Zeile 841 (`istBahn(disc)&&bahnPodAnzeigeAktiv()`): für `disc==="staffel"` im Groß-Format vor diesem Zweig `const g=staffelGrossHudDaten(); if(g){ Object.assign(basis,{pod:g.pod,fortschritt:g.fortschritt,stand:g.stand||basis.stand,uhr:g.uhr}); basis.staffelGross={runde:g.runde,runden:g.runden,punkteLeiter:g.punkteLeiter,bilanzSpalte:g.bilanzSpalte}; return basis; }`; das Pod-Format `{seite,name,platz,anzeige,ziel,pct,farbe,liga}` ist dasselbe wie dort, dazu `ligaVorschau`, `bilanz`, `ueberrundet`. Der Host (`app/foundation/battle-arena/ArenaHudErlebnis.tsx`) muss 16 Zeilen und die Spalte `ligaVorschau` zeigen können.
6. `90-03`: `sondenStaffelGross()` statt des nicht aufzählbaren Hakens (s. Haken 1 oben), die Anzeige-Funktionen gehören nicht in die Schlüsselliste.
7. `tests/arena-sicht-waechter.test.ts` Zeile 159 (`id: "time-trial"` Muster): Eintrag „staffel-gross“ mit `zeigen({spur:true})`, `vor(…)`, `sichtSpur()`; die Messbilder tragen jetzt `kamId`, `fokus`, `ansage`, `halt`, `frei`.
8. Das Eigene Team: `eigenesTeam` in `zeigen(opt)` aus dem aktiven Team des Spielers (`activeManagerTeamId`), nie `teams[0]`.
9. **Teamzahl aus der Liga:** `zeigen({teams})` und `staffelGrossLauf` nehmen `teams.length` als N (2 bis 20, sonst Fehler); Namen, Farben und Kürzel der echten Vereine über `namen`, `farben`, `kuerzel` mitgeben (Doppelungen löst der Zeichner selbst, s. „Teamzahl 2 bis 20“); `punkteLeiter`/`bilanzSpalte` im HUD sind bei Teamzahlen ohne Leiter leer, der Host zeigt dann „–“.

**Was offen ist.** Zweites Kamerabild für das „kleine Fenster“; Kamera auf Gemeldetes schneidet erst 1 s nach der Meldung (Regel 3 der Kern-Regie, vom Motor nicht vorherzusagen); Wechsel-Einblendung zählt 0,3 s nach dem dritten Wechsel; Bank-Läufer, Zielfeier, Anschluss, Stempel, Spielplan, Abnahme wie in den Scheiben davor; Punkte im Rangturm nur bei 16 Teams.

## Teamzahl 2 bis 20 (18.12., nachmittags)

Chris will keinen 16er-Pulk mehr hart verdrahtet (heute 16 je Liga, mit dem späteren Liga-Umbau 20). Alles kommt jetzt aus `teams.length`; Kurs (162,7 m), 12 Runden, Linie und Gasse bleiben gleich, das Rennen dauert bei vollem Feld weiter etwa sechs Minuten. Dateien: `84-02` (Motor), `84-03` (Zeichnung), `84-04` (Anzeige), `84-05` (Regie-/HUD-Daten), `tests/staffel-gross-motor.test.ts`, `tests/staffel-gross-regie.test.ts`, `scripts/aufnahme-staffel-gross-anzeige.mjs`; sonst nichts (nur `battle-mode.engine.js` neu erzeugt, `reihenfolge.json` unverändert).

**Was verallgemeinert wurde.**
- **Teamzahl N.** Der Motor weist N außerhalb 2 bis 20 mit einer Fehlermeldung ab (`SG.minTeams`, `SG.maxTeams`); jenseits von 20 ist nichts gemessen. Alle Zählungen („16“) sind raus: Massenstart-Einblendung, Rangturm, Karte, Gassenschild („Wechselgasse für alle N“), HUD-Daten.
- **Startraster** (`kurs.startPlatz(i, N)`): Reihen zu vier, die letzte nur so voll wie nötig und mittig, jede zweite Spalte 0,9 m weiter hinten (versetzt), Reihenabstand 1,9 m, Spaltenabstand 1,6 m. Bei 16 Teams Zeichen für Zeichen das alte Raster; bei 20 fünf Reihen, die hinterste bei s = 10,6 (noch in der Gasse, 6,4 m halbe Breite), bei 2 bis 4 Teams eine Reihe. Alle Startplätze liegen hinter der Linie und innerhalb der Strecke.
- **Wartepunkte in der Gasse** (`kurs.wartePlatz`): zwei Seiten mal zwei Reihen, je vier Teams eine Spalte (1,5 m Abstand). Die alte Rechnung brach bei 16 ab (`&3`, bei 17 und mehr hätten zwei Teams denselben Platz gehabt); jetzt wächst die Zahl der Spalten mit N, bei 20 die fünfte bis 7,5 m vor der Wechsellinie. Die Gasse (17 m davor) musste dafür nicht verlängert werden.
- **Gedränge** (`sgUebergabe`): die Obergrenze der gezählten gleichzeitigen Wechsel wächst mit N (8 bei 16, 10 bei 20, mindestens 4), sonst läge sie im großen Feld ständig am Anschlag.
- **Rangturm:** Zeilenhöhe und Schrift schrumpfen nur bei Bedarf (nie über 1,0, die Tafel ist 24 em breit): so viel, dass der Turm in 80 % der Fensterhöhe passt. Gemessen: 20 Zeilen = 550 px hoch bei 1920×1080 (Fenster 1080) und 724 px bei 2560×1440 (Fenster 1440), kein Überlauf, kein Scrollen. Trennlinien nur bei durch vier teilbarer Teamzahl ab 8 (je N/4 Plätze: bei 16 alle vier, bei 20 alle fünf). Karte mit N Punkten; im Kartenmodus liegt der Kurs jetzt im freien Teil rechts vom Rangturm.
- **Farben und Kürzel:** 20 Standardfarben (die 16 aus dem Mockup plus Burgunder, Blau, Oliv, Violett; kleinster Abstand zweier Farben im RGB-Raum 33). Kommen echte Vereinsfarben mit, die einander ähneln (Abstand unter 30), bekommt die spätere ein zweites Merkmal: 1 = gestreift bzw. gestrichelt (Rangturm-Balken, Bodenring, Schildrand), 2 = Halbfarbe bzw. gepunktet; in der Karte ein dunkler Strich bzw. ein heller Kern. Kürzel werden eindeutig gemacht (Anfangsbuchstaben, bei Doppelung zweites Wort mit zwei Buchstaben, zuletzt eine Zahl; „Team 12“ wird „T-12“). Das eigene Team bleibt golden (Option `eigenesTeam`).
- **Schilder (Befund b):** neue Verteilung `sgzSchilderVerteilen` in 84-03. Reihenfolge nach Rang (das eigene Team und der Führende zuerst, sie bleiben am Platz), jedes weitere Schild nimmt den billigsten freien Platz aus neun Stufen nach oben und je zwei Plätzen seitlich; die zuletzt gewählte Lage eines Teams wird zuerst versucht (kein Flackern). Wer verschoben ist, bekommt eine kleine Leitlinie zum Kopf der Figur. Bei mehr als 16 Teams ist die Schrift 12,5 statt 14 Punkte (je 1080 Zeilen Höhe).
- **Karte (Befund a):** das „doppelte“ Schild von P-S war keine Doppelzeichnung, sondern die Streckenmeter-Zahl „105“ der Karte, die nach den Schildern auf dem Schild lag. Die Meterzahlen werden jetzt auf dem Boden gezeichnet, vor Figuren und Schildern.

**Punkte-Leiter nur als Tabelle je Teamzahl.** `STAFFEL_LEITER_JE_TEAMZAHL = {16: [4,5, 4, 3,5, …]}` (Chris, 15.12.). `staffelGrossPunkte(platz, n)` und `staffelGrossBilanz(platz, n)` liefern für jede andere Teamzahl `null` (auch ohne `n`), ebenso `ligaPunkte`/`bilanz` im Ergebnis und `ligaVorschau`/`bilanz`/`liga` in den HUD-Daten; `punkteLeiter` und `bilanzSpalte` sind dann leer, der Rangturm schreibt „–“ (Vorbild `leiterPunkte`/`bilanzNachVierteln` in `lib/standings/punkte-format.ts` auf main). Es wurde keine Leiter erfunden.

**Gemessen** (Node-Motor, Teams aus `kaderfamilie-arena-erweitert.json`, Saaten 11/12/13; Siegerzeit und letztes Team in Sekunden):

| N | k=6 Sieger | k=6 letztes Team | k=2 Sieger | k=2 letztes Team |
|---|---|---|---|---|
| 2 | 344 / 349 / 347 | 378 / 365 / 373 | 378 / 397 / 376 | 379 / 398 / 378 |
| 4 | 334 / 334 / 334 | 350 / 367 / 351 | 379 / 360 / 343 | 418 / 398 / 378 |
| 8 | 337 / 338 / 338 | 364 / 369 / 373 | 388 / 368 / 379 | 428 / 403 / 417 |
| 16 | 366 / 354 / 352 | 402 / 392 / 380 | 351 / 368 / 383 | 387 / 398 / 422 |
| 20 | 358 / 355 / 368 | 395 / 388 / 406 | 356 / 372 / 386 | 391 / 408 / 425 |

Alle Teams kommen in allen 30 Läufen ins Ziel, Plätze 1 bis N lückenlos, Summe der Punkte bei 16 genau 36,5, sonst `null`. Wechsel 11 je Team (N=20: 219 bis 220), alle Übergaben auf höchstens 1,4 m (Notbremse nie nötig), größter Kontaktabstand 1,22 m. Rechenzeit bei 20 Teams 1,1 bis 1,6 s je Rennen. Die 330 bis 390 s für die Siegerzeit gelten bei k=6 und N=16/20 (alle Läufe darin); bei kleinem N ist nur Plausibilität verlangt (Test 300 bis 420 s; k=2 liegt teils bis 397 s).

**Regie bei 20 Teams** (Saat 11/12, k=6, Messbild alle 0,05 s): Gefilmter im Bild 100 % (verlangt 95 %), alle Figuren der mehrfigurigen Einstellungen im Bild 96 % / 93 % (verlangt 80 %), 6,8 bis 7,7 harte Schnitte je Minute, kleinster Abstand 3,0 s. Bei 16: 94 % / 91 %.

**Grenzen.** Nichts über 20 getestet (der Motor weist es ab). Die Leiter fehlt für alles außer 16. Bank-Läufer stehen bei 20 Teams weiter übereinander (unsichtbar, außerhalb der Strecke, ohne Folge). Die Bildrate wurde bei 20 Teams nicht neu gemessen (Cloud-Chromium ohne GPU; mehr Figuren im Bild kosten Zeichenzeit). Die drei Konsolenfehler „Failed to load resource 404“ der Aufnahmen kommen auch bei 4 und 16 Teams und stammen nicht aus dieser Änderung (nicht weiter verfolgt).

**Aufnahme-Rezept mit Teamzahl.**
`TEAMS=20 flock -w 3600 /tmp/oly-aufnahme.lock node scripts/aufnahme-staffel-gross-anzeige.mjs /mnt/project-files/disziplin-bau/staffel/`
`TEAMS=<2 bis 20>` wählt die ersten n der 20 Namen im Skript und schreibt `04-n<n>-<sache>.jpg` (start, pulk, gasse, karte, rangturm-runde bei 1920×1080, dazu `-2560`); die Konsole zeigt je Bild die Rangturm-Messung (Höhe, Zeilenhöhe, Überlauf). Ohne `TEAMS` bleibt alles wie in Scheibe 3 (`03-*.jpg`, 16 Teams, mit Mockup). Weiter `NUR=<szene,…>`.

## Vorschlag Leiter für 20 Teams (Entscheidung Chris)

Nichts davon ist eingebaut: `staffelGrossPunkte(platz, 20)` liefert `null`, bis Chris entscheidet. Vergleichsmaß wie in `docs/design/staffel-varianten-15-12.md`: Schnitt je Team, Bester bis Schlechtester, Streuung (Standardabweichung der Punkte, „Wirkung auf die Tabelle“).

| Leiter | Plätze 1 bis 20 | Summe | Schnitt je Team | Bester–Schlechtester | Streuung |
|---|---|---|---|---|---|
| **16 Teams (Chris, 15.12.)** | 4,5 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 | 36,5 | 2,28 | 4,5–0,5 | 1,20 |
| **A: gestreckt mit Paaren, Spitze 5** | 5 / 4,5 / 4 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 / 0,5 / 0,5 | 46,5 | 2,33 | 5–0,5 | 1,41 |
| **B: Viertel zu je fünf Plätzen** (Platz auf 16 umgerechnet, `ceil(Platz · 16/20)`) | 4,5 / 4 / 3,5 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 / 0,5 | 44,5 | 2,23 | 4,5–0,5 | 1,19 |
| **C: gleichmäßig von 4,5 bis 0,5**, auf halbe Punkte gerundet | 4,5 / 4,5 / 4 / 4 / 3,5 / 3,5 / 3 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 | 50 | 2,50 | 4,5–0,5 | 1,23 |

**A** hält Paare und streckt die Leiter nach oben (Sieger bekommt 5): jeder Platz bleibt 0,5 wert, aber die letzten vier teilen sich 0,5, und die Streuung steigt auf 1,41 (ein Termin zieht die Teams stärker auseinander als beim 16er, näher an einem Drei-Punkte-Duell). **C** ist gleichmäßig, hebt aber den Schnitt auf 2,5 (jede Staffel zählt im Schnitt mehr als beim 16er) und gibt zwei Teams 4,5. **B** behält Form und Spitze der 16er-Leiter, gleiche Streuung (1,19 gegen 1,20), fast gleichen Schnitt (2,23 gegen 2,28), die Bilanz-Viertel (3P / 2P / U / N) umfassen je fünf Plätze (Platz 1 bis 5, 6 bis 10, 11 bis 15, 16 bis 20); Nachteil: Dreiergruppen statt Paare (Plätze 3 bis 5, 8 bis 10, 13 bis 15, 18 bis 20 gleich).

**Empfehlung: B.** Sie verschiebt die Gewichtung der Staffel in der Tabelle am wenigsten (Schnitt und Streuung bleiben beim 16er-Wert), der Spitzenwert 4,5 und der Mindestwert 0,5 bleiben, und die Viertel-Bilanz passt zu fünf Plätzen je Viertel. Wer die Paare behalten will, nimmt A und akzeptiert die höhere Streuung. Dieselbe Regel (Platz auf 16 umgerechnet) ließe sich für jede weitere Teamzahl nachrechnen, wäre dann aber wieder eine Entscheidung je Teamzahl.

## Anschluss A: Wertung, Spielplan und Buchung hinter dem Stempel (18.12.)

**Was gebaut ist.** Der Stempel `seasonState.staffelFormat` (Werte `alt` | `gross`, **Standard AUS**). Mit `OLY_STAFFEL_FORMAT=gross` (nur Server, compose + `deploy/hetzner/.env`) läuft an einem Staffel-Termin **ein Rennen je Liga mit allen Teams der Liga** statt vier Vierergruppen; ohne Variable bleibt alles Bestehende Zeichen für Zeichen. Rückweg `OLY_STAFFEL_FORMAT=alt` bzw. `alt-sofort` (wirkt ab dem nächsten gewerteten Spieltag, Gebuchtes bleibt). Regel-Stempel-Muster: neues Spiel ab Saison 1, **laufender Spielstand erst ab dem nächsten Saisonwechsel** (`neuErstAbSaisonwechsel`), gebuchte Spieltage behalten ihre Regel; Abfrage nur `staffelFormatFuer`, `staffelGrossAktivFuer`, `staffelGrossFuerPool` (`lib/resolve/staffel-format.ts`), nie `process.env`. In jedem Spielmodus gestempelt (Fehler O8), wirksam nur im Pod-Pfad (Battle).

**Fallback bei ≠ 16 Teams.** Die Leiter gilt nur für genau 16 Teams. `staffelGrossFuerPool(gs, matchdayId, teamAnzahl)` ist nur bei Stempel `gross` UND 16 Teams im Pool wahr; jede andere Liga (4, 8, 12, 15, 17, 20, 32 getestet) bleibt auch bei eingeschaltetem Stempel bei Vierergruppen und 2/1/0/0. Die 20er-Leiter entscheidet Chris (Vorschläge A, B, C oben), es wurde keine erfunden. Gemischter Fall (eine Liga 16, die andere 12): die 16er läuft als ein Rennen, die 12er als drei Vierergruppen, die Partner-Kopplung (zweite Pod-Disziplin am selben Tag) wird dann nicht angewandt.

**Ein Pod = die Liga.** `getPodsForMatchday(…, "staffel")` liefert bei Stempel `gross` je 16er-Liga EINEN Pod mit 16 Team-IDs (Pod-ID `staffel-pod:<saison>:<liga>:<spieltag>:0`, Startreihenfolge deterministisch aus Save, Saison, Liga, Spieltag gelost, damit niemand dauerhaft vorn steht). Alle Menschen einer Liga sehen und buchen dasselbe Rennen (der Pod ist ligaweit, nichts hängt an einem Team, `teams[0]` oder `user_local`). Ein gebuchter Pod mit 16 Teams bleibt über `getBookedPods` erhalten, auch wenn der Stempel später auf `alt` geht. Der Gross-Pod wird nie als Gruppenvorlage der Partnerdisziplin (Takeshi) kopiert.

**Punkte.** `lib/standings/pod-punkte.ts` (neu, rein): `podPunkteTabelle(n)`/`podTeamPunkte(n, platzIndex)`; 4 Teams (und jede Größe außer 16) = `MINI_DM_POD_TEAM_PUNKTE` 2/1/0/0, 16 Teams = `leiterPunkte` (4,5 / 4 / 3,5 / 3,5 / … / 0,5 / 0,5, Summe 36,5). Gleiche Punkte bei Paaren, der Platz bleibt strikt. Dieselbe Funktion lesen Buchung (`mini-dm-pod-resolve.ts`, `bahn-pod-resolve.ts`) und Prognose (`spielplan-prognose.ts`); `MINI_DM_POD_TEAM_PUNKTE` wird aus `mini-dm-pod-resolve.ts` weiter exportiert. B12-Nr. 3 und 9 damit erledigt. Dazu: `berechneErgebnisNormiertNTeam` (0-10-Wert) hat für mehr als elf Lücken einen eigenen Zweig (proportional zur Rohlücke, kumulativ gerundet, monoton; Pods mit höchstens elf Lücken Zeichen für Zeichen wie vorher), das Zero-Sum-Verhältnis rundet n−1 Abweichungen und leitet die letzte ab (bei n = 4 identisch); `berechnePodErgebnisE1` (Skala E1) kommt mit 16 Teams ohne Änderung zurecht (0..10, nicht streng).

**Viertel-Bilanz (B12-Nr. 1).** Die gebuchte Zeile `miniDmPod` trägt bei 16er-Pods `bilanz` (`3P|2P|U|N`, `bilanzNachVierteln(platz, 16)`); `summiereSaisonBilanz` liest sie statt Schwellen auf `teamPoints` (4,5 wäre sonst „Sieg“, 1 „Unentschieden“, 0,5 „Niederlage“, Platz 9 und 10 mit 2 Punkten ein Sieg) und zählt Platz 1 bis 16 in `podPlaetzeGross` (neues optionales Feld; `podPlaetze` bleibt das Tupel Platz 1 bis 4 der Vierergruppen). Die Hover-Beschreibung `beschreibeBilanz` nennt die Gross-Plätze.

**Keine Drei-Punkte-Anhebung (B12-Nr. 2).** `teamPunkteMitDreiPunkte(…, podGroesse)`: bei Pod-Größe 16 wird nichts angehoben (Platz 9 und 10 bleiben 2, nicht 3). Die Engine übergibt `miniDmPod.teamIds.length`.

**Buchung und Rennen.** Der Pod läuft über die vorhandene Bahn-Pod-Kette (`runBahnPodMatchday` → `runBahnPodFixtures`/`…Node` → `spieleBahnPod`): selbe Saat (`buildBahnPodMatchSeed`), selbe Kader und Aufstellung je Team (`buildArenaTeam`, `buildArenaAufstellung`), Formkarten = Saat, k aus dem Spielplan-Slot, Verletzungsstand. Entscheidend ist **eine Engine-Stelle**: `spieleBahnPod("staffel", …)` in `84-01` ruft bei **mehr als vier Kadern** `spieleStaffelGross` (neu in `84-02`, ruft `staffelGrossLauf`, dieselbe Funktion wie der Haken der Zeichnung; „gezeigt = gebucht“ per Test belegt: gleiche Platzfolge und Zielzeit). Mit vier Kadern bleibt alles der alte Pfad (Fingerabdruck der Wertung unverändert). Ergebnisform wie beim Vierer-Pod: `eventPlatz` 1..16 (Runden vor Zeit), `zielzeit`/`wert` in Sim-Sekunden (echte Sekunden / 14,65 = `STAFFEL_ZEIT_DEHNUNG`, damit `gruppenWertText` die Motor-HUD-Zeit zeigt), `ligaPunkte` nur informativ. **Spieler-PP:** der Boxscore-Wert sind die Rangpunkte unter allen 16·k Läufern, auf die Skala eines Vierer-Pods (4·k Läufer) abgebildet (Quantil), weil die PP-Referenz `bahn-pod-referenz.json` aus Vierer-Rennen stammt; eine eigene Referenz für „gross“ ist **nicht gezogen** (Abnahme nach Chris' Ja). Fällt der Vorlauf aus, bucht derselbe Pod über den PPS-Pod mit derselben Leiter (nie ein geworfener Fehler, nie ein ungebuchter Spieltag).

**Hash und Umschlag.** Kein Umschlag-Feld nötig: das Format reist über die Pod-Größe (Spielplan), der Eingabe-Hash (`berechneBahnPodEingabeHash`) trägt die 16 Teams und ändert sich damit nur an Gross-Terminen. Dafür entfielen die Umschlag-Handstellen der Checkliste (`climbing-format.ts`, `arena-eingabe-hash.ts`, Motor-Lesen, Paritätstest).

**Host.** `FoundationBattleArenaHost.tsx`: der 16er-Pod steht wie jeder Bahn-Pod in `bahnPodByDisciplineId.staffel` (Replay und Spielteil-Signatur wirken) und zusätzlich als `echterKader.staffelGross` (nur bei mehr als vier Teams, sonst `null`); der Motor ignoriert das Feld bis Anschluss B (die alte `bahnPodAnzeigeKontext` lehnt mehr als vier Teams ab, die Arena zeigt dann wie vor diesem Bau das Duell). Hinweiszeile unter der Arena nennt „Staffel als Liga-Rennen mit allen 16 Teams“.

**Dauer-Ausnahme (Chris, 15.12.).** Die Große Staffel darf **bis 6 Minuten** dauern (wie die Rundfahrt bis 6:30); eingetragen in `docs/regeln/abnahme-arena.md`. Gemessen im Motor (Siegerzeit 336 bis 369 s, letztes Team bis 408 s bei k = 6/4/2), sonst bleibt 3 bis 5 Minuten.

**Dateien.**
| Datei | Grund |
|---|---|
| `lib/resolve/staffel-format.ts` (neu), `tests/staffel-format-stempel.test.ts` (neu) | Stempel, Schalter, Fragefunktionen (aus `neue-regel.mjs`, angepasst auf `alt`/`gross`, Vorgabe `alt`) |
| `lib/data/olyDataTypes.ts` | Feld `seasonState.staffelFormat`, `miniDmPod.platz: number`, `teamIds: readonly string[]`, `miniDmPod.bilanz` |
| `lib/game/neues-spiel-regelstand.ts`, `lib/persistence/save-repository.ts`, `lib/resolve/legacy-matchday-result-apply-service.ts`, `scripts/pruefe-saisonwechsel-stempel.ts` | Stempelkette: neues Spiel, Laden, Saisonwechsel; Saisonwechsel-Prüfer |
| `deploy/hetzner/docker-compose.yml`, `deploy/hetzner/.env.example` | Server-Variable `OLY_STAFFEL_FORMAT` (leer = AUS) |
| `lib/standings/pod-punkte.ts` (neu) | Punktetabelle je Pod-Größe (B12-Nr. 3, 9) |
| `lib/resolve/mini-dm-pod-resolve.ts` | Zugriff über `podTeamPunkte`, Typen (Platz/Teams), 0-10-Wert für große Pods, Zero-Sum für n Teams |
| `lib/resolve/bahn-pod-resolve.ts`, `lib/resolve/bahn-pod-matchday.ts` | Prüfungen und Punkte für 16er-Pods |
| `lib/resolve/legacy-matchday-resolve-engine.ts`, `…-resolve-types.ts`, `…-result-mapper.ts` | Drei-Punkte-Ausnahme, Viertel-Eintrag `bilanz` auf der Zeile |
| `lib/resolve/drei-punkte.ts` | Staffel mit Leiter nicht anheben (B12-Nr. 2) |
| `lib/standings/standings-bilanz.ts` | Bilanz liest den Viertel-Eintrag, `podPlaetzeGross` (B12-Nr. 1) |
| `lib/season/mini-dm-pod-schedule.ts` | Spielplan: ein Pod je 16er-Liga, Partner-Kopplung, gebuchte Pods |
| `lib/foundation/spielplan-prognose.ts`, `lib/foundation/season-matchday-fixtures-overview.ts` | Prognose über die Pod-Tabelle, Urteil nach Vierteln, Typ `platz: number` |
| `lib/battle/arena-headless-runner.ts` | Typen der Bahn-Pod-Eingabe auf `readonly string[]` |
| `arena-engine/84-01-bahn-pod.js`, `arena-engine/84-02-staffel-gross-motor.js`, `public/mockups/battle-mode.engine.js` (erzeugt) | `spieleBahnPod` mit mehr als vier Kadern → `spieleStaffelGross` |
| `app/foundation/battle-arena/FoundationBattleArenaHost.tsx` | `echterKader.staffelGross`, Hinweiszeile |
| `tests/staffel-gross-anschluss.test.ts` (neu) | 14 Tests: Spielplan, Fallback, Rückweg, Punkte, Buchung 36,5, Bilanz 4/4/4/4, Motor-Einstieg |
| `docs/design/staffel-gross-bau-18-12.md`, `docs/regeln/abnahme-arena.md`, `docs/regeln/wertung-spieler.md` | Doku, Dauer-Ausnahme, Kurzeintrag |

**Nicht angefasst:** Zeitfahren-Dateien, Eignungsmatrix, `stepSpurt`, Zeichnung/Anzeige/Regie (84-03 bis 84-05), 90-03 (der Entwickler-Haken `window.__arena.staffelGross` bleibt, die Zeichnung hängt an ihm; `sondenStaffelGross()` ist deshalb nicht gebaut, die Schlüsselliste `arena-sonden-schluessel.json` bleibt gleich), 70-02/71-01 (Kommentar/HUD).

**Bei eingeschaltetem Stempel falsch oder unvollständig angezeigt (B12-Nr. 4 bis 8, 10 bis 12, Anschluss B).** Nichts stürzt ab (Typen, tsc und Tests geprüft), aber:
- `lib/season/saisonstand-modern-logik.ts`: `ausgangVon` (Punkte ≥ 2 = Sieg, 1 = Remis; 1,5 fällt durch = „Niederlage“, 4,5 ist „Sieg“), `moeglich += 2` (statt 4,5), Text „Platz X von 4“ fest (Nr. 4 bis 6).
- `lib/season/saisonstand-matchwinner.ts`: `teamPoints >= 2` zählt Platz 1 bis 10 als gewonnen (Nr. 7).
- `lib/foundation/startseite-modern.ts`: Ton aus Punktschwellen, „möglich“ mit Vierergruppe (Nr. 8).
- `SeasonStandingsModern.tsx`, Spielplan-/Tabellen-Zellen: rohe Zahlen „4.5“ mit Punkt, Legende „Sieg 2 · Remis 1 · Niederlage 0“ (Nr. 10); `NachDemSpieltag.tsx`, `Tageswertung.tsx`, `HomeModern.tsx`: „4,0“ statt „4“ (Nr. 11).
- `season-matchday-fixtures-overview.ts`/Spielplan-Modell: der Slot der Staffel zeigt einen Pod mit 16 Mitgliedern in der Pod-Zeile (Typen stimmen, die Zeile ist für vier Teams gestaltet), die „Gegner im Pod“-Listen (`getSpieltagsGegnerFuerTeam`) nennen 15 Gegner.
- Die Arena zeigt die Staffel an so einem Termin weiter als Duell (Motor liest `staffelGross` noch nicht); Rangturm, Karte, Regie, Kommentar (70-02) und HUD (71-01) der Scheiben 2 und 3 sind nicht angeschlossen, ebenso der Sicht-Wächter-Eintrag.
- `gruppenWertText`/„Nach dem Spieltag“: Zielzeit stimmt (Dehnung 14,65), überrundete Teams tragen eine spätere Zeit hinter besserem Platz (Platz vor Zeit).
- PP: Referenz für die Quantil-Abbildung ist die des Vierer-Pods; keine Abnahme (rho, Pp) gerechnet.

**Was Anschluss B tun muss.** (1) Arena: `echterKader.staffelGross` im Motor lesen (`bahnPodAnzeigeKontext` für Staffel und mehr als vier Teams an `staffelGross.zeigen` binden), `eigenesTeam` aus `activeManagerTeamId`, Namen/Farben/Kürzel der Vereine, Draw/Step-Anschluss (`draw()`/`step()` der Seite, `sgzFortschritt`), Haken-Liste „Kommentar und HUD“ oben (1 bis 9), Sicht-Wächter-Eintrag, `sondenStaffelGross()` statt des Entwickler-Hakens; (2) Leser Nr. 4 bis 8 und Anzeigen Nr. 10 bis 12 mit `formatPunkte`, Ausgang und „möglich“ aus dem Viertel-Eintrag bzw. 4,5; Pod-Zeile mit 16 Mitgliedern; (3) Abnahme: PP-Referenz „gross“ ziehen (Quantil ersetzen), rho/Pp-Abweichung, Spieldauer bis 6 Minuten mit `miss-spieldauer-gebucht.mjs`, danach Fingerabdruck-Soll um eine eigene Zeile `STAFFEL-GROSS` ergänzen (außerhalb GESAMT); (4) Entscheidung 20er-Leiter und Liga-Umbau auf 20 Teams (Empfehlung B im Abschnitt davor).

**Prüfstand (Anschluss A).** Fingerabdruck der Wertung (`--node --soll-pruefen`) bei ausgeschaltetem Stempel: siehe Bericht; Tests: `tests/staffel-gross-anschluss.test.ts` (14), `staffel-format-stempel` (7) und die Bestandstests rund um Pods, Spielplan, Bilanz, Drei-Punkte grün.

## Anschluss B1: sichtbar in der Arena (18.12.)

**Was gebaut ist.** Mit Stempel `staffelFormat=gross` und 16 Teams zeigt die normale Arena (`battle-mode.html`, Host `FoundationBattleArenaHost.tsx`) das **gebuchte Liga-Rennen** statt des Duells: gleiche Saat, Kader, Aufstellung und Formkarten (`staffelGrossLauf`, gezeigt = gebucht, per Test und Sonde belegt: Schritt für Schritt über den Normalpfad ergibt dieselben Platz- und Zielzeit-Strings wie der Haken). Iso-Welt, Rangturm (mit Punkten und Bilanz 3P/2P/U/N), Regie-Chip, Minikarte, Kommentar und Endstand mit 16 Zeilen laufen im Normalpfad; ohne Stempel bleibt alles Zeichen für Zeichen (Fingerabdruck GESAMT `77c1b8dc47e0` gleich Soll).

**Haken im Normalpfad** (alle über `sgzAnschlussAktiv()`, sonst unberührt): `bahnPodAnzeigeKontext` (Staffel bis 20 Teams), `bahnPodAnzeigeBauen` (`sgzAnschlussBauen`), `bahnPodAnzeigeAbbauen` (`sgzAnschlussAbbau`), `stepSpurt` (feste Schrittweite `sgzAnschlussSchritt`), `draw()` (`sgzAnschlussZeichnen`), `updateHudBahn()` (`sgzAnschlussHud`: Uhr, Leiste, Ticker, Endstand), `zeitFaktor` (immer 1), `bereit` in `reset()` (wartet auf die Welt, höchstens 40 s), Kader-/Wertungstabelle und Team-Farben für mehr als vier Seiten, `renderEndstandBahn` (zwei Tafeln, Platz/Team/Zeit/Punkte/Bilanz, eigenes Team golden, „+n Runde“ für Überrundete).

**eigenesTeam und Mehrspieler.** `pod.eigeneSeite` kommt vom Host aus `podBezugTeamId` (aktives Team des Managers, nie `teams[0]`); jeder Mensch sieht dasselbe Rennen, das eigene Team golden. Das Rennen selbst hängt an keinem Team.

**Kommentar und HUD.** `70-02`: `"staffel"` in `KOM_DISZIPLINEN`, `KOM_EV` `sg_ansage`, `sg_verhaken`, `sg_stab`, `sg_fuehrung`, `sg_wechselgasse`, `kommentarStaffelBeobachten()` (entdoppelt über `staffelGrossKommentarEreignisse`). HUD „Spielerlebnis“ (`71-01` `hudErlebnisStand`, `ArenaHudErlebnis.tsx`): `stand.staffelGross` (Runde, Leiter, Bilanzspalte, 16 Zeilen mit `ligaVorschau`); Streifen zeigt die ersten drei und das eigene Team.

**Sonden.** `sondenStaffelGross()` (`staffelGrossAnzeigeStand`, `staffelGrossAnzeigeErgebnis`), eingetragen in `90-03`, Schlüsselwächter und Fixture aktualisiert. **Sicht-Wächter:** Eintrag `staffel-gross` (Nähe, Blick, Kamera, Weg grün; ein Kontakt außer Bild in `ERWARTET_ROT`), Einzelheiten `docs/regeln/sicht-waechter.md`. Tests: `tests/staffel-gross-anschluss-b1.test.ts`.

**Anzeige-Korrekturen (reine Anzeige).** Läufer schauen bei merklicher Bodenbewegung in ihre tatsächliche Bewegungsrichtung (geglättet), die Zeichenschleife ist in `sgzFigurAnzeige`/`sgzFigurenFortschreiben` aufgeteilt (verhaltensgleich, damit die Sicht-Spur ohne Leinwand dieselbe Blickrichtung misst).

**Offen und ehrlich.** (1) Echte App-Seite mit HUD-Overlay (React) nicht gesehen: die Aufnahmen unter `/mnt/project-files/disziplin-bau/staffel/05-*.jpg` sind `battle-mode.html` allein (Aufnahmeskript `scripts/aufnahme-staffel-gross-arena.mjs`, das Layout des Modus „voll“ per CSS nachgestellt); das React-HUD ist nur typgeprüft und über die Motor-Tests belegt. Abstände zwischen HUD-Zonen und Rangturm in der echten App sind ungeprüft. (2) Das Rennen dauert 5:35 bis 6:28 (Sieger 5:35 bis 5:55): innerhalb der 6-Minuten-Ausnahme des Siegers, das letzte Team darüber (Motor, 84-02). (3) Kontakt-Kamera der Regie (ein Ellbogen abseits der Spitze, `ERWARTET_ROT`). (4) B2 (Leser in Saisonstand, Startseite, „Nach dem Spieltag“) nicht angefasst.

## 20er-Leiter entschieden (Chris, 18.12.)

Aus den Vorschlägen A/B/C oben wurde **keiner** genommen, Chris hat eine eigene Leiter gewählt (Bestätigung „vorschlag mit punkten passt doch“): Punkte **5 / 4,5 / 4 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5 / 0 / 0** (Summe 45,5, Schnitt 2,275, bei 16 Teams 2,281: die Staffel wird nicht wichtiger). Bilanzspalte bei 20 Teams: **Platz 1 bis 8 = 3P, 9 bis 12 = 2P, 13 bis 16 = U, 17 bis 20 = N** (nicht Viertel, sondern 8/4/4/4). Die 16er-Leiter bleibt unverändert.

Gebaut hinter dem Stempel `staffelFormat` (Standard aus, keine Messung): `STAFFEL_LEITER_20`, `STAFFEL_GROSS_GROESSEN = [16, 20]`, `istStaffelGrossGroesse` in `lib/standings/punkte-format.ts`; `podPunkteTabelle(20)`; Spielplan, Buchung, Drei-Punkte-Ausnahme, Prognose-Urteil und Anzeige-Leser lesen dieselben Funktionen; Motor `84-02` kennt die Leiter. Eine Liga mit einer anderen Teamzahl (nicht 16 oder 20) bleibt bei Vierergruppen. Die Liga selbst hat weiter 16 Teams (`LEAGUE_SIZE`), die 20er-Wertung greift erst mit dem Liga-Umbau.

## Gebiet je Spiel aus dem Baukasten (18.12.)

Nur Darstellung (Fingerabdruck unverändert). Die Große Staffel liest ihr Gebiet nicht mehr fest aus dem Wüstenpfad, sondern wählt es je Spiel aus der Saat des Rennens aus dem Zeitfahr-Baukasten `ZFH_GEBIET` (Modul 61-09):

- **Wahl:** `sgzGebietListe()` nimmt jedes Gebiet des Baukastens mit fertig zugeschnittenem Boden und Wegstreifen (`bilder.boden`, `bilder.c_v1`, `streifenZ0` = 0). Heute Frostpass, Wüstenpfad und Moorwald; der Höllenschlund liest seinen Weg aus einem größeren Bild und bleibt der Zeitfahr-Welt vorbehalten. `sgzGebietWaehlen(saat)` zieht daraus per Hash. **Ein neues Gebiet im Baukasten läuft ohne Änderung in 84-03 mit.** Die Sonde `staffelGrossAnzeigeStand().gebiet` nennt das gewählte Gebiet.
- **Bilder** (Boden, Weg, Requisiten samt Schatten, breites Tor) kommen aus `ZFH_GEBIET[<gebiet>].bilder`; der Zwischenspeicher der Bilder ist je Gebiet getrennt (`<gebiet>:<name>`).
- **Requisiten-Saat je Spiel:** der Zufallsstrom der Weltbildung (Bodenkacheln, Flecken, Streuung der Requisiten) startet aus fester Saat plus Saat des Rennens. Nur vorhandene Requisiten werden gestreut (Gewichte neu auf 1 gerechnet); Gebiete ohne Zuschauerbild (Moorwald) bleiben ohne Publikum.
- **Start/Ziel:** das breite Tor des Zeitfahrens (`r_tor8`) steht quer über die ganze Gasse an der Start/Ziel-Linie (Pfeilerabstand ≈ 0,74 der Bildbreite = 0,6 × (Gasse plus je 1 m), nach PM-Sichtung verkleinert; gespiegelt, weil der Kurs dort entlang x läuft). Fehlt das Bild, stehen die zwei Steinpfosten wie vorher.
- **Rundkurs-Form bleibt** (feste Wegpunkte in 84-02); ein Kurs-Generator ist ein eigener Schritt. Das Gelände (Höhenrauschen) ist je Spiel gleich.
- Aufnahme: `scripts/aufnahme-staffel-gebiete.mjs` (`SAATEN=11,12,13`, Bilder `<saat>-<gebiet>-t<s>.jpg`). Saat 11 = Wüstenpfad, 12 = Frostpass, 13 = Moorwald.

## Kamera auf die Stabübergabe (20.12.)

Quelle: Plan `plan/vision-followups-20-12.md`, Staffel Punkt 2. **Nur Anzeige** (Regie `arena-engine/84-05`, kein Leser in Motor oder Wertung). Die Vierergruppe (altes Oval) hat bewusst eine feste Totale (`kameraUpdate` in 62-09 kehrt bei `istOval()` sofort zurück) und bleibt unberührt; die Regie-Kamera gibt es nur in der Großen Staffel, deshalb sitzt die Änderung dort.

- **Vorher:** die Regie schnitt nur auf die Wechselgasse (mindestens drei Wechsel innerhalb von 2 s). Die Übergabe eines einzelnen Spitzenteams blieb in der Totale.
- **Jetzt:** neues Regie-Ereignis `ue` („Stabübergabe“) für die Teams auf Rang 1 bis 3, vorhergesagt aus Strecke und Tempo (bis 6,5 s voraus). Der Führende bekommt Wichtigkeit 7 (Nahaufnahme), Rang 2 und 3 Wichtigkeit 5 (Mittel); die Wechselgasse (6/7), Kontakt und Führungswechsel gehen vor. Die Kern-Regie hält jede Einstellung mindestens 2 s und schneidet höchstens alle 3 s.
- **Bild = Wertung:** gefilmt wird der Übernehmende; Gebender und Übernehmender sind bis 1,0 s nach der Berührung beide im Kasten (Rechnung und Bild liegen höchstens 1,4 m auseinander, das garantiert der Motor), danach folgt die Kamera dem Übernehmenden. `anzeigeFiguren` nennt die tatsächlich gefilmten Figuren.
- **Wächter:** `tests/staffel-gross-regie.test.ts` („Stabübergabe der Spitzenteams“, Saat 11 und 12, 16 und 20 Teams): mindestens drei Schnitte, jede gefilmte Übergabe mit beiden Läufern im sichtbaren Bild, Abstand höchstens 1,4 m, der Gefilmte in mindestens 95 % der Messbilder im Bild, Haltedauer mindestens 2 s.
- **Bilder:** `/mnt/project-files/abnahme/staffel-uebergabe-20-12/` (je Übergabe `vor`, `beruehrung`, `nach`, dazu 2560×1440), Skript `scripts/aufnahme-staffel-uebergabe.mjs`, Messzeilen in `uebergabe-bericht.json`.
- **Grenzen:** Von den Übergaben der Plätze 1 bis 3 filmt die Kamera nicht alle (Mindestabstand der Schnitte, Wechselgasse hat Vorrang); in der Wechselgasse mit vielen Teams verdecken Torbogen, Banner und Gedränge den Gebenden teilweise.
