# Climbing: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/climbing-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie das Fechten- und Showcase-Mockup. Das ist ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert. Standbilder: `/mnt/project-files/climbing-varianten/`.

Bedienung: Reiter A/B/C oben, Szene läuft in 26-s-Schleife; Adresse mit `?v=A|B|C&t=<Sekunde>&pause=1&karte=1`. „Nehme ich mit“ unter den drei Momenten wird im Browser gemerkt (`oly-climbing-varianten-15-12`) und unten als Mischung angezeigt.

## Worum es geht

Climbing ist heute Level 3: Wand, Griffarten, Rangeln an Kreuzungsgriffen, Seilschaft (hochziehen, anschieben), Rast, Sturz und ein Kraftbudget (Puste) sind da. Es fehlen Dreck (Kontakt-Check Frage 5 und 8), sichtbar kluge Entscheidungen und Objekte, die man benutzen kann. Maßstab: 4 bis 6 Minuten zuschauen, ohne zu spulen.

Prämissen, die alle drei Varianten erfüllen:

- Höhe ist sichtbar: Die Wand sieht aus wie eine Wand (Meter-Marken, Bänder, Terrassen, Höhenleiste rechts).
- Benutzbare Objekte: Griffe, Seile, Haken, lockere Steine und Blöcke, Zapfen, Eisbrücke, Fahne, Glocke.
- Sichtbar gute Entscheidungen: Route wählen, rasten, Sprung oder sicher, Lücke abwarten. Tüfteln darf Sekunden dauern, kein Rushen.
- Dreck passend (Seil kappen, Steine treten, Griff lockern, Fahne klauen) mit Folgen durch den Schiri: Pfiff, Karte, Versuch gestrichen.
- KI dynamisch: Persönlichkeit gibt Neigungen, die Lage entscheidet.
- Bild = Wertung: Akteur und Ziel stehen bei jeder gerechneten Aktion zusammen im Bild, Abstand wird eingeblendet.
- Isometrisch, Stufe 1 ohne neue Animationen: Klettern ist Nord-Gehen als Gliederwechsel, Schläge und Stöße laufen mit dem Angriffsbild, Sturz mit dem Treffer-Bild. Wand-Zubehör im Mockup sind gezeichnete Platzhalter, in der Wand liegen die vorhandenen Kulissen (`climbing-canyon`, `-halle`, `-eisfall`).

## Chris' Entscheidung (15.12., 12:34)

- **A ist gut, mit Seil-Regel:** Teamkollegen hängen an einem Seil, das nicht endlos lang ist (im Mockup 9 m). Wer zu weit vorsteigt, spannt es. Dann gibt es zwei Wege: kräftig reißen und den Partner mitziehen (nur wenn stark genug, kostet mehr Ausdauer/Puste) oder warten und dem Partner helfen (kostet Zeit). Beides ist eine sichtbare Entscheidung, die an Stamina, Power und Determination hängt (Matrix nur gelesen).
- **B** würde Chris gern sehen: schlank ausgebaut, **2 bis 6 Kletterer je Team** (ein Slot, ein Problem, bei mehr Slots als Problemen Runden). Mockup-Reiter B zeigt es mit 2 je Team, die Spielgröße steht im Regeltext.
- **C entfällt** („wie Battlefield, nur mit Klettern“). Reiter bleibt im Mockup nur zum Nachsehen, als „verworfen“ markiert.
- Folge: Die Empfehlung unten (A + C) ist überholt. Hauptrichtung A mit Seil-Regel, B als zweite Variante. Fahnen und Terrassen aus C werden nicht gebaut. Fragen 1 und 3 sind damit zum Teil beantwortet; Frage 2 (Seil kappen) bleibt offen, weil Chris das Seil jetzt als Zug- und Hilfs-Mechanik sieht.

## Die drei Varianten im Überblick

