# Takeshi: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/takeshi-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie das Mini-DM- und Showcase-Mockup (`mini-dm-varianten-15-12.md`). Es ändert nichts an Wertung oder Spiel; alles ist eine gestellte Schleife.

## Worum es geht

Takeshi ist die Mental-Disziplin der Vier-Teams-Gruppe (Hindernislauf, vier Teams je Welle, Punkte 2-1-0-0; bei 5 oder 6 Slots 3 für Rang 1). Heute Level 3 und „alt im Bild“: ein langer Kurs (weit, 3:48 bei k=6, rho 0,89, Pp 8,5), aber die Läufer rennen ihn ab. Es fehlen Objekte, mit denen man etwas tut, und sichtbar gute Entscheidungen.

Chris' Vorgaben (15.12.): Mental heißt **Köpfchen statt Rushen**, ein Rätsel darf mehrere Sekunden dauern. Hindernisse und Fallen sollen benutzbar sein (wie im interaktiven Iso-Mockup `iso-alle-20-12-12.html`). Start und Ziel müssen klar sichtbar sein. Stufe 1: **keine neuen Figuren-Animationen.**

## Gemeinsame Grundlage

- **Kurs** läuft schräg durch die Iso-Welt von links unten nach rechts oben (Welt 62 × 18 m): Startplatz mit Tor „START“ und vier Wellenboxen, Schlamm, Fegekreis, Kanonen-Plattform, Gabelung (Brücke, Türenwand, Schlammpfad), Burghof mit Mauer, Zielband mit Torbogen „ZIEL“. Gemalter Weg, kein Gitter-Look, Zuschauer am Rand, Regie-Kamera folgt der Handlung (auch der Höhe auf der Mauer).
- **Acht Läufer, vier Teams:** D-P Enforcer und Ithuriel, S-C Ronin und Rahel, H-R Devlish und Devastator, N-N Yukine und Suzuna. Vorhandene Figuren, vorhandene Gehen-/Angriff-/Treffer-Bilder.
- **Anzeige** in allen Varianten gleich: links Regel, Warum, Preisschild; Mitte oben die Vier-Teams-Tafel (Platz, Nerven, Raus, Punkte, Kursband mit den Läufern), rechts die Hindernis-Tafel (offen, besetzt, gekappt usw.), unten die drei Momente zum Anklicken, die Vier-Minuten-Streifen (was passiert je Minute, „Kann kippen“) und je Idee das Häkchen „nehme ich mit“. Die Mischung steht oben und wird im Browser gemerkt (`localStorage` `oly-takeshi-varianten-15-12`).
- **KI dynamisch:** Persönlichkeit gibt nur Neigungen, keine festen Anteile. Jede Figur wählt in jeder Lage neu nach `Nutzen = Lage × Neigung + Beziehung − Risiko` (Muster `kampfsystem-leicht`, Abschnitt 7.1). Beispiel: ein Hasardeur nimmt die Brücke auch vorn liegend, eine Vorsichtige wartet auch hinten.
- **Matrix bleibt gesperrt** (Will 22, Determination 18, Charisma 14, Intelligence 11, Awareness 8, Torment 7, Stamina 6, Dexterity 6, Health 4, Speed 4). Die Fallen und Hindernisse sollen diese Gewichte tragen: Takt lesen und Wahl treffen über Intelligence und Awareness, Aushalten und Warten über Will und Determination, Helfen und Kapitän über Charisma, Klettern und Balancieren über Dexterity. Wie viel davon in der Rechnung ankommt, wird erst nach Chris' Ja gemessen.
- **Falle heißt immer:** sichtbarer Takt oder Vorwarnung, fester Schaden, kein Würfel. Wer hineinläuft, obwohl es warnt, hat es selbst gewählt.
- **Jede gerechnete Aktion ist sichtbar** (Chris-Regel 13.12.): Arm, Kanonenkugel, Tür, Seil, Leiter haben Akteur und Ziel im selben Bild, die Kamera hält kurz drauf.

## Die drei Varianten im Überblick

