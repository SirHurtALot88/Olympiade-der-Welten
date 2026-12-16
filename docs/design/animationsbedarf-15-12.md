# Animationsbedarf aller Disziplinen und der kleinste gemeinsame Nenner (15.12.)

**Auftrag (Chris, 15.12., wörtlich):** „generell darfst du von allen disziplinen mal sammeln was wir im optimalfall für animationen benötigen, dann können wir die am ende ggf. zusammenfassen und den kleinsten gemeinsamen nenner erstmal wählen, da die ja wirklich teuer sind wenn jede animation mindestens 8 generationen kostet + prüfungen und neugenerationen“

**Status:** nur Doku. Nichts bestellt, kein Code geändert, keine PixelLab-Anfrage. Neue Figuren-Animationen bleiben gesperrt, bis Chris einen Fall freigibt (`docs/regeln/pixellab.md`).

**Quellen:** `docs/design/bauplan-disziplinen-15-12.md` (PR #2319, Abschnitt „Posen“ je Disziplin), alle `*-varianten-15-12.md` und `*-pool-15-12.md` (auf `main` oder den Branches der Draft-PRs #2289 bis #2317, nur die Zeilen mit Pose, Animation, Stufe 2, Sitzen, Liegen gelesen), `kampfsystem-leicht-15-12.md`, `tdm-benchmark-bau-13-12.md`, `zeitfahren-rundfahrt-14-12.md`. Als Vorarbeit gilt `docs/design/animationen-konzept-07-12.md` (neun Arten, Kostenmodell, Stufenplan): Dieses Dokument schreibt den Bedarf mit den neuen Wünschen vom 15.12. fort, sein Kostenmodell bleibt die Grundlage.

**Kennzeichnung:** „gemessen“ = an Dateien im Repo oder am Live-Abbild gezählt. „gerechnet“ = aus gemessenen Größen abgeleitet. „geschätzt“ = Annahme ohne Messung.

---

## Kurzfassung

1. **Rund 40 einzelne Animations-Wünsche stehen in den Docs der 20 Disziplinen. Sie lassen sich auf sechs Bausteine zusammenfassen**, die den größten Teil der Wünsche tragen: **Jubel, Sprung, Schwung** (Wurf, Schuss, Schlag, Aufschlag), **Zusammenbrechen** (Hinfall, Niederschlag, Liegen, Erschöpfung), **Sitzen** (Essen, Pause, Opfer auf dem Stuhl) und **Zupacken** (Ziehen, Schieben, Tragen, Stemmen, Hantieren). Drei weitere Posen (Abwehr, Klettern, Idle) sind „Kann“, der Rest bleibt bei Ersatz aus Requisit, Effekt und den vorhandenen Bildern.
2. **Der Preis hängt an drei Zahlen:** Richtungen je Animation, Zahl der Figuren, Reserve für Neugenerierung. Gemessen kostet eine Animation mit 8 Bildern **1 Generation je Richtung** (nicht mehr, auch bei ausladenden Figuren). „Mindestens 8“ stimmt nur, wenn alle acht Richtungen einzeln bestellt würden; der Bestand bestellt fünf (Süd, Ost, Nord, Nordost, Südost), West, Nordwest und Südwest sind gespiegelt. **Minimal ist 1 Generation je Figur, Iso-voll sind 5.**
3. **Empfehlung Stufe 1 (vier Animationen): Jubel, Sprung, Schwung, Sitzen.** Mit nur den nötigsten Richtungen sind das **6 Generationen je Figur**. Probe an drei Figuren rund 30, die elf bis vierzehn Figuren des Menschenkaders D-P rund 105 (zusammen 135, 2,7 % des Monatsbudgets von 5.000). Stufe 2 (Zusammenbrechen, Zupacken, je 2 Generationen) erst nach Chris' Sichtung der Stufe 1.
4. **Eine größere Lücke ist keine neue Art, sondern fehlende Richtungen im Bestand:** Für 214 von 388 Figuren gibt es keine Diagonalen im `angriff`, für 231 keine im `treffer`, für 210 keine im `tod`. In allen Iso-Arenen weicht die Engine dort auf Ost aus. Das zu schließen kostet gerechnet rund 1.600 Generationen für alle (Abschnitt 5.4) und braucht eine eigene Freigabe.

---

## 1. Bestand der Figuren (gemessen, `origin/main` und Live-Abbild 15.12.)

| Größe | Wert |
|---|---|
| Spielerfiguren im Datenbestand (`kampfrollen.json`) | **787** |
| davon mit PixelLab-Figur (Ordner unter `public/sprites/figuren/`) | **388 Ordner** (386 sind den 787 Namen zugeordnet, dazu der Schiri); die übrigen rund **400** treten als Baukasten-Figur an und haben gar keine Animation |
| Arten im Kanon | `walk`, `angriff`, `treffer`, `tod` (Index `data/generated/figuren-sprites.json`), Streifen 17 Bilder (`treffer` 9) |
| Richtungen | Süd, Ost, Nord bestellt; West ist Ost gespiegelt |
| Diagonalen (Südost und Nordost) | `walk`: **380 von 388** (seit #2237 und #2242). `angriff`: 174 bis 181, `treffer`: 157, `tod`: 179 bis 182 |
| Figuren ohne beide Diagonalen | `walk` 9, **`angriff` 214, `treffer` 231, `tod` 210** |
| Sonderarten | `pfiff` (Schiri), `hyroxTechnik`, `hyroxKletter`, `hyroxKraft` (nur Cassandra) |
| Kaderplätze im Live-Abbild (32 Teams) | **439**, davon **166 mit PixelLab-Figur** (38 %); Menschenkader D-P: **14 von 14** |

Die „206 Figuren mit Diagonalen“ aus dem Auftrag und die Zahl „24“ aus dem Speicher sind überholt: Seit #2237 haben fast alle Figuren schräge **Läufe**. Offen sind die schrägen **Aktionen** (`angriff`, `treffer`, `tod`). Elyssa Nightclaw hat dort Nordost und Südost gar nicht (auch das Mini-DM-Mockup weicht auf Ost aus).

**Eine Folge für den Preis:** Von 787 Figuren sind rund 400 ohne jede Animation. Wer „alle Figuren“ sagt, bezahlt zusätzlich Grundfigur und Kanon (gemessen im Mittel rund 29 je Figur, `animationen-konzept-07-12.md`, Abschnitt 1.3), also über 11.000. Dieses Dokument rechnet deshalb nur mit den 386 vorhandenen Figuren.

**So hängt sich eine neue Art ein:** Die Engine kennt das Muster „optionale Art mit Rückfall“ (`HYROX_PIXEL_ART`, `u.vizArt` in `arena-engine/11-01-figur-pixel.js`): Hat die Figur die Art nicht, läuft das heutige Bild weiter. Eine Figur ohne neue Animation sieht also nie schlechter aus als heute. Das ist reine Anzeige, der Fingerabdruck bleibt gleich.

---

## 2. Bedarf je Disziplin (Optimalfall laut den Docs vom 15.12.)

„Heute“ ist das, womit die Mockups und die Engine auskommen. Spalte „Baustein“ verweist auf Abschnitt 4.

| # | Disziplin | Gewünschte Animationen (aus den Docs) | Baustein |
|---|---|---|---|
| 1 | Basketball | Wurf, Block, Dunk, Hinfall, Finte, Abklatschen, Jubel (Chris 15.12.: Posen dürfen aufgenommen werden, Umfang und Kosten vorab) | Schwung, Sprung, Zusammenbrechen, Abwehr, Jubel |
| 2 | Hockey | Schuss, Hechtsprung und Parade des Torwarts, Niederschlag, Prügel-Posen (Chris 15.12.: erst sammeln, dann vorschlagen) | Schwung, Sprung, Abwehr, Zusammenbrechen |
| 3 | Football | Block, Hechtsprung, Fangen, Werfen, Jubel | Abwehr, Sprung, Reichen, Schwung, Jubel |
| 4 | Gewichtheben | Ziehen (3 Richtungen), Tragen mit Last (auch zu zweit), Stemmen (2 Richtungen), Bücken und Wuchten | Zupacken |
| 5 | Showcase | Singen, Tanzen, Verbeugen (Stufe 2, **nicht beauftragt**; Stufe 1 trägt mit Requisit und Effekt) | Ausdruck (Kann) |
| 6 | Eiskunstlauf | Gleiten, Pirouette, Sprung mit Landung, Sturz, Hebung (Stufe 2) | Sprung, Zusammenbrechen, Zupacken; Pirouette über die acht Standrichtungen kostet 0 |
| 7 | Breaking | Liegen (Streckbank), Sitzen (Stuhl) für Opfer, Aushalten; Werkzeug-Einsatz ist der vorhandene Angriff | Sitzen, Zusammenbrechen |
| 8 | Wettessen | **Sitzen und Essen** (zwei Richtungen), **Zurücklehnen und Atmen**, Jubel; Pflicht-Pose im Iso-Konzept | Sitzen, Jubel |
| 9 | Schach | keine; Sitzen wäre schön, Ziehen eines Steins ist der Angriff | Sitzen (nebenbei) |
| 10 | I-Spy | Hantieren (Kauern oder Beugen, acht Richtungen), Tragen | Zupacken |
| 11 | Tennis | keine neue; Aufschlag und Schlag laufen mit Angriff plus Schläger-Requisit | Schwung (offene Schläger-Frage) |
| 12 | Fechten | Parade, Ausweichen, Sprung | Abwehr, Sprung |
| 13 | Spurt | keine in Stufe 1 (Hürde ist Code); Sprung, Erschöpfung wären schöner | Sprung, Zusammenbrechen |
| 14 | Staffel | Greif-Bild für die Übergabe (neue Animation, braucht Freigabe), Jubel | Reichen (Kann), Jubel |
| 15 | Zeitfahren | Erschöpfung, Taumeln nach misslungenem Tackle (Treffer-Pose plus Sterne), Windschatten als **Effekt** | Zusammenbrechen; Rest vorhanden |
| 16 | Climbing | Rasten am Griff, Greifen nach oben, Seil kappen (Letzteres ist der Angriff) | Klettern (Kann), Zupacken |
| 17 | Takeshi | Klettern, Kurbeln, Balancieren (Gehen mit Höhe), Sprung | Sprung, Klettern (Kann) |
| 18 | TDM | Bogen spannen, Zauber wirken, Block und Schild, Heilen; bis dahin die persönliche Angriffspose | Abwehr; Diagonalen (Abschnitt 5.4) |
| 19 | Battlefield | Schiebe-Pose am Wagen, Fasswurf | Zupacken, Schwung |
| 20 | Mini-DM | keine; nur Reparatur: Elyssa Nordost und Südost ohne Angriff, Treffer, Tod | Diagonalen |

---

## 3. Tabelle: Wunsch, Disziplinen, heute ersetzbar?

Je Zeile ein genannter Wunsch. **Ersatz** heißt: kann der Wunsch mit vorhandener Pose, Requisit oder Effekt ohne neue Generation gezeigt werden.

| Wunsch | Disziplinen | Heute ersetzbar? | Bewertung des Ersatzes |
|---|---|---|---|
| Jubel | alle 20 (Sieg, Tor, Punkt, Siegerehrung) | ja: Grundpose hüpft per Versatz (`vizJubel`) | zweckmäßig, bei großen Figuren starr |
| Wurf, Pass, Aufschlag | Basketball, Football, Battlefield (Fass), Tennis, Showcase (Jonglieren) | teilweise: persönlicher `angriff` (Axthieb als Korbwurf) | **falsche Bewegung**, aber lesbar |
| Schuss, Schlag mit Gerät | Hockey, Tennis | teilweise: `angriff` plus Schläger-Requisit am festen Handpunkt | wirkt bei Hockey, Armbewegung passt nicht |
| Dunk, Hechtsprung | Basketball, Football, Hockey (Torwart) | teilweise: Versatz nach oben plus Streckung | bei kleinen Figuren erträglich, Hechtsprung nicht |
| Sprung, Landung, Hürde, Salto | Takeshi, Spurt, Eiskunstlauf, Showcase, Fechten | teilweise: Versatz, Schatten, 6 % Streckung; Salto als Drehung des Ganzbilds | zweckmäßig |
| Block, Parade, Abwehr | Basketball, Football, Fechten, Hockey, TDM (Schild) | teilweise: Blitz-Effekt am Gegner plus `angriff` oder `treffer` | Bewegung fehlt |
| Hinfall, Niederschlag, Sturz | Basketball, Hockey, Eiskunstlauf, Takeshi, Spurt, Zeitfahren, Climbing, Football (Tackle-Opfer) | **ja, brauchbar:** `treffer`, letztes Bild gehalten, bei Eis um 66° gekippt | liest sich seit dem Umbau vom 10.11. okay |
| Liegen, Aushalten, Erschöpfung (Leiden) | Breaking, Zeitfahren, Spurt, Staffel, Gewichtheben (Scheitern), Wettessen (voll) | teilweise: Grundpose zittert, gestaucht, gekippt; Liegen auf der Bank = Grundpose um 90° gedreht | Breaking ist damit die schwächste Disziplin der Liste |
| Sitzen, Essen, Atmen | Wettessen (alle drei Varianten), Breaking, Schach, Jury | **nein**: die Figur steht am Tisch, Essen ist ein Wipper | Iso-Pflicht-Pose, größte Lücke je Spielzeit |
| Ziehen (Seil), Schieben (Wagen, Stein) | Gewichtheben A, Battlefield C, Football B (Schub) | teilweise: geneigte Standfigur mit Seil-Requisit | „zweckmäßig, nicht schön“ |
| Tragen, Stemmen, Heben, Bücken | Gewichtheben B und C, Eiskunstlauf (Hebung), Showcase (Hantel) | teilweise: Laufbild oder Stehbild mit gezeichneter Last | Last schwebt, wenn die Arme nicht passen |
| Hantieren, Kauern | I-Spy | teilweise: Stehbild plus Zahnrad- oder Zettel-Effekt am Möbel | trägt, wirkt starr |
| Singen, Tanzen, Verbeugen | Showcase, Eiskunstlauf (Schlusspose), Siegerehrung | teilweise: Stehbild mit Mikrofon und Notenwellen; Tanzen als Drehung über die Standrichtungen | Chris hat Stufe 2 nicht beauftragt |
| Pirouette | Eiskunstlauf | **ja, 0 Generationen:** acht Standrichtungen nacheinander | besser als jede Bestellung |
| Gleiten | Eiskunstlauf | ja: Standfigur in Fahrtrichtung plus Kufe | trägt |
| Klettern, Rasten, Greifen nach oben | Climbing, Takeshi, HYROX | teilweise: `walk-north` mit Gliederwechsel an der Wand | wirkt als Nord-Gehen |
| Fangen, Reichen, Abklatschen, Übergabe | Football, Staffel, Basketball | nein (Laufbild oder Effekt) | klein im Bild, trägt mit Effekt |
| Finte, Ausweichen | Basketball, Hockey, Fechten, Eiskunstlauf | ja: kleiner Hüpfer oder Versatz | trägt |
| Taumeln, Abprall | Zeitfahren (Tackle), TDM | **ja:** Treffer-Pose, Sterne, Einblender | gebaut |
| Windschatten | Zeitfahren | **ja:** Effekt (Windlinien), leichte Neigung per Code | kein Bedarf an PixelLab |
| Bogen spannen, Zauber wirken | TDM | ja: persönliche Angriffspose jeder Figur | bleibt, gibt den Figuren Charakter |
| Schiebe-, Kurbel-, Balancierbewegung am Requisit | Takeshi, Battlefield, Breaking | **ja:** Bewegung gehört dem Requisit (B5 im Bauplan) | frei bestellbar |
| Diagonalen für `angriff`, `treffer`, `tod` | alle Iso-Arenen, besonders TDM, Mini-DM | teilweise: Ost-Bild gespiegelt oder gedreht | **sichtbarer Bruch** in 214 bis 231 Figuren |

---

## 4. Zusammenfassung: der kleinste gemeinsame Nenner

Gesucht ist die kleinste Zahl von Animationen, mit der möglichst viele Zeilen aus Abschnitt 3 „nicht mehr falsch“ aussehen. Jede Art ist wie im Konzept vom 07.12. mit **8 Bildern** gedacht und nur mit den Richtungen, die die Engine wirklich zeigt. Ein Baustein deckt mehrere Wünsche, weil dieselbe Körperhaltung mit anderem Requisit und anderer Blickrichtung gelesen wird (Seil, Wagen und Stange sind dieselbe „Hände vorn, Körper spannt“-Haltung).

| Baustein | Was die Figur tut | Deckt ab | Disziplinen | Richtungen (minimal) |
|---|---|---|---:|---|
| **Jubel** | Arme hoch oder Sprung, zurück in die Grundpose | Jubel, Verbeugen (als Variante des Textes), Abklatschen mit Effekt | 20 | Süd (1) |
| **Sprung** | Hocke, Absprung, gestreckter Flug, Landung | Dunk, Hechtsprung, Hürde, Takeshi-Sprung, Eislauf-Sprung, Fecht-Sprung; gedreht auch Salto | 8 | Ost (1) |
| **Schwung** | Ausholen und kraftvoll nach vorn schlagen, werfen, schießen, mit leerer Hand oder gesenkter Waffe | Wurf, Pass, Schuss, Aufschlag, Fasswurf, Jonglieren | 6 | Ost und Süd (2) |
| **Zusammenbrechen** | geht in die Knie, sinkt zu Boden, liegt keuchend (Schleife); rückwärts abgespielt ist es das Aufstehen | Hinfall, Niederschlag, Liegen, Erschöpfung, Scheitern, Aushalten | 12 | Ost und Süd (2) |
| **Sitzen** | sitzt aufrecht am Tisch oder auf dem Stuhl, Hände an der Tischkante, ruhige Schleife; „Essen“ entsteht aus Sitzen plus Bissen-Effekt, „Zurücklehnen“ aus einer Kippung per Code | Sitzen und Essen, Zurücklehnen und Atmen, Opfer auf dem Stuhl, Schach, Jury | 4 | Südost und Nordost (2), die beiden Seiten einer Tafel |
| **Zupacken** | beugt sich, greift mit beiden Händen, spannt den Körper an, hält (Schleife) | Ziehen, Schieben, Tragen, Stemmen, Bücken, Hantieren, Kurbeln, Greifen | 7 | Ost und Süd (2) |
| Abwehr (Kann) | Arme oder Waffe hoch vor den Körper, federt ab | Block, Parade, Schild | 5 | Ost und Süd (2) |
| Klettern (Kann) | Rückenansicht, greift abwechselnd nach oben (Schleife) | Climbing, Takeshi, HYROX | 3 | Nord (1) |
| Idle (Kann) | atmet, verlagert das Gewicht (4 Bilder) | Lebendigkeit überall | 20 | Süd (1) |
| Ausdruck (Kann) | Singen, Tanzen, Verbeugen als eigene Posen | Showcase, Eiskunstlauf | 2 | Süd (je 1) |
| Reichen (Kann) | streckt die Hand aus, fängt, übergibt | Fangen, Übergabe, Abklatschen | 3 | Ost (1) |

**Bewusst nicht gebaut:** Pirouette (kostet 0 über die acht Standrichtungen), Gleiten, Schiebe- und Kurbelbewegung am Requisit, Windschatten, Taumeln, Bogen und Zauber (der persönliche `angriff` bleibt), Seil kappen (Angriff plus Requisit-Zustand).

**Offene Bauweise-Frage, die die Probe klären muss (Abschnitt 6):** Ob **eine** Zupacken-Animation sowohl waagrecht (Ziehen, Schieben) als auch senkrecht (Heben, Tragen, Stemmen) trägt. Trägt sie nicht, wird es zwei Arten (`ziehen` Ost, `heben` Süd, zusammen 3 statt 2 je Figur). Auch bei Sitzen kann die Probe zeigen, dass „Essen“ eine eigene Art braucht.

### 4.1 Rangfolge nach Nutzen je Kosten

Faustzahl, keine Messung: **Punkte = Disziplinen × Mangel des Ersatzes (1 gut, 3 falsch oder fehlt) × Sichtbarkeit (1 kurz, 3 über die ganze Disziplin) ÷ Generationen je Figur (minimal).** Sie dient nur der Reihenfolge.

| Rang | Baustein | Disziplinen | Mangel | Sichtbarkeit | Gen. je Figur | Punkte |
|---:|---|---:|---:|---:|---:|---:|
| 1 | Jubel | 20 | 2 | 1 | 1 | 40 |
| 2 | Idle (Kann) | 20 | 1 | 2 | 1 | 40 |
| 3 | Sprung | 8 | 2 | 2 | 1 | 32 |
| 4 | Schwung | 6 | 3 | 3 | 2 | 27 |
| 5 | Zusammenbrechen | 12 | 2 | 2 | 2 | 24 |
| 6 | Zupacken | 7 | 2 | 3 | 2 | 21 |
| 7 | Sitzen | 4 | 3 | 3 | 2 | 18 |
| 8 | Klettern (Kann) | 3 | 2 | 3 | 1 | 18 |
| 9 | Abwehr (Kann) | 5 | 2 | 2 | 2 | 10 |
| 10 | Reichen, Ausdruck (Kann) | 2 bis 3 | 2 | 1 | 1 | 4 bis 6 |

Zwei Anmerkungen zur Reihenfolge: **Idle** steht hoch, weil es billig ist, aber nichts ist falsch (nur starr); kein Mockup vom 15.12. verlangt es, deshalb nicht in Stufe 1. **Sitzen** steht in der Punktzahl tiefer, ist aber für Wettessen und Breaking die einzige Art, ohne die die Disziplin im Iso-Bild nicht stimmt (Pflicht-Pose im Iso-Konzept), und für zwölf Figuren über die ganze Spielzeit sichtbar. Darum kommt es trotzdem in Stufe 1.

---

## 5. Kosten

### 5.1 Grundlagen (gemessen)

- **Je Animation und Richtung 1 Generation bei 8 Bildern**, auch bei Canvas bis 112 px; alle `treffer`-Bestellungen seit dem 21.11. belegen es (`animationen-konzept-07-12.md`, Abschnitt 4.1).
- Bei 16 Bildern (Kanon) 1 bis 2 je Richtung nach Bildhöhe: bis 92 px 1, ab 96 px 2 (Messung #2237: 401 Aufträge kosteten 549, also 1,37 je Auftrag).
- **„Mindestens 8“** gilt nur, wenn alle acht Richtungen einzeln bestellt werden. Bestellt werden fünf (Süd, Ost, Nord, Nordost, Südost); Gespiegeltes ist gratis.
- **Reserve für Neugenerierung:** Fehlgriffe machten bei den Bestellungen im Dezember 12,6 % aus, mit dem Rezept vom 07.12. nur 6 % (gemessen, bei den vier Kanon-Arten). Für **neue Arten mit unerprobtem Text rechnet dieses Dokument 25 %**, für die erste Probe 50 % (geschätzt).
- Budget: Monatsbudget 5.000; laut Stand vom 07.12. waren 1.200 für GMs, Sponsoren, Items und 1.500 für Kulissen vergeben. Den heutigen Kontostand liest vor jeder Bestellung `/balance`.

### 5.2 Generationen je Figur, je Baustein

| Baustein | Minimal (Richtungen) | Iso-voll (5 Richtungen) |
|---|---|---|
| Jubel | 1 (Süd) | 2 (Süd plus eine Diagonale) |
| Sprung | 1 (Ost) | 5 |
| Schwung | 2 (Ost, Süd) | 5 |
| Zusammenbrechen | 2 | 5 |
| Sitzen | 2 (Südost, Nordost) | 5 |
| Zupacken | 2 | 5 |
| **Summe Stufe 1 (Jubel, Sprung, Schwung, Sitzen)** | **6** | **17** |
| **Summe Kern (alle sechs Bausteine)** | **10** | **27** |
| Abwehr, Klettern, Idle, Reichen, Ausdruck dazu | +2, +1, +1, +1, +3 = **18** | +5, +1, +1, +2, +3 = **39** |

Zum Vergleich der Rohwunsch-Stand: rund 40 einzelne Wünsche mit je 8 Richtungen wären 320 Generationen je Figur, über 123.000 für die 386 Figuren (knapp 25 Monatsbudgets). Genau darum fasst Abschnitt 4 zusammen.

### 5.3 Generationen nach Figurenzahl (ohne Reserve; in Klammern mit Reserve: 25 %, bei der Probe 50 %)

Figurengruppen (gemessen): Probe 3 Figuren; D-P **14**; drei Menschenkader rund **42** (je weiterem Menschenteam kommt ein Kader dazu, falls die Figuren da sind); alle Kaderfiguren **166** (Live-Abbild 15.12.); Bestand **386**.

| Paket | je Figur | Probe (3) | D-P (14) | 3 Menschenkader (42) | Kader mit Figur (166) | Bestand (386) |
|---|---:|---:|---:|---:|---:|---:|
| **Stufe 1 minimal** | 6 | 18 (27) | 84 (105) | 252 (315) | 996 (1.245) | 2.316 (2.895) |
| Stufe 1 Iso-voll | 17 | 51 (77) | 238 (298) | 714 (893) | 2.822 (3.528) | 6.562 (8.203) |
| Kern minimal | 10 | 30 (45) | 140 (175) | 420 (525) | 1.660 (2.075) | 3.860 (4.825) |
| Kern Iso-voll | 27 | 81 (122) | 378 (473) | 1.134 (1.418) | 4.482 (5.603) | 10.422 (13.028) |
| Alles aus 4 (18 / 39) | 18 | 54 (81) | 252 (315) | 756 (945) | 2.988 (3.735) | 6.948 (8.685) |

**Varianten, die den Preis senken, ohne Bausteine zu streichen:**

| Variante | Wirkung |
|---|---|
| **Nur Menschenkader zuerst** (14, später 42) | Stufe 1 minimal: **105** statt 2.895. Die eigenen Figuren sieht man am längsten; Chris' Regel „eigener Kader immer vollständig“ trägt das. KI-Figuren bleiben beim Rückfall auf das heutige Bild. |
| **Nur Kaderfiguren** (166 statt 386) | spart 57 % (220 von 386 Figuren stehen in keinem Kader und sind nicht im Einsatz) |
| **Nur 4 statt 5 Richtungen** | spart ein Fünftel bei Iso-voll; eine Diagonale fehlt, die Engine nimmt Ost gespiegelt (heutiger Rückfall) |
| **Nur Minimalrichtungen** | die Zeile „minimal“ oben; Figuren schauen in anderen Richtungen mit dem alten Bild |
| **Nur ein Teil der Körperbauten** | Zweibeiner zuerst, Vier-, Flügel- und Beinlose später (die Stilprobe vom 07.12. hatte fünf Körperbau-Fassungen); der Anteil der Zweibeiner am Bestand ist **nicht gezählt**, zuerst zählen |
| **Neue Kaderfigur bekommt die Arten gleich mit** | verhindert, dass später alles nachbestellt wird (laufende Kosten je neue Figur: Kanon 22 bis 31 plus 6) |
| **Kürzer (4 Bilder)** | kostet gleich viel (1 je Richtung), spart nichts |

### 5.4 Die Diagonalen-Lücke (keine neue Art)

Gerechnet aus den Zahlen in Abschnitt 1 und der gemessenen Bildhöhenregel: `angriff` für 214 Figuren (428 Richtungen) und `tod` für 210 (420 Richtungen), je 16 Bilder, im Mittel 1,37 je Richtung; `treffer` für 231 Figuren (462 Richtungen), je 8 Bilder, 1 je Richtung.

| Teil | Richtungen | Generationen (gerechnet) |
|---|---:|---:|
| `angriff` Nordost und Südost | 428 | rund 590 |
| `tod` Nordost und Südost | 420 | rund 575 |
| `treffer` Nordost und Südost | 462 | 462 |
| **Summe für alle 386 Figuren** | 1.310 | **rund 1.630** (mit 15 % Reserve rund 1.870) |

Für die Kaderfiguren allein ist es etwa 43 % davon (166 von 386, **geschätzt**, nicht je Figur nachgezählt), also rund 700. Das ist die Voraussetzung dafür, dass TDM, Mini-DM, Takeshi und Battlefield im Iso-Bild alle acht Richtungen auch bei Angriff, Treffer und Tod zeigen. Vorarbeit ist schon geleistet: bei 158 Figuren lagen die Diagonalen bei PixelLab bereits fertig und wurden nur geladen (#2242); ob das für die übrigen auch gilt, kostet **0 Generationen** zu prüfen (nur GET-Anfragen, wie bei der Diagonalen-Prüfung am 12.12.). **Erst prüfen, dann rechnen**, ob etwas bestellt werden muss.

---

## 6. Empfehlung Stufe 1 (vier Animationen, Probe vor Masse)

**Stufe 1: Jubel, Sprung, Schwung, Sitzen.** Warum diese vier: Jubel und Sprung sind die zwei billigsten (je 1 Generation je Figur) und tragen zusammen 20 beziehungsweise 8 Disziplinen. Schwung ersetzt die häufigste und am falschesten gezeigte Aktion in Basketball, Football, Hockey und Tennis (Axthieb als Korbwurf). Sitzen ist die Pflicht-Pose für Wettessen und Breaking und entscheidet, ob diese beiden Disziplinen im Iso-Bild überhaupt stimmen. Zusammen **6 Generationen je Figur** bei minimalen Richtungen.

**Stufe 2 (erst nach Chris' Sichtung der Stufe 1):** Zusammenbrechen und Zupacken (je 2). Beide hängen an Disziplinen, die gerade konzipiert werden (Gewichtheben, Breaking); ein zu früh bestelltes Zupacken könnte an einem anderen Format vorbeigehen. Bis dahin tragen die geneigte Standfigur und `treffer`-Sturz (Abschnitt 3).

**Ablauf mit harten Haltepunkten** (Chris 14.12.: Probe höchstens 3 bis 5 Generationen je Schritt, dann Pflicht-Halt; Skripte bestellen je Aufruf nur eine Art für eine Figur):

| Schritt | Inhalt | Generationen | Halt |
|---|---|---:|---|
| **P0 Vorarbeit** | ohne Bestellung: Diagonalen-Prüfung (Abschnitt 5.4, GET), Blickrichtungen im Feldspiel zählen (laut `animationen-konzept-07-12.md`, 6.2), Schläger und Hantel: folgt das Requisit der neuen Armbewegung oder braucht die Engine den Handpunkt je Bild? | 0 | Bericht an Chris |
| **P1 Eine Art, eine Figur** | `sitzen` an **einer** Figur (Zweibeiner, 80 px, vollständiger Bestand, etwa Sir Percival), nur eine Richtung (Südost) | **1** | PM sichtet in der Arena (Wettessen-Mockup), Text korrigieren |
| **P2 Eine Figur, alle Arten** | Jubel, Sprung, Schwung, Sitzen (restliche Richtungen) an derselben Figur | höchstens **5** | PM sichtet im Spiel; erst bei „SEHR GUT“ weiter |
| **P3 Körperbau-Probe** | dieselben vier Arten an zwei weiteren Figuren anderen Körperbaus (ein Vierbeiner oder Beinloser, ein Geflügelter; vorhandene Figuren, keine neuen) | höchstens **12** | Kontaktbogen der drei Figuren; Entscheidung, ob ein gemeinsamer Text je Körperbau trägt |
| **P4 Menschenkader** | die vier Arten für die 14 Figuren von D-P (minimale Richtungen) | rund **105** inkl. Reserve | Sichtung am Live-Abbild, Chris' Ja |
| **P5 später, nur nach Chris' Ja** | Kader der KI-Teams (166 Kaderfiguren), Stufe 2 | siehe 5.3 | eigene Freigabe |

Summe bis einschließlich P4: **rund 135 Generationen (2,7 % des Monatsbudgets).** Dazu die Einbau-Arbeit in der Engine (optionale Art mit Rückfall nach dem HYROX-Muster, reine Anzeige, Fingerabdruck bleibt) und die Skripterweiterung des Kanons (`scripts/figuren-bestelle-animationen.py`), beides ohne Generationen.

**Texte schreiben, nicht raten:** Jede Art braucht einen Text je Figur aus dem Originalbild (QS der Standfigur vor jeder Animation, Chris 07.12.). Das Rezept und die fünf Körperbau-Fassungen stehen im Konzept vom 07.12., Abschnitte 2.2 und 5. Blut und Gewalt wie dort: kein Blut in `angriff` und `treffer`.

---

## 7. Fragen an Chris

1. **Stufe 1 so?** Jubel, Sprung, Schwung, Sitzen mit der Probe aus Abschnitt 6 (zuerst eine Art, eine Figur, 1 Generation, dann Halt)? Oder lieber andere vier?
2. **Menschenkader zuerst:** beantwortet (13:01), gesetzt. Die 14 Figuren von D-P (und später Franky und Ramona) bekommen die Arten zuerst; die KI-Teams bleiben beim Rückfall, bis du die Probe gesehen hast.
3. **Diagonalen:** beantwortet (13:01): werden nachgeholt, eigener Auftrag. Eine reine Leseprüfung (0 Generationen) kann vorher klären, was bei PixelLab schon fertig liegt.
4. **Showcase und Eiskunstlauf:** Singen, Tanzen, Verbeugen und die Eislauf-Posen bleiben vorerst Stufe 2 (nicht beauftragt, Wünsche aus nur 2 Disziplinen). Richtig so?

---

**Entscheidung (laut Koordinator, 16.12.): Chris hat am 15.12. entschieden, dass die Animationen der Stufe 1 (Jubel, Sprung, Schwung, Sitzen) später kommen.** Bis dahin wird keine Figuren-Animation bestellt. Das Dokument bleibt die Grundlage für den Start.

## 8. Chris' Rückfragen vom 15.12. (13:01) und Antworten

**Entscheidungen von Chris:** Menschenkader immer zuerst (gesetzt). Die schrägen Bilder (Diagonalen) sollen nachgeholt werden, das läuft als eigener Auftrag (Abschnitt 5.4 liefert die Zahlen). Die rund 400 Spieler ohne PixelLab-Figur bleiben vorerst liegen.

### 8.1 „8 Animationen = 40 Generationen je aktivem Charakter plus Puffer?“

**Ja, korrekt**, wenn jede der acht Animationen 8 Bilder hat und alle fünf bestellten Richtungen bekommt (Süd, Ost, Nord, Nordost, Südost; die anderen drei sind gespiegelt). **40 Generationen, mit 25 % Puffer 50.**

| Gruppe | Figuren | 8 Animationen × 5 Richtungen = 40 je Figur | mit 25 % Puffer |
|---|---:|---:|---:|
| Menschenkader D-P | 14 | 560 | 700 |
| drei Menschenkader | rund 42 | 1.680 | 2.100 |
| alle Kaderfiguren (Live-Abbild) | 166 | 6.640 | 8.300 |
| alle 386 vorhandenen Figuren | 386 | 15.440 | 19.300 |

Zwei Dinge drücken die Zahl, ohne Qualität zu verlieren: Nicht jede Animation braucht fünf Richtungen (Jubel frontal 1 bis 2, Klettern nur Nord 1, Sitzen am Tisch 2). Acht Bausteine im Kern-Zuschnitt aus Abschnitt 5.2 kosten deshalb **minimal 10 bis 18, Iso-voll 27 bis 39** je Figur, nicht 40. Und was als Effekt statt als Figuren-Animation gelöst wird, kostet gar nichts je Figur (nächster Abschnitt).

### 8.2 Magie, Pfeile, Waffentypen: Figuren-Animation oder Effekt?

**Der Grundsatz:** Jede Figur hat schon einen **persönlichen Angriff** (`angriff`), erzeugt nach ihrem Originalbild, also mit ihrer eigenen Waffe oder Geste. Das Axt-Schwingen eines Orks und der Degenstich einer Fechterin sind zwei Figuren-Animationen, die es bereits gibt. Es gibt keine „Waffentyp-Animation“, die für alle gilt: Jede Animation muss je Figur bestellt werden, weil jede Figur anders aussieht. Was **für alle gleich** gilt, sind **Effekt-Sprites** (Pfeil, Feuerball, Schlagbogen, Blut), die einmal bestellt und über jede Figur gelegt werden.

| Frage | Figuren-Animation (je Figur, mal 5 Richtungen) | Effekt-Sprite (einmal für alle) |
|---|---|---|
| **Nahkampf je Waffentyp** (Axt, Schwert, Hammer, Speer, Dolch, Klauen, Fäuste …) | **0 neu.** Der vorhandene `angriff` zeigt die eigene Waffe jeder Figur. Eine zweite Angriffsart je Figur (etwa Schwert und Wurfdolch) wäre eine neue Animation: 5 je Figur, +25 %. | Schlagbogen und Einschlagfunken je Waffenart: vorhanden sind `fx_hieb`, `fx_klingen`, `fx_funken`, `fx_spritzer`. Für Wucht (Hammer, Keule) und Stich (Speer, Dolch) je ein Bild nachbestellen, geschätzt **8 bis 12 Generationen** für alle Waffen zusammen. |
| **Pfeile, Bolzen, Kugeln** | **0 neu** für die 42 Fernkampf-Figuren (10 Bogen, 23 Schusswaffe, 9 Kanone; je nach Richtung zeigen sie ihren Angriff mit der Waffe). Nur wenn die Probe zeigt, dass der Angriff nicht als „Schuss“ gelesen wird: eine Art „Anlegen und Schießen“, 5 je Figur (42 Figuren = 210, +25 % = 263 für alle; für den Menschenkader nur die Fernkämpfer darin). | Geschoss und Einschlag: `fx_pfeil` ist da. Dazu Armbrust-Bolzen, Kugel (Schusswaffe), Kanonenkugel: **3 bis 6 Generationen** (geschätzt). |
| **Magie je Element** (Feuer, Eis, Blitz, Gift, Schatten, Licht, Arkan) | **Ohne neue Art 0:** Die Magier (205 Figuren mit Rolle Magie, 203 mit Waffe Zauber) haben ihren persönlichen Zauber-`angriff`. Bei Bedarf **eine** gemeinsame Geste „Zauber wirken“, nicht sieben: 5 je Zauberer (205 Figuren = 1.025 + 25 %), das Element kommt aus dem Effekt. **Sieben Element-Animationen je Zauberer wären 35 je Figur, über 7.000 für die 205 Zauberer**, und wären der teuerste Weg. | **Sieben Geschosse und sieben Einschläge**, einmal für alle: **15 bis 20 Generationen** (`kampfsystem-leicht-15-12.md`, Abschnitt 8; Stilprobe zuerst ein einziger Feuerblitz, höchstens 3 Generationen). Vorhanden: `fx_lavakugel` (Feuer), `fx_zauberkugel` (Arkan), `fx_zauberkreis`, `fx_heilstrahl`, `fx_heilpuls`, `fx_schutzbogen`. Es fehlen vor allem Eis, Blitz, Gift, Schatten, Licht und alle Einschläge. |
| **Blut, Staub, Splitter** | 0 | 14 Blut-Bilder und `fx_funken`, `fx_bodenstaub`, `fx_eisstaub` sind vorhanden; Lücken erst bei Bedarf. |

**Die Waffenverteilung** (gemessen, `kampfrollen.json`, 787 Figuren): Zauber 203, Fäuste 126, Klauen 111, Schwert 95, Stab 56, Dolch 47, Axt 28, Speer 26, Schusswaffe 23, Keule 21, Hammer 15, Instrument 10, Bogen 10, Kanone 9, Sense 3, Schild 2, Peitsche 2. 465 der 787 schlagen mit Fäusten, Klauen, Schwert oder Stab, also mit einer Bewegung, die der vorhandene Angriff gut zeigt.

### 8.3 Reicht der vorhandene Angriff plus Effekte, und was ist am besten?

**Der vorhandene Angriff bleibt und reicht als Grundlage. Er wird nicht ersetzt**, denn er ist der Teil, der jeder Figur ihren Charakter gibt (Chris 07.12.). Neu kommen nur Effekte dazu, damit man sieht, **wer wen womit trifft** (Geschoss, Einschlag, Element, Blut). Das ist die Chris-Regel „jede gerechnete Aktion ist sichtbar“ und kostet keine Figuren-Animation.

Rangfolge nach Preis und Leistung:

| Rang | Maßnahme | Kosten | Wirkung |
|---:|---|---|---|
| 1 | **Effekt-Paket einmal für alle:** sieben Element-Geschosse und -Einschläge, Pfeil/Bolzen/Kugel, Wucht- und Stich-Bogen | rund **30 bis 40 Generationen insgesamt** (geschätzt), unabhängig von der Figurenzahl | Jede Aktion aller 787 Figuren wird lesbar, jedes Element sichtbar |
| 2 | **Bausteine Jubel und Sprung** (Abschnitt 6) | 1 Generation je Figur und Richtung | 20 und 8 Disziplinen |
| 3 | **Schwung und Sitzen** | je 2 Generationen je Figur | Feldspiele, Wettessen, Breaking |
| 4 | Zusammenbrechen, Zupacken | je 2 je Figur | Hinfall, Gewichtheben |
| 5 | Eine gemeinsame Geste „Zauber wirken“ oder „Anlegen und Schießen“ | 5 je Figur | nur, wenn der persönliche Angriff die Rolle nicht trägt; **erst nach Probe, zuerst für Menschenkader** |
| zuletzt | Waffentyp- oder Element-Varianten je Figur | 5 bis 35 je Figur | schlechtestes Verhältnis: jede Variante kostet je Figur |

**Stand 15.12. 14:26 (Chris): „effekt paket ist freigegeben“.** Das Effekt-Paket baut der Thread „Effekt-Paket für Geschosse und Blut bauen“ (Feuerblitz-Probe dort gemacht und gesichtet, 2 Generationen); hier wird nichts bestellt.

**Empfehlung:** Zuerst das Effekt-Paket (Probe: ein Feuerblitz, höchstens 3 Generationen, dann Halt), parallel die Stufe 1 aus Abschnitt 6. Ob Magier und Schützen eine eigene Geste brauchen, entscheidet die Sichtung der Effekte am Angriff der Menschenkader-Figuren, nicht vorher. Das Effekt-Paket ist VFX und damit frei bestellbar (`docs/regeln/pixellab.md`); die Figuren-Animationen bleiben gesperrt, bis Chris einen Fall freigibt.

---

## 9. Verbrauch dieses Threads

Doku, kein Code, keine Bestellung, keine Subagenten. Grobe Selbstschätzung: etwa 4 bis 5 Mio. Tokens, **100 % Sonnet**. Selbstschätzungen liegen erfahrungsgemäß 5- bis 10-fach zu tief; die echte Zahl steht in der App.
