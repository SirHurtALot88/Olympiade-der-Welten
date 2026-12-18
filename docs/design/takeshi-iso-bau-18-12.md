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

## Scheibe 2: gebaut (18.12.), Fegearm, Gabelung, Kanone

**Reine Anzeige, wie Scheibe 1:** keine Wertung, kein Chassis-Haken, keine Rechnung der Zeit je Station (das ist Scheibe 3). Nur Takeshi-Module (`disziplinen: ["takeshis-castle"]`), alle `hash-aus`. Fingerabdruck bleibt GESAMT `77c1b8dc47e0`.

**Gebaut:**
- **Strecke:** eine zusammenhängende gemalte Weltstrecke 128 × 100 m: Start (West), Fegearm-Feld, Gabelung (Teich mit Brücke, drei Türen, Schlammpfad), Kanone-Feld, Mauer, Ziel (Ost); Zickzack mit gerundeten Ecken (`tkiWegGeglaettet`), Stationsfelder etwa 18 × 14 m, Wege 8 bis 12 m, Randsteine, Wald, Felsen, Zuschauer, Teich mit Schaum, Schilf. Folge nach den Streckenregeln: Fegearm (O01 Takt, Spanne 8), Gabelung (O03 Kopf), Kanone (O02 Takt, zweite Hälfte), Mauer (O04 Leute, Spanne 12), Ziel; `TKI_STATIONEN` in `61-16`.
- **Bildfolgen** (aus `/mnt/project-files/anim-assets/`, ohne neue PixelLab-Bestellung) nach `public/sprites/arena/takeshi-iso/anim/<name>/<name>-NN.png`, Einträge `anim_<name>` in `index.json` (frames, fussX, fussY, fps): `fegearm` (16 Bilder je Umlauf), `kanone` (11, zugeschnitten auf 175 × 148), `bruecke` (9), `tuer` (8). Übernahme: `python3 scripts/takeshi-anim-uebernehmen.py` (wiederholbar, ändert die Quellen nicht).
- **Fegearm:** Umlauf 3,6 s aus der Zeit; Bild = Wertung, die Balkenenden stehen so, wie das Bild sie zeigt (Tabelle `TKI_FEG.enden`, 16 Bilder, aus den Pixeln vermessen, nicht gerechnet). Roter Keil = das Gebiet, das der Balken in den nächsten drei Vierteln einer Sekunde überstreicht; Zifferblatt (Ring, 16 Striche, der Strich unter dem Balken leuchtet); Läufer 0 rennt hinein (Treffer-Bild, Rückwurf, Staub, „−12 Nerven“), Läufer 1 und die Bahn S warten und gehen im sicheren Fenster, Läufer 3 zögert und wird von 2 geschubst (Angriff-Bild, Nähe 1,6 bis 2 m Warteschlangenabstand, beim Schubs ein Schritt).
- **Gabelung:** Wegweiser, drei Wege. Brücke über gemalten Teich (drei Module): Läufer 0 fällt in der Mitte (Treffer-Bild, Spritzer, Wellenringe), steht am Anfang auf und beginnt **von vorn** (Einblender „von vorn, kein Wechsel“, kein Ausscheiden); Läufer 1 kappt das Halteseil, Läufer 4 fällt (Brücke sackt, Seilenden fliegen). Türenwand: drei Bögen (Pappe = Bildfolge `tuer` Bild 8 mit Pappe aus der Blattmaske, Wand = geschlossenes Blatt, echt = öffnet nach 3 s Lesen mit Lichtspalt und Staub vom Sturz); Läufer 3 liest, 2 bricht durch die Pappe (Splitter), 5 rennt in die Wand („Wand!“). Schlammpfad: ovale Grube mit Blasen, Läufer 6 und 7.
- **Kanone:** Plattform am Rand, Ring wandert auf den Führenden und rastet nach 1,5 s ein (Fadenkreuz, Flackern), Schuss (Bildfolge, Mündungsfeuer), Kugel im Bogen, Einschlag mit Welle, Schutt, Staub, bleibender Krater. Zwei Schüsse, nie dieselbe Figur: erster trifft (Rückwurf, „−15 Nerven“), zweiter weicht aus („Ausgewichen!“).
- **Zeitplan** (`61-16`): Schleife `plan.L` = 69 s (nicht mehr 20 s); alle acht Läufer kommen bis ins Ziel. Reihenfolge der Läufer an der Mauer nach Ankunft (`plan.who`), die Rollen der Räuberleitern bleiben wie in Scheibe 1. Prüfung `tkiPlanPruefen`: kein Paar unter 0,6 m (nur die Räuberleitern sind in `extra.erlaubt` freigegeben), Tempo höchstens 7,2 m/s. Wächter `tests/takeshi-iso-stationsfolge.test.ts` (liest die Module als Text, ohne Browser).
- **Einblender** je Station links oben (Name, Familie aus dem Karteiblatt, Aktion), nimmt das Ereignis, das der Kamera am nächsten liegt (zwei Stationen laufen gleichzeitig); er verdeckt weder Tor noch Mauerkrone noch Figuren.

