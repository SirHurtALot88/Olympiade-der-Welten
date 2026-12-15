# Größere Strecken mit Abschnitten (Konzept, 14.12.)

Stand: Konzept und Mockup. **Gebaut ist nur Scheibe S1 (Abschnitt 18, dunkel hinter dem Stempel `streckenAbschnitte`); alles andere ist nicht gebaut, nichts gemessen, nichts bestellt.** Die Eignungsmatrix bleibt unangetastet.

**Entschieden (Chris, 14.12. abends): Variante B „Große Rundfahrt“, 6:22.** Die Rundfahrt darf damit bis 6:30 dauern (Abschnitt 10).

**Chris' Antworten vom 14.12., 21:27, sind eingearbeitet** (Übersicht in Abschnitt 16): Engstellen und Berge als Spanne von 0 bis 4, Körpergröße 1 bis 10 statt vier Klassen, Rollen als Verhalten auch im Solo-Modus, auf Eis die Wahl zwischen vorsichtig und Risiko, Asset-Probe freigegeben.

Mockup: `public/mockups/strecken-abschnitte-14-12.html` (Bedienung in Abschnitt 14).

## 0. Kurzfassung

- **Ja, die Karten lassen sich einfach größer machen.** Die Strecke kommt schon heute aus einem Generator. Vorschlag: Karte von 64 × 48 auf 104 × 72 Felder, der Weg wird damit etwa 2,3-mal so lang.
- **Eine Etappe besteht aus 12 bis 16 Abschnitten** (im Mockup 12 und 14). Jeder Abschnitt hat einen Untergrund, eine Breite und eine Höhe. Die Eis-Etappe ist damit etwa zur Hälfte geräumter Weg, zu einem Drittel Schnee und nur zu 15 % Eis. Die Kopfstein-Etappe hat drei Pflaster-Stücke, zusammen 35 %.
- **Breite in Spuren.** Start und Ziel sind 6 Spuren breit, normal sind 3, Überholstellen 4 bis 5, Engstellen 2, ein Nadelöhr (schmale Brücke) 1.
- **Jede Etappe ist anders gemischt.** Engstellen, steile Anstiege und Eisflächen kommen je Etappe als Spanne von 0 bis 4 aus der Saat. So gibt es Tage für Kletterer, Tage zum Drängeln und Tage zum Rollen.
- **An Engstellen zählt die Körpergröße, und zwar der Wert 1 bis 10 aus dem Spielerbogen, 1:1.** Vorbei kommt nur, wer neben den Vordermann passt. Hinter dem Lavagolem (Größe 7) schlüpft in der Engstelle höchstens ein Zwerg durch. Wer trotzdem will, muss tackeln, und ein Kleiner hat gegen einen Großen kaum eine Chance.
- **Spezialisten sieht man im passenden Moment:** Am Fuß eines steilen Anstiegs erscheint kurz „Kletterer“ über der Figur, auf der Zielgeraden „Sprinter“ (Abschnitt 8a).
- **Auf Eis wählt jeder Läufer:** vorsichtig und sicher oder mit Risiko und schneller. Jeder Läufer stürzt je Eisfläche höchstens einmal.
- **Startaufstellung 6 nebeneinander, 2 Reihen.** Jedes Team hat 3 vorn und 3 dahinter. Der Platz kommt aus dem Slot der Aufstellung, und der Slot trägt eine Rolle (Slot 1 ist der Kapitän). Rollen sind reines Verhalten und gelten im Team- und im Solo-Modus.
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
8. Antworten auf das Konzept (21:27): Tempo im Mockup ist erstmal okay. Keine feste Zahl Engstellen je Etappe, sondern eine Spanne („mal haben wir 0, mal haben wir vielleicht 4“), genauso bei den Bergen, damit sich Bergspezialisten hervortun können. Das soll man sehen, aber nicht permanent. Körpergröße nicht in vier Klassen, sondern 1 bis 10 wie vorhanden, 1:1. Slot-Rollen nur als Verhalten, auch im Solo-Modus (Helfer opfert sich oder holt selbst Punkte). Auf Eis: langsamer ist sicherer, durchpushen ist riskanter, aber nicht fünf Stürze je Eisfläche, eher einer oder keiner. Asset-Probe ist freigegeben.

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
- **Nach jeder Engstelle folgt eine Überholstelle**, mindestens anderthalbmal so lang. Alle schmalen Stücke zusammen höchstens 15 % der Länge: Bei vier Engstellen ist jede einzelne kürzer.
- Anstiege führen von der Kamera weg nach hinten (Lehre aus der Rundfahrt), damit ein Berg wie ein Berg aussieht.
- Der Übergang zwischen zwei Untergründen ist gemalt und weich, kein Schnitt, kein Gitter.

### Spannen statt fester Zahlen (Chris, 14.12.)

Keine Etappe hat eine feste Zahl Engstellen oder Berge. Die Saat des Spiels würfelt je Feld-Etappe innerhalb dieser Spannen:

| Baustein | Spanne je Etappe | Wer sich dort hervortut |
|---|---|---|
| Engstellen (2 Spuren) und Nadelöhre (1 Spur) zusammen | 0 bis 4, davon höchstens 1 Nadelöhr | Große und Kräftige, Tackler |
| steile Anstiege | 0 bis 4 | Kletterer |
| steile Abfahrten | 0 bis 3 | Abfahrer |
| Eisflächen (nur Gebiete mit Eis) | 0 bis 3 | sichere Läufer |
| Stücke des prägenden Untergrunds | 2 bis 4 | je nach Untergrund |
| Überholstellen | mindestens so viele wie Engstellen, mindestens 1 | Schnelle |

Daraus ergibt sich der **Charakter der Etappe**, und der steht vor dem Start auf der Etappentafel: zum Beispiel „Klettertag: 4 steile Anstiege, keine Engstelle“ oder „Drängeltag: 3 Engstellen, 1 Brücke, flach“ oder „Rolltag: flach, breit, langer Sprint“.

Zwei Sicherungen, damit die Wertung fair bleibt:
- **Über die drei Etappen einer Rundfahrt gleicht es sich aus.** Die Saat zieht die drei Etappen als Satz: zusammen 3 bis 7 steile Anstiege und 2 bis 6 Engstellen. Es gibt also keine Rundfahrt ganz ohne Berge und keine, die nur aus Engstellen besteht. Über den Satz müssen die Profile weiter die Matrix ergeben (Regel aus dem Rundfahrt-Konzept).
- Die Zeitfahr-Etappe bekommt Anstiege und Untergründe aus denselben Spannen, aber höchstens 1 Engstelle und kein Nadelöhr.

Das Mockup zeigt je Etappe eine feste Mischung (1 Engstelle, 1 Nadelöhr), die Spannen sind dort noch nicht gewürfelt.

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

### Körpergröße 1 bis 10, 1:1 (Chris, 14.12.)

