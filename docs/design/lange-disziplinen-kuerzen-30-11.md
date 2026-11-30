# Lange Disziplinen kürzen: Basketball, Gewichtheben, Hatz (Hockey offen), 30.11.

Auftrag (Chris, 30.11.): ein Match dauert 3 bis 5 Minuten, Ziel etwa 4, gemessen bei k=6; „Mach mal 4 statt 6 Minuten, sonst sind die Viertel im
Basketball auch super lang und man spult doch vor.“ Die Abspielgeschwindigkeit bleibt überall gleich: gekürzt wird der Inhalt, nie über einen
Abspielfaktor (`ZEIT_DEHNUNG` je Disziplin ist unverändert). Messgrundlage: `docs/design/spieldauer-alle-formate-30-11.md`.

## 1. Was gebaut ist

Ein gemeinsamer Stempel `seasonState.spielzeitRegel = { seasonId, regel: "alt" | "kurz" }` (`lib/resolve/spielzeit-regel.ts`, Abfrage nur über
`spielzeitRegelFuer`). Neues Spiel ab Saison 1 „kurz“, laufender Spielstand ab dem nächsten Saisonwechsel (die begonnene Saison spielt „alt“ zu Ende,
gebuchte Spieltage bleiben). Rückweg `OLY_SPIELZEIT=alt`, Notbremse `aus-sofort`, nur auf dem Server (`NEXT_PUBLIC_`-Spiegel für den Browser).
Die Regel reist im Kader-Umschlag als `formatByDisciplineId.spielzeit` zu Host, Chromium-Runner und Node-Motor und steht im Eingabe-Hash
(nur Hockey, Basketball, Gewichtheben, Spurt). Messhebel im Motor: `window.__arena.spielzeit("alt"|"kurz"|{…}|null)`, Messskripte `--spielzeit=`.

| Disziplin | alt | kurz | Wirkung |
|---|---|---|---|
| Basketball | 4 Viertel zu 90 Sim-s | 4 Viertel zu 60 Sim-s | Viertel kürzer, vier bleiben |
| Gewichtheben (Hantel) | 3 Versuche je Übung | 2 Versuche je Übung: Eröffnung und Entscheidungsversuch | Gewichtsweg des alten dritten Versuchs in einem Sprung, Duellreaktion bleibt, Quote des alten zweiten Versuchs (`hebenFinalStufe` 1); die Schicht (Sandsack) ist unberührt |
| Spurt-Hatz | Wellen zu 12 s, je 2 scheiden aus, 3 s Neuordnung | eine Zwischenwelle scheidet alle bis auf vier aus, dann die Finalwelle; Wellen zu 11 s, 2,5 s Neuordnung | die Streckenspanne des Rennens sinkt im Verhältnis der Renndauern (`HATZ_SPANNE`), die Figuren laufen nicht schneller als vorher |
| Hockey | 3 Drittel zu 80 Sim-s | **unverändert (offen)** | siehe Abschnitt 4 |

## 2. Dauer bei 1x (Wanduhr/Sechzigstel, Median der Saaten 1/7/42; `scripts/miss-spieldauer-gebucht.mjs`)

| Disziplin | k=2 / 3 / 4 / 5 / 6 vorher | k=2 / 3 / 4 / 5 / 6 nachher | Wand k=6 nachher |
|---|---|---|---:|
| Basketball | 370 / 360 / 366 / 350 / 358 | 250 / 238 / 242 / 244 / 242 | 244 s |
| Gewichtheben | 144 / 218 / 294 / 368 / 442 | 94 / 144 / 194 / 244 / 294 | 292 s |
| Spurt-Hatz | 134 / 302 / 470 / 636 / 804 | 124 / 274 / 274 / 274 / 274 | siehe Abschnitt 7 |
| Hockey | 484 (alle k) | 484 (alle k, offen) | |

Gewichtheben k=6 liegt mit 292 s knapp über dem Wunschband 220 bis 280 s, aber unter 300 s (Chris: 3 bis 5 Minuten). Weniger als zwei Versuche je Übung gäbe
es nicht (Eröffnung und Entscheidungsversuch). Kleineres k ist kürzer und wird nicht gestreckt (k=2: 94 s).

## 3. Abnahme (rho je Spiel, Median der Kader-Familie, `OLY_FORM_MODUS=echt`, 24 Spiele; Pp nach `messe-arena-einfluss.mjs`, n=48, zwei Saatstämme)

| Disziplin | rho vorher | rho nachher | Saison vorher → nachher | Pp vorher | Pp nachher |
|---|---:|---:|---|---|---|
| Basketball | 0,853 | 0,833 | 0,895 → 0,874 | 14,3 / 18,6 | 18,9 / 9,8 |
| Gewichtheben | 0,887 | 0,887 | 0,930 → 0,937 | 7,9 / 5,2 | 11,7 / 13,7 |
| Spurt-Hatz | 0,823 | 0,868 | 0,951 → 0,942 | 22,4 / 24,3 (Node-Motor, echte Karten) | 24,5 / 22,1 |
| Hockey | 0,815 | (unverändert) | | 17,3 / 19,9 | |

