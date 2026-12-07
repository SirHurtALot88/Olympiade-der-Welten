# Figuren-Animationen: Konzept und Schreib-Leitfaden (07.12.)

**Auftrag (Chris, 07.12., wörtlich):** „du kannst auch fable das überarbeiten lassen wie gerade das konzept ist um animationen zu
schreiben - es dürfen nur nicht jetzt schon neue freigegeben werden, aber gerne schon mal das konzept erstellt wenn man sich was
wünschen würde für unsere 20 diszis - welche animationen benötigt man, in welcher priorität und wie viele generierungen was kosten
würde. Und natürlich qualitativ, was muss geschrieben werden, wie bekommt man passend zum bild kreative angriffe, waffen, usw hin?
das alles hätte ich gerne mal sauber damit wir nicht 5k generationen nur immer für fixes ausgeben müssen!“

**Status:** nur Konzept. Nichts bestellt, kein Code geändert, keine neue Animationsart freigegeben
(`docs/regeln/pixellab.md`, „keine neuen ohne Freigabe“). Dieses Dokument ist die Entscheidungsgrundlage.

**Wie Zahlen gekennzeichnet sind:** „gemessen“ = `usage.generations` aus einer Job-Antwort oder Zählung an Dateien im Repo, mit
Quelle. „gerechnet“ = aus gemessenen Größen mit der Faustformel der Stilprobe abgeleitet. „geschätzt“ = Annahme ohne Messung.

## Kurzfassung

1. **Der Bestand ist vollständig, aber schmal:** 372 Spielerfiguren, jede mit genau vier Arten (walk, angriff, treffer, tod) in Süd,
   Ost, Nord. Alles andere im Spiel (Werfen, Heben, Klettern, Leiden, Jubeln, Springen) ist heute Ersatz: die Angriffsanimation,
   gestauchte, gekippte oder gedrehte Standbilder und gezeichnete Requisiten.
2. **Neun neue Arten würden die zwanzig Disziplinen abdecken**, drei davon sind „Muss“ (`jubel`, `wurf`, `leiden`), vier „Soll“
   (`heben`, `sprung`, `klettern`, `idle`), der Rest „Kann“.
3. **Der Kostenhebel ist die Bildzahl:** eine Animation mit 8 Bildern kostet laut PixelLab-Regel und allen Messungen immer
   1 Generation je Richtung, egal wie ausladend die Figur ist. Alle neuen Arten sind deshalb als 8-Bilder-Animationen mit nur den
   Richtungen entworfen, die die Engine wirklich zeigt. Das Muss-Paket kostet so **5 Generationen je Figur**, das Soll-Paket **4**.
4. **Stufenplan:** Stilprobe 35, Menschenkader Muss 63, Menschenkader Soll 51 (zusammen rund 150 = 3 % des Monatsbudgets von 5.000).
   Alle Kaderspieler mit Figur dazu: rund 1.120 weitere. Der ganze Bestand mit allen neun Arten im alten Zuschnitt (16 Bilder,
   3 Richtungen) wären rund 12.900, das ist der Weg, den man lassen sollte.
5. **Fixes kommen aus fünf wiederkehrenden Ursachen** (Nord-Drehung, doppelte Requisiten, Effekte am Bildrand, eingebackenes Blut,
   Canvas-Wachstum). Mit dem Rezept vom 07.12. ist der Reparaturanteil an den Animationskosten von 33 % (21.11.) auf 6 % gefallen
   (gemessen, Abschnitt 1.3). Der Leitfaden in Abschnitt 5 macht dieses Rezept verbindlich und ergänzt es um Vorlage, Checklisten
   und zehn Beispiele.

---

## 1. Bestand

### 1.1 Arten, Richtungen, Bildzahlen (gemessen)

Zählung am Index `data/generated/figuren-sprites.json` und an den PNG-Dateien unter `public/sprites/figuren/` (Stand `origin/main`
07.12., Commit d240597ff).

| Größe | Wert |
|---|---|
| Einträge im Index | 373 = **372 Spielerfiguren** + Schiedsrichter (`__schiri`). Dazu drei fertige Figuren auf Branch `claude/figuren-dp-rest-07-12` (Calista, Blood Cook Brutta, Camille), zusammen rund 375, im Auftrag „rund 380“. |
| Canvas der Grundpose | 333 Spielerfiguren mit 80 px, 30 mit 168, 8 mit 128, 1 mit 96 |
| Grundposen im Spiel | Süd, Ost, West, Nord (bei PixelLab liegen je Figur 8 Richtungen, exportiert werden 4) |
| Animationsarten (Kanon) | `walk`, `angriff`, `treffer`, `tod` |
| Richtungen der Streifen | Süd, Ost, Nord. **West ist Ost gespiegelt** (`arena-engine/11-01-figur-pixel.js`), wird nie bestellt. |
| Vollständigkeit | **372 von 372** Spielerfiguren haben alle vier Arten in allen drei Richtungen |
| Bildzahl `walk` | 17 Bilder (16 + Startbild) bei 338 Gruppen, 9 bei 45 (das sind vor allem die 168er-Figuren) |
| Bildzahl `angriff` | 17 bei 349, 9 bei 36 |
| Bildzahl `treffer` | 9 bei 371, 17 bei 1 |
| Bildzahl `tod` | 17 bei 332, 9 bei 44, 5 bei 2 |
| Zweitfassungen | 12× `angriff2`, 10× `walk2`, 6× `tod2`, 1× `angriff3` (Altlasten der Reparatur vom 07.11., die Engine spielt nur die erste) |
| Sonderarten | `pfiff` (nur Schiedsrichter), `hyroxTechnik` / `hyroxKletter` / `hyroxKraft` (nur Cassandra, nur Ost, 9 Bilder; `docs/design/spurt-hyrox-nahkamera-08-11.md`) |

Streifenhöhe der 80er-Figuren (4.020 Streifen): 80 px bei 1.622, 84 bei 641, 88 bei 268, 92 bei 297, 96 und mehr bei 1.192.
Von den 2.919 Streifen mit 17 Bildern liegen **866 (30 %) bei 96 px oder mehr**, also in der teuren Stufe (Abschnitt 4.1).

### 1.2 Wie die Engine die vier Arten wählt

`zeichnePixelFigur()` in `arena-engine/11-01-figur-pixel.js` kennt für alle zwanzig Disziplinen dieselbe Auswahl:

| Zustand der Einheit | gezeigte Art | Abspielzeit |
|---|---|---|
| `u.down` ohne `vizSturz` (echter K.o.) | `tod`, einmal, letztes Bild bleibt | 0,9 s |
| `u.vizSturz` (Sturz, Abrutschen, Patzer) | `treffer`, einmal, letztes Bild bleibt | 0,9 s |
| `u.lunge > 0` (jede „Aktion“) | `angriff` | Dauer von `lunge`, je nach Disziplin 0,15 bis 0,5 s |
| Lebenspunkte gesunken | `treffer` | 0,3 s |
| in Bewegung | `walk`, Schleife | laufend |
| sonst | Grundpose der Blickrichtung, **unbewegt** | |
| `u.vizJubel` | Grundpose, hüpft per Versatz | |

Zwei Dinge folgen daraus für die Kosten. Erstens: Jede Disziplin, die eine „Aktion“ zeigen will, bekommt die persönliche
Angriffsanimation der Figur, also Hackbeil, Blütensturm oder Eclair-Wurf, auch beim Korbwurf. Zweitens: Eine Aktion läuft
0,15 bis 0,5 Sekunden. Bei 60 Bildern je Sekunde sind das 9 bis 30 Bildschirmbilder; 8 Animationsbilder reichen dafür aus,
16 sind in den kurzen Fällen gar nicht alle zu sehen.

Optionale Arten mit Rückfall gibt es schon als Muster: `HYROX_PIXEL_ART` (hat die Figur die Art nicht, fällt sie auf `angriff`
zurück) und `u.vizArt` (Schiedsrichter-Pfiff, Shootouts). Neue Arten lassen sich auf demselben Weg einhängen, ohne dass eine Figur
ohne die neue Art schlechter aussieht als heute. Das ist reine Anzeige (Fingerabdruck bleibt).

### 1.3 Was eine Figur heute kostet (gemessen)

Alle Zahlen sind `usage.generations` der Job-Antworten aus den genannten Dokus.

| Runde | Figuren | Grundfigur | Animationen | Reparatur / Zweitbestellung | Summe | je Figur |
|---|---:|---:|---:|---:|---:|---:|
| D-P-Kader 21.11. (`figuren-kader-dp-21-11.md`) | 6 | 60 | 87 | 29 | 176 | 29,3 |
| Fünf neue 07.12. (`figuren-basis-07-12.md`) | 5 | 50 | 81 | 14 (Korgo zweite Grundfigur 10, Mortadello 4) | 145 | 29,0 |
| Bluschel 07.12. (`figur-bluschel-07-12.md`) | 1 | 10 | 18 | 12 (zweite Grundfigur 10, Treffer 2) | 40 | 40,0 |
| Jolia 07.12. (`figur-jolia-eclair-07-12.md`) | 1 | 10 | 12 | 0 | 22 | 22,0 |
| D-P-Rest 07.12. (Branch `claude/figuren-dp-rest-07-12`) | 3 | 30 | 45 | 3 | 78 | 26,0 |
| **Summe** | **16** | **160** | **243** | **58** | **461** | **28,8** |

