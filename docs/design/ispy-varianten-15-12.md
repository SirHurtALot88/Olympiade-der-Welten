# I-Spy: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/ispy-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie das Showcase-Mockup. Das hier ist ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert.

## Worum es geht

I-Spy ist heute Level 2: Beide Teams durchsuchen zwei Hallen zu je 22 Zügen (Werkstatt, Archiv, Salon), knacken Truhen mit ein bis drei Sternen und schubsen sich am Doppelmöbel. Der Knack-Motor V2 steht (`docs/design/ispy-knacken-ortswahl-schubsen-17-11.md`), rho je Spiel liegt bei 0,84 bis 0,85, die Spieldauer bei etwa 240 bis 260 Sekunden. Was fehlt, ist Spannung im Bild: Man sieht Figuren an Möbeln stehen und Balken wachsen, aber kaum Entscheidungen und kaum Miteinander.

Chris' Wünsche (15.12.), die in allen drei Varianten stecken: Rätsel mit vier und fünf Sternen als besondere, sehr schwere Rätsel, gern mit zwei Plätzen für zwei Teamkollegen. Der Gegner stört im Kampf, der Teamkollege schützt den Löser. Figuren tüfteln, ein Rätsel darf mehrere Sekunden dauern, kein Rushen mit Sofort-Punkten. Gute Entscheidungen sind sichtbar. Die KI folgt Neigungen, keinen festen Quoten. Jede gerechnete Aktion ist sichtbar, Akteur und Ziel stehen zusammen im Bild, die Kamera hält kurz drauf. Alles in der schrägen Draufsicht, Stufe 1 ohne neue Figuren-Animationen.

## Gemeinsame Grundlage

- **Raum** 24 × 16 m: Steinwände mit Regalen, Sternkarte und Fenstern, Tür zum nächsten Raum, Pflaster mit Teppich, Ablagefeld und Ablagetisch je Team (orange Heim, blau Gast). Gemalt in schräger Draufsicht, Regie-Kamera mit Nahaufnahmen auf die Momente, Figuren schauen auf ihr Ziel. Ein Ring um das Objekt (golden) zeigt, worum es gerade geht.
- **Anzeige** immer gleich aufgebaut: links oben der Stand beider Teams mit Vorsprung und Balken, die Rollen und eine Zeile zur Variante. Rechts oben die **Fallakte** mit den Fundorten, ihren Sternen, dem Stand und den Punkten. Unten die Moment-Einblendung.
- **Sterne und Dauer.** Heute 1 bis 3 Sterne mit 10, 25 und 45 Punkten. Neu in den Varianten: 4 Sterne mit zwei Plätzen (Platzhalter 70 Punkte) und 5 Sterne mit zwei Plätzen und Wache (Platzhalter 100 Punkte, nur im Text). Tüfteldauer als Mockup-Annahme bei durchschnittlicher Kompetenz, **nicht gemessen**: 1 Stern 4 bis 6 s, 2 Sterne 6 bis 9 s, 3 Sterne 9 bis 14 s, 4 Sterne 15 bis 22 s, 5 Sterne 25 bis 35 s. Ein Stern mehr ist ein Fund, den man sich vornimmt, nicht im Vorbeigehen mitnimmt.
- **Matrix bleibt gesperrt.** Intelligence 18: Zeichen lesen, Hinweise kombinieren. Torment 17: stören, Wache halten, rauben. Spirit 13: zu zweit am Rätsel arbeiten, Hinweise teilen. Will 12 und Determination 8: Tor eintreten und dranbleiben (**Power hat in I-Spy das Gewicht 0**, deshalb liest das Tor Will und Determination, wie im Iso-Konzept). Charisma 9: Bluff. Dexterity 8: Schloss und Räder. Speed 8: Wege. Awareness 5: Misstrauen, Fälschung erkennen. Health 2. Gute Entscheidungen wirken nur als kleiner Faktor, nie als eigener Hauptkanal.
- **Kontakt-Regeln des Knack-Motors bleiben:** Kontakt kostet nie Punkte und nie einen schon erarbeiteten Balken, nur Zeit (Schutzregel 1). Schonfrist nach einem Treffer, Deckel ab dem vierten Treffer je Spiel. In den letzten zwei Zügen kein Kontakt. Der Balken im Mockup hält bei einem Treffer an und läuft danach weiter, sein Stand bleibt.
- **Neigungen, keine Quoten.** Wer Wache hält, wer das Tor wählt, wer fälscht, wer hinterherschleicht, folgt Attributen und Charakter. Beispiel: Buttercup (Wache) lässt sich von Rahel weglocken, ein Opportunist täte es eher als ein Draufgänger. Das Mockup zeigt eine mögliche Entscheidung, keine feste Rolle.
- **Platzhalter, alles gezeichnet:** Sternenuhr, Pulte, Räderwerk, Tor, Rätselsockel, Truhen, Aktenschrank, Hinweiswand, Zettel, Ablagetisch, Fährtenlinien, Lärmring. Echt vorhanden und genutzt: Figuren (zwölf Spieler, mit Lauf-, Angriffs- und Treffer-Bild), Pflaster und Steinwand. Nichts bestellt. Die vorhandenen Truhen (`truhe_1_zu` und Verwandte) sind Seitenbilder und müssten für Iso neu.

