# I-Spy: Rätsel-Pool und Hallen-Baukasten (15.12.)

Mockup: `public/mockups/ispy-raetsel-pool-15-12.html` (Reiter Katalog, Hallen, Bausteine, Regeln). Baut auf `docs/design/ispy-varianten-15-12.md` (PR #2306) auf. Das hier ist ein Konzept mit Karten-Galerie, kein Bau-Entwurf: nichts ist gerechnet, nichts gemessen, nichts bestellt, kein Spielcode geändert.

## Worum es geht

Chris (15.12., 12:40): A (großes Rätsel mit zwei Plätzen), B (drei Wege zum Fund) und C (falsche Fährte) sind keine Alternativen, sondern verschiedene **Spielweisen** von I-Spy. Wie bei Takeshi soll ein **Pool an Rätsel-Bausteinen** bereitstehen, aus dem jede Halle per Seed neu zusammengestellt wird, damit es nie gleich wirkt. Beide Teams bewegen sich frei im Raum, schubsen und kämpfen.

Dieses Dokument liefert: zwölf Rätsel-/Fundort-Typen, die Raum-Bausteine, die Regeln der Zusammenstellung, die Besetzung 2 bis 6 und eine grobe Bestellliste.

## Was die Engine heute vorgibt (und der Pool einhalten muss)

Gelesen in `public/mockups/battle-mode.engine.js` (Block „I-SPY“, `ISPY_FUNDORTE_WERKSTATT`, `ISPY_RAETSEL_SUBSKILL`, `ISPY_ZIEL_ANTEIL`) und in `docs/design/ispy-knacken-ortswahl-schubsen-17-11.md`:

- **Zwölf Fundort-Positionen** je Halle: fünf Spiegelpaare, zwei Mittelplätze. Stufenmenge **4× ★1, 6× ★2, 2× ★3**, Punkte 10 / 25 / 45, Summe 280 nach Grundwerten (die Engine nennt in einem Kommentar 310, die Differenz habe ich nicht nachgeprüft).
- **Drei Arten** mit eigenem Sub-Skill: Logik (LOGIK), Verhör (MENSCHENKENNTNIS), Mechanik (FINGERFERTIGKEIT). Ziel-Anteil an den Punkten **37,6 / 36,5 / 25,9 %**. Die drei Räume (Archiv, Werkstatt, Salon) verschieben nur kleine Blöcke davon (etwa ±6,5 Punkte Pp), nie die Stufenmenge.
- **Spiegelpaare:** Heim und Gast haben gleichwertige Fundorte. Wichtig: Die Engine gibt **jeder Seite eine eigene Kopie** des Raums (eigene Truhen, eigener Fortschritt). Ein gemeinsamer Pool kostete früher die Rangtreue (rho 0,53). Der Pool hier hält das ein: jede Hälfte der Halle gehört einem Team, die Spieler laufen aber frei durch beide Hälften und stören sich.
- **Matrix gesperrt.** Intelligence 18, Torment 17, Spirit 13, Will 12, Charisma 9, Dexterity 8, Speed 8, Determination 8, Awareness 5, Health 2, **Power 0, Stamina 0**. Das Tor liest deshalb Will und Determination. Der Pool erfindet keine neue Art; neue Werte (Will am Tor, Spirit beim Zweitplatz, Charisma beim Bluff) wirken als **Nebenweg mit Punktabschlag** (heute 65 %) oder als kleiner Faktor, nie als eigener Hauptkanal.

## Der Pool: zwölf Typen

Dauern sind Annahmen bei durchschnittlicher Kompetenz, **nicht gemessen**. „Stören“ kostet immer nur Zeit, nie Punkte oder erarbeiteten Balken (Schutzregel des Knack-Motors).

| Nr | Typ | Art | ★ | Plätze | Tüfteln | Werte (Primär / Nebenweg) | Wie man stört | Spielweise |
|---|---|---|---|---|---|---|---|---|
| 1 | **Truhe mit Schloss** | Mechanik | 1–3 | 1 | 4–14 s | Dexterity; Awareness | Schubsen am Möbel | Grund |
| 2 | **Aktenschrank / Schreibtisch** | Logik | 1 | 1 | 4–6 s | Intelligence; Awareness (richtige Lade) | Lade zuknallen; am Schreibtisch von zwei Seiten | Grund |
| 3 | **Bücherwand** | Logik | 1–2 | 1 | 4–9 s | Intelligence (Reihenfolge); Awareness | Buch zurückschieben, +3 s | Rätsel-Weg |
| 4 | **Zeugenstuhl** (★3: Kreuzverhör, zwei Zeugen) | Verhör | 2–3 | 1 | 6–14 s | Druck: Torment (laut, kleiner Lärmring) oder Charme: Charisma (leise, +2 s); Awareness erkennt die Lüge | Dazwischenreden | Weg-Wahl |
| 5 | **Waage der Gewichte** | Logik | 1–2 | 1 | 4–9 s | Intelligence; Awareness (gezinktes Gewicht) | Gewicht klauen, +3 s | Rätsel-Weg |
| 6 | **Tor-Kammer** | Mechanik | 2–3 | 1 (Rammbock 2) | 5–8 s | Eintreten: Will + Determination (laut); Schloss: Dexterity (leise); Rammbock: Will + Spirit | Lärmring ruft Gegner, Wache am Tor | Drei Wege (B) |
| 7 | **Spiegel-Rätsel** | Logik | 3 | 1 (+1 Helfer) | 9–14 s | Intelligence (Strahl lesen); Dexterity (drehen) | In den Strahl treten (Schatten), Spiegel zurückdrehen | Rätsel-Weg |
| 8 | **Druckplatten-Pforte** | Mechanik | 3 | 2 (beide) | 8–12 s | Dexterity; Spirit (im Takt) | Einen von der Platte schubsen: Gitter sinkt | Zu zweit (A-nah) |
| 9 | **Hinweiswand und Tresor** | Verhör | 3 | 1 (+ Späher) | Lesen 4 s, Tresor 9 s | Awareness (Fälschung sehen), Charisma (Fälschung hängen), Torment (Späher einschüchtern); Nebenweg Dexterity am Tresor | Fälschung, Schatten | Falsche Fährte (C) |
| 10 | **Fallenflur** | Mechanik | 3 | 1 Läufer (+ Hebel) | 9–14 s | Speed + Awareness (Takt), Dexterity (Hebel) | Wer am Hebel steht, löst Fallen früher aus | Gegner nutzt Objekt |
| 11 | **Sternenuhr** | Logik + Mechanik | 4 | 2 + Wachen | 15–22 s | Lesen: Intelligence; Räder: Dexterity; zusammen: Spirit | Wachen gegen Störer, Ablenken und Schleichen | Großes Rätsel (A) |
| 12 | **Das Siegel** | alle drei (drei Takte) | 5 | 2 + Wache | 25–35 s | Takt I Logik, II Verhör, III Mechanik; Plätze wechseln nach jedem Takt | Fortschritt hält zwischen den Takten | Höhepunkt, selten (A) |

Punkte: ★1 10, ★2 25, ★3 45, **★4 70, ★5 100 sind Platzhalter** (nur ★1 bis ★3 stehen heute in der Engine).

Zur Auswahl der Typen:
- **Jeder Typ hat eine Art** aus den dreien von heute. Damit bleibt die Wertung dort, wo sie gemessen ist. Zwei Typen mit zwei Plätzen (Sternenuhr, Siegel) teilen ihre Punkte auf zwei oder drei Arten auf.
- **Stufenfamilien** (Truhe ★1–3, Bücherwand und Waage ★1–2, Zeugenstuhl ★2–3, Tor ★2–3) halten die Kartenzahl bei zwölf und geben den dünnen ★1-Plätzen Abwechslung.
- **Mehrere Wege** (Bibel-Frage 9): Zeugenstuhl (Druck oder Charme), Tor (Wille oder Hände), Hinweiswand (Lesen, Fälschen oder gleich den Tresor knacken).
- Die drei **Spielweisen** sind keine Typen, sondern Gewichte im Pool: A = Sternenuhr, Siegel, Druckplatten; B = Tor, Weg-Wahl, Zeugenstuhl, Fund-Modus „getragen“; C = Hinweiswand mit Fährtenlinie.
- **Fund-Modus „getragen“** (aus B) ist keine Karte, sondern eine Eigenschaft eines ★3-Fundes: er wird zum Ablagetisch getragen und kann geraubt werden. Er ändert, wann Punkte zählen, und ist die größte Rechenfrage (siehe Fragen).

## Raum-Bausteine

**Hülle** (Boden, Wand, Teppichfarbe, Stimmung), alle mit denselben zwölf Positionen:

| Hülle | Stand | Bevorzugte Typen (Gewicht im Pool) |
|---|---|---|
| Werkstatt | vorhanden | Truhe, Tor, Fallenflur |
| Archiv | vorhanden | Aktenschrank, Bücherwand, Hinweiswand |
| Salon | vorhanden | Zeugenstuhl, Waage, Hinweiswand |
| Gewölbekeller | neu | Truhe, Tor, Zeugenstuhl, Fallenflur |
| Sternwarte | neu | Spiegel, Sternenuhr, Waage |
| Zeughaus | neu | Tor, Druckplatten, Fallenflur |

**Deko, Deckung, Licht** (acht kleine Teile): Säule, Fasswand, Regalblock, Statue, Fackelständer, Kampfteppich, Paravent, Zettelstapel. Deckung ist spielerisch gedacht: Schleicher und Fälscher brauchen Sichtschutz, Licht macht Awareness wichtiger.

**Zusätze** (Effekte und Zeichen): Lärmring, Fährtenlinie in Teamfarbe, Zettel mit Fälschungs-Rand, Platzring grün oder rot, Zahnrad und Funken beim Aufspringen, Ablagetisch je Team.

**Zonen-Plan** (24 × 16 m, Wand an der langen Seite, Teppich in der Mitte): W1/W5, W2/W4 (Wandpaare), W3 (Wand Mitte), F1/F2, F3/F4, F5/F6 (Bodenpaare), M (Teppich). Ablagefelder der Teams unten links und rechts.

## Zusammenstellung

Die Regeln laufen im Mockup wirklich (Reiter Hallen, „Neu würfeln“):

1. **Seed** je Spiel, beide Teams sehen dieselbe Halle.
2. **Hülle** wählen; sie gewichtet den Pool.
3. **Stufen verteilen:** ohne Höhepunkt wie heute (4× ★1, 6× ★2, 2× ★3). Mit Höhepunkt: Sternenuhr ★4 auf dem Teppich, dafür ein ★2-Paar weniger. Das Siegel ★5 (selten, etwa jede sechste Halle 2, erst ab 4 Spielern) nimmt zwei ★2-Paare mit. Punktesumme bleibt bei 275 gegen 280.
4. Jedes **Paar** bekommt einen Typ passend zu Stufe und Platz (Wand oder Boden). Im Mockup haben beide Hälften des Paars denselben Typ; nach Chris (15.12.) **muss das nicht symmetrisch sein**, weil sich beide Teams frei bewegen. Für die Wertung zählt weiter die Stufenmenge und der Art-Anteil je Seite.
5. **Art-Anteil prüfen:** Logik, Verhör, Mechanik dürfen höchstens 7 Punkte vom heutigen Ziel abweichen, sonst wird neu gezogen.
6. Ein Typ kommt höchstens zweimal pro Halle vor (Truhe, Schreibtisch, Zeugenstuhl) beziehungsweise einmal.

**Was der Mockup-Lauf zeigt** (1.800 Hallen im Browser gezogen, sechs Hüllen, alle drei Modi): alle Hallen kamen zustande, die größte Abweichung vom Art-Ziel lag bei 6,2 Punkten, der Mittelwert bei 5,3 Punkten. Auffällig: Die ★1-Plätze haben nur Truhe, Aktenschrank, Bücherwand und Waage zur Auswahl; viele ★1 heißt viel Truhe und Akten. Spiegel, Druckplatten, Fallenflur und Hinweiswand tauchen nur in etwa jeder vierten bis fünften Halle auf, weil es nur zwei ★3-Plätze gibt und der Art-Anteil (vor allem Verhör) die Wahl stark lenkt. Das ist ein Hinweis auf zwei weitere ★1-Typen oder ein zweites ★3-Verhör, falls mehr Abwechslung gewünscht ist.

**Besetzung 2 bis 6 je Team** (jeder Slot eine sichtbare Aufgabe, im Mockup mit Knöpfen 2 bis 6 sichtbar):

| k | Rollen |
|---|---|
| 2 | Löser, Wache (ist auch Späher und Träger). Das große Rätsel braucht beide Plätze, dann gibt es keine Wache: die Wahl ist das Risiko. |
| 3 | Löser, Zweitplatz, Wache |
| 4 | + Späher (liest Hinweiswand und Fährte) |
| 5 | + Träger (bringt ★3-Funde zum Tisch, falls „getragen“ gilt) |
| 6 | + Begleitschutz (deckt den Träger) |

Rollen sind Neigungen nach Attributen und Charakter, keine festen Quoten. Das Siegel ★5 gibt es erst ab 4 Spielern, die Druckplatten-Pforte (zwei Plätze) auch zu zweit.

## Kontakt-Check (Bibel, kurz)

1. Bild = Wertung: Balken und Plätze im Bild sind die Rechnung (wie im Knack-Motor). 2. Kontakt: Schubsen am Möbel, Wache gegen Störer, Rammbock, Hebel; nur bei Nähe. 3. Rollen sichtbar: Pille über der Figur (Löser, Wache, Späher, Träger, Begleitschutz). 4. Persönlichkeit: Druck oder Charme, Tor oder Schloss, Bluff und Misstrauen folgen Werten. 5. Dreck mit Folgen: Diebstahl der Gewichte, Fälschung, Schatten, Hebel. 6. Spannung: Höhepunkt je Halle 2, Siegel selten. 7. Dauer: ob 3 bis 5 Minuten bleiben, ist Messsache (siehe Risiken). 8. Varianten: drei Spielweisen, sechs Hüllen, 12 Typen. 9. Mehrere Wege: siehe oben.

## Bestellliste (Schätzung, nichts bestellt)

Alles in Iso, freigestellt ohne Sockel, passend zum gemalten Boden (Chris, 14.12.); Seitenbilder der vorhandenen Truhen, des Aktenschranks, Schreibtischs und Verhörstuhls taugen nicht. Grob **50 bis 70 Einzelbilder** (Zustände zu/auf, Stufen, Aufprall):

- Fundorte: Truhe ×3 Stufen, Aktenschrank, Schreibtisch, Bücherwand mit ziehbaren Büchern, Zeugenstuhl und Zeuge, Waage mit Gewichten, Tor in vier Rissstufen und Rammbock, Spiegel mit Lichtquelle und Kristall, Druckplatten mit Gittertor, Hinweiswand mit Zetteln und Tresor, Spitzenfelder und Hebel, Sternenuhr mit Pult und Räderwerk, Siegelplatte mit Obelisk.
- Hüllen: Wanddeko und Boden für Gewölbekeller, Sternwarte, Zeughaus.
- Deko: acht Teile.

Der Umfang der Generationen ist nicht geschätzt; **Probe vor Masse**: zuerst je Spielweise ein Typ in Iso (Sternenuhr, Tor-Kammer, Hinweiswand), höchstens 3 bis 5 Generationen, dann Sichtung. Keine neuen Figuren oder Animationen: Tüfteln ist Stehbild mit Möbel-Effekt, Tor und Rempeln nutzen das Angriffsbild, Zucken das Treffer-Bild.

## Risiken und Preisschild für den Bau

- **Wertung bewegt sich.** Neue Typen, ★4/★5 und die Verteilung ändern die I-Spy-Einträge im Wertungs-Fingerabdruck absichtlich. Bau mit Stempel und Rückweg-Schalter (Muster `docs/regeln/regel-stempel-vorlage.md`), rho (heute 0,84; bei k=2 liegt I-Spy mit 0,73 ohnehin unter der Schranke 0,75) und Pp-Abweichung ≤ 25 messen, **nur nach Chris' Ja** (Mess-Regel).
- **Dauer.** Die Tüfteldauern aller zwölf Fundorte einer Halle summieren sich auf rund 90 bis 100 s, die Halle läuft heute etwa 120 s. Ob das passt, hängt an der Nachfüllfolge der Engine; Messung offen.
- **Eigene Kopie je Seite.** Die Engine rechnet je Seite eine eigene Kopie; der Pool hält das ein. Ein echter Gemeinschaftspool wäre ein Eingriff in den Kern; Symmetrie der Halle ist laut Chris nicht nötig.
- **Bau in Scheiben:** 1) Datenmodell Typ und Zonen, 2) Typen ★1/★2 neu, 3) Tor-Kammer und Zeugenstuhl (B), 4) Sternenuhr und Platten (A), 5) Hinweiswand (C), 6) neue Hüllen. Je Scheibe ein Draft-PR, danach Abnahme-Aufnahmen.

