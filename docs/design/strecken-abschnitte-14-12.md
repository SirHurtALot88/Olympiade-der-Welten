# Größere Strecken mit Abschnitten (Konzept, 14.12.)

Stand: Konzept und Mockup. **Nichts davon ist gebaut, nichts gemessen, nichts bestellt.** Die Eignungsmatrix bleibt unangetastet.

**Entschieden (Chris, 14.12. abends): Variante B „Große Rundfahrt“, 6:22.** Die Rundfahrt darf damit bis 6:30 dauern (Abschnitt 10).

Mockup: `public/mockups/strecken-abschnitte-14-12.html` (Bedienung in Abschnitt 14).

## 0. Kurzfassung

- **Ja, die Karten lassen sich einfach größer machen.** Die Strecke kommt schon heute aus einem Generator. Vorschlag: Karte von 64 × 48 auf 104 × 72 Felder, der Weg wird damit etwa 2,3-mal so lang.
- **Eine Etappe besteht aus 12 bis 16 Abschnitten** (im Mockup 12 und 14). Jeder Abschnitt hat einen Untergrund, eine Breite und eine Höhe. Die Eis-Etappe ist damit etwa zur Hälfte geräumter Weg, zu einem Drittel Schnee und nur zu 15 % Eis. Die Kopfstein-Etappe hat drei Pflaster-Stücke, zusammen 35 %.
- **Breite in Spuren.** Start und Ziel sind 6 Spuren breit, normal sind 3, Überholstellen 4 bis 5, Engstellen 2, ein Nadelöhr (schmale Brücke) 1.
- **An Engstellen zählt die Körpergröße.** Vorbei kommt nur, wer neben den Vordermann passt. Hinter dem Lavagolem passt in der Engstelle niemand vorbei. Wer trotzdem will, muss tackeln, und ein kleiner Läufer hat gegen einen großen fast keine Chance (5 %).
- **Auf Eis kann man ausrutschen**, wenn man schneller läuft, als die eigene Fahrsicherheit trägt.
- **Startaufstellung 6 nebeneinander, 2 Reihen.** Jedes Team hat 3 vorn und 3 dahinter. Der Platz kommt aus dem Slot der Aufstellung, und der Slot trägt eine Rolle (Slot 1 ist der Kapitän).
- **Start und Ziel als Baukasten** für alle Renndisziplinen, auch Takeshi: ein breites Tor je Gebiet, das sich auf 2 bis 8 Spuren ziehen lässt. Asset-Liste mit Maßen in Abschnitt 9.
- **Spieldauer entschieden:** Die Bibel verlangt 3 bis 5 Minuten. Chris hat aus drei Varianten die **Variante B (6:22)** gewählt, die Rundfahrt bekommt eine Ausnahme bis 6:30 (Abschnitt 10).

## 1. Was Chris gesagt hat (14.12.)

1. Die Welten sehen gut aus, aber man hat zu wenig davon. 1 Minute je Etappe ist zu knapp, Ausdauer soll Zeit haben zu wirken. Karten größer, mit mehr Bergen, Tälern, flachen Stücken und Überholmöglichkeiten.
2. Verschiedene Untergründe innerhalb einer Etappe, die sich auswirken. Eiswelt: geräumte Strecke, Schnee, etwas Eis mit Ausrutschen. Eine Kopfstein-Etappe ist nicht zu 100 % Kopfstein.
3. Start breiter, 12 Leute passen hin, 6 nebeneinander, danach verengt es sich.
4. Schmale Abschnitte mit 1 oder 2 nebeneinander. Überholen dort nur mit Tackle. Manche tackeln, manche laufen hinterher. Ein kleiner schneller Knirps quetscht sich nicht am Lavagolem vorbei.
5. Staffel soll nicht immer das Oval sein, interessantere Rundkurse.
6. Nachtrag: je Team 3 in der ersten und 3 in der zweiten Reihe, abhängig von der Aufstellung. Slots können Rollen tragen (Kapitän, Helfer, Sprinter). Auch im Time Trial.
7. Nachtrag: Start und Ziel breiter, Torbögen für bis zu 6 nebeneinander. Solche Assets braucht später auch Takeshi (4 Teams, Gruppenstarts).

