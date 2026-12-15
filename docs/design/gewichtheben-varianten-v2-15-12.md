# Gewichtheben: drei Varianten im Physical-100-Stil, zweiter Entwurf (15.12.)

Mockup: `public/mockups/gewichtheben-varianten-v2-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, Vorlage und Bauart wie `docs/design/staffel-varianten-15-12.md`. Das hier ist ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet.

> **Zweiter Entwurf.** Parallel hat ein anderer Thread dieselbe Aufgabe bearbeitet (PR #2298, Dateien `gewichtheben-varianten-15-12.*`: Seil, Lastenlager, Hantel-Finale). Dieser Entwurf liegt unter eigenem Namen daneben, damit nichts überschrieben wird. Die Ideen sind verwandt (Seil, Lager, Hantel-Finale), die Umsetzung ist anders: hier mit Eisloch, Griff-Balken und Ablösung (A), Fels zu zweit, Hürde und Silo-Tafel (B), Lampenpult und Schiri (C). Chris kann Momente aus beiden Mockups mischen.

## Worum es geht

Gewichtheben ist heute Level 1: Man schaut zu, wie zwei Zahlen verglichen werden. Chris (15.12.): Level-2-Disziplinen haben schon Kontakt, bei Gewichtheben fehlen **Interaktion mit Objekten und sichtbar gute Entscheidungen**. Vorbild ist die Show Physical 100: Tauziehen (Team oder eins gegen eins nacheinander), Sandsäcke schleppen, Interaktion zwischen Figuren. Nicht rushen: Ein Zug darf mehrere Sekunden dauern. Maßstab bleibt: vier bis sechs Minuten gern zuschauen, ohne zu spulen.

Gewichtheben hat schon zwei gezogene Formate (`lib/resolve/format-varianten.ts`): `hantel` (Hantel-Duell) und `schicht` (Die Schicht mit Sandsack, 150 s, drei Stationen). Alle drei Varianten bauen darauf auf und ersetzen keine Wertung: Im Mockup ist **nichts gerechnet**.

Regeln für alle drei: Kontakt nur, wenn beide Figuren in Rechnung und Bild direkt beieinander sind (im Mockup höchstens 1,4 m, die Tags nennen die Meterzahl). Rollen sind nur Tendenzen, nie feste Quoten. Jede gerechnete Aktion ist sichtbar, die Anzeige links zeigt, wer führt.

## Die drei Varianten

| | A · Tauziehen-Turnier | B · Die Schicht, sichtbar | C · Hantel-Finale als Poker |
|---|---|---|---|
| Idee in einem Satz | Sechs Duelle am Seil über ein Eisloch, wer den Gegner hineinzieht, gewinnt | Beide Teams schleppen Säcke und einen Fels über eine Hürde ins Silo, es zählt das Gewicht | Ansagen vor Publikum, Scheiben holen, heben, drei Lampen entscheiden |
| Warum man zuschaut | Jede Sekunde ist eine Entscheidung: mitziehen, Fersen eingraben, ablösen, auf den Ruck warten | Man sieht, wer klug wählt: leicht und schnell, schwer, oder zu zweit | Jede Zahl ist eine Wette, Ansage, Beladen, Zittern und Lampen sind sichtbar |
| Moment 1 | Fersen eingraben: der Kleine spart Kraft, der Starke verausgabt sich | Schwer oder leicht? Der Fels braucht zwei, der Gast nimmt leichte Säcke und ist doppelt so schnell | Ansage und Gegen-Ansage: Heim sagt 150 kg, Gast geht auf 160 |
| Moment 2 | Ablösung am Seil: ein Frischer klatscht ab (1,3 m) und nimmt das Seil | Zu zweit über die Hürde: einer rutscht bei der Landung, der andere hält | Scheibenklau am Regal: Gast schnappt die letzte 20-kg-Scheibe (1,1 m Abstand) |
| Moment 3 | Ruck im richtigen Moment: der Kleine reißt, der Frische kippt ins Loch | Wer schwer trägt, kann nicht kontern: Rempler auf 0,9 m, der Sack fällt | Anrempeln unter Last: Rempler auf 1,0 m, Hantel fällt, der Schiri pfeift, Lampen rot |
| Entscheidung des Managers | Reihenfolge der sechs Zieher, wann die Tausch-Karte kommt | Wer trägt was, wer geht zu zweit, wer lauert | Wie hoch ansagen, wer holt die Scheiben, wer betreut |
| Erbt von | Welt, Nähe-Regel, Windschatten-Idee (Griff statt Puste) | Bestehende Schicht (Station 1), Welt, Nähe-Regel | Bestehende Ansage-Mechanik des Hantel-Duells |
| Neu zu bauen | Zieh-Regel mit Griff-Balken, Tausch-Karte, Seil-Rutschen | Wahl am Haufen, Fels zu zweit, Hürde, Rempler und Beute | Beladen am Regal, Lampen, Foul, Scheibenklau |
| Bilder nötig | Seil, Eisloch, Fahne (Requisiten, frei bestellbar). „Ziehen“ ist im Mockup eine geneigte Standfigur, eine echte Zieh-Pose braucht Chris' Freigabe | Säcke in drei Größen, Fels, Hürde, Silo (Requisiten). Posen Tragen, Bücken, Wuchten brauchen Freigabe | Hantel, Scheiben, Regal, Lampenpult (Requisiten). Pose Stemmen ist Pflicht und braucht Freigabe |
| Aufwand im Bau | am kleinsten (nur Requisiten plus eine Regel) | mittel (baut auf bestehendem Format auf) | am größten (zwei neue Regeln, Pose Pflicht) |

Der Vier-Minuten-Streifen je Variante (was passiert in Minute 1 bis 4 Neues, wo kann es kippen) steht im Mockup unter der Szene.

### A · Tauziehen-Turnier

Frostpass, ein Eisloch in der Mitte, ein Seil mit Fahne. Gezeigt wird Duell 3 von 6: Devastator (Death Peaches) gegen Camille (Stronghold Crusaders), die anderen Zieher warten am Rand. Anzeige: ein Griff-Balken je Zieher (wie viel Kraft in der Hand bleibt), eine Seil-Marke zwischen Heim-Seite und Eisloch, die Serie (1:1, dann 1:2).
Der Reiz liegt im Lesen: Der Kleine kippt nicht mit Gewalt, er gräbt die Fersen ein und lässt den Starken sich leer ziehen. Wer ablöst, verliert einen Meter Seil, gewinnt aber volle Kraft. Am Ende ruckt der Kleine genau dann, wenn der Frische die Hände wechselt.
Option: Im sechsten Duell gehen alle sechs gemeinsam ans Seil (Team-Tauziehen, wie in Physical 100). Wer loslässt, fehlt dann am Seil.

### B · Die Schicht, sichtbar

Wüstenpfad, in der Mitte ein Haufen, links und rechts je eine Hürde und ein Silo. Gezeigt wird Station 1 der bestehenden Schicht, aber jetzt mit Entscheidungen: Der Fels (50 kg) braucht zwei Leute und kommt nur mit 1,5 m/s voran, ein 30-kg-Sack geht allein, 10er-Säcke sind schnell. Die Tafel zeigt jederzeit das Silo-Gewicht beider Teams und wer gerade was trägt.
Das Spiel dahinter: Leicht und schnell (Gast) gegen schwer und langsam (Heim), und wer schwer trägt, kann sich nicht wehren. Ein Gegner darf lauern und rempeln (nur auf unter 1,4 m), dann fällt der Sack und gehört dem Nächsten.

### C · Hantel-Finale als Poker

Moorwald, zwei Plattformen, ein Scheibenregal, ein Lampenpult mit drei Lampen, der Schiri daneben. Gezeigt wird Platz 4 von 6. Erst die Ansage vor dem Publikum (Heim 150 kg, Gast 160 kg), dann holen Ladehelfer die Scheiben, Am Regal greifen beide Helfer nach der letzten 20-kg-Scheibe, der Gast bekommt sie, Heim muss zwei 10er nehmen und wird später fertig. Heim hebt trotzdem zuerst, weil die Last kleiner ist. Beim Heben gibt es Zittern, Nachdrücken und die Lampen.
Dreck ist möglich, aber sichtbar: Ein Heim-Betreuer rempelt den wackelnden Gast auf 1,0 m an, die Hantel fällt, der Schiri pfeift, die Lampen zeigen Rot und dann Gelb (Foul gegen Heim, Gast setzt neu an).

## Was sich gut mischen lässt

- **Empfehlung: Strongman-Halle aus drei Stationen.** B als Grundlage (Station 1 Lasten, die gibt es als Format schon), A als Station 2 (statt des Schlitten-Tauziehens), C als Hantel-Finale (Station 3, das Silo-Gewicht aus B ist der „Rückenwind“ beim Ansagen). Das entspricht dem Steckbrief Gewichtheben im Iso-Konzept (`docs/design/iso-alle-20-konzept-12-12.md`) und nutzt, was an Posen und Requisiten ohnehin gebraucht wird.
- **Günstigste Mischung:** A allein. Es braucht nur Seil, Loch und Fahne als Requisiten, eine geneigte Standfigur reicht zum Start.
- **Schärfste Mischung:** B plus C, wenn Dreck (Rempler, Scheibenklau) das Thema sein soll. Dann muss der Schiri eine klare Regel haben (siehe Fragen).
- **Slots 2 bis 6:** In A ist die Zahl der Duelle die Zahl der Slots. In B zählt die Zahl der Träger (bei zwei Slots sind Fels und 30er knapp, bei sechs wird es ein Gedränge am Haufen). In C ist jeder Platz ein Duell.

## Offene Fragen an Chris

1. Welche Momente nimmst du mit (Häkchen im Mockup, die Zeile oben rechts lässt sich kopieren)?
2. Rempler und Scheibenklau (B3, C2, C3): immer erlaubt, oder sieht der Schiri sie mit einer Chance und gibt eine Strafe (im Mockup ein Foul in C)?
3. Tauziehen: Ist die Reihenfolge der sechs Zieher fest oder gibt es eine Tausch-Karte (Ablösung einmal je Duell, wie im Mockup A)? Und soll das letzte Duell ein Team-Tauziehen mit allen sechs sein?
4. Neue Posen (Stemmen, Tragen, Ziehen) brauchen deine Freigabe für genau diesen Fall. Zum Start reichen geneigte Standfiguren und Laufbilder. Soll ich einen Umfang mit Kostenschätzung vorbereiten?

## Zum Mockup selbst

- Gestellte Szenen von 26 bis 29 Sekunden in Schleife, **nichts ist gerechnet**. Jede Figur folgt einem Drehbuch aus Zeitmarken. Die Halle ist ein gerader Streifen von 56 m, die Anzeigen links lesen ihre Zahlen aus den gestellten Positionen.
- Schräge Draufsicht mit gemalten Böden der Zeitfahr-Gebiete (Frostpass, Wüstenpfad, Moorwald), vorhandene Figuren mit Lauf-, Angriffs-, Treffer- und Sturzbild. Nichts bestellt. Seil, Fahne, Säcke, Fels, Hürde, Silo, Hantel, Scheiben, Regal, Plattformen und Lampenpult sind gezeichnete Platzhalter. Die alten Seitenansicht-Bilder in `public/sprites/arena/gewichtheben/` passen nicht zum Iso-Look und werden nicht benutzt.
- Der Hallenboden ist ein Platzhalter aus den Zeitfahr-Gebieten. Das Publikum in C ist vom Wüstenpfad geliehen (Moorwald hat keins).
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Welt mit Streckenmetern).
- Die Datei ist in Kern (Welt, Figuren, Effekte, Anzeigen) und Drehbücher (`VAR.A` bis `VAR.C`) getrennt, dazu neu: gezeichnete Dinge mit Griffpunkt an einer Figur, Blickrichtung und Neigung je Figur. Der Kern kommt aus `staffel-varianten-15-12.html` (unverändert gelassen).
- Sichtprüfung: Die drei Szenen wurden bei 1920×1080, 2560×1440 und 1710×1112 geprüft (kein Seitenscroll, keine JS-Fehler, 60 Bilder pro Sekunde), Abstände bei den Kontakten nachgemessen (A 1,06 m, B 0,91 m, C 1,00 m).
