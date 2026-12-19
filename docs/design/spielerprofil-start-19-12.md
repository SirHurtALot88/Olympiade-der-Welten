# Spielerprofil: Startseite und Kurzprofil-Fenster (Konzept 19.12.)

Nur Konzept und Mockup, kein Spielcode. Mockup: `public/mockups/spielerprofil-start-19-12.html`
(`?ansicht=profil|fenster`, `?spieler=amber` oder Nummer 1 bis 13, `?skala=abs|liga`, `?hover=dis|pp|moral|vertrag|staerke`, `?karriere=beispiel`).
Bilder bei 1920×1080 und 2560×1440: `/mnt/project-files/spielerprofil/`.
Farben und Kästchen folgen `docs/regeln/farbkonzept.md` (Entwurf, PR #2578, Kästchen-Art C · FM-Art).
Alle Zahlen stammen aus dem Live-Stand vom 19.12. (Spielstand „CF new“, Well Done, Liga 1, Saison 1, Spieltag 4).
Einzige Ausnahme ist der Schalter „Beispiel Saison 3“ in der Karriere-Tafel, er ist als Beispiel markiert.

## 1. Auftrag (Chris, 19.12.)

> „… ob der Spieler Drawer, der von der Seite kommt, das ist ja noch ein altes Artefakt, letztendlich aus Retool-Zeiten, ob wir den noch weiter nutzen oder ob wir einfach so eine kleinere Version machen vom Spielerprofil … so ein eigenes Fenster, dann hätte man noch mehr Platz, die Stats noch ein bisschen zu unterstützen, dass man da auch so Player Points aus den verschiedenen Bereichen oder noch ein kleines Balkendiagramm machen kann, dass man … so das Best-of von den Seiten da irgendwie sieht. Und dasselbe hätte ich halt gerne auch in der Übersicht generell vom Spielerprofil. Da muss ja auf der ersten Seite direkt das Wichtigste stehen. Wie es beim Football Manager auch ist, da sind ja auch Sachen von, wie ist die Leistung, wie ist die Karriere und so, dass das direkt sichtbar ist und nicht nur Attribute und Diszi-Stats …“

Dazu die Notizen vom 16.12.: Reiter Leistung hat eine leere linke Spalte (dort fehlen Medaillen je Disziplin, Top 10, Top 25), die Disziplin-Kacheln haben viel Leerraum, Überschriften gehören nach links, die Karriere soll Verletzungen zeigen.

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

**Kopf (ein Band über die ganze Breite).** Porträt mit Kaderplatz, daneben die Pixel-Figur klein. Name, Klasse in Klassenfarbe mit Icon, Rasse, Team, Charakter-Schild, Kapitänsbinde. „Am stärksten in“ nennt die drei besten Disziplinen mit Kaderplatz. Vier Kacheln: Stärke und Potenzial mit Liga-Platz, Marktwert, Gehalt (groß je Saison, klein je Spieltag), Vertrag mit Stimmung. Rechts der Zustand: Status, Form, Moral (Gesicht in Farbe plus Zahl und Veränderung), Belastung.

**Vier Spalten darunter:**

| Spalte | Tafel | Inhalt | führt zu |
|---|---|---|---|
| 1 | Attribute | zwölf Werte in vier Bereichen, Bereichswert im Kopf jeder Gruppe, Veränderung seit Saisonstart als ▲ ▼ | – |
| 1 | Entwicklung | Balken Stärke bis Potenzial, Luft nach oben, Training, Trainingsziel, was sich seit Saisonstart bewegt hat | Reiter Entwicklung |
| 1 | Charakter und Umfeld | neun Persönlichkeitswerte als kleine Skalen (die zwei auffälligsten in Gold), Traits, Freunde und Rivalen | Reiter Charakter |
| 2 | Disziplinen | alle 20 in vier Gruppen, Kästchen nach Farbkonzept, Platz im eigenen Kader, Ring = dort schon Punkte geholt. Unten „Als Nächstes“: die kommenden vier Disziplinen mit dem Wert des Spielers | Reiter Disziplinen |
| 3 | Leistung | Player Points der Saison mit Liga- und Kaderplatz. Sechs Zahlen (Einsätze, Schnitt, Medaillen, Top 10, Top 25, MVP). **Punkte je Bereich** als vier Balken. **Punkte je Spieltag** als Säulen über alle 20 Spieltage. **Letzte Einsätze** mit Eignung, Wertung, Abstand, PP und Platz | Reiter Leistung |
| 4 | Rolle im Kader (neu) | in wie vielen Disziplinen der Spieler einen Stammplatz hat, wo er die Nummer 1 im Kader ist, Einsatzquote | Depth Chart |
| 4 | Karriere | eine Zeile je Saison (Team, Einsätze, PP, Platz, Marktwert), Stationen (Draft, Wechsel, Vertrag, Verletzung, Medaille, Amt), Laufbahn gesamt mit Medaillen, Verletzungen und Karten | Reiter Karriere |

Die große Figuren-Bühne (Stand, Lauf, Angriff, Treffer) verschwindet vom Überblick. Vorschlag: Ein Klick auf die kleine Figur im Kopf öffnet sie groß.

## 5. Das Kurzprofil-Fenster (ersetzt den Seiten-Drawer)

- **Ein Fenster statt einer Randspalte.** 63 rem breit und 54 rem hoch (1134 × 967 px bei 1920, 1512 × 1289 px bei 2560), also rund 59 % der Breite statt 28 %. Es wächst mit dem Bildschirm.
- **Die Liste bleibt links sichtbar und scharf.** Die gewählte Zeile ist golden markiert. Ein Klick auf eine andere Zeile wechselt den Spieler, ohne das Fenster zu schließen.
- **Blättern** mit ← → durch die Liste, die das Fenster geöffnet hat (Kader, Markt, Scouting, Bestenliste). **Enter** öffnet das ganze Profil, **Esc** schließt.
- **Keine Reiter, kein Scrollen.** Kopf und Kacheln wie auf der Startseite. Links Attribute und die Saison (Punkte je Bereich als Balken, letzte Einsätze). Rechts alle 20 Disziplinen als Säulen (Strich = Mitte der Liga, Punkt = dort schon gepunktet), darunter Charakter und Karriere in Kurzform.
- **Knöpfe unten** wie heute: Ganzes Profil öffnen, Verlängern, Verkaufen. Bei fremden Spielern stattdessen Scouten oder Merken.
- **Verwandt mit der Spielerkarte in der Arena** (`docs/design/spieler-drawer-16-12.md`, PR #2382): Beide nutzen dieselben Bausteine. Die Arena-Karte bleibt die schmalere Fassung mit „Dieses Spiel“ ganz oben.

## 6. Regeln, die das Mockup einhält

- **Farbkonzept:** Kästchen-Art C. Farbe einer Zahl ist immer die Stufe, Bereichs- und Klassenfarbe nur als Streifen, Etikett und Icon. Plus und Minus nur grün und rot mit Pfeil. Gold nur für Bedienung. Jede Tafel trägt ihr Schild (Absolut, Liga 1, Fest 0 bis 100).
- **Skala:** Das Profil und das Fenster zeigen Disziplinen, Bereiche und Stärke standardmäßig absolut (alle Spieler). Der Schalter oben rechts stellt auf die eigene Liga um. Attribute bleiben fest. Punkte und Ränge sind immer Liga-Werte.
- **Zweispaltig:** Power und Speed links, Mental und Social rechts.
- **Navigation plus eine Reiterzeile.** Das Fenster hat keine eigene Reiterzeile.
- **Erklärungen nur im Hover**, keine Sätze neben Zahlen.
- **Gehalt** groß je Saison, klein je Spieltag. **Rang 1 ist der Beste.**
- **Mehrspieler:** „Eigener Kader“ ist immer das Team des aktiven Managers, die Liga ist dessen Liga.
- **Fremde Spieler:** Gleiche Seite und gleiches Fenster. Verdeckte Werte als gestricheltes Nebel-Kästchen mit Untergrenze (Farbkonzept Abschnitt 7), Charakter-Zahlen nur beim eigenen Kader. Im Mockup nicht gezeigt.
- **Rahmen der Top-Spieler** (Diamant, Gold, Silber, Bronze) bleibt am Porträt. Im Kader von Well Done hat ihn derzeit niemand.

## 7. Was es für den Bau braucht

| Baustein | Stand |
|---|---|
| Attribute, Disziplinen, Form, Moral mit Gründen, Belastung, Vertrag, Training, Charakter, Beziehungen | im Spielstand vorhanden |
| Punkte je Bereich, je Spieltag, je Einsatz, Platz in der Disziplin, Top 10, MVP | vorhanden (`playerDisciplinePerformances`) |
| Medaillen und Top 25 | aus dem Platz in der Disziplin ableitbar, braucht eine Rechenstelle |
| Rolle im Kader (Stammplatz) | aus Kaderplatz und Plätzen je Disziplin ableitbar, braucht eine Rechenstelle (dieselbe wie das Depth Chart) |
| Stationen der Karriere | Draft, Transfers, Vertragsereignisse, Verletzungen und Karten liegen einzeln vor, es fehlt eine gemeinsame Liste |
| Kästchen, Balken, Skalen | hängt am Kern-PR des Farbkonzepts (`stufeFuer`, `WertKaestchen`, `WertBalken`) |

**Bau-Scheiben (erst nach Chris' „bau das“, je ein Sonnet-Thread):**
1. P1 Bausteine: Kopf, Kennzahl-Kacheln, Zustand, Hover-Muster. Danach die Startseite mit Attribute, Disziplinen, Entwicklung.
2. P2 Leistung und Karriere: Punkte je Bereich und Spieltag, Medaillen, Stationen, Rolle im Kader.
3. P3 Kurzprofil-Fenster aus denselben Bausteinen, alter Drawer fliegt raus (alle Aufrufer: Kader, Markt, Scouting, Bestenliste).
4. P4 Fremde Spieler: Nebel-Kästchen und Wissensstufen.

## 8. Offene Fragen an Chris

1. **Fenster:** So groß und rechts, mit der Liste links sichtbar? Oder lieber mittig über der Seite?
2. **Figur:** Reicht die kleine Figur im Kopf, mit der großen Bühne per Klick? Heute nimmt die Bühne ein Viertel des Überblicks ein.
3. **Rolle im Kader:** Ist die neue Tafel (Stammplatz in x von 20 Disziplinen) gewünscht?
4. **Karriere:** Reichen die Spalten Einsätze, PP, Platz und Marktwert je Saison, oder fehlt etwas (zum Beispiel Gehalt oder Medaillen je Saison)?

## 9. Nebenbefund

Von den 13 Spielern von Well Done haben nur 3 eine Pixel-Figur (Amber, Greybeard, Gronkslime). Die Regel verlangt für den Kader eines menschlichen Teams alle Figuren. Im Mockup zeigen die anderen 10 nur das Porträt.
