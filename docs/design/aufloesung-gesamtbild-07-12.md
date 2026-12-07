# Auflösung der Figuren: Gesamtbild für alle Arenen (07.12.)

Auftrag (Chris, 07.12., sinngemäß wörtlich): „Wenn wir 128-, 168- oder 256-Charaktere haben, müssten wir dann Assets neu bauen? Können wir das einfach größer ziehen, sieht das weird aus, oder skalieren wir die neuen Charaktere runter – was Quatsch wäre, dann bräuchten wir sie nicht in besserer Qualität. Ich will sie in guter Qualität, hübsch auf dem Bildschirm. Mach eine Gesamtzusammenfassung und zeig das mit unseren Assets, ich will, dass es in Staffel und Co., in allen Disziplinen gut aussieht.“ Seine Tendenz: Figuren so hoch aufgelöst wie möglich (Animation muss 1 Generation je Richtung kosten), dafür Arenen lieber neu; Kamera mit Zoom, Strecken größer denken; höchstens 32 Figuren gleichzeitig.

Beratung, kein Bau. **Nichts bei PixelLab bestellt, nichts am Motor geändert.** Grundlage ist die Größenprobe `docs/design/pixellab-stilprobe-figuren-07-12.md` (Branch `claude/pixellab-stilprobe-figuren-07-12`, Abschnitt „Monster-Probe und Gesamtkosten“).

Kontaktbogen für Chris: `aufloesung-gesamtbild-07-12/kontaktbogen.png`

![Kontaktbogen](aufloesung-gesamtbild-07-12/kontaktbogen.png)

## Kurzantwort

1. **Nein, wegen 128er-Figuren muss keine Arena neu gebaut werden, und es wird auch nichts „größer gezogen“.** Der Motor rechnet jede Figur auf dieselbe Höhe in der Welt. Gemessen steht eine Figur heute **71 bis 98 px hoch bei 1920×1080 und 94 bis 130 px bei 2560×1440** (Tennis-Duell 115 bzw. 154 px). Eine 128er-Figur ist 120 px hoch gezeichnet. **Bei 2560 steht sie also schon heute fast Pixel für Pixel da (×0,8 bis ×1,1), ohne jede Änderung.** Bei 1920 wird sie auf ×0,6 bis ×0,8 verkleinert, und genau das ist der Fall, den Chris „Quatsch“ nennt: das feine Detail geht verloren (Feld 1 der Bögen).
2. **168 lohnt nur mit Zoom.** 153 px Figurhöhe werden bei 1920 auf etwa die Hälfte gerechnet (×0,46 bis ×0,64), bei 2560 auf ×0,62 bis ×0,85. Volle Schärfe gäbe es erst ab Zoom 1,4 (2560) bzw. 1,8 (1920). Dazu 12 statt 16 Bilder je Animation und doppelter Speicher. 256 scheidet aus.
3. **Neue Figuren einfach 1:1 vor die heutige Arena stellen sieht falsch aus** (Feld 2): sie sind bei 1920 anderthalb- bis doppelt so groß wie die Kanon-Figuren daneben und passen nicht mehr zu Bahn, Tor, Hürde. Im Spurt ist eine Bahn 49 px hoch, die Figur 120.
4. **Ein Kamera-Zoom von 1,5 löst es bei 1920** (Feld 3): die 128er steht bei ×1,0, die heutige Kulisse hält das aus, weil sie ohnehin weich gemalt ist. **Bei Zoom 2 kippt es** (Feld 4): Kulisse und Requisiten werden sichtbar grob, die Figuren davor gestochen scharf. Wer so nah heran will, braucht neue Arenen.
5. **Die Kulisse ist heute schon die gröbste Ebene.** Ein von PixelLab erzeugtes Kulissenpixel (792×300) belegt 2,4 Bildschirmpixel bei 1920 und 3,2 bei 2560; ein Kanon-Figurpixel 1,0 bis 2,0 bzw. 1,35 bis 2,7. Schärfere Figuren vergrößern diesen Abstand. Das ist kein Fehler, aber der Grund, warum sich neue Arenen mittelfristig lohnen.
6. **Empfehlung: 128 als Standard, Figur immer Pixel für Pixel, die Kamera zeigt so viel Welt, wie ins Fenster passt.** Bei 2560 ist das fast die heutige Ansicht, bei 1920 ein Zoom von 1,2 bis 1,7 je Disziplin. Arenen nach und nach im Baukasten neu, nicht alles auf einmal. Erster Schritt: Hockey mit Zoom 1,5 als Kameraprobe ohne Bestellung, dann die Staffel als Pilot (Abschnitt 7).

## 1. Gemessen: so groß stehen Figuren heute auf dem Bildschirm

**Wie gemessen.** Motor-Seite `public/mockups/battle-mode.html` (dieselbe Engine-Datei wie im Spiel), Leinwand in der Pixeldichte der App bei 1920 und 2560 Fensterbreite (die Arena-Leinwand ist in der App 99 % der Fensterbreite, Bildpuffer 1923×729 bzw. 2561×971). Das Messskript `scripts/miss-figurgroesse-07-12.mjs` schreibt jedes `drawImage` auf die Leinwand mit: Quelle, Quellgröße, Zielgröße in Gerätepixeln. Heimteam der Messung: sechs Spieler mit PixelLab-Figur, darunter Abyssalfin (Kanon 80), A’Kalya (Bestand, Canvas 128) und Lilithara (Bestand, Canvas 168), alle mit Spielergröße 5. Zwei Zeitpunkte je Disziplin (12 s und 45 s); Nachmessungen mit 3840 px Fensterbreite (Staffel, Hockey, Gewichtheben) und für Mini-DM in Echtzeit. Unter dem Schloss `/tmp/oly-aufnahme.lock`, ohne Dev-Server. Rohdaten und Auswertung: `aufloesung-gesamtbild-07-12/messung.json`, `werte-messung-aus.py`.