- **Grundfigur:** fest 10 (80×80, `create-character-pro`, `create_from_concept` mit Porträt).
- **Animationsset:** 12 bis 21, im Mittel 15,2 (243 / 16). 12 kostet eine kompakte Figur (Canvas bis 92), 21 eine ausladende
  (Canvas ab 96 in allen 16er-Richtungen).
- **Ohne Fehlgriffe** kostet eine Figur im Mittel 25,2 (403 / 16). **Fehlgriffe machen 58 von 461 aus, also 12,6 %.**
- **Reparaturanteil an den Animationskosten:** 21.11. (altes Rezept, Nord im selben Auftrag wie Süd/Ost) 29 von 87 = **33 %**.
  07.12. (Nord als eigene Rückenfassung) 9 von 156 = **6 %**. Dazu kamen am 07.12. zwei verworfene Grundfiguren (20), beide wegen
  ungenauer Beschreibung (Farbe, Markenzeichen).

**Wert des Animationsbestands (gerechnet):** Aus den Streifenhöhen und Bildzahlen aller 372 Figuren ergibt die Faustformel aus
Abschnitt 4.1 rund 5.300 Generationen für die Animationen (Mittel 14,3 je Figur, Median 12; 216 Figuren bei genau 12, 63 bei 21)
und 3.720 für die Grundfiguren. Das ist der Preis, den ein Neuaufbau heute hätte, nicht die historische Rechnung; die Kosten der
Nord-Kampagne vom 06./07.11. sind im Repo nicht protokolliert.

### 1.4 Wer die Figuren überhaupt zeigt (gemessen am live-save-Abbild vom 07.12., 12:56)

| Gruppe | Spieler | davon mit Figur |
|---|---:|---:|
| Menschenkader (im Spielstand derzeit nur D-P, Chris) | 11 | 11 (8 auf `main`, 3 auf dem Branch D-P-Rest) |
| Alle 32 Kader | 336 | 119 (35 %) |
| Figuren ohne Kaderplatz | | 253 von 372 |

Das ändert die Hochrechnung: „Animation X für alle 380 Figuren“ bezahlt zu zwei Dritteln Figuren, die gerade niemand aufstellt.
Und umgekehrt: 217 Kaderspieler der KI-Teams haben gar keine Figur und treten als Baukasten-Figur an. Der Stufenplan in
Abschnitt 4.3 geht deshalb nach Kadern, nicht nach dem Bestand. Franky und Ramona haben im aktiven Spielstand noch kein Team;
steigen sie ein, kommt je Kader dieselbe Stufe dazu wie für D-P.

---

## 2. Bedarf je Disziplin

Quelle für „heute“: die Zeichenmodule in `arena-engine/` (in Klammern), nur gelesen. „Gemeinsam“ heißt: ein Text für alle
Figuren mit Körperbau-Variante (Abschnitt 2.2). „Je Figur“ heißt: eigener Text aus den Eigenheiten der Figur.
**Bestellt werden muss in beiden Fällen je Figur**, „gemeinsam“ spart Schreib- und Prüfarbeit, keine Generationen.

### 2.1 Tabelle für alle 20 Disziplinen

| # | Disziplin | Bewegungen für ein gutes Bild | Heute stattdessen | Neue Art (gemeinsam / je Figur) |
|---|---|---|---|---|
| 1 | Basketball | Wurf, Pass, Sprung zum Rebound, Block, Jubel | `angriff` für Wurf, Pass, Rebound, Steal (`lunge` 0,3 bis 0,5; `34-01`, `34-03`), auch im Dreier-Shootout (`vizArt="angriff"`, `32-02`). Ein Krieger schießt den Dreier mit dem Axthieb. | `wurf`, `sprung`, `jubel` (gemeinsam) |
| 2 | Hockey | Schuss, Check, Parade, Sturz, Jubel | `angriff` plus gezeichneter Schläger an einem festen Handpunkt (`PIXEL_SCHLAEGER`, `11-03`); Sturz = `treffer`, letztes Bild gehalten (`31-02`); Torwart `angriff` | `wurf` als Schussbewegung, `jubel` (gemeinsam); Sturz bleibt `treffer` |
| 3 | Football | Pass, Tackle, Fangen, Jubel | `angriff` für Pass, Tackle und im Goal-Line-Duell (`32-03`) | `wurf`, `jubel` (gemeinsam); Tackle bleibt `angriff` |
| 4 | Gewichtheben | Anheben, Stemmen, Halten, Scheitern, Tragen | Hantel als gezeichnetes Requisit über der stehenden Figur, bei der Enthüllung `angriff` (`44-01`, `44-04`); Sandsack-Schicht: `walk` (`41-03`, `41-04`) | `heben` (gemeinsam), Scheitern = `leiden` |
| 5 | Showcase | Singen, Salto, Kraftakt, Kampfkunst, Schießen, Zaubern | `angriff` plus Mikrofon, Degen oder Bogen als Requisit; **Salto = die ganze Figur wird einmal um ihre Mitte gedreht**, Kraftakt = Stauchung (`46-01`); Patzer = `treffer` | `sprung`, `heben`, `jubel` (gemeinsam); Kampfkunst, Zauber: `angriff` passt (je Figur, vorhanden) |
| 6 | Eiskunstlauf | Gleiten, Sprung, Pirouette, Hebefigur, Sturz | `walk` plus Kufe; **Pirouette = Figur dreht sich wie ein Uhrzeiger um den Fußpunkt**, Sturz = `treffer` plus Kippen um 66°, Hebefigur = Versatz nach oben plus `angriff` (`46-02`) | `sprung`, `heben` (gemeinsam); Pirouette bräuchte eine eigene Art (Kann) |
| 7 | Breaking (Folter) | Zufügen, Aushalten, Aufbäumen, Einbrechen, Aufgeben | Peiniger: `angriff` plus Neigung. Opfer: **Grundpose, die zittert, auf 80 % gestaucht oder nach hinten gekippt wird**; „Steingesicht“ = reglos; gebrochen = `tod` (`44-03`, `43-01`) | `leiden` (gemeinsam mit einer Zeile je Figur); Zufügen bleibt `angriff` (je Figur, vorhanden) |
| 8 | Wettessen | Schlingen, Kauen, voll sein, Jubel | Grundpose mit „Kau-/Schling-Wipper“ (`45-15`), Jubel = Hüpfen der Grundpose (`44-09`) | `jubel` (gemeinsam), „voll sein“ = `leiden`; `essen` als Kann |
| 9 | Speed-Schach | Sitzen, Ziehen, Uhr schlagen, Grübeln | Figur steht am Tisch, Schachuhr als Requisit; Sitz-Animation bewusst nicht gebaut (`46-06`) | `idle` (gemeinsam); `sitzen` als Kann |
| 10 | I-Spy | Suchen, Bücken, Finden, Kopfschütteln | `walk` plus Lupe als Requisit, bei der Enthüllung `angriff` (`44-08`) | `jubel` für den Fund, `idle` (gemeinsam) |
| 11 | Tennis | Aufschlag, Vorhand, Rückhand, Hechten | `walk` plus gezeichneter Schläger mit eigener Schlagphase (`44-07`, `11-02`) | `wurf` als Aufschlag (gemeinsam, nur wenn der Schläger am Sprite sitzt, siehe 6.2) |
| 12 | Fechten | En garde, Ausfall, Parade, Treffer | Degen als Requisit mit Phasen, dazu `angriff` und `treffer` (`44-06`). Passt am besten von allen Bühnen. | keine neue; `parade` als Kann |
| 13 | Spurt (mit Hürden, HYROX) | Sprint, Hürdensprung, Klettern, Schieben, Erschöpfung | `walk`; Hürde = Versatz nach oben plus 6 % Streckung; HYROX-Stationen = `angriff` (nur Cassandra hat eigene), Kraft = Stauchung (`65-02`) | `sprung`, `klettern`, `leiden` (gemeinsam) |
| 14 | Staffel | Sprint, Stabübergabe, Jubel | `walk` plus Stab als Requisit; Feier = Versatz (`64-03`) | `jubel`, `leiden` nach der Übergabe (gemeinsam) |
| 15 | Zeitfahren | Laufen am Berg, Erschöpfung | `walk`, bis 9° vorgeneigt; Erschöpfung = zusätzliche Kippung und 6 % Stauchung (`65-02`) | `leiden` (gemeinsam) |
| 16 | Climbing | Greifen, Ziehen, Hängen, Abrutschen | **`walk-north` (Rückenansicht des Gehens), an der Wand gedreht** (`65-01`, `canyonPoseBild`); Abrutschen = `treffer` | `klettern` (gemeinsam, nur Nord) |
| 17 | Takeshi's Castle | Laufen, Springen, Ducken, Sturz, Aufrappeln | `walk`; Sprung = Versatz, Ducken = Stauchung auf 82 %, Aufrappeln = Taumel-Drehung (`65-02`, `64-04`); Sturz = `treffer` | `sprung` (gemeinsam); Sturz bleibt `treffer` |
| 18 | TDM | Angriff, Treffer, Tod, Fernkampf | Kanon, dafür gebaut. Geschosse sind ein Strich mit Punkt (`70-01`). | keine neue Art; Geschosse als Requisit/VFX (frei bestellbar) |
| 19 | Battlefield | wie TDM | Kanon | keine; `jubel` für den Sieger |
| 20 | Mini-DM | wie TDM | Kanon | keine; `jubel` für den Sieger |

Überall gleich: Wartende, Bank, Aufstellung, Einlauf und Siegerehrung zeigen die **unbewegte Grundpose**; Jubel ist ein Hüpfen
dieser Pose (`45-01`, `vizJubel`).