| | A · Takt lesen | B · Zwei Wege | C · Räuberleiter |
|---|---|---|---|
| Idee in einem Satz | Ein Fegearm und eine Kanone laufen im sichtbaren Takt; wer liest, springt im richtigen Moment, wer drängelt, stolpert | Der Kurs teilt sich in Brücke, Türenwand und Schlammpfad; jeder wählt nach Mut, Kopf oder Ausdauer | Eine Burgmauer: allein 9 s, mit Räuberleiter 3 s, am Seil immer nur einer; Helfen oder Vorlaufen? |
| Warum man zuschaut | Man rechnet den Takt mit und sieht, wer zu früh dran ist | Man sieht, wer sich verwählt, und wer das Seil kappt | Man sieht, wer wartet und wer sabotiert, Fotofinish am Zielband |
| Moment 1 | Draufgänger gegen Taktgeber (Enforcer wird gefegt, −12 Nerven) | Die Wahl am Wegweiser | Die Räuberleiter (Ronin zieht Rahel hoch) |
| Moment 2 | Der Schubser (Devastator schubst Ronin in den Takt, −15) | Die richtige Tür (Wand, Pappe, echte Tür) | Wer wartet? (Yukine zieht Suzuna hoch, 6 s) |
| Moment 3 | Die Kanone zielt auf den Ersten (1,5 s Einschlag) | Das Seil wird gekappt (Enforcer fällt, raus) | Die Leiter wird umgestoßen (Gelb, Fotofinish) |
| Entscheidung des Managers | Wann laufe ich los, führe ich oder lasse ich den anderen vor | Welchen Weg wähle ich, kappe ich das Seil | Helfe ich oder laufe ich vor, wer klettert am Seil |
| Neu im Kern | Wellenstart, Fegearm (3,6 s), Kanone zielt auf Führenden, Schubsen | Gabelung mit drei gleich langen Wegen, Wissen aus den Fehlern der Vorgänger, Seil kappen | Mauer 2,6 m, Räuberleiter, Kletterseil (einer), Helferpunkte, Zielband mit Zeit |
| Neu im Bild | Fegearm mit rotem Keil, Zifferblatt, Kanone mit Ring | Brücke, Türenwand, Wegweiser, Seil | Burgmauer, Seil, Zielband, Torbogen |
| Aufwand im Bau | mittel | mittel bis hoch | mittel (Wertungsregel Helfen braucht Stempel) |

## Spannungs-Check (Chris' Prämissen, 15.12.)

| Kriterium | A | B | C |
|---|---|---|---|
| Start und Ziel klar sichtbar (Tor, Banner, Zielband) | ja | ja | ja |
| Benutzbare Hindernisse | Fegearm, Kanone | Brücke, Türen, Seil | Leiter, Seil, Mauer |
| Gute Entscheidung sichtbar (Mental) | Takt lesen, rechtzeitig springen | Weg wählen, warten, kappen | Helfen oder vorlaufen |
| Tüfteln erlaubt, kein Rushen | Rennen wird gefegt, Warten lohnt | Lesen der Türen dauert 3 s | Leiter und Seil brauchen Zeit |
| Comeback möglich | Kanone trifft den Ersten, Hintermann holt auf | Fehler kosten 3 bis 8 s, Schlamm holt auf | Wartende Teams kommen zusammen ins Ziel |
| Dynamische KI (Neigungen) | ja | ja (Hasardeur, Vorsichtige) | ja (Helfer, Einzelgänger) |
| Bild gleich Wertung | Arm gefegt = Treffer-Bild, Kanone = Einschlag | Fall = Treffer-Bild plus Spritzer | Leiter = Gelb, Helfer = Punkt |
| Ohne neue Animation | ja | ja | ja (Klettern = Gehen mit Höhe) |

## Nähe-Regel: gemessene Abstände

Das Mockup misst selbst (`?pruefe=1`, `window.__pruefe()`): Kontakt nur bei echter Nähe, kein Läufer überlagert einen anderen, kein Sprung schneller als 5,6 m/s (ausgenommen Verstecken in der Auszeit), niemand läuft durch den Fegearm, ohne zu springen oder gesetzt gefegt zu werden.