| | A · Kreuzende Routen | B · Boulder-Halle | C · Terrassen-Sturm |
|---|---|---|---|
| Wand | Canyon, 7,5 m hoch, zwei Routen kreuzen sich | Halle, vier Probleme nebeneinander, je 4 bis 5 m, Matten | Eisfall, drei Terrassen, Gipfel 7 m |
| Idee in einem Satz | Zwei Seilschaften (2 gegen 2) steigen auf sich kreuzenden Routen, am Kreuzungs- und Blockband treffen sie sich | Jedes Problem ist ein Griff-Rätsel: Team liest, ruft Beta zu, klettert Top oder Zone, Versuche zählen | Wer am Ende einer Terrasse die Fahne steckt, bekommt Punkte je Sekunde, Gipfel zählt doppelt, dazwischen Fallen im festen Takt |
| Warum man zuschaut | Man sieht zwei Wege aufeinander zulaufen und weiß, dass dort etwas passiert | Man sieht jemandem zu, wie er ein Rätsel liest, und ob der Plan aufgeht | Man liest die Fallen, sieht wer wartet und wer rennt |
| Moment 1 | Rast ist eine Wahl | Lesen und Tüfteln (7 s Griff-Ringe) | Takt der Rinne |
| Moment 2 | Stein vom Blockband | Sprung oder Fußwechsel | Brücke trägt zwei |
| Moment 3 | Seil kappen mit Folgen | Griff gelockert (Dreck) | Fahne am Gipfel |
| Entscheidung des Managers | Wer vorsteigt, wer sichert, wann gerastet wird | Wer welches Problem klettert, wann der Sprung gewagt wird | Wer Fahnen hält, wer wartet, wer rennt |
| Neu im Rechenkern | Seilstatus, Block-Treffer, Sichtkegel des Wandrichters | Griff-Reihenfolge, Spotter, Zonen, Versuche | Terrassen, Fahnenpunkte, Zapfen-Takt, Tragkraft der Brücke |
| Aufwand im Bau | hoch (Seil und Sicht neu) | mittel (kleine Wände, viel Anzeige) | mittel bis hoch (Fallen, Fahnen, Brücke) |

## Spannungs-Check

Quelle: Bibel Kontakt-Check Frage 6 („knappe Momente und Comebacks“), Maßstab 4 bis 6 Minuten, Nähe-Regel. Im Mockup steht je Minute eine gestellte Spannungskurve (Heim oben, Gast unten, goldene Punkte = Führungswechsel). Keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| Lesbar, wer führt | Spitze in Metern je Seilschaft, Puste je Kletterer, Höhenleiste | Tops, Zonen, Versuche je Problem | Punkte je Sekunde nach Fahnen, Terrassen-Tabelle |
| Knappe Momente | Rast gegen Vorsprung, Stein trifft knapp | Versuch zählt nicht wegen Gelb | Zapfen fällt 1,4 s nach der Warnung |
| Wendungen | Seil gekappt: Seilschaft getrennt, Vorsprung dreht | Zonen gleich, Versuche entscheiden | Fahne klauen in der letzten Minute dreht den Stand |
| Höhepunkt am Ende | Gipfelglocke, wer noch Puste hat | Finale mit gelockertem Griff | Glocke, Punkte mal zwei |
| Vier Minuten ohne Spulen | Jede Minute ein Objekt (Rast, Haken, Block, Dach) | Jede Minute ein neues Problem | Jede Minute eine neue Terrasse oder Falle |
| Sichtbar gute Entscheidung | Rast durchklettern oder nicht, Haken setzen, Pille über Kletterer | Lesen, Beta, Sprung oder sicher | Takt lesen, Lücke warten, Brücke nur zu zweit |
| Nicht gerusht | Rast darf dauern | Lesen darf sieben Sekunden dauern | Wartender steht still, kommt trotzdem durch |
| Dreck mit Folgen | Stein: Treffer, Schiri sieht es nur teils; Seil kappen: Rot, Abstieg | Griff lockern: Pfiff, Gelb, Versuch gestrichen | Stoßen vom Rand: Gelb |
| Rollen nur als Tendenz | Wer kappt oder wirft, hängt an Neigung und Lage | Wer springt, an Neigung und Puste | Wer rennt oder wartet, an Neigung und Lage |
| Rangtreu? (Einschätzung) | mittel: Dreck erzeugt Zufallsnähe, nur über Matrix-Attribute rechnen | gut: Kern bleibt Problem gegen Problem | mittel: Fallen sind lesbar, nicht gewürfelt, gut für Rangtreue |

## KI: Persönlichkeit gibt Neigungen, die Lage entscheidet

Eignungsmatrix Climbing (gesperrt, nur gelesen): Stamina 26, Determination 16, Speed 12, Dexterity 12, Health 10, Power 8, Awareness 8, Will 8; **Intelligence, Charisma, Spirit, Torment je 0**. Folge fürs Konzept: Tüfteln und Lesen (B) darf nicht über Intelligence wirken, sondern über Awareness und Dexterity; Dreck-Neigung (Torment, Charisma) bestimmt nur, ob jemand es versucht, der Ausgang läuft über Power, Dexterity, Awareness und Stamina. Sonst kommt die Matrix in der Mechanik nicht an.