**Was der Motor tut.** Jede PixelLab-Figur wird auf dieselbe Körperhöhe gerechnet: 52 logische Pixel mal Spielergröße (0,8 bis 1,3), ohne Glättung (`arena-engine/11-01-figur-pixel.js`, `zeichnePixelFigur`). Die Leinwand hat logisch 1240×470; `leinwandScharf` (`51-01`) gibt ihr einen Bildpuffer in echter Bildschirmgröße, höchstens das Dreifache (3720×1410). Dazu kommt je Disziplin der Maßstab der Szene. Die Auflösung der Quelle spielt für die Größe keine Rolle: eine 128er- und eine 80er-Figur stehen gleich hoch, nur aus mehr oder weniger Quellpixeln.

**Leinwand:** 1923×729 Bildschirmpixel bei 1920×1080, 2561×971 bei 2560×1440 (Faktor 1,55 bzw. 2,07 auf die logischen 1240×470). Staffel und Takeshi laufen in der App als Pod mit 86 % Leinwandbreite, dort ist alles 13 % kleiner als in der Tabelle.

| Disziplin | Bauart | Figurhöhe bei 1920 (px) | bei 2560 (px) | 128er stünde bei (1920 / 2560) | 168er stünde bei (1920 / 2560) | Zoom, bis 128er Pixel für Pixel steht | Zoom für 168er | Kulissenbild: Bildschirm-px je Bild-px |
|---|---|---:|---:|---|---|---|---|---|
| Staffel | Bahn Oval, 24 Figuren | 71 | 94 | ×0,59 / ×0,79 | ×0,46 / ×0,62 | 1,69 / 1,27 | 2,15 / 1,62 | 1,55 / 2,07 |
| Spurt (Hatz) | Bahn gerade, 12 Bahnen | 81 | 107 | ×0,67 / ×0,90 | ×0,53 / ×0,70 | 1,49 / 1,12 | 1,90 / 1,42 | 1,55 / 2,07 |
| Zeitfahren | Seitenansicht, Folgekamera | 85 | 113 | ×0,71 / ×0,95 | ×0,56 / ×0,74 | 1,41 / 1,06 | 1,80 / 1,35 | Parallax-Ebenen |
| Takeshi | Route, 24 Figuren | 85 | 113 | ×0,71 / ×0,94 | ×0,56 / ×0,74 | 1,41 / 1,06 | 1,80 / 1,35 | Kacheln 1,99 / 2,65 |
| Climbing | Wand, lange Route | 86 | 114 | ×0,72 / ×0,95 | ×0,56 / ×0,75 | 1,40 / 1,05 | 1,78 / 1,34 | Wandteile 1,7 bis 2,3 / 2,3 bis 3,1 |
| Hockey | Feldspiel, Totale | 82 | 110 | ×0,69 / ×0,91 | ×0,54 / ×0,72 | 1,45 / 1,09 | 1,85 / 1,39 | 1,55 / 2,07 |
| Basketball | Feldspiel, Halbfeld-Kamera 1,32 | 98 | 130 | ×0,82 / ×1,09 | ×0,64 / ×0,85 | 1,22 / 0,92 | 1,56 / 1,17 | 2,05 / 2,73 |
| Tennis | Bühne: Duell / Bank | 115 / 41 | 154 / 55 | ×0,96 / ×1,28 | ×0,75 / ×1,00 | 1,04 / 0,78 | 1,33 / 1,00 | 1,55 / 2,07 |
| Gewichtheben | Bühne: Heber / Bank | 82 / 66 | 110 / 88 | ×0,69 / ×0,91 | ×0,54 / ×0,72 | 1,45 / 1,09 | 1,85 / 1,39 | 1,55 / 2,07 |
| Fechten | Bühne, nur die Bank gemessen | 35 | 46 | ×0,29 / ×0,38 | ×0,23 / ×0,30 | 3,5 / 2,6 | 4,4 / 3,3 | 1,55 / 2,07 |
| TDM | Kampf, Totale | 82 | 110 | ×0,69 / ×0,91 | ×0,54 / ×0,72 | 1,45 / 1,09 | 1,85 / 1,39 | 1,55 / 2,07 |
| Mini-DM | Pod-Rundenshow, Duell nah | etwa 134 | etwa 178 | ×1,1 / ×1,5 | ×0,9 / ×1,2 | keiner | 1,15 / keiner | etwa 1,55 / 2,07 |

Lesehilfe: Figurhöhe ist die Körperhöhe eines Spielers der Größe 5 (Spielergröße 1 bis 10 gibt 0,8 bis 1,3 davon). „128er stünde bei“ ist Figurhöhe geteilt durch 120 px (Körperhöhe der v3-128-Figur), „168er“ geteilt durch 153 px. Gegengemessen an der Bestandsfigur A’Kalya (Canvas 128, Körper 120 px): Staffel ×0,67 / ×0,90 (dort Größe 5 in der vorderen Reihe), Hockey ×0,69 / ×0,92, Gewichtheben-Bank ×0,55 / ×0,73.

**Was daraus folgt:**