## 2. Kann man die Karten einfach größer machen?

Ja. Der Weg wird schon heute aus der Saat des Spiels erzeugt. Für größere Karten braucht der Generator nur mehr Kehren und eine größere Fläche.

| | Heute | Vorschlag |
|---|---|---|
| Karte | 64 × 48 Felder | 104 × 72 Felder |
| Weglänge | etwa 200 bis 230 Felder | etwa 470 bis 500 Felder |
| Kehren | 4 Reihen | 5 Reihen |
| Abschnitte | 1 Untergrund je Etappe | 12 bis 16 Abschnitte |
| Berge je Etappe | 1 bis 2 | 3 bis 4 Anstiege, 2 bis 3 Abfahrten, dazwischen Flachstücke |

**Dauer hängt an zwei Stellschrauben:** der Weglänge und dem Lauftempo im Bild. Im Mockup laufen die Figuren mit etwa 4,3 Feldern je Sekunde durchs Bild, im Spiel sind es heute geschätzt 2,7 (geschätzt, nicht gemessen).

| Karte | Weg | Dauer bei heutigem Bildtempo | Dauer bei Mockup-Tempo |
|---|---|---|---|
| heute 64 × 48 | etwa 226 Felder | 1:25 | 0:53 |
| mittel 84 × 60 | etwa 330 Felder | 2:02 | 1:17 |
| groß 104 × 72 | etwa 490 Felder | 3:00 | 1:55 |

Das ist keine Zeitlupe und kein Zeitraffer, die Figuren laufen einfach eine längere Strecke zügiger. Ob das Tempo im Mockup gut aussieht, ist eine Geschmacksfrage an Chris (Frage 2). Falls nicht: mittlere Karte bei heutigem Tempo ergibt dieselben knapp zwei Minuten, dann mit 8 bis 10 Abschnitten.

Im Mockup (Schau-Rechnung, nicht die Engine): Eis-Etappe Sieger 1:52, Letzter 2:09. Kopfstein-Etappe Sieger 1:53, Letzter 2:00.

**Für die gewählte Variante B (Feld-Etappen 2:30 und 2:40)** gibt es zwei Wege:

| Weg | Karte | Bildtempo | Etappe |
|---|---|---|---|
| **ruhiger laufen (Empfehlung)** | 104 × 72, etwa 490 Felder | etwa 3,2 Felder je Sekunde, zwischen heute und Mockup | 2:30 |
| noch größere Karte | etwa 120 × 84, etwa 650 Felder | wie im Mockup, 4,3 | 2:30 |

Empfehlung: dieselbe Karte wie im Mockup, die Figuren laufen etwas ruhiger. Das ist weniger zu malen, und die Engstellen und Untergründe bleiben länger im Bild. Die Königsetappe (2:40) bekommt einen Anstieg mehr. Das Mockup läuft weiter mit dem schnelleren Tempo, dort dauert eine Etappe deshalb knapp zwei Minuten.

## 3. Abschnitte: der Baukasten

Ein Abschnitt ist ein Stück Weg mit vier Eigenschaften: **Untergrund, Breite, Höhe, Art** (Verengung, Überholstelle, Engstelle, Nadelöhr, Ziel). Die Etappe heißt weiter nach ihrem prägenden Untergrund, aber der macht nur einen Teil aus.

### Untergründe und ihre Wirkung (Vorschlagswerte)

| Untergrund | Tempo | Kraft | Windschatten | Besonderes | Stark ist, wer |
|---|---|---|---|---|---|
| Geräumter Weg, Asche | voll | normal | 100 % | nichts | Renntempo hat |
| Schnee | bis −14 % | × 1,2 | 80 % | in der Spur des Vordermanns nur halbe Bremse | durchhält (Stamina, Torment) |
| Eis | +3 % | normal | 100 % | Ausrutschen möglich (Abschnitt 6) | sicher läuft (Dexterity, Awareness) |
| Kopfstein | bis −17 % | × 1,15 | 70 % | rüttelt das Feld auseinander | sicher läuft (Dexterity) |

„Bis −14 %“ heißt: Wer die passende Fähigkeit voll hat, verliert nichts, wer sie gar nicht hat, verliert den vollen Wert.