## Die drei Varianten im Überblick

| | A · Das große Rätsel | B · Drei Wege zum Fund | C · Falsche Fährte |
|---|---|---|---|
| Idee in einem Satz | Ein Vier-Sterne-Rätsel braucht zwei Plätze zugleich, die anderen schützen die Löser | Jeder Fundort hat Rätsel, Schloss oder Tor; das Tor ist laut, 3-Sterne-Funde müssen getragen werden | Hinweise an einer Wand, Linien am Boden zeigen, wer was weiß; Fälschung und Schatten |
| Warum man zuschaut | Zwei tüfteln, alle anderen kämpfen darum, ob sie fertig werden | Man sieht Figuren abwägen, und der Lärm verrät den Ungeduldigen | Man sieht, wer wem glaubt und wer hinterherschleicht |
| Moment 1 | Zwei Köpfe, zwei Wachen | Drei Wege, drei Köpfe | Zwei lesen dieselbe Wand |
| Moment 2 | Ablenken und Schleichen | Laut verrät dich | Die falsche Fährte |
| Moment 3 | Der letzte Handgriff | Der Begleitschutz | Dem Fährtenleser folgen |
| Entscheidung des Managers | Wer löst, wer wacht, wann beginnt man | Welcher Weg zu welchem Fund, wer begleitet | Wem man traut, ob man fälscht, ob man folgt |
| Neu im Kern | Rätsel mit zwei Plätzen, Balken nur bei Besetzung | Weg-Wahl je Fundort, Lärmring, Tragen und Rauben ab 3 Sternen | Wissen je Team (Fährte), Fälschung, Schatten |
| Aufwand im Bau | mittel (eine Regel, ein Möbel) | mittel bis hoch (Tragen ändert die Punkte-Rechnung) | hoch (Teamwissen und Fälschung sind neue Zustände) |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Quelle: Maßstab der Spannungs-Doku (4 bis 6 Minuten ohne Spulen), Bibel Kontakt-Check Frage 6 (knappe Momente und Comebacks), Lesbarkeit und Nähe-Regel. Im Mockup steht je Minute eine kleine Spannungskurve (Heim oben, Gast unten, goldene Punkte sind Führungswechsel). Die Kurven sind gestellt, keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| **Lesbar, wer führt** | Stand und Vorsprung links, Prozentzahl in der Sternenuhr, Plätze besetzt oder leer als grüner oder roter Ring | Stand links, Fundstück sichtbar in der Hand, Wegetabelle mit Prozent | Stand links, Fährtenlinien in Teamfarbe, Wissensstand je Team |
| **Knappe Momente** | Balken steht kurz, Wache gegen Störer | Fund wechselt dreimal die Hand | Schatten springt kurz vor dem Fund hinzu |
| **Wendungen und Comeback** | Gast führt, Heim holt mit 70 Punkten auf | Gast führt, Heim holt mit Schloss, Rätsel und Fund auf | Gast läuft in die Niete, Heim öffnet den Tresor |
| **Höhepunkt am Ende** | Sternenuhr springt auf, Konfetti | Fund am Tisch abgelegt | Tresor offen, Schatten abgewehrt |
| **Vier Minuten ohne Spulen** | Jede Halle bringt ein neues Rätsel und andere Wachen | Jede Halle andere Möbel und andere Wege | Jede Halle eine neue Wand und neue Fährten |
| **Sichtbar gute Entscheidung** | Rollenblasen (Lesen, Räder, Wache), Ablenken mit Schleichen | Blasen „Tür?“, „Rätsel!“, „Schloss!“, Lärmring | Blasen „misstraut“, „folgt der Fährte“, „Fälschung“ |
| **Nicht gerusht** | Tüfteln zwei Körper lang, Balken wächst | Tor braucht vier Hiebe, Rätsel neun Sekunden | Lesen vier Sekunden, Tresor neun |
| **Rollen nur als Tendenz** | Wache oder Löser nach Attributen | Wegewahl nach Wille, Kopf, Hände | Bluff nach Charisma, Misstrauen nach Awareness |
| **Bleibt der Ausgang rangtreu?** (Einschätzung) | gut: Kern bleibt der Knack-Motor, Wache stört nur Zeit | offen: Tragen ändert, wann Punkte zählen | schwierig: Fälschung kann Eignung überlagern |

