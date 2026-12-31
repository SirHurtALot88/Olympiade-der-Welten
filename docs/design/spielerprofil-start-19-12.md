# Spielerprofil: Startseite und Kurzprofil-Fenster (Konzept 19.12.)

Nur Konzept und Mockup, kein Spielcode. Mockup: `public/mockups/spielerprofil-start-19-12.html`
(`?ansicht=profil|fenster`, `?spieler=amber` oder Nummer 1 bis 13, `?skala=abs|liga`, `?hover=dis|pp|moral|vertrag|staerke`, `?karriere=beispiel`).
Bilder bei 1920×1080 und 2560×1440: `/mnt/project-files/spielerprofil/`.
Farben und Kästchen folgen `docs/regeln/farbkonzept.md` (freigegeben, PR #2578, Kästchen-Art C · FM-Art).
**Stand: zweite Fassung nach Chris' Rückmeldung vom 19.12. abends (Abschnitt 1a).**
Alle Zahlen stammen aus dem Live-Stand vom 19.12. (Spielstand „CF new“, Well Done, Liga 1, Saison 1, Spieltag 4).
Einzige Ausnahme ist der Schalter „Beispiel Saison 3“ in der Karriere-Tafel, er ist als Beispiel markiert.

## 1. Auftrag (Chris, 19.12.)

> „… ob der Spieler Drawer, der von der Seite kommt, das ist ja noch ein altes Artefakt, letztendlich aus Retool-Zeiten, ob wir den noch weiter nutzen oder ob wir einfach so eine kleinere Version machen vom Spielerprofil … so ein eigenes Fenster, dann hätte man noch mehr Platz, die Stats noch ein bisschen zu unterstützen, dass man da auch so Player Points aus den verschiedenen Bereichen oder noch ein kleines Balkendiagramm machen kann, dass man … so das Best-of von den Seiten da irgendwie sieht. Und dasselbe hätte ich halt gerne auch in der Übersicht generell vom Spielerprofil. Da muss ja auf der ersten Seite direkt das Wichtigste stehen. Wie es beim Football Manager auch ist, da sind ja auch Sachen von, wie ist die Leistung, wie ist die Karriere und so, dass das direkt sichtbar ist und nicht nur Attribute und Diszi-Stats …“

Dazu die Notizen vom 16.12.: Reiter Leistung hat eine leere linke Spalte (dort fehlen Medaillen je Disziplin, Top 10, Top 25), die Disziplin-Kacheln haben viel Leerraum, Überschriften gehören nach links, die Karriere soll Verletzungen zeigen.

## 1a. Chris' Rückmeldung zur ersten Fassung (19.12., 18:15, wörtlich)

> „ok was mir nicht gefällt ist dass das große profilbild weg ist, das will ich zurück! das pixel bild kann klein bleiben. Charakter und umfeld kann raus das brauch ich dort nicht. Beim training würd ich eher zeigen wie sehr sich jemand verbessert nicht was er trainiert. bei letzte einsätze brauchen wir nicht die werte aus der wertung -> Eignung PP und Platz reichen. Die grafik für diszis finde ich gut, könnt ich mir auch in der übersicht vorstellen unten die werte drunter aber bitte in unserem farbformat! [Stationen:] Das kann man auch kurz kompakt und hübscher darstellen mit den medaillen als icons, verletzung mit dem roten kreuz icon zb etc“

Umgesetzt in der zweiten Fassung:

| Wunsch | Umsetzung |
|---|---|
| Großes Profilbild zurück, Pixel-Figur klein | Links steht das Porträt groß (26 rem, 468 px bei 1920, 624 px bei 2560, Quelle `public/portraits-1024`). Die Pixel-Figur bleibt klein im Kopf neben dem Namen. |
| „Charakter und Umfeld“ raus | Tafel entfernt, auf der Startseite und im Fenster. Im Kopf bleibt nur das Charakter-Schild (ein Begriff, Werte im Hover). |
| Verbesserung statt Trainingsinhalt | Die Tafel Entwicklung zeigt die Veränderung seit Saisonstart: Summe der Attribute, Aufteilung Training, Leistung in den Spielen, Abbau, und die drei Attribute, die sich am meisten bewegt haben. Trainingsart und Trainingsziel stehen nicht mehr dort. |
| Letzte Einsätze ohne Wertung | Spalten nur noch Spieltag, Disziplin, Eignung, PP, Platz. Eignung und PP stehen im Kästchen. |
| Säulengrafik auch in der Übersicht, Werte im Farbformat | Die Tafel Disziplinen der Startseite ist jetzt die Säulengrafik. Unter jeder Säule steht der Wert als Kästchen nach Farbkonzept, darunter das Icon. Im Fenster ebenso. |
| Stationen kompakt mit Icons | Stationen sind Plaketten mit Zeichen: Medaille in Gold, Silber, Bronze, rotes Kreuz für Verletzung, Blatt für Vertrag, Pfeil für Draft, Schild für ein Amt. Karten und Zeitstrafen in „Laufbahn gesamt“ ebenfalls als Zeichen. |

**Nachtrag Chris, 19.12., 23:22 (wörtlich):** „da wo stationen und medaillen sind kommen dann auch season awards rein wenn jemand welche gewinnt“. Umgesetzt: Saison-Awards (`lib/foundation/player-season-awards.ts`, zum Beispiel Spieler der Saison, Sprung der Saison, Neuzugang der Saison) stehen als goldene Plakette mit Pokal bei den Stationen, als Pokal in der Saison-Zeile und als Zähler neben den Medaillen in „Laufbahn gesamt“, im Fenster in der Zeile „Medaillen · Awards“.

## 2. Befund: so ist es heute

| Stelle | Heute |
|---|---|
| Überblick des Profils | Ein Viertel der Seite ist die Figur auf ihrer Bühne. Daneben Attribute, vier große Disziplin-Kacheln mit viel Leerraum, ein PP-Diagramm, Vertrag. Keine Karriere, keine Medaillen, kein Vergleich mit Liga oder Kader. |
| Seiten-Drawer (`SpielerKurzprofil`) | Schmale Spalte am rechten Rand mit sechs eigenen Reitern. Das ist eine zweite Reiterzeile über der Seite und verstößt gegen „Navigation plus eine Reiterzeile“. Auf dem ersten Reiter stehen nur Form, Moral, Attribute und drei Disziplinen. Die Liste dahinter wird unscharf. |

## 3. Leitgedanke

1. **Die Startseite ist das Best-of aller Reiter.** Jede Tafel ist die Kurzfassung eines Reiters und führt mit einem Klick dorthin (wie im Football Manager).
2. **Das Kurzprofil-Fenster ist die Startseite in klein.** Gleiche Bausteine, gleiche Reihenfolge, gleiche Zahlen. Es hat keine Reiter und scrollt nicht.
3. **Keine Zahl steht zweimal auf der Seite.** Marktwert, Gehalt und Vertrag stehen nur im Kopf, die Punkte nur in der Tafel Leistung.
4. **Auf der Seite stehen Zahl, Kästchen und Rang.** Jede Erklärung liegt im Hover, immer gleich gebaut: Titel und Zahl, Lage auf der Skala, Zeilen mit Plus und Minus, ein Hinweis.

## 4. Die Startseite (Reiter Überblick)

**Kopf (ein Band über die ganze Breite).** Name, Klasse in Klassenfarbe mit Icon, Rasse, Team, Charakter-Schild, Kapitänsbinde, daneben die Pixel-Figur klein. „Am stärksten in“ nennt die drei besten Disziplinen mit Kaderplatz. Vier Kacheln: Stärke und Potenzial mit Liga-Platz, Marktwert, Gehalt (groß je Saison, klein je Spieltag), Vertrag mit Stimmung. Rechts der Zustand: Status, Form, Moral (Gesicht in Farbe plus Zahl und Veränderung), Belastung.

**Darunter links das große Profilbild** mit dem Kaderplatz, darunter die Attribute. **Rechts daneben vier Felder (zwei mal zwei):**

| Stelle | Tafel | Inhalt | führt zu |
|---|---|---|---|
| links oben | Großes Profilbild | Porträt in voller Spaltenbreite, Kaderplatz als Marke. Der Rahmen der Top-Spieler sitzt hier. | – |
| links unten | Attribute | zwölf Werte in vier Bereichen, Bereichswert im Kopf jeder Gruppe, Veränderung seit Saisonstart als ▲ ▼ | – |
| oben Mitte | Disziplinen | alle 20 als Säulen in vier Gruppen. Unter jeder Säule der Wert als Kästchen nach Farbkonzept und das Icon. Strich = Mitte der Liga, Punkt = dort schon gepunktet (steht im Hover). | Reiter Disziplinen |
| oben rechts | Entwicklung | Veränderung der Attribute seit Saisonstart (Summe), Luft bis zum Potenzial, Aufteilung Training, Leistung in den Spielen, Abbau, die drei am meisten bewegten Attribute | Reiter Entwicklung |
| oben rechts | Rolle im Kader (neu) | in wie vielen Disziplinen der Spieler einen Stammplatz hat, wo er die Nummer 1 im Kader ist, Einsatzquote, „Als Nächstes“ mit den kommenden drei Disziplinen und seinem Wert | Depth Chart |
| unten Mitte | Leistung | Player Points der Saison mit Liga- und Kaderplatz. Sechs Zahlen (Einsätze, Schnitt, MVP, Medaillen, Top 10, Top 25). **Punkte je Bereich** als vier Balken. **Punkte je Spieltag** als Säulen über alle 20 Spieltage. **Letzte Einsätze** mit Eignung, PP und Platz | Reiter Leistung |
| unten rechts | Karriere | eine Zeile je Saison (Team, Einsätze, PP, Platz, Medaillen und Awards, Marktwert), Laufbahn gesamt mit Medaillen, Saison-Awards, Verletzungen und Karten als Zeichen, „Stationen und Awards“ als Plaketten (Medaille, Saison-Award mit Pokal, Verletzung, Vertrag, Draft, Amt). Die Startseite zeigt die fünf jüngsten Plaketten, der Rest steht im Reiter Karriere („+3 weitere“). | Reiter Karriere |

Die große Figuren-Bühne (Stand, Lauf, Angriff, Treffer) verschwindet vom Überblick. Vorschlag: Ein Klick auf die kleine Figur im Kopf öffnet sie groß.

In Saison 1 ist die Karriere-Tafel noch halb leer (eine Saison-Zeile, eine oder zwei Stationen). Sie füllt sich mit jeder Saison, der Schalter „Beispiel Saison 3“ zeigt das.

## 5. Das Kurzprofil-Fenster (ersetzt den Seiten-Drawer)

- **Ein Fenster statt einer Randspalte.** 63 rem breit und 54 rem hoch (1134 × 967 px bei 1920, 1512 × 1289 px bei 2560), also rund 59 % der Breite statt 28 %. Es wächst mit dem Bildschirm.
- **Die Liste bleibt links sichtbar und scharf.** Die gewählte Zeile ist golden markiert. Ein Klick auf eine andere Zeile wechselt den Spieler, ohne das Fenster zu schließen.
- **Blättern** mit ← → durch die Liste, die das Fenster geöffnet hat (Kader, Markt, Scouting, Bestenliste). **Enter** öffnet das ganze Profil, **Esc** schließt.
- **Keine Reiter, kein Scrollen.** Kopf und Kacheln wie auf der Startseite, das Porträt bleibt hier klein. Links Attribute und die Saison (Punkte je Bereich als Balken, letzte Einsätze mit Eignung, PP, Platz). Rechts alle 20 Disziplinen als Säulen mit dem Wert im Kästchen darunter, darunter Entwicklung und Karriere in Kurzform.
- **Knöpfe unten** wie heute: Ganzes Profil öffnen, Verlängern, Verkaufen. Bei fremden Spielern stattdessen Scouten oder Merken.
- **Verwandt mit der Spielerkarte in der Arena** (`docs/design/spieler-drawer-16-12.md`, PR #2382): Beide nutzen dieselben Bausteine. Die Arena-Karte bleibt die schmalere Fassung mit „Dieses Spiel“ ganz oben.

## 6. Regeln, die das Mockup einhält

- **Farbkonzept:** Kästchen-Art C. Farbe einer Zahl ist immer die Stufe, Bereichs- und Klassenfarbe nur als Streifen, Etikett und Icon. Plus und Minus nur grün und rot mit Pfeil. Gold nur für Bedienung. Jede Tafel trägt ihr Schild (Absolut, Liga 1, Fest 0 bis 100).
- **Skala:** Das Profil und das Fenster zeigen Disziplinen, Bereiche und Stärke standardmäßig absolut (alle Spieler). Der Schalter oben rechts stellt auf die eigene Liga um. Attribute bleiben fest. Punkte und Ränge sind immer Liga-Werte.
- **Zweispaltig:** Power und Speed links, Mental und Social rechts.
- **Navigation plus eine Reiterzeile.** Das Fenster hat keine eigene Reiterzeile.
- **Erklärungen nur im Hover**, keine Sätze neben Zahlen und keine Legenden unter den Tafeln.
- **Gehalt** groß je Saison, klein je Spieltag. **Rang 1 ist der Beste.**
- **Mehrspieler:** „Eigener Kader“ ist immer das Team des aktiven Managers, die Liga ist dessen Liga.
- **Fremde Spieler:** Gleiche Seite und gleiches Fenster. Verdeckte Werte als gestricheltes Nebel-Kästchen mit Untergrenze (Farbkonzept Abschnitt 7), Charakter-Zahlen nur beim eigenen Kader. Im Mockup nicht gezeigt.
- **Rahmen der Top-Spieler** (Diamant, Gold, Silber, Bronze) bleibt am Porträt. Im Kader von Well Done hat ihn derzeit niemand.

## 7. Was es für den Bau braucht

| Baustein | Stand |
|---|---|
| Attribute, Disziplinen, Form, Moral mit Gründen, Belastung, Vertrag, Charakter-Begriff | im Spielstand vorhanden |
| Veränderung seit Saisonstart je Attribut, mit Aufteilung Training, Leistung, Abbau | vorhanden (`seasonTrainingAccumulator`: `startAttribute` und `verlauf` mit `z`, `p`, `a`; Rechenstelle `baueSaisonFortschritt` in `lib/training/training-heatmap.ts`) |
| Großes Porträt | vorhanden (`public/portraits-1024`, `getGrossePortraetUrl`) |
| Zeichen für Medaille, Verletzung, Karten, Vertrag, Draft, Amt | im Mockup als kleine Vektorzeichen, im Bau die vorhandenen Zeichen der App nutzen, wo es sie gibt |
| Punkte je Bereich, je Spieltag, je Einsatz, Platz in der Disziplin, Top 10, MVP | vorhanden (`playerDisciplinePerformances`) |
| Medaillen und Top 25 | aus dem Platz in der Disziplin ableitbar, braucht eine Rechenstelle |
| Rolle im Kader (Stammplatz) | aus Kaderplatz und Plätzen je Disziplin ableitbar, braucht eine Rechenstelle (dieselbe wie das Depth Chart) |
| Stationen der Karriere | Draft, Transfers, Vertragsereignisse, Verletzungen und Karten liegen einzeln vor, es fehlt eine gemeinsame Liste |
| Kästchen, Balken, Skalen | hängt am Kern-PR des Farbkonzepts (`stufeFuer`, `WertKaestchen`, `WertBalken`) |

**Bau-Scheiben (erst nach Chris' „bau das“, je ein Sonnet-Thread):**
1. P1 Bausteine: Kopf, Kennzahl-Kacheln, Zustand, Hover-Muster, großes Profilbild. Danach die Startseite mit Attribute, Disziplinen (Säulengrafik), Entwicklung.
2. P2 Leistung und Karriere: Punkte je Bereich und Spieltag, Medaillen, Stationen, Rolle im Kader.
3. P3 Kurzprofil-Fenster aus denselben Bausteinen, alter Drawer fliegt raus (alle Aufrufer: Kader, Markt, Scouting, Bestenliste).
4. P4 Fremde Spieler: Nebel-Kästchen und Wissensstufen.

## 8. Offene Fragen an Chris

1. **Fenster:** So groß und rechts, mit der Liste links sichtbar? Oder lieber mittig über der Seite?
2. **Figur:** Entschieden am 19.12.: Das große Profilbild kommt zurück, die Pixel-Figur bleibt klein. Offen ist nur noch, ob ein Klick auf die kleine Figur die große Bühne öffnen soll.
3. **Rolle im Kader:** Ist die neue Tafel (Stammplatz in x von 20 Disziplinen) gewünscht?
4. **Karriere:** Reichen die Spalten Einsätze, PP, Platz, Medaillen und Marktwert je Saison, oder fehlt etwas (zum Beispiel Gehalt)?
5. **Fenster:** Soll das Porträt auch im kleinen Fenster größer werden? In der zweiten Fassung ist es dort klein geblieben.

## 9. Nebenbefund

Von den 13 Spielern von Well Done haben nur 3 eine Pixel-Figur (Amber, Greybeard, Gronkslime). Die Regel verlangt für den Kader eines menschlichen Teams alle Figuren. Im Mockup zeigen die anderen 10 nur das Porträt.

Zweiter Nebenbefund (19.12. abends): Bei fast allen 13 Spielern weicht der Disziplinwert Mini DM stark vom gespeicherten Saisonstart ab (zwischen −4,4 und +5,6), obwohl sich die Attribute in drei Spieltagen nur um Zehntel bewegt haben. Die anderen 19 Disziplinen bewegen sich im erwarteten Rahmen. Das sieht nach einem Startwert aus, der anders gerechnet wurde als der heutige Wert (`seasonTrainingAccumulator.startDisziplinwerte` gegen `currentDisciplineValues`), und würde in der Spalte „Saisonstart“ des echten Profils eine falsche Veränderung zeigen. Nicht untersucht, nur gemeldet. Die Tafel Entwicklung im Mockup rechnet deshalb nur mit den Attributen.