- **A:** Fegearm 0,5 m (Enforcer und Ronin), Schubser 0,99 m, Kanone 1,23 m. Alle innerhalb der Grenzen (1,4 bis 1,8 m).
- **B:** Tür C 1,18 m, Tür A 0,26 m, Tür B 0,26 m, Seil kappen 1,32 m. Alle in Grenzen.
- **C:** Räuberleiter 0,59 m, Hand reichen 0,91 m, Mauer 0,8 m, Seil 0,64 bis 0,68 m, Schubser 1,06 m. Alle in Grenzen.
- Keine Überlagerungen, keine Tempo-Verstöße, keine Armkontakte ohne Sprung in A, B und C.

## Variante A · Takt lesen

Welle 1 startet in vier Boxen am Tor. Der Fegearm dreht sich in 3,6 s, ein roter Keil leuchtet vor ihm. Wer hinschaut, springt im richtigen Moment; wer rennt, wird gefegt (Treffer-Bild, −12 Nerven). Die Kanone zielt auf den Führenden, der Ring rastet nach 1,5 s ein, der Führende sieht ihn und weicht aus oder bekommt den Einschlag. Wer hinten steckt, darf einen Zögerer in den Takt schubsen (Schubser, schreibt dem Schubser die Falle gut). Welle 2 wartet am Start und sieht zu.

## Variante B · Zwei Wege

Hinter dem Wegweiser drei Wege gleicher Länge: **Brücke** (schnell, wackelt, Fall = raus), **Türenwand** (eine echte Tür, eine Pappe, eine Wand; wer wartet, liest Staub und Lichtspalt in 3 s), **Schlammpfad** (langsam, sicher). Wer die Brücke überquert hat, kann das Halteseil kappen und einen Verfolger ins Wasser schicken, der gefallene Läufer sitzt dann auf der Aus-Bank. Wissen aus den Fehlern der Vorgänger fließt in die nächste Wahl ein.

## Variante C · Räuberleiter

Die Burgmauer ist 2,6 m hoch und glatt. Allein: 9 s, drei Anläufe (Enforcer prallt dreimal ab). Mit Räuberleiter: 3 s, der Helfer steht still und bekommt einen **Helferpunkt**. Am Kletterseil: 4 s, immer nur einer. Wer wartet, verliert Zeit, gewinnt aber Anschluss. Wer eine Leiter umstößt, bekommt Gelb. Das Zielband misst die Zeit, das Fotofinish entscheidet knappe Plätze.

## Entscheidung Chris (15.12., 12:36)

„B ist super, A ist auch gut und C auch. Ich will das alles.“ Damit gilt: **A, B und C kommen alle als Stationen auf einem Kurs, mit allen Momenten.** Chris will außerdem, dass daraus ein **Pool an Hindernissen** wird, aus dem mehrere Strecken zusammengesetzt werden; jedes Hindernis verlangt andere Stats, sodass jemand, der an Hindernis 1 schnell ist, am letzten Zeit verlieren kann. Der Pool (mehr Hindernisse in dieser Qualität, wechselnde Strecken, Stat-Profil je Hindernis) wird als eigenes Konzept in einem separaten Thread ausgearbeitet und steht nicht in dieser Doku.

## Antworten Chris (15.12., 13:10)

- **Kein Ausscheiden.** Wer von der Brücke fällt, muss von vorne noch einmal ran, bis er es geschafft hat. Die Aus-Bank in Variante B wird damit zu „zurück an den Anfang des Hindernisses“, die Spalte „Raus“ in der Tafel entfällt oder zählt Fehlversuche. Das Seilkappen bleibt, es kostet den Verfolger Zeit statt ihn zu entfernen.
- **Helfen bringt immer Helferpunkte** (Mauer, Räuberleiter, Seil, jede Hilfe). Daraus wird eine Auszeichnung **Helfer der Saison**, die bei den Top-Playern mitgeführt wird (Support-Spalte, Spielerakte, Rekordbuch; passt zu „Hilfsbereitester der Saison“ aus der Teamhilfe-Entscheidung vom 13.12.).