**Schwimmen** (im Auftrag als Beispiel genannt) braucht keine der zwanzig Disziplinen.

### 2.2 Die neun Arten im Zuschnitt

Jede Art ist so geschnitten, dass sie 8 Bilder hat und nur die Richtungen bekommt, in denen die Engine sie zeigt.

| Art | Was sie zeigt | Richtungen | Bilder | Gen. je Figur | Disziplinen | Text |
|---|---|---|---:|---:|---|---|
| `jubel` | Sieg: Arme hoch, ein Sprung oder die Signatur-Geste der Figur, zurück in die Grundpose | Süd | 8 | 1 | alle 20 (Tor, Punkt, Sieg, Feier, Einlauf) | gemeinsam plus eine Geste je Figur |
| `wurf` | Ausholen und kraftvoll nach vorn werfen oder stoßen, leere Hand bzw. Waffe gesenkt | Ost, Süd | 8 | 2 | Basketball, Football, Hockey, Tennis, Showcase | gemeinsam |
| `leiden` | krümmt sich, zittert, ringt nach Luft, richtet sich mühsam auf (Schleife) | Ost, Süd | 8 | 2 | Breaking, Zeitfahren, Spurt, Staffel, Gewichtheben, Wettessen, Verlierer | gemeinsam plus eine Zeile je Figur |
| `heben` | geht in die Knie, stemmt mit beiden Armen über den Kopf, hält | Süd | 8 | 1 | Gewichtheben, Showcase, Eiskunstlauf, HYROX | gemeinsam |
| `sprung` | geht in die Hocke, springt gestreckt ab, landet | Ost | 8 | 1 | Spurt, Takeshi, Eiskunstlauf, Showcase, Basketball | gemeinsam |
| `klettern` | Rückenansicht: greift abwechselnd nach oben und zieht sich hoch (Schleife) | Nord | 8 | 1 | Climbing, Takeshi, HYROX | gemeinsam |
| `idle` | atmet, verlagert das Gewicht, Markenzeichen bewegt sich (Schleife) | Süd | 4 | 1 | alle 20 und alle Seiten mit Figur | gemeinsam plus ein Detail je Figur |
| `essen`, `sitzen`, `parade`, `sturz`, `lauf` | je eine Disziplin oder schon brauchbar ersetzt | Ost oder Süd | 8 | je 1 | Wettessen, Schach, Fechten, Sturz-Disziplinen, Bahn | gemeinsam |

**Körperbau-Varianten.** Die Lehre aus der HYROX-Probe: Ein Pauschaltext passt nicht auf einen Golem oder eine beinlose Nixe
(`spurt-hyrox-nahkamera-08-11.md`, Abschnitt 3.3). Jeder gemeinsame Text hat deshalb fünf Fassungen, gewählt über ein Feld
`koerperbau` in der Figurvorlage (Abschnitt 5.7):

| `koerperbau` | Beispiel | `sprung` | `klettern` | `heben` |
|---|---|---|---|---|
| `zweibeiner` | Calista, Conan | Hocke, Absprung, Landung | Hand über Hand | Kniebeuge, Stemmen |
| `vierbeiner` | Bluschel, Brightpaw | Satz mit allen vier Beinen | krallt sich hoch | richtet sich auf die Hinterbeine auf, stemmt mit den Vorderpfoten |
| `beinlos` | Zynara, Tidesprinter, Abyssalfin | schnellt aus der Windung hoch | windet sich hoch | bäumt den Leib auf, stemmt mit den Armen |
| `gefluegelt` | Amarie, Emilia | kurzer Flügelschlag, hebt ab, landet (Flügel halb gefaltet) | zieht sich hoch, Flügel angelegt | Stemmen, Flügel angelegt |
| `fahrzeug_koloss` | Mortadello, Morphobrick | Roller macht einen Satz bzw. schwerer Stampfsprung | wuchtet sich hoch bzw. Rückfall auf `walk-north` | Stemmen aus dem Sitz bzw. mit dem ganzen Leib |

---

## 3. Priorität

Bewertet nach Sichtbarkeit (wie oft und wie groß im Bild), Zahl der Disziplinen und Wirkung auf das Spielgefühl.

### Muss

| Art | Begründung |
|---|---|
| `jubel` | **Alle 20 Disziplinen**, an den emotional wichtigsten Stellen (Tor, Sieg, Feier, Siegerehrung), oft groß im Bild. Heute hüpft ein Standbild. Billigste Art überhaupt: 1 Generation je Figur. |
| `wurf` | Drei Feldspiele mit zwölf Figuren auf dem Feld und einer Aktion alle paar Sekunden: die häufigste Aktion im Spiel wird mit der falschen Bewegung gezeigt (Axthieb als Korbwurf). Größter sichtbarer Fehlgriff nach Häufigkeit. |
| `leiden` | Breaking besteht heute nur aus einem zitternden, gestauchten Standbild; die ganze Disziplin ist „Schmerz aushalten“ und hat dafür kein einziges Bild. Dieselbe Art trägt Erschöpfung in vier Bahn-Disziplinen, das Scheitern beim Heben und die Verliererpose. Sieben Disziplinen. |

### Soll

| Art | Begründung |
|---|---|
| `klettern` | Nur drei Disziplinen, aber Climbing zeigt über die ganze Spieldauer eine gehende Rückenansicht, die an der Wand gedreht wird. 1 Generation je Figur (nur Nord). Bestes Verhältnis nach den Muss-Arten. |
| `heben` | Gewichtheben zeigt die Figur groß und frontal; die Hantel schwebt über einer stehenden Figur. Vier Disziplinen. 1 Generation. |
| `sprung` | Fünf Disziplinen. Der heutige Ersatz (Versatz nach oben) ist bei kleinen Bahnfiguren erträglich, beim Salto und bei der Pirouette als gedrehtes Ganzbild nicht. |
| `idle` | In jeder Disziplin und auf jeder Seite mit Figur stehen die meisten Figuren die meiste Zeit still. Kein Fehler, aber der größte Hebel für „lebendig“. 4 Bilder, 1 Generation. Rang 4 der Soll-Liste, weil nichts falsch aussieht, nur starr. |

### Kann

| Art | Warum nur Kann |
|---|---|
| `sturz` (mit Aufstehen) | `treffer` als Sturz funktioniert seit dem Umbau vom 10.11. brauchbar. |
| `essen`, `sitzen`, `parade` | je eine Disziplin; Requisit und kleiner Wipper tragen das Bild. |
| `lauf` (Sprint) | `walk` im schnellen Takt liest sich als Laufen. |
| Schlägerschwung für Tennis und Hockey | Der Schläger ist heute ein gezeichnetes Requisit an einem festen Handpunkt. Eine Schwung-Animation ohne Schläger im Sprite passt nicht zu diesem Requisit, mit Schläger im Sprite bräuchte jede Figur eine Fassung je Sportgerät. Erst klären, dann bestellen (Abschnitt 6.2). |
| Pirouette | eine Disziplin; als echte Drehung bräuchte sie alle acht Richtungen der Grundfigur als Bildfolge, das geht ohne Bestellung (Abschnitt 6.3). |

---

## 4. Kosten

### 4.1 Generationen je Animation und Richtung

Regel laut PixelLab-Werkzeugführer und sechs Abrechnungen (`pixellab-stilprobe-figuren-07-12.md`, Abschnitt „Wo die Grenze
liegt“): pixminimax kostet **1 Generation für jede Animation mit 4 oder 8 Bildern**; längere folgen dem hochskalierten
Animations-Canvas. Faustformel aus den Messungen: 1 Generation, solange (hochskalierte Kante)² × Bildzahl unter 589.824 bleibt,
sonst 2. Kante bis 128 px zählt doppelt. Einen kostenlosen Kosten-Endpunkt gibt es nicht; den Canvas wählt PixelLab selbst und
man sieht ihn erst in der Job-Antwort.

| Figur, Animations-Canvas | 4 / 8 Bilder | 12 Bilder | 16 Bilder (Kanon) | 20 Bilder |
|---|---:|---:|---:|---:|
| 80er-Figur, Canvas 80 bis 84 | **1** (gemessen) | 1 (gerechnet) | **1** (gemessen) | 1 (gerechnet) |
| 80er-Figur, Canvas 88 bis 92 | **1** (gemessen) | 1 (gerechnet) | **1** (gemessen) | 2 (gerechnet) |
| 80er-Figur, Canvas 96 bis 108 | **1** (gemessen) | 1 (gerechnet) | **2** (gemessen) | 2 |
| 80er-Figur, Canvas 112 | **1** (gemessen) | 2 (gerechnet) | **2** (gemessen, Bluschel Ost) | 2 |
| 128er-Figur, Canvas 168 | 1 (Regel) | 1 (gerechnet) | **1** (gemessen) | 1 (gerechnet) |
| 168er-Figur, Canvas 216 | 1 (Regel) | **1** (gemessen) | 2 (gerechnet) | 2 |
| 256er-Figur | 1 (Doku) | 2 (gerechnet) | **2** (gemessen) | 3 (gerechnet) |

„Gemessen“ in der Spalte 8 Bilder: alle `treffer`-Bestellungen seit dem 21.11., auch bei Canvas 100 bis 112 (Morphobrick,
Mortadello, Brutta, Bluschel), kosteten 1 je Richtung.

### 4.2 Hochrechnung je Animationsart über den Bestand