- **Kanon-Figuren stehen heute bei ×1,0 bis ×2,0 (1920) und ×1,35 bis ×2,7 (2560)**, je nach Figur und Disziplin, fast nie bei einem ganzen Faktor. Deshalb sind manche Pixel einer Figur doppelt so breit wie ihre Nachbarn.
- **Die 168er-Figuren im Bestand sind keine 168er.** Lilithara hat einen 168er-Rahmen, die Figur darin ist 120 px hoch, also dieselbe Klasse wie eine 128er (gemessen in Hockey ×0,69 wie A’Kalya). Die v3-168-Figur der Probe ist mit 153 px wirklich größer.
- **Mini-DM, Tennis-Duell und Basketball sind schon dort, wo die 128er hingehört.** Am weitesten weg sind Staffel, die Bänke der Bühnen-Disziplinen und Fechten.
- **Die Kulisse ist ein Bild von 1240×470, hochgerechnet aus 792×300 von PixelLab** und dann auf die Leinwand gestreckt: ein erzeugtes Pixel belegt 2,4 Bildschirmpixel bei 1920 und 3,2 bei 2560. Requisiten stehen bei ×1,55 bis ×3,1 (Spurt), Kacheln und Bauteile bei ×2 (Takeshi) bzw. ×1,7 bis ×2,3 (Climbing).
- **Auf Gerätepixeln eines 4K-Schirms ist alles größer.** Nachgemessen mit 3840 px Fensterbreite: der Motor deckelt den Bildpuffer bei 3720×1410, Hockey-Figur 160 px, Staffel 140 bis 156 px, Gewichtheben-Bank 128 px. Dort stünde eine 128er bei ×1,06 bis ×1,33 und eine v3-168 bei ×0,84 bis ×1,05. Ob das zutrifft, hängt daran, ob der Monitor mit Skalierung läuft (Fenster 2560×1440 bei 150 %) oder ob der Browser wirklich 2560 Pixel hat. Die Tabelle rechnet mit dem zweiten, ungünstigeren Fall.
- **Mini-DM** hat eine eigene Leinwand, die auf der Motor-Seite breiter ist als in der App; die Werte sind auf die App-Breite umgerechnet und deshalb nur ungefähr.

## 2. Montagen: dieselben Figuren in unseren Arenen

Aus echten Arena-Aufnahmen der Messung, gebaut mit `aufloesung-gesamtbild-07-12/baue-montagen.py` (PIL, nächster Nachbar wie im Motor). Je Disziplin und Fenstergröße ein Bogen mit vier Kamera-Varianten; sechs Figuren nebeneinander: **Kanon 80 Abyssalfin · v3 128 · v3 168** (dasselbe Meerwesen aus der Probe) und als zweites Beispiel aus dem Bestand **Kanon 80 Enforcer · A’Kalya (128) · Lilithara (168)**. Unter jeder Figur steht, wie viele Bildschirmpixel ein gezeichnetes Pixel bekommt: **×1,00 = volle Schärfe**, darunter gehen Details verloren, darüber sieht man Klötzchen.

| Feld | Was es zeigt | Entspricht |
|---|---|---|
| 1 Heute | alle Figuren auf die heutige Spielhöhe gerechnet | (a) Kanon wie heute, (b) 128 und (c) 168 verkleinert |
| 2 Neue Figuren 1:1, Kulisse unverändert | 128er und 168er in voller Auflösung vor der heutigen Arena, Kanon daneben wie heute | (d) |
| 3 Kamera-Zoom 1,5 | Ausschnitt 1,5-fach vergrößert, Kulisse hochgezogen, alle Figuren gleich hoch in der Welt | (e) |
| 4 Kamera-Zoom 2 | Ausschnitt 2-fach | (e) |

| Disziplin | 1920×1080 | 2560×1440 | Befund (selbst angesehen) |
|---|---|---|---|
| Staffel | `montagen/staffel-1920.jpg` | `montagen/staffel-2560.jpg` | Heute die kleinsten Figuren aller Rennen (71 px), 128er auf ×0,58 zerrieben. Zoom 1,5 bringt ×0,87, erst Zoom 1,7 volle Schärfe; die Tartanbahn hält Zoom 1,5 aus, bei 2 wird sie fleckig. Bei 2560 reicht Zoom 1,3 |
| Spurt / Hatz | `montagen/spurt-1920.jpg` | `montagen/spurt-2560.jpg` | Zwölf Bahnen zu 49 px, die Figuren überlappen schon heute. 1:1 ohne Zoom ragt eine Figur über zweieinhalb Bahnen. Zoom 1,5: Figur ×0,99, Hindernisse noch stimmig. Zoom 2: Seile und Balken deutlich gröber als die Figur |
| Zeitfahren | `montagen/time-trial-1920.jpg` | `montagen/time-trial-2560.jpg` | Dankbarster Fall: Folgekamera vorhanden, Straße und Himmel sind Flächen, die jeden Zoom vertragen. Zoom 1,5 gibt ×1,05 |
| Takeshi | `montagen/takeshis-castle-1920.jpg` | `montagen/takeshis-castle-2560.jpg` | Kacheln und Bäume stehen heute bei ×2; bei Zoom 1,5 noch in Ordnung, bei Zoom 2 unscharfe Bäume neben scharfen Figuren |
| Climbing | `montagen/climbing-1920.jpg` | `montagen/climbing-2560.jpg` | Die neue Eiswand (07.12.) verträgt Zoom 1,5 gut, bei 2 sieht man ihre Pixel. Figuren passen bei ×1 zur Leiter und zum Podest |
| Hockey | `montagen/hockey-1920.jpg` | `montagen/hockey-2560.jpg` | Eisfläche ist fast einfarbig: Zoom 1,5 und 2 sehen beide sauber aus, die 128er steht bei ×1,01 bzw. ×1,35. Beste Disziplin für eine Kameraprobe |
| Basketball | `montagen/basketball-1920.jpg` | `montagen/basketball-2560.jpg` | Läuft schon mit Halbfeld-Kamera: 128er ×0,82 bei 1920 und ×1,09 bei 2560. Die Parkettfugen sind bei weiterem Zoom die gröbste Stelle |
| Tennis | `montagen/tennis-1920.jpg` | `montagen/tennis-2560.jpg` | Das Duell steht schon bei 115 px: 128er ×0,96 ohne jede Änderung. Hier wäre jeder weitere Zoom zu viel (Feld 3 und 4: Kulisse verschwimmt). Die Bank unten (41 px) ist das Problem |
| Gewichtheben | `montagen/gewichtheben-1920.jpg` | `montagen/gewichtheben-2560.jpg` | Heber 82 px, Bank 66 px. Zoom 1,5 auf die Plattform passt (×1,03), Hantel und Tafeln bleiben lesbar |
| TDM | `montagen/tdm-1920.jpg` | `montagen/tdm-2560.jpg` | Sandboden ohne Struktur, Zoom unkritisch; die Totale ist hier aber Inhalt (Übersicht über das Gefecht) |
| Mini-DM | `montagen/mini-dm-1920.jpg` | `montagen/mini-dm-2560.jpg` | Schon heute 134 px: 128er ×1,09. Kein Zoom nötig, mehr wäre zu viel |

