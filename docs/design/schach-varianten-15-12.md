# Schach: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/schach-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie Showcase (PR #2300) und Wettessen (PR #2296). Ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert. Standbilder: `/mnt/project-files/schach-varianten/`.

## Worum es geht

Speed-Schach ist heute Level 1 („sehr schwach“): Brett, Uhr, Bewertungsbalken, das Ergebnis steht vorher fest, die Figuren im Bild sind Beiwerk. Vorgaben (Chris 12.12. und 15.12., Bibel-Kontakt-Check): Dreck am ehesten bei der **Uhr** (herauszögern, Wächter ablenken, damit er das Drücken vergisst), **Figuren klauen, Brett umwerfen und Schachboxen sind raus**. Dazu: sichtbare Interaktion zwischen Figuren und mit Objekten, sichtbar gute Entscheidungen, Tüfteln ist erlaubt (ein Zug darf Sekunden dauern), knappe Momente und Comebacks, 3 bis 5 Minuten, Stufe 1 ohne neue Animationen, Arena isometrisch.

**Bild = Wertung** bleibt der Kern aus dem Iso-Konzept (Steckbrief 20): Jeder Zug wird in dem Moment gewählt, in dem er gezogen wird (Zuggenerator plus flacher Suchbaum, Tiefe nach Awareness, Sicherheit nach Intelligence, Zeitnot macht unsicherer). Die drei Varianten unterscheiden sich nur darin, **wie man diese echte Partie ansieht und wo der Dreck sitzt**. Die Stellungen im Mockup sind gestellt und nur plausibel, nicht geprüft.

## Gemeinsame Grundlage

- **Schachsaal** 24 × 16 m: Steinhalle mit Schachbrett-Fries an Boden und Wänden, Bannern in Teamfarben, Zuschauer vorn. Heim spielt Weiß (orange Ring), Gast Schwarz (blauer Ring), wie schon in der alten Anzeige.
- **Vorhanden und genutzt:** Figuren (Lauf-, Angriffs-, Treffer-Bild), Schachsteine `buehne/schach_weiss.png` und `schach_schwarz.png` (Vorderansicht, sechs Typen), Schachuhr `arena/schach/schachuhr.png`, Hallenboden, Steinwand, Zuschauer. **Gezeichnete Platzhalter:** Podeste, Tische, Kreidetafel, Trommel, Beuteschalen, Rauch, Splitter.
- **Anzeige** wie bei den anderen Varianten-Mockups: links Stand mit Uhren und Bewertungsbalken, Rollen, Verwarnung; rechts oben der Schiedsrichter-Kasten; rechts unten das **Fokus-Brett** (große Brettansicht mit Zugpfeilen, reine Anzeige, wie das Fokus-Brett des alten Speed-Schach; die Arena selbst bleibt isometrisch); unten drei Momente zum Anhaken und der Vier-Minuten-Streifen.
- **Matrix bleibt gesperrt.** Zuggüte und Zugwahl hängen an Intelligence und Awareness, Zeitnot an Will, Weiterspielen in schlechter Stellung an Determination, Bedenkzeit je Zug an Speed, sauberes Drücken an Dexterity (Iso-Konzept, Steckbrief 20). Dreck (Ablenken, Wegschieben) ist eine kleine Zeitwirkung, nie ein eigener Hauptkanal. Vor jedem Bau gilt die Mess-Regel: rho und Pp-Abweichung messen, nur nach Chris' Ja. rho heute 0,91 darf nicht sinken (Gegenmittel: drei Partien je Match, Einzelwertung über die Zuggüte aller Züge).
- **Gelb statt Abzug:** Der Schiri bestraft Dreck mit Zeitgutschrift für den Gegner, nie mit Punktabzug.

## Die drei Varianten im Überblick