Je Gebiet drei Untergründe (ein fester, zwei besondere):

| Gebiet | fest | besonders 1 | besonders 2 |
|---|---|---|---|
| Frostpass | geräumter Weg | Schnee | Eis |
| Höllenschlund | Aschenweg | Kopfstein (Knochenpflaster) | Glut (kostet Kraft, später) |
| Wüstenpfad | Lehm | Tiefsand (wie Schnee) | Geröll (wie Kopfstein) |
| Moorwald | Bohlenweg | Waldboden | Schlamm (wie Schnee, rutschig) |

### Regeln für den Generator

- 12 bis 16 Abschnitte je Feld-Etappe (Zeitfahr-Etappe 6 bis 8), jeder 4 bis 14 % der Länge (etwa 75 bis 260 m).
- Der prägende Untergrund kommt in 2 bis 4 getrennten Stücken und macht zusammen 30 bis 50 % aus.
- Eis höchstens 15 %, nie in einer Engstelle, nie im Nadelöhr, nie auf der Zielgeraden.
- Fester Weg mindestens 40 %, immer am Start und im Ziel.
- Höchstens 2 Engstellen und 1 Nadelöhr je Feld-Etappe (im Mockup 1 und 1), zusammen höchstens 12 % der Länge. **Nach jeder Engstelle folgt eine Überholstelle**, mindestens anderthalbmal so lang.
- Anstiege führen von der Kamera weg nach hinten (Lehre aus der Rundfahrt), damit ein Berg wie ein Berg aussieht.
- Der Übergang zwischen zwei Untergründen ist gemalt und weich, kein Schnitt, kein Gitter.

Beispiel aus dem Mockup, Eis-Etappe „Eisrinne“ (Frostpass, 1861 m): Startfeld, geräumte Gerade, Schneefeld, **Hohlweg am Vorberg (Engstelle)**, verschneite Kuppe, Abfahrt ins Tal (Überholstelle), gefrorener See (Eis), Schneehang, **Gletscherbrücke (Nadelöhr)**, Überholgerade, vereiste Abfahrt, Schlussanstieg im Schnee, Passstraße, Zielgerade. Anteile: geräumt 52 %, Schnee 34 %, Eis 15 %.

## 4. Breite: Spuren

Eine Spur ist der Platz für einen mittelgroßen Läufer (1,25 Felder).

| Art | Spuren | Wofür |
|---|---|---|
| Startfeld, Zielgerade | 6 | Aufstellung 6 × 2, Sprint |
| Überholstelle | 4 bis 5 | der Stau löst sich auf |
| normal | 3 | Feld läuft in Zweier- und Dreierreihen |
| Engstelle | 2 | ein Großer füllt sie fast allein |
| Nadelöhr | 1 | niemand kommt vorbei |

**Startfeld und Verengung:** Das Startfeld ist 6 Spuren breit und etwa 5 % der Strecke lang. Auf den ersten 60 bis 90 m läuft es gleichmäßig von beiden Seiten auf 3 Spuren zusammen (Trichter in der Mitte, damit keine Seite einen Vorteil hat). Wer vorn steht, ist zuerst durch. Der Vorteil der ersten Reihe liegt bei etwa 0,4 s.

## 5. Engstellen: Wer kommt vorbei?

### Statur

Jede Figur bekommt eine feste Statur aus der Größe ihres Bildes. Das ist kein neuer Wert in der Matrix und kein Attribut, sondern nur der Platz, den die Figur im Bild ohnehin einnimmt.

| Statur | Platzbedarf | Beispiele |
|---|---|---|
| klein | 0,8 Spuren | Katniss, Diana, Akali |
| mittel | 1,0 | die meisten |
| groß | 1,5 | Lavagolem, Greybeard |
| riesig | 2,0 | die Riesen |

### Die Regel

**Vorbei kommt, wer neben den Vordermann passt:** Wegbreite minus Platz des Vordermanns muss mindestens der eigene Platzbedarf sein.