**Was die Bilder über die Auflösungen sagen:**

- **Feld 1 (verkleinern):** bei ×0,5 bis ×0,7 sind v3-128 und v3-168 nicht besser als der Kanon, eher schlechter: Gesicht und Schuppen werden zu Rauschen, der Kanon mit seinen wenigen klaren Flächen bleibt lesbarer. Chris’ Einschätzung stimmt.
- **Feld 2 (groß stellen):** die Figuren selbst sehen gut aus, aber sie sind Riesen gegenüber Bahn, Tor und den Kanon-Figuren daneben. Das geht nur, wenn die ganze Welt mitwächst, also mit Zoom.
- **Feld 3 (Zoom 1,5):** die 128er steht in fast allen Disziplinen bei ×0,9 bis ×1,1 und ist sichtbar feiner als der Kanon daneben (×1,6 bis ×2,6). Die 168er steht bei ×0,7 bis ×0,85 und sieht nicht besser aus als die 128er. Die Kulissen wirken weicher als die Figuren, aber nicht kaputt.
- **Feld 4 (Zoom 2):** jetzt gewinnt die 168er (×0,9 bis ×1,1), die 128er zeigt bei ×1,3 bis ×1,4 erste ungleich breite Pixel. Kulissen mit Struktur (Tartan, Bäume, Eiswand, Hindernisse) fallen deutlich ab. Für diese Nähe braucht jede Disziplin eine neue Arena.
- **Bei 2560** verschiebt sich alles um eine Stufe: Feld 1 ist dort schon fast Feld 3 von 1920.

## 2b. Nachtrag: der Kanon-Chibi-Stil pixelgenau verdoppelt (0 Generationen)

Chris und Ramona mögen den alten Kanon-Stil (80×80, `create-character-pro`) lieber als v3. Deshalb je Disziplin ein zweiter Bogen mit den **vorhandenen** Kanon-Figuren Abyssalfin, Enforcer, Murky, Amarie und Myrkos, pixelgenau vergrößert (nächster Nachbar, ganzer Faktor):

Kontaktbogen: `aufloesung-gesamtbild-07-12/kontaktbogen-kanon-x2.png`, Einzelbögen `montagen/kanon-x2-<disziplin>-<1920|2560>.jpg`.

![Kontaktbogen Kanon ×2](aufloesung-gesamtbild-07-12/kontaktbogen-kanon-x2.png)

| Feld | Was es zeigt |
|---|---|
| A Heute | Kanon-Figuren wie heute (krumme Faktoren), rechts die v3 128 verkleinert |
| B Kanon ×2, Kamera dazu passend | jede Kanon-Figur genau ×2,00; Kamera so, dass eine Figur 124 px hoch steht (Kanon-Körper 62 px mal 2); rechts die v3 128 bei ×1,02 |
| C Kanon ×2 in der Kamera der 168er | dieselbe Kamera, in der die v3 168 Pixel für Pixel steht (Figur 153 px); Kanon ×2 daneben |
| D Kanon ×3 in derselben Kamera | wie C, Kanon genau ×3,00 |

**Befund (selbst angesehen: Staffel 1920, Hockey 2560, Kontaktbogen):**

- **Der Kanon-Stil trägt in doppelter Größe.** Bei genau ×2 sind alle Pixel gleich große Quadrate, die Figuren wirken sauberer als heute (×1,1 bis ×2,2 mit ungleich breiten Pixeln) und bleiben als Chibi klar lesbar. Sie sind gröber als die v3 128 daneben, aber als Stil geschlossen, und alle 328 Figuren gibt es schon.
- **Bei 2560 ist ×2 fast die heutige Ansicht:** Hockey braucht dafür Zoom 1,13, Zeitfahren, Takeshi, Climbing etwa 1,1, Staffel 1,3; Basketball, Tennis-Duell und Mini-DM liegen schon darüber. Bei 1920 sind es Zoom 1,5 (Hockey) bis 1,75 (Staffel).
- **Genau ×2 heißt: die Figuren sind nicht mehr gleich hoch.** Enforcer (50 px Körper) steht bei ×2 100 px hoch, Abyssalfin 132 px. Der Motor rechnet heute alle auf dieselbe Höhe und erzeugt genau damit die krummen Faktoren. Für ×2 müsste die Größe aus dem Sprite kommen (wie gezeichnet) und die Spielergröße 1 bis 10 dürfte nur noch in ganzen Stufen wirken oder entfallen. Reine Anzeige, aber eine Entscheidung für Chris.
- **In der Kamera der 168er (Feld C) wirken Kanon-Figuren bei ×2 klein** (100 bis 136 px neben 153 px), bei ×3 (Feld D) zu groß und sichtbar klötzig. Kanon und 168 passen nicht in dieselbe Kamera; Kanon ×2 und 128 schon (Feld B).