## Was sich gut mischen lässt (Empfehlung)

Die drei Varianten sind drei Stationen desselben Kurses und widersprechen sich nicht:

1. **A als Anfang:** Wellenstart und Fegearm (Takt lesen) bringen sofort Spannung. Die Kanone ist der Treiber für Führungswechsel.
2. **B in der Mitte:** Die Gabelung ist der Mental-Moment, hier zeigt sich die Persönlichkeit.
3. **C als Finale:** Mauer mit Räuberleiter und Fotofinish. Das ist die Strecke, auf der Helfen sichtbar etwas bringt (Teamhilfe, Support-Spalte).

Empfehlung: **A + B + C als drei Stationen, zuerst die Mauer (C) bauen**, weil Helfen den größten Bedarf deckt („Interaktion mit Objekten, sichtbar gute Entscheidungen“) und die Mauer die geringste Wertungsänderung braucht. Danach die Gabelung, zuletzt Fegearm und Kanone.

## Risiken (Einschätzung, nicht gemessen)

- Jede Wertungsänderung braucht Stempel (z. B. `takeshiRegel`), Rückweg-Schalter (z. B. `OLY_TAKESHI_…=alt`), neuen Fingerabdruck und eine Messung (rho ≥ 0,75 hart, Ziel über 0,80; Pp ≤ 25). **Gemessen wird nur nach Chris' Ja.**
- Fegearm und Kanone sind Takt, kein Würfel; sie dürfen den Star nicht systematisch bevorzugen oder bestrafen (Sonde nötig).
- Mauer und Seil: die Zeit der Räuberleiter darf die Dauer nicht über 5 Minuten schieben (Messung `miss-spieldauer-gebucht.mjs`).
- Das Ausscheiden (Brücke, Wasser) ist die härteste Regel: Es entscheidet über Spannung und Fairness.

## Was es bräuchte (Preisschild, gemeinsam)

- **Stufe 1, keine neue Figuren-Animation.** Gehen, Angriff, Treffer, Tod aus dem Bestand; Klettern ist Gehen mit steigender Höhe.
- **Requisiten** (frei bestellbar, Iso, freigestellt, PixelLab; hier Platzhalter, alles gezeichnet): Fegearm mit Nabe, Kanone, Wackelbrücke, Türenwand, Wegweiser, Kletterseil, Burgmauer mit Zinnen, Zielband, Torbogen, Startgatter, Aus-Bank.
- **Effekte:** Staub, Splitter, Papierfetzen, Wasserspritzer, Zielring, Kugeleinschlag.
- Eine Klettern-Animation wäre ein späterer Schub (nur mit Chris' Freigabe, Kosten vorher schätzen).

## Offene Fragen an Chris

1. **Mischung:** entschieden (Chris 15.12.): alle drei als Stationen eines Kurses, alle Momente. Offen bleibt nur die Baureihenfolge (Empfehlung: Mauer zuerst).
2. **Raus:** entschieden (Chris 15.12. 13:10), siehe oben.
3. **Helfen:** entschieden (Chris 15.12. 13:10), siehe oben.

## Zum Mockup selbst

Datei `public/mockups/takeshi-varianten-15-12.html`, eigenständig, kein Server nötig (lädt nur vorhandene Sprites unter `public/sprites/`). Aufruf: `?v=A|B|C`, `&t=<Sekunde>` springt in die Szene, `&pause=1` hält an, `&karte=1` zeigt den ganzen Kurs, `&pruefe=1` die Abstandsmessung. Schleifen: A 28 s, B 24 s, C 27 s. Aufnahmen 1920 × 1080, 2560 × 1440 und 1710 × 1112 geprüft, keine Skriptfehler. Standbilder: `/mnt/project-files/takeshi-varianten/`.

## Verbrauch

Grobe Selbstschätzung (App-Zahlen liegen erfahrungsgemäß höher): etwa 100 % Sonnet 5.5, keine Subagenten, rund 15 bis 25 Mio. Tokens inklusive Grundlast. Kein Opus, kein Fable.