## Nähe-Regel: gemessene Abstände im Mockup

Kontakt nur bei Nähe. Die Abstände sind aus den Keyframes des Mockups gerechnet (Meter, zum Zeitpunkt des Treffers). Bei Objekten ist es der Abstand zur nächsten Kante.

| Szene | Wer mit wem | Abstand |
|---|---|---|
| A1 Tüfteln | Camille am Lesepult, Ithuriel am Räderwerk, an der Sternenuhr | 0,4 / 0,35 / 0,5 m |
| A2 Wache gegen Störer | Devastator rempelt Devlish, Devlish gibt zurück | 1,34 / 1,5 m |
| A2 Ablenken | Rahel gegen Buttercup | 1,46 m |
| A2 Schleichen | Drop-Dead stört Camille | 0,83 m |
| A2 Rückkehr | Buttercup wirft Drop-Dead raus | 1,23 m |
| A3 Draußen halten | Devlish gegen Devastator | 1,53 m |
| B1 Wege | Enforcer am Tor, Ronin an der Kiste, Yukine und Rahel am Sockel | 0,98 / 0,7 / 0,45 m |
| B2 Raub | Drop-Dead reißt Enforcer den Fund aus der Hand | 0,99 m |
| B3 Tackle | Ronin tackelt Drop-Dead | 1,16 m |
| B3 Übergabe | Ronin übergibt den Fund an Enforcer | 1,0 m |
| B3 Ablegen | Enforcer am Ablagetisch | 1,13 m |
| C1 Lesen | Ithuriel und Devastator an der Wand, Camille beim Aufhängen | 1,18 / 1,18 / 1,08 m |
| C2 Tresor und Niete | Ithuriel am Tresor, Devastator an der Niete | 0,59 / 0,46 m |
| C3 Sprung | Drop-Dead greift nach dem Fund | 1,26 m |
| C3 Dazwischen | Buttercup gegen Drop-Dead | 1,35 m |

Kein Kontakt über 1,6 m. Das Zusehen von Weitem (Drop-Dead hört den Lärm, Gast liest die Fährte) ist ein Blick oder eine Linie, kein Treffer.

## Variante A · Das große Rätsel

Ein Vier-Sterne-Rätsel (die **Sternenuhr**) steht in der Mitte der Halle. Zwei Spieler lösen es zugleich: einer liest die Zeichen am Pult (Kopf), einer dreht die Räder an der Kurbel (Hände). Der Balken wächst nur, solange beide Plätze besetzt sind. Wird einer gestört, steht der Balken kurz, sein Stand bleibt. Die anderen zwei im Team sind Wachen. Die Gegner teilen sich auf: Rahel lockt eine Wache weg, Drop-Dead schleicht hinten herum und rempelt den Leser. Buttercup kommt zurück und wirft ihn raus. Am Ende springt die Uhr auf, 70 Punkte.