**Folge für die Empfehlung:** Es gibt einen dritten, billigsten Weg: **Kanon behalten, auf genau ×2 stellen, Kamera dazu** (bei 2560 Zoom 1,1 bis 1,3, bei 1920 1,5 bis 1,75). Kosten 0 Generationen für den Bestand, neue Figuren weiter über den Kanon mit Porträt (24,5 im Schnitt), Monster verlässlich, kein Stilbruch. Der Motor-Aufwand ist derselbe wie für 128, die Arenen-Frage auch (bis Zoom 1,5 halten die Kulissen). Die Kameraprobe Hockey und der Staffel-Pilot aus Abschnitt 7 gelten unverändert und zeigen beide Wege zugleich, weil Kanon ×2 und 128er in dieselbe Kamera passen. Die 128er-Bestellung (Stufe 3) wird damit zur Kür: erst entscheiden, wenn Chris Kanon ×2 im Pilot gesehen hat.

## 3. Was müsste neu, was kann bleiben

**Bestand (gezählt am 07.12.):** 367 Figuren im Index (328 mit Canvas 80, 30 mit 168, 8 mit 128, 1 mit 96), 56 Kulissenbilder 1240×470 für 20 Disziplinen (33 davon aus PixelLab-Breitformaten 792×300), 222 Requisiten- und Effektbilder unter `public/sprites/arena/` (mittlere Kantenlänge 64 px). Im Messkader hatten nur 49 von 119 Spielern überhaupt eine PixelLab-Figur; der Rest läuft als Baukasten-Figur (die kahlen Läufer in den Aufnahmen). Das ist für den Gesamteindruck ein größerer Bruch als 80 gegen 128.

| Baustein | Bei 128 | Bei 168 | Kann bleiben? |
|---|---|---|---|
| **Figuren** | neu, wenn sie schärfer werden sollen: 329 Kanon-Figuren. Menschenkörper über v3 (15 Gen.), Monster nur über den Kanon-Endpunkt in 128 (etwa 37 Gen., ungemessen) | wie 128, aber 17 Gen. und nur 12 Bilder; für Monster kein verlässlicher Weg | Ja. Der Motor mischt Auflösungen schon heute (38 Figuren mit 128 und 168). Kanon-Figuren bleiben spielbar, sie sehen neben 128ern nur gröber aus |
| **Kulissen** | nicht nötig bei 2560 ohne Zoom und bei 1920 bis Zoom 1,5 | nötig: 168 braucht Zoom 1,4 bis 1,9, dabei wird die heutige Kulisse grob | bis Zoom 1,5 ja. Für mehr: Neubau im Baukasten (Abschnitt 5), 80 bis 150 Gen. je Arena |
| **Requisiten** (Hürden, Tore, Hanteln, Fallen, Griffe) | stehen heute bei ×1,55 bis ×3,1 (1920); neben einer ×1,0-Figur wirken die groben (×3) klobig. Nachziehen in doppelter Größe, je 1 Gen. | alle neu in doppelter bis dreifacher Größe | die meisten vorerst ja; zuerst die, die eine Figur anfasst (Stab, Schläger, Hantel, Hürde) |
| **Effekte (VFX)** | bleiben; Staub, Funken, Spritzer sind kurz und weich | bei Zoom 2 neu (lite 1 Gen. bis 128 px, pro 6) | ja |
| **HUD in der Arena** (Namensschilder, Balken, Porträt-Kreise, Tafeln, Linien) | nichts: Schrift und Vektor, vom Motor in Bildschirmauflösung gezeichnet | nichts | ja, immer scharf. Mit Zoom müssen die Marken der Kamera folgen (Abschnitt 6) |
| **Motor** | Kamera bzw. Maßstab je Bauart (Abschnitt 6) | dasselbe, mit größerem Zoom | Figurzeichnen bleibt, wie es ist |

**Grobe Kosten in Generationen** (Guthaben am 07.12.: 5001; seither Kulissen 176, Stilprobe 34, GM-Porträts laufen):

| Posten | Rechnung | Generationen |
|---|---|---:|
| Alle 329 Kanon-Figuren neu in 128, wenn alle über v3 gingen | 329 × 15 | 4.900 |
| dasselbe, wenn ein Drittel Monster über den Kanon-Endpunkt muss | 219 × 15 + 110 × 37 | 7.400 |
| Ausschuss (Körperform, Drehfehler; bei der Kulissenrunde 30 %, bei v3-Monstern vier von fünf) | plus 15 bis 25 % | **6.000 bis 9.000** |
| Nur die Kader der drei Menschen-Teams (etwa 36 Figuren) | 36 × 15 bis 25 | 540 bis 900 |
| Alle 329 in 168 (nur Menschenkörper rechenbar) | 329 × 17 | 5.600 |
| Eine Arena im Baukasten | Boden 10 bis 20, Einzelteile 30 bis 60, zwei bis vier Panoramen zu 25, Ausschuss | 80 bis 150 |
| Je Disziplin eine Arena (20) | 20 × 80 bis 150 | 1.600 bis 3.000 |
| Alle 56 Varianten | 56 × 80 bis 150 | 4.500 bis 8.400 |
| Requisiten und Effekte in doppelter Größe | etwa 250 Bilder zu 1 bis 2 | 300 bis 450 |