| Entscheidung | Neigung aus | Lage, die sie kippt | Im Mockup |
|---|---|---|---|
| Rasten oder durchklettern | Stamina, Determination | Puste unter 40 %, Gegner nah | A1 |
| Stein treten, Seil kappen | Neigung (Torment), Ausgang Power/Dexterity | Wandrichter schaut weg, Gegner direkt darunter | A2, A3, B3 |
| Sprung statt Fußwechsel | Dexterity, Speed | Puste, Matte unten, Zuruf | B2 |
| Lesen, Beta zurufen | Awareness | Zeit im Problem, Teamkollege am Rand | B1 |
| Lücke abwarten oder rennen | Awareness, Will | Takt der Rinne, Abstand zum Gegner | C1 |
| Fahne klauen, Gegner stoßen | Neigung, Ausgang Power | Fahne unbewacht, Richter im Blick | C3 |

## Nähe (gemessen im Mockup)

| Aktion | Akteur und Ziel | Abstand | Sichtbar |
|---|---|---|---|
| A2 Stein | Rahel tritt Block los, Camille darunter | 2,1 m senkrecht | Pille, Abstands-Tag, Stein im Flug, Sturz ins Seil, Ironhoof hält |
| A3 Seil kappen | Devlish am Haken von Camilles Seil | Armlänge am Haken | Pille, Seil-Status „gekappt“, Wandrichter Rot |
| B3 Griff lockern | Ronin am Nachbarproblem, Buttercups Zonengriff | 1,2 m | Tag, Griff dreht durch, Sturz, Spotter fängt |
| C1 Zapfen | Zapfen und Rahel in der Rinne | im Treffer | Warnung 1,4 s, Treffer, Rückfall |
| C2 Brücke | Ironhoof und Devlish Rangeln | Körperkontakt | Rangeln-Bild, Devlish aufs Fangband |
| C3 Fahne | Ironhoof stößt Devlish vom Rand | Körperkontakt | Angriffsbild, Gelb |

## Variante A · Kreuzende Routen (Canyon)

Zwei Seilschaften, je zwei am Seil (Vorsteiger, Zweiter), das Seil ist 9 m lang, zwei Routen, die sich am Kreuzungsband überschneiden. Wer rastet, gewinnt Puste und verliert Vorsprung. Haken setzen kostet Zeit und kürzt den Sturz. Der Wandrichter steht auf einer Plattform und sieht nur einen Ausschnitt (Sichtkegel im Bild, Anzeige „blind“ oder „schaut auf Route Gast“).

1. **Seil ist kurz: ziehen oder warten.** Camille steht am Seilende (9 m), Ironhoof hängt 8 m darunter. Sie ist stark genug und reißt ihn mit hoch, das kostet Puste (30 % auf 18 %). Wartet sie und hilft ihm hoch, verliert sie Zeit. Rahel klettert weiter und zieht davon (34 % Puste). Im Mockup ist das gestellt: Pillen „reißt, zieht Ironhoof mit“ und „wird mitgezogen“, Seil-Anzeige „gespannt, 9 von 9 m, zieht“; Schwächere Kletterer können nicht reißen, sie müssen warten.
2. **Stein vom Blockband.** Rahel ist müde, Camille steigt direkt unter ihr ein. Rahel tritt einen Block los, 2,1 m über Camille, Treffer, Sturz ins Seil, Ironhoof hält. Der Wandrichter schaut zur anderen Route: keine Strafe.
3. **Seil kappen mit Folgen.** Devlish kappt am Haken Camilles Seil. Der Richter sieht es: Rot, Devlish muss absteigen, Camilles Seilschaft ist getrennt und klettert ohne Sicherung.

Stärke: Dreck mit echten Folgen, klare Teamrollen. Risiko: Seil und Sichtkegel sind neue Mechanik, größter Bau.

## Variante B · Boulder-Halle

Vier Probleme nebeneinander, je ein Kletterer je Team und Problem, Spotter und Matten unten. Wertung: Tops vor Zonen vor Versuchen. Rechts liegt eine Griffkarte mit der Reihenfolge Start, 1, 2, 3, Top.

1. **Lesen und Tüfteln.** Suzuna steht sieben Sekunden vor dem Problem, die Griffe leuchten in ihrer Reihenfolge, Buttercup ruft Beta, Top im ersten Versuch.
2. **Sprung oder Fußwechsel.** Yukine hat die Wahl: sicher über drei Fußwechsel oder Dyno zum Top-Griff (2,5 m). Sprung verfehlt, Matte, zweiter Versuch mit dem Gelernten.
3. **Griff gelockert.** Ronin dreht am Nachbarproblem den Zonengriff von Buttercups Route los (1,2 m Abstand). Buttercup stürzt 3,5 m in die Arme von Suzuna, die als Spotter steht. Schiri hat zugesehen: Pfiff, Gelb, der Versuch zählt nicht.