**Aufruf:** `tkIsoVorschau({t, kamera, saat})` (Hebel `sondenTkIso()`, neuer Schlüssel `tkIsoPlan()` liefert den Zeitplan: Ereignisse mit Zeiten, `extra` mit Zeitpunkten der Treffer, Kontaktprüfung). Kameras: `"regie"` (Standard, folgt den Ereignissen), `"start"`, `"fegearm"`, `"gabelung"`, `"bruecke"`, `"tueren"`, `"seil"`, `"kanone"`, `"mauer"`, `"ziel"`, `"totale"`, `"totale2"`, `"totale3"`, `"nah"`, `"kontakt"` oder `{gx,gy,T,h}`.

**Aufnahmerezept:** `flock /tmp/oly-aufnahme.lock node scripts/aufnahme-takeshi-iso.mjs --skala=2` (Standard-Ausgabe `/mnt/project-files/disziplin-bau/takeshi/s2/`, 16 Bilder; die Zeiten kommen aus `tkIsoPlan()`, nicht aus festen Zahlen). Einzelbild: `--t=<s> --kamera=<name> --name=<datei>`, `--plan` druckt den Zeitplan, `--nur=<name,name>`. Erster Aufruf zeichnet den 3,7-Megapixel-Boden einmal (etwa 1 s).

**Fallen:**
- **Bilderzeugung ist Bild = Wertung:** der Arm steht in der Rechnung dort, wo das Bild ihn zeigt; die Tabelle `TKI_FEG.enden` gilt nur für `sc` 0,9 und die gelieferten Bilder. Andere Bilder heißt neu vermessen.
- Der Fegearm schwingt in 1,2 m Höhe: auf dem Bildschirm kann der Balken einen Läufer überdecken, der am Boden 1 m daneben steht (Iso-Tiefe, kein Kontakt).
- Die Enden A und B der Tabelle tauschen die Rolle zwischen Bild 5 und 6; der Keil verfolgt deshalb den Winkel von Bild zu Bild und nimmt immer das nächstliegende Ende (`tkiFegWinkel`).
- Zwei Stationen laufen zeitlich übereinander (Brücke, Türen, Kanone, Seil), weil acht Läufer gestaffelt kommen. Die Regie-Spur schneidet nach dem Höhepunkt der laufenden Einstellung (`tkiKameraSpurBauen`), nicht jede Station kommt in der Regie vor (Seil und die zweite Kanone teils nur über feste Kameras).
- Brücke: Läufer stehen auf dem Deck vor dem Modul gezeichnet (`tkiStationTiefe`, +1 im Tiefenschlüssel), die Geländer vor und hinter der Figur lassen sich im Bildstapel nicht lösen.
- `tkiTuerMaskeHolen` liest die Blattfläche aus dem Unterschied der Türbilder 1 und 8 (`getImageData`, gleiche Herkunft nötig, sonst ohne Pappe/Lichtspalt).
- Neue Felder an Läufern oder Spielern gibt es nicht; Zustand nur in Modulvariablen (`tkiAnimSpeicher`, `tkiTuerMaske`).

**Offen:** Seil ist ein einfacher Bogen (keine Bildfolge), Schlammpfad ohne Bildfolge, Pappe aus Pixeln statt PixelLab-Bild; Tribünen- und Zuschauerreihen bleiben grobkörnig (Scheibe 1); Namenskürzel überlappen in Gruppen; keine Mechanik (Zeiten je Station aus Werten, Stempel, Chassis-Haken: Scheibe 3); Regie-Spur zeigt nicht jedes Ereignis.

## Politur Scheibe 2 (18.12.)

Vier Punkte, nur Takeshi-Module, nur Anzeige; Fingerabdruck unverändert. Aufnahmen `/mnt/project-files/disziplin-bau/takeshi/s2b/` (`--liste=s2b --skala=2`, 11 Bilder, `bericht.json` mit `kuerzelUeberlappungen` je Bild).