| Weg | Vordermann | frei | Wer passt vorbei |
|---|---|---|---|
| Engstelle (2) | Lavagolem (1,5) | 0,5 | niemand |
| Engstelle (2) | mittel (1,0) | 1,0 | klein und mittel |
| normal (3) | Lavagolem (1,5) | 1,5 | alle außer Riesen |
| normal (3) | zwei Mittlere nebeneinander (2,0) | 1,0 | klein und mittel |
| Nadelöhr (1) | egal | 0 | niemand |

Wer nicht vorbeipasst, hat zwei Möglichkeiten: **dahinter bleiben** (und im Windschatten Kraft sparen) oder **tackeln**. Was ein Läufer tut, hängt von seiner Art ab (Angreifer und Risikofreudige tackeln eher, Helfer und Kapitäne warten eher).

### Tackle an der Engstelle

- Nur gegen Gegner, nie gegen Teamkollegen.
- Nur bei echter Nähe (höchstens 1,4 m, wie die bestehende Regel) und erst, wenn man mindestens 1,1 s hinter dem Vordermann festhängt.
- Chance = 30 % + 13 Punkte je Statur-Stufe Unterschied + 25 Punkte mal Kraft-Unterschied, mindestens 5 %, höchstens 75 %.

| Angreifer gegen Vordermann | Chance (gleiche Kraft) |
|---|---|
| klein gegen groß | 5 % |
| mittel gegen groß | 17 % |
| gleich groß | 30 % |
| mittel gegen klein | 43 % |
| groß gegen klein | 56 % |

- **Gelingt** der Tackle: Der Angreifer ist vorbei, der Vordermann taumelt etwa 0,6 s.
- **Misslingt** er: Der Angreifer prallt sichtbar ab, verliert etwa 0,7 s und etwas Kraft, danach Pause von einigen Sekunden.

Zielgröße: **2 bis 5 Tackle-Versuche je Etappe** (bei den längeren Etappen der Variante B bis 6), alle an Engstelle oder Nadelöhr. Im Mockup sind es 9, das ist zu viel und wird beim Bau über längere Pausen gesenkt.

Das ändert Chris' Linie vom 14.12. mittags („keine Kontakte erzwingen“) nicht: Es wird nichts erzwungen. Die Nähe entsteht von selbst, weil der Weg schmal ist.

## 6. Eis: Ausrutschen

- Jeder Läufer hat auf Eis ein sicheres Tempo: Dauertempo mal (0,90 + 0,13 mal Fahrsicherheit). Wer sehr sicher läuft, darf Vollgas geben, ein Unsicherer muss auf 90 % zurück oder riskiert etwas.
- Grundrisiko 0,6 % je Sekunde. Je 10 % über dem sicheren Tempo kommen 3,2 Punkte je Sekunde dazu.
- 30 % der Ausrutscher sind ein Sturz (1,6 s liegen), der Rest ein Taumeln (0,7 s).
- Erwartung bei 15 % Eis: 1 bis 3 Ausrutscher je Etappe mit 12 Läufern. Im Mockup: 2.
- Ein Sturz reißt in der ersten Fassung niemanden mit.

Fahrsicherheit kommt aus Dexterity und Awareness, die im Zeitfahren zusammen 37 % der Matrix ausmachen. Das Eis belohnt also, was die Matrix ohnehin belohnt.

## 7. Ausdauer bekommt Zeit

Jeder Läufer hat einen Kraftvorrat. Wer über seinem Dauertempo läuft oder im Wind führt, verbraucht ihn, wer im Windschatten läuft, schont ihn. Wer 5 % über seinem Dauertempo läuft, ist nach etwa 50 bis 80 s leer. In einer Etappe von 85 s merkt man das kaum. Bei zwei bis zweieinhalb Minuten entscheidet es das Finale: Im Mockup sind auf dem Schlussanstieg drei Läufer leer, die lange im Wind waren, und die Helfer aus dem Feld kommen frisch an.

Achtung für die Abnahme: Längere Etappen verschieben das Gewicht Richtung Stamina (Matrix 15 %). Ob das Budget hält, zeigt erst die Messung. Der Hebel dafür ist die Größe des Kraftvorrats.

## 8. Startaufstellung und Slot-Rollen

### Aufstellung

