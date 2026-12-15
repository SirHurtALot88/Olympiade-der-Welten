# Schach: drei Varianten für mehr Spannung (15.12., B und C neu gefasst)

Mockup: `public/mockups/schach-varianten-15-12.html` (Reiter A, B, C; **B und C am 15.12. 11:23 ersetzt**, siehe unten). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie Showcase (PR #2300) und Wettessen (PR #2296). Ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert. Standbilder: `/mnt/project-files/schach-varianten/`.

## Worum es geht

Speed-Schach ist heute Level 1 („sehr schwach“): Brett, Uhr, Bewertungsbalken, das Ergebnis steht vorher fest, die Figuren im Bild sind Beiwerk. Vorgaben (Chris 12.12. und 15.12., Bibel-Kontakt-Check): Dreck am ehesten bei der **Uhr** (herauszögern, Wächter ablenken, damit er das Drücken vergisst), **Figuren klauen, Brett umwerfen und Schachboxen sind raus**. Dazu: sichtbare Interaktion zwischen Figuren und mit Objekten, sichtbar gute Entscheidungen, Tüfteln ist erlaubt (ein Zug darf Sekunden dauern), knappe Momente und Comebacks, 3 bis 5 Minuten, Stufe 1 ohne neue Animationen, Arena isometrisch.

**Bild = Wertung** bleibt der Kern aus dem Iso-Konzept (Steckbrief 20): Jeder Zug wird in dem Moment gewählt, in dem er gezogen wird (Zuggenerator plus flacher Suchbaum, Tiefe nach Awareness, Sicherheit nach Intelligence, Zeitnot macht unsicherer). Die drei Varianten unterscheiden sich nur darin, **wie man diese echte Partie ansieht und wo der Dreck sitzt**. Die Stellungen im Mockup sind gestellt und nur plausibel, nicht geprüft.

## Gemeinsame Grundlage

- **Schachsaal** 24 × 16 m: Steinhalle mit Schachbrett-Fries an Boden und Wänden, Bannern in Teamfarben, Zuschauer vorn. Heim spielt Weiß (orange Ring), Gast Schwarz (blauer Ring), wie schon in der alten Anzeige.
- **Vorhanden und genutzt:** Figuren (Lauf-, Angriffs-, Treffer-Bild), Schachsteine `buehne/schach_weiss.png` und `schach_schwarz.png` (Vorderansicht, sechs Typen), Schachuhr `arena/schach/schachuhr.png`, Hallenboden, Steinwand, Zuschauer. **Gezeichnete Platzhalter:** Podeste, Tische, Kreidetafel, Trommel, Beuteschalen, Rauch, Splitter.
- **Anzeige** wie bei den anderen Varianten-Mockups: links Stand mit Uhren und Bewertungsbalken, Rollen, Verwarnung; rechts oben der Schiedsrichter-Kasten; rechts unten das **Fokus-Brett** (große Brettansicht mit Zugpfeilen, reine Anzeige, wie das Fokus-Brett des alten Speed-Schach; die Arena selbst bleibt isometrisch); unten drei Momente zum Anhaken und der Vier-Minuten-Streifen.
- **Matrix bleibt gesperrt.** Zuggüte und Zugwahl hängen an Intelligence und Awareness, Zeitnot an Will, Weiterspielen in schlechter Stellung an Determination, Bedenkzeit je Zug an Speed, sauberes Drücken an Dexterity (Iso-Konzept, Steckbrief 20). Dreck (Ablenken, Wegschieben) ist eine kleine Zeitwirkung, nie ein eigener Hauptkanal. Vor jedem Bau gilt die Mess-Regel: rho und Pp-Abweichung messen, nur nach Chris' Ja. rho heute 0,91 darf nicht sinken (Gegenmittel: drei Partien je Match, Einzelwertung über die Zuggüte aller Züge).
- **Gelb statt Abzug:** Der Schiri bestraft Dreck mit Zeitgutschrift für den Gegner, nie mit Punktabzug.

## Besetzung 2 bis 6 (Chris 15.12. 11:23: „die Spiele müssen mit 2 bis 6 Personen funktionieren“)

Jede Variante ist so gebaut, dass **jeder Slot eine sichtbare Aufgabe** hat und die Zahl der Spieler nur ändert, wie viele Rollen besetzt sind. Die Besetzung steht auch im Mockup unter „Besetzung 2 bis 6“. Es gibt immer **ein Brett pro Match** (außer A mit vier Spielern), kein Slot steht nur herum.

| Spieler je Team | A · Lebendschach | B · Beratungsschach | C · Wechselschach |
|---|---|---|---|
| 2 | Zieher + Wächter | Kapitän + 1 Berater | 2 lange Schichten |
| 3 | + Ablenker | + 2. Berater | 3 Schichten (so im Mockup) |
| 4 | + zweites Brett mit eigenem Zieher | + Ablenker | 4 kürzere Schichten |
| 5 | + zweiter Wächter | + Wächter an der Uhr | 5 Schichten |
| 6 | + zweiter Ablenker | + 3. Berater (Mehrheit statt Gleichstand) | 6 Schichten, Wartende stören den Wechsel |

Die alten Varianten B (Mannschaftskampf: drei Bretter, ein Spieler je Brett) und C (Tandem: zwei Bretter, Beute über die Schale) fallen weg: Beide hatten feste Brettzahlen und liefen nur ab etwa vier bis sechs Spielern sauber. Ihre Gedanken leben weiter: der Sekundant als Berater in B, die Übergabe zwischen Partnern in C. Die alten Entwürfe stehen im Git-Verlauf (Commit `4b70a5122`).

## Die drei Varianten im Überblick

| | A · Lebendschach | B · Beratungsschach | C · Wechselschach |
|---|---|---|---|
| Idee | Das Brett ist der Kachelboden, die Steine sind Steinfiguren, die von selbst ziehen und sich zertrümmern. Zieher auf dem Podest, Wächter an der Uhr, Ablenker mit Trommel | Ein Brett auf dem Tisch. Der Kapitän zieht, die Berater legen Chips auf die Kandidaten A, B, C an einer Votum-Tafel. Mehrheit zählt, bei Gleichstand der Kapitän | Ein Brett, jeder Spieler spielt eine Schicht. Wechsel mit Abklatschen und kurzer Ansage in der Wechselzone |
| Warum man zuschaut | Zugwahl, Schlag und Zeitnot in einem großen Bild | Man sieht, wer wem rät und wer sich durchsetzt | Die Übergabe ist der Moment: Wer sagt dem Nächsten das Richtige? |
| Dreck | Trommel am Wächter, vergessene Uhr | Ablenker flüstert dem Gegner-Kapitän ins Ohr, dessen Chips verschwinden | Wartender Gegner trommelt in der Wechselzone, die Ansage kommt verstümmelt an |
| Sichtbar gute Entscheidung | Drei Kandidatenpfeile mit Bewertung, der Zieher läuft auf dem Podest und wählt | Chips auf der Tafel, Pfeile im Fokus-Brett, Kapitän schaut von Tafel zu Tafel | Ansage („Gabel auf Dame und Turm!“), Notwechsel mit Kosten auf der eigenen Uhr |
| Team und Solo | Team: Zieher, Wächter, Ablenker; Solo: Zieher mit Wächter | Team: ein Brett, ein Punkt je Partie; Solo: Kapitän allein mit Berater-Zahl 1 | Team: Schichten zählen zusammen; Solo: Zuggüte je Schicht |
| Neu im Kern | Rollen Wächter und Ablenker, Uhr braucht „Zug gedrückt“-Ereignis, Zeitgutschrift | Berater-Abstimmung (Zugliste des Zuggenerators, Mehrheit, Kapitän bei Gleichstand), Störung löscht Stimmen | Schichtwechsel mit Wechselzone, Notwechsel kostet eigene Uhr, Ansage als Zugliste des Vorgängers |
| Neu im Bild | Zwölf Steinfiguren in Iso, Podest, Uhrenpult, Trommel, Splitter | Tisch, zwei Votum-Tafeln mit Chips, Schallringe | Tisch, zwei Wechselmatten, Sprechblasen, Schallringe |
| Aufwand im Bau | hoch (Steinfiguren, Schlag-Effekte) | niedrig bis mittel | mittel |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Die Kurven im Mockup sind gestellt, keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| Lesbar, wer führt | Bewertungsbalken mit Zahl, zwei Uhren groß | Balken, Uhren, Chips an beiden Tafeln | Balken, Uhren, wer am Brett steht („Schicht 2“) |
| Knappe Momente | Uhr 0:06 gegen 0:13 bei Heim +4,4 | Uhr 0:05 gegen 0:09: Heim hat Material, Gast hat Zeit | Uhr 0:06 gegen 0:05 |
| Wendung und Comeback | Gelb schenkt Gast 8 s, Dame fällt, Bauer schlägt Springer zurück | Flüstern räumt die Gast-Tafel, Gelb gibt dem Gast 8 s zurück | Verstümmelte Ansage führt zum falschen Zug (Dh5 statt Lf7+), Gelb gibt Heim 6 s |
| Höhepunkt am Ende | Dame zerspringt (Kamera drauf) | Beide Berater einig, sofort der Turmgewinn | Letzter Wechsel auf eigener Uhr in Zeitnot |
| Vier Minuten ohne Spulen | Jede Partie ein anderer Dreckstrick | Jede Runde andere Berater-Meinungen | Jede Schicht ein neuer Wechsel mit Risiko |
| Nicht gerusht | Zieher tüftelt etwa 5 s | Chips und Entscheidung etwa 3 s | Briefing etwa 1 s je Wechsel, Zug danach 2 bis 3 s |
| Nähe-Regel | Ablenker steht 1,1 m neben dem Wächter, kein Körperkontakt | Ablenker flüstert aus 0,9 m, Berater an der Tafel in 1,5 m | Wechsel und Trommel höchstens 1,2 m neben dem Empfänger |

## Was sich gut mischen lässt (Empfehlung)

Chris sieht bei A die 2-bis-6-Besetzung als erfüllt (11:23), deshalb zuerst A und dazu eine der neuen:

1. **A als Grundlage** (Chris: „gefällt“): Steinfiguren in Iso, Zieher, Wächter, Ablenker, Gelb mit Zeitgutschrift.
2. **B als zweites gezogenes Format.** Der Rat ist die größte Chance auf sichtbare gute Entscheidungen, braucht keine neuen Posen, und der Bau ist klein (Zugliste, Abstimmung, Tafel).
3. **Aus C die Ansage** (der Satz des Vorgängers) als Würze, nicht als eigenes Format: Der Wechsel selbst braucht eine Regel für die Schichtlänge, die man erst messen müsste.

## Offene Fragen an Chris

1. Welche Momente nimmst du mit (Häkchen, die Zeile oben rechts lässt sich kopieren)?
2. Passt „A Grundlage, B als zweites gezogenes Format“, und C nur als Würze?
3. Soll der Ablenker in B und der Störer in C wirklich Gelb mit Zeitgutschrift bekommen, oder (wie beim Showcase) je nach Schiri auch ein paar Punkte verlieren?

## Zum Mockup selbst

- Gestellte Szenen von 26 Sekunden in Schleife, **nichts ist gerechnet**. Figuren und Steine folgen Drehbüchern aus Zeitmarken; Bewertung, Uhren und Matchstand sind frei gesetzt. Die Szenen sind Ausschnitte (A Partie 2 Zug 17, B Partie 2 Zug 14, C Partie 2 mit drei Schichten), der Vier-Minuten-Streifen zeigt die ganze Disziplin.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Halle).
- Aufbau der Datei wie beim Showcase-Mockup: Kern (Halle, Figuren, Effekte, Anzeigen) und Drehbücher (`VAR.A` bis `VAR.C`) getrennt; neu sind Bretter, Steine (`stein`, `zieh`, `schlag`), Zugpfeile, Uhren, das Fokus-Brett sowie für B und C die Votum-Tafel (`votum`) und die Wechselmatten (`matte`).
- Sichtprüfung: je Variante drei Standbilder (`/mnt/project-files/schach-varianten/`) bei 1920×1080; Prüfung auf Überlauf (Panels, Texte, Momente, Streifen, Überlappung der Anzeigen) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112, jeweils drei Varianten zu fünf Zeitpunkten: keine Meldung. Aufnahme: `python3 -m http.server` in `public/`, Playwright, warten auf `window.__bereit`.
- Bekannte Grenzen: Die Steine liegen nur in Vorderansicht vor (für Iso neu zu bestellen); die Figuren haben nur Stehen, Gehen, Angriff und Treffer (Ziehen eines Steins ist das Angriffsbild); der Schiri hat kein Blickbild, sein Blick steht in der Anzeige.
