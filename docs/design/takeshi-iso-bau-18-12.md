# Takeshi als Iso-Arena: Bauplan (18.12.)

Verbindlich für alle Scheiben dieses Baus. Quellen (nur diese lesen): `takeshi-hindernis-pool-15-12.md` (Karteiblatt, Entscheidungen Abschnitt 0, Arena Abschnitt 6.1), `takeshi-varianten-15-12.md` (Mauer, Gabelung, Takt), Mockups `public/mockups/takeshi-hindernis-pool-15-12.html` und `takeshi-varianten-15-12.html` (Bauquellen `/mnt/project-files/takeshi-varianten/bauquellen/`: `welt.js`, `objekte.js`, `var_*.js`), Assets `/mnt/project-files/takeshi-assets/` (Iso-Rohbilder) und `/mnt/project-files/anim-assets/` (Bildfolgen), Iso-Kern `arena-engine/61-00`, Muster Zeitfahren-Iso `arena-engine/61-09`.

## Entscheidungen (Chris, 15.12.)

Pool-Prinzip (jedes Hindernis verlangt andere Werte), drei Stationen zuerst (Mauer, dann Gabelung, dann Takt), danach der ganze Pool. **Kein Ausscheiden:** wer fällt, wiederholt das Hindernis, bis er es schafft; die Brücke lässt keinen Wegwechsel mehr zu. Helfen bringt immer Helferpunkte (Support-Spalte). Nähe: Kontakt nur bis 2 m, Zeitfahren-Regel „Bild = Wertung“.

## Aufbau in drei Schichten

1. **Karteiblatt (Daten):** die zwölf Hindernisse O01 bis O12 als Tabelle (Familie, Werte in %, Spanne min/max, Rückfall allein). Eigenes Modul, keine Logik, keine Zeichnung.
2. **Iso-Welt und Stationen (Anzeige, eigene Module):** Kurs aus Stationsfeldern (je etwa 18 × 14 m) und gemalten Wegen (8 bis 12 m), Start (Tor, Wellenboxen) und Ziel (Torbogen, Zielband), Regie-Kamera. Zeichnet über den Iso-Kern (61-00, `kernProjekt`); Figuren aus dem Bestand mit 8 Richtungen; Bewegung gehört dem Requisit (Zustandsbilder, Drehung), keine neuen Figurenposen.
3. **Mechanik (Rechnung, eigene Module, hinter Stempel `takeshiPool`):** Zeit je Station aus Werten gegen Spanne, Fehlversuch = von vorn, Helfer, Nerven nur als Anzeige, Wellen aus den vorhandenen Slots. Rückweg `OLY_TAKESHI_POOL=alt` (heutiger Kurs, Fingerabdruck unverändert).

## Grenzen dieses Baus

- Eigene Module nur für `takeshis-castle` (Manifest `arena-engine/reihenfolge.json`, `disziplinen: ["takeshis-castle"]`). **Chassis- und Kern-Dateien (62-07, 62-09, 63-02, 64-02, 65-02, 61-05, 60-01, 71-*) nur in der letzten Anschluss-Scheibe**, mit einzeiligen Haken `if(tkPoolAn())…`.
- Nicht selbst bauen: Pool-Zusammensteller, Puste/Ausdauer, bewegliche Requisiten (B5), Besetzung 2 bis 6, Schub-Duell, halbe Punkte (macht der Thread „Gemeinsame Disziplin-Bausteine“). Bis sie auf main liegen: Takeshi-eigene Minimalfassung hinter derselben Schnittstelle, klar benannt, später ersetzbar.
- Keine Messläufe (rho, Pp, Dauer) ohne Chris' Ja. Wertung nur hinter dem Stempel; `--soll-pruefen` muss ohne Stempel unverändert grün sein.
- PixelLab: nur Probe (höchstens 5 Generationen je Schritt, ein POST je Name, `flock /tmp/pixellab-bestell.lock`), Iso, freigestellt, ohne Sockel; sonst vorhandene Bilder.

## Scheiben

| # | Inhalt | Dateien |
|---|---|---|
| 1 | Karteiblatt, Iso-Welt, Start/Ziel, Station Mauer (Probe), Vorschau-Hebel `__arena.tkIsoVorschau` | nur Takeshi-Module |
| 2 | Stationen Gabelung und Takt (Fegearm, Kanone), Kamera-Regie über die Stationen | nur Takeshi-Module |
| 3 | Mechanik: Zeit je Station, Wiederholung, Helfer, KI-Wahl | nur Takeshi-Module, Node-Sonden |
| 4 | Wille-Familie (Schlamm, Dornen, Band), danach Kopf und Leute (Rätseltor, Leuchtpfad, Torwächter, Wippe, Kurbel) je als Scheibe | nur Takeshi-Module |
| 5 | Anschluss: Stempel, Haken im Chassis, Wellen, HUD, Wertung, Abnahme-Skript, Fingerabdruck | Chassis (einzeilig), `lib/`, Tests |

Jede Scheibe endet mit zwei bis vier Aufnahmen (1920 × 1080), Dateiliste und Abgleich gegen die Kontaktregeln der Spiel-Bibel.

## Scheibe 1: gebaut (18.12.)