Beide Teams stehen nebeneinander, Heim auf den Spuren 1 bis 3, Gast auf 4 bis 6. Je Team 3 vorn, 3 dahinter. **Der Startplatz kommt aus dem Slot der Aufstellung.**

| Slot | Rolle | Startplatz | Was die Rolle im Rennen tut |
|---|---|---|---|
| 1 | Kapitän | vorn Mitte | läuft geschützt, das Team arbeitet für ihn |
| 2 | Sprinter | vorn außen | spart Kraft, kommt auf der Zielgeraden |
| 3 | Angreifer | vorn innen, neben dem Gegner | geht früh ins Risiko, tackelt eher |
| 4 | Edelhelfer | hinten, hinter dem Kapitän | bleibt bis zum letzten Anstieg beim Kapitän |
| 5 und 6 | Helfer | hinten außen und innen | führen früh im Wind, halten das Feld zusammen |

- **Rollen sind Verhalten, keine Bonuswerte.** Kein Slot macht jemanden schneller. Wie gut jemand eine Rolle ausfüllt, kommt aus seinen eigenen Werten. Damit bleibt die Matrix unberührt.
- **Slot 1 ist der Kapitän.** Die automatische Aufstellung und die KI setzen wie bisher den Spieler mit den besten Tageschancen auf Slot 1. Das passt zu Chris' Antwort vom 14.12. („der Kapitän bestimmt das Spiel“). Ein Mensch kann das umstellen.
- In der Aufstellung steht neben jedem Slot die Rolle und ein Hinweis, ob der Spieler dazu passt (Etikett aus den Fahrertypen der Rundfahrt: Sprinter, Kletterer, Helfer und so weiter).
- **Solo-Modus:** Slots bestimmen nur den Startplatz, keine Teamtaktik. **Team-Modus:** Slots bestimmen Startplatz und Rolle.

### Zeitfahr-Etappe (Time Trial)

Einzelstart bleibt. Die Reihenfolge kommt aus den Slots: Slot 6 startet zuerst, Slot 1 zuletzt, Heim und Gast abwechselnd. Der Kapitän läuft also am Schluss, wie im echten Zeitfahren der Beste. Gestartet wird durch dasselbe breite Tor, die nächsten zwei warten sichtbar im Startfeld. Die Zeitfahr-Etappe bekommt Abschnitte und Untergründe, aber kein Nadelöhr.

## 9. Start und Ziel als Baukasten für alle Renndisziplinen

**Idee:** Je Gebiet wird EIN breites Tor bestellt. Das Bauskript schneidet es in linken Pfeiler, rechten Pfeiler und ein wiederholbares Mittelstück. Daraus entstehen Tore für 2, 3, 4, 6 und 8 Spuren. Die Schrift (START, ZIEL, WECHSEL) und die Teamfarbe malt das Spiel auf das Tuch.

| Disziplin | Start | Ziel |
|---|---|---|
| Rundfahrt, Feld-Etappe | 6 breit, 2 Reihen | 6 breit |
| Rundfahrt, Zeitfahr-Etappe | Einzelstart durchs breite Tor | 6 breit |
| Staffel | 2 bis 6 breit, dazu Wechselzone | dasselbe Tor |
| Takeshi (4 Teams) | 2 bis 8 breit, 1 bis 4 Reihen, auch zwei Tore nebeneinander für Gruppen | je nach Hindernis-Ziel |

Wie Takeshi genau startet, entscheidet der Takeshi-Auftrag. Der Baukasten deckt 2 bis 8 nebeneinander und 1 bis 4 Reihen ab.

### Asset-Liste (später zu bestellen, jetzt nichts bestellt)

Alle Teile isometrisch wie die Welt, freigestellt, ohne Sockel oder Platte, passend zum gemalten Boden.