**Zeit, grob geschätzt (kein gemessener Durchsatz):** eine Figur sind 13 Aufträge (Basis plus zwölf Animationsrichtungen) unter dem Bestellschloss; 329 Figuren sind rund 4.300 Aufträge, bei 2 bis 4 Minuten je Auftrag 6 bis 12 Tage Laufzeit rund um die Uhr, dazu die Sichtprüfung jeder Figur (Drehrichtung, Körperform). Realistisch drei bis vier Wochen. Eine Arena im Baukasten samt Einbau und Mockup-Abgleich: anderthalb bis drei Tage.

**Zwei Vorbehalte aus der Probe, die hier weiter gelten:** v3 nimmt kein Porträt als Vorlage (die Figur sieht aus wie die Beschreibung, nicht wie das Porträt im Spiel), und v3 hielt die Körperform von Monstern nur in einem von fünf Läufen. Gemessen ist bisher eine einzige Animationsrichtung auf einer 128er-Figur.

## 4. Drei Wege

| | A · Bei 80 bleiben | B · 128 mit Zoom-Kamera, Arenen nach und nach | C · Alles auf einmal |
|---|---|---|---|
| Bild | Figur ×1,0 bis ×2,0 (1920) und ×1,35 bis ×2,7 (2560): Klötzchen, aber stimmig zur Kulisse. Krumme Faktoren lassen Pixel ungleich breit erscheinen | Figur Pixel für Pixel; Kulisse zunächst weicher als die Figur, je Disziplin später nachgezogen | einheitlich scharf, wenn es gelingt |
| Figuren | 0; neue Figuren weiter 24,5 | Pilot 180, Menschen-Kader 540 bis 900, Rest in Wellen | 6.000 bis 9.000 |
| Arenen und Requisiten | 0 | je Disziplin 80 bis 150, wenn sie dran ist | 1.900 bis 3.450 (eine Arena je Disziplin) |
| Motor | 0 | je Disziplin 0,5 bis 4 Tage, verteilt | 20 bis 30 Tage am Stück |
| Summe | 0 | Pilot 300 bis 350, danach steuerbar | **8.000 bis 12.500 Generationen**, zwei bis drei Monatsguthaben; zwei bis drei Monate |
| Risiko | keines; Chris’ Wunsch nach hübscheren Figuren bleibt offen | Mischzustand über Wochen: 128er neben Kanon-Figuren und Baukasten-Läufern, alte neben neuen Arenen | Stilbruch v3 gegen Kanon erst spät sichtbar, Monster-Quote, alles gleichzeitig offen, kein Rückweg |

Der Mischzustand in B ist kein neuer Zustand: 38 hochaufgelöste Figuren stehen schon im Spiel, und weniger als die Hälfte der Spieler im Messkader hat überhaupt eine PixelLab-Figur.

## 5. Technische Grenzen

**PixelLab-Größen je Endpunkt** (Stand `docs/design/pixellab-neuerungen-07-12.md` und Größenprobe):

| Endpunkt | Höchstgröße | Kosten | Folge |
|---|---|---|---|
| `create-character-v3` (Text oder Süd-Sprite) | 256×256 | 2 bis 90 px, 3 bis 128, 5 bei 168, 9 bei 256 (gemessen) | nimmt kein Porträt; Monster in 1 von 5 Läufen mit richtiger Körperform |
| `create-character-pro` (Kanon, mit Porträt) | laut Probe 128 (25 Gen.); in den Neuerungen steht „bis 168 ~19“, ungemessen | 10 bei 80 | einziger verlässlicher Weg für Monster; über 128 ungeklärt |
| `/characters/animations`, pixminimax | Animations-Canvas bis 256 | 1 je Richtung, solange (Canvas)² × Bilder unter 589.824: **128er mit 16 Bildern, 168er mit 12, 256er mit 8** | 128 ist die höchste Auflösung mit voller Bildzahl für 1 |
| `generate-image-v2` (Kulissenbild) | 792×300 wird geliefert (Doku nennt 688×384) | 25 | ein Bild deckt bei 2560 nur ein Drittel der Fensterbreite in voller Dichte |
| `create-image-pixflux` / `pixen` (Requisiten) | Fläche 400×400 bzw. 512×512 | etwa 1 | reicht für jedes Requisit in doppelter Größe |
| `create-tiles-pro` (Bodenkacheln) | 32 px je Kachel, 16 Kacheln | 10 mit Stilvorlage (gemessen 07.12.) | Boden beliebig groß kachelbar |

**Kulisse in voller Dichte geht nicht als ein Bild.** Eine Arena, die bei 2560 Fensterbreite und Zoom 1,5 Pixel für Pixel so fein ist wie eine 128er-Figur, wäre 3840×1455 groß, bei Zoom 2 5120×1940. Das sind 24 bzw. 42 Bilder zu 792×300 mit Nähten, also 600 bis 1000 Generationen je Arena. Der gangbare Weg ist der **Baukasten**, wie bei Takeshi-Burghof, HYROX-Halle und I-Spy schon gebaut: Boden aus Kacheln, die der Motor legt, davor Einzelteile (Tribüne, Banden, Tore, Bäume, Geräte) als eigene Sprites, hinten ein bis zwei Panoramabilder als weiche Ferne. So eine Arena kostet nach den Zahlen vom 07.12. (176 Generationen für zwei Climbing-Gebiete und den Burghof, davon 52 verworfen) grob **80 bis 150 Generationen** und hat keine Größengrenze.

**Browser.** Chrome und Safari auf dem Mac erlauben Leinwände bis 16.384 px Kantenlänge; der Motor deckelt seinen Bildpuffer selbst bei 3720×1410 (5,2 Megapixel, `leinwandScharf`). Ein Kulissenbild von 5120×1940 belegt entpackt 40 MB, ein Figurenstreifen ist höchstens 17 × 256 = 4352 px breit: beides weit unter den Grenzen. Gezeichnet werden je Bild höchstens 32 Figuren, das ist bei jeder Auflösung belanglos.