Das ist Chris' Wunsch fast wörtlich (zwei Slots, Gegner kämpft, Teamkollege schützt). Ein Ring am Boden zeigt, ob ein Platz besetzt ist (grün) oder leer (rot). Die Gegner brauchen im Bild immer eine Wahl: Wache angreifen oder an der Wache vorbeischleichen. 5 Sterne wären dieselbe Idee mit zwei Plätzen und längerer Dauer, nur einmal je Spiel.

## Variante B · Drei Wege zum Fund

Der Fundort hat mehrere Wege, und der Charakter entscheidet: **Rätsel** (Kopf, leise, lang), **Schloss** (Hände, mittel) oder **Tor eintreten** (Wille, laut, schnell). Wer das Tor eintritt, schickt einen **Lärmring** durch den Raum, jeder, der ihn hört, kommt. 1- und 2-Sterne-Funde zählen sofort, **3-Sterne-Funde müssen zum Ablagetisch getragen werden**. Wer trägt, kann beraubt werden, der Begleitschutz holt zurück. Man sieht jede Wahl als Blase im Bild, auch das Zögern („Tür?“, „Rätsel?“, „Tür!“).

Das setzt den Satz aus dem Iso-Konzept um (Awareness und Intelligence entscheiden, welches Hindernis jemand angeht) und bringt „Fund aus der Hand reißen“ dazu. Das Tragen ändert, wann Punkte zählen. Das ist die größte offene Rechenfrage dieser Variante.

## Variante C · Falsche Fährte

Hinweise hängen an einer Wand. Wer einen liest, sieht den Weg zum Tresor als gestrichelte Linie in seiner Teamfarbe. So ist Wissen lesbar: Orange kennt den Weg, Blau glaubt einen anderen. Wer überzeugend ist (Charisma), hängt eine Fälschung vor den echten Zettel, Gast glaubt dem Blatt und läuft in die Niete. Wer misstraut (Awareness), folgt dem Fährtenleser und springt kurz vor dem Fund hinzu. Buttercup stellt sich dazwischen, der Tresor geht auf. Der Fund zählt sofort, nichts wird getragen.

C ist die Richtung mit dem größten Aha-Effekt (man sieht, wer was weiß) und dem größten Bau: Wissen je Team, Fälschung als neue Handlung, Schatten als neue Zielwahl.

## Was sich gut mischen lässt (Empfehlung)

- **B als Grundlage der kleinen und mittleren Funde.** Die Wahl des Wegs ist die sichtbare Entscheidung, die Chris will, und sie ergänzt den Knack-Motor, ohne ihn zu ersetzen. Das Tor-Eintreten mit Lärmring gibt den Gegnern einen Grund, in die Nähe zu kommen. Das Tragen nur bei 3 Sternen, damit nicht jeder Fund zum Rennen wird.
- **A als Höhepunkt je Halle.** Ein 4-Sterne-Rätsel mit zwei Plätzen in Halle 2, ein 5-Sterne-Rätsel nur gelegentlich. Es erfüllt die Wünsche zu Schutz und zwei Slots und gibt dem Vier-Minuten-Streifen seinen Gipfel.
- **Aus C nur die Fährtenlinie als Anzeige,** zunächst ohne Fälschung: Sie zeigt, welches Team einen Fundort kennt, und macht das Scouting-Wissen im Bild lesbar. Fälschung und Schatten nur, wenn Chris sie ausdrücklich mag.
- **Slots 2 bis 6:** Bei zwei Slots je Team gibt es nur einen Löser und einen Wächter, das große Rätsel (zwei Plätze) bleibt dann aus oder braucht beide. Ab vier Slots läuft alles.
- **Bau in zwei Schritten:** zuerst B (Wege, Lärm, Tragen), danach A (zwei Plätze). Jeder Schritt mit Stempel, Rückweg-Schalter und Messung von rho und Pp-Abweichung, **nur nach Chris' Ja** (Mess-Regel). rho heute 0,84 darf nicht unter 0,80 sinken, bei k=2 liegt I-Spy mit 0,73 ohnehin schon unter der Schranke.