## Entscheidungen von Chris (15.12., 13:18)

1. **Symmetrie:** Die Halle muss **nicht symmetrisch** sein, weil beide Teams sich frei bewegen. Die Spiegelpaare im Mockup sind eine Vereinfachung, kein Muss. Offen bleibt für den Bau nur, dass die Engine heute je Seite eine eigene Fundort-Kopie rechnet und die Stufenmenge je Seite gleich sein sollte (Messfrage, kein Chris-Thema).
2. **Gameplay nicht zu schnell:** I-Spy ist ein Denkspiel. Tüfteln darf dauern, kein Rushen mit Sofort-Punkten. Die Dauern in der Tabelle oben sind deshalb eher Untergrenzen, Feintuning erst bei der Messung.
3. **Neue Hüllen:** Chris (16.12., 23:17): „Ja, ich will alle Assets auf jeden Fall gebaut haben. Die kosten nicht so viel wie Animationen.“ Damit gehören Gewölbekeller, Sternwarte und Zeughaus mit zum Bau. Bestellt wird im eigenen Thread „I-Spy-Assets bauen“, zuerst als Probe (Probe vor Masse), nicht aus diesem Konzept-Thread.
4. **Probe-Bestellung in Iso** (Sternenuhr, Tor-Kammer, Hinweiswand, je eine Spielweise, höchstens 3 bis 5 Generationen, danach Sichtung): ja. Die Bestellung selbst startet der Koordinator, hier wurde nichts bestellt.
5. **★4 und ★5 sind eine spätere Erweiterung:** erst einmal annehmen (Punkte 70 und 100 als Arbeitswerte) und am Gameplay schauen, was funktioniert; keine feste Regel.

Offen aus #2306 und weiter nur mit Chris' Ja: Fund-Modus „getragen“ (Raub) bei ★3, Bluff mit Fälschung.

## Zum Mockup

Aufruf: `?tab=katalog|hallen|bausteine|regeln`, `&halle=1|2`, `&seed=Zahl`, `&huelle=werkstatt|archiv|salon|gewoelbe|sternwarte|zeughaus`, `&k=2..6`, `&filter=1..5`, `&t=Sekunde`. Katalog: zwölf Karten mit kleiner Szene in Schleife, Sterne-Filter. Hallen: zwei Beispielhallen (Werkstatt Halle 1 ohne Höhepunkt, Sternwarte Halle 2 mit Sternenuhr), „Neu würfeln“, Hüllen- und Besetzungs-Knöpfe, Fundliste mit Art-Anteil gegen das Engine-Ziel. Möbel und Rätsel sind gezeichnete Platzhalter; Figuren, Boden, Stein und Fackel sind vorhandene Bilder. Gesichtet bei 1920×1080, 2560×1440 und 1710×1112 in allen vier Reitern, keine Überläufe, keine JS-Meldungen.