**Speicher bei 32 Figuren.** Die Zahlen der Probe (115 / 275 / 640 MB für zwölf Figuren bei Animations-Canvas 108 / 168 / 256) sind **entpackte Bitmaps** (Breite × Höhe × 4 Byte über alle zwölf Streifen), keine Dateigrößen. Nachgerechnet am Bestand in `public/sprites/figuren/`:

| Figur | Datei (Median) | entpackt, alle 16 Dateien | 32 Figuren entpackt | 32 Figuren, nur der gerade gezeigte Streifen |
|---|---:|---:|---:|---:|
| Kanon 80 (328 im Bestand) | 94 kB | 5,3 MB | 170 MB | etwa 25 MB |
| 128, Canvas 168, 17 Bilder (8 im Bestand, z. B. A-Kalya) | 182 kB | 12,9 MB | 413 MB | 61 MB |
| 168, Canvas 216, 13 Bilder (v3-Probe, gerechnet) | etwa 400 kB | etwa 28 MB | etwa 890 MB | 78 MB |
| 256, Canvas 256, 17 Bilder (gerechnet) | etwa 600 kB | etwa 50 MB | etwa 1,6 GB | 143 MB |

Der Motor fordert heute beim ersten Auftritt einer Figur alle 16 Dateien an und misst jeden Streifen einmal aus (`pixelFigurLaden`, `pixelMessen` in `11-01`); dabei wird jeder Streifen einmal entpackt. Danach braucht das Bild nur den Streifen, der gerade läuft (im Rennen `walk-east`), den Rest darf der Browser aus dem Speicher werfen. **Gleichzeitig nötig sind also etwa 60 MB bei 128 und 80 MB bei 168, nicht 400 oder 900.** Die Spitze beim Laden ist real, aber kurz. Falls sie auf dem MacBook stört, gibt es zwei reine Anzeige-Änderungen: Streifen erst beim ersten Gebrauch laden, und die Streifen auf den Figurumriss zuschneiden (eine 120 px hohe Figur im 168er-Canvas verschenkt fast die Hälfte der Fläche). Download: 32 Figuren zu 182 kB sind 6 MB, der ganze Bestand in 128 etwa 70 MB im Repo (heute 56 MB).

**256 scheidet aus**: Animation 2 je Richtung oder nur 8 Bilder, anderthalb Gigabyte entpackt, und selbst bei Zoom 2 auf 2560 stünde die Figur nur bei ×0,9.

## 6. Aufwand am Motor für Kamera und Zoom

Die Figurgröße hängt an einer Stelle (`zeichnePixelFigur`), die Auflösung der Quelle ist dem Motor gleich: 38 Figuren mit Canvas 128 und 168 laufen schon heute. Ein Zoom ist reine Anzeige (Fingerabdruck der Wertung darf sich nicht bewegen, `--soll-pruefen` nach jedem Schritt). Aufwand je Bauart:

| Bauart | Disziplinen | Heute | Für Zoom nötig | Aufwand |
|---|---|---|---|---|
| Feldspiel | Basketball, Hockey, Football | Kamera-Modul vorhanden (`35-05`): Basketball läuft mit Zoom 1,32 und Nahzoom 1,75, Klick-Umrechnung inklusive; Hockey und Football stehen in der Totale | je Disziplin ein `kamera`-Block im Rezept (`30-03`, `30-04`), Zoom auf 1,5 heben, Sichtprüfung (Torwart, Bully, Shootout im Bild?) | je 0,5 bis 1 Tag |
| Bahn gerade / Route | Spurt (Hatz, HYROX), Zeitfahren, Climbing, Takeshi | `cam.zoom` und Folgekamera vorhanden (`62-07`, `62-09`, `61-06`); der Zoom streckt heute die Strecke, nicht die Figur | Figur- und Requisitenmaßstab an den Bildzoom koppeln, Mindestzoom anheben; Spurt: zwölf Bahnen zu 49 px passen nicht mehr untereinander, also weniger Bahnen im Bild oder Bahnen höher (Strecke „größer denken“) | Zeitfahren, Climbing je 1 Tag; Spurt und Takeshi je 2 Tage |
| Bahn Oval | Staffel | feste Totale auf ein Bild 1240×470, keine Kamera | Folgekamera auf den Stabträger (Weltkoordinaten gibt es für Routen schon: `weltZuSchirm`), neue Arena im Baukasten, Wechselzone und Zieleinlauf als Bildregie | 3 bis 4 Tage samt Arena |
| Bühne | Gewichtheben, Tennis, Fechten, Showcase, Eiskunstlauf, Breaking, Wettessen, Speed-Schach, I-Spy | keine Kamera; feste Plätze, Tennis/Fechten/Schach haben eine Nahansicht-Regie auf ein Duell (`45-10`) | kein Schwenk nötig: Bühnenaufbau mit größerem Figurmaßstab neu setzen bzw. die Nahansicht zur Hauptansicht machen; je Disziplin eigenes Layout | Chassis 1 bis 2 Tage, dann je Disziplin 0,5 bis 1 Tag |
| Kampf | TDM, Mini-DM, Battlefield | Totale über die ganze Karte, bis 12 bzw. mehr Figuren, Übersicht ist hier der Inhalt | Zoom nur als Regie-Schnitt (Zweikampf, Finale); Totale bleibt die Hauptansicht | je 1 bis 2 Tage, niedrige Priorität |