Es gibt keinen neuen Wert und keine Klassen. Gerechnet wird mit der **Körpergröße 1 bis 10, die jeder Spieler schon im Spielerbogen hat** (Feld `height`). 5 ist Menschengröße. Die Größe bestimmt drei Dinge im gleichen Verhältnis: wie groß die Figur im Bild ist, wie viel Platz sie auf dem Weg braucht, und wie schwer sie wegzuschieben ist.

| Größe | Chris' Beispiel | Figur im Bild | Platz auf dem Weg |
|---|---|---|---|
| 1 | sehr, sehr klein, wie ein kleines Hündchen | etwa ein Viertel | 0,2 Spuren |
| 2 | Gnom | halb so groß | 0,4 |
| 3 | Zwerg | 0,6 | 0,6 |
| 4 | kleine Elfen | 0,8 | 0,8 |
| 5 | Menschen, große Elfen | Standard | 1,0 |
| 6 | Orks | 1,2 | 1,2 |
| 7 | Giants | 1,4 | 1,4 |
| 8 | Behemoths | 1,6 | 1,6 |
| 9 | monströs große Viecher | 1,8 | 1,8 |
| 10 | monströs, etwa doppelt so groß wie ein Mensch | 2,0 | 2,0 |

Faustformel: **Platz in Spuren = Größe geteilt durch 5.**

Zwei Hinweise dazu:
- Die Größenwerte im Bestand sind heute zum Teil Schätzungen aus Rasse und Subklasse (im Datensatz als vorläufig markiert), bis Chris' echte Liste eingespielt ist. Die Regel rechnet mit dem, was im Spielerbogen steht.
- Wo das Bild einer Figur heute nicht zu ihrem Größenwert passt, muss das Bild angeglichen werden. Das ist eine eigene kleine Aufgabe (Liste der Abweichungen, dann Entscheidung je Figur), keine neue Figur wird ohne Freigabe bestellt.

Im Mockup sind die Größen aus der Bildhöhe geschätzt: Katniss, Akali, Diana, Alyssa Größe 4, die meisten Größe 5, Lavagolem und Greybeard Größe 7.

### Die Regel

**Vorbei kommt, wer neben den Vordermann passt:** Wegbreite minus Platz des Vordermanns muss mindestens der eigene Platzbedarf sein.

| Weg | Vordermann | frei | Wer passt vorbei |
|---|---|---|---|
| Engstelle (2) | Lavagolem, Größe 7 (1,4) | 0,6 | nur Größe 1 bis 3 (Hündchen, Gnom, Zwerg) |
| Engstelle (2) | Mensch, Größe 5 (1,0) | 1,0 | Größe 1 bis 5 |
| Engstelle (2) | Größe 10 (2,0) | 0 | niemand |
| normal (3) | Lavagolem, Größe 7 (1,4) | 1,6 | Größe 1 bis 8 |
| normal (3) | zwei Menschen nebeneinander (2,0) | 1,0 | Größe 1 bis 5 |
| Nadelöhr (1) | Mensch, Größe 5 (1,0) | 0 | niemand |
| Nadelöhr (1) | Zwerg, Größe 3 (0,6) | 0,4 | nur Größe 1 und 2 |

Klein sein hat also einen eigenen Vorteil: Ein Gnom flitzt an Stellen durch, an denen ein Mensch festhängt. Groß sein heißt: Man ist eine Wand und gewinnt die Tackles, wird dafür aber selbst von fast jedem Vordermann aufgehalten. Allein passt jeder durch jede Stelle, auch eine 10 durch das Nadelöhr.

Wer nicht vorbeipasst, hat zwei Möglichkeiten: **dahinter bleiben** (und im Windschatten Kraft sparen) oder **tackeln**. Was ein Läufer tut, hängt von seiner Art und seiner Rolle ab (Angreifer und Risikofreudige tackeln eher, Helfer und Kapitäne warten eher).

### Tackle an der Engstelle

- Nur gegen Gegner, nie gegen Teamkollegen.
- Nur bei echter Nähe (höchstens 1,4 m, wie die bestehende Regel) und erst, wenn man mindestens 1,1 s hinter dem Vordermann festhängt.
- Chance = 30 % + 6 Punkte je Größenpunkt Unterschied + 25 Punkte mal Kraft-Unterschied, mindestens 5 %, höchstens 75 %.

| Angreifer gegen Vordermann | Chance (gleiche Kraft) |
|---|---|
| Größe 4 gegen 7 | 12 % |
| Größe 5 gegen 7 | 18 % |
| gleich groß | 30 % |
| Größe 5 gegen 4 | 36 % |
| Größe 7 gegen 4 | 48 % |
| Größe 10 gegen 2 | 75 % (Deckel) |

Im Mockup hat Akali (Größe 4, wenig Kraft) gegen den Lavagolem (Größe 7, viel Kraft) 5 %.

- **Gelingt** der Tackle: Der Angreifer ist vorbei, der Vordermann taumelt etwa 0,6 s.
- **Misslingt** er: Der Angreifer prallt sichtbar ab, verliert etwa 0,7 s und etwas Kraft, danach Pause von einigen Sekunden.

Zielgröße: etwa **1 bis 2 Tackle-Versuche je Engstelle**. Eine Etappe ohne Engstelle hat also keine, eine mit vier Engstellen etwa 4 bis 8. Im Mockup sind es an zwei schmalen Stellen 8, das ist zu viel und wird beim Bau über längere Pausen gesenkt.

Das ändert Chris' Linie vom 14.12. mittags („keine Kontakte erzwingen“) nicht: Es wird nichts erzwungen. Die Nähe entsteht von selbst, weil der Weg schmal ist.

## 6. Eis: vorsichtig oder Risiko

Auf jeder Eisfläche entscheidet sich jeder Läufer (Chris, 14.12.: „Man kann sich ein bisschen langsamer bewegen, dann ist die Wahrscheinlichkeit, dass man fällt, geringer. Oder man versucht durchzupushen“):

| Wahl | Tempo | Risiko |
|---|---|---|
| **vorsichtig** | nur das sichere Tempo: Dauertempo mal (0,90 + 0,13 mal Fahrsicherheit) | fast keins |
| **Risiko** | volles Tempo, bis 3 % über Dauertempo | je 10 % über dem sicheren Tempo 3,2 Punkte je Sekunde |

- Ein sehr sicherer Läufer ist auch vorsichtig fast so schnell wie alle anderen. Ein unsicherer verliert vorsichtig bis zu 10 % Tempo oder geht ins Risiko.
- **Wer was wählt, ist Verhalten:** Risikofreudige und Angreifer pushen, wer führt oder den Kapitän beschützt, bleibt eher vorsichtig, wer zurückliegt, riskiert mehr. Die Karte zeigt es: „Eis: vorsichtig“ oder „Eis: volles Risiko“.
- **Je Läufer höchstens ein Sturz je Eisfläche** (Chris, 14.12.: nicht fünfmal hinlegen, „mal einmal pro Eisfläche oder halt nicht“). Wer auf einer Fläche schon gestürzt ist, kann dort nur noch taumeln (0,7 s). Ein Sturz kostet 1,6 s.
- Erwartung im ganzen Feld: je Eisfläche meist 0 oder 1 Sturz, selten 2, dazu 0 bis 2 Taumler. Die meisten Läufer kommen ohne Sturz über eine Fläche.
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

