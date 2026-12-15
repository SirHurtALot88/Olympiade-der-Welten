# Staffel: drei Varianten zum Mischen (15.12.)

Mockup: `public/mockups/staffel-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8. Das hier ist ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet.

## Worum es geht

Chris (15.12.): Die Staffel war langweilig, weil jeder in seiner Bahn läuft. Maßstab ist, dass man vier bis sechs Minuten gern zuschaut, ohne zu spulen. Die Staffel ist die Vier-Team-Disziplin der Kategorie Speed (vier Teams gleichzeitig, Punkte 2-1-0-0). Vorgaben: nicht nur Oval (Chris, 14.12.), keine Hindernisse (die hat der Spurt), jede gerechnete Aktion ist sichtbar, Kontakt nur bei echter Nähe.

## Die drei Varianten

| | A · Offene Bahn | B · Geländestaffel | C · Jagdstaffel |
|---|---|---|---|
| Idee in einem Satz | Rundkurs mit Schikane, Bahnen nur am Start, alle wechseln in derselben Zone | Strecke von A nach B in vier Abschnitten, jeder Läufer bekommt einen Abschnitt | Vier Teams starten an vier Ecken und jagen einander, wer eingeholt wird, ist raus |
| Warum man zuschaut | Jede Kurve und jeder Wechsel kann die Reihenfolge drehen | Man sieht sofort, wer richtig aufgestellt hat | Jeder ist Jäger und Beute zugleich, die Abstände schmelzen sichtbar |
| Moment 1 | Tür zu in der Haarnadel | Aus dem Windschatten vorbei | Wechsel-Poker (wechseln kostet Zeit, bringt frische Beine) |
| Moment 2 | Gedränge in der Wechselzone, Platz 3 und 4 tauschen | Wechsel am Bergfuß, Spezialist gegen falsch besetzt | Durchlaufen und einbrechen |
| Moment 3 | Stab aus der Hand geschlagen, Schiri pfeift | Engstelle, Rammstoß auf einem Meter | Eingeholt, ein Team ist raus |
| Entscheidung des Managers | Reihenfolge der Läufer, wer den Stab-Angriff riskiert | Wer läuft welchen Abschnitt | Wer läuft wie lange, wann wird gewechselt |
| Erbt vom Zeitfahren | Welt, Nähe-Regel, Windschatten | fast alles: Abschnitte, Beläge, Engstellen, Windschatten, Spezialisten-Rahmen | Welt, Nähe-Regel, Puste |
| Neu zu bauen | Wechselzone mit Aufstellung nach Zwischenstand, Stab-Angriff mit Schiri | Wechselposten an den Abschnittsgrenzen | Versetzter Start, Ausscheiden, freie Wechsel am eigenen Posten |
| Bilder nötig | Stab, Zonenmarkierung (Requisiten, frei bestellbar). Greif-Bild für die Übergabe wäre schöner, braucht Chris' Freigabe | Stab, Wechselposten (Requisiten) | Stab, vier Team-Posten (Requisiten) |
| Aufwand im Bau | mittel | am kleinsten | am größten (neue Regel mit Stempel und eigener Abnahme) |

Der Vier-Minuten-Streifen je Variante (was passiert in Minute 1 bis 4 Neues, wo kann es kippen) steht im Mockup unter der Szene.

## Was sich gut mischen lässt

- **B als Grundlage, A als Würze:** Geländestaffel mit Abschnitten, dazu die gemeinsame Wechselzone mit Gedränge (A2) und der Griff zum Stab (A3). Das ist die günstigste Mischung, weil fast alles aus dem Zeitfahren kommt.
- **C als zweites Format:** Die Jagdstaffel ist so anders, dass sie sich als gezogene Format-Variante eignet (wie bei den acht Disziplinen mit `FORMAT_VARIANTEN`). Der Wechsel-Poker (C1, C2) passt aber auch ohne das Ausscheiden in A oder B, wenn dort Puste sichtbar wird.
- **Slots 2 bis 6:** In A und B ist die Zahl der Beine die Zahl der Slots (bei sechs Slots kürzere Runden bzw. sechs Abschnitte). In C entscheidet das Team selbst, wie oft gewechselt wird.

## Offene Fragen an Chris

1. Welche Momente nimmst du mit (Häkchen im Mockup, die Zeile oben rechts lässt sich kopieren)?
2. Jagdstaffel: Ist „eingeholt heißt raus“ in Ordnung, obwohl das Team dann nur noch zuschaut? Mildere Fassung: Zeitstrafe und Neustart am eigenen Posten.
3. Stab-Angriff: Soll der Schiri ihn mit einer Chance sehen (Strafe beim nächsten Wechsel) oder ist er immer erlaubt?
4. Eigenes Greif-Bild für die Übergabe (neue Animation, braucht deine Freigabe) oder reicht das Laufbild?

## Zum Mockup selbst

- Gestellte Szenen von 21 bis 26 Sekunden in Schleife, **nichts ist gerechnet**. Jede Figur folgt einem Drehbuch aus Zeitmarken (Sekunde, Streckenmeter, seitlicher Versatz). Zwischenstand und Abstände im HUD werden aus diesen Positionen abgelesen.
- Schräge Draufsicht mit gemalten Böden und Wegen der Zeitfahr-Gebiete (Wüstenpfad, Frostpass, Moorwald), vorhandene Figuren mit Lauf-, Angriffs-, Treffer- und Sturzbild, vorhandene Requisiten. Nichts bestellt. Stab, Wechselzone, Team-Posten und Eisfläche sind gezeichnete Platzhalter.
- Der Berg in B ist nur angedeutet (einfacher Höhenhügel). Im Bau käme der Berg-Baukasten des Zeitfahrens.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Welt mit Streckenmetern).
- Die Datei ist in Kern (Strecke, Welt, Figuren, Effekte, Anzeigen) und Drehbücher (`VAR.A`, `VAR.B`, `VAR.C`) getrennt. Für das nächste Varianten-Mockup einer Strecken-Disziplin reicht es, die Drehbücher zu tauschen.

Sichtprüfung: je Variante drei bis fünf Standbilder bei 1920×1080, dazu A und C bei 2560×1440. Kein Seitenscroll, kein abgeschnittener Text, keine JS-Fehler, 60 Bilder je Sekunde. Bilder: `/mnt/project-files/staffel-varianten/`.