Gerechnet aus den Streifenhöhen jeder einzelnen Figur (als Näherung für den Canvas einer neuen Animation diente ihr vorhandener
`walk`- bzw. `angriff`-Streifen derselben Richtung; beide Näherungen liefern dasselbe Ergebnis).

| Zuschnitt einer neuen Art | je Figur | Bestand (372) | Kader mit Figur (119) | D-P (11) |
|---|---:|---:|---:|---:|
| 3 Richtungen, 16 Bilder (wie der Kanon) | 3,85 (nur 62 % der Figuren bleiben bei 3) | rund **1.430** | rund 465 | rund 44 (gerechnet) |
| 3 Richtungen, 12 Bilder | 3,09 | rund 1.150 | rund 355 | 33 |
| 3 Richtungen, 8 Bilder | 3,00 (sicher) | 1.116 | 357 | 33 |
| 2 Richtungen, 8 Bilder | 2,00 (sicher) | 744 | 238 | 22 |
| **1 Richtung, 8 Bilder** | **1,00 (sicher)** | **372** | **119** | **11** |

Pakete nach Abschnitt 2.2, alle mit 8 Bildern:

| Paket | Arten | Gen. je Figur | Bestand (372) | Kader mit Figur (119) | D-P (11) |
|---|---|---:|---:|---:|---:|
| Muss | `jubel` S, `wurf` O+S, `leiden` O+S | 5 | 1.860 | 595 | 55 |
| Soll | `klettern` N, `heben` S, `sprung` O, `idle` S | 4 | 1.488 | 476 | 44 |
| Kann | fünf Arten, je eine Richtung | 5 | 1.860 | 595 | 55 |

Zum Vergleich der alte Zuschnitt: neun Arten mit 16 Bildern in drei Richtungen über den ganzen Bestand wären 9 × 1.430 = rund
**12.900 Generationen**, mehr als zweieinhalb Monatsbudgets.

### 4.3 Stufenplan

Reserve für Nachbestellungen: 15 % (geschätzt). Gemessen sind 6 % mit dem Rezept vom 07.12. bei den vier bekannten Arten; für neue
Arten mit noch unerprobten Texten ist mehr angesetzt.

| Stufe | Inhalt | Rechnung | Generationen | Anteil an 5.000 |
|---|---|---|---:|---:|
| **0** | **Stilprobe:** drei Figuren verschiedenen Körperbaus (ein Zweibeiner, ein geflügeltes oder ausladendes Wesen, ein beinloses oder vierbeiniges), Muss und Soll | 3 × 9 = 27, Reserve 8 | **35** | 0,7 % |
| **1** | **Menschenkader (D-P, 11), Muss** | 11 × 5 = 55, Reserve 8 | **63** | 1,3 % |
| **2** | **Menschenkader, Soll** | 11 × 4 = 44, Reserve 7 | **51** | 1,0 % |
| 3 | Gegner im Kader mit Figur (108), Muss | 108 × 5 = 540, Reserve 81 | 621 | 12,4 % |
| 4 | Gegner im Kader mit Figur (108), Soll | 108 × 4 = 432, Reserve 65 | 497 | 9,9 % |
| 5 | 253 Figuren ohne Kaderplatz, Muss und Soll | 253 × 9 = 2.277, Reserve 342 | 2.619 | 52 % (nicht empfohlen) |
| laufend | jede neue Kaderfigur | Kanon 22 bis 31, dazu Muss 5 und Soll 4 | 31 bis 40 | |

- Stufen 0 bis 2 zusammen: **rund 150**. Stufen 0 bis 4: **rund 1.270**.
- Je weiterem Menschenkader (Franky, Ramona, sobald sie ein Team haben): 63 für Muss, 51 für Soll, falls die Figuren schon da sind.
- **Monatsbudget:** 5.000. Für Dezember sind davon 1.200 (GMs, Sponsoren, Items) und 1.500 (Kulissen Climbing, Takeshi) vergeben,
  es bleiben 2.300 für I-Spy/Breaking-Kulissen, neuen Kader und Reparaturen (`docs/regeln/pixellab.md`). Letzter gemessener
  Kontostand: 3.889,41 (07.12., 13:11 UTC, Doku D-P-Rest).
- Ein Fehlbetrag außerhalb dieses Konzepts, damit die Prioritäten ehrlich bleiben: 217 Kaderspieler der KI-Teams haben keine
  Figur. Bei 25 je Figur wären das rund 5.400 Generationen (gerechnet aus dem Mittel in 1.3). Ob eine neue Animation für 119
  Figuren mehr bringt als 20 fehlende Gegnerfiguren, ist eine Frage für Chris.

### 4.4 Hebel, um bei 1 Generation je Richtung zu bleiben

| Hebel | Wirkung | Beleg |
|---|---|---|
| **8 Bilder für jede neue Art** | immer 1 je Richtung, unabhängig von Canvas, Flügeln, Waffen | Regel im Werkzeugführer; alle `treffer` seit 21.11. |
| **Nur die Richtungen bestellen, die die Engine zeigt** | Muss-Paket 5 statt 9 Richtungen | West ist gespiegelt; `jubel` und `heben` frontal, `klettern` nur von hinten, Bahn seitlich |
| **12 statt 16 Bilder für ausladende Figuren im Kanon** | 1 statt 2 je 16er-Richtung, bis zu 9 Generationen je Figur gespart (21 wird 12) | Stilprobe, Plan B; für Canvas bis 108 gerechnet, nicht gemessen. Betrifft 30 % der Streifen. |
| **Kompakte Grundfigur** | hält den Animations-Canvas unter 96 | Bluschel: Schweif bis 1 px an den Rand, Ost-Streifen 112 px, je 2 Generationen |
| **Kompakte Aktion** | derselbe Effekt von der Bewegungsseite | Hieb über den Kopf statt weiter Seitenschwung; Effekte „close around her“ statt nach vorn |
| **Eine Richtung als Probe vor dem Rest** | zeigt den Canvas für 1 statt 9 Generationen | Vorschau der PixelLab-Oberfläche stimmt für ausladende Figuren nicht (Stilprobe, Leviathan) |
| **Geschosse, Blut, Glitzer als Requisit oder VFX in der Engine** | hält Effekte aus dem Streifen und damit vom Bildrand weg; ein Asset für alle Figuren | Jolia: Eclair-Geschoss etwa 1 Generation; Blut-Regel 07.12. |

Zwei Dinge fehlen dafür im Werkzeug (Vorschlag, nicht umgesetzt): `scripts/figuren-erzeuge-basis-charakter.py` hat die Bildzahlen
fest (`ARTEN_KANON` 16/16/8/16) und bestellt immer Süd und Ost zusammen. Für 12 Bilder bei ausladenden Figuren, für neue Arten
und für die Probe einer einzelnen Richtung braucht es je Art eine Bildzahl und eine Richtungsliste aus der `subjekte.json`.

---

## 5. Schreib-Leitfaden

Gilt für Grundfiguren und Animationen. Ziel: Der erste Auftrag sitzt. Alle Formulierungen stammen aus Bestellungen, die im
ersten Anlauf bestanden haben, oder aus Reparaturen, die den Fehler behoben haben; die Quelle steht jeweils dabei.

### 5.1 Reihenfolge: erst sammeln, dann schreiben, dann in zwei Stufen bestellen

1. **Eigenheiten sammeln** aus Porträt, Name, Klasse, Rasse, Unterklasse, Makel (Regel „Eigenheiten“, 07.12.).
2. **Grundfigur schreiben und bestellen**, sonst nichts.
3. **QS der Standfigur** in 8 Richtungen neben dem Originalbild. Erst wenn sie besteht, weiter.
4. **Animationstexte schreiben**, Süd/Ost und Nord getrennt, und in der Doku der Figur ablegen, bevor bestellt wird.
5. **Bei ausladenden Figuren eine Richtung als Probe** (`treffer` Süd kostet sicher 1 und zeigt den Canvas).
6. **Rest bestellen, jeden Streifen Bild für Bild prüfen, Nord vergrößert.**

### 5.2 Aufbau eines Grundfigur-Auftrags

Feld `beschreibung`, englisch, 400 bis 900 Zeichen. Die Erst-Figuren mit durchschnittlich 163 Zeichen ergaben „0815“, die mit
440 Zeichen saßen (`figuren-reparatur-nord-07-11.md`, 1c).