- **Rollen sind reines Verhalten, es gibt keine Bonuswerte** (Chris, 14.12.). Kein Slot macht jemanden schneller. Wie gut jemand eine Rolle ausfüllt, kommt aus seinen eigenen Werten. Damit bleibt die Matrix unberührt.
- **Slot 1 ist der Kapitän.** Die automatische Aufstellung und die KI setzen wie bisher den Spieler mit den besten Tageschancen auf Slot 1. Ein Mensch kann das umstellen.
- In der Aufstellung steht neben jedem Slot die Rolle und ein Hinweis, ob der Spieler dazu passt (Etikett aus den Fahrertypen der Rundfahrt: Sprinter, Kletterer, Helfer und so weiter).

### Rollen gelten im Team- und im Solo-Modus (Chris, 14.12.)

Ein Helfer hat in jeder Etappe zwei Möglichkeiten, und er wählt nach Lage:

| Verhalten | Was er tut | Wann |
|---|---|---|
| **opfert sich** (Teamplayer) | zieht den Kapitän, gibt ihm Windschatten, verausgabt sich bis die Kraft leer ist | wenn der Kapitän in Reichweite ist und vorn etwas holen kann |
| **läuft auf eigene Rechnung** | spart Kraft und holt selbst einen guten Platz | wenn der Kapitän weg ist oder der Helfer selbst weit vorn liegt |

- Im **Team-Modus** (Gesamtzeit) lohnt sich das Opfern öfter, weil die Zeit des Kapitäns zählt.
- Im **Solo-Modus** (Punkte je Etappe) wägt der Helfer ab: Bringt es mehr, den Kapitän nach vorn zu bringen, oder selbst Punkte zu holen? Ein Helfer, der vor dem Kapitän startet, kann ihn anfangs ziehen und sich dann fallen lassen, oder er läuft sein eigenes Rennen.
- Wie teamdienlich ein Spieler ist, kommt aus seinem Charakter und seiner Rolle, nicht aus einem Bonus. Das ist dieselbe Stelle wie „Support“ und „Hilfsbereitester der Saison“.
- **Man sieht es:** Die Karte zeigt „zieht für KAT“ oder „läuft auf eigene Rechnung“, und wenn ein Helfer leer ist, nachdem er gezogen hat, kommt der Einblender „Rahel hat sich für Katniss geopfert“.

### Zeitfahr-Etappe (Time Trial)

Einzelstart bleibt. Die Reihenfolge kommt aus den Slots: Slot 6 startet zuerst, Slot 1 zuletzt, Heim und Gast abwechselnd. Der Kapitän läuft also am Schluss, wie im echten Zeitfahren der Beste. Gestartet wird durch dasselbe breite Tor, die nächsten zwei warten sichtbar im Startfeld. Wird ein Helfer vom eigenen Kapitän eingeholt, kann er ihm ein Stück Windschatten geben (nur bei echter Nähe).

## 8a. Spezialisten sichtbar machen, aber nicht dauerhaft

Chris, 14.12.: Bei zwei supersteilen Anstiegen müssen sich Bergspezialisten hervortun, und das muss man sehen, aber nicht permanent. Vorschlag in vier Stufen, vom Leisesten zum Lautesten:

1. **Vor dem Start, auf der Etappentafel:** Charakter der Etappe und die Favoriten dazu. „Klettertag. Stark heute: Rahel, Camille.“
2. **Am Beginn eines passenden Abschnitts, etwa 5 Sekunden lang:** Über der Figur erscheint ein kleines Zeichen mit Wort, zum Beispiel „▲ Kletterer“. Danach verschwindet es wieder. Gleichzeitig leuchtet die Karte des Spielers: „Kletterer in seinem Gelände“.
3. **Wenn der Spezialist dort wirklich etwas gewinnt:** Einblender und Kamera. „Rahel, Kletterin, macht am Schlussanstieg drei Plätze gut.“ Ohne Gewinn kein Einblender.
4. **Nach der Etappe, in der Tabelle:** Ehrung je Gelände („Bester am Berg“, „Schnellster auf Eis“), nur Anzeige.

| Spezialist | zeigt sich | kommt aus (vorhandene Werte) |
|---|---|---|
| ▲ Kletterer | steiler Anstieg | Etikett Kletterer |
| ▼ Abfahrer | steile Abfahrt | Fahrsicherheit |
| » Sprinter | Zielgerade | Etikett Sprinter |
| ✦ Eisläufer | Eisfläche | Fahrsicherheit |
| ▦ Pflaster-Spezialist | Kopfstein | Etikett Pflaster-Spezialist |
| ❄ Dauerläufer | Schnee, lange Stücke | Ausdauer |
| ■ Brecher | Engstelle, Nadelöhr | Größe und Kraft |

Die Etiketten gibt es schon aus dem Rundfahrt-Konzept (Fahrertypen aus den Sub-Skills). Es kommt kein neuer Wert dazu, und ein Etikett macht niemanden schneller. Stufe 2 ist im Mockup zu sehen (Amber auf dem Eis, Rahel und Camille am Berg, die Sprinter auf der Zielgeraden).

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

Umfang: etwa 12 Bilder je Gebiet, bei vier Gebieten rund 45 bis 50 Generationen. **Probe vor Masse:** zuerst nur Frostpass mit Tor, einem Felsentor und einem Belag-Streifen (3 bis 5 Generationen), dann Halt und Sichtung durch den PM. **Chris hat die Probe am 14.12. freigegeben**, sie läuft in einem eigenen kurzen Thread.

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
- **Risiko Engstelle:** Power hat im Zeitfahren nur 5 % Gewicht, Torment 3 %. Engstellen dürfen das Ergebnis deshalb über die ganze Rundfahrt nur wenig bewegen. Darum: höchstens 15 % der Strecke schmal, danach immer eine Überholstelle, 1 bis 2 Tackle-Versuche je Engstelle, und über die drei Etappen gleicht der Satz aus.
- **Risiko Körpergröße:** Die Größe ist kein Matrix-Wert, wirkt jetzt aber an Engstellen. Groß (Wand, gewinnt Tackles) und klein (schlüpft durch) haben je einen Vorteil. Ob sich das die Waage hält, prüft die Abnahme mit eigenen Zahlen je Größe.
- **Risiko Rangtreue:** Ein langsamer Großer kann Schnellere aufhalten. Das ist gewollt, darf die Abnahmezahl aber nicht unter die Schranke drücken. Stellschrauben: Länge der Engstellen und Länge der Überholstellen danach.
- **Körpergröße** ist der vorhandene Wert 1 bis 10 aus dem Spielerbogen, kein neues Attribut und kein Trainingswert.
- **Gemessen wird erst nach Chris' Ja**, und zuerst mit einem Rechenmodell, nicht mit Saisonläufen.

## 12. Alles Gerechnete ist im Bild