**Gebaut (nur Anzeige, keine Wertung, kein Chassis-Eingriff):**
- `arena-engine/63-10-takeshi-karteiblatt.js` (55 Zeilen): `TK_FAMILIEN` und `TK_HINDERNISSE` (O01 bis O12 genau nach Pool-Dokument Abschnitt 4: Familie, Werte in %, Spanne min/max, Rückfall allein, Text). Reine Daten. Wächter `tests/takeshi-karteiblatt.test.ts` (zwölf Einträge, Summe 100, nur Matrix-Attribute ohne Power/Spirit, Namen/Werte/Spannen gegen das Pool-Dokument).
- `arena-engine/61-15-takeshi-iso-welt.js` (584 Zeilen): gemalter Boden (pro Pixel in kleiner Auflösung, hochskaliert ohne Glättung: Weg, Stationsfelder, Kantensteine, Wald-Auslauf), Start mit vier Wellenboxen und Tor „START“, Weg, Mauerfeld mit Mauer, Seil, Podesten, Zuschauerrand, Ziel mit Tor „ZIEL“, Zielband (reißt), Ziellinie, Waldkulisse, Regie-Kamera, acht echte Läufer aus SQUAD/OPP (je vier), 8 Richtungen, Ring und Kürzel, Einblender (Text mit Familie aus dem Karteiblatt), Staub. Beide Module in `hash-aus`; kein `rr()`, nichts am Läuferobjekt (nur Modulvariablen).
- Hebel `window.__arena.tkIsoVorschau({t, kamera, saat})` in `sondenTkIso()` (Modul 61-15), in `90-03` mit genau einer Zeile `...sondenTkIso(),` eingemischt; Eintrag in `tests/fixtures/arena-sonden-schluessel.json` (375) und `SONDEN_JE_DISZIPLIN`.
- `scripts/aufnahme-takeshi-iso.mjs`: statischer Server, Chromium, `flock /tmp/oly-aufnahme.lock`.

**Aufruf:** `tkIsoVorschau({t:7.2, kamera:"regie", saat:1})`. `t` in Sekunden der Schleife (20 s), `kamera` = `"regie"` (Standard, folgt den Ereignissen), `"start"`, `"mauer"`, `"ziel"`, `"totale"`, `"nah"`, `"kontakt"` oder `{gx,gy,T,h}` (Weltmitte in m, Pixel je Rautenbreite, Fokushöhe). Antwort `{ok,bereit,t,kamera,schleife,tReiss,ereignis,laeufer[],leinwand}`. **`bereit` ist anfangs false** (Bilder und Figuren laden nach): so lange erneut aufrufen. Gezeichnet wird deterministisch aus `t` auf `#cv`.

**Aufnahmerezept:** `flock /tmp/oly-aufnahme.lock node scripts/aufnahme-takeshi-iso.mjs --skala=2` (Optionen `--nur=<name> --t= --kamera= --saat= --viewport= --ausgabe=`). Ausgabe `/mnt/project-files/disziplin-bau/takeshi/s1/` (01 Start, 02 Wegstrecke, 03 Totale, 04 Mauer-Räuberleiter, 05 Mauer-Seil, 06 Mauer nah, 07 Ziel, `bericht.json`).

**Fallen:**
- Die Spielschleife (`loop()` → `draw()`) übermalt `#cv` jedes Bild. Für Standbilder `requestAnimationFrame` von außen anhalten (Init-Skript, Flag `__rafStopp`, erst nach `setDisc("takeshis-castle")` und Klick auf `#t2` setzen) und das Bild über `cv.toDataURL` holen, sonst liegen HTML-Rahmen im Bild. Elementaufnahme von `#cv` scheitert ohne den Klick („not visible“).
- Leinwand in `battle-mode.html` bei 1920×1080 nur 938×356 CSS-Pixel: `--skala=2` für scharfe Bilder; sie ist logisch 1240×470.
- `sondenTkIso` muss im Code genau zweimal vorkommen (Deklaration mit Kopfzeile `  function sondenTkIso(){ return {` und 90-03); Kommentarzeilen mit `//` zählen nicht.
- **Mauerachse:** `mauer.png` läuft entlang gx (links oben nach rechts unten), nicht „links unten nach rechts oben“. Torbögen (`bogen`, `zielband`) spannen über gy, die Läufer queren entlang +gx, daher keine Spiegelung. Die Mauer ist aus Scheiben zusammengesetzt (Turm links, Mittelstück zweimal, Turm rechts, 15,9 m), weil das Einzelbild nur etwa 4 m Mittelstück hat. Zinnentakt 13 px.
- Schleife ist 20 s (nicht 14 s): kürzer drängt drei Räuberleiter-Paare und das Seil auf 6 m Mauer. Nicht alle acht Läufer erreichen das Ziel innerhalb der Schleife.
- Figurenhöhe aus dem Standardkader schwankt (Golem, Echse); `groesse` wird nicht gesetzt.
- `/favicon.ico` liefert 404 (alt, nicht von dieser Scheibe).
- `node scripts/engine-zerlegen.mjs` nie aufrufen; Engine nur über Module und `engine-zusammensetzen.mjs`.

**Offen:** Tribünenbilder wirken grobkörnig; Namenskürzel überlappen in Gruppen (Wellenboxen, Mauerfuß); Gabelung und Takt (Scheibe 2); keine Mechanik, keine Zeit/Wertung (Scheibe 3); kein Chassis-Haken, keine Verbindung zur Regie des Kerns, kein echtes „Bild = Wertung“ (Scheibe 5). Aufnahmen bei 2560×1440 noch nicht gemacht.