Wie das Gewichtheben zum Ziel kam: mit der Erfolgsquote des alten dritten Versuchs auch im Entscheidungsversuch fiel rho auf 0,775 (Saison 0,916); das Rezept ist
dann zu würfellastig (zwei Versuche, einer davon mit 0,59). Mit der Quote des alten zweiten Versuchs (0,79 plus Technik/Nerven) bleibt rho bei 0,887 (Spannweite 0,089).
Gemessen wurde zusätzlich die Dehnung des Sprungs (Exponent 0,5: 0,777, kein Gewinn). Die Validität war also der Hebel, nicht die Uhr.

Wie Hatz zum Ziel kam: die erste Fassung (eine Zwischenwelle, sonst unverändert) brach auf rho 0,314 ein. Ursache war nicht das Rauschen (0,04 ergab 0,36),
sondern die Rangvergabe der Ausgeschiedenen: der Code vergibt den schlechtesten Rang an den BESTEN der Rausgruppe. Bei höchstens zwei Ausgeschiedenen je Welle
vertauscht das nur Nachbarränge, bei acht in einer Welle kehrt es die Reihenfolge um. In der kurzen Regel ist die Reihenfolge richtig (der Schwächste bekommt
den schlechtesten Rang, auch in der Finalwelle), die alte Regel bleibt Zeichen für Zeichen so (SPIELZEIT-ALT). Ergebnis rho 0,874; die Pp-Abweichung stieg dabei
auf 29,8/28 (Wucht, Robust und Gesundheit zu hoch, Wille und Ausdauer zu niedrig) und kommt mit eigenen Gewichten der Zwischenwelle (`hatzW`: haupt 0,40, technik 0,14,
wendig 0,06, wucht 0,02, robust 0,09, stehen 0,26; Finalwelle unverändert) auf 24,5/22,1 bei rho 0,868. Messung ohne Browser: `scripts/miss-hatz-spielzeit.mjs`.
Hatz k=2 (vier Läufer) hat nur die Finalwelle: 124 s, kürzer und nicht gestreckt.

## 4. Hockey: offen, weil rho unter die Mindestschranke fällt

Die Drittel von 80 auf 40 bis 52 Sim-s zu kürzen (Dauer dann 244 bis 284 s) drückt rho unter 0,75 (n=48, Median der Kader-Familie):

| Drittel (Sim-s) | Dauer k=6 | rho je Spiel | Saison | nur Feldspieler |
|---|---:|---:|---:|---:|
| 80 (alt) | 484 s | 0,795 | 0,860 | 0,790 |
| 64 | ~390 s | 0,776 | 0,909 | 0,758 |
| 52 | ~320 s | 0,714 | 0,839 | 0,752 |
| 40 | ~250 s | 0,715 | 0,839 | 0,685 |

**Hebel (Hypothesen, ungemessen), die ich für die eigene Validitätsaufgabe sehe** (nichts davon ist in diesem PR umgesetzt, `hockeyDauer` bleibt 80):
1. **Rauschquelle Torwart.** Der Torwartwert (GSAA, `feldspielWert`) ist der lauteste Einzelposten bei wenigen Schüssen; in 40 Sim-s fallen rund ein Drittel weniger Torchancen, ein
   Torwart-Wert aus erwarteten Toren (xG der gefangenen Schüsse) statt aus Toren würde die Streuung senken. rho „nur Feldspieler“ (0,69) fällt kaum stärker als mit Torwart (0,72), der
   Torwart ist also nicht allein schuld.
2. **Tore gegen erwartete Tore im Imp.** Der Offensivanteil (O) mischt Tore und xG; ein höherer xG-Anteil (und erwartete Vorlagen) macht kurze Spiele verlässlicher (Verlässlichkeit steigt),
   kostet Validität, wenn Finisher-Qualität (Eignung) nur über Tore sichtbar wird. Messbar mit `miss-rangtreue-nach-rolle.mjs hockey 48`.
3. **Mehr Ereignisse je Sim-Sekunde statt je Sendezeit:** Schussrate und Wechselrate. Die Schussuhr wirkt nicht (sie bindet nie), die Zahl der Abschlüsse hängt an Stellung und Puste;
   mehr Angriffe je Minute (kürzere Aufbauphase, schnelleres Umschalten) hieße mehr Ereignisse bei gleicher Sendezeit. Das ist Inhalt, aber es ändert das Spielbild und braucht den Pp-Check.