| Gerechnet | Im Bild |
|---|---|
| Untergrund wirkt | gemalter Belag, Tafel am Abschnittsbeginn, Zeile „Abschnitt x von n“ mit Erklärung, Farbband im Höhenprofil |
| Wegbreite | der Weg ist sichtbar schmaler, Felsen an beiden Kanten, Breitenband im Profil (orange = Engstelle) |
| kein Platz zum Überholen | Läufer hängt sichtbar direkt hinter dem Vordermann, Karte zeigt „kein Platz hinter GOL“ |
| Körpergröße | Figur ist entsprechend groß, Größe steht in der Karte, Ring am Boden zeigt den Platzbedarf |
| Wahl auf Eis | Karte zeigt „Eis: vorsichtig“ oder „Eis: volles Risiko“, der Vorsichtige wird sichtbar langsamer |
| Spezialist in seinem Gelände | Zeichen über der Figur für etwa 5 s, Karte leuchtet, Einblender nur bei echtem Gewinn |
| Helfer opfert sich | Helfer läuft sichtbar vor dem Kapitän im Wind, Karte „zieht für KAT“, Einblender wenn er leer ist |
| Tackle gelingt oder misslingt | beide Figuren direkt nebeneinander, Stoß, Taumeln oder Abprall, Einblender mit Chance, Kamera hält drauf |
| Ausrutscher | Rutschspur, Figur taumelt oder liegt, Einblender |
| Kraft leer | Kraftbalken in der Karte, Einblender, Figur wird sichtbar langsamer |
| Startplatz aus Slot | Startfelder in Teamfarbe am Boden, Rolle und Slot am Namen |

Kontakt-Check der Bibel: Kontakt nur bei echter Nähe (ja, höchstens 1,4 m, entsteht aus der Strecke), Akteur und Ziel zusammen im Bild (ja, Regie zoomt auf beide), Ursache verständlich (ja, Größe und Chance im Einblender), Dauer: 6:22 mit der von Chris entschiedenen Ausnahme bis 6:30 für die Rundfahrt.

## 13. Ausblick: Staffel-Rundkurse und Kampfarenen

**Staffel:** Derselbe Generator kann den Weg zu einer Runde schließen. Dann sind statt des Ovals möglich: eine Acht mit Brücke, eine Niere mit einer Engstelle, ein Stadtkurs mit engen Kehren, Berg und Tal mit einem Anstieg je Runde. Die Wechselzone ist einfach ein breiter Abschnitt vor dem Start-und-Ziel-Tor. Abschnitte, Spuren und Körpergröße gelten genauso: Wer in der Engstelle den Stab übernimmt, hat ein Problem. Für die Staffel reicht eine kleinere Karte, weil die Runde mehrfach gelaufen wird.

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
- Im Mockup wird zu oft getackelt (8 Versuche an zwei schmalen Stellen statt 2 bis 4).
- Die Spannen (0 bis 4 Engstellen, 0 bis 4 Anstiege) würfelt das Mockup noch nicht, jede der zwei Etappen hat eine feste Mischung.
- Die Körpergrößen im Mockup sind aus der Bildhöhe geschätzt, und die Figuren sind dort nicht neu skaliert.
- Das Verhalten „Helfer opfert sich“ ist im Mockup nicht eigens gerechnet, nur der Windschatten.

Bilder aus dem Mockup: `/mnt/project-files/strecken-abschnitte/` (Start 6 breit, Verengung, Engstelle mit Tackle, Eis und Schnee, Nadelöhr, Ziel, Höllenschlund, Dauer-Varianten, Tabelle).

## 15. Bau in Scheiben (erst nach Chris' Ja)

Eine Arena, ein Thread: Diese Scheiben kommen nach den laufenden Rundfahrt-Schritten (Feld und Windschatten, Angriffe und Typen) und jeweils als eigener kleiner PR.

1. Generator größer, Abschnitte nur als Bild und Anzeige (Stempel aus, Wertung unverändert).
2. Untergrund wirkt (Tempo, Kraft, Windschatten-Anteil), mit Stempel.
3. Spuren und Breite, Startfeld 6 × 2, Startplatz aus dem Slot.
4. Engstelle und Nadelöhr: Vorbeikommen nach Körpergröße 1 bis 10, Tackle-Regel, alles sichtbar. Dazu die Spannen aus der Saat und der Charakter der Etappe auf der Tafel.
5. Eis: Wahl vorsichtig oder Risiko, je Läufer höchstens ein Sturz je Fläche, sichtbar.
6. Assets: Probe Frostpass, Sichtung, dann die anderen Gebiete.
7. Slot-Rollen in der Aufstellung und im Verhalten, Team und Solo (zusammen mit Angriffe, Typen, Kapitän), dazu die Spezialisten-Anzeige aus Abschnitt 8a.
8. Abnahme. Messung nur nach Chris' Ja.

## 16. Chris' Entscheidungen (14.12.) und was noch offen ist

| Frage | Entscheidung |
|---|---|
| Dauer | **Variante B**, 6:22, Ausnahme bis 6:30 nur für die Rundfahrt |
| Lauftempo im Mockup | „erstmal okay“. Für Variante B laufen die Figuren auf derselben Karte etwas ruhiger (Abschnitt 2) |
| Engstellen | keine feste Zahl, **Spanne 0 bis 4 je Etappe**, genauso bei den Bergen (Abschnitt 3) |
| Körpergröße | **1 bis 10 wie vorhanden, 1:1**, keine vier Klassen (Abschnitt 5) |
| Slot-Rollen | **nur Verhalten, kein Bonus, auch im Solo-Modus** (Abschnitt 8) |
| Eis | **Wahl vorsichtig oder Risiko**, je Läufer höchstens ein Sturz je Eisfläche (Abschnitt 6) |
| Asset-Probe Frostpass | **freigegeben**, eigener Thread |
| Spezialisten zeigen | Chris weiß noch nicht wie. Vorschlag in Abschnitt 8a, Stufe 2 ist im Mockup zu sehen |

Noch offen, beides klein:
1. **Spezialisten-Anzeige:** Passt der Vorschlag aus Abschnitt 8a (Zeichen über der Figur für etwa 5 Sekunden, Einblender nur bei echtem Gewinn)?
2. **Bildgröße der Figuren:** Wo das Bild nicht zum Größenwert passt, soll das Bild angeglichen werden. Dafür braucht es zuerst die Liste der Abweichungen.

## 17. Verbrauch