1. **Fegearm trifft sichtbar.** Ursache war eine Verkettung: Treffer irgendwo am Balken (auch hinter der Säule, Spitze nur Pixel neben der Säulenachse), Rückwurf 5 bis 6 m, Aufnahme 0,4 s nach dem Treffer (Arm längst weitergedreht), roter Keil begann erst am Balken (der von hinten anlaufende Läufer stand nie darin) und war nur 4,0 m lang (Treffer bei 4,1 m). Jetzt: `tkiFegSuche(art "treffer")` nimmt nur Treffer an der **Spitze** (`TKI_FEG.treffSpitze` 0,75 m) und nur im Fenster neben der Säule (`treffX0/X1`); Rückwurf kurz und vom Arm weg (`wurfZiel`: aus der Mitte heraus plus ein Stück zurück, 1,5 bis 1,7 m); Keil aus `tkiFegKeile(t)` (61-16, dieselbe Funktion zeichnet und prüft): beginnt 0,3 rad hinter dem Balken, Radius `keilR` 4,4 m, Zifferblatt gleich groß; `fegearm`-Kamera [38,4 87,2 T52], Regie-Schnitt zum Schubs mittig zwischen Paar und Nabe, Schubs-Stern und „Schubs!“ stehen am Paar (nicht am Treffpunkt). Wächter-Zahlen (`tkiFegPruefen`, auch in `tkIsoPlan().feg`): beide Treffer Spitze 0,67 m vom Fuß, im Keil, Spitze 1,26 Rautenbreiten neben der Säule, 0,5 s später 3,0 bzw. 4,5 m vom Balken, Laeufer und Spitze in der Regie- und der festen Kamera im Bild; Schubs: Paar 2,0 m auseinander, beide samt Arm im Bild. Beide Treffer treffen bauartbedingt dasselbe Bild 1 der Folge (Fenster).
2. **Kürzel.** Über dem Kopf (nie unter den Füßen), Rechtecke aus `tkiKuerzelLegen` (reine Rechnung, Wächter prüft dieselben Rechtecke): Fokus-Läufer und Beteiligte des laufenden Ereignisses (`tkiFokusSatz`, im Start alle acht) voll, alle anderen kleiner und durchscheinend; wer kollidiert, rutscht in Zeilenschritten hoch, ein leises Kürzel über zwei Zeilen entfällt. Die Vorschau liefert die gezeichneten Rechtecke in der Antwort (`kuerzel`), das Aufnahmeskript zählt Überlappungen: 0 in allen Bildern.
3. **Schlammpfad.** Streifen 12 m (`gy 50..62`, 5 m breit, Exponent 3,4/7: langer Streifen mit gerundeten Enden, nicht oval); Bildfolge `anim/schlamm` (8 Bilder, `takeshi-anim-uebernehmen.py`): nur Blasen und Ringe gegenüber Bild 0 als Overlay an drei Stellen im Takt (gelbe Ringe zu blassem Sand umgefärbt); Dellen der Vorläufer in zwei Spuren (Grundtiefe von früheren Wellen, je Durchgang tiefer); Läufer 7 geht zuerst, schneller, in der rechten vorgetretenen Spur, Läufer 6 sinkt in der linken bis zu den Knien ein (z −0,34, Figur wird an der Oberfläche abgeschnitten, Schlammwulst um die Beine, „Steckt fest!“, Blubbringe), zieht sich heraus; Spritzer an den Füßen. Neues Ereignis `schlamm` mit Einblender und Regie-Schnitt; „in der Spur spart Zeit“ ist nur das Tempo der gestellten Probe. Folgeanpassungen: nach der Mauer laufen Paare im gleichen Tempo (`paarV`, sonst holt der Schnellere auf), Läufer 6 wartet am Ende des Pfades 1,2 s und nimmt den Rückweg auf einer anderen Linie (sonst Gegenverkehr mit 5); Schleife 72 s. Kamera `gabelung` [59,6 58,5 T36] zeigt Brücke, Türen und Schlamm zusammen.
4. **Zuschauerbänder.** Ursache war das Bild `publikum_sitz_b.png` (TDM-Publikum): ein voll deckendes Rechteck mit schwarzem Untergrund, das auf dem Boden als dunkles Band hinter den Reihen stand; dazu nicht ganzzahlige Skalierung (Faktor 2,19 bzw. 3,03 je Bildpixel bei Skala 2). Behoben: `scripts/takeshi-publikum-bereinigen.py` schneidet den randverbundenen schwarzen Untergrund frei (`takeshi-iso/publikum_sitz_b.png`, Quelle unverändert); Zuschauer und Tribünen werden auf ganze Geräte-Pixel je Bildpixel gerundet und aufs Geräte-Pixelraster gesetzt (`tkiKx`, `ganz`); ein Rasenfleck unter jeder Reihe, damit sie auch am Weltrand nicht auf dem dunklen Untergrund stehen.

**Fallen:** `tkiPlanAuszug().ereignisse` trägt jetzt `tK`/`tKrone` (Mauer). `--kamera=gx,gy,T,h` im Aufnahmeskript für freie Kameras, `--ts=a,b,c` für mehrere Bilder.

**Restmängel:** Tribünen-Bild selbst (72 × 46, Menge als Farbbrei) bleibt grob, das ist die Vorlage, nicht die Skalierung; der Weltrand links vom Start ist weiter flacher dunkler Untergrund; die zwei Fegearm-Treffer zeigen dasselbe Armbild; die gelben Ringe des Schlamm-Assets sind nur blass umgefärbt.