Dazu einmalig für alle: HUD-Marken im Bild (Namensschilder, Lebensbalken, Porträt-Kreise) hängen an Figurpositionen und müssen mit der Kamera wandern, bleiben aber gleich groß (sie sind Vektor und Schrift, also immer scharf); Klick und Hover brauchen die Umkehrung der Kamera (bei Basketball vorhanden); jede Disziplin braucht danach die Sichtprüfung mit Bildfolge (kein Springen, HUD verdeckt nichts) bei 1920 und 2560. Zusammen sind das **etwa 20 bis 30 Agententage für alle zwanzig Disziplinen**, ohne die neuen Arenen.

## 7. Empfehlung und erster Schritt

**Weg B, mit 128 als Standard.**

- **128 statt 168:** 128 ist die höchste Auflösung, bei der die Animation mit voller Bildzahl (16) 1 Generation je Richtung kostet, also genau Chris’ Regel. Bei 2560 steht sie ohne jede Änderung fast bei ×1, bei 1920 mit Zoom 1,2 bis 1,7. 168 bräuchte auf beiden Zielbildschirmen starken Zoom, damit neue Arenen in allen Disziplinen sofort, hat nur 12 Bilder und für Monster keinen Weg.
- **Regel für die Kamera: Figur immer Pixel für Pixel.** Der Maßstab einer Disziplin wird so gewählt, dass ein Figurpixel genau ein Bildschirmpixel ist (auf einem Gerät mit doppelter Pixeldichte genau zwei). Ein größeres Fenster zeigt dann mehr Welt statt größerer Klötzchen. Das beseitigt nebenbei die krummen Faktoren von heute (×1,27, ×1,68), bei denen einzelne Pixel doppelt so breit geraten wie ihre Nachbarn.
- **Arenen nach und nach, in der Reihenfolge des Zooms:** zuerst die Disziplinen, die am weitesten weg sind (Staffel 71 px, Fechten- und Tennis-Bank 35 bis 41 px, Spurt mit zwölf Bahnen), zuletzt die, die schon passen (Tennis-Duell, Basketball, Zeitfahren).
- **Nicht tun:** neue Figuren verkleinern (Feld 1), neue Figuren ohne Zoom groß stellen (Feld 2), 256, alles auf einmal.

**Erster Schritt, in drei Stufen:**

1. **Kameraprobe Hockey, 0 Generationen, etwa ein Tag.** Hockey bekommt den `kamera`-Block, den Basketball schon hat, mit Zoom 1,5. Geprüft wird am echten Spielstand mit den vorhandenen hochaufgelösten Figuren (Lilithara steht in Chris’ Kader): fühlt sich die Folgekamera im Spiel gut an, behält man die Übersicht, hält die Kulisse? Hinter einem Schalter, Fingerabdruck unverändert.
2. **Pilot Staffel** (Chris’ eigenes Beispiel, und die Disziplin mit den kleinsten Figuren): Folgekamera auf den Stabträger mit Zoom 1,5, Wechsel und Zieleinlauf als Bildregie, die Runde bleibt als Leiste oben sichtbar; neue Oval-Arena im Baukasten in doppelter Dichte (100 bis 150 Generationen, von der Arenen-Freigabe gedeckt); zuerst Mockup und Erklärung, dann Bau. Vier bis sechs Tage.
3. **128er-Kader für Chris’ Team als Messung** (etwa zwölf Figuren, 180 Generationen bei 15 je Figur): **braucht Chris’ ausdrückliche Freigabe**, weil es neue Figuren sind. Damit sind alle zwölf Animationsrichtungen einer 128er-Figur gemessen statt einer, die Falle „Canvas bleibt bei 128“ ist geprüft, und man sieht den Stil neben den Kanon-Figuren der Gegner im echten Spiel.

Danach entscheidet Chris am Bild, ob der Rest in Wellen folgt (Menschen-Kader, dann Liga) und welche Disziplin als nächste eine neue Arena bekommt.

**Offene Fragen an Chris:** (1) Läuft der 4K-Monitor mit Skalierung (dann zeichnet der Motor schon heute in bis zu dreifacher Auflösung und die Figuren stehen 1,5-mal so groß in Gerätepixeln wie in der Tabelle)? (2) Sollen Monster beim Kanon bleiben (verlässliche Körperform, Porträt als Vorlage) und nur Menschenkörper auf v3 gehen? (3) Freigabe für Stufe 3.

## Dateien

- `docs/design/aufloesung-gesamtbild-07-12/kontaktbogen.png`: Übersicht für Chris (je Disziplin eine Zeile, vier Kamera-Varianten, 1920×1080).
- `docs/design/aufloesung-gesamtbild-07-12/montagen/<disziplin>-<1920|2560>.jpg`: Bogen je Disziplin und Fenstergröße in voller Auflösung; `montagen/kanon-x2-<disziplin>-<1920|2560>.jpg` und `kontaktbogen-kanon-x2.png`: Nachtrag Kanon ×2.
- `docs/design/aufloesung-gesamtbild-07-12/aufnahmen/`: die Arena-Aufnahmen, aus denen die Montagen entstehen (Leinwand der Motor-Seite, 1923×729 bzw. 2561×971).
- `docs/design/aufloesung-gesamtbild-07-12/messung.json`, `werte-messung-aus.py`: Messwerte und Auswertung; `szenen.json`: Ausschnitt und Fußlinie je Disziplin.
- `docs/design/aufloesung-gesamtbild-07-12/figuren/`: die drei Probe-Figuren (Kanon 80, v3 128, v3 168, je Süd und Ost), kopiert vom Branch der Größenprobe; nicht im Spiel, nicht im Index.
- `scripts/miss-figurgroesse-07-12.mjs`: Messskript (Aufruf im Kopf der Datei; immer unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 …`).