| # | Baustein | Formulierung (erprobt) | Quelle |
|---|---|---|---|
| 1 | Kopfzeile | „Calista, a Badass of race Human, archetype Warrior/Royalty.“ | Kanon |
| 2 | **Ausstrahlung zuerst** | „A confident, powerful, cool …“, dazu eine Haltung: „Self-assured stance, chin up.“ Bei bösen Figuren: „brutal, blood-smeared, menacing, not cute“ | Freizügig-Probe; Kaelthra |
| 3 | Körperform, wenn kein Mensch | „NOT a human and NOT humanoid: …“, „stands on all four legs“, „no legs, the lower body is a long coiling serpent tail“ | Bluschel; Stilprobe Abyssalfin |
| 4 | Körper und Gesicht | Statur, Hautfarbe, Haar, Augen, Hörner, Ohren. Farben mit Gegenbeispiel: „muted warm sage green (not mint)“. Größe mit Nachdruck: „very large pale petal wings“. Bei Frauen mit Muskeln: „very muscular arms and shoulders“. | Bluschel v2; Mia |
| 5 | **Kleidung als Einzelteile mit Material** | „leopard-print bikini top and leopard-print hot pants“, „skimpy black leather bra top with crossing straps“, „an open black leather biker jacket worn unzipped over the bikini top“ | Freizügig-Probe |
| 6 | **Freie Haut ausdrücklich** | „bare toned midriff and bare legs“, „shirtless with a muscular bare torso“, dazu das Verbot des Gegenteils: „No shirt, no armor on the upper body.“ | Freizügig-Probe |
| 7 | **Waffe oder Requisit genau einmal** | „holding one single long sword with a golden hilt, lowered in her right hand“. Zahl, Hand und Haltung nennen. Bei zwei Waffen: „two long straight swords, one in each hand“. | Calista, Brutta, Camille; Jolia |
| 8 | **Markenzeichen mit Sichtbarkeit** | „a lit cigar at his mouth with a trail of smoke, visible from every side“, „round gold glasses, clearly visible“, „one walking cane planted on the ground“, „hangs clearly visible from her belt at her hip“ | Korgo v2; Jolia |
| 9 | Ausschlüsse | „No second weapon. No clothes, no rider.“ je nach Figur | Bluschel |
| 10 | **Platz im Rahmen** | „Compact pose with a small margin inside the frame.“ Waffe nah am Körper, Flügel halb gefaltet, Schweif angelegt. | Bluschel; Kostenfalle 5.6 |
| 11 | Stil | „Chibi proportions like a cute game sprite. Full body pixel art character.“ | Freizügig-Probe |

Technik unverändert: `create-character-pro`, `create_from_concept` mit `public/portraits/<slug>.jpg`, 80×80, `template_id: custom`,
`view: low top-down`, kein Stil-Anker, Tag = Slug.

### 5.3 Aufbau eines Animations-Auftrags

Drei Felder je Richtungssatz: `subjekt` (höchstens 300 Zeichen, das Skript schneidet danach ab; das Wichtigste zuerst), bei Nord
zusätzlich `pose`, und der Aktionstext.

Aktionstext, immer in dieser Reihenfolge:

1. **Ansicht** (nur Nord und bei Reparaturen): „seen from behind, back to the camera the whole time, never turns around, face never visible:“
2. **Ausgangslage:** „plants her feet“, „stays seated on his scooter“.
3. **Die Bewegung in zwei bis drei Schritten**, aktive Verben, die Waffe mit demselben Wort wie in der Grundfigur.
4. **Wo der Effekt bleibt:** „close around her“, „staying in the picture“, „through the empty air in front of him“.
5. **Ende:** „then returns to the starting pose“ (alles außer `tod`), bei `tod` „lies still“.
6. **Ausschlüsse als eigener Schlusssatz:**
   - `angriff` und `treffer`: Blut **nicht erwähnen, auch nicht verneint** — „no blood …“ holt bei pixminimax das Blut erst herein (Blut-QS 07.12.). Positiv beschreiben: „Only a small white impact flash, nothing else flies off.“ Die Beispiel-Prompts unten tragen noch die alte Verneinung und sind vor einer Bestellung so umzuschreiben.
   - immer: „No second weapon, no other character anywhere in the picture.“
   - Körperform: „no legs“ bei Schlangen- und Fischwesen, „stays on all four legs“ bei Vierbeinern, „stays seated“ bei Fahrern.
   - bei Flügeln und Auren: „the body stays fully visible the whole time“.

Standardtexte, die sich bewährt haben (Kanon-Skript):

| Art | Gerüst |
|---|---|
| `walk` | „walks forward with [Gangart der Figur], [Markenzeichen bewegt sich], then returns to the starting pose“ |
| `treffer` | „recoils backward sharply as if struck by a heavy hit, [Reaktion der Figur], then steadies in the starting pose. Only a small white impact flash, nothing else flies off.“ |
| `angriff` | Abschnitt 5.4 |
| `tod` | Abschnitt 5.5 |

### 5.4 Kreative Angriffe passend zum Bild

**Checkliste: sechs Quellen, aus denen der Angriff kommt.** Mindestens zwei davon müssen im Text vorkommen.

| Quelle | Frage | Beispiel |
|---|---|---|
| Gegenstand im Bild | Was hält, trägt oder schleppt die Figur? | Kadaver als Keule (Kaelthra), Hackbeil (Brutta), Gehstock (Korgo) |
| Name | Steckt ein Wortspiel drin? | „Noireclair“ ist „noir éclair“: sie wirft ein schwarzes Eclair (Jolia) |
| Material des Körpers | Woraus besteht die Figur? | Bausteine spucken (Morphobrick), Blütenblätter als Sturm (Bluschel) |
| Klasse und Rolle | Wie kämpft diese Klasse? | Rogue schleicht und sticht, Mage wirkt, Charger rammt, Bard spielt |
| Haltung und Makel | Wie bewegt sich jemand mit diesem Charakter? | Diva: erst der Haarwurf, dann der Tritt (Orkessa) |
| Hintergrund des Porträts | Was liegt, hängt, fliegt um die Figur? | Fleischhälften bei Brutta, das Eclair bei Jolia |

**Bauplan in drei Takten:** Signatur-Auftakt (was nur diese Figur tut), Wirkung (kompakt, am Körper), Rückkehr in die Grundpose.

**Regeln, die Fixes sparen:**

- Der Effekt bleibt am Körper. Ein Strahl „nach vorn“ läuft in der Süd-Ansicht nach unten aus dem Bild (Conan, zwei Versuche).
  Für Süd deshalb Ring, Stoß, Wirbel um die Figur.
- Was fliegen soll, fliegt als Requisit in der Engine, nicht im Streifen. Im Text endet der Wurf mit dem Loslassen
  („hurls it, it bursts into shards close in front of her“).
- Kein Gegner im Text als Gestalt. „at an enemy in front“ hat meist funktioniert, bei Mortadello aber eine fremde Figur ins Bild
  gezeichnet. Sicherer: „at an unseen target in front of her, no other character anywhere in the picture“.
- Für Nord eine Bewegung wählen, bei der die Schultern gerade bleiben (Abschnitt 5.5a).
- Kein Blut im Angriff. Blutige Figuren bleiben blutig am Körper („her blood-smeared arms“), aber nichts spritzt.

**Zehn Beispiele.** „Erprobt“ = so bestellt und bestanden, hier nur um die neuen Schlusssätze ergänzt. „Muster“ = nach dem
Bauplan geschrieben, noch nie bestellt.

1. **Krieger** (Muster, Vorbild Zyra, Charger mit Axt). Eigenheit: eine schwere Axt, rammt mit dem ganzen Körper.
   > plants her feet, raises her one single battle axe high above her head with both hands and brings it straight down in a tight chop in front of her, a short flash of sparks where it lands, then lifts the axe back and returns to the starting pose. No blood effects, no blood splatter. No second weapon, no other character anywhere in the picture.

   Nord: derselbe Hieb über den Kopf, weil ein Seitenschwung Zyra ins Profil gedreht hat.

2. **Magier** (Muster, Vorbild Conan, Kind mit Taschenuhr). Eigenheit: die Uhr, nicht der Zauberstab.
   > holds up his pocket watch, the watch hands spin fast and a ring of pale blue light pulses outward close around him and snaps shut again, staying in the picture, then lowers the watch and returns to the starting pose. No beam, no blood effects, no other character anywhere in the picture.

3. **Bestie** (Muster, Vorbild Kaelthra, wilde Elfe mit Wolfskadaver). Eigenheit: der Kadaver ist die Waffe.
   > snarls, swings the one single wolf carcass from her shoulder like a club in a short heavy arc in front of her, then rakes once with her clawed free hand, then heaves the carcass back onto her shoulder and returns to the starting pose. Her body stays blood-smeared as before, but no blood splatter and no blood effects in the air. No other character anywhere in the picture.

4. **Konstrukt** (erprobt, Morphobrick). Eigenheit: besteht aus Klemmbausteinen.
   > rears back, opens its brick jaw wide and spits a burst of colorful bricks at an unseen target in front, the bricks scatter close in front of it and stay in the picture, then returns to the starting pose. No blood effects, no other character anywhere in the picture.

5. **Göttin** (Muster, Vorbild Amarie, Divine mit Flügeln und Speer). Eigenheit: Licht statt Wucht, genau ein Speer.
   > keeps her wings half folded behind her, steps forward and thrusts her one single golden spear in a short straight stab, a brief halo of golden light flashes around the spear tip close to her, then draws the spear back and returns to the starting pose. The body stays fully visible the whole time. No second spear, no blood effects, no other character anywhere in the picture.

6. **Diva** (erprobt, Orkessa). Eigenheit: erst die Pose, dann der Schlag.
   > flips her long pink hair, then delivers a high kick with her black latex high-heeled boot at an unseen target in front, one hand stays on her hip, then returns to the starting pose. No blood effects, no blood splatter, no other character anywhere in the picture.

7. **Untoter** (erprobt nach Reparatur, Mortadello). Eigenheit: verlässt den Roller nie.
   > stays seated on his scooter and swings his one single rusty scythe in a short arc through the empty air in front of him, bones rattling, then returns to the starting pose. No blood effects, no second scythe, no other character anywhere in the picture.

8. **Schütze** (erprobt, Camille). Eigenheit: maskiert, rote Augen, schwarzer Bogen.
   > draws an arrow from her quiver, nocks it, pulls the bowstring back to her masked face aiming at an unseen target in front, and releases with a snap of the string, the red eyes flaring, then returns to the starting pose. No blood effects, no second bow, no other character anywhere in the picture.

   Der Pfeil selbst gehört als Geschoss in die Engine.