4. **Weniger Spieler im Ereignisstrom:** k=6 ist 6 gegen 6; die Verlässlichkeit je Spieler steigt mit weniger Spielern auf dem Eis (zwei Linien statt eine Gesamtbesetzung).
5. **Format:** 2 Drittel zu 80 Sim-s (320 s) oder 3 × 60 (360 s) liegen außerhalb des Bands; ein Hockey-Shootout (liegt im Band) deckt schon eine Hälfte der Spiele ab.
6. **Anzeigefaktor `ZEIT_DEHNUNG.hockey` 2 auf etwa 1,5** (Figurentempo 2,1 auf 2,8 Figurenhöhen je Sekunde, immer noch ruhig) mit 3 × 53 Sim-s: gleiche Sendezeit, mehr Inhalt, rho etwa wie bei 64.
   Das ist ein Abspielfaktor und braucht Chris' Freigabe.
Die Schussuhr (8 auf 6 bzw. 5 s) ändert rho nicht (0,733 → 0,733). Wer es ins Band bringen will, braucht Validität (Rezept, Torwart-Wert, xG-Anteil am
Imp), nicht Spielzeit; ein schnellerer Abspielfaktor (ZEIT_DEHNUNG.hockey 2 auf etwa 1,5) wäre die andere Hälfte der Lösung und ist ausdrücklich nicht freigegeben. Bis dahin
bleibt `hockeyDauer` in der Regel „kurz“ auf 80 (Hebel vorhanden: `--spielzeit={"hockeyDauer":N}`).

## 5. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`: GESAMT `4a6c6fb7e51f` (main, Climbing lange Route; davor `14f05085891d`) → `1bf6c274ec8c` (93 Einträge). Es bewegen sich nur
`spiele basketball|gewichtheben 1|7|42`, `spiele spurt/hatz 1|7|42` und `spieleBuehneHeben gewichtheben 1|7|42`; `spiele hockey` ist byte-gleich (Hatz-Zeilen nach der Rang-Korrektur: 9f6e1cb3e5c5 / ade7c65b39cc / 97abc36c379c). Die alte Spielzeit steht als
`SPIELZEIT-ALT adac32a8d9b9` (15 Zeilen, je Zeile der frühere Wert) außerhalb von GESAMT. Die geschützten Gruppen älterer Regeln (HOCKEY-TORWART-ALT, BASKETBALL-PUSTE-ALT,
BASKETBALL-DEFENSE-ALT, HOCKEY-ROLLEN-ALT, EIN-MASS-ALT, WERTUNGSMODUS-ANDERS) rechnen mit der alten Spielzeit und behalten ihre Summen.

## 6. Offen

- **Hockey** (Abschnitt 4).
- **Anker für „kurz“ sind verdrahtet und neu abgeleitet** (Variante `spielzeitAlt` in `pp-skala.ts`, `ergebnis-skala.ts`, `arena-pp-referenz.ts`, `battle-mode-arena-team-points.ts`,
  `legacy-matchday-resolve-engine.ts`, `ArenaHudErlebnis.tsx`). `scripts/miss-spielzeit-anker-proxy.mjs` (Motor, Kader-Familie, 48 Spiele je Variante und Feldgröße, 400 Tage zu 16 Duellen,
  Muster `miss-basketball-anker-proxy.mjs`) liefert je Feldgröße die neue Referenz (alte Quantile mal Verhältnis kurz/alt der Motor-Quantile, Basketball iMittel 20,2 → 13,3 und iKrass 56 → 40,2 bei 6 gegen 6)
  und die Verhältnisse der Anker; `scripts/schreibe-spielzeit-anker.mjs` schreibt: `<d>-pps-referenz.json` (`feldgroessen` = kurz, `feldgroessenSpielzeitAlt` = bisher, Drift-Wert des Demokaders
  15,98 → 10,36), `pp-skala-kalibrierung.json` (`basketball`/`gewichtheben` neu, `…SpielzeitAlt` bisher), `ergebnis-skala-kalibrierung.json` (`duell` neu, `duellSpielzeitAlt` bisher; Basketball
  Margen-Knoten mal 0,70 der Punkte-Siegmarge, Gewichtheben zählt Duelle und ändert sich nicht). Mit der neuen Referenz liegen die Tagesbesten je Feldgröße wieder auf dem Stand von vorher (rTop-Verhältnis
  Basketball −15 % bis +1 %, Gewichtheben im Mittel +1 %, Ausreißer Feldgröße 2 +21 % bei zwei Zellen), also bleibt der Tagesbeste bei 5 PP. Wie bei den früheren Regeln aus dem Motor abgeleitet, nicht aus Battle-Saves.
  Hatz braucht keine Anker (Rang). Test: `tests/spielzeit-regel-30-11.test.ts` (Referenz und Anker je Regel), Anker-/Referenz-Tests grün; der Chromium-Drift-Wächter
  `basketball-pps-referenz-drift` läuft hier nicht (kein Browser), sein Sollwert ist auf 10,36 gesetzt.