| Nr. | Teil | Maß (Bildpunkte) | Stück je Gebiet | Hinweis |
|---|---|---|---|---|
| 1 | Breites Tor | etwa 320 × 300 | 1 | Durchfahrt 6 Spuren (etwa 216 breit in der Schräge), mindestens 165 hoch, damit auch Riesen durchpassen; Tuch ohne Schrift |
| 2 | Start- und Ziellinie als Bodenstreifen | 384 × 96 | 1 | nahtlos zu verbreitern |
| 3 | Absperrung für den Trichter | 64 × 48 | 2 (links, rechts schräg) | niedrig, verdeckt keine Figur |
| 4 | Kleine Tribüne | 128 × 96 | 1 | Zuschauer gibt es schon |
| 5 | Felsentor für die Engstelle, hoch | 96 × 128 | 2 | nur an der hinteren Wegkante |
| 6 | Felsentor, flach | 96 × 64 | 2 | für die vordere Wegkante, damit Figuren sichtbar bleiben |
| 7 | Schmale Brücke: Brückenkopf und Mittelstück | 96 × 64 | 2 | 1 Spur breit |
| 8 | Belag-Streifen | 384 × 96 | 3 | nahtlos, ausdrücklich „kein Gitter, keine Platten“ |
| 9 | Team-Wimpel, einfärbbar | 32 × 48 | 1 (für alle Gebiete) | am Startplatz |
| – | Abschnitts-Tafel | vorhanden | – | aus dem Tafel-PR |

Umfang: etwa 12 Bilder je Gebiet, bei vier Gebieten rund 45 bis 50 Generationen. **Probe vor Masse:** zuerst nur Frostpass mit Tor, einem Felsentor und einem Belag-Streifen (3 bis 5 Generationen), dann Halt und Sichtung durch den PM.

Die Startplätze (6 × 2 Felder in Teamfarbe) malt das Spiel selbst auf den Boden, dafür braucht es kein Asset.

## 10. Der Konflikt mit der Spieldauer

Die Bibel verlangt 3 bis 5 Minuten je Disziplin. Die Rundfahrt liegt heute bei etwa 4:55. Längere Etappen passen nur hinein, wenn etwas anderes kürzer wird. Drei Wege:

| | Zeitfahren | Feld-Etappen | Summe | Bibel |
|---|---|---|---|---|
| Heute | 1:25 | 2 × 1:25 | etwa 4:55 | hält |
| **A „Im Rahmen“** | Prolog 0:50 | 2 × 1:55 | **4:52** | hält |
| B „Große Rundfahrt“ | 1:00 | 2:30 und 2:40 | 6:22 | braucht Ausnahme bis 6:30 |
| C „Zwei große Etappen“ | 1:00 | 1 × 3:30 | 4:36 | hält, bricht aber „immer drei Etappen“ |

(Summen mit zwei Tafeln zu je 6 s.)

**Entscheidung (Chris, 14.12., Entscheidungskarte): Variante B „Große Rundfahrt“.** Meine Empfehlung war A, Chris will die längere Fassung.

Was daraus folgt:
- Zeitfahr-Etappe 1:00, Feld-Etappe 2:30, Königsetappe 2:40, dazu zwei Tafeln zu je 6 s, zusammen 6:22.
- **Ausnahme von der 5-Minuten-Regel nur für die Rundfahrt, Obergrenze 6:30.** Alle anderen Disziplinen bleiben bei 3 bis 5 Minuten. Die Ausnahme steht mit Datum in `docs/regeln/abnahme-arena.md` (Abschnitt Spieldauer) und gilt erst, wenn die größeren Strecken mit Stempel gebaut sind.
- Die Bibel sagt dazu: Chris spult bei Bedarf schneller. Das Abspieltempo bleibt natürlich, keine Zeitlupe.
- Die Dauer-Messung der Abnahme prüft die Rundfahrt dann gegen 5:30 bis 6:30 statt 3 bis 5 Minuten.
- Mehr Länge heißt mehr Gewicht für Ausdauer. Das Matrix-Budget (Stamina 15 %) wird in der Abnahme besonders geprüft, Hebel ist der Kraftvorrat (Abschnitt 7).

## 11. Wertung, Stempel, Risiken

