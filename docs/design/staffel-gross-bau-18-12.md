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

**Was offen ist.** Zweites Kamerabild für das „kleine Fenster“; Kamera auf Gemeldetes schneidet erst 1 s nach der Meldung (Regel 3 der Kern-Regie, vom Motor nicht vorherzusagen); Wechsel-Einblendung zählt 0,3 s nach dem dritten Wechsel; Bank-Läufer, Zielfeier, Anschluss, Stempel, Spielplan, Abnahme wie in den Scheiben davor; Punkte im Rangturm nur bei 16 Teams.