| | A · Lebendschach | B · Mannschaftskampf | C · Tandem |
|---|---|---|---|
| Idee | Das Brett ist der Kachelboden, die Steine sind Steinfiguren, die von selbst ziehen und sich zertrümmern. Zieher auf dem Podest, Wächter an der Uhr, Ablenker mit Trommel | Drei Bretter an Stehtischen, ein Spieler je Team und Brett, Sekundant mit Kreidetafel, Fokus-Brett für die Zugwahl | Zwei Bretter, Partner nebeneinander. Geschlagene Steine wandern über die Schale zum Partner und werden am anderen Brett eingesetzt, mit Zurufen |
| Warum man zuschaut | Zugwahl, Schlag und Zeitnot in einem großen Bild | Drei Duelle, das letzte entscheidet | Zwei Partner müssen sich in Sekunden einigen, ein Schlag ist ein Angriff am Nachbarbrett |
| Dreck | Trommel am Wächter, vergessene Uhr | Uhr wegschieben, Rauch pusten, Schiri sieht nur einen Blick | Zuruf-Zank („Schach! Nicht jetzt!“) |
| Sichtbar gute Entscheidung | Drei Kandidatenpfeile mit Bewertung, der Zieher läuft auf dem Podest und wählt | Kreidetafel, Blick vom Brett zur Tafel, Pfeile im Fokus-Brett | Drei leuchtende Felder für den Einwurf, Partner wählt die Gabel |
| Team und Solo | Team: Zieher, Wächter, Ablenker je Team; Solo: Zieher allein mit Wächter | Team: Brettpunkte; Solo: das eigene Brett | Team: Tandem-Punkt für beide Partner; Solo: Zuggüte plus Beutebeitrag |
| Neu im Kern | Rollen Wächter und Ablenker, Uhr braucht „Zug gedrückt“-Ereignis, Zeitgutschrift | Mehrere Bretter je Match, Sekundant, Schiri-Blick | Beute-Schale, Einwurf-Zug (Drop) im Zuggenerator, Zurufe; größter Rechenbau |
| Neu im Bild | Zwölf Steinfiguren in Iso, Podest, Uhrenpult, Trommel, Splitter | Stehtisch, Kreidetafel, Rauch | Doppeltisch, Beuteschalen |
| Aufwand im Bau | hoch (Steinfiguren, Schlag-Effekte) | niedrig bis mittel | mittel bis hoch (Drop-Regel) |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Die Kurven im Mockup sind gestellt, keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| Lesbar, wer führt | Bewertungsbalken mit Zahl, zwei Uhren groß | Balken und Uhren für Brett 1, Matchstand (Heim 1 : 1 Gast) | Balken, Uhren je Brett, Inhalt beider Schalen |
| Knappe Momente | Uhr 0:06 gegen 0:13 bei Heim +4,4 | 0:05 gegen 0:05 | beide Uhren unter 0:05, zwei Schachs zugleich |
| Wendung und Comeback | Gelb schenkt Gast 8 s, Dame fällt, Bauer schlägt Springer zurück, Rahel kündigt Revanche an | Aufgabe an Brett 3 dreht das Match auf 1 : 1 | Läufer-Einwurf mit Schach gegen die Dame-Beute |
| Höhepunkt am Ende | Dame zerspringt (Kamera drauf) | Brett 1 entscheidet allein | Zwei Einwürfe gleichzeitig |
| Vier Minuten ohne Spulen | Jede Partie ein anderer Dreckstrick | Jede Runde andere Bretter im Blick | Jede Runde neue Beute |
| Nicht gerusht | Zieher tüftelt etwa 5 s | Tafel und Blickwechsel etwa 5 s | Partner prüft drei Felder etwa 3 s |
| Nähe-Regel | Ablenker steht 1,1 m neben dem Wächter, kein Körperkontakt | Rauch aus 1,2 m, Uhr in 1,4 m Reichweite | Schalen in 1,3 m Reichweite beider Partner |

## Was sich gut mischen lässt (Empfehlung)

1. **B als Grundlage.** Billigster Bau, kein neuer Figurenkern, die echte Zugwahl ist im Fokus-Brett am besten zu lesen, Team (Brettpunkte) und Solo (ein Brett) sind sofort da, und die Slots 2 bis 6 entsprechen Brettern.
2. **A als gezogenes Format** („Lebendschach-Blitz“) für den Schauwert: Steinfiguren in Iso und der Schlag mit Splitterkamera sind das, was man in der Raute wirklich sehen will. Aus A in B übernehmen: Zug-Kandidatenpfeile mit Bewertung und das Gelb mit Zeitgutschrift.
3. **C nur, wenn Chris das Tauschschach mag.** Es ist die stärkste Interaktion zwischen Teamkollegen, braucht aber den Einwurf als neue Zugart und den größten Rechenbau; sinnvoll erst ab vier Slots.

## Offene Fragen an Chris

1. Welche Momente nimmst du mit (Häkchen, die Zeile oben rechts lässt sich kopieren)?
2. Grundlage B (Tisch plus Fokus-Brett), und A als zweites, gezogenes Lebendschach-Format: passt das?
3. Ist Tandem (C) ein Wunsch oder nur ein Gedankenspiel?

## Zum Mockup selbst

- Gestellte Szenen von 26 Sekunden in Schleife, **nichts ist gerechnet**. Figuren und Steine folgen Drehbüchern aus Zeitmarken; Bewertung, Uhren und Matchstand sind frei gesetzt. Die Szenen sind Ausschnitte (A Partie 2 Zug 17, B ein auf 26 Sekunden gerafftes Duell, C Runde 2), der Vier-Minuten-Streifen zeigt die ganze Disziplin.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Halle).
- Aufbau der Datei wie beim Showcase-Mockup: Kern (Halle, Figuren, Effekte, Anzeigen) und Drehbücher (`VAR.A` bis `VAR.C`) getrennt; neu sind Bretter, Steine (`stein`, `zieh`, `schlag`), Zugpfeile, Uhren und das Fokus-Brett.
- Sichtprüfung: je Variante drei bis vier Standbilder bei 1920×1080; Prüfung auf Überlauf (Panels, Texte, Momente, Streifen, Überlappung der Anzeigen) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112, jeweils drei Varianten zu fünf Zeitpunkten: keine Meldung. Aufnahme: `python3 -m http.server` in `public/`, Playwright, warten auf `window.__bereit`.
- Bekannte Grenzen: Die Steine liegen nur in Vorderansicht vor (für Iso neu zu bestellen); die Figuren haben nur Stehen, Gehen, Angriff und Treffer (Ziehen eines Steins ist das Angriffsbild); der Schiri hat kein Blickbild, sein Blick steht in der Anzeige.