- **Neuer Stempel** `streckenAbschnitte` (aus oder an), Rückweg `OLY_STRECKEN_ABSCHNITTE=aus`, Notbremse `aus-sofort`, eigene Schutzsumme. Er wirkt nur zusammen mit dem Stempel der Rundfahrt. Solange er aus ist, bleibt der Fingerabdruck gleich.
- **Matrix unangetastet.** Untergrund, Eis und Ausdauer greifen auf Werte zu, die die Matrix fürs Zeitfahren ohnehin gewichtet (Dexterity 25, Speed 22, Intelligence 18, Stamina 15, Awareness 12).
- **Risiko Engstelle:** Power hat im Zeitfahren nur 5 % Gewicht, Torment 3 %. Engstellen dürfen das Ergebnis deshalb nur wenig bewegen. Darum: höchstens 12 % der Strecke schmal, danach immer eine Überholstelle, 2 bis 5 Tackle-Versuche je Etappe.
- **Risiko Rangtreue:** Ein langsamer Großer kann Schnellere aufhalten. Das ist gewollt, darf die Abnahmezahl aber nicht unter die Schranke drücken. Stellschrauben: Länge der Engstellen und Länge der Überholstellen danach.
- **Statur** ist eine feste Tabelle je Figur, kein Attribut und kein Trainingswert.
- **Gemessen wird erst nach Chris' Ja**, und zuerst mit einem Rechenmodell, nicht mit Saisonläufen.

## 12. Alles Gerechnete ist im Bild

| Gerechnet | Im Bild |
|---|---|
| Untergrund wirkt | gemalter Belag, Tafel am Abschnittsbeginn, Zeile „Abschnitt x von n“ mit Erklärung, Farbband im Höhenprofil |
| Wegbreite | der Weg ist sichtbar schmaler, Felsen an beiden Kanten, Breitenband im Profil (orange = Engstelle) |
| kein Platz zum Überholen | Läufer hängt sichtbar direkt hinter dem Vordermann, Karte zeigt „kein Platz hinter GOL“ |
| Tackle gelingt oder misslingt | beide Figuren direkt nebeneinander, Stoß, Taumeln oder Abprall, Einblender mit Chance, Kamera hält drauf |
| Ausrutscher | Rutschspur, Figur taumelt oder liegt, Einblender |
| Kraft leer | Kraftbalken in der Karte, Einblender, Figur wird sichtbar langsamer |
| Startplatz aus Slot | Startfelder in Teamfarbe am Boden, Rolle und Slot am Namen |

Kontakt-Check der Bibel: Kontakt nur bei echter Nähe (ja, höchstens 1,4 m, entsteht aus der Strecke), Akteur und Ziel zusammen im Bild (ja, Regie zoomt auf beide), Ursache verständlich (ja, Statur und Chance im Einblender), Dauer: 6:22 mit der von Chris entschiedenen Ausnahme bis 6:30 für die Rundfahrt.

## 13. Ausblick: Staffel-Rundkurse und Kampfarenen

**Staffel:** Derselbe Generator kann den Weg zu einer Runde schließen. Dann sind statt des Ovals möglich: eine Acht mit Brücke, eine Niere mit einer Engstelle, ein Stadtkurs mit engen Kehren, Berg und Tal mit einem Anstieg je Runde. Die Wechselzone ist einfach ein breiter Abschnitt vor dem Start-und-Ziel-Tor. Abschnitte, Spuren und Statur gelten genauso: Wer in der Engstelle den Stab übernimmt, hat ein Problem. Für die Staffel reicht eine kleinere Karte, weil die Runde mehrfach gelaufen wird.

**Kampfarenen:** Dort wird meist an einer Stelle gekämpft, eine größere Karte bringt wenig. Dynamik entsteht dort eher über Rollen-Positionen und benutzbare Hindernisse (läuft im TDM-Plan). Die Idee „Engstelle, an der Größe zählt“ lässt sich später als Tor oder Brücke in einer Arena wiederverwenden.

## 14. Das Mockup

Datei `public/mockups/strecken-abschnitte-14-12.html`, läuft ohne Server-Daten.

- Oben: Etappe wählen (Frostpass Eis-Etappe, Höllenschlund Kopfstein-Etappe), Karte „wie heute“ oder „größer mit Abschnitten“, „andere Strecke würfeln“.
- Springen: Aufstellung, Verengung, Engstelle, Tackle, Eis bzw. Kopfstein, Nadelöhr, Ziel.
- Leertaste Pause, Tab Tabelle „Aufstellung und Bilanz“, K Regie an oder aus, D Tafel mit den Dauer-Varianten. Klick auf einen Läufer: Kamera folgt. Klick in die Abschnitts-Leiste: dorthin springen.
- Adresse mit `?etappe=1|2`, `&welt=heute`, `&saat=<Zahl>`, `&szene=start|verengung|engstelle|tackle|belag|nadel|ziel`, `&pause=1`.