## Was es bräuchte (Preisschild, gemeinsam)

- **Keine neue Pose in Stufe 1.** Tüfteln ist Stehbild plus Zahnrad- oder Zettel-Effekt am Möbel, Tor eintreten und Rempeln sind das Angriffsbild, Zucken ist das Treffer-Bild, Tragen ist das Laufbild mit einem Fundstück-Effekt. Mit Freigabe (Stufe 2): eine Pose „Hantieren“ (Kauern oder Beugen) in acht Richtungen, mit Kostenschätzung vor der Bestellung.
- **Requisiten (frei bestellbar, in Iso und freigestellt):** Sternenuhr mit Zahnrädern, Lesepult, Räderwerk, Tor mit Rissen, Rätselsockel, Schlosskiste, Hinweiswand mit Zetteln, Tresor und Niete, Ablagetisch je Team.
- **Effekte:** Lärmring, Fährtenlinie, Zahnräder, Zettel, Funken beim Aufspringen.

## Entscheidung von Chris (15.12., 12:40)

- **A, B und C sind alle gut und werden zu Spielweisen von I-Spy.** Sie ersetzen sich nicht, sondern sind verschiedene Rätsel-Arten, die je Halle und je Spiel unterschiedlich zusammengestellt werden, damit es nicht immer gleich wirkt. Alle gezeigten Momente sind gewünscht.
- **Beide Teams, die gegeneinander antreten, bewegen sich frei im Raum und wirken aufeinander ein:** schubsen, kämpfen, ablenken, wie in Variante A gezeigt. Die Nähe-Regel und die Knack-Motor-Schutzregeln (Kontakt kostet nur Zeit, nie Punkte oder erarbeiteten Balken) bleiben.
- **Mehr Assets:** Wie bei Takeshi soll ein Pool an Rätsel-Bausteinen bereitstehen, aus dem verschiedene Zusammenstellungen gebaut werden. Das ist ein eigener Konzept-Auftrag (Koordinator); hier wird nichts bestellt und nichts gebaut. Die drei offenen Fragen unten werden in diesem Auftrag mitgeklärt.

## Offene Fragen an Chris

1. Soll es ein großes Rätsel mit vier Sternen und zwei Plätzen je Halle geben (A), und ein 5-Sterne-Rätsel nur gelegentlich als Höhepunkt?
2. 3-Sterne-Funde zum Ablagetisch tragen, mit Raub und Begleitschutz (B), oder lieber sofort gutschreiben wie heute? Tragen ändert die Punkte-Rechnung und braucht danach eine Messung.
3. Bluff mit gefälschten Zetteln (C) als Mittel, oder streichen, und die Fährtenlinie nur als Anzeige des Wissens behalten?

## Zum Mockup selbst

- Gestellte Szenen von 26 Sekunden in Schleife, **nichts ist gerechnet**. Jede Figur folgt einem Drehbuch aus Zeitmarken. Der Fortschritt der Rätsel wird aus den Plätzen gerechnet (besetzt, nicht im Treffer-Fenster), damit das Bild stimmig bleibt. Stände und Punkte im HUD sind gestellt. Die Szenen sind Ausschnitte (A Halle 2, B Halle 1, C Halle 2), der Vier-Minuten-Streifen zeigt je Minute, was Neues passiert und wo es kippen kann.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser, die Zeile oben rechts lässt sich kopieren.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganzer Raum).
- Aufbau der Datei wie beim Showcase-Mockup: Kern (Raum, Figuren, Effekte, Anzeigen, Seite) und Drehbücher (`VAR.A` bis `VAR.C`) getrennt. Für ein weiteres Raum-Mockup reicht es, Drehbücher und Möbel zu tauschen.

Sichtprüfung: je Variante Standbilder bei 1920×1080 zu mehreren Zeitpunkten, Prüfung auf Überlauf (linke Spalte, Anzeigen, Momente, Streifen, Seite) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112, jeweils alle drei Varianten zu vier Zeitpunkten: keine Meldung. Bilder: `/mnt/project-files/ispy-varianten/`.