9. **Tier** (erprobt, Bluschel, Blütendrache auf vier Beinen). Eigenheit: Blüten statt Feuer.
   > plants its four legs, spreads its large petal wings wide and beats them forward once, unleashing a swirling storm of pale green and pink petals, the petals whirling close around it and staying in the picture, then folds its wings and returns to the starting pose. Stays on all four legs. No blood effects, no other character anywhere in the picture.

10. **Witzfigur** (erprobt, Jolia Noireclair). Eigenheit: das Wortspiel im Namen.
    > pulls the black-glazed eclair from her belt and hurls it at an unseen target in front of her, it bursts into a spray of sharp black shards close in front of her, then she follows with a fast slash of her sword and returns to the starting pose. No blood effects, no blood splatter, no other character anywhere in the picture.

    Zweites Muster derselben Art (Korgo): Stockhieb, danach eine Wolke Zigarrenrauch; der Hieb zuerst und deutlich, sonst
    dominiert der Rauch (Befund Korgo Süd).

### 5.5 Kreative Tode und Blutfarbe

**Muster:** Ursache (was trifft sie), Objekt (was fällt ihr aus der Hand), Verwandlung (was passiert mit dem Körper oder dem
Markenzeichen), Endbild („lies still“). Ein Tod ohne Ursache und ohne Objekt wirkt wie Hinfallen (Regel vom 07.11.).

| Tod-Typ | Wann | Beispiel |
|---|---|---|
| Zerfall ins eigene Material | Konstrukte, Pflanzen, Elementare | Morphobrick zerfällt zu einem Haufen Bausteine, das rote Auge erlischt; Bluschel welkt, wird braun, sinkt zusammen |
| Das Markenzeichen stirbt mit | Figuren mit Gimmick | Jolia fällt auf ihr Eclair, schwarze Creme; Korgo verliert Zigarre und Stock |
| Die eigene Kraft wendet sich | Magier, Dämonen, Feuerwesen | Emilias Feuer verbrennt ihre Flügel; Zynaras Leuchten erlischt, sie sinkt in ihre Windungen |
| Theatralisch | Diven, Barden | Orkessa fällt in Ohnmacht, das Tutu breitet sich aus; Calistas Kleid liegt wie eine Lache |
| Unblutig, weil Kind oder Witzfigur | Kinder, Maskottchen | Conan: kleiner Pfeil, wird schwindlig, die Brille rutscht |
| Blutig und brutal | wenn das Porträt es ist | Brutta fällt wie ein geschlachtetes Tier in die Lache |
| Fahrzeug | Fahrer, Reiter | Mortadellos Roller kippt, die Knochen fallen auseinander |