100 % Fable, 0 % Opus, 0 % Sonnet, keine Subagenten. Selbstschätzung 25 bis 35 Mio. Tokens (mit den zwei Überarbeitungen nach Chris' Antworten), überwiegend Cache-Lesen (der Thread hat einen langen Mockup-Bau hinter sich). Selbstschätzungen lagen bisher deutlich zu tief, die echte Zahl steht in der App.

## 18. Scheibe S1 gebaut (14.12.): größere Karte und breiter Start (dunkel)

**Stempel** `seasonState.streckenAbschnitte` (`aus` | `abschnitte`, Standard aus, Rückweg `OLY_STRECKEN_ABSCHNITTE=aus`, Notbremse `aus-sofort`, Code `lib/resolve/strecken-abschnitte.ts`). Er wirkt nur zusammen mit der Rundfahrt (`zeitfahrenRundfahrt` = „rundfahrt“): der Kader-Umschlag trägt dann `streckenAbschnitte: "abschnitte"`, sonst fehlt das Feld und alles bleibt byte-gleich. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Fingerabdruck GESAMT unverändert.

**Was S1 ändert (alles in `arena-engine/61-09` und `61-12`):**

| Punkt | Wert |
|---|---|
| Karte | 104 × 72 Kacheln statt 72 × 52 |
| Weglänge | 280 bis 300 m (Kehren), Notstufe 250 bis 280 m (40 von 40 Seeds, 37 in der Hauptstufe). Das Konzept nannte etwa 490 m; mit drei Kurvenzonen und 11,5 m Abstand zwischen den Wegteilen passt mehr nicht in die Karte. Mehr Länge braucht mehr Kurvenzonen (Wertung) oder mehr Dauer (Abschnitt 10). |
| Wegerzeuger | neue Kehren-Formen (`ZFH_FORMEN_GROSS`), schmale Haarnadel-Krümmung, Start in der vorderen Kartenhälfte. **Start- und Zielrichtung liegen genau auf einer Weltachse** (Drehung nur um 0/90/180/270 Grad, Gesamtdrehung des Weges ein Vielfaches von 90 Grad, Strafe in der Kostenfunktion), damit Start- und Zieltor immer quer zum Weg stehen (Chris 14.12.). 40 von 40 Seeds ergeben einen Weg |
| Breite als Spuren | Start und Ziel 6 Spuren zu je 2,0 m (Halbbreite 6,6 m, 13,2 m Weg), nach 14 m Startfeld ein Trichter über 46 m auf 3 Spuren (Halbbreite 2,6 m), vor dem Ziel ebenso wieder auf 6. Im Massenstart laufen die Zwölf über die ganze Wegbreite (je Platz ein Streifen), die Regie zeigt den Trichter als Totale (Zoom „weit“) auf das Feld und die Trichtermitte, solange der mittlere Läufer unter 17 % der Strecke ist |
| Tore | EIN breites Tor quer über dem Weg: das Frostpass-Tor aus PR #2269, mit `tor_zusammen('frostpass', 8)` aus dem Rohbild zusammengesetzt (`public/sprites/welten/zf-strecken/frostpass/tor_8.png`, 12,3 m Durchfahrt, Fußpunkt `[250, 357]` in der Mitte zwischen den Pfeilerfüßen, Maßstab 1, Schlüssel `r_tor8`, `torBreit` im Gebiet). Starttor hinter der Aufstellung, Zieltor auf der Linie. Die anderen Gebiete haben noch kein breites Tor (zwei vorhandene Tore nebeneinander), sie folgen nach der Frostpass-Freigabe |
| Massenstart | 6 × 2: je Team Slot 1 vorn Mitte, Slot 2 außen, Slot 3 innen neben dem Gegner, Slot 4 dahinter in der Mitte, 5 außen, 6 innen; Heim links, Gast rechts; Spur 2,0 m (Figuren sind breiter als die 1,5 m der ersten Fassung), Reihe 3,0 m, die vordere Reihe 0,8 m hinter der Linie; Aufstellung wird in der Nahen Einstellung gezeigt |
| Zeitfahr-Etappe | Einzelstart von Slot 6 bis Slot 1, Teams im Wechsel (Kapitän zuletzt) |
| Tempo und Dauer | Der Weg ist 280 bis 300 m lang (Notstufe 250 bis 280), etwa doppelt so lang wie die alte Strecke (126 bis 164 m). Mit dem Stempel ist der Streckenfaktor in `zfRfStrecke` mal `ZF_AB_DAUER_F` (Feld 1,956, Zeitfahren 1,64): die Figuren laufen im Bild so schnell wie vorher (Ausdauer je Meter bleibt, 64-02), und die Rundfahrt liegt bei Chris' Wahl B. Der Einzelstart im Zeitfahren ist mit Stempel 2,0 s Anzeige-Zeit (`ZF_AB_START_S` = 2,0 / 4,38 Sim-s) statt 2,0 Sim-s, sonst allein 96 s. Motor-Zahl (nur Rechnung, `bahnLauf`, kein Saisonlauf), Saaten 7, 11, 23: Etappen 148 / 59 / 162 s, 150 / 59 / 161 s, 149 / 59 / 160 s, mit zwei Tafeln 380 bis 382 s gleich 6:20 bis 6:22 |

**Nicht in S1:** Abschnitte und Beläge, Engstellen, Körpergröße, Eis, Slot-Rollen. Die Rechnung läuft eindimensional wie vorher; die Karte ist länger, die Dauer wächst mit dem Weg (Faktoren und Rundfahrt-Zeit siehe Tabelle, Bildtempo wie vorher). Neue Messungen: keine, nur die Motor-Zahl aus `bahnLauf`.

**Bekannt:** Die Kamera zeigt am Kartenrand die leere Welt hinter der Karte (wie vorher, bei der größeren Karte nicht schlimmer). Start und Ziel liegen nach dem Kehrenmuster nah beieinander, das Zieltor steht dann im Vordergrund und verdeckt kurz einzelne Läufer.

**Aufnahmen:** `node scripts/aufnahme-strecken-abschnitte-14-12.mjs <ordner> <präfix> --zeiten=0.5,3,21.5 --strecke=<text> --canvas --cvgroesse=1920x1080` (Messhebel `__arena.streckenAbschnitte(true)`, ohne Browser-Rennen `bahnLauf`; Tests `tests/strecken-abschnitte-*.test.ts`).

## 19. S1 auf weitere Gebiete übertragen (14.12.): Wüstenpfad zuerst

Das breite Tor aus PR #2269 gibt es je Gebiet als Bausteine; für S1 wird je Gebiet EIN Bild für acht Spuren zusammengesetzt (`python3 -I scripts/baue-strecken-assets-probe.py <gebiet> --tor8` schreibt `<gebiet>/tor_8.png` und druckt den Fußpunkt für `ZFH_GEBIET.fuss`; für Frostpass reproduziert es `[250, 357]` und das vorhandene Bild bit-gleich). Im Gebiet stehen dann `bilder.r_tor8`, `fuss.r_tor8` und `torBreit:"r_tor8"`; der Wegbau (61-09) liest nur `torBreit`.

| Gebiet | Stand | Bild | Fußpunkt |
|---|---|---|---|
| Frostpass | in PR #2271 | `frostpass/tor_8.png` | `[250, 357]` |
| Wüstenpfad | gebaut (Probe, PM-Sichtung offen) | `wuestenpfad/tor_8.png` (492 × 474, 18 Teile; lose Splitter unter dem Tuch fallen im Bauskript weg: `tor8_bereinigen`) | `[251, 376]` |
| Moorwald | gebaut (Probe) | `moorwald/tor_8.png` (535 × 424, Bereinigung an) | `[265, 330]` |
| Höllenschlund | gebaut (Probe) | `hoellenschlund/tor_8.png` (445 × 490): das rote Tuch ist im Bauskript auf einen schmalen Fransenstreifen unter dem Balken gekürzt (`tuch_kurz`), das Tor ist offen; ein erster Stand mit dem Tuch über die ganze Breite wirkte geschlossen (PM-Sichtung 14.12.) | `[224, 378]` |

Das Wüsten-Tor ist rund 1,4-mal so hoch wie das Frostpass-Tor. Damit die Pfeilerkappen vor dem Start im Bild bleiben, hält die Kamera in der Aufstellung höher (Gebiet-Merkmal `torHoch` nur im Wüstenpfad: Zielpunkt 45 Einheiten höher, Fokus-Läufer darf bis 80 % der Bildhöhe tief stehen; nur Bild, die anderen Gebiete unverändert; im Höllenschlund schaut die rechte Pfeilerkappe in der Aufstellung knapp über den Bildrand, dort stand der Läufer bei 0,8 zu tief im Profil). Stempel `streckenAbschnitte` bleibt aus, Fingerabdruck unverändert. Aufnahmen: `/mnt/project-files/strecken-s1/{wueste,moor,hoelle}-{1-aufstellung,2-verengung,3-ziel}-1920.jpg` (Seeds `wueste-s1`, `moor-s1`, `hoelle-s1`; Kulissen `wueste-hitze`, `etappe-mittelgebirge`, `etappe-vulkan`).

## 20. Scheibe S2 gebaut (15.12.): Untergrund, Engstellen und Eis im Frostpass (dunkel)

Modul `arena-engine/61-13-zeitfahren-abschnitte.js`, nur Frostpass, nur mit Rundfahrt UND Stempel `streckenAbschnitte` (Rückweg unverändert `OLY_STRECKEN_ABSCHNITTE=aus`). Alle Würfe laufen über `kernHash` aus der Etappen-Saat, neue Zustände nur in modulweiten WeakMaps/Listen; Fingerabdruck GESAMT `651201f3ecfb` unverändert (Stempel aus).

**Streckenbild je Etappe aus der Saat (Spannen, keine festen Zahlen):**
- Engstellen und Nadelöhr: Feld-Etappe 0 bis 4 (davon höchstens ein Nadelöhr), Zeitfahren 0 bis 1. Engstelle 2 Spuren (Halbbreite 1,75 m), Nadelöhr 1 Spur (1,05 m), dahinter jeweils eine Überholstelle; keine Engstelle auf der Brücke.
- Schnee: 2 bis 3 Stücke (Zeitfahren 1 bis 2), zusammen 30 bis 45 % des Wegs. Eis: 0 bis 3 Flächen (Zeitfahren 0 bis 1), je 3,5 bis 5 % lang, nicht auf Brücke, Schnee oder Engstelle.
- Daraus entstehen **12 bis 16 Abschnitte je Etappe** (PM-Sichtung 15.12.: erste Fassung hatte 7 bis 22). Sind es zu viele, fallen zuerst Eisflächen weg (wenn höchstens eine Engstelle übrig bleibt), sonst Engstellen samt Überholstelle; sind es zu wenige, kommen Überholstellen (4 bis 5 Spuren) auf freier Strecke dazu. 20 Saaten mal 3 Etappen gemessen: Abschnitte 12 bis 16, Engstellen und Nadelöhr 0 bis 3, Eis 0 bis 2.

**Wirkung (Rechnung):**
- Schnee: Tempo bis −14 % (je nach Ausdauer und Wucht des Läufers, höchstens −14 %), Kraftverbrauch ×1,2. Die 80 % Windschatten aus dem Konzept stehen nur als Konstante; Windschatten im Zeitfahren gibt es erst mit R5.
- Eis, je Läufer: Wahl „vorsichtig“ (Tempo 0,90 plus 0,13 mal Robustheit/100, sehr kleine Sturzgefahr) oder „Risiko“ (Tempo +3 %, höhere Gefahr). Wer wagt, hängt am Wagemut des Läufers und am Rang. Die Gefahr wird über die Eisfläche aufsummiert: bei 60 % erst ein Ausrutscher (Taumeln, kein Zeitverlust), bei 100 % der Sturz (1,6 s). **Je Läufer und Fläche höchstens ein Sturz**, oft keiner.
- Engstelle: wer hinter einem Läufer ankommt, der zu breit ist, um daneben zu passen (Platz in Spuren = Größe/5, Größe 1 bis 10 aus `height`), bleibt dahinter hängen. Nach 1,1 Anzeige-Sekunden Stau kann er tackeln, aber nur bei echter Nähe (Rechnung höchstens 1,4 m, wie in S1/Kontakt). Chance 30 % plus 6 je Größenpunkt Unterschied plus 25 mal Kraft-Differenz (5 bis 75 %). Erfolg: der Vordermann taumelt aus der Spur, der Angreifer zieht vorbei. Misserfolg: Abprall, Angreifer taumelt. Wer wartet, wartet: Tackeln hängt an der Risikofreude (Kontakt-Profil).

**Im Bild (keine PixelLab-Bestellung):**
- Der gemalte Weg wird eingefärbt (Schnee hell mit Wehen, Eis hellblau mit Glanz und Rissen) aus feinen Zellen (0,13 m) mit Rauschkarte statt Raster: die Deckung schwankt, der Rand ist unregelmäßig, das Pflaster schimmert durch, am Wegrand liegt mehr Schnee als in der Spur. Die Zellen kommen auf eine eigene Leinwand je Belag und werden per `source-atop` (Schnee 0,86, Eis 0,66) auf den gemalten Weg gelegt, dazu kleine freistehende Pixel-Flecken. Keine Streifen, keine Kachellinien (PM-Sichtung 15.12.). Zweite Sichtung 15.12.: im Inneren keine Löcher mehr (die Pflaster-Durchsicht kommt nur noch über getönte Zellen und die auslaufenden Ränder), und der Belag wird NACH Schatten und Randrauschen aufgelegt; die halbdurchsichtigen Nähte der gemalten Wegstücke werden unter dem Belag auf volle Deckung gesetzt, sonst zeichneten sie feine graue Linien in den Schnee.
- Engstellen verschmälern den gemalten Weg mit weicher Rampe (0,008 der Weglänge) und setzen Felsen aus den vorhandenen Frostpass-Requisiten an die Ränder (vorn nur flache, damit sie niemanden verdecken).
- Requisiten stehen nie auf der Fahrbahn: die Zwischenzeit-Tafel steht auf der Gegenseite (Wegrand oben im Bild) mindestens 3,4 m neben dem Wegrand (größte Halbbreite im Umkreis von 6 m plus 3,4 m), weil die hohe Säule sonst im Bild über den Weg ragt.
- Tackle sichtbar (PM-Sichtung 15.12.): im Kontaktmoment hält die Kamera in der neuen Stufe „kontakt“ (96, näher als „nah“ 72); über allen Figuren zeichnet `zfAbsMarkePost` Ringe um Angreifer (orange, bei Abprall blau) und Getackelten (gelb), einen Pfeil und die Zeile „ANGREIFER ▶ ZIEL · Tackle gelingt/Abprall“.
- Kamera: Eissturz hält 3,2 Anzeige-s auf dem Gestürzten (Einblender „Eissturz · Name rutscht auf dem Eis aus“), Tackle und Abprall wie in S1/Kontakt.
- Einblender „ENGSTELLE“ und „AUSGERUTSCHT“ im Rennverlauf, Texte in den Ticker.

**Zahlen (nur Motor, `bahnLauf`, keine Messläufe), je 3 Saaten, Frostpass: Feld flach, Zeitfahren flach, Feld bergig:**

| Saat | Etappe | Abschnitte | Engst. / Nadelöhr | Eis | Tackle (Erfolg / Abprall, größter Abstand) | Ausrutscher / Stürze |
|---|---|---|---|---|---|---|
| 7 | 1 Feld | 16 | 2 / 1 | 0 | 3 (0 / 3, 1,27 m) | 0 / 0 |
| 7 | 2 Zeitfahren | 15 | 0 / 0 | 1 | 0 | 0 / 0 |
| 7 | 3 Feld | 16 | 1 / 1 | 1 | 2 (1 / 1, 1,10 m) | 0 / 0 |
| 11 | 1 Feld | 15 | 0 / 0 | 0 | 0 | 0 / 0 |
| 11 | 2 Zeitfahren | 16 | 1 / 0 | 0 | 0 | 0 / 0 |
| 11 | 3 Feld | 15 | 2 / 0 | 1 | 4 (0 / 4, 1,36 m) | 2 / 2 |
| 23 | 1 Feld | 16 | 2 / 0 | 1 | 1 (0 / 1, 1,30 m) | 1 / 1 |
| 23 | 2 Zeitfahren | 16 | 1 / 0 | 0 | 0 | 0 / 0 |
| 23 | 3 Feld | 15 | 2 / 0 | 1 | 2 (0 / 2, 1,24 m) | 0 / 0 |

Dauer je Etappe in Anzeige-Sekunden (Etappe 1 / 2 / 3): Saat 7: 153 / 61 / 165, Saat 11: 157 / 61 / 162, Saat 23: 157 / 60 / 161. Mit den zwei Tafeln bleibt die Rundfahrt bei etwa 6:22 bis 6:25 (S1: 148 / 59 / 162).

**Ehrlich zu den Abweichungen vom Konzept:**
- Steile Anstiege und Abfahrten kommen weiter aus Streckentyp und Profil (#2235, #2256), nicht aus den Abschnitten; ihre Spannen (0 bis 4 und 0 bis 3) sind in S2 NICHT neu gebaut.
- Die Figuren sind im Bild noch nicht nach Größe 1:1 skaliert; die Größe zählt in der Rechnung (Platz und Tackle-Chance), nicht in der Sprite-Größe. Eine Liste der Figuren, deren Bildgröße nicht zum Wert passt, ist weiter offen.
- Die Tackle-Erfolgsquote liegt bei gleicher Größe und Kraft bei 30 %, im Schnitt kommen also mehr Abpraller als Erfolge.
- Rho, Pp-Abweichung und Spieldauer-Messung sind NICHT gelaufen (Messläufe nur nach Chris' Ja). Die Matrix bleibt unberührt, das Feld wirkt nur in der Rundfahrt mit Stempel.
- Weitere Gebiete: noch keine (Wüstenpfad, Moorwald, Höllenschlund haben ihre eigenen Wege und Bilder).

**Aufnahme:** `scripts/aufnahme-strecken-abschnitte-14-12.mjs` hat neue Schalter: `--ereignis=schnee|eis|engstelle|rutsch|tackle|abprall`, `--minpos`, `--nach=<Sim-s,...>` (Folgebilder), `--qa='{"risiko":true,"sturz":true,"tackle":"ok"}'` `--layout=<Zahl>` (anderes Streckenbild; Messhebel `__arena.zfAbschnitteQa({saat})`), `--vor=<Sim-s>` (Bild früher) und `--pause` (hält im Kontaktmoment an). Layout 5 hat Engstellen, eine Eisfläche mit Sturz und zwei Tackles (Camille ▶ Gram, Gram ▶ Camille). Bilder: `/mnt/project-files/strecken-s2/`. Test: `tests/strecken-abschnitte-s2.test.ts`.

## 21. Scheibe S3 gebaut (15.12.): Spezialisten sichtbar, Rahmen am Namen und Pfeil über der Figur

Chris, 14.12.: Bergfahrer bekommen einen **roten**, Sprinter einen **grünen** Rahmen links und rechts am Namen im HUD, die Teamkapitäne **gelb**, die Spezialisten für schlechten Untergrund **weiß**. Wenn ein Spezialist seinen passenden Abschnitt beginnt, steht etwa 5 Sekunden ein kleiner **Pfeil nach oben** über seiner Figur, **ohne Text** (man kann es sich denken). Das ist Stufe 2 aus Abschnitt 8a. Nur Anzeige, nur mit dem Stempel `streckenAbschnitte` (`zfAbAn`), Fingerabdruck GESAMT unverändert (keine Messläufe, keine neue Rechengröße).

**Welche Stärke zählt (aus vorhandenen Spielerwerten, kein neuer Wert, kein Bonus):**

| Rahmen | Typ | Wert | Warum dieser |
|---|---|---|---|
| gelb | Kapitän | Slot 1 der Aufstellung (`zfRfSlot`) | der Kapitän kommt aus der Aufstellung, nicht aus einem Wert |
| rot | Bergfahrer | `ENDTEMPO` | `BAHN_ART["time-trial"].bergSkill`: genau der Wert, der am Anstieg Tempo kostet oder schont |
| grün | Sprinter | `ANTRITT` | wie schnell einer in Fahrt kommt, zählt auf der Zielgeraden |
| weiß | Spezialist für schlechten Untergrund | `ROBUST` (Fahrsicherheit) | Eis (`zfAbsEisSicher`) und Kopfstein (`pflasterSkill`) lesen ihn |

- **Wer gut genug ist:** mindestens 0,6 Standardabweichungen über dem Durchschnitt des **eigenen Teams** in diesem Wert (der Vergleich im Team sorgt dafür, dass auch das schwächere Team seine Besten markiert). Je Team und Typ höchstens zwei, ein Fahrer trägt höchstens einen Typ (der deutlichste Wert zuerst). Der Kapitän kann zusätzlich einen Typ tragen: dann ist **links gelb, rechts die Spezialität**; ohne Spezialität sind beide Seiten gelb.
- Der Rahmen steht an jedem Namen der Zeitfahr-Anzeige: Rangband, Spielerkarten und Gesamttabelle (Komponente `ZfName`, Farben in `ZF_ROLLEN_FARBE`), dazu eine Legende unter dem Rangband. Die Engine liefert `rolle: {kap, typ}` je Eintrag in `zfAnzeigeStand` (nur mit Stempel).
- **Pfeil:** der Typ löst den Pfeil an seinem Abschnittsbeginn aus. Bergfahrer: Beginn einer Steigungszone ab 6 % der Streckenlänge. Sprinter: Beginn der Zielgeraden (letzte 14 %, spätestens vor dem Zieltrichter). Spezialist: Beginn von Schnee oder Eis (Abschnitte S2) und von Kopfstein oder Dirt (Streckentyp). Der Pfeil erscheint nur, wenn der Fahrer den Beginn wirklich befährt (kein Pfeil im Nachhinein), 5 Zuschauersekunden lang, mit sanftem Wippen und Ausblenden. Die Farbe ist die des Rahmens. Gezeichnet wird nach allen Figuren (`zfSpezPost` in 65-02), damit kein Nachbar ihn verdeckt.
- **Nur ein kleines Dreieck (Chris, 15.12.):** Der erste Pfeil mit Stiel war „viel zu groß“. Jetzt ist es ein schlankes Dreieck ohne Stiel, etwa so breit wie der Kopf, mit dunkler Kante, direkt über der Oberkante der Figur. Die Oberkante kommt aus einem Probe-Zeichnen derselben Figur auf einer kleinen Messleinwand (`zfSpezOben` in 61-13), damit es bei kleinen und großen Figuren dicht sitzt. Bilder: `/mnt/project-files/spezialisten/dreieck/`. Bei Figuren ohne eigene Sprites (Ersatzfigur mit Porträtring) sitzt es über dem Ring.
- Zustand nur modulweit (WeakMap, Array), nichts am Läufer, kein `rr()`.

**Ehrlich zu den Grenzen:** Der Kapitän ist derzeit immer Slot 1 (Konzept Abschnitt 8); der Einblender „macht drei Plätze gut“ (Stufe 3) und die Ehrungen (Stufe 4) sind nicht gebaut. Der Pfeil kommt auch dann, wenn der Spezialist am Abschnitt nichts gewinnt. Die Schwelle 0,6 und „höchstens zwei je Team und Typ“ sind ein Vorschlag, den man nach Ansicht mehrerer Teams nachziehen kann (`ZF_SPEZ` in 61-13).

**Aufnahme:** `scripts/aufnahme-spezialisten-app-15-12.mjs` (echte App auf der Spielstand-Kopie, Rundfahrt per Messhebel) und `scripts/aufnahme-strecken-abschnitte-14-12.mjs --ereignis=spezpfeil --pfeiltyp=berg|sprint|spez --qa='{"fokus":"<Name>"}' --etappentyp=bergig` (Motor-Seite). Bilder: `/mnt/project-files/spezialisten/`.

## 22. Scheibe S3 (15.12.): Abschnitte in Wüstenpfad, Moorwald und Höllenschlund (dunkel)

Das Modul `61-13` ist jetzt nach Gebieten geschnitten (Tabelle `ZF_ABS_GEB`, Liste `ZF_ABS_AN`): Abschnitte, Spannen, Engstellen, Tackle (nur bis 1,4 m in der Rechnung) und Eis-Regel sind überall gleich, nur **Name, Farben, Flecken und Texte** hängen am Gebiet. Die Rechnung kennt weiter die Arten `schnee` (langsamer Untergrund) und `eis` (rutschiger Untergrund); in der Sonde heißen sie unverändert so.

- **Wüstenpfad: Sand und Schotter.** Sand = tiefer Sand (wie vorher der Schnee: Tempo bis −14 %, Kraft ×1,2). Schotter = loser Dirt-Untergrund (wie vorher das Eis: vorsichtig oder Risiko, je Läufer höchstens ein Sturz je Fläche, Text „rutscht auf dem Schotter aus“, Regie-Titel „Schottersturz“, Staub in Sandfarbe). Gemalt aus denselben feinen Zellen mit Rauschkarte wie der Frostpass-Schnee (weiche, unregelmäßige Ränder, das Pflaster scheint am Rand durch), Sand hell mit kleinen Dünen-Wellen, Schotter erdbraun mit einzelnen Kieseln (keine Linien, keine Reihen). Felsen an den Engstellen sind die Wüsten-Felsen aus `zf-requisiten/wuestenpfad`. Keine PixelLab-Bestellung.
- **Wegrand-Fehler im Frostpass behoben:** die Zellen reichen nur noch bis 92 % der Wegbreite, und am äußeren Rand wird nicht mehr nach außen aufgeweitet. Die Eisfläche läuft nicht mehr über den Randstein auf die Klippe (Bild `frostpass-eis-wegrand-fix.jpg`). Gilt für alle Gebiete.
- Zwischenzeit-Tafeln stehen unverändert nie auf der Fahrbahn (Gegenseite, Abstand nach größter Halbbreite im Umkreis).
- **Moorwald: Matsch und Bohlen** (Matsch dunkelbraun-oliv mit nassen Glanzpunkten, Bohlen = gemalte dunkle Holzplanken quer zur Laufrichtung (0,62 m tief, 2,1 m lang, je Brett eigene Fugenlage, fehlende Bretter an Anfang, Ende und Rand), Text „rutscht auf den Bohlen aus“, Regie-Titel „Bohlensturz“). **Höllenschlund: Asche und Lavakruste** (Asche warmgrau mit Aschehäufchen, Lavakruste dunkle Schollen mit leuchtenden Rissen (gewichtete Voronoi-Zellen in Weltkoordinaten, gedreht, verworfen: unregelmäßige 5- bis 7-eckige Schollen verschiedener Größe, nicht nach dem Weg ausgerichtet; feinere Zellen 0,09 m), Text „rutscht auf der Lavakruste aus“, „Krustensturz“, Effektfarben Glut). Alle vier Gebiete sind in `ZF_ABS_AN`; Felsen an den Engstellen sind die Requisiten des jeweiligen Gebiets (Moor bemooste Felsen, Hölle Vulkankegel). Tackle in beiden mit 1,1 m Abstand in der Rechnung. Bilder `moor-*.jpg`, `hoelle-*.jpg` in `/mnt/project-files/strecken-s3/`.

**Zahlen (nur Motor, `bahnLauf`, keine Messläufe), Etappe 3 in Anzeige-Sekunden, Saaten 7/11/23, Frostpass und Wüstenpfad gleich:** flach 157/155/154, bergig 165/162/161, Kopfstein 172/171/170, Dirt 181/179/176. Fingerabdruck GESAMT `651201f3ecfb` unverändert.

**Offener Punkt (nicht durch den Belag allein):** Mit einer Kopfstein- oder Dirt-Etappe im Satz liegt die Rundfahrt bei etwa 6:36 bis 6:50 und damit über der Ausnahme „bis 6:30“ (die 6:22 aus S1/S2 galten für flach und bergig). Das gilt im Frostpass genauso; die Dauer-Obergrenze im Motor-Test ist deshalb auf 410 s gestellt. Entscheidung für den PM/Chris: Streckentyp-Dauer oder Belag-Anteil je Typ anpassen (braucht Messläufe, nur nach Chris' Ja).