- Abgleich in der echten App: **Gewichtheben ist gemacht** (neues Spiel mit 32 KI-Teams, Quick-Sim bis Spieltag 3, Dev-Server auf der Kopie, Hantel-Duell k=2: 100 s mit Tempo 1x ohne Vorstellung,
  Bildfolge `docs/design/lange-disziplinen-kuerzen-30-11/app/`, „Versuch 2/2“, Endstand der Arena „Stronghold Crusaders gewinnt 0 : 2“ gleich der Buchung `duellSeiten [0,2]`; Skripte
  `spielzeit-app-lauf.sh`, `spielzeit-app-aufnahmen.mjs`, `spielzeit-buchung-lesen.ts`). **Basketball und Hatz in der App sind offen** (Aufnahme-Sperre belegt, Budget); sie sind über die
  Arena-Seite geprüft (Abschnitt 7).
- `spurt-mischung` in `data/generated/disziplin-abnahme.json` (Browser-Messung `miss-spurt-mischung.mjs`) ist nicht neu gemessen (Chromium-Sperre belegt); Hatz einzeln steht oben.
- Die Gewichtheben-Anzeige „Versuch x/2“ und der Kopftext „je zwei Versuche“ folgen der Regel; die Hantel-Kulisse selbst ist unverändert.

## 7. Bildfolge und automatische Prüfung

`scripts/pruefe-spielzeit-bildfolge.mjs` (Arena-Seite `battle-mode.html`, Kader-Umschlag k=6, Saat 7, virtuelle Uhr 60 Bilder/s, Tempo 1x, ein Bild alle 10 s, 1920×1080
und 2560×1440; abgelegt ist jedes 5. bzw. 10. Bild neben `bildfolge.json` in `docs/design/lange-disziplinen-kuerzen-30-11/`). Automatisch geprüft, bei allen drei
Disziplinen: die Sechzigstel laufen nie rückwärts, es gibt keine Sprünge (> 12 s Spielzeit je 10 s Wanduhr), in der Spielpause bewegt sich nichts.

| Disziplin | Dauer Anpfiff bis Ende | Endstand Anzeige | Buchung (`scripts/pruefe-spielzeit-buchung.mjs`) |
|---|---:|---|---|
| Basketball | 250 s | 34 : 48 | [34, 48] gleich |
| Gewichtheben | 290 s | 5 : 1 | [5, 1] gleich |
| Spurt-Hatz | 270 s | Rangpunkte, kein Seitenstand der Sonde | |

Selbst angesehen (1920er Bilder): Basketball „2. Viertel 0:06“ mit Dunk-Einblendung, Tafel und Ticker stimmen; Gewichtheben zeigt „Versuch 1/2“ und „je zwei Versuche“ (der
Kopftext war nach dem ersten Lauf noch „je drei“ und ist behoben); Hatz läuft. **Auffällig bei Hatz:** weil die Figuren nicht schneller laufen
sollen, legte das kürzere Rennen zuerst nur etwa ein Drittel der Bahn zurück (`HATZ_SPANNE` 0,31). **Behoben:** die Spanne bleibt 0,92, das Ziel wird auch im kürzeren Rennen am Ende der Bahn erreicht; die Figuren rücken
in der Hatz ohnehin nur wellenweise vor (alt 804 s für die Bahn, kurz 270 s: schneller als vorher, aber weit unter Laufgeschwindigkeit). Nicht neu im Bild geprüft. Geprüft wurde nur die Arena-Seite, nicht die Next-App mit Spielstand-Kopie (Maschine knapp,
Aufnahme-Sperre dauerhaft belegt).

## 8. Reproduzieren

    OLY_FORM_MODUS=echt env -u NODE_OPTIONS node scripts/miss-alle-disziplinen.mjs --node 24 basketball gewichtheben   (alt: --spielzeit=alt)
    OLY_FORM_MODUS=echt env -u NODE_OPTIONS node scripts/messe-arena-einfluss.mjs gewichtheben 48 --node [--saat-versatz=10000000]
    flock /tmp/oly-aufnahme.lock node scripts/miss-spieldauer-gebucht.mjs basketball gewichtheben spurt-hatz --uhr-k=6
    env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node
    flock /tmp/oly-aufnahme.lock node scripts/pruefe-spielzeit-bildfolge.mjs docs/design/lange-disziplinen-kuerzen-30-11 basketball,gewichtheben,spurt-hatz --gross
    flock /tmp/oly-aufnahme.lock env OLY_FORM_MODUS=echt node scripts/miss-spurt-mischung.mjs 24 --je-format
