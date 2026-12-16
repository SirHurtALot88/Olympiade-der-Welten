# Schach: drei Varianten für mehr Spannung (15.12., B und C neu gefasst)

Mockup: `public/mockups/schach-varianten-15-12.html` (Reiter A, B, C; **B und C am 15.12. 11:23 ersetzt, C um 12:12 noch einmal zu „Brettduelle“**, siehe unten). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie Showcase (PR #2300) und Wettessen (PR #2296). Ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert. Standbilder: `/mnt/project-files/schach-varianten/`.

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

| Spieler je Team | A · Lebendschach | B · Beratungsschach | C · Brettduelle |
|---|---|---|---|
| 2 | Zieher + Wächter | Kapitän + 1 Berater | 2 Bretter, 1 Welle |
| 3 | + Ablenker | + 2. Berater | 2 Bretter, dann 1 Brett (so im Mockup) |
| 4 | + zweites Brett mit eigenem Zieher | + Ablenker | 2 Wellen zu 2 Brettern |
| 5 | + zweiter Wächter | + Wächter an der Uhr | Wellen 2 + 2 + 1 |
| 6 | + zweiter Ablenker | + 3. Berater (Mehrheit statt Gleichstand) | 3 Wellen zu je 2 Brettern (Chris 12:12: zwei Bretter zugleich zeigen, nicht sechs) |

Die alten Varianten B (Mannschaftskampf) und C (Tandem) fielen weg. **Korrektur 12:12:** Ein Brett je Spieler passt genau auf 2 bis 6 Slots, die Begründung „nur ab 4 bis 6“ war falsch. Daraus wurde die jetzige C (Brettduelle). Das Wechselschach (Schichten, Übergabe) ist im Git-Verlauf (Commit `027f8e11a`), nur die Ansage lebt als mögliche Würze weiter. Die alten Entwürfe stehen im Git-Verlauf (Commit `4b70a5122`).

## Die drei Varianten im Überblick

| | A · Lebendschach | B · Beratungsschach | C · Brettduelle |
|---|---|---|---|
| Idee | Das Brett ist der Kachelboden, die Steine sind Steinfiguren, die von selbst ziehen und sich zertrümmern. Zieher auf dem Podest, Wächter an der Uhr, Ablenker mit Trommel | Ein Brett auf dem Tisch. Der Kapitän zieht, die Berater legen Chips auf die Kandidaten A, B, C an einer Votum-Tafel. Mehrheit zählt, bei Gleichstand der Kapitän | Jeder Spieler hat ein eigenes Brett gegen sein Gegenüber, jedes Brett gibt einen Teampunkt. Gezeigt werden zwei Bretter zugleich, die Wartenden folgen in Wellen (eine Welle etwa 80 s, sechs Spieler = drei Wellen = rund vier Minuten) |
| Warum man zuschaut | Zugwahl, Schlag und Zeitnot in einem großen Bild | Man sieht, wer wem rät und wer sich durchsetzt | Echte Duelle, jeder spielt selbst, und die Wartenden entscheiden sich: helfen oder stören |
| Dreck | Trommel am Wächter, vergessene Uhr | Ablenker flüstert dem Gegner-Kapitän ins Ohr, dessen Chips verschwinden | Wartender Gegner trommelt an der Uhr, der Spieler vergisst das Drücken |
| Sichtbar gute Entscheidung | Drei Kandidatenpfeile mit Bewertung, der Zieher läuft auf dem Podest und wählt | Chips auf der Tafel, Pfeile im Fokus-Brett, Kapitän schaut von Tafel zu Tafel | Rat des Wartenden am Nachbarbrett (De7 statt Dh4), Pfeile beider Bretter im Fokus-Brett |
| Team und Solo | Team: Zieher, Wächter, Ablenker; Solo: Zieher mit Wächter | Team: ein Brett, ein Punkt je Partie; Solo: Kapitän allein mit Berater-Zahl 1 | Team: ein Punkt je Brett; Solo: das eigene Brett |
| Neu im Kern | Rollen Wächter und Ablenker, Uhr braucht „Zug gedrückt“-Ereignis, Zeitgutschrift | Berater-Abstimmung (Zugliste des Zuggenerators, Mehrheit, Kapitän bei Gleichstand), Störung löscht Stimmen | Mehrere Bretter je Match, Wellen, Rat des Wartenden als Hinweis auf die Zugliste |
| Neu im Bild | Zwölf Steinfiguren in Iso, Podest, Uhrenpult, Trommel, Splitter | Tisch, zwei Votum-Tafeln mit Chips, Schallringe | Zwei Tische mit Brett und Uhr, Sprechblasen, Schallringe |
| Aufwand im Bau | hoch (Steinfiguren, Schlag-Effekte) | niedrig bis mittel | niedrig bis mittel |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Die Kurven im Mockup sind gestellt, keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| Lesbar, wer führt | Bewertungsbalken mit Zahl, zwei Uhren groß | Balken, Uhren, Chips an beiden Tafeln | Balken und Uhr für Brett 1, Uhr für Brett 2, Wartende in der Anzeige |
| Knappe Momente | Uhr 0:06 gegen 0:13 bei Heim +4,4 | Uhr 0:05 gegen 0:09: Heim hat Material, Gast hat Zeit | Brett 1 Uhr 0:03 gegen 0:02 |
| Wendung und Comeback | Gelb schenkt Gast 8 s, Dame fällt, Bauer schlägt Springer zurück | Flüstern räumt die Gast-Tafel, Gelb gibt dem Gast 8 s zurück | Vergessene Uhr an Brett 2, Gelb gibt dem Gast 8 s zurück |
| Höhepunkt am Ende | Dame zerspringt (Kamera drauf) | Beide Berater einig, sofort der Turmgewinn | Beide Uhren an Brett 1 unter 0:04, Welle 2 spielt Helfer gegen Störer |
| Vier Minuten ohne Spulen | Jede Partie ein anderer Dreckstrick | Jede Runde andere Berater-Meinungen | Jede Welle neue Paarungen, Helfer und Störer treffen aufeinander |
| Nicht gerusht | Zieher tüftelt etwa 5 s | Chips und Entscheidung etwa 3 s | Zugwahl etwa 3 s, Rat 1 bis 2 s |
| Nähe-Regel | Ablenker steht 1,1 m neben dem Wächter, kein Körperkontakt | Ablenker flüstert aus 0,9 m, Berater an der Tafel in 1,5 m | Rat aus 1,3 m, Trommel aus 1,1 m an der Uhr |

## Was die Wartenden tun (Chris 15.12. 12:19)

Bei mehr als zwei Spielern spielen zwei an den Brettern, die anderen warten und haben je nach **Charakter** etwas zu tun, damit auch die netteren Figuren eine Rolle haben, wenn sie sich nicht wehren müssen:

| Rolle | Was man sieht | Wirkung (Vorschlag, nicht gemessen) |
|---|---|---|
| Stören | Trommel an der Uhr des Gegners, Zurufe | vergessenes Drücken, kleine Zeitwirkung, Schiri kann Gelb geben |
| Schubsen | Wartende rempeln einander (nur bei echter Nähe, höchstens 1,4 m) | keine Wertung, nur Bild und Stimmung, Rempler stehen kurz im Weg des Schiris |
| Zusehen | steht still am Brett und schaut | keine Wirkung, sorgt für Ruhe und gute Kameras |
| Zugwahl lernen | schaut dem Nachbarbrett zu, Kandidatenpfeile erscheinen beim Zuschauer | kleiner Vorteil im eigenen Duell der nächsten Welle (Vorschlag: besserer Blick auf die ersten Züge, nur nach Messung und Chris' Ja) |
| Raten | spricht den Zug am Nachbarbrett an | wie im Mockup, der Rat wird nur angenommen, nicht erzwungen |

Wer was tut, wählt die Figur nach Verhalten und Charakter, nicht nach Spielerwert: Matrix und Wertung bleiben unangetastet. Ein Schubser oder Störer bleibt für den Schiri sichtbar, die Strafe ist wie überall Gelb mit Zeitgutschrift.

## Was sich gut mischen lässt (Empfehlung)

Chris 12:12: „Duelle an den Brettern, bei 6 Spielern zwei Bretter zugleich.“ Daraus folgt:

1. **A als Grundlage** (Chris: „gefällt“): Steinfiguren in Iso, Zieher, Wächter, Ablenker, Gelb mit Zeitgutschrift.
2. **C (Brettduelle) als Grundlage für 2 bis 6.** Jeder spielt selbst, die Wertung bleibt nach Spieler gerechnet, ohne Matrix-Eingriff. Der Rat der Wartenden aus B ist der Zusatz.
3. **A als gezogenes Format** für den Schauwert, B (Beratungsschach) nur wenn Chris die Chip-Tafel mag.

## Offene Fragen an Chris

1. Welche Momente nimmst du mit (Häkchen, die Zeile oben rechts lässt sich kopieren)?
2. Passt „C Grundlage mit Rat der Wartenden, A als gezogenes Format, B optional“?
3. Soll der Störer in B und C wirklich Gelb mit Zeitgutschrift bekommen, oder (wie beim Showcase) je nach Schiri auch ein paar Punkte verlieren?

## Entscheidung von Chris (15.12.)

- **A gut** (erfüllt 2 bis 6 Spieler). B (Beratungsschach) bleibt nur Option.
- **C wird Brettduelle:** zwei Bretter zugleich, jeder spielt sein eigenes Duell, Wartende folgen in Wellen (12:12, 12:19: „eigentlich gar nicht schlecht“).
- **Wartende** nerven, schubsen sich, sehen brav zu oder lernen Spielzüge, damit auch nettere Charaktere etwas zu tun haben, wenn sie sich nicht wehren müssen (Abschnitt „Was die Wartenden tun“).
- **Alle Momente** (A, B, C) werden mitgenommen.
- Stand: nur Mockup und Doku, kein Bau, keine Messung, kein Mockup-Umbau. Chris antwortet künftig im jeweiligen Thread, der Koordinator sammelt und plant den Bau gesammelt. **Chris 16.12. 12:17:** (1) Der Störer **kann auch Punkte verlieren, wenn der Schiri es so auslegt** (Gelb mit Zeitgutschrift bleibt der Normalfall). (2) „Spielzüge lernen“ **darf einen kleinen Vorteil bringen**, wenn der Wartende sich darauf konzentrieren kann, aber nicht zwangsläufig: Er braucht Auffassungsgabe (**Awareness, Intelligence**). **Determination oder Will** helfen den aktiven Spielern, sich nicht ablenken zu lassen. Matrix bleibt gesperrt: Die Wirkung hängt an den schon für Schach gezählten Attributen, neue Gewichte nur über einen Override auf tieferer Ebene, Messung nur nach Chris\' Ja.

**Vorläufig (Koordinator 16.12.):** Es gilt der Dreck-Katalog (PR #2362): Der Störer bekommt Gelb, die Strafe hängt vom Schiri ab. „Spielzüge lernen“ kommt nur nach Messung und Chris' Ja. Beide Fragen nimmt der Koordinator in den gesammelten Bau mit.

## Zum Mockup selbst

- Gestellte Szenen von 26 Sekunden in Schleife, **nichts ist gerechnet**. Figuren und Steine folgen Drehbüchern aus Zeitmarken; Bewertung, Uhren und Matchstand sind frei gesetzt. Die Szenen sind Ausschnitte (A Partie 2 Zug 17, B Partie 2 Zug 14, C Welle 1 von 2 mit zwei Brettern), der Vier-Minuten-Streifen zeigt die ganze Disziplin.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Halle).
- Aufbau der Datei wie beim Showcase-Mockup: Kern (Halle, Figuren, Effekte, Anzeigen) und Drehbücher (`VAR.A` bis `VAR.C`) getrennt; neu sind Bretter, Steine (`stein`, `zieh`, `schlag`), Zugpfeile, Uhren, das Fokus-Brett sowie für B die Votum-Tafel (`votum`) und für C zwei Tische mit Brett und Uhr.
- Sichtprüfung: je Variante drei Standbilder (`/mnt/project-files/schach-varianten/`) bei 1920×1080; Prüfung auf Überlauf (Panels, Texte, Momente, Streifen, Überlappung der Anzeigen) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112, jeweils drei Varianten zu fünf Zeitpunkten: keine Meldung. Aufnahme: `python3 -m http.server` in `public/`, Playwright, warten auf `window.__bereit`.
- Bekannte Grenzen: Die Steine liegen nur in Vorderansicht vor (für Iso neu zu bestellen); die Figuren haben nur Stehen, Gehen, Angriff und Treffer (Ziehen eines Steins ist das Angriffsbild); der Schiri hat kein Blickbild, sein Blick steht in der Anzeige.