**Ehrlich dazu:**
- Das ist eine Schau-Rechnung, nicht die Engine. Die Zahlen zeigen die Richtung, sie sind keine Messung.
- Platzhalter: Das breite Tor ist aus zwei vorhandenen Pfeilern und einem gezeichneten Tuch gebaut. Schnee und Eis auf dem Weg sind per Programm gemalt. Die echten Teile stehen in der Asset-Liste.
- An der Engstelle verdecken hohe Felsen an der vorderen Kante manchmal eine Figur. Deshalb steht in der Liste ein flaches Felsentor für vorn.
- Im Mockup wird zu oft getackelt (9 Versuche statt 2 bis 5).

Bilder aus dem Mockup: `/mnt/project-files/strecken-abschnitte/` (Start 6 breit, Verengung, Engstelle mit Tackle, Eis und Schnee, Nadelöhr, Ziel, Höllenschlund, Dauer-Varianten, Tabelle).

## 15. Bau in Scheiben (erst nach Chris' Ja)

Eine Arena, ein Thread: Diese Scheiben kommen nach den laufenden Rundfahrt-Schritten (Feld und Windschatten, Angriffe und Typen) und jeweils als eigener kleiner PR.

1. Generator größer, Abschnitte nur als Bild und Anzeige (Stempel aus, Wertung unverändert).
2. Untergrund wirkt (Tempo, Kraft, Windschatten-Anteil), mit Stempel.
3. Spuren und Breite, Startfeld 6 × 2, Startplatz aus dem Slot.
4. Engstelle und Nadelöhr: Vorbeikommen nach Statur, Tackle-Regel, alles sichtbar.
5. Eis: Ausrutschen sichtbar.
6. Assets: Probe Frostpass, Sichtung, dann die anderen Gebiete.
7. Slot-Rollen in der Aufstellung und im Verhalten (zusammen mit Angriffe, Typen, Kapitän).
8. Abnahme. Messung nur nach Chris' Ja.

## 16. Fragen an Chris

1. **Dauer:** entschieden am 14.12., **Variante B** (6:22, Ausnahme bis 6:30).
2. **Lauftempo und Karte für Variante B:** dieselbe Karte wie im Mockup, die Figuren laufen etwas ruhiger als dort (zwischen heute und Mockup)? Empfehlung: **ja**. Die andere Möglichkeit ist eine noch größere Karte bei Mockup-Tempo.
3. **Engstellen:** 1 bis 2 Engstellen und 1 Nadelöhr je Etappe, 2 bis 6 Tackle-Versuche, klein gegen groß fast chancenlos. Passt das? Empfehlung: **ja**.
4. **Statur** in vier Klassen aus der Bildgröße der Figur (klein, mittel, groß, riesig)? Empfehlung: **ja**.
5. **Slot-Rollen:** Slot 1 Kapitän, 2 Sprinter, 3 Angreifer, 4 Edelhelfer, 5 und 6 Helfer. Rollen sind nur Verhalten, kein Bonus, und gelten nur im Team-Modus. Passt das? Empfehlung: **ja**.
6. **Eis:** 1 bis 3 Ausrutscher je Etappe, knapp jeder dritte ein Sturz. Passt das? Empfehlung: **ja**.
7. **Assets:** Probe für den Frostpass bestellen (3 bis 5 Generationen: breites Tor, Felsentor, Belag), sobald das Konzept steht? Empfehlung: **ja**, in einem eigenen kurzen Thread.

## 17. Verbrauch

100 % Fable, 0 % Opus, 0 % Sonnet, keine Subagenten. Selbstschätzung 15 bis 25 Mio. Tokens, überwiegend Cache-Lesen (der Thread hat einen langen Mockup-Bau hinter sich). Selbstschätzungen lagen bisher deutlich zu tief, die echte Zahl steht in der App.