Stärke: günstigste Wände, Tüfteln sofort sichtbar, wenig neue Technik. Risiko: weniger „Wand“-Gefühl, Spannung hängt am Lesen.

## Variante C · Terrassen-Sturm (Eisfall) — von Chris verworfen

Drei Terrassen (Fuß, Mitte, Gipfel), je eine Fahne. Punkte je Sekunde für den, dessen Fahne steckt, Gipfel zählt ab der Glocke doppelt. Dazwischen Fallen im festen Takt: Steinschlag-Rinne (Zapfen alle 5,5 s, Warnung 1,4 s) und die Eisbrücke (Tragkraft 2).

1. **Takt der Rinne.** Rahel rennt los und wird getroffen, stürzt auf die Mitte-Terrasse zurück. Camille wartet und quert in der Lücke.
2. **Brücke trägt zwei.** Ironhoof und Devlish treffen sich mitten auf der Brücke, Rangeln, Ironhoof setzt sich durch, Devlish rutscht aufs Fangband und braucht 8 s zurück.
3. **Fahne am Gipfel.** Ironhoof steckt die Fahne und läutet die Glocke. Devlish reißt die Fahne aus dem Eis und steckt seine. Ironhoof stößt ihn vom Rand: Pfiff vom Gipfelrichter, Gelb.

Stärke: lesbare Fallen („wer wartet, kommt durch“), große Comebacks durch Fahnenwechsel. Risiko: viel Zubehör (Zapfen, Brücke, Fahnen, Glocke), im Gipfelbild stehen vier Figuren eng; im Bau Spuren verteilen.

## Empfehlung (neu nach Chris' Entscheidung)

**A mit Seil-Regel als Hauptformat, B als zweite Variante (Halle), C entfällt.**

- A: Seilschaften, Kreuzungsband, Stein, Seil kappen, dazu die Seil-Regel (begrenzte Länge, ziehen oder warten).
- B: Griff-Rätsel mit Lesen und Zuruf, 2 bis 6 je Team.
- Aus C bleibt nur, was ohnehin in A passt (Eis- oder Wüsten-Kulisse als Optik, keine Fahnen und Terrassen).

Erst Stufe 1 (nur vorhandene Bilder, Requisiten frei bestellbar): Haken, Block, Seil, Matte als Kulissen-Requisiten.

## Preisschild

- **Posen:** keine neuen in Stufe 1. Wünschenswert in Stufe 2 (nur mit Chris' Freigabe): Rasten am Griff, Greifen nach oben, Seil kappen. Ohne sie wirkt Klettern als Nord-Gehen.
- **Requisiten (frei bestellbar, Iso, freigestellt, Bibel-Stil):** Haken, Block, Zapfen, Eisbrücke, Fahne, Matte, Richterplattform. Probe mit 1 Stück, Sichtung, dann Rest.
- **Neu im Rechenkern:** je nach Mischung Seilstatus, Block-Treffer, Zapfen-Takt, Fahnenpunkte, Griff-Reihenfolge, Sichtkegel des Richters. Wertungsänderung mit Stempel und Rückweg, Pp-Abweichung und rho vorher und nachher messen (Mess-Regel: nur nach Chris' Ja). Climbing steht laut `stand-aller-disziplinen.md` mit rho knapp über 0,80 (Beobachtungsliste), Dreck darf das nicht drücken.
- **Zuschauzeit:** 3 bis 5 Minuten heißt: ein Spiel besteht aus einer Wand mit mehreren Etappen (A, C) oder drei Runden Probleme (B).

## Offene Frage an Chris

1. **Seil kappen:** Bleibt es als Dreck-Aktion (Seilschaft wird getrennt, Rot vom Wandrichter), oder soll das Seil nur Zug- und Hilfs-Mechanik sein? Stufe-2-Posen (Rasten, Greifen) bleiben ohne Freigabe aus.

## Sichtprüfung

Geprüft mit Playwright bei 1920×1080 (alle drei Varianten zu je 3 bis 10 Zeitpunkten), 2560×1440 und 1710×1112 (kein Seitenscroll, keine JS-Fehler). Bekannt: im Gipfelbild von C stehen Camille, Ironhoof, Devlish und der Richter dicht; Richter-Plattform in A sieht wie ein Holzbrett aus; bei 1710×1112 scrollt die untere Textspalte etwas.

## Verbrauch (Selbstschätzung)

Etwa 100 % Sonnet, keine Subagenten, grob 8 bis 12 Mio. Tokens (Selbstschätzungen liegen erfahrungsgemäß 5 bis 10-fach zu tief; die echte Zahl steht in der App).