**Blutfarbe je Kreatur** (Blut-Regel 07.12., Branch `claude/pixellab-blut-regel-07-12`, PR #2015). Blut nur im `tod`, in der Farbe
der Kreatur; im Zweifel entscheidet das Originalbild.

| Kreatur | Im Text |
|---|---|
| Menschen, Elfen, Orks | „dark red blood“ |
| Aliens, Echsen | „green blood“ |
| Aqua, Fischwesen | „blue blood“ |
| Untote, Dämonen | „black-red blood“ bzw. „black ichor“, bei Skeletten Knochenstaub |
| Konstrukte, Roboter | „oil and sparks, no blood“ |
| Golems, Steinwesen | „stone splinters and dust, no blood“ |
| Göttliche | „golden light pours from the wound instead of blood“ |
| Pflanzen | „sap, wilting petals, no blood“ |

### 5.5a Nord bzw. Rückenansicht

Nord wird **immer als eigener Auftrag** an dieselbe Gruppe bestellt (`animation_group_id`), nie zusammen mit Süd und Ost. Am
21.11. drehten sich mit gemeinsamem Auftrag 13 von 24 Nord-Streifen zur Kamera; mit der Rückenfassung saßen alle 13
Nachbestellungen im ersten Versuch, bei Bluschel und Jolia alle acht gleich bei der Erstbestellung.

| Baustein | Formulierung | Warum |
|---|---|---|
| Rücken-Subjekt | Nur beschreiben, was man von hinten sieht: Haare, Umhang, Köcher, Flügelansatz, Rückseite der Rüstung. „… seen from directly behind: the back of her hood, her long black cloak, the quiver on her back“. **Kein Gesicht, keine Brille, keine Brust, keine Augenfarbe.** | Das alte Subjekt nannte Merkmale der Vorderseite, und pixminimax hat sie gezeigt. |
| Rücken-Startpose | `initial_pose`: „standing with her back to the camera, sword held low at her side“ | legt das erste Bild fest |
| Vorsatz im Aktionstext | „seen from behind, back to the camera the whole time, never turns around, face never visible:“ | |
| Ziel | „an enemy beyond her at the top of the picture“, nie „in front“ | „in front“ heißt für das Modell: zur Kamera |
| Sturz | „falls forward away from the camera, face down“; Treffer „jolts forward away from the camera as if struck in the back“ | sonst liegt die Figur mit dem Gesicht zur Kamera |
| Zusatz bei Schwung | „shoulders stay square to the camera, head does not turn“ | Zyra, Calista |
| Zusatz bei hartnäckigen Fällen | „never turns to the side, hood always facing away toward the top of the picture“, Waffe „held low at her side“ | Camille, dritter Versuch |
| Bewegung wählen | Hieb über den Kopf, Stoß nach oben, Wurf über den Kopf. **Keine weiten Seitenschwünge.** | Seitenschwung dreht ins Profil (Zyra, Mortadello mit Restbefund) |

Was kein Fehler ist: die Ausholbewegung, bei der kurz ein Halbprofil ohne Gesicht entsteht (Kaelthra), und die Schützenhaltung,
bei der der Körper seitlich steht, solange Kapuze und Köcher zur Kamera bleiben (Camille Angriff Nord).

### 5.6 Kosten- und Canvas-Fallen

| Falle | Was passiert | Vorbeugung |
|---|---|---|
| Ausladende Grundfigur (gespreizte Schwerter, ausgestreckter Speer, langer Schweif) | Figur füllt den Rahmen, PixelLab vergrößert den Animations-Canvas auf 96 bis 112, jede 16er-Richtung kostet 2 | „Compact pose with a small margin inside the frame“, Waffe gesenkt und nah am Körper; in der QS den Rand messen (mindestens 4 px) |
| Flügel | wie oben, dazu Körperverlust im Angriff (Enforcer, Lumen Serene: Flügel-Aufleuchten überdeckt den Körper; in der Engine mit Sperrbildern umgangen) | „wings half folded behind her“, „the body stays fully visible the whole time“, kein „wings flare“ |
| Schweif, Schlangenleib | Ost-Streifen wird breit (Bluschel 112 px, Zynara 96 bis 100) | Schweif „curled close“, bei `walk` „tail swaying close behind“ |
| Effekte am Rand (Steinsalve, Strahl, Rauch) | Canvas wächst oder der Effekt wird abgeschnitten (Morphobrick: Steine bis an den rechten Rand) | „close around“, „staying in the picture“; alles Fliegende als Requisit oder VFX |
| Weite Bewegungen (Radschlag der Sense, Sprung nach vorn) | Canvas wächst | „short arc“, „tight chop“, „a single step“ |
| 16 Bilder bei ausladender Figur | 2 je Richtung | 12 Bilder (Skript-Erweiterung, Abschnitt 4.4) oder die Art gleich mit 8 planen |
| Grundpose nachträglich ändern | alle Streifen dieser Richtung müssen neu (Amarie: 1 + 4 Generationen für den zweiten Speer) | QS der Standfigur vor der ersten Animation, Requisit zählen |
| West bestellen | unnötig, die Engine spiegelt Ost; Gegenstände wechseln dort ohnehin die Hand (Mia) | West nie bestellen |
| Kostenvorschau der Oberfläche | stimmt für ausladende Figuren nicht | `treffer` Süd als Probe, Canvas aus der Job-Antwort lesen |

### 5.7 Vorlage zum Ausfüllen je Figur

Erst der Steckbrief (Doku-Abschnitt der Figur), dann der Block für `subjekte.json`.

```markdown
### <Name> (`player-<nr>-<slug>`, <Klasse> / <Rasse>, <Unterklassen>)

- **Originalbild:** `public/portraits/<slug>.jpg`
- **Ausstrahlung in drei Wörtern:**
- **Körperbau:** zweibeiner | vierbeiner | beinlos | gefluegelt | fahrzeug_koloss
- **Markenzeichen (höchstens vier, nach Wichtigkeit):** 1. … 2. … 3. … 4. …
- **Waffe / Requisit:** genau eines? welche Hand, welche Haltung?
- **Kleidung, Einzelteile mit Material:**
- **Freie Haut:**
- **Wortspiel im Namen / Makel / Hintergrund des Bildes:**
- **Blutfarbe bzw. Tod-Typ:**
- **Canvas-Risiko:** Flügel / Schweif / lange Waffe / Effekte: ja oder nein, Gegenmaßnahme im Text
- **Angriff in drei Takten:** Auftakt … Wirkung … Rückkehr
- **Tod:** Ursache … Objekt … Verwandlung … Endbild
- **Was als Requisit oder VFX in die Engine gehört (nicht in den Streifen):**
- **Deckel:** 35 Generationen (Grundfigur 10, Animationen 12 bis 21, Reserve 4)
```

```json
{
  "<slug>": {
    "konzeptbild": "public/portraits/<slug>.jpg",
    "koerperbau": "zweibeiner",
    "blutfarbe": "dark red",
    "beschreibung": "<Name>, a <Klasse> of race <Rasse>, archetype <Unterklassen>. A <Ausstrahlung> … <Körper, Gesicht, Farben mit Gegenbeispiel>. Wearing <Kleidungsstück mit Material>, <Kleidungsstück mit Material>, <freie Haut ausdrücklich>. Holding one single <Waffe> <Hand, Haltung>. <Markenzeichen>, visible from every side. No second weapon. Compact pose with a small margin inside the frame. Chibi proportions like a cute game sprite. Full body pixel art character.",
    "subjekt": "<höchstens 300 Zeichen: Art der Figur, zwei Markenzeichen, die eine Waffe>",
    "walk": "walks forward with <Gangart>, <Markenzeichen bewegt sich>, then returns to the starting pose",
    "angriff": "<Auftakt>, <Wirkung nah am Körper, staying in the picture>, then returns to the starting pose. No blood effects, no blood splatter. No second weapon, no other character anywhere in the picture.",
    "treffer": "recoils backward sharply as if struck by a heavy hit, <Reaktion der Figur>, then steadies in the starting pose. No blood effects, no blood splatter.",
    "tod": "<Ursache>, <Objekt fällt>, <Verwandlung, Blut nur in Kreaturfarbe>, lies still",
    "nord": {
      "subjekt": "<höchstens 300 Zeichen> seen from directly behind: <nur Rückseite: Haare, Umhang, Flügelansatz, Köcher>",
      "pose": "standing with <her/his/its> back to the camera, <Waffe> held low at <her/his/its> side",
      "walk": "seen from behind, back to the camera the whole time, never turns around, face never visible: walks away from the camera with <Gangart>, then returns to the starting pose",
      "angriff": "seen from behind, back to the camera the whole time, never turns around, face never visible: shoulders stay square, head does not turn, <Hieb über den Kopf oder Stoß> at an unseen target beyond <her/him/it> at the top of the picture, then returns to the starting pose. No blood effects, no blood splatter, no other character anywhere in the picture.",
      "treffer": "seen from behind, back to the camera the whole time, never turns around, face never visible: jolts forward away from the camera as if struck in the back, <Reaktion>, then steadies in the starting pose. No blood effects, no blood splatter.",
      "tod": "seen from behind, back to the camera the whole time, never turns around, face never visible: <Ursache>, falls forward away from the camera, face down, <Verwandlung>, lies still"
    }
  }
}
```

`koerperbau` und `blutfarbe` liest das Skript heute nicht (zusätzliche Schlüssel stören es nicht); sie sind für die gemeinsamen
Texte der neuen Arten und für die QS gedacht.

### 5.8 QS-Checkliste

**Vor der Grundfigur**
- [ ] Steckbrief ausgefüllt, Eigenheiten aus Bild und Namen gesammelt
- [ ] Ausstrahlung steht vorn; Kleidung als Einzelteile mit Material; freie Haut ausdrücklich
- [ ] Waffe oder Requisit genau einmal, mit „one single“, Hand und Haltung
- [ ] Körperform ausdrücklich, wenn kein Mensch
- [ ] „Compact pose with a small margin inside the frame“
- [ ] Kosten geschätzt, `/balance` gelesen, Deckel genannt, `flock /tmp/pixellab-bestell.lock`, ein POST, Protokolldatei vor dem POST

**Nach der Grundfigur, vor jeder Animation** (Vergleichsblatt: Originalbild, 8 Richtungen ×4, Arena-Größe neben Kanon-Figuren)
- [ ] Silhouette, Farben (am Porträt gemessen), Körperform
- [ ] Jedes Markenzeichen in allen Richtungen, in denen es sichtbar sein kann
- [ ] Requisit gezählt, in jeder Richtung genau so oft wie bestellt
- [ ] Kleidung nicht entschärft, Ausdruck wie im Bild (brutal bleibt brutal)
- [ ] Keine Drehfehler; Nord, Nordost, Nordwest zeigen den Rücken
- [ ] Rand gemessen: mindestens 4 px in Ost und Süd, sonst Canvas-Risiko notieren
- [ ] Besteht sie nicht: neue Grundfigur mit gezielter Korrektur, **keine Animation auf einen Fehlgriff**; die alte als `<slug>-superseded` taggen

**Vor den Animationen**
- [ ] Texte stehen in der Doku der Figur
- [ ] `angriff` und `treffer` enthalten „No blood effects, no blood splatter“
- [ ] Jeder Text außer `tod` endet mit „then returns to the starting pose“, `tod` mit „lies still“
- [ ] „no other character anywhere in the picture“, „one single <Waffe>“, Effekte „close“ und „staying in the picture“
- [ ] Nord: eigener Block mit Rücken-Subjekt ohne Vorderseiten-Merkmale, Rücken-Pose, Vorsatz, „beyond … at the top of the picture“, „away from the camera“
- [ ] `subjekt` höchstens 300 Zeichen
- [ ] Bei Canvas-Risiko: erst `treffer` Süd, Canvas ablesen, dann entscheiden (12 Bilder oder kompaktere Aktion)

**Nach den Animationen** (Bogen, Nord Bild für Bild vergrößert)
- [ ] `usage.generations` je Job protokolliert; Canvas je Streifen notiert
- [ ] Nord: in keinem Bild Gesicht, Augen, Brust
- [ ] Richtung der Aktion stimmt, kein Effekt aus dem Bild, keine fremde Figur
- [ ] Waffe in jedem Bild genau einmal; Körper in jedem Bild vollständig
- [ ] Kein Blut in `angriff` und `treffer`; Blutfarbe im `tod` passt zur Kreatur
- [ ] Letztes Bild gleich Grundpose (kein Sprung beim Rücksprung), außer `tod`
- [ ] Art in `data/generated/figuren-sprites-animationsarten.json` eingetragen, Export, `node scripts/baue-arena-figuren.mjs`, `figurenStand()` ohne Lücken, Fingerabdruck gleich Soll
- [ ] Fehler gefunden: nur die fehlerhafte Richtung neu, gleiche Bildzahl, an dieselbe Gruppe (`scripts/figuren-repariere-richtung.py`), kein zweiter Versuch mit unverändertem Text

### 5.9 Lessons learned: Fehler, Ursache, Vorbeugung im Prompt

| # | Fehler | Ursache | Vorbeugung | Fall und Kosten |
|---|---|---|---|---|
| 1 | Figur dreht sich in Nord zur Kamera | Subjekt nannte Gesicht, Brille, Brust; Nord im selben Auftrag wie Süd und Ost | Nord als eigener Auftrag mit Rücken-Subjekt, Rücken-Pose und Vorsatz (5.5a) | 21.11.: 13 Streifen, mit weiteren Fixes 29 Generationen |
| 2 | Dreht im Schwung ins Profil | weiter Seitenschwung | Hieb über den Kopf; „shoulders stay square to the camera, head does not turn“ | Zyra 2 + 2, Calista 1, Mortadello 2 (Restbefund) |
| 3 | Dreht trotz Vorsatz kurz zur Seite | Subjekt noch nicht eindeutig von hinten, Waffe vor dem Körper | „seen from directly behind“, „never turns to the side, hood always facing away toward the top of the picture“, Waffe „held low at her side“ | Camille, 2 |
| 4 | Doppelte Waffe | Waffe im Text ohne Zahl und Haltung, Porträt zeigt sie auffällig | „one single …“, Hand und Haltung; Requisit in der QS der Standfigur zählen | Amarie: 5 (Grundpose bearbeitet, vier Süd-Streifen neu) |
| 5 | Effekt läuft aus dem Bild oder in die falsche Richtung | „Strahl nach vorn“ heißt in Süd: nach unten | Effekte am Körper („ring of light close around him“), nichts Gerichtetes in Süd | Conan, 2 |
| 6 | Fremde Figur im Streifen | „at an enemy in front“ wörtlich genommen | „at an unseen target“, „through the empty air“, „no other character anywhere in the picture“ | Mortadello Angriff Ost, 2 |
| 7 | Blut in Angriff und Treffer, roter Hieb-Effekt | Texte verlangten Blutspritzer; „struck“ erzeugt gern einen roten Blitz | „No blood effects, no blood splatter, no red slash effect“; Blut später als Effekt der Engine | Kaelthra, Brutta, Zynara, Orkessa, Camille; QS des Bestands steht aus (`blut-qs-07-12.md` laut Regel) |
| 8 | 2 statt 1 Generation je Richtung | Figur oder Bewegung ausladend, Canvas ab 96 bei 16 Bildern | kompakte Pose, kompakte Aktion, 12 oder 8 Bilder, Probe einer Richtung (4.4, 5.6) | Zyra, Zynara, Amarie, Morphobrick, Mortadello, Brutta, Bluschel: je 3 bis 9 mehr |
| 9 | Beine bei Wesen ohne Beine | Modell fällt auf den Menschenkörper zurück; Verben wie „walks“, „kicks“ | „NOT a human and NOT humanoid“, „no legs, the lower body is a long coiling tail“; „slithers“, „coils“; QS der Standfigur | v3-Probe Abyssalfin: 1 von 5 Läufen richtig |
| 10 | Kleidung entschärft, Figur „brav“ | Kleidung nur pauschal benannt | Einzelteile mit Material, freie Haut ausdrücklich, Gegenteil verbieten, Ausstrahlung vorn | Freizügig-Probe: 3 von 3 im ersten Anlauf |
| 11 | Farbe und Proportion daneben | Farbwort zu allgemein, Größe ohne Nachdruck | Farbe mit Gegenbeispiel („not mint“), „very large“, Farbe am Porträt messen | Bluschel, zweite Grundfigur 10 |
| 12 | Markenzeichen fehlt in einigen Richtungen | nur genannt, nicht verortet | „visible from every side“, „clearly visible“, Ort nennen („planted on the ground“) | Korgo, zweite Grundfigur 10 |
| 13 | Streifen endet nicht in der Grundpose | Endzustand offen gelassen (Flügel blieben gefaltet) | „then returns to the starting pose“; bei Flügeln „wings stay spread open the whole time“ | Bluschel Treffer, 2 |
| 14 | Körper verschwindet im Effekt | Flügel- oder Aura-Aufleuchten überdeckt die Figur | „the body stays fully visible the whole time“, keine großflächigen Leuchteffekte | Enforcer, Lumen Serene (in der Engine mit Sperrbildern umgangen) |
| 15 | Tod wirkt wie Hinfallen | kein Anlass, kein Objekt, kein Endbild | Muster aus 5.5 | Anlass der Regel vom 07.11. |
| 16 | Walk gleitet, Beine stehen | Text beschrieb eine Idle-Bewegung | „walks forward with a clear stepping stride“, Gangart nennen | Erst-Export, Befund 07.11. |
| 17 | Beschreibungen zu knapp, Figur beliebig | Schablone mit 125 bis 163 Zeichen | mindestens 400 Zeichen mit Körperbau, Material, Farbe, Requisit, Haltung | 267 Erst-Figuren |
| 18 | Art falsch erkannt, Animation fehlt im Spiel | Art per Bildheuristik geraten | Art sofort mit der Gruppen-ID eintragen, `figurenStand()` prüfen | 07.11.: 31 Gruppen falsch, 91 Figuren ohne Animation, 32 ohne `treffer` |
| 19 | Pauschaltext passt nicht zum Körper | ein Text für alle | Körperbau-Varianten (2.2) | HYROX-Probe 08.11. |
| 20 | Geschoss fliegt nicht bis zum Gegner | der Streifen endet am Canvas | Flug und Aufschlag als Requisit und VFX in der Engine | Jolia, Morphobrick, Camille |
| 21 | Alte Grundpose nach Reparatur weiter im Spiel | Export-Cache ohne Zeitstempel | im Skript behoben (21.11.); nach jeder Änderung den Export mit `--nur <slug>` neu fahren und das Bild ansehen | Amarie |
| 22 | Trockenlauf hätte echt bestellt | `--trocken` galt nicht mit `--character-id` | im Skript behoben (07.12.), bevor es etwas gekostet hat; Protokolldatei vor dem POST als Sperre | beim Bau von Bluschel gefunden, 0 |
| 23 | Kosten über der Schätzung | Vorschau der Oberfläche, kein Kosten-Endpunkt | Probe einer Richtung, Deckel je Figur (35) | 21.11.: 147 statt 115 |
| 24 | v3-Figur passt nicht zum Bestand | v3 nimmt kein Porträt | Figuren nur über den Kanon-Weg | Stilprobe 07.12. |

---

## 6. Empfehlung

### 6.1 Was Chris als Nächstes freigeben sollte

| # | Freigabe | Kosten | Was er dafür bekommt |
|---|---|---:|---|
| 1 | **Stufe 0, Stilprobe der neuen Arten** an drei Figuren seines Kaders mit verschiedenem Körperbau (Vorschlag: Calista als Zweibeiner, Amarie als geflügelte, Zynara als beinlose), Muss und Soll, 8 Bilder | **35** | Den Beweis, dass 8 Bilder flüssig genug sind, dass die gemeinsamen Texte je Körperbau tragen und dass jede Richtung wirklich 1 kostet. Ein Vergleichsbogen und Aufnahmen aus der Arena (Basketball, Breaking, Climbing, Gewichtheben). |
| 2 | Danach, wenn die Probe gefällt: **Stufe 1, Menschenkader Muss** | **63** | `jubel`, `wurf`, `leiden` für alle elf D-P-Spieler |
| 3 | **Stufe 2, Menschenkader Soll** | **51** | `klettern`, `heben`, `sprung`, `idle` für D-P |
| 4 | Entscheidung nach Sicht: **Stufen 3 und 4** (Gegner mit Figur) | 621 + 497 | dieselben Arten für die 108 Kaderfiguren der KI-Teams |

Zusammen bis Punkt 3: rund **150 Generationen**, 3 % des Monatsbudgets. Ohne Generationen, aber nötig, damit die Arten im Spiel
ankommen: Einbau in der Engine nach dem HYROX-Muster (optionale Art mit Rückfall auf das heutige Verhalten, reine Anzeige) und
die Skript-Erweiterung aus 4.4.

**Dauerregel-Vorschlag** (trägt die Projektleitung nach Freigabe ein): Neue Animationsarten haben 8 Bilder und nur die
Richtungen, die die Engine zeigt. Kanon-Animationen ausladender Figuren (Canvas ab 96) werden mit 12 Bildern bestellt. Nord ist
immer ein eigener Auftrag. Deckel je neuer Kaderfigur 35, mit Muss- und Soll-Paket 44.

### 6.2 Vorher klären, kostet nichts

- **Blickrichtungen messen:** eine Sonde, die über ein paar Spiele zählt, in welcher Richtung Figuren während `lunge > 0` stehen.
  Die Richtungen in 2.2 (`wurf` Ost und Süd, `sprung` nur Ost) sind aus dem Zeichencode gelesen, nicht gezählt. Zeigt die
  Zählung, dass Nord im Feldspiel oft vorkommt, kommt eine Richtung dazu (1 je Figur).
- **Schläger am Sprite oder als Requisit:** Solange Hockeyschläger, Tennisschläger, Degen und Hantel an festen Handpunkten
  gezeichnet werden, folgt das Requisit einer neuen Armbewegung nicht. Vor `wurf` für Hockey und Tennis und vor `heben` in der
  Stilprobe ansehen, ob das Requisit zur neuen Pose passt oder ob die Engine den Handpunkt je Bild braucht.
- **Blut als Effekt der Engine** (Konzept und Mockup laut Blut-Regel), damit `treffer` sauber bleiben kann.

### 6.3 Was man lassen sollte

- **Neue Arten mit 16 Bildern und drei Richtungen.** Kostet je Art rund 1.430 über den Bestand statt 372, ohne sichtbaren Gewinn
  bei Aktionen, die eine halbe Sekunde dauern.
- **Ausrollen auf den ganzen Bestand.** 253 Figuren stehen in keinem Kader. Neue Arten bekommt eine Figur, wenn sie in einen
  Kader kommt.
- **Schwimmen, Sitzen, Essen, eigener Schlägerschwung** jetzt bestellen: keine oder eine Disziplin, der Ersatz trägt.
- **Pirouette als Animation.** Die acht Richtungen jeder Grundfigur liegen bei PixelLab schon vor; nacheinander gezeigt ergeben
  sie eine echte Drehung für 0 Generationen (Export der vier fehlenden Richtungen). Das ersetzt die Uhrzeiger-Drehung im
  Eiskunstlauf besser als jede neue Bestellung.
- **Den Kanon-Angriff ersetzen.** Die persönlichen Angriffe sind das, was den Figuren Charakter gibt; sie bleiben für Kampf,
  Fechten, Breaking (Zufügen) und Showcase. `wurf` kommt daneben, nicht anstelle.
- **Höhere Auflösung für Animationen** (168, 256): 12 bzw. 8 Bilder je Generation, hoher Speicher, in der Arena auf 52 px
  verkleinert (Stilprobe).
- **Zweite Versuche mit unverändertem Text.** Jede Reparatur ändert Subjekt, Pose oder Text gezielt; der Fehler und die neue
  Formulierung kommen in die Tabelle 5.9.

## Quellen

- Regeln: `docs/regeln/pixellab.md`; Blut-Regel auf Branch `claude/pixellab-blut-regel-07-12` (PR #2015)
- Kosten und Rezepte: `docs/design/figuren-kader-dp-21-11.md`, `figuren-basis-07-12.md`, `figur-bluschel-07-12.md`,
  `figur-jolia-eclair-07-12.md`, `pixellab-stilprobe-figuren-07-12.md`; `figuren-dp-rest-07-12.md` (Branch
  `claude/figuren-dp-rest-07-12`); `figuren-freizuegig-probe-07-12.md` (Branch `claude/figuren-freizuegig-probe-07-12`)
- Ältere Reparaturen: `docs/design/figuren-reparatur-nord-07-11.md`, `docs/design/spurt-hyrox-nahkamera-08-11.md`
- Bestand: `data/generated/figuren-sprites.json`, `data/generated/figuren-sprites-animationsarten.json`,
  `public/sprites/figuren/` (Streifenhöhen aus den PNG-Köpfen), live-save-Abbild vom 07.12. (Kader, nur gelesen)
- Engine (nur gelesen): `arena-engine/11-01-figur-pixel.js`, `11-02`, `11-03`, `31-02`, `32-01` bis `32-03`, `34-01`, `34-03`,
  `43-01`, `44-01`, `44-03`, `44-04`, `44-06` bis `44-09`, `45-01`, `45-15`, `46-01`, `46-02`, `46-06`, `64-03`, `64-04`,
  `65-01`, `65-02`, `70-01`
