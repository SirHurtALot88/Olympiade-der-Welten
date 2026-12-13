# Alle 20 Disziplinen in der Iso-Sicht: Regelwerke, Assets, Kosten, Wellen (Konzept, Fable, 12.12.)

Grundlage: `docs/design/spiel-bibel.md` (gilt), `docs/design/spiel-bibel-interview.md` (Chris' Antworten im Wortlaut, vollständig gelesen; Block 7 enthält seine Wünsche je Disziplin), `docs/design/kern-konzept-12-12.md` (Abschnitte 2, 3, 6, 7, 9), `docs/regeln/pixellab.md`, `docs/regeln/abnahme-arena.md`, `docs/regeln/ui-stil.md`, `docs/design/stand-aller-disziplinen.md`. Mockup: `public/mockups/iso-alle-20-12-12.html`.

**Reines Konzept.** Kein Engine-Code, keine Wertungsänderung, keine Messläufe, **keine PixelLab-Bestellung** (nur GET: Preisliste und Endpunkt-Beschreibungen gelesen). Alle Regelzahlen sind Startwerte für das End-Balancing.

## 0. Kurzfassung für Chris

**Was du bekommst:** alle 20 Disziplinen neu auf dem gemeinsamen Kern, in der Raute, mit einem Baukasten aus Böden, Tribünen, Banden und Effekten, der nur einmal bestellt wird. Jede Disziplin hat ein sichtbares Geschehen, das die Wertung entscheidet. Die leeren Bühnen-Disziplinen werden neu erfunden:

| Heute | Neu |
|---|---|
| Gewichtheben: zwei stehen, eine Zahl erscheint | **Strongman-Halle** (Vorbild Physical 100): Atlassteine aus der Mitte holen, Tauziehen am Schlitten, Hantel-Finale mit Ansage vor Publikum. Beide Teams gleichzeitig. |
| Wettessen: Esser an Plätzen | **Die Tafel als Kampfzone:** zwölf an einem Tisch, das Essen lebt und steht in der Mitte, es wird gegriffen, geklaut, getreten und gewürgt. |
| Showcase: Acts nacheinander | **Bühnen-Battle:** zwei Acts gleichzeitig, das Publikum als Tauziehen, Sabotage aus den Kulissen, Tomaten und Unterhosen. |
| Eiskunstlauf: einer läuft, Note | **Eis-Duell:** beide gleichzeitig auf dem Eis, Laufwege kreuzen sich, Kufen-Attacke im Anlauf. |
| Speed-Schach: Brett und Uhr | **Vorschlag Lebendschach:** das Brett ist der Kachelboden, Steinfiguren ziehen und zertrümmern sich, jeder Zug wird wirklich gewählt, zwei Bretter gleichzeitig. |
| Zeitfahren: einer allein | **Intervallstart** auf einem Rundkurs: alle sind nacheinander auf der Strecke, man wird eingeholt und macht die Tür zu. |

**Größer gedacht (Chris, 12.12.):** Iso allein reicht nicht. Es gibt zwei Arten von Disziplinen:

- **Arena** (passt auf einen Schirm, die Regie zoomt ins Geschehen): TDM, Mini-DM, Hockey, Football, Basketball, Tennis, Gewichtheben, Breaking, Wettessen, Showcase, Eiskunstlauf, Speed-Schach, Fechten je Areal.
- **Welt** (viel größer als der Schirm, man sieht Ausschnitte): Takeshi (150 Kacheln langer Parcours), Zeitfahren (Etappen mit Höhenprofil wie eine Tour zu Fuß), Staffel (lange Runde), Spurt (lange Bahn), Climbing (hohe Wand), Battlefield (großes Gelände), I-Spy (mehrere Räume).
- Dazu kommt **der Kameramann** als eigene Schicht für alle 20: Totale, Verfolgerfahrt, Nahaufnahme, Gegenschuss, kleines Fenster, Karte der ganzen Welt mit allen Läufern, Höhenprofil. Abschnitte 1.7 bis 1.9.
- **Ein Pixelraster für alles** (Ramona und Chris): Boden, Requisiten und Figuren haben dieselbe Pixelgröße, vergrößert wird nur ganzzahlig. Stil: **Chibi, niedlich-gedrungen und trotzdem dreckig.** Abschnitt 3.1.
- **Vom Bestand fehlt nichts, es kommt nur dazu:** Liste je Disziplin in Abschnitt 2.1.

**Was es kostet (PixelLab-Generationen, Guthaben rund 2.700), neu gerechnet mit den größeren Welten:**

| Paket | Pflicht | Wunsch zusätzlich |
|---|---:|---:|
| Gemeinsamer Katalog (Böden, Höhen-Baukasten, Tribüne, Publikum, Bande, Requisiten, Effekte, Stilprobe) | 370 bis 630 | 231 bis 298 |
| Schiedsrichter-Figuren (3 Pflicht, 7 weitere Wunsch) | 84 bis 100 | 175 |
| Kulissen, Requisiten, Effekte der 20 Disziplinen | 417 bis 649 | 146 bis 228 |
| Animationen für 25 Schaufenster-Figuren | 522 bis 683 | 483 bis 630 |
| Ersatzfiguren-Satz statt der Glatzkopf-Figur (8 Stück) | 256 bis 304 | – |
| **Summe** | **1.650 bis 2.365** | **+1.035 bis 1.330** |
| **Pflicht + Wunsch** | | **2.685 bis 3.695** |
| Echte Figuren für alle 273 Kaderspieler ohne Figur (eigenes Paket, Abschnitt 6) | – | 8.740 bis 10.370 |

- Gegenüber der ersten Fassung: Pflicht +170 bis +265. Das sind der Höhen-Baukasten, mehr Streckenrequisiten für die großen Welten, die höhere Kletterwand und eine gründlichere Stilprobe.
- **Pflicht passt ins Guthaben** (Rest 335 bis 1.050).
- **Pflicht + Wunsch passt nur im günstigsten Fall.** Im teuren Fall fehlen rund 995. Dann rutschen zuerst die Horizont-Bilder (150), die sieben weiteren Schiedsrichter (175) und die Wunsch-Animationen in den nächsten Monat.
- **Die echten Figuren für alle KI-Kader passen in keinen Monat.** Vorschlag: gestuft über mehrere Monate (Abschnitt 6).
- **Bestellt ist nichts.**

**Freigabefragen:**

1. **Pflicht-Paket freigeben** (1.650 bis 2.365)? Bestellt wird in drei Schritten: Stilprobe (50 bis 70; sie prüft Pixelraster und Chibi-Stil neben den Figuren), dann Katalog, dann je Welle.
2. **Neue Animationen** (bisher gesperrt): die sechs Pflicht-Posen Rempeln, Niederschlag, Wurf, Klettern, Stemmen, Sitzen/Essen für die 25 Schaufenster-Figuren (522 bis 683)?
3. **Ersatzfiguren-Satz** (neue Figuren, bisher gesperrt): acht Körperbau-Typen im PixelLab-Stil, in Teamfarbe, für alle Kaderspieler ohne eigene Figur (256 bis 304)? Sonst laufen 62 % der KI-Kaderplätze weiter als Glatzkopf-Figur durch die neue Iso-Welt.
4. **Rest des Guthabens:** lieber Wunsch-Kulissen und Wunsch-Animationen, oder echte Figuren für KI-Kader (rund 35 je Figur, also 17 bis 35 Figuren)?
5. **Gewichtheben vorziehen** in Welle 2, direkt nach dem TDM-Pilot? Das weicht von der festgelegten Wellenfolge ab.
6. **Climbing:** Die Wand steht auf der Diagonale der Raute und erscheint deshalb frontal im Bild (Iso-richtig, die Kulissen vom 07.12. bleiben nutzbar). Einverstanden, oder soll die Wand an eine schräge Kante (alles neu, rund +120)?
7. **I-Spy:** neu als Iso-Raum aus Möbeln (Pflicht: ein Raum, Wunsch: drei), obwohl die Bibel dort ein Einzelbild erlauben würde. Einverstanden?
8. **Spielfeldlinien** (Mittellinie, Kreise, Endzonen) als bestellte Aufkleber-Kacheln, die der Code nur einfärbt und legt. Einverstanden?
9. **Speed-Schach:** Lebendschach und Tandem sind mein Vorschlag auf deine Bitte hin („Fable soll überlegen“). Passt das, oder lieber das Brett auf dem Tisch in Nahaufnahme mit derselben echten Zugwahl?
10. **Football:** Die Gefahren-Arena (Wasser mit Kreatur vor der Endzone) ist als zweite Variante eingeplant, Goal-Line-Stand bleibt als dritte für die Solo-Wertung. Oder soll sie Goal-Line-Stand ersetzen?
12. **Zeitfahren als Tour:** vier Etappen (Bergkurs, Talrunde, Küste, Stadt), je Spiel wird eine gezogen. Reichen vier zum Start, und passen die Namen?
11. **Offene zweite Varianten**, für die das Interview noch keine Antwort hat: Mini-DM (Vorschlag: 1-gegen-1-Leiter, die heutige Vier-Team-Grube bleibt als dritte), Staffel (Vorschlag „Freie Staffel“), Zeitfahren (Vorschlag „Team-Zug“). Einverstanden?

## 1. Gemeinsame Festlegungen für alle 20

### 1.1 Maßstab und Kachel

- **1 Kachel = 1 Meter = 48 × 24 Bildpunkte** (Raute 2:1). Die Figuren (80er-Canvas, Körper etwa 48 Punkte hoch) stehen dazu im Verhältnis 1:1, ohne Skalierung. Bei 2560×1440 wird alles ganzzahlig verdoppelt, bei 1920×1080 anderthalbfach (Zoomstufen aus dem Kern-Konzept 3.4).
- Die Stilprobe prüft 48 gegen 64 Punkte Kachelbreite. Entschieden wird vor der Katalog-Bestellung.
- Requisiten werden im selben Maßstab bestellt und am Fußpunkt verankert. Jedes Requisit hat einen Grundriss in Kacheln (für Kollision und Tiefensortierung).
- Die Umrechnung Boden zu Bild ist die eine Funktion aus Kern B1 (`kernProjekt`). Keine Disziplin rechnet selbst in Bildpunkten.

### 1.2 Was jede Disziplin vom Kern bekommt

| Schicht | Für alle gleich | Die Disziplin liefert |
|---|---|---|
| Bühne | Kachelkarte, Tiefensortierung, Boden in Zwischenfläche | Kartenmaß, Zonen, Hindernisse, Gefahren |
| Körper | Kreis mit Gewicht, Kollision, Rempler, Rückstoß, Taumeln, Sturz | Parameter (wie hart, wie oft, was ist Foul) |
| Aktionen | Schlag, Schuss, Zauber, Heilung, Rempler, Abwehr, Ausweichen | eigene Aktionen (Pass, Wurf, Griff, Heben, Biss, Zug) |
| Kopf | Zielwahl, Position, Risiko, Schutz, Revanche aus Slot, Rolle, Persönlichkeit | Ziele der Disziplin (Ball, Punkt, Linie, Teller) |
| Regelwerk | – | was zählt, wann Schluss ist, was gepfiffen wird |
| Ereignisstrom | Wertung, Boxscore, Kommentar, Regie, Ton lesen dieselbe Liste | eigene Ereignisarten |

### 1.3 Wie die Matrix in den Aktionen ankommt (für alle 20 gleich)

Die Eignungsmatrix bleibt gesperrt. Jede Disziplin bekommt eine **Kanal-Tabelle**: Jedes Attribut mit Gewicht über null hat mindestens eine sichtbare Aktion, deren Gelingen es mitbestimmt. Das Gelingen liest immer die Eignung der Disziplin plus einen Anteil des Einzelattributs (wie heute in `tdmKaempfer`). Die Anteile werden nach der Budget-Methode so gesetzt, dass der gemessene Einfluss je Attribut höchstens 25 Prozentpunkte vom Matrixgewicht abweicht (Pflichtschranke, Ziel unter 15). Weicht eine Mechanik zwingend ab, geht das nur über einen dokumentierten Override wie `lib/player-generator/spiel-eignung-overrides.ts`; **in diesem Konzept ist kein Override vorgesehen.**

In den Steckbriefen steht je Disziplin die Kanal-Tabelle in Kurzform („Gewicht → Aktion“). Persönlichkeit, Slot und Rolle bestimmen nur, **welche** Aktion jemand versucht, nie wie gut sie gelingt.

### 1.4 Dauer, Varianten, Wertung

- Jede Disziplin: 3 bis 5 Minuten bei vollem Kader (k = 6), Ziel etwa 4. Keine Zeitlupe. Wo ein Durchgang zu kurz wäre, laufen zwei Schauplätze gleichzeitig oder es gibt mehrere kurze Abschnitte.
- **Vorspulen:** Chris will lieber 3 bis 5 Minuten und spult bei Bedarf. Der Vorlauf (2-fach, 4-fach) lässt die Rechnung schneller laufen, nie die Uhr langsamer. Spult er eine Disziplin regelmäßig, bekommt sie eine Kurzvariante von 1 bis 2 Minuten (Best-of statt Leerlauf); jedes Regelwerk unten ist deshalb in Abschnitte geteilt, die sich einzeln kürzen lassen.
- Jede Disziplin hat mindestens zwei klar verschiedene Varianten, über die Varianten hinweg Team- und Solo-Wertung. Neue Varianten werden Einträge in `FORMAT_VARIANTEN` (Abfrage nur `formatVarianteFuer`), jede mit Rückweg-Schalter, Stempel und Schutzsumme.
- Einzelwertung (PP) kommt aus dem Ereignisstrom. Der Tagesanker und die Skalen bleiben, wie sie sind.

### 1.5 Schaufenster-Testweg (Chris, 12.12.)

Testteams für Pilot und Abnahmebilder bestehen **vollständig aus Spielern mit echter Figur** und dürfen frei zusammengestellt sein.

- **Heim:** Death Peaches (14 Figuren, komplett, mit Diagonalen).
- **Gast: „Schaufenster-Auswahl“** aus den elf weiteren Figuren, die schon alle acht Standrichtungen und diagonale Animationen haben (Liste `rotationen8` in `data/generated/figuren-sprites.json` auf `origin/claude/iso-diagonalen-schiris-12-12`: zusammen 25 Figuren).
- **Reiner Darstellungs-Testweg:** ein QA-Einstieg in der Arena (URL-Schalter bzw. `window.__arena.schaufenster(disziplin, variante)`), der zwei feste Aufstellungen aus diesen 25 Figuren lädt. Er liest keinen Spielstand, schreibt nichts, bucht nichts und berührt die Wertung nicht. Eignungswerte kommen aus den normalen Spielerdaten. Vigilante Wranglers ist als Testteam ungeeignet (KI-Team, 10 von 14 ohne Figur).
- Die Sichtprüfung am echten Spielstand (Regel vom 01.12.) bleibt zusätzlich Pflicht, sobald eine Disziplin scharf ist.

### 1.6 Was für alle 20 gleich gilt (aus Bibel und Interview)

| Thema | Regel für jede Disziplin |
|---|---|
| **Schiedsrichter** | Überall einer auf dem Feld, mit Blickfeld und Charakter. **Wer pfeift, steht vorher in der Einsatzliste** (Name, Porträt, Zug), der Manager kann sich darauf einstellen. Strafen: Verwarnung, Zeitstrafe, höchstens Platzverweis. **Nie Punktabzug:** Die bisherige Leistung zählt weiter, dem Team wird nichts aberkannt. |
| **Verletzung** | Angreifer und Verteidiger können sich verletzen, auch ohne Gegner (Ermüdung, Sturz, Gerät). Über alle 20 im Verhältnis zur Sportart, Ziel ein Team etwa alle 3 bis 5 Spieltage. **+0,5 PP für das Verletzen eines Gegners**, als Ereignis im Strom jeder Disziplin. Die Schutzregeln aus dem Kern (Schonfrist, Deckel je Opfer) gelten überall. |
| **Revanche und Groll** | Wer gefoult oder verletzt wurde, sucht den Täter beim nächsten Kontakt, verzeiht oder bekommt nachgelegt, je nach Charakter. Steht im Turm und im Kommentar. |
| **Eingriffe** | Zwei bis drei je Spiel: Zuruf, Taktikwechsel, Auswechseln, **Auszeit** (einmal je Spiel). Sie ändern Verhalten, nie Werte, wirken sofort (Entscheidung 9.5) und haben einen Preis. Beispiele je Familie in der Tabelle darunter. |
| **Derby** | Rivalität ab −3 oder Mensch gegen Mensch: Einlauf länger, Tribüne geteilt in beide Teamfarben, Derby-Banner an der Bande, Groll beginnt höher, der Kommentar hat eigene Zeilen, auf Wunsch Trash-Talk. Regelwerk und Wertung bleiben gleich. |
| **Einlauf und Ende** | Einlauf durch den Tunnel aus dem Katalog, der Hallensprecher (Silas oder der Radio-DJ) sagt Tabellenplatz, Form, Stars und Rivalität an. Stars bekommen Spotlight und Jubelpose. **Team-Hymnen** sind als Andockpunkt vorgesehen (später, Chris hat sie mit Suno gebaut). |
| **Doping** | Wirkt wie Form: als Schub obendrauf, nicht gegen die reine Eignung gemessen. Andockpunkt in jeder Disziplin ist derselbe (Schub auf die Disziplinwerte für dieses Spiel, höheres Verletzungsrisiko). Kontrolle und Strafe gehören der Liga, nicht dem Feld. |
| **Bestechung** | Andockpunkt ist der Schiedsrichter bzw. die Jury dieser Disziplin: Ein bestechlicher sieht für eine Seite schlechter hin. Besonders sichtbar bei Punktrichtern (Eiskunstlauf, Showcase) und den Lampen im Gewichtheben. Nie ohne Risiko, nicht jeder ist bestechlich. Das Regelwerk dazu ist ein eigenes Konzept. |
| **On-Fire** | Wer heiß läuft, trägt das On-Fire-Zeichen am Boden (Effekt aus dem Katalog), in allen Disziplinen. |

Eingriffe je Familie (Beispiele, Verhalten statt Werte):

| Familie | Zuruf | Taktik | Auswechseln | Auszeit |
|---|---|---|---|---|
| Kampf | „Auf den Heiler“, „Schützt X“ | Zurückfallen, alles nach vorn | zum nächsten Respawn | Formation neu, Groll kühlt ab |
| Feldspiel | „Mann decken“, „Tackelt hart“ | Tempo, Zone, Pressing | fliegender Wechsel | Spielzug ansagen |
| Bahn | „Mach die Tür zu“, „Hänge dich dran“ | Rennplan (früh, spät) | vor dem nächsten Lauf bzw. Bein | nur zwischen Läufen |
| Duell | „Auf den Körper“, „Bleib ruhig“ | Angriff oder Konter | nächster Slot | einmal, bricht den Lauf des Gegners |
| Bühne | „Stör ihn“, „Bleib sauber“ | Risiko im Programm | nächster Gang bzw. Act | Luft holen (Wettessen, Heben) |

### 1.7 Weltgröße je Disziplin: Arena oder Welt

Chris, 12.12.: „Es ist immer noch EIN Bildausschnitt … jetzt sieht alles von der Größe aus wie ein Tennisplatz. Bei manchen Disziplinen größer denken, mehr zeigen, mit Zooms arbeiten.“ Deshalb bekommt jede Disziplin eine feste Weltgröße. **Arena** heißt: Die Welt passt in der Totale auf einen Schirm, die Regie zoomt trotzdem ins Geschehen. **Welt** heißt: Die Welt ist deutlich größer als der Schirm, man sieht immer nur einen Ausschnitt, die Karte zeigt den Rest.

Maße in Kacheln (1 Kachel = 1 Meter). Eine Höhenstufe ist 1 Meter; Rampen verbinden Stufen.

| Nr. | Disziplin | Art | Welt in Kacheln | Höhenstufen | Was das für das Bild heißt |
|---|---|---|---|---|---|
| 1 | TDM | Arena | 28 × 18 | eine Ebene | Totale zeigt alles, Zoom auf Kontakt, kleines Fenster für die Flanke |
| 2 | Mini-DM | Arena | 20 × 20 | Fallen als Vertiefung (−1) | Totale, Zoom auf den Schubser |
| 3 | Battlefield | **Welt** | 60 × 36 (im Bau bis 80 × 48) | Gräben −1, Wälle +1, Wachturm +4 | fünf Punkte liegen nie gleichzeitig im Bild; Karte, Fahrt mit dem Trupp, Gegenschuss zum anderen Punkt |
| 16 | Gewichtheben | Arena | 30 × 18 | Podeste +1 bis +2, Plattform +0,5 | Totale über beide Spuren, Zoom auf Rempler und auf das Hantel-Finale |
| 4 | Hockey | Arena | 30 × 15 | eine Ebene | Stadion-Totale, Zoom auf Check, Schlägerei und Tor |
| 5 | Football | Arena | 36 × 18 (Gefahren-Arena 44 × 20) | eine Ebene; Wassergraben −1 | Totale, Fahrt mit dem Ball |
| 6 | Basketball | Arena | 28 × 15; Käfig 14 × 12 | eine Ebene | Totale, Zoom unter den Korb |
| 7 | Spurt | **Welt** | Bahn 60 × 10; Hatz-Rundkurs 80 × 40; HYROX-Halle 48 × 28 | Hürden; HYROX: Wand +3 | Verfolgerfahrt mit der Spitze, Schnitt nach hinten, Streckenleiste |
| 8 | Takeshi's Castle | **Welt** | **150 × 14**, je Kurs 8 bis 10 Stationen hintereinander | Gruben −1, Hang +0 bis +3, Burg +4 | nie alles im Bild: Fahrt mit einer Welle, Schnitt zur Station mit Kontakt, kleines Fenster für die andere Welle, Karte |
| 9 | Staffel | **Welt** | **100 × 56** (Runde rund 220 m) | eine Ebene; Tribüne steigt an | Fahrt durch die Kurve, Zoom in den Wechsel, Karte mit allen vier Zonen |
| 10 | Climbing | **Welt** | Boden 14 × 14, Wand 20 breit × **34 hoch** (Canyon bis 60 hoch) | die Wand selbst | Kamera fährt mit nach oben, Schnitt zwischen den Routen, kleines Fenster für die Sicherer |
| 11 | Zeitfahren | **Welt** | **64 × 44 je Etappe** (im Bau bis 120 × 80) | **0, +2, +4, Schlucht −2**; im Bau bis +8 | Fahrt mit einem Läufer, Zoom beim Einholen, Karte und Höhenprofil mit allen Läufern |
| 12 | Fechten | Arena je Areal | 24 × 9 je Areal, **fünf Areale hintereinander** (Planke gesamt 120 lang) | Planke +2 über dem Abgrund | Kamera fährt mit der Front von Areal zu Areal |
| 13 | Tennis | Arena | 26 × 25 (zwei Plätze) | eine Ebene | Totale über beide Plätze, Zoom auf den Platz mit dem wichtigeren Punkt |
| 14 | Breaking | Arena | 16 × 12 | Galerie +3 für das Publikum | Totale, Nahaufnahme auf das Gerät |
| 17 | Wettessen | Arena | 20 × 12 | eine Ebene | Totale über die Tafel, Nahaufnahme auf Klauen und Würgen |
| 18 | Showcase | Arena | 20 × 14 | Bühne +1 über dem Saal, Schnürboden +4 | Totale, Gegenschuss in die Kulisse zum Saboteur |
| 19 | Eiskunstlauf | Arena | 30 × 15 | eine Ebene | Fahrt mit dem Läufer, Zoom auf Sprung und Kollision |
| 20 | Speed-Schach | Arena | 28 × 14 (zwei Bretter) | Podeste +1 | Totale über beide Bretter, Zoom auf das Brett mit dem Schlag |
| 15 | I-Spy | **Welt** | 44 × 16 je Fall (zwei bis drei Räume) | Empore +2 im Tempel | Schnitt von Raum zu Raum, kleines Fenster für das andere Team, Karte |

### 1.8 Der Kameramann: Regie als eigene Schicht (verbindlich für alle 20)

Die Bibel verlangt eine Übertragung wie in der Formel 1: Die Regie schneidet automatisch zur Action, zoomt bei Verletzung, krassem Play und knappem Ende, und ihre Logik ist nachvollziehbar. Der Kameramann ist deshalb **kein Teil einer Disziplin**, sondern eine Schicht über dem Ereignisstrom. Jede Disziplin liefert ihm nur eine kleine Tabelle (welche Einstellungen sie nutzt).

**Einstellungen:**

| Einstellung | Was sie zeigt | Wann |
|---|---|---|
| **Totale** | die ganze Arena bzw. einen weiten Ausschnitt der Welt | Grundeinstellung der Arenen; in Welten nur als Streckenbild zu Beginn und zwischen Abschnitten |
| **Verfolgerfahrt** | die Kamera fährt mit einer Figur oder Gruppe mit | Grundeinstellung der Welten (Spitze, Welle, Trupp, Kletterer) |
| **Nahaufnahme** | eine Zoomstufe näher auf ein Ereignis | Kontakt, Verletzung, krasses Play, knappes Ende |
| **Gegenschuss** | Schnitt auf die andere Seite desselben Ereignisses oder auf den zweiten Brennpunkt | Täter und Opfer, Saboteur und Act, zweiter Kontrollpunkt |
| **Kleines Fenster** (Bild im Bild) | ein zweiter Brennpunkt, während die Hauptkamera bleibt | zwei Dinge passieren gleichzeitig; freie Kamera ist an |
| **Geteiltes Bild** | zwei gleich wichtige Schauplätze nebeneinander | nur, wo es zwei gleichrangige Schauplätze gibt: Tennis und Speed-Schach (zwei Plätze bzw. Bretter), Breaking (zwei Folterplätze) |
| **Karte** | die ganze Welt von oben mit allen Figuren und dem aktuellen Bildausschnitt, anklickbar | immer in Welten (wie die Streckenübersicht der Formel 1 bzw. im Pro Cycling Manager) |
| **Höhenprofil** | die Strecke abgewickelt mit allen Läufern | Zeitfahren, Takeshi-Hang, Climbing (Wandhöhe) |

**Schnittregeln** (für alle gleich, ergänzen Kern-Konzept 3.4):

1. **Priorität:** Jedes Ereignis hat eine Wichtigkeit von 1 bis 10. Im Vorlauf gewinnt das wichtigste. Reihenfolge bei Gleichstand: Verletzung, Entscheidung (Tor, Aufgabe, Ziel), Kontakt mit Folgen (Sturz, Foul), Führungswechsel, Revanche, Rest.
2. **Vor dem Ereignis da sein:** Die Kamera ist eine halbe Sekunde vorher dort. Das geht, weil die Simulation vorausläuft.
3. **Ansage vor dem Schnitt:** Eine Sekunde vor einem harten Schnitt erscheint im Regie-Feld, wohin und warum („in 1,0 s: Schnitt → Wackelbrücke“). Der Kommentar leitet über.
4. **Mindestdauer:** Eine Einstellung steht mindestens 2 Sekunden. **Zwischen zwei harten Schnitten liegen mindestens 3 Sekunden.** Liegt das Ziel im selben Ausschnitt oder nah, fährt die Kamera, statt zu schneiden.
5. **Zweites Ereignis:** kommt ins kleine Fenster, nie als hektischer Gegenschnitt.
6. **Knappes Ende:** In den letzten 20 Sekunden bei knappem Stand bleibt die Einstellung ruhig, der Stand wird groß.
7. **Begründung:** Die Regie nennt zu jeder Einstellung den Grund im Regie-Feld.
8. **Zoomstufen sind ganze Faktoren** (Abschnitt 3.1): weit, mittel, nah. Es wird nie stufenlos gezoomt, der Zoom springt; Fahrten sind stufenlos.
9. **Zeitlupe ist verboten.** Die Uhr läuft immer in echter Geschwindigkeit. Eine **Wiederholung** gibt es höchstens als kleines Fenster von zwei bis drei Sekunden in Normalgeschwindigkeit, während das Spiel weiterläuft, und nur bei Wichtigkeit 9 oder 10. Für den ersten Bau ist sie nicht vorgesehen. Die heutige „Zeit-Dehnung“ (`70-01`) entfällt.
10. **Freier Modus:** Klick auf eine Figur, eine Turmzeile oder die Karte. Die Kamera folgt bzw. springt dorthin; die Regie meldet sich dann nur noch im kleinen Fenster. Esc oder „Regie“ gibt die Kamera zurück. Jeder Manager hat seine eigene Kamera.

**Welche Einstellungen die Regie je Disziplin nutzt:**

| Disziplin | Grundeinstellung | Schnitt oder Zoom bei | Kleines Fenster, Karte, Profil |
|---|---|---|---|
| TDM, Mini-DM | Totale | Rempler, Ausschaltung, Zauber, Stich von hinten (Nahaufnahme bzw. Gegenschuss) | Fenster: Flanke, Respawn |
| Battlefield | Verfolgerfahrt mit dem größten Trupp | Zweikampf im Kreis, Punktwechsel (Gegenschuss zum Punkt) | Karte mit fünf Punkten; Fenster: zweiter Punkt |
| Gewichtheben | Totale | Rempler unter Last; Hantel-Finale als Nahaufnahme auf die Plattform, Gegenschuss zur Lastentafel | Fenster: die andere Spur |
| Hockey, Football, Basketball | Totale, Fahrt mit Puck bzw. Ball | Check, Schlägerei, Tackle, Wurf in der Schlussminute | Fenster: Strafbank, Torwart |
| Spurt | Verfolgerfahrt mit der Spitze | Rempler, Sturz hinten (Schnitt nach hinten), Fotofinish (Nahaufnahme) | Streckenleiste; Fenster: Spitze |
| Takeshi | Verfolgerfahrt mit der vordersten Welle | Kontakt an einer Station (Schnitt zur Station), Falle trifft | Karte des ganzen Parcours; Fenster: die andere Welle |
| Staffel | Verfolgerfahrt mit dem Führenden | Wechsel (Nahaufnahme), Stab am Boden, Einholen | Karte mit vier Zonen; Fenster: der Zweite |
| Climbing | Verfolgerfahrt nach oben | Ziehen, Sturz ins Seil, Gipfelglocke | Wandhöhe als Profil; Fenster: Sicherer, zweite Route |
| Zeitfahren | Verfolgerfahrt mit dem Läufer, der gerade am meisten Zeit gewinnt oder verliert | Einholen, Sturz in der Abfahrt, Abkürzung | Karte, **Höhenprofil mit allen Läufern**; Fenster: der Führende |
| Fechten | Fahrt mit der Front durch die Areale | Treffer (Nahaufnahme), Dreck (Gegenschuss zum Schiedsrichter) | Fenster: der Nächste am Ende |
| Tennis, Speed-Schach, Breaking | Totale über beide Schauplätze oder geteiltes Bild | Nahaufnahme auf den Schauplatz mit dem wichtigeren Moment | Fenster: der andere Schauplatz |
| Wettessen, Showcase | Totale | Klauen, Würgen, Sabotage (Gegenschuss in die Kulisse), Buzzer | Fenster: Jury bzw. Schiedsrichter |
| Eiskunstlauf | Verfolgerfahrt mit dem Läufer im Element | Sprung, Kollision | Fenster: der andere Läufer, die Tafeln |
| I-Spy | Verfolgerfahrt mit dem Spieler, der dem Fund am nächsten ist | Tür, Rempler am Fundort, Raub (Schnitt von Raum zu Raum) | Karte der Räume; Fenster: das andere Team |

Bau: ein Modul „Regie“ im Kern (ersetzt die fünf heutigen Kameras `35-05`, `62-07`, `62-09`, `65-01`, `71-06`), eine Tabelle je Disziplin als Daten. Reine Anzeige: Die Regie liest den Ereignisstrom und zieht aus einem eigenen Zufallsstrom; sie kann die Wertung nicht bewegen.

### 1.9 Iso mit Höhen

Die Raute bekommt eine dritte Achse. Der Kern rechnet weiter in Bodenkoordinaten, dazu kommt je Kachel eine **Höhenstufe** (ganze Meter, Rampen dazwischen).

- **Zeichnen:** Eine Stufe hebt alles um eine halbe Kachelhöhe im Bild (24 Bildpunkte bei 48er Kacheln). Jede erhöhte Kachel hat einen Deckel und, wo der Nachbar tiefer liegt, eine sichtbare Wand nach vorn links und vorn rechts (Klippe). Rampen sind schräge Deckel zwischen zwei Stufen, Treppen dasselbe mit Stufenbild.
- **Tiefensortierung:** Gemalt wird von hinten nach vorn nach der Summe der Bodenkoordinaten, bei Gleichstand das Tiefere zuerst. Eine Figur wird nach ihrem Fußpunkt einsortiert. Steht sie hinter einer höheren Klippe, verdeckt die Klippe sie; damit niemand unsichtbar wird, zeichnet die Regie verdeckte Figuren als Umriss in Teamfarbe durch.
- **Brücken und Stege** sind die einzige Stelle mit zwei Ebenen übereinander. Die Kachelkarte bekommt dort eine zweite Lage („oben“). Wer auf der Brücke ist, wird nach den Brückenteilen gemalt; wer darunter durchläuft, davor.
- **Bewegung:** Die Körper-Schicht kennt die Höhe: Anstieg bremst, Abfahrt beschleunigt, Kanten sind Sturzstellen, von oben stoßen ist ein eigener Kontakt (Climbing, Takeshi-Hang, Planke).
- **Karte und Profil:** Die Karte färbt die Stufen, das Höhenprofil wickelt die Strecke ab.
- **Assets** (Katalog K1b, Abschnitt 3): je Geländeart ein Höhen-Set aus PixelLab (Klippe gerade, Innen- und Außenecke, Rampe in zwei Richtungen, Treppe) passend zum Bodenset; dazu Brücke, Steg, Geländer. `create-tiles-pro` kennt dafür erhöhtes Gelände (`elevation`); der Preis für Iso ist nicht gemessen und Teil der Stilprobe.
- Im Mockup: Zeitfahren mit Hochebene +4, Mittelstufe +2, drei Rampen, Schlucht −2 und Brücke.

## 2. Steckbriefe aller 20 Disziplinen

Lesehilfe: **Matrix** nennt die Gewichte aus `official-discipline-weights.ts` (nur gelesen). **Stufe** wie im Kern-Konzept: Portieren, Umbauen, Neu. **R/V** = neue Requisiten bzw. Effekte, Pflicht/gesamt (Kosten in Abschnitt 5). Der Kontakt-Check nennt nur die Antworten, die nicht selbstverständlich sind; ein Konzept mit einem Nein wird nicht vorgelegt.

### 2.1 Bestand, der bleibt (von den alten Features fehlt nichts, es kommt nur dazu)

Quelle: Inhaltsangaben der Engine-Module (`arena-engine/reihenfolge.json`), `FORMAT_VARIANTEN` (`lib/resolve/format-varianten.ts`), `docs/design/stand-aller-disziplinen.md`. Ich habe die Module nicht Zeile für Zeile gelesen; vor dem Umbau jeder Disziplin wird diese Liste gegen `node scripts/engine-zusammensetzen.mjs --liste <disziplin>` abgehakt (Bauabschnitt D0 in Abschnitt 7.2).

**Für alle 20 bleibt:** Slots je Disziplin mit ihren Profilen, Traits, Persönlichkeit, Formkarten und Intensität, Mutator als Form, Verletzt-Marke, Oberflächen-Effekte, sichtbare Skill-Effekte, Team-Feier, „Szene des Spiels“ und Highlights, Wertungstabelle, Wertungsmodus Team und Solo, Dauer nach Kadergröße, Startreihenfolge nach Ergebnis, Broadcast-HUD mit Bandbreite und Über- bzw. Unterperformance, Sonden, Node-Runner, alle vorhandenen Format-Varianten mit ihren Stempeln.

| Nr. | Disziplin | Bestand, der bleibt | Neu dazu | Fällt absichtlich weg (Grund) |
|---|---|---|---|---|
| 1 | TDM | Respawn mit Spawnschutz, Trade und Mehrfach-Ausschaltung, Wirkung aus Attributen, Zielansage und Fokusfeuer, Projektile, Führung, Best of 3, Kulissen Sand, Lava, Frost | Körper und Rempler, Rollen, Schiedsrichter, Eingriffe | Vorab-Gefecht mit Nachspielen (Bild = Wertung) |
| 2 | Mini-DM | Vier-Team-Grube mit Rundenshow, Offenbarung und Pausen, Slots je Kadergröße (bis Last Hit), Abnahme je Kampfrunde | Duelle 2 gegen 2 und 1 gegen 1, Fallen | eigene Leinwand (geht im Kern auf) |
| 3 | Battlefield | Domination mit fünf Punkten, Rollen je Kadergröße, dynamische Punktwahl, Kontrollpunkt-Takt, Slots mit Eroberungsregeln, Pod-Format mit mehreren Teams | großes Gelände, Capture the Flag, Solo-Duell | Vorab-Gefecht je Ort |
| 16 | Gewichtheben | Reißen und Stoßen, Hantel-Phasen, Duelle je Slot, Nullwertung, Ansage (Charisma hebt die Obergrenze), Lampe und Bestwert, Teambank, Lasten-Finale, „Die Schicht“, Sandsack-Finale (6 gegen 6, parallel, Kette, frei), Trage-Pose, Spannung im Duellverlauf | Strongman-Halle mit drei Stationen, Tauziehen, Dreck | Standbild-Bühne (Chris: „wo nix passiert“) |
| 4 | Hockey | Torwart mit Güte, Schussbelastung und xG, Schussablauf in Phasen, Bodycheck, Strafen und Überzahl, Defensive Wall, Endphase (Torwart raus, Führungs-Riegel), Bully, Puck-Wettlauf, Puste und Wechsel, Rollen, Shootout | Körper-Kontakt, Schlägerei | nichts |
| 5 | Football | Downs, Formationen, Snap, Rollenlotterie, fünf Spielzüge, Kickoff, Kicker und Punter, Goal-Line-Stand | Gefahren-Arena | nichts |
| 6 | Basketball | Zonen und Manndeckung, Spielzüge und Taktik-Karte, Laufwege, Spacing, Fokus-Doppeln, Steal, Freiwürfe, Teamfouls, Fastbreak, Viertelpause, Wurfuhr, Puste, Dreier-Shootout, PP aus dem Boxscore | echtes Ausboxen, Streetball | Ausboxen als fester Faktor |
| 7 | Spurt | Hürden mit Zeitpreis je Teilfähigkeit, Windschatten, Rempler, drei Rennpläne, Joker-Schleife, Fotofinish, Stationsduell, Hatz, HYROX mit Stationen und Fahrplan, Pod-Format | Läufer als Körper auf der Fläche | Position auf einer Linie |
| 8 | Takeshi | zehn Fallen (der Fallentyp entscheidet mit), Nerven-Leiste, Burgpunkte, drei Kurse je Saison, Gedränge, Ausscheiden, Startnummern | langer Parcours, Wellen in Vierergruppen | ein Klumpen von 24 |
| 9 | Staffel | Oval mit Kurvenfaktor, stufenlose Übergabe, Marke und Zug, eingespielte Paare, Doppelläufer, Rennplan-Bilanz, Wechsel-Tafel, Live-Stand | Kontakt in der Zone, Freie Staffel | nichts |
| 10 | Climbing | Canyon-Welt, Griffarten, Balance mit Ring, Duelldruck, Kreuzungsgriffe, Steigung und Kraftbudget, Zeitlimit, Kulissen Canyon, Eisfall, Halle, HUD-Profil | Lead, Dreck an der Wand | nichts |
| 11 | Zeitfahren | Höhenprofil und Gelände (Gelände- und Zehrfaktor), Kurvenmodell mit Linie und Risiko, Messpunkte, Startfolge, Live-Ampel, Startrampe, Zwischenzeit-Tafel | Etappen, Welt mit Höhenstufen, Einholen | Seitenansicht (ersetzt durch Welt, Karte und Profil) |
| 12 | Fechten | Treffer-Treppe, Perioden, Staffel-Format, Broadcast-Optik des Duells | Planke nach Nidhogg, Dreck | nichts |
| 13 | Tennis | Aufschlag-Seite und Aufschlag-Zuschlag, Druck-Runde, Break, Verlaufskurve | Ball als Geschoss, zwei Plätze, Doppel | nichts |
| 14 | Breaking | Foltergeräte mit Qualitätszahlen, Tag-Team, Gauntlet | zwei Plätze, Publikum | Geräte in Seitenansicht |
| 17 | Wettessen | Menü des Spieltags, vier Zonen (als Gänge), die Mauer, die Haltung, Bewertung je Minute | Tafel mit Kontakt, lebendes Essen, Höllenschärfe | Esser an Einzelplätzen |
| 18 | Showcase | sechs Act-Arten, Jury, Buzzer, Top 3, Führung, Kulissen Bühne, Zirkus, Festival | Battle zweier Acts, Sabotage, Publikum wirft | Acts strikt nacheinander |
| 19 | Eiskunstlauf | Kür-Maschine mit Bauplan und Programmen, Kurzprogramm, Sturz, Duett | beide gleichzeitig auf dem Eis | nichts |
| 20 | Speed-Schach | Uhr als dritter Spieler, Duelle nacheinander bzw. parallel, Match über drei Partien, Bewertungsbalken, Fokus-Brett | echte Zugwahl, Lebendschach | Ergebniswurf ohne Partie (Bild = Wertung) |
| 15 | I-Spy | drei Räume mit Fundorten, Knack-Motor, Raumwahl, Fallakte, Schubsen am Fundort, Escape-Room-Bild | Räume als Iso-Welt, Hindernis-Wahl | gemaltes Suchbild als Spielfeld |

Für alle gilt außerdem: **Die „Zeit-Dehnung“ aus `70-01` entfällt** (keine Zeitlupe), ebenso Zahlen über Köpfen (Bibel). Wer beim Abhaken ein Feature findet, das hier fehlt, trägt es nach und baut es mit; Weglassen braucht eine Begründung im PR.

### Welle 1: Pilot

#### 1. TDM (Umbauen, Pilot)

- **Regelwerk:** wie Kern-Konzept Abschnitt 4. Variante 1: 6 gegen 6, 4:00, Respawn nach 5 s, letzte 30 s ohne Respawn. Variante 2: **Last Team Standing**, Best of 3, **ohne schrumpfenden Ring** (Chris: Käfig bzw. Ring nein, die Spieler suchen sich ohnehin, Fernkämpfer wären benachteiligt). Eine Runde dauert höchstens 75 s; steht dann noch jemand auf beiden Seiten, gewinnt das Team mit mehr Überlebenden, bei Gleichstand mit mehr Rest-Leben. Keine unsichtbare Verstärkung.
- **Sichtbar:** Formation nach Slots, Nahkämpfer rempeln und blocken in der Mitte, Fernkämpfer hinter Deckung, Heiler hinter dem Tank, Assassinen außen herum.
- **Matrix → Aktion:** Power 28 → Schaden und Wucht des Remplers. Health 20 → Leben, Standfestigkeit. Stamina 14 → Puste, Aktionsrate in der Schlussphase. Spirit 12 → Elan nach dem Respawn, Aufbäumen bei Rückstand. Charisma 10 → die Zielansage wird befolgt (Fokusfeuer). Determination 6 → Taumeln endet früher. Intelligence 6 → Flächenzauber sitzen. Awareness 2 → aus dem Zauberkreis laufen. Torment 2 → Finisher an Angeschlagenen.
- **Wege:** Primär Power und Health. Nebenweg Führung und Zusammenhalt über Charisma und Spirit.
- **Bühne:** 28 × 18 m, Kolosseum. Drei Deckungen, zwei Spawntore. Totale zeigt die ganze Raute.
- **Kulisse und Requisiten (R 9/14, V 4/6):** Säule heil und zerbrochen, Trümmer, Barrikade, Spawntor, Waffenständer, Banner, Mauerstücke. Effekte: Respawn-Licht, Zauberkreis, Heilpuls, Rundengong.
- **Animationen:** Bestand plus Rempeln, Niederschlag (Pflicht), Abwehr, Wirken (Wunsch).
- **Risiko:** das höchste aller 20. Der echte Zweikampf lag bei rho 0,32 bis 0,40. Hebel stehen im Kern-Konzept 2.8. Dauer unkritisch (feste Uhr).
- **Bleibt:** Zielwahl, Projektile, Respawn, Zielansage, Führung aus `52-01`, Abstandslogik aus `82-01`, Bühne aus `61-00`. **Fliegt** nach dem End-Balancing: `tdmGefecht`, `tdmReplay*` (`82-02`), die Einzelbild-Kulisse.

### Welle 2: Kampf-Familie und Gewichtheben

#### 2. Mini-DM (Umbauen)

- **Regelwerk:** Variante 1 „Gruben-Duell“: **kleine Duelle 2 gegen 2** in einer Grube mit Fallen (Interview), drei Paarungen je Begegnung, je Duell bis zu 70 s. Variante 2 „Leiter“ (Solo): 1 gegen 1, der Sieger bleibt stehen. Variante 3 (Vorschlag, die zweite Variante ist laut Interview noch offen): die heutige Vier-Team-Grube (`83-01`, Abnahme je Kampfrunde vom 06.12.) bleibt wählbar. **Kein schrumpfender Ring.**
- **Sichtbar:** enger Raum, und **die Grube greift von sich aus an, sobald jemand in die Nähe kommt** (Vorbild Robot Wars): Stachelfelder, Flammendüsen, Sägeschlitz, Hammer. Jede Falle hat einen Auslösekreis und eine sichtbare Vorwarnung (Glühen, Zucken) von gut einer halben Sekunde. Wer hineingestoßen wird, nimmt Schaden. Heiler kämpfen normal mit.
- **Matrix → Aktion:** Torment 24 → Bonus auf Angeschlagene, Schubser in die Falle. Health 20 → Leben. Power 16 → Schaden. Stamina 16 → Runde um Runde gleich gut. Will 14 → „letztes Aufbäumen“ mit dem letzten Lebenspunkt, widersteht Taumeln. Dexterity 10 → Fallen überspringen, ausweichen.
- **Wege:** Primär Torment und Power. Nebenweg Überleben über Will und Dexterity (Fallen arbeiten lassen).
- **Bühne:** Grube 20 × 20 m, vier Tore, Publikum hinter Gittern direkt am Rand.
- **Requisiten (R 9/12, V 4/5):** Grubenwand, Gittertor, Stachelfalle (zu, auf), Flammendüse, Sägeschlitz, Hammerfalle, Knochenhaufen. Effekte: Flammenstoß, Sägefunken, Stachelstoß, Hammeraufschlag.
- **Animationen:** wie TDM.
- **Risiko:** mittel. Abnahme je Kampfrunde plus Star- und Paartreue. Fallen würfeln nicht: Auslöser ist die Nähe, die Vorwarnung ist sichtbar, der Schaden fest. Awareness und Dexterity entscheiden, ob jemand rechtzeitig herauskommt.
- **Bleibt:** Rundenlogik und Rundenshow aus `83-01`, Slots. **Fliegt:** die eigene Leinwand `80-01`.

#### 3. Battlefield (Umbauen)

- **Regelwerk:** Variante 1 **Domination mit fünf Punkten** (heutiges Konzept, Vorbilder Double Domination, Overwatch, Dawn of War), 4:00, Punkte je Sekunde Besitz. Die Regeln aus dem Interview:
  - Allein auf einem neutralen Punkt nimmt man ihn ein. Steht ein Gegner mit darauf, nimmt keiner ein.
  - Ein eigener Punkt bleibt eigen, solange man darauf steht; der Gegner muss einen erst ausschalten.
  - Ein gegnerischer Punkt wird erst neutral gemacht, dann eingenommen.
- Variante 2 **Capture the Flag** (Vorschlag; King of the Hill wäre die Alternative): Fahne aus der gegnerischen Zone holen, der Träger ist langsamer und kann nicht angreifen. Solo-Variante **„Duell um einen Punkt“**: sechs Punkte, an jedem steht ein Heim- gegen einen Gastspieler; wer seinen Punkt hält, punktet.
- **Sichtbar:** kleine Trupps laufen zu den Fahnen, im Kreis füllt sich ein Ring, die Fahne wechselt die Farbe. Kämpfe entstehen dort, wo zwei Trupps denselben Punkt wollen. Die Kamera fährt, die Streckenleiste zeigt alle fünf Punkte.
- **Matrix → Aktion:** Charisma 20 → Eroberungstempo, wenn der Anführer im Kreis steht. Intelligence 16 → Entwertung gegnerischen Fortschritts, Zauber auf den Kreis. Spirit 16 → Halten: Der eigene Punkt fällt langsamer. Torment 12 → Stören am umkämpften Punkt. Power 10 und Health 8 → Kampf im Kreis. Awareness 10 → unbewachte Punkte früher erkennen (Rotation startet eher). Determination 4, Stamina 4 → lange Wege.
- **Wege:** Primär Führen und Halten (Charisma, Spirit, Intelligence). Nebenweg Wegkämpfen (Power, Torment, Health).
- **Bühne:** Welt von 60 × 36 Kacheln (im Bau bis 80 × 48), Ruinenfeld mit Gräben (−1), Wällen (+1) und Wachturm. Die fünf Punkte liegen nie gleichzeitig im Bild; Karte und Regie (Abschnitt 1.8).
- **Requisiten (R 14/22, V 2/4):** Fahnenmast, Kreissockel, Festung, Hohlweg, Sandsackwall, Graben, Wachturm, Ruinen, Karren, Zelt, Brücke. Effekte: Lichtsäule bei Eroberung, Fahnenwechsel.
- **Risiko:** hoch. Heute Vorab-Gefecht je Ort, rho um 0,40, Pp schlecht (bis 85). Der Umbau ist die Gelegenheit, die Kanäle neu zu ordnen. Die Pp-Prüfung ist hier die erste Hürde.
- **Bleibt:** Slots mit ihren Eroberungsregeln (`20-03`), Domination-Takt (`20-04`). **Fliegt:** Pod-Gefecht und Replay (`81-01`, `82-03`).

#### 16. Gewichtheben (Neu, vorgezogen)

- **Regelwerk, Variante 1 „Strongman-Schicht“ (Team):** beide Teams gleichzeitig in einer Halle, drei Stationen zu je etwa 75 s.
  1. **Lasten-Parcours:** In der Mitte liegen Sandsäcke und Atlassteine in drei Größen (die Sandsack-Idee bleibt, Vorbild Physical 100). Jeder trägt Lasten über eine Hürde von A nach B und wuchtet sie auf die eigenen Podeste. Schwere zählen mehr. In der Mitte wird gerempelt, eine getragene Last kann einem aus den Armen gestoßen werden.
  2. **Schlitten:** ein Schlitten in der Mitte, an jedem Ende ein Tau. Direktes Tauziehen, alle sechs am Seil. Wer loslässt, um einen Gegner umzureißen, fehlt am Seil.
  3. **Hantel-Finale:** zwei Plattformen nebeneinander. Je Team tritt einer nach dem anderen an, sagt seine Last an (Ansage vor Publikum) und stemmt. Ladehelfer legen sichtbar Scheiben auf. Zittern, Nachdrücken, gültig oder Hantel fällt.
- **Variante 2 „Hantel-Duell“ (Solo):** nur das Finale, als Zweikampf je Slot mit drei Versuchen (das heutige Duell, aber mit zwei sichtbaren Plattformen, Ansage, Ladehelfern, Kampfrichter-Lampen).
- **Sichtbar:** Es passiert die ganze Zeit etwas. Tragen, Wuchten, Ziehen, Rutschen, Fallenlassen. Die Last steht als Zahl auf der Tafel, nie über dem Kopf.
- **Matrix → Aktion:** Power 28 → getragene Last, Zugkraft, Tageshöchstlast. Charisma 23 → die Ansage: Wer das Publikum hat, hebt die eigene Obergrenze (die Mechanik `HEBEN_TAGESMAX_ANSAGE_K` gibt es schon) und schüchtert den Gegner ein. Health 16 → kein Einknicken, weniger Verletzung unter Last. Determination 12 → Nachdrücken rettet einen wackelnden Versuch. Will 7 → letzter Versuch, Seil nicht loslassen. Speed 6 → Wege zwischen Mitte und Podest. Dexterity 6 → saubere Technik beim Umsetzen. Stamina 2 → dritte Station.
- **Wege:** Primär rohe Kraft (Power, Health). Nebenweg Show und Nerven (Charisma, Determination, Will): Der Ansager gewinnt das Finale.
- **Dreck:** beim Heben anrempeln, Last wegstoßen, heimlich Gewicht auf die Hantel des Gegners legen, die Kreide sabotieren, am Seil nachtreten. Der Kampfrichter sitzt an den Lampen (Andockpunkt Bestechung). Verletzung ohne Gegner ist hier zu Hause (Hantel fällt, Rücken).
- **Bühne:** 30 × 18 m, Halle. Links Heim, rechts Gast, gemeinsame Mitte. Die Totale zeigt alles.
- **Requisiten (R 16/18, V 4/5):** Plattform, Hantelstange, Scheiben in vier Größen, Ständer, Atlassteine in drei Größen, Sandsack, Hürde, Podest, Schlitten, Tau, Kreidebecken, Lampenpult, Lastentafel. Wunsch: Reifen, Baumstamm. Effekte: Kreidewolke, Bodenerschütterung, Hantelaufprall, Zitterlinien.
- **Animationen:** Stemmen (Pflicht, 2 Richtungen), Ziehen und Tragen (Wunsch, 3 Richtungen). Ohne Wunsch: Gehen mit Stein über dem Kopf, Ziehen als geneigte Standfigur.
- **Risiko:** rho mittel (heute 0,84 im Duell; die Stationen sind neu, aber viele kleine Ereignisse). Pp: Charisma 23 ist das zweitgrößte Gewicht und muss sichtbar ankommen, deshalb die Ansage in allen drei Stationen (Anfeuern zählt). Dauer gut steuerbar über die Stationsuhr.
- **Bleibt:** Lastenlogik und Sandsack-Kette aus `41-02`, `40-16` als Rechenkern für Tragen, das Hantel-Rezept. **Fliegt:** Bühnenbild `46-05`, `45-07`, der Rundenrechner als Anzeige, der Tauziehen-Versatz auf der Bühne (`40-15`).

### Welle 3: Feldspiel

#### 4. Hockey (Portieren)

- **Regelwerk:** Variante 1 Spiel (drei Drittel zu etwa 70 s, Torwart, Strafen, Überzahl). Variante 2 Shootout (Solo).
- **Sichtbar:** das Spiel wie heute, aber mit echtem Körper: Bodycheck an die Bande mit Rückstoß und Sturz, Gedränge vor dem Tor, Strafbank mit Tür. Dazu **echte Eishockey-Schlägereien** (Chris: „Genau, sowas will ich“): Wenn der Groll zwischen zwei Spielern hoch genug ist, fallen die Handschuhe, die beiden prügeln sich, der Schiedsrichter fährt dazwischen, beide gehen auf die Strafbank. Wer sich prügelt, entscheidet der Charakter; wer gewinnt, lesen Power und Health.
- **Matrix → Aktion:** Power 18 → Schusshärte, Check. Health 18 → Check einstecken, vor dem Tor stehen bleiben. Speed 12 → Puckwettlauf. Spirit 12 → Über- und Unterzahl, Schlussphase. Stamina 10 → Puste, Wechsel. Torment 10 → Checks zehren die Puste des Getroffenen. Awareness 8 → Pass abfangen. Determination 4 → Nachsetzen. Dexterity 4 → Stocktechnik. Will 4 → Shootout-Nerven.
- **Wege:** Primär Körperspiel (Power, Health). Nebenweg Tempo und Lesen (Speed, Awareness, Spirit).
- **Bühne:** Eisfläche 30 × 15 m mit Bande ringsum. Die Bande trägt die Sponsoren des Heimteams.
- **Requisiten (R 9/12, V 3/4):** Bande gerade, Kurve, Tür, Plexiglas, Tor, Strafbank, Spielerbank, Torlicht, Puck, Handschuhe auf dem Eis. Wunsch: Eismaschine. Effekte: Eisspray, Bandenkrach, Torsirene.
- **Animationen:** Wurf/Schuss (Pflicht), Niederschlag. Gleiten ist die Standfigur mit Neigung im Code, keine neue Animation.
- **Risiko:** rho knapp (0,73 bei Feldspielern). Portieren darf die Zahl nicht drücken; die Kontakt-Schicht ersetzt nur den festen Check-Wurf. Dauer bleibt.
- **Bleibt:** Live-Motor `34-01` bis `34-03`, Torwart-Regel, Strafen, Shootout. **Fliegt:** `hockeyBodycheck` als Sonderlösung, Eisfläche `35-02`, Feld-Kamera `35-05`.

#### 5. Football (Portieren)

- **Regelwerk:** Variante 1 Spiel mit Drives und Downs (Vorbild Mutant League Football: späte Hits, Tackles mit Anlauf, echte Spielzüge). Variante 2 **Gefahren-Arena** nach Mean Ugly Dirty Sports: dasselbe Spiel in Arenen mit Gefahren, an denen man sich verletzen kann, zum Beispiel **Wasser mit einer Kreatur vor der Endzone** oder eine Stachelbande. Variante 3 Goal-Line-Stand für die Solo-Wertung. (Ob die Gefahren-Arena Goal-Line-Stand ersetzt, ist Freigabefrage 10.)
- **Sichtbar:** Aufstellung an der Linie, Snap, Blocks als echtes Schieben, Tackle mit Sturz, Haufen am Ball.
- **Matrix → Aktion:** Spirit 25 → Huddle: Nach einem guten Spielzug steigt die Güte des nächsten (Momentum des Drives). Torment 16 → Härte des Tackles, Sack. Health 14 → die Linie hält. Awareness 11 → Lücke und Pass lesen, Interception. Will 10 → vierter Versuch, Goal Line. Determination 8 → Meter nach dem ersten Kontakt. Power 6 → Block. Stamina 6 → langes Drive. Charisma 4 → der Quarterback ruft um.
- **Wege:** Primär Teamgeist (Spirit, Awareness). Nebenweg Zermürben (Torment, Health, Will).
- **Bühne:** verkürztes Feld 36 × 18 m mit zwei Endzonen.
- **Requisiten (R 7/10, V 2/3):** Torstangen, Pylon, Kette mit Down-Marker, Bank, Wasserfass, Ball, Endzonen-Aufkleber. Wunsch (Gefahren-Arena): Wassergraben, Kreatur im Wasser (Requisit in zwei Bildern, keine Spielfigur), Stachelbande. Effekte: Rasenfetzen, Tackle-Stoß.
- **Animationen:** Wurf, Niederschlag (Pflicht), Greifen/Fangen (Wunsch).
- **Risiko:** Pp heute der Problemfall (Spirit 25 ist schwer sichtbar zu machen). Das Huddle-Momentum ist der neue Kanal dafür. rho 0,82.
- **Bleibt:** NFL-Motor `33-02`, Goal-Line `32-03`. **Fliegt:** das Feldbild, die Sonderkamera.

#### 6. Basketball (Portieren)

- **Regelwerk:** Variante 1 Teamspiel in verschiedenen Größen (6, 5 oder 2 je Seite). Variante 2 Dreier-Shootout. **Variante 3 Streetball 1 gegen 1** im Käfig (Solo, Chris: „passt, wunderschön“). Dreck, gern alles: Bodychecks, Steals, Blöcke, Fouls. Wer heiß läuft, trägt das On-Fire-Zeichen.
- **Sichtbar:** Ausboxen und Blöcke als echter Körperkontakt, Offensivfoul beim Durchbrechen, Hilfe von der schwachen Seite.
- **Matrix → Aktion:** Spirit 22 → Passkette: Jeder Pass vor dem Wurf hebt die Wurfgüte, Läufe („Run“) entstehen. Intelligence 16 → Spielzugwahl gegen die Deckung. Awareness 14 → Steal, Helfen. Charisma 11 → Wurf in der Schlussminute, Publikum. Speed 10 → Schnellangriff. Dexterity 8 → Wurf. Power 7 → Ausboxen, Rebound. Stamina 6 → viertes Viertel. Torment 6 → hartes Foul, Einschüchtern am Korb.
- **Wege:** Primär Zusammenspiel (Spirit, Intelligence). Nebenweg Defensive und Tempo (Awareness, Speed).
- **Bühne:** Halle 28 × 15 m, Parkett. Streetball: Käfigplatz 14 × 12 m.
- **Requisiten (R 8/12, V 2/3):** Korbanlage (zwei Blickseiten), Wurfuhr, Kampfgericht, Bank, Ballwagen, Ball, Mittelkreis-Aufkleber. Wunsch: Käfigzaun, Graffiti-Wand. Effekte: Netz, Erschütterung beim Dunk.
- **Animationen:** Wurf (Pflicht), Greifen (Wunsch).
- **Risiko:** rho 0,77, knapp über der Schranke. Die einzige Disziplin im echten Spielstand, deshalb zuletzt in dieser Welle und mit besonders gründlichem Gleichlauf-Test.
- **Bleibt:** Live-Motor, Taktik-Karte, Laufwege. **Fliegt:** Ausboxen als fester Faktor, Halle `35-06` als Bild, Feld-Kamera.

### Welle 4: Bahn

#### 7. Spurt (Umbauen)

- **Regelwerk:** Variante 1 Hürdenlauf (alle zwölf zugleich). Variante 2 Hatz (Ausscheidung in Wellen). Variante 3 HYROX (Laufen und Kraftstationen in der Halle).
- **Sichtbar:** Die Läufer sind Körper auf einer breiten Bahn. Sie wechseln die Spur, hängen sich in den Windschatten, fahren den Ellbogen aus (vor allem in der Kurve), stellen ein Bein und treten Hürden um, die dem Hintermann vor die Füße fallen.
- **Matrix → Aktion:** Speed 18 → Höchsttempo. Determination 15 → Hürde sauber nehmen, nach Fehler sofort wieder Tempo. Will 14 → Endspurt mit leerer Puste. Torment 14 → Rempler und Abdrängen wirken. Dexterity 12 → Hürdentechnik. Power 10 → Antritt, Kraftstation. Awareness 7 → Rempler kommen sehen. Health 6 → Sturz wegstecken. Stamina 4 → Tempo halten.
- **Wege:** Primär Tempo und Technik. Nebenweg der schmutzige Läufer (Torment, Power, Will).
- **Bühne:** Bahn von 60 × 10 Kacheln, länger als der Schirm; die Kamera fährt mit der Spitze, Streckenleiste und Karte. Hatz: Rundkurs 80 × 40. HYROX: Halle 48 × 28 mit Rundlauf und sechs Stationen.
- **Requisiten (R 13/18, V 3/4):** Bahnschild, Zuschauerzaun, Startblock, Hürde heil und umgestoßen, Zielbogen, Zeitsäule, Schlitten, Seilwand, Kugelhantel, Sandsack, Wand, Ausscheidungstor. Effekte: Staubfahne, Zielblitz, Holzsplitter.
- **Animationen:** Niederschlag, Rempeln (Pflicht), Ausweichen/Sprung (Wunsch; ohne: Sprung als Bogen im Code).
- **Risiko:** der Umbau von der Linie auf die Fläche ändert die Rechnung. rho heute 0,91, Puffer vorhanden. Kontakt-Regler `20-02` bleibt die Quelle.
- **Bleibt:** Rezept, Rennpläne, Hatz- und HYROX-Fahrplan. **Fliegt:** Position auf der Linie, `bodenSpurt*`, Bahn-Kamera `62-09`.

#### 8. Takeshi's Castle (Umbauen)

- **Regelwerk:** Variante 1 „Durchlauf in Wellen“: **Wellenstarts in Vierergruppen gegeneinander** (zwei Heim, zwei Gast je Welle) statt eines Klumpens, ein Kurs mit zehn Fallen wie bei Wipeout; wer in der Falle liegt, ist raus, Burgpunkte nach Weite. **Andere vom Hindernis zu stoßen ist erlaubt.** Variante 2 **K.-o.-Parcours** über mehrere Runden: je Runde scheidet das hintere Drittel aus.
- **Sichtbar:** Gedränge als echte Kollision vor jeder Falle. **Die Fallen greifen an:** Fegearm, Walze, Kanone, Schwinghammer. Wer zögert, staut die Leute hinter sich.
- **Matrix → Aktion:** Will 22 → Nerven: läuft ohne Zögern in die Falle hinein. Determination 18 → nach dem Stolpern weiter. Charisma 14 → Publikumsliebling: Jubel gibt Schub, die Menge lässt ihn durch. Intelligence 11 → richtige Tür, richtiger Stein. Awareness 8 → Takt der Falle lesen. Torment 7 → andere in die Falle schubsen. Stamina 6, Dexterity 6 → Balancieren. Health 4 → Treffer wegstecken. Speed 4.
- **Wege:** Primär Nerven (Will, Determination). Nebenweg Kopf und Bühne (Intelligence, Charisma, Awareness).
- **Bühne:** Parcours von **150 × 14 Kacheln**, je Kurs acht bis zehn Stationen hintereinander (Starttor, Kriechnetz, Balken, Schlammgrube, Wackelbrücke über Wasser, Türenwand, Fegearm, Kletterwand, Trittsteine, Rollstein-Hang, Balancierbalken, Zielhang unter Kanonenbeschuss, Burgtor). **Nie alles auf einem Schirm:** Die Regie fährt mit einer Welle und schneidet zur Station mit Kontakt, die Karte zeigt den ganzen Parcours.
- **Requisiten (R 22/30, V 4/6):** Starttor, Kriechnetz, Balken, Rollsteine, Balancierbalken, Schlammgrube, Wackelbrücke, Walze, Fegearm, Türenwand (drei Arten), Kletterwand, Kanone, Trittsteine, Drehscheibe, Schwinghammer, Burgmauer, Burgtor, Zieltor. Effekte: Schlamm, Wasser, Kanonenschuss, Papierfetzen. Die freistehenden Hofteile vom 07.12. (Brunnen, Fackel) bleiben.
- **Animationen:** Niederschlag, Klettern (Pflicht), Ausweichen (Wunsch).
- **Risiko:** Leistung (mehrere Wellen zugleich, bis 24 Figuren, viele Effekte: hier zuerst das Budget aus Kern 3.6 prüfen). rho 0,87, aber Fallen sind Zufallsquellen: Takt fest und sichtbar halten.
- **Bleibt:** Kurse je Saison (`63-01`), Fallenlogik, Burgpunkte. **Fliegt:** Linienposition, `bodenTakeshiRoute`, die zehn Fallenbilder in Draufsicht.

#### 9. Staffel (Umbauen)

- **Regelwerk:** Variante 1 klassische Staffel auf dem Oval (jeder ein Bein). Variante 2 **„Freie Staffel“** (Vorschlag; laut Interview ist die zweite Variante offen, Hindernisse sind ausgeschlossen): zwölf Runden, das Team entscheidet selbst, wer wie lange läuft und in welcher der vier Zonen gewechselt wird. Wer zu lange läuft, wird langsam; jeder Wechsel kostet Zeit und ist ein Kontaktmoment. Das unterscheidet sie klar vom Zeitfahren: Hier geht es um den Stab und die Einteilung des Teams, dort um die Einzelzeit. Solo aus den Abschnittszeiten.
- **Sichtbar:** die Wechselzone als Kontaktzone: Rempeln, Übergabe stören, **dem Gegner den Stab aus der Hand schlagen**. In der Kurve wird innen abgedrängt.
- **Matrix → Aktion:** Speed 24 → Abschnittstempo. Stamina 16 → Tempo bis zum Wechsel halten. Spirit 16 → eingespielte Übergabe, Schub nach gutem Wechsel. Awareness 12 → Ablaufmarke treffen. Charisma 10 → Schlussläufer, Anfeuern am Rand. Dexterity 8 → Stab sicher, Kurventechnik. Will 8 → Rückstand zulaufen. Determination 4. Health 2.
- **Wege:** Primär Tempo. Nebenweg Wechsel (Spirit, Awareness, Dexterity).
- **Bühne:** Welt von **100 × 56 Kacheln**, eine Runde von rund 220 m mit vier Wechselzonen, Innenraum mit Wartenden. Die Runde ist viel größer als der Schirm: Fahrt durch die Kurve, Zoom in den Wechsel, Karte.
- **Requisiten (R 8/10, V 1/2):** Tribünenkurve, Zonenschild, Trainerbank, Stab, Wechselzonen-Aufkleber, Kurvenbande, Rundenglocke, Innenraum-Zelt. Startblock und Zielbogen kommen vom Spurt.
- **Risiko:** gering (rho 0,91). Dauer über die Rundenzahl.
- **Bleibt:** Übergabe, Kurve, Marke und Zug (`63-03`, `63-06`). **Fliegt:** Oval-Boden `61-08`, Linienposition.

#### 10. Climbing (Umbauen)

- **Regelwerk:** Variante 1 **Speed-Duell Kopf an Kopf** an der Wand: zwei Routen nebeneinander, Duell je Slot, zwei Duelle gleichzeitig. Variante 2 **Lead: wer am höchsten kommt** (die Canyon-Wand mit Zeitlimit, alle an einer Wand, Routen kreuzen sich). Dreck laut Interview: auf die Finger treten, Steine herunterwerfen, das Seil kappen („böse, ja“), dazu das Ziehen am Bein.
- **Sichtbar:** Die Wand steht entlang der Diagonale der Raute, davor der Iso-Boden mit Matten, Sicherern und Publikum. Kletterer in Rückenansicht. Herunterziehen, Sturz ins Seil mit Pendeln, Kreidewolken.
- **Matrix → Aktion:** Stamina 26 → Kraftbudget. Determination 16 → schwerer Zug gelingt, weiter nach Sturz. Speed 12 → Zugtempo. Dexterity 12 → Griffsicherheit. Health 10 → Sturz wegstecken. Power 8 → dynamischer Zug, Herunterziehen. Awareness 8 → Route lesen. Will 8 → Schlussüberhang.
- **Wege:** Primär Ausdauer. Nebenweg Technik und Mut (Dexterity, Speed, Power).
- **Bühne:** Boden 14 × 14 Kacheln, die Wand (20 breit, **34 hoch**, Canyon bis 60) steht auf seiner Diagonale; sichtbar ist das vordere Dreieck des Bodens. Die Wand ist höher als der Schirm, die Kamera fährt mit nach oben. **Warum das Iso-richtig ist:** Alle Punkte auf der Diagonale liegen im Bild auf einer waagerechten Linie. Eine Wand dort erscheint deshalb unverzerrt von vorn, ohne die Ansicht zu brechen. Die Spielfläche bleibt gut lesbar, die Nordansicht der Figuren passt genau, und die Kulissen vom 07.12. (Eisfall, Halle, Canyon, 226 Generationen) bleiben nutzbar.
- **Requisiten (R 8/12, V 2/3):** Matte, Sicherungspfosten, Seilrolle, Zuschauerbank, Gipfelglocke, Startpodest, Überhang, Felsvorsprung (High Rocks im Chibi-Stil). Dazu zwei Wand-Verlängerungen nach oben (große Einzelbilder, 50 bis 75). Effekte: Kreidewolke, Steinschlag.
- **Animationen:** Klettern (Pflicht, eine Richtung).
- **Risiko:** gering bis mittel (rho 0,81). Der Kern-Kontakt ersetzt nur das Ziehen.
- **Bleibt:** Canyon-Motor `64-01`, Wand-Kulissen. **Fliegt:** Sonderkamera `65-01` (geht ins Kamera-Modul).

#### 11. Zeitfahren (Umbauen, Regelwerk neu): eine Tour zu Fuß

Chris, 12.12.: wie die Tour de France, nur zu Fuß. Verschiedene Etappen, ein Höhenprofil, das sich auf die Läufer auswirkt.

- **Regelwerk, Variante 1 „Etappe“:** Zeitfahren bleibt ein Lauf gegen die Uhr (kein Ausscheidungsrennen, das ist die Hatz). **Je Spiel wird eine Etappe gezogen** (Format-Variante über `formatVarianteFuer`, mit Stempel und Schutzsumme): zum Start vier Etappen, jede mit eigenem Profil.
  - **Bergkurs:** langer Anstieg auf die Hochebene, steile Abfahrt, Schlucht mit Brücke. Für Ausdauer und Technik.
  - **Talrunde:** flach und schnell, zwei enge Kurven, eine Engstelle. Für Tempo.
  - **Küste:** Wellenprofil mit vielen kurzen Rampen, Steg über dem Wasser (Abkürzung mit Sturzrisiko).
  - **Stadt:** Treppen, Gassen, Marktplatz, viele rechte Winkel. Für Linie und Kopf.
  Alle zwölf starten **einzeln im 10-Sekunden-Abstand, abwechselnd Heim und Gast** (heutige Startfolge). Gewertet wird die Einzelzeit an Messpunkten und im Ziel. Weil alle nacheinander auf der Strecke sind, entsteht Chris' Bild: Ein Langsamer wird eingeholt und macht die Tür zu, weil gleich dahinter ein schneller Teamkollege kommt.
- **Variante 2 „Team-Zug“** (Vorschlag, laut Interview offen): Je Team laufen drei als Zug mit Führungswechsel, es zählt die Zeit des Dritten. Am Berg reißt der Zug.
- **Das Höhenprofil wirkt** (über die gelesenen Matrixgewichte, die Matrix bleibt gesperrt; das heutige Gelände mit `gelaendeFaktor` und Zehrfaktor ist die Grundlage):
  - **Anstieg:** kostet Puste und Tempo. Stamina 15 bestimmt, wie viel Puste er kostet; Power 5 hilft im Steilstück; Intelligence 18 teilt die Kraft vor dem Berg ein (wer überzieht, bricht oben ein).
  - **Abfahrt:** schenkt Tempo, verlangt aber Linie. Dexterity 25 hält sie; Speed 22 nutzt sie aus; Awareness 12 sieht Kante und Kurve früh. Wer zu schnell für seine Dexterity ist, stürzt (Verletzung ohne Gegner).
  - **Ebene:** Speed 22 und Stamina 15.
  - **Leichte und Schwere:** Größe und Gewicht kommen aus `oly-player-groesse.json` und wirken nur als Ausprägung derselben Kanäle (Schwere verlieren im Anstieg mehr Puste und sind in der Abfahrt schwerer zu bremsen). Sie verschieben die Eignung nicht; das prüft die Pp-Messung je Etappe.
  - **Torment 3:** Abdrängen beim Einholen.
- **Sichtbar:** Anstieg mit schwerem Schritt und Zuschauern am Hang, Abfahrt mit Staubfahne, Kurvenlinie (innen eng und riskant oder außen sicher), Engstelle, Brücke, Steg. Einblendungen wie im Fernsehen: **Höhenprofil mit den Positionen aller Läufer**, Karte der Etappe, Zwischenzeiten an den Messpunkten mit Ampel.
- **Matrix → Aktion:** Dexterity 25 → Kurvenlinie, Abfahrt, Steg. Speed 22 → Tempo auf Ebene und Abfahrt. Intelligence 18 → Krafteinteilung, Wahl der Abkürzung. Stamina 15 → Anstieg, zweite Hälfte. Awareness 12 → Kante, Hindernis und Gegner früh sehen. Power 5 → Steilstück. Torment 3 → Abdrängen.
- **Wege:** Primär Linie und Tempo. Nebenweg der kluge Kletterer (Intelligence, Stamina), der am Berg gewinnt, was er in der Ebene verliert.
- **Kontakt:** nur beim Einholen, passend zur Sportart. Dreck: Tür zumachen, tackeln, Staub aufwirbeln, in der Engstelle stehen bleiben. Abgrenzung zur Staffel: kein Stab, kein Wechsel, nur die eigene Zeit.
- **Bühne:** je Etappe eine Welt von 64 × 44 Kacheln (im Bau bis 120 × 80) mit Höhenstufen 0, +2, +4 und einer Schlucht −2, im Bau bis +8. Die Welt ist viel größer als der Schirm: Die Regie fährt mit, Karte und Profil zeigen alle.
- **Requisiten (R 18/28, V 2/3):** Startrampe, Zeitmesstor, Felsen, Brücke, Geländer, Heuballen, Wegweiser, Fahnen, Zuschauergruppen am Anstieg, Steg, Treppe, Marktstand. Der Höhen-Baukasten kommt aus dem Katalog. Effekte: Staubfahne, Schlamm.
- **Risiko:** rho heute 0,94, die beste Zahl im Feld. Höhen und Einholen bringen Streuung, es zählt aber nur die Zeit. **Jede Etappe wird einzeln abgenommen** (rho, Pp, Dauer), weil das Profil die Gewichtung der Kanäle verschiebt: Am Berg zählt Stamina mehr, in der Stadt Dexterity. Über alle vier Etappen muss die Pp-Abweichung im Mittel unter 25 bleiben, keine einzelne Etappe darf ein Attribut auf null drücken. Dauer: elf Abstände zu 10 s plus rund 80 s Laufzeit = 3:10, plus Einlauf.
- **Bleibt:** Kurvenmodell mit Linie und Risiko, Höhenprofil und Gelände (`61-06`), Messpunkte, Startfolge, Live-Ampel mit stillen Messpunkten und Kipppunkt-Ticker (`64-06`), Startrampe, Zwischenzeit-Tafel. **Fliegt:** Seitenansicht; der Zeitfahr-Fokus `71-06` geht in der freien Kamera auf.

### Welle 5: Duelle

#### 12. Fechten (Umbauen)

- **Regelwerk:** Variante 1 **Planche-Gefecht:** sichtbares Vor und Zurück auf der Planche, Finten, Ausweichen, echte Treffer mit Blut; sechs Gefechte nacheinander, der Stand läuft mit. Variante 2 **„Planke“ nach Vorbild Nidhogg** (Interview):
  - Man kämpft sich durch **mehrere Areale** (fünf Abschnitte der Planke).
  - **Ein Treffer tötet**, der Getroffene kommt weiter hinten zurück. Im Team kommt als Respawn der nächste Fechter des Kaders.
  - Man muss den Gegner **etwa dreimal zurückdrängen** und kann **über ihn hinwegspringen**.
  - **Wer das gegnerische Ende erreicht, gewinnt** den Durchgang. Drei Durchgänge.
- **Sichtbar:** Ausfall, Parade, Riposte, Körperstoß, Entwaffnen. Jede Figur ficht mit ihrer eigenen Waffe. **Dreck:** Tritte, Sand in die Augen, Stoßen von der Bahn, mit Verwarnungen des Schiedsrichters.
- **Matrix → Aktion:** Torment 25 → Finte und böser Stich: Ein Treffer treibt den Gegner weiter zurück. Dexterity 20 → Parade und Riposte. Speed 16 → Ausfall. Awareness 15 → Finte durchschauen. Power 10 → Bindung, Körperstoß. Determination 6 → an der Kante stehen bleiben. Health 4, Intelligence 4.
- **Wege:** Primär Angriff (Torment, Speed). Nebenweg Konter (Dexterity, Awareness).
- **Bühne:** 24 × 9 m, darin die Planke 24 × 3,4 m in fünf Arealen, schräg durchs Bild, links und rechts Abgrund, Fackeln, Publikum auf Galerien.
- **Requisiten (R 6/8, V 3/4):** Planken-Segment und -Ende, Abgrundkante, Trefferlampen, Waffenständer, Kampfrichtertisch. Effekte: Klingenfunke, Parade-Blitz, Entwaffnung.
- **Animationen:** Bestand (Angriff) plus Abwehr (Wunsch, hier besonders sichtbar), Ausweichen (Wunsch).
- **Risiko:** rho 0,82, kleiner Puffer. Die Planke ist ein Verstärker (wer führt, hat Raum): im Balancing auf Comebacks achten, kein Gummiband.
- **Bleibt:** Treffertreppe, Perioden (`44-06`, `fechtPerioden*`). **Fliegt:** Bühnenbild, Nahansicht-Regie `45-10`.

#### 13. Tennis (Umbauen)

- **Regelwerk:** Variante 1 Einzel (Solo): je Slot ein Tiebreak bis 7, **zwei Plätze gleichzeitig**, drei Durchgänge. Variante 2 Doppel (Team): bei sechs Spielern drei Doppel, bei fünf zwei Doppel und ein Einzel, bei drei ein Doppel und ein Einzel; gewertet wird die Summe der gewonnenen Spiele.
- **Sichtbar:** echter Ballwechsel mit Ball als Geschoss (Flugbogen und Schatten), Laufwege, Netzangriff. Dreck: Schuss auf den Körper, Beschimpfungen, zerschmetterte Schläger, **Schläger werfen** (eigenes Asset), Zeitspiel beim Aufschlag.
- **Matrix → Aktion:** Intelligence 22 → Schlagwahl und Platzierung. Awareness 20 → Antizipation: steht früher richtig. Spirit 18 → große Punkte, Aufholen nach Rückstand. Stamina 12 → lange Ballwechsel. Dexterity 12 → Präzision, Stopp. Determination 6 → erläuft den verlorenen Ball. Speed 6. Charisma 4 → Publikum.
- **Wege:** Primär Kopf (Intelligence, Awareness). Nebenweg Kampf (Spirit, Stamina, Determination).
- **Bühne:** 26 × 25 m, darin zwei Plätze je 24 × 11 m nebeneinander, Stuhl in der Mitte, Tribüne dahinter. Die Totale zeigt beide.
- **Requisiten (R 7/9, V 3/4):** Netz, Pfosten, Hochstuhl, Bank, Ballkorb, Anzeigetafel, Ball, Schläger (Handrequisit und als Wurfgeschoss). Effekte: Ballspur, Aufschlagstaub, Schlägersplitter.
- **Animationen:** Schlag ist der vorhandene Angriff mit Schläger als Handrequisit. Nichts Neues nötig.
- **Risiko:** rho 0,82. Zwei Plätze gleichzeitig verlangen eine saubere Regie (kleines Fenster).
- **Bleibt:** Aufschlag und Druck-Runde (`40-14`). **Fliegt:** Bühnenbild und Platzgeometrie `44-07`.

#### 14. Breaking (Umbauen)

Breaking ist Folter: Schmerz zufügen, aushalten, wechseln, bis einer aufgibt.

- **Regelwerk:** Variante 1 Tag-Team: zwei Folterplätze gleichzeitig. Links foltert Heim einen Gast, rechts Gast einen Heimspieler. Nach jedem Gang wird gewechselt, jeder kommt dran. Wer aufgibt (Glocke), verliert den Gang. Variante 2 Gauntlet: Der Sieger bleibt, der Nächste kommt.
- **Sichtbar:** die Folterwerkzeuge in Bewegung (Kurbel, Wasser, Glut), die Reaktionen der Opfer, Blut spritzt (Chris: darf wirklich brutal werden), der Willensbalken steht in der Einblendung. **Das Publikum leidet mit oder johlt.** Teamkollegen am Rand feuern an oder lenken den Folterer ab. Abgehackte Körperteile gibt es nicht (zu teuer je Charakter).
- **Matrix → Aktion:** Will 28 → Aushalten je Stufe. Torment 22 → Zufügen: Stufe steigt schneller. Health 18 → der Körper hält, Verletzungsgrenze. Power 10 → Kurbel, Gewicht. Determination 10 → kommt nach „fast aufgegeben“ zurück. Stamina 8 → lange Gänge. Dexterity 2, Intelligence 2 → Gerätewahl.
- **Wege:** Primär Aushalten (Will, Health). Nebenweg Zufügen (Torment, Power).
- **Dreck mit Folgen:** Der Schiedsrichter bricht bei Verletzung ab. Unerlaubtes Werkzeug gibt eine Verwarnung.
- **Bühne:** Kerker 16 × 12 m, zwei Folterplätze, Gitter, Publikum auf einer Galerie.
- **Requisiten (R 8/12, V 3/4):** Streckbank, Kippstuhl mit Wasserfass, Esse mit Brandeisen, Stachelstuhl, Kurbelrad, Aufgabe-Glocke, Kerkergitter, Kettenwand. Effekte: Glut, Zucken, Riss im Willen.
- **Animationen:** Treffer (Bestand) als Zucken, Angriff als Bedienen. Sitzen/Liegen (Pflicht-Pose „Sitzen“) wird mitgenutzt.
- **Risiko:** rho 0,83 mit kleinem Puffer. Zwei Plätze gleichzeitig halbieren die Dauer je Gang und halten die Ereigniszahl.
- **Bleibt:** Tag-Team und Gauntlet (`43-01`). **Fliegt:** Cypher-Bühne `44-03`, Folterbank-Bilder in Seitenansicht.

### Welle 6: neu erfundene Bühne

#### 17. Wettessen (Neu)

- **Regelwerk, Variante 1 „Die Tafel“ (Team):** zwölf an einem langen Tisch, Heim auf einer Seite, Gast gegenüber. Vier Gänge zu je 50 s. Ein Servierwagen bringt jeden Gang in die Tischmitte, in Schüsseln für alle. Gezählt werden leere Teller je Esser.
  - Gang 1 Würmer (Tempo), Gang 2 Höllenscharf, Gang 3 Trollfüße (Menge), Gang 4 das Madengericht.
- **Variante 2 „Höllenschärfe“** (Interview): Ausdauer-Duell 1 gegen 1 bzw. Team gegen Team, **jede Runde schärfer**; wer aussetzt oder würgt, ist raus. Trägt die Solo-Wertung.
- **Sichtbar:** Die Speisen sind eigene Assets, jeder hat sein Essen vor sich, und **das Essen bewegt sich** (lebende Würmer, Maden, Trollfüße; je Speise zwei Bilder). Hände greifen in dieselbe Schüssel. Bissen werden vom Teller des Gegenübers geklaut, Teller weggestoßen, unter dem Tisch wird getreten. **Würgen und Platzen gehören dazu:** Wer an die Mauer stößt, läuft grün an und setzt aus (Eimer). Tellerstapel wachsen sichtbar.
- **Matrix → Aktion:** Will 26 → Schärfe und Ekel aushalten, die Mauer später. Health 22 → Magen: Menge bis zur Mauer. Stamina 22 → Kautempo über vier Gänge. Determination 16 → nach der Mauer zurückkommen. Intelligence 8 → Technik: tunken, Reihenfolge, Schüssel sichern. Torment 6 → stören, ekeln, klauen.
- **Wege:** Primär Fassungsvermögen (Health, Stamina). Nebenweg Härte im Kopf (Will, Determination), der die Gänge 2 und 4 gewinnt.
- **Dreck mit Folgen:** Der Schiedsrichter steht am Tischkopf. Klauen ist erlaubt, Treten und Teller umwerfen gibt Verwarnung, dann zehn Sekunden vom Tisch. Verletzung ohne Gegner: verschluckt, Magen.
- **Bühne:** Festhalle 20 × 12 m, Tafel 14 × 3 m schräg im Bild, Küchenluke, Publikum auf Bänken.
- **Requisiten (R 17/22, V 4/5):** Tafel-Segmente, Bank, zehn Speisen, Tellerstapel in drei Höhen, Krug, Eimer, Servierwagen, Küchenluke, Zählbrett. Effekte: Krümel, Schärfe-Flamme, grüne Übelkeit, Tellerklirren.
- **Animationen:** Sitzen/Essen (Pflicht, zwei Richtungen für die beiden Tischseiten).
- **Risiko:** rho heute 0,87 als reiner Rundenrechner. Die Tafel bringt Kontakt und damit Streuung; die Kanäle sind einfach (vier Gewichte tragen 86 von 100), das hilft der Pp-Zahl.
- **Bleibt:** Menü des Spieltags, Mauer und Haltung (`40-20`, `45-15`) als Rechenkern. **Fliegt:** Bühnenbild, Zonenbild, `wettessenMinuteBewerten` als Anzeige.

#### 18. Showcase (Neu)

- **Regelwerk, Variante 1 „Bühnen-Battle“ (Team):** Talentshow mit Jury, alles ist möglich. Sechs Runden zu etwa 35 s. Je Runde steht von jedem Team ein Act **gleichzeitig** auf der geteilten Bühne. Die **Publikumsgunst** ist ein Balken wie beim Tauziehen: Wer mehr Blicke hat, zieht ihn zu sich. Am Ende jeder Runde vergibt die **Jury eine Wertung von 1 bis 10** nach dem Stand des Balkens. Die vier nicht auftretenden Mitspieler stehen in den Kulissen: als Ensemble (Tänzer, Chor) oder als Saboteure.
- **Variante 2 „Casting“ (Solo):** 1 gegen 1 als K.-o.-Leiter, am Ende jeder Runde der **Buzzer: weiter oder raus**. Was jemand bis dahin an Wertung gesammelt hat, bleibt ihm.
- **Sichtbar:** Die Art des Acts kommt aus dem Slot und den Attributen: Kraftakt, Akrobatik, Zaubertrick, Rede oder Gesang, Feuernummer. Sabotierte Bühnentechnik: Falltür, Sandsack vom Schnürboden, Nebelmaschine. Das Publikum reagiert sichtbar: **Buhrufe und Tomaten**, wenn es schlecht läuft, und **Unterhosen auf die Bühne, wenn es richtig gut war**.
- **Matrix → Aktion:** Charisma 27 → Gunst je Sekunde. Spirit 16 → Ensemble: Mitspieler auf der Bühne verstärken den Act. Determination 14 → nach einer Panne weiterspielen. Power 11 → Kraftakt. Intelligence 10 → Trick, Sabotage durchschauen. Dexterity 9 → Akrobatik. Speed 8 → Tempo-Nummer. Health 3 → Treffer wegstecken. Torment 2 → Sabotage gelingt.
- **Wege:** Primär der Star (Charisma). Nebenweg das Ensemble (Spirit, Determination) und die Nummer selbst (Power, Dexterity, Intelligence).
- **Dreck mit Folgen:** Die Jury sieht Sabotage, wenn sie hinschaut (Blickfeld wie beim Schiedsrichter). Bestraft wird **der Saboteur selbst**: Verwarnung, dann Zeitstrafe (er muss von der Bühne und fehlt seinem Team als Ensemble), höchstens Platzverweis. **Es gibt keinen Punktabzug und keine verlorene Runde**; alle bisherigen Wertungen bleiben. Hallensprecher Silas Velvet moderiert.
- **Bühne:** 20 × 14 m, Laufsteg in den Saal, Jurypult vorn, Kulissengassen links und rechts.
- **Requisiten (R 13/18, V 4/6):** Bühnenkante, Laufsteg, Vorhang, Jurypult mit Buzzer, Scheinwerferbrücke, Falltür, Kulissenwände, Nebelmaschine, Sandsack, Mikrofon, Zauberkiste, Feuerreifen, Tomatenkiste. Effekte: Lichtkegel, Buzzer-Blitz, Nebel, Tomatentreffer, fliegende Unterhosen.
- **Animationen:** Angriff (Bestand) als Nummer, Jubel als Schlusspose (Wunsch).
- **Risiko:** Charisma 27 ist dominant und leicht sichtbar. Die Gefahr liegt bei der Sabotage (Zufall): Sie darf einen Act stören, nicht entscheiden. rho heute 0,90.
- **Bleibt:** die sechs Act-Arten (`46-01`) als Ausgangsliste. **Fliegt:** Talentshow-Gerüst, Bühnenbild `45-02`.

#### 19. Eiskunstlauf (Umbauen, Regelwerk neu)

- **Regelwerk, Variante 1 „Eis-Duell“ (Solo):** Wichtig laut Interview: man selbst und der Gegner sind gleichzeitig auf dem Eis.  sechs Durchgänge zu etwa 35 s. Je Durchgang laufen ein Heim- und ein Gastläufer **gleichzeitig** auf derselben Fläche, jeder sein Programm aus fünf Elementen (Sprung, Pirouette, Schrittfolge, Spirale, Schlusspose). Die Jury wertet jedes Element sofort mit Tafeln. Variante 2 „Paarlauf“ (Duo, Team): zwei Paare gleichzeitig, Hebungen und Synchronität.
- **Sichtbar:** Laufwege als Kufenspuren auf dem Eis. Der Platz ist knapp, die Anläufe kreuzen sich: ausweichen (kostet Schwung), durchziehen (Risiko Kollision) oder dem Gegner absichtlich in den Anlauf fahren. Dreck laut Interview: **Kufen-Attacken**, Sabotage nach Art Tonya Harding und **bestechliche Punktrichter** (Andockpunkt Bestechung: Ein gekaufter Richter zieht für eine Seite eine höhere Tafel, mit Risiko). Sturz mit Eissplittern, Blumen fliegen aufs Eis.
- **Matrix → Aktion:** Charisma 28 → Ausdruck: Wertung für Schritte, Spirale, Pose und Publikum. Dexterity 18 → saubere Landung. Spirit 16 → Erholung nach einem Sturz, Synchronität im Paar. Awareness 14 → Lücke auf dem Eis finden, Störer kommen sehen. Speed 10 → Anlauf, Sprunghöhe. Intelligence 8 → Programmaufbau: wann das Risiko-Element. Determination 6 → nach dem Sturz das nächste Element stehen.
- **Wege:** Primär Ausdruck (Charisma, Spirit). Nebenweg Technik (Dexterity, Speed, Awareness).
- **Bühne:** Eisfläche 30 × 15 m, dieselbe Halle und Bande wie Hockey, Jurytisch an der Längsseite.
- **Requisiten (R 4/6, V 3/5):** Jurytisch, Wertungstafeln, Blumen und Plüschtiere, Wartebank. Effekte: Kufenspur, Landungsstern, Rosenregen. Bande, Eis und Eissplitter kommen aus dem Katalog bzw. dem Bestand.
- **Animationen: nichts Neues nötig.** Gleiten ist die Standfigur mit Neigung, die Pirouette schaltet die acht Standrichtungen durch (kostenlos vorhanden), der Sprung ist Höhe und Schatten im Code, die Schlusspose der Jubel.
- **Risiko:** rho 0,88 heute bei zwölf kurzen Runden. Kollisionen bringen Zufall: selten halten (Ziel: eine bis zwei je Spiel), Awareness entscheidet.
- **Bleibt:** Kür-Maschine und Sturzlogik (`44-02`). **Fliegt:** Duett-Bühnenbild, Eisfläche `45-08`.

#### 20. Speed-Schach (Umbauen, Regelwerk neu; Vorschlag von Fable)

Chris hat am 12.12. geantwortet: Figuren klauen, Uhr manipulieren und Brett umwerfen sind zu extrem, Schachboxen ist „nicht meins“; Dreck sieht er am ehesten bei der Uhr und beim Ablenken. „Fable soll überlegen“, was man mit Zeit-Schach sonst machen kann. **Alles in diesem Steckbrief ist deshalb ein Vorschlag** (Freigabefrage 9).

- **Regelwerk, Variante 1 „Lebendschach-Blitz“ (Vorschlag):** **Das Brett ist der Kachelboden** (8 × 8 Kacheln zu 1,5 m). Steinfiguren ziehen von selbst, beim Schlagen zertrümmert die eine die andere. Die Spieler stehen auf Podesten an den Brettenden. Zwei Bretter gleichzeitig, drei Wellen, je Partie **40 s Bedenkzeit je Seite**. **Variante 2 „Tandem“ (Vorschlag, Team):** zwei Bretter, geschlagene Figuren wandern zum Partner am Nachbarbrett und dürfen dort eingesetzt werden.
- **Bild = Wertung, nichts wird nachgespielt:** Es gibt keinen Vorrat fertiger Partien. **Jeder Zug wird in dem Moment gewählt, in dem er gezogen wird:**
  1. Ein kleiner Zuggenerator liefert alle regelgerechten Züge der Stellung.
  2. Ein flacher Suchbaum bewertet sie (Material und einfache Stellungsmerkmale). Die Tiefe hängt an Awareness: ein Halbzug für den Unaufmerksamen (stellt Figuren ein), zwei bis drei für den Aufmerksamen (sieht die Drohung).
  3. Aus den bewerteten Zügen wird einer gezogen. Intelligence bestimmt, wie sicher der beste gewählt wird; Zeitnot (Will) und schlechte Stellung (Determination) machen die Wahl unsicherer.
  4. Speed bestimmt die Bedenkzeit je Zug, Dexterity das saubere Drücken der Uhr.
  Die Partie endet durch Matt, Zeit oder Aufgabe. Dieselbe Saat ergibt dieselbe Partie in Node und im Browser (nur ganzzahlige Bewertung, feste Zugreihenfolge).
- **Sichtbar:** jeder Zug, Schlagen mit Trümmern, die große Uhr, Zeitnot (die Figur des Spielers wird hektisch). **Dreck ohne Körper**, wie Chris ihn sieht: die Uhr maximal herauszögern und den Gegner ablenken, **damit er das Drücken vergisst**. Der Schiedsrichter steht zwischen den Brettern und verwarnt das Ablenken, wenn er es sieht.
- **Matrix → Aktion:** Intelligence 28 → Zugwahl. Awareness 21 → Suchtiefe, Drohungen sehen. Determination 14 → schlechte Stellung halten. Will 14 → Nerven in der Zeitnot, lässt sich nicht ablenken. Speed 10 → Zugtempo, Zeitvorteil. Dexterity 7 → Uhr drücken, im Tandem schnell einsetzen. Charisma 6 → Ablenken wirkt.
- **Wege:** Primär Rechnen (Intelligence, Awareness). Nebenweg die Uhr (Speed, Will, Determination): auf Zeit gewinnen.
- **Bühne:** 28 × 14 m, zwei Bretter zu 12 × 12 m, Podeste, Großuhr dazwischen, Bibliothekswände.
- **Requisiten (R 14/16, V 2/3):** sechs Figurentypen in zwei Farben (12), Podest, Großuhr, Zugtafel. Effekte: Figur zerbricht, Zeitnot-Glühen. Die Brettkacheln kommen aus dem Katalog (Marmor hell und dunkel).
- **Animationen:** nichts Neues (Geste = Angriff, Zeitnot = Treffer).
- **Dauer, nachgerechnet:** Eine Partie dauert höchstens 80 s (zweimal 40 s), dazu 10 s Wechsel. Sechs Duelle auf zwei Brettern sind drei Wellen: **höchstens 3 × 90 s = 4:30**, im Mittel etwa 3:30, weil viele Partien vor der Zeit durch Matt oder Aufgabe enden. Unter 3:00 fällt es nicht, solange die Bedenkzeit 40 s bleibt (Mindestzugzahl vor Aufgabe).
- **Kernrisiko, offen benannt:** (1) Echte Zugwahl ist mehr Bau als ein Rundenrechner: Zuggenerator, Bewertung, Gleichlauf Node gegen Browser. (2) rho heute 0,91; eine echte Partie streut stärker, weil ein einziger Patzer sie kippt. Gegenmittel: drei Partien je Match bleiben, und die Einzelwertung zählt Zuggüte über alle Züge, nicht nur den Ausgang. (3) Rechenzeit: Tiefe drei bei rund 30 Zügen je Stellung sind unter 30.000 Stellungen je Zug, also unkritisch.
- **Alternative, falls Lebendschach nicht gefällt:** dieselbe echte Zugwahl am Tischbrett in Nahaufnahme (zwei Tische, Großbild über dem Tisch). Spart 12 Figuren-Requisiten, ist aber weniger Schauwert in der Raute.
- **Bleibt:** die Uhr als dritter Spieler (`40-18`), Match über drei Partien. **Fliegt:** Bühnenbild `46-06`, Mini-Brett-Pin, der heutige Schach-KI-Rand als Ergebniswurf.

#### 15. I-Spy (Portieren, Raum neu)

- **Regelwerk:** Suchspiel, man löst einen **Mystery-Fall** und bekommt Punkte. Variante 1 „Durchsuchung“: Beide Teams durchsuchen gleichzeitig einen Raum. Hinweise führen zu Fundorten, Fundstücke zählen Punkte. Variante 2 „Fallakte“ (Solo): Duelle je Slot auf derselben Spur.
- **Verstecke brauchen Verschiedenes** (Interview): Rätsel für den Kopf, Schlösser für geschickte Hände, **Türen zum Eintreten**. **Awareness und Intelligence entscheiden, welches Hindernis jemand angeht:** Ein Dummer müht sich zu lange am Rätsel ab, statt einfach die Tür einzutreten. Das ist Zielwahl im Kopf des Kerns, gespeist aus den Werten.
- **Hinweis zur Matrix:** Power hat in I-Spy das Gewicht 0. Damit der Kraftweg die Pp-Zahl nicht bricht, liest das Türeintreten Will und Determination (Gewicht 12 und 8). Soll wirklich Power zählen, bräuchte es einen dokumentierten Override; das ist hier nicht vorgesehen.
- **Sichtbar:** Figuren laufen zwischen Möbeln, öffnen Truhen, knacken Schlösser, treten Türen ein, grübeln am Rätsel. Am Fundort wird geschubst, festgehalten, der Fund aus der Hand gerissen, eine falsche Fährte gelegt.
- **Matrix → Aktion:** Intelligence 18 → Hinweise kombinieren. Torment 17 → stören und rauben. Spirit 13 → Hinweise im Team teilen. Will 12 → nach Nieten dranbleiben. Charisma 9 → Bluff: Gegner folgen der falschen Fährte. Determination 8. Speed 8 → Wege. Dexterity 8 → Schloss knacken. Awareness 5 → Verstecktes sehen. Health 2.
- **Wege:** Primär Kopf (Intelligence, Spirit). Nebenweg Räuber (Torment, Speed, Dexterity).
- **Bühne:** je Fall eine Welt aus **zwei bis drei Räumen** (44 × 16 Kacheln und mehr), verbunden durch Türen; die Regie schneidet von Raum zu Raum. Pflicht: Werkstatt mit Archiv. Wunsch: Tempel und Horrorhaus. Die Bibel würde hier ein Einzelbild erlauben; mit Möbel-Requisiten passt die Disziplin in den Look, und Fundorte werden echte Objekte.
- **Requisiten (R 20/30, V 2/3):** je Raum zehn Möbel und Fundorte, dazu Truhe, Schloss, Tür und Wandstücke. Effekte: Fundglitzer, Fehlgriff-Staub.
- **Risiko:** rho 0,76, die knappste bestandene Zahl. Zwei Prototypen sind hier schon gescheitert. Deshalb nur portieren: Der Knack-Motor bleibt, neu ist nur der Raum und der Kontakt am Fundort.
- **Bleibt:** Knack-Motor V2, Raumwahl (`42-01`). **Fliegt:** die drei gemalten Räume als Spielfeld, das Teilnehmerbild.

### Kontakt-Check, alle 20 auf einen Blick

| Nr. | Disziplin | 1 Bild = Wertung | 2 Kontakt bzw. Dreck | 5 Dreck mit Folgen | 6 Spannung | 8 Varianten |
|---|---|---|---|---|---|---|
| 1 | TDM | Kern rechnet am Boden | Rempler, Block, Tackle | Schiedsrichter, Zeitstrafe | letztes Gefecht ohne Respawn | Respawn, Last Team Standing (ohne Ring) |
| 2 | Mini-DM | ja | Kampf, Schubsen in Fallen | Nachtreten gepfiffen | Fallen kippen das Duell | 2 gegen 2, Leiter (Solo), Vier-Team-Grube |
| 3 | Battlefield | ja, kein Vorab-Gefecht | Kampf im Kreis | Fouls im Zweikampf | Punkte wechseln bis zum Schluss | fünf Punkte, Capture the Flag, Duell um einen Punkt (Solo) |
| 16 | Gewichtheben | Lasten werden getragen | Gedränge, Tauziehen, Stein wegstoßen | Kampfrichter, Verletzung unter Last | Hantel-Finale entscheidet | Strongman, Hantel-Duell (Solo) |
| 4 | Hockey | ja (schon heute) | Bodycheck, Schlägerei | Strafbank | Überzahl, leeres Tor | Spiel, Shootout |
| 5 | Football | ja | Block, Tackle, Arena-Gefahren | Flagge, Raumstrafe | vierter Versuch | Spiel, Gefahren-Arena, Goal-Line (Solo) |
| 6 | Basketball | ja | Ausboxen, Block, Foul | Freiwürfe, Foulgrenze | Schlussminute | Spiel, Dreier, Streetball (Solo) |
| 7 | Spurt | Läufer sind Körper | Rempeln, Hürde in den Weg | Disqualifikation nur im Extrem | Fotofinish | Hürden, Hatz, HYROX |
| 8 | Takeshi | ja | Stoßen vom Hindernis, Fallen | Verwarnung, Fallen verletzen | wer bleibt übrig | Wellen in Vierergruppen, K.-o.-Parcours |
| 9 | Staffel | ja | Stab wegschlagen, Kurve | Behinderung gepfiffen | Schlussläufer | Staffel, Freie Staffel |
| 10 | Climbing | ja | Ziehen, Finger treten, Seil kappen | Verwarnung, Sturz | Schlussüberhang | Speed-Duell, Lead |
| 11 | Zeitfahren | ja | Abdrängen beim Einholen | Behinderung gepfiffen | Einholen sichtbar | Intervallstart, Team-Zug |
| 12 | Fechten | ja | Klinge, Tritt, Sand in die Augen | Verwarnung | letztes Areal | Planche-Gefecht, Planke (Nidhogg) |
| 13 | Tennis | Ball wird gespielt | Körpertreffer, Schläger werfen | Stuhlschiedsrichter, nie Punktabzug | Tiebreak | Einzel (Solo), Doppel |
| 14 | Breaking | ja | Folter ist der Sport | Abbruch bei Verletzung | wer gibt zuerst auf | Tag-Team, Gauntlet |
| 17 | Wettessen | Teller werden geleert | Greifen, Klauen, Treten | Schiedsrichter am Tisch | Mauer und Comeback | Tafel, Höllenschärfe (Solo) |
| 18 | Showcase | Gunst-Balken entscheidet | Sabotage der Bühnentechnik | Strafe trifft den Saboteur, Punkte bleiben | Balken kippt | Battle, Casting (Solo) |
| 19 | Eiskunstlauf | Elemente werden gelaufen | Kufen-Attacke, Kollision | Behinderung gepfiffen | Risiko-Element am Schluss | Eis-Duell (Solo), Paarlauf |
| 20 | Speed-Schach | jeder Zug wird echt gewählt | kein Körper; Uhr, Ablenken | Schiedsrichter am Brett | Zeitnot | Lebendschach, Tandem (Vorschlag) |
| 15 | I-Spy | ja | Schubsen, Festhalten, Rauben | Verwarnung | letzter Fund | Durchsuchung, Fallakte (Solo) |

Die Fragen 3 (Rollen), 4 (Persönlichkeit), 7 (Dauer) und 9 (mehrere Wege) beantwortet der Kern für alle gleich bzw. der jeweilige Steckbrief. Rollen sind Pflicht in den Teamkampf-Disziplinen (1 bis 3); in den übrigen zeigt sich die Rolle, wo es passt (Heiler richten im Feldspiel Gestürzte schneller auf, Fernkämpfer werfen weiter).

## 3. Gemeinsamer Asset-Katalog (einmal bestellt, von allen genutzt)

Alles PixelLab, alles für die Raute, ein Stil, **ein Pixelraster**. Stilanker: eine feste Farbpalette (`target_palette`) und zwei Referenzbilder aus der Stilprobe, die jeder Auftrag mitbekommt.

### 3.1 Raster-Regel und Stil (Ramona und Chris, 12.12.; verbindlich)

**Ein Pixel ist überall gleich groß.** Die Figuren geben das Raster vor, alles andere richtet sich danach.

| Größe | Wert |
|---|---|
| Figur, Canvas | 80 × 80 Bildpunkte (Standard; größere Figuren 96 bis 168) |
| Figur, sichtbare Höhe | rund 48 Bildpunkte (Chibi: großer Kopf, kurzer Körper) |
| Bodenkachel (1 m × 1 m) | Raute 48 × 24 Bildpunkte, also **48 Bildpunkte je Meter** quer |
| Höhenstufe (1 m) | 24 Bildpunkte |
| Requisiten | im selben Maßstab 1:1 bestellt; Beispiel: Hürde 1,2 m = rund 58 Bildpunkte breit, Tor 2 m, Tribünensegment 6 m = 288 breit |
| Skalierung | **nur ganzzahlig** (1-, 2-, 3-, 4-fach), ohne Glättung (nearest neighbour). Kein Asset wird im Spiel gedreht, geschert oder gebrochen skaliert. |
| Zoomstufen | weit, mittel, nah = ganze Faktoren. Bei 1920×1080: 1, 1, 2. Bei 2560×1440: 1, 2, 3. Der 32-Zoll-Schirm bekommt also schärfere und nähere Bilder, nie verwaschene. |

- **Keine glatten Vektorflächen, keine weichen Verläufe, keine Canvas-Primitive im Endzustand.** Linien, Zonen, Schatten, Ringe am Boden und Effekte sind Pixel-Sprites oder werden im Raster gezeichnet (ganze Bildpunkte, feste Palette).
- **Was Figuren tragen oder werfen, ist ein Pixel-Sprite im selben Raster:** Hantel, Atlasstein, Sandsack, Stab, Ball, Puck, Schläger, Teller. Eine Hantel, die jemandem an den Kopf fliegt, ist dieselbe Pixelhantel wie auf der Plattform.
- Die Kachelbreite 48 ist der Vorschlag; die Stilprobe prüft 40 gegen 48 neben den Figuren. Danach steht der Wert für immer.

**Stilregel: Chibi, gut und cute, trotzdem dreckig** (Chris, 12.12.). Kulissen und Requisiten passen zu den Chibi-Figuren:

- **Proportionen:** niedlich-gedrungen. Gegenstände sind etwas zu dick und zu kurz, Kanten abgerundet, Griffe, Nieten und Zacken übergroß.
- **Silhouette:** klar lesbar bei einfacher Größe, dunkle Außenlinie in einer Farbe, höchstens drei Helligkeitsstufen je Material.
- **Farbe:** satt, je Thema eine Leitfarbe; Teamfarben kommen durch Umfärben im Spiel.
- **Dreck und Dark:** Blutflecken, Schleim, Rost, Kerben, Knochen, Brandspuren sind Teil des Gegenstands (bei Fallen und Foltergerät deutlich, bei Sportgerät als Gebrauchsspur). Niedlich in der Form, böse im Detail.
- Gilt ausdrücklich für den Hindernisparcours (Takeshi), Felsen und Kletterwand (High Rocks), Streckenrequisiten, Fallen, Foltergerät, Tafel und Speisen.

**Prompt-Bausteine für PixelLab** (jeder Auftrag setzt sich daraus zusammen; Blut bei Requisiten ist erlaubt, bei Figuren gilt weiter die Regel vom 07.12.):

| Baustein | Text |
|---|---|
| Ansicht | `isometric view, 2:1 dimetric projection, seen from the south, object standing on the ground plane` |
| Raster | `pixel art game asset, same pixel density as an 80x80 chibi character sprite, 48 pixels per meter, crisp hard pixels, no anti-aliasing, no gradients, no blur, no sub-pixel detail` |
| Stil | `cute chibi proportions, chunky and stubby shapes, oversized rivets and handles, rounded corners, clean single color dark outline, at most three shades per material, saturated colors` |
| Dreck | `grimy dark fantasy sports arena, dried blood stains, rust, dents, slime drips, bone fragments` (Stärke je Gegenstand) |
| Technik | `transparent background, no ground shadow baked in, no text, no logo, single object centered` |
| Kachel | `isometric floor tile, seamless, 48x24 diamond, flat top, same pixel density as the character sprites` plus Material |
| Höhe | `raised isometric terrain block, one meter high, visible front left and front right cliff faces, same material on top` |
| Beispiel Takeshi | `giant spinning sweeper arm trap on a short stone pillar, padded red boxing glove tip, dented and blood stained` plus Ansicht, Raster, Stil, Dreck, Technik |
| Beispiel High Rocks | `chunky climbing boulder with bolted metal holds and chalk marks, moss and a cracked skull at the base` plus Ansicht, Raster, Stil, Technik |

Technisch: Größe im Auftrag ist die Zielgröße in Bildpunkten (kein Herunterskalieren großer Bilder), dazu `target_palette` und die beiden Referenzbilder. Für Bodensets `create-tiles-pro` mit `tile_type` isometrisch.

**Stilprobe (Welle 0, 50 bis 70 Generationen) prüft genau Raster und Stil, nebeneinander mit Figuren:**

1. Zwei Bodensets (Stein, Wiese) in 40 und in 48 Bildpunkten Breite, dazu ein Höhen-Set (Klippe, Rampe).
2. Zwölf Requisiten quer durch die Disziplinen: Hürde, Atlasstein, Hantel, Fegearm, Streckbank, Schüssel mit lebendem Essen, Kletterfels, Tor, Bandensegment, Tribünensegment, Brücke, Schachfigur.
3. Drei Effekte (Trefferblitz, Staub, Wasser).
4. **Prüfbogen:** alles bei einfacher und doppelter Größe auf einer Rautenfläche, daneben drei Figuren (klein, normal, groß). Prüfpunkte: gleiche Pixelgröße wie die Figuren (nachgemessen an Linienstärke und kleinstem Detail), Chibi-Proportion, Silhouette lesbar, Dreck sichtbar, Blick aus Süden, Fußpunkt stimmt, nichts geglättet.
5. Nur was besteht, wird Referenz. Was nicht besteht, wird mit geändertem Baustein einmal neu bestellt; danach entscheidet Chris anhand des Bogens.

### 3.2 Katalog

| Nr. | Gruppe | Inhalt | Genutzt von |
|---|---|---|---|
| K1 | **Bodensets** (Iso-Kacheln, je Set Varianten und Übergänge) | Pflicht 9: Stein, Sand, Rasen, Eis, Parkett, Laufbahn, Erde/Schlamm, Bühnenholz, Kerkerpflaster. Wunsch 3: Lava, Schnee, Marmor. | alle |
| K1b | **Höhen-Baukasten** (je Geländeart: Klippe gerade, Innen- und Außenecke, Rampe in zwei Richtungen, Treppe) | Pflicht 3: Wiese/Erde, Stein, Pflaster. Wunsch 2: Sand/Küste, Schnee. Dazu Brücke, Steg, Geländer (6 Teile). | Zeitfahren, Takeshi, Battlefield, Climbing-Boden, Showcase-Bühne, Tribünen |
| K8b | **Landschaft für offene Welten** | Bäume (2), Büsche, Felsbrocken (3), Zuschauerhügel, Fahnenmast, Wegweiser, Zaun, Wasserkante: 12 Teile im Chibi-Stil | Zeitfahren, Battlefield, Takeshi, Spurt-Hatz |
| K2 | **Linien und Zonen** (Aufkleber-Kacheln, im Code eingefärbt) | gerade, Ecke, T-Stück, Viertelbogen, Punkt, Zonenfüllung, Zahl | Feldspiel, Bahn, Tennis, TDM-Zonen |
| K3 | **Tribüne** (Baukasten, eine Blickseite, die zweite gespiegelt) | Segment leer, Segment mit Sitzreihen, Ecke, Treppe, Loge, Kommentatorenkabine (Gorrak und Vex), Tunnel/Einlauf, Geländer; in zwei Bauarten (Stein, Halle) | alle |
| K4 | **Publikum** | zwölf Sitzreihen-Stücke in je zwei Bildern (ruhig, Jubel), umfärbbar in Teamfarben; Heimseite dichter | alle |
| K5 | **Bande und Werbung** | Bandensegment leer, LED-Rahmen, Eckstück. **Die Sponsoren-Wappen gibt es schon** (201 Stück unter `public/sprites/sponsoren/`); der Code legt die Wappen der aktiven Sponsoren des Heimteams auf die Bande. Keine neue Bestellung je Sponsor. | alle |
| K6 | **Hallentechnik** | Flutlichtmast, Anzeigewürfel, große Anzeigetafel, Kamerakran, Lautsprecher | alle |
| K7 | **Themen-Baukasten** (je Thema acht Mauer- und Dekoteile) | Pflicht 3: Kolosseum, moderne Halle, Eishalle. Wunsch 3: Burghof, Hölle, Ruinenwald. Damit bekommt eine Disziplin mehrere Arenen aus denselben Regelteilen. | alle |
| K8 | **Allgemeine Requisiten** | Ersatzbank, Trainerplatz, Wasserspender, Trage, Sanitätskoffer, Siegerpodest, Pokalsockel, Absperrgitter, Banner und Fahne (Teamfarbe), Startblock, Zielbogen, Zeitsäule, Fass, Kiste | alle |
| K9 | **Gemeinsame Effekte** | Trefferblitz in drei Stärken, Staubwolke, Schleifspur, Taumel-Sterne, Schweiß, Pfiff-Welle, gelbe und rote Karte, Zuruf-Zeichen und Abwinken, Heilpuls, Zauberkreis, Geschoss-Treffer, Respawn-Licht, Wasserspritzer, Rauch, Bodenriss, On-Fire-Aura, Verletzungs-Marke | alle |
| K10 | **Schiedsrichter** | Pflicht: Ghoralda Eisenpfiff (streng), Okto Binde (blind), Grabsch Goldzahn (bestechlich) als Figuren mit Gehen, Pfiff, Karte in fünf Richtungen; dazu Diagonalen und Karte für den Bestandsschiri. Wunsch: die sieben weiteren. Porträts gibt es schon. | alle |
| K11 | **Horizont-Bilder** (Wunsch) | je Thema ein großes Bild hinter der Tribüne (Himmel, Hallendach) | alle |

**Weiterverwendet (kein Neukauf):** die 23 Effekte unter `public/sprites/arena/fx_*` (Blut in Kreaturfarbe, Funken, Konfetti, Feuerwerk, Eisstaub), freistehende runde Requisiten aus der Dreiviertel-Draufsicht (Fackel, Feuerkorb, Brunnen, Fässer, Truhen), die Handrequisiten (Schläger, Degen, Stab), die Climbing-Wände vom 07.12. (stehen auf der Diagonale, Abschnitt 2 Nr. 10), alle Sponsor-Wappen, Team-Logos und Porträts.

**Ersetzt:** alle Draufsicht-Bodenkacheln, alle Einzelbild-Kulissen unter `public/sprites/kulissen/` (außer Climbing-Wände), alle Requisiten mit klarer Achse in Seiten- oder Draufsicht (Tore, Zäune, Mauern, Fallen, Folterbank, Körbe).

## 4. Animations-Baukasten

### 4.1 Bestand

- 387 Spielerfiguren mit Gehen, Angriff, Treffer, Tod in Süd, Ost, Nord (West gespiegelt).
- Alle acht **Standrichtungen** liegen bei PixelLab und sind **kostenlos abrufbar** (`docs/design/iso-diagonalen-12-12.md`).
- 25 Figuren (Death Peaches 14, weitere 11) haben zusätzlich Südost und Nordost für alle vier Grundanimationen (175 Generationen, schon bezahlt). Offen: Lava-Golem Gehen und Angriff (4 bis 8).

### 4.2 Drei Stufen

| Stufe | Für wen | Inhalt | Kosten |
|---|---|---|---|
| **0: alle Figuren** | alle 387 | Acht Standrichtungen abrufen. Diagonale Bewegung nutzt die Ost-Streifen (wie Kern B1). Fehlende Posen entstehen aus Vorhandenem im Code (Tabelle 4.3). **Damit läuft jede Figur in jeder Disziplin.** | 0 |
| **1: Kern-Posen** | Schaufenster-Figuren (25), danach menschliche Kader | Rempeln, Niederschlag mit Aufstehen (Pflicht), Abwehr, Jubel, Wirken (Wunsch) | Abschnitt 5 |
| **2: Disziplin-Posen** | dieselben | Wurf/Schuss, Klettern, Stemmen, Sitzen/Essen (Pflicht), Greifen, Ziehen/Tragen, Ausweichen (Wunsch) | Abschnitt 5 |

Die KI-Kader bleiben auf Stufe 0, bis Chris mehr freigibt. Das ist die Bibel-Regel „nur aktive Charaktere, in Monatsschüben“.

### 4.3 Die Posen

Nicht jede Pose braucht fünf Richtungen. Das spart fast die Hälfte.

| Pose | Für welche Disziplinen | Richtungen | Ersatz auf Stufe 0 | Stufe |
|---|---|---:|---|---|
| Stehen | alle | 8 (vorhanden) | – | 0 |
| Gehen/Laufen, Angriff, Treffer, Tod | alle | 5 für die 25, sonst 3 | Ost-Streifen für Diagonalen | 0 |
| Taumeln | alle | – | Treffer-Bild mit Schräglage | 0 |
| Gleiten, Pirouette, Sprung | Hockey, Eiskunstlauf, Hürden | – | Standfigur mit Neigung; acht Standrichtungen durchschalten; Höhe und Schatten | 0 |
| **Rempeln/Schubsen** | alle Kontaktsportarten | 5 | verkürzter Angriff mit Ruck | 1 Pflicht |
| **Niederschlag mit Aufstehen** | alle | 3 (S, O, N) | Treffer-Bild gekippt, liegt, richtet sich auf | 1 Pflicht |
| Abwehr/Block | Kampf, Feldspiel, Fechten | 5 | Standbild mit Parade-Blitz | 1 Wunsch |
| Jubel/Pose | Einlauf, Ende, Showcase, Eiskunstlauf | 1 (S) | Standfigur hüpft | 1 Wunsch |
| Wirken (Zauber, Heilung) | Kampf; nur Magier und Heiler (etwa 9 der 25) | 5 | Angriff | 1 Wunsch |
| **Wurf/Schuss** | Basketball, Football, Hockey | 5 | Angriff | 2 Pflicht |
| **Klettern** | Climbing, Takeshi, HYROX | 1 (N) | Gehen Nord an der Wand | 2 Pflicht |
| **Stemmen** | Gewichtheben | 2 (S, SO) | Standfigur mit Hantel darüber | 2 Pflicht |
| **Sitzen mit Handlung** (essen, kurbeln, leiden) | Wettessen, Breaking | 2 (SO, NO) | Standfigur hinter dem Tisch, Treffer als Zucken | 2 Pflicht |
| Greifen/Fangen | Feldspiel, Staffel, I-Spy, Wettessen | 3 | Angriff, kurz | 2 Wunsch |
| Ziehen/Tragen | Gewichtheben, HYROX | 3 | Gehen mit Last darüber, Neigung | 2 Wunsch |
| Ausweichen/Sprung | Takeshi, Fechten, Spurt, Tennis | 3 | Bogen im Code | 2 Wunsch |

Summe je Figur: Pflicht 18 Richtungen, Wunsch 15 (plus 5 für Wirken bei Magiern und Heilern).

Regeln für jede Bestellung (unverändert): Die Pose greift die Eigenheit der Figur auf, die Beschreibung steht vorher in der Doku; kein Blut in Angriff und Treffer; Standfigur ist geprüft, bevor animiert wird; erst zwei Figuren als Stilprobe je Pose.

## 5. Kostenschätzung

### 5.1 Preise je Auftragsart

| Auftragsart | Preis in Generationen | Quelle |
|---|---|---|
| Requisit oder Kulissenteil bis 400 × 400 Punkte Fläche (`create-image-pixflux`) | 1 | gemessen, 36 Aufträge am 07.12., alle 1,0 |
| Bodenset (`create-tiles-pro`, ein Auftrag liefert einen Satz) | 10 (Draufsicht 32 Punkte gemessen); Iso bei 48 Punkten **nicht gemessen**, Annahme 10 bis 20 | `data/generated/pixellab-kulissen-07-12/protokoll.json` |
| Großes Einzelbild 792 × 300 (`generate-image-v2`) | 25 | gemessen, 12 Aufträge |
| Effekt klein (`vfx` lite, bis 128 Punkte) | 1, abgerechnet höchstens das Doppelte des Angebots | Preisliste PixelLab, Stand 12.12. |
| Animation je Richtung | 1 bis Canvas 92 Punkte, **2 ab 96 Punkten**; gemessen im Schnitt 1,22 (175 Generationen für 144 Aufträge) | `iso-diagonalen-12-12.md` |
| Neue Figur 80 × 80 mit acht Richtungen | 10; mit vier Grundanimationen in drei Richtungen 22 bis 28; in fünf Richtungen geschätzt 32 bis 38 | `figuren-luecken-12-12.md` |

Aufschläge in der Rechnung: Requisiten × 1,3 (unten) bis × 2,0 (oben), weil nach der Regel „nur Treffer einbauen“ Fehlgriffe neu bestellt werden. Effekte × 1,2 bis × 2,0. Animationen × 1,15 bis × 1,5 je Richtung.

**Unsicherheiten, ehrlich:** Der Preis für Iso-Bodensets ist nicht gemessen; die Stilprobe misst ihn als Erstes. `create-isometric-tile` (Einzelkachel bis 64 Punkte) hat keinen dokumentierten Preis. Vor der ersten Bestellung ist die Prüfung der PixelLab-Neuerungen fällig (Dauerregel vom 07.12.).

### 5.2 Nach Paket (neu gerechnet am 12.12. mit den größeren Welten)

| Paket | Rechnung | Pflicht | Wunsch zusätzlich |
|---|---|---:|---:|
| Stilprobe | Abschnitt 3.1: Bodensets in zwei Größen, Höhen-Set, 12 Requisiten, 3 Effekte | 50 bis 70 | – |
| K1 Bodensets | 9 bzw. +3 Sets × 10 bis 20 | 90 bis 180 | 30 bis 60 |
| K1b Höhen-Baukasten | 3 bzw. +2 Sets × 10 bis 20; Brücke, Steg, Geländer 6 Teile × 1,3 bis 2,0 | 38 bis 72 | 20 bis 40 |
| K2 Linien und Zonen | 2 Sets × 10 bis 20 | 20 bis 40 | – |
| K3 bis K6 Tribüne, Publikum, Bande, Technik | 54 Teile × 1,3 bis 2,0 | 70 bis 108 | – |
| K7 Themen-Baukasten | 24 bzw. +24 Teile × 1,3 bis 2,0 | 31 bis 48 | 31 bis 48 |
| K8 Allgemeine Requisiten | 20 Teile × 1,3 bis 2,0 | 26 bis 40 | – |
| K8b Landschaft | 12 Teile × 1,3 bis 2,0 | 16 bis 24 | – |
| K9 Gemeinsame Effekte | 24 × 1,2 bis 2,0 | 29 bis 48 | – |
| K11 Horizont-Bilder | 6 × 25 | – | 150 |
| **Katalog ohne Schiedsrichter** | | **370 bis 630** | **231 bis 298** |
| K10 Schiedsrichter | 3 bzw. +7 Figuren × 25 (Figur 10, drei Animationen × fünf Richtungen); Bestandsschiri 9 | 84 bis 100 | 175 |
| Disziplinen: Requisiten | 230 bzw. +89 Teile × 1,3 bis 2,0 | 299 bis 460 | 116 bis 178 |
| Disziplinen: Effekte | 57 bzw. +25 × 1,2 bis 2,0 | 68 bis 114 | 30 bis 50 |
| Climbing: Wand nach oben verlängern | 2 bis 3 große Einzelbilder × 25 | 50 bis 75 | – |
| **Disziplinen zusammen** | | **417 bis 649** | **146 bis 228** |
| Animationen Pflicht-Posen | 25 Figuren × 18 Richtungen × 1,15 bis 1,5; Lava-Golem 4 bis 8 | 522 bis 683 | – |
| Animationen Wunsch-Posen | 25 × 15 Richtungen, Wirken 9 × 5; × 1,15 bis 1,5 | – | 483 bis 630 |
| Ersatzfiguren-Satz (Abschnitt 6) | 8 Figuren × 32 bis 38 | 256 bis 304 | – |
| **Summe** | | **1.650 bis 2.365** | **+1.035 bis 1.330** |

**Was die größeren Welten kosten:** fast nichts am Boden, denn Kacheln wiederholen sich; eine Welt von 150 Kacheln Länge braucht dasselbe Bodenset wie eine von 30. Teurer werden nur die **Vielfalt** (mehr verschiedene Stationen und Streckenrequisiten: +33 Teile in der Pflicht), der **Höhen-Baukasten** und die **Kletterwand**.

**Was die Raster-Regel kostet:** Die Stückpreise ändern sich nicht. Requisiten bis 400 × 400 Bildpunkte Fläche kosten 1 Generation, gleich in welcher Größe; im 48er Raster liegen alle Katalogteile darunter (größtes Teil: Tribünensegment 288 × 200). Die Regel „über 96 Bildpunkte kostet doppelt“ betrifft nur Animationen von Figuren und ist in den Animationszahlen schon enthalten. Zwei Folgen gibt es trotzdem: (1) Die Stilprobe ist größer (50 bis 70 statt 30 bis 40), weil sie Raster und Stil nachmisst. (2) Getragene und geworfene Requisiten (Hantel, Stein, Stab, Ball, Schläger) brauchen je zwei bis drei Lagen als eigenes Sprite; das sind rund 15 kleine Teile, die in den Disziplin-Zahlen enthalten sind. Die Horizont-Bilder (Wunsch) müssen im selben Raster kommen; gelingt das in der Stilprobe nicht, entfallen sie.

### 5.3 Disziplinen einzeln (Requisiten und Effekte, ohne Katalog)

R und V: Anzahl Pflicht/gesamt.

| Welle | Disziplin | R | V | Pflicht | Wunsch zusätzlich |
|---|---|---|---|---:|---:|
| 1 | TDM | 9/14 | 4/6 | 16 bis 26 | 9 bis 14 |
| 2 | Mini-DM | 9/12 | 4/5 | 16 bis 26 | 5 bis 8 |
| 2 | Battlefield | 14/22 | 2/4 | 21 bis 32 | 13 bis 20 |
| 2 | Gewichtheben | 16/18 | 4/5 | 26 bis 40 | 4 bis 6 |
| 3 | Hockey | 9/12 | 3/4 | 15 bis 24 | 5 bis 8 |
| 3 | Football | 7/10 | 2/3 | 12 bis 18 | 5 bis 8 |
| 3 | Basketball | 8/12 | 2/3 | 13 bis 20 | 6 bis 10 |
| 4 | Spurt | 13/18 | 3/4 | 21 bis 32 | 8 bis 12 |
| 4 | Takeshi's Castle | 22/30 | 4/6 | 33 bis 52 | 13 bis 20 |
| 4 | Staffel | 8/10 | 1/2 | 12 bis 18 | 4 bis 6 |
| 4 | Climbing (mit Wand-Verlängerung 50 bis 75) | 8/12 | 2/3 | 63 bis 95 | 6 bis 10 |
| 4 | Zeitfahren (vier Etappen) | 18/28 | 2/3 | 26 bis 40 | 14 bis 22 |
| 5 | Fechten | 6/8 | 3/4 | 11 bis 18 | 4 bis 6 |
| 5 | Tennis | 7/9 | 3/4 | 13 bis 20 | 4 bis 6 |
| 5 | Breaking | 8/12 | 3/4 | 14 bis 22 | 6 bis 10 |
| 6 | Wettessen | 17/22 | 4/5 | 27 bis 42 | 8 bis 12 |
| 6 | Showcase | 13/18 | 4/6 | 22 bis 34 | 9 bis 14 |
| 6 | Eiskunstlauf | 4/6 | 3/5 | 9 bis 14 | 5 bis 8 |
| 6 | Speed-Schach | 14/16 | 2/3 | 21 bis 32 | 4 bis 6 |
| 6 | I-Spy | 20/30 | 2/3 | 28 bis 44 | 14 bis 22 |
| | **Summe** | 230/319 | 57/82 | **417 bis 649** | **146 bis 228** |

### 5.4 Nach Welle (Pflicht)

| Welle | Inhalt | Kulissen, Requisiten, Effekte | Animationen (25 Figuren) | Summe Pflicht |
|---|---|---:|---:|---:|
| 0 | Stilprobe, Katalog mit Höhen-Baukasten, drei Schiedsrichter, Ersatzfiguren | 710 bis 1.034 | – | 710 bis 1.034 |
| 1 | TDM | 16 bis 26 | Rempeln, Niederschlag: 234 bis 308 (mit Lava-Golem) | 250 bis 334 |
| 2 | Mini-DM, Battlefield, Gewichtheben | 63 bis 98 | Stemmen: 58 bis 75 | 121 bis 173 |
| 3 | Hockey, Football, Basketball | 40 bis 62 | Wurf/Schuss: 144 bis 188 | 184 bis 250 |
| 4 | Spurt, Takeshi, Staffel, Climbing, Zeitfahren | 155 bis 237 | Klettern: 29 bis 38 | 184 bis 275 |
| 5 | Fechten, Tennis, Breaking | 38 bis 60 | – | 38 bis 60 |
| 6 | Wettessen, Showcase, Eiskunstlauf, Speed-Schach, I-Spy | 107 bis 166 | Sitzen/Essen: 58 bis 75 | 165 bis 241 |
| | **Summe** | | | **1.650 bis 2.365** |

„In einem Rutsch“ heißt für die Bestellung: Stilprobe, dann der ganze Katalog, dann die Disziplin-Pakete in der Reihenfolge der Wellen, jeweils kurz bevor Sonnet sie braucht. So bleibt Guthaben frei, falls die Stilprobe den Kachelpreis nach oben korrigiert.

### 5.5 Guthaben-Abgleich

| Fall | Bedarf | Guthaben 2.700 | Folge |
|---|---:|---:|---|
| Pflicht, untere Grenze | 1.650 | Rest 1.050 | passt; Rest für Wunsch oder Figuren |
| Pflicht, obere Grenze | 2.365 | Rest 335 | passt |
| Pflicht + Wunsch, untere Grenze | 2.685 | Rest 15 | passt nur im günstigsten Fall |
| Pflicht + Wunsch, obere Grenze | 3.695 | fehlen 995 | passt nicht |

**Reihenfolge, falls es eng wird (zuerst streichen bzw. verschieben):** Horizont-Bilder (150) → sieben weitere Schiedsrichter (175) → Wunsch-Themen und Wunsch-Böden (61 bis 108) → Wunsch-Animationen Greifen, Ausweichen, Ziehen/Tragen → zweite und dritte I-Spy-Halle. **Nie gestrichen:** Katalog mit Höhen-Baukasten, die großen Welten (Takeshi, Zeitfahren, Staffel), Gewichtheben, Wettessen, Showcase, die sechs Pflicht-Posen.

## 6. Eigenes Paket: Figuren für Kaderspieler ohne Figur

Befund (`docs/design/figuren-luecken-12-12.md`, Branch `origin/claude/figuren-luecken-12-12`): Im aktiven Spielstand haben **273 von 439 Kaderplätzen (62 %) keine eigene Figur.** Sie erscheinen als glatzköpfige Standfigur (`BAU_STD`) mit Porträt-Marke. Menschlich ist nur Death Peaches (komplett). Eine Figur kostet 22 bis 28 Generationen (Süd, Ost, Nord), mit Diagonalen geschätzt 32 bis 38.

| Stufe | Inhalt | Figuren | Generationen | Einordnung |
|---|---|---:|---:|---|
| F0 | **Schaufenster-Auswahl** (Abschnitt 1.5): Pilot und Abnahmebilder nur mit echten Figuren | 0 neu | 0 | Pflicht, sofort |
| F1 | **Ersatzfiguren-Satz:** acht Körperbau-Typen im PixelLab-Stil (schmal, kräftig, riesig, klein, geflügelt, Tierwesen, Geist/Robe, Schlangen- bzw. Fischleib), acht Richtungen, vier Grundanimationen mit Diagonalen, in Teamfarbe umgefärbt, mit Porträt-Marke. Ersetzt `BAU_STD`. | 8 | 256 bis 304 | **Pflicht-Empfehlung** (neue Figuren: braucht Chris' Freigabe) |
| F2 | **Menschliche Teams:** sobald Franky oder Ramona ein Team führen, wird dessen Kader vervollständigt (Regel vom 21.11., ohne Rückfrage) | je Team 4 bis 12 | je Team 130 bis 460 | gilt schon |
| F3 | **Nächste Gegner:** Spieler ohne Figur, die an den nächsten drei Spieltagen gegen ein menschliches Team im Einsatz stehen | etwa 15 bis 25 | 480 bis 950 | Wunsch, erster Monatsschub |
| F4 | **Liga des menschlichen Teams**, Team für Team, zuerst Rivalen (Rivalitäten-Matrix) und Tabellennachbarn | etwa 135 | 4.300 bis 5.150 | Wunsch, drei bis vier Monate |
| F5 | **Zweite Liga** | etwa 115 | 3.700 bis 4.400 | Wunsch, danach |
| | **Alle 273** | 273 | **8.740 bis 10.370** (ohne Diagonalen 6.000 bis 7.650) | sprengt jedes Monatsguthaben |

Empfehlung:

- **Pflicht in diesem Monat: F0 und F1.** Die Ersatzfiguren werden im selben Raster und Chibi-Stil bestellt wie alle Figuren. Mit dem Ersatzfiguren-Satz sieht kein Kaderplatz mehr nach Altlast aus, auch wenn die echte Figur fehlt.
- **Ab F3 in Monatsschüben** von etwa 40 Figuren (rund 1.400 Generationen), jeder Schub mit Liste und Freigabe. Neu verpflichtete Spieler menschlicher Teams gehen immer vor.
- Die neuen Posen aus Abschnitt 4 bekommen KI-Figuren vorerst nicht (Stufe 0).
- Zwei-Stufen-Regel bleibt: erst Standfigur gegen das Originalbild prüfen, dann Animationen.

## 7. Bau-Reihenfolge für Sonnet

### 7.1 Wellen

Die Reihenfolge aus dem Kern-Konzept bleibt, mit einer vorgeschlagenen Änderung: **Gewichtheben rückt in Welle 2** (Freigabefrage 5). Begründung: Chris nennt es als schlimmste Altlast; es braucht vom Kern nur Körper und Aktionen, keine Rollen; es zeigt früh, dass der Kern mehr kann als Kampf.

| Welle | Disziplinen | Voraussetzung | Besonderheit |
|---|---|---|---|
| 0 | Stilprobe, Katalog, **Schaufenster-Testweg** (QA-Einstieg nach Abschnitt 1.5, eigener kleiner PR, reine Anzeige), Ersatzfiguren | Freigabe | kein Engine-Regelwerk; reine Anzeige und Assets |
| 1 | TDM (Pilot B1 bis B9 aus dem Kern-Konzept); B2 wird zum **Regie-Modul** nach Abschnitt 1.8 (Einstellungen, Schnittregeln, ganzzahlige Zoomstufen, kleines Fenster, Karte) | Welle 0 Stilprobe | Kern und Kameramann entstehen hier |
| 2 | Mini-DM, Battlefield, Gewichtheben | Pilot abgenommen | erste Disziplin ohne Kampf |
| 3 | Hockey, Football, Basketball | Kontakt-Schicht stabil | Basketball zuletzt (läuft im echten Spielstand) |
| 4 | Staffel, Spurt, Climbing, Zeitfahren, Takeshi | Regie mit Verfolgerfahrt und Karte; **Höhenstufen in Bühne und Körper** (Abschnitt 1.9) als eigener Bauabschnitt vor Zeitfahren | Welten größer als der Schirm: nur zeichnen, was im Bild ist. Takeshi zuletzt (Leistungsbudget) |
| 5 | Tennis, Fechten, Breaking | Geschoss mit Flughöhe | zwei Schauplätze gleichzeitig (kleines Fenster) |
| 6 | Wettessen, Showcase, Eiskunstlauf, Speed-Schach, I-Spy | – | Speed-Schach zuletzt: Zuggenerator und Zugwahl sind der größte Einzelbau dieser Welle |

Innerhalb einer Welle können zwei Disziplinen parallel laufen (höchstens fünf Agenten insgesamt, Umsetzung immer Sonnet).

### 7.2 Je Disziplin dieselben kleinen PRs

| PR | Inhalt | Wertung berührt? | Fertig, wenn |
|---|---|---|---|
| D0 | **Bestand abhaken:** Liste aus Abschnitt 2.1 gegen `node scripts/engine-zusammensetzen.mjs --liste <disziplin>` und `FORMAT_VARIANTEN` prüfen, Fehlendes nachtragen | nein | Liste im PR, jedes Bestands-Feature hat einen Platz im neuen Regelwerk oder eine Begründung |
| D1 | **Bühne und Kulisse, reine Anzeige:** Kachelkarte, Requisiten mit Grundriss, Tribüne, Bande mit Sponsoren. Der alte Rechenweg läuft darunter weiter, wo das geht. | nein | Aufnahmen 1920×1080 und 2560×1440 neben dem Mockup, Fingerabdruck gleich Soll |
| D2 | **Regelwerk auf dem Kern, hinter dem Stempel:** Aktionen der Disziplin, Ziele für den Kopf, Ereignisarten, Varianten als `FORMAT_VARIANTEN`-Einträge mit Schutzsumme | ja, nur mit Stempel | Gleichlauf-Test Node gegen Browser; Stempel aus = Fingerabdruck gleich Soll; ein Spiel läuft kopflos durch |
| D3 | **HUD und Regie:** Turm bzw. Streckenleiste, Einblendungen, Kommentar-Etiketten, Schiedsrichter mit Blickfeld | nein | Abgleich Mockup gegen App: drin, angepasst, fehlt |
| D4 | **Kanal-Tabelle und Kontakt-Parameter** als Daten, mit Sonden-Anmeldung (`einflussVon`, Rangtreue-Sonde) | ja, hinter Stempel | Sonden melden Werte; keine Messläufe |
| D5 | **Kontaktbogen** über alle Varianten, im Schaufenster-Testweg und am echten Spielstand | nein | Chris nimmt die Optik ab |

**Abnahme je Disziplin** (einmal, im End-Balancing; bis dahin keine Messläufe, Chris 09.12.): rho in einem Spiel gegen die reine Eignung mindestens 0,75 (Ziel über 0,80, symmetrisch gemessen), Pp-Abweichung höchstens 25 auf zwei Saatstämmen, Spieldauer 3 bis 5 Minuten bei k = 6, dazu Star auf Rang 1 und Paartreue mit Abstand. Erst danach wird der Stempel für diese Disziplin eingeschaltet. Fällt eine Disziplin durch, bleibt sie auf dem alten Rechenweg, behält aber ihre neue Bühne aus D1, wo der alte Rechenweg sie bespielen kann.

### 7.3 Stempel und Rückweg

- **Ein Stempel für den Rechenweg:** `seasonState.arenaKern` (aus dem Kern-Konzept), mit einer Liste der Disziplinen, die auf dem Kern rechnen. Abfrage nur über `arenaKernAktivFuer(gameState, disziplinId)`, nie `process.env`. Rückweg `OLY_ARENA_KERN=alt`, Notbremse `=alt-sofort`, zusätzlich je Disziplin abschaltbar über die Liste im Stempel.
- **Neue Formate** (Strongman-Schicht, Tafel, Höllenschärfe, Bühnen-Battle, Eis-Duell, Lebendschach, Tandem, Intervallstart, Team-Zug, Planke, Streetball, Gefahren-Arena, Capture the Flag, Duell um einen Punkt, Gruben-Duell, K.-o.-Parcours, Freie Staffel, Lead): je ein Eintrag in `FORMAT_VARIANTEN` mit eigenem Rückweg-Schalter, Stempel und Schutzsumme, wie es die Regel verlangt. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihre Regel.
- **Die Bühne (D1) braucht keinen Stempel**, sie ist reine Anzeige. Ein QA-Schalter (`kernAnsicht("flach")`, gibt es seit B1) bleibt für die Gegenprobe.
- **Der Schaufenster-Testweg** ist kein Stempel und keine Regel, sondern ein QA-Einstieg ohne Spielstand.
- Anlegen neuer Regeln nur mit `node scripts/neue-regel.mjs`.

### 7.4 Fingerabdruck

- D1, D3, D5 dürfen den Fingerabdruck nicht bewegen. Neue Zustände liegen in WeakMaps bzw. modulweiten Listen, nie an Spieler- oder Läuferobjekten. Anzeige und Kommentar ziehen aus eigenen Zufallsströmen.
- D2 und D4 fügen **neue Zeilen** für die Kern-Fassung hinzu (`<disziplin>@kern`, je Variante). Die alten Zeilen bleiben unverändert, solange der Stempel aus ist. Im PR stehen die neuen Zeilen; geschrieben wird mit `--soll-schreiben`.
- Jede Engine-Änderung ändert den Motor-Hash; ein vor dem Deploy gerechneter Vorlauf wird neu gerechnet. Das ist kein Wertungsbefund.
- Engine nie direkt bearbeiten: Module unter `arena-engine/`, dann `node scripts/engine-zusammensetzen.mjs`.
- Wenn eine alte Fassung nach dem End-Balancing wegfällt, verschwinden ihre Zeilen in einem eigenen PR, der nur das tut.

### 7.5 Mehrspieler

Nichts in diesem Konzept nimmt ein Team oder einen Benutzer an. Heim und Gast kommen aus der Begegnung, Besitz aus `ownerId`, das aktive Team aus `activeManagerTeamId`. Eingriffe, freie Kamera und Mitschauen sind je Manager getrennt (Kern-Konzept Abschnitt 5). Die Bandenwerbung zeigt die Sponsoren des Heimteams der Begegnung, gleich wem es gehört.

## 8. Mockup

`public/mockups/iso-alle-20-12-12.html` (als Datei öffnen, kein Server nötig). **Das Mockup ist interaktiv und bewegt sich:**

- **Welten größer als der Schirm** (dritte Fassung): Takeshi (150 × 14 Kacheln, drei Wellen, Stationen hintereinander), Zeitfahren (64 × 44 mit Hochebene, Mittelstufe, Rampen, Schlucht und Brücke; zwei Etappen umschaltbar), Staffel (100 × 56), dazu Spurt (60 lang), Battlefield (60 × 36), Climbing (Wand 34 hoch), I-Spy (zwei Räume). TDM ist das Arena-Gegenbeispiel.
- **Laufende Regie-Kamera:** fährt mit, schneidet zwischen Ausschnitten, springt in ganzen Zoomstufen näher, zeigt ein kleines Fenster für den zweiten Brennpunkt. Das Regie-Feld nennt Einstellung, Grund und kündigt den nächsten Schnitt an. Arenen ohne eigene Regietabelle zoomen von selbst auf jeden Kontakt.
- **Karte** der ganzen Welt mit allen Figuren und dem Bildausschnitt, anklickbar (die Kamera springt dorthin). **Höhenprofil** beim Zeitfahren mit allen Läufern.
- **Pixelraster:** Die Welt wird im Raster der Figuren gezeichnet (ein Sprite-Bildpunkt = ein Rasterpunkt) und nur ganzzahlig vergrößert. Boden und Requisiten sind **Platzhalter im selben Raster**; der Endstil (Chibi, dreckig) kommt von PixelLab. Beschriftungen und Einblendungen liegen scharf darüber.

- **Übersicht:** alle 20 Disziplinen als Iso-Szene in einem Raster. Jede Karte hat einen **Abspielknopf**, „Alle abspielen“ startet alle 20. Klick auf die Karte öffnet die Einzelansicht.
- **Einzelansicht:** Die Szene **spielt von selbst** (Schleife von 8 Sekunden; Leertaste bzw. Knopf: Pause; Vorspulen 1-, 2-, 4-fach). Links die Liste nach Wellen, rechts der Steckbrief (Regel, was man sieht, Matrix-Kanäle, Kontakt, Varianten, Assets, Animationen, Kosten, Risiko). Nummern in der Szene verweisen auf „Was man sieht“.
- **Freie Kamera:** Klick auf eine Figur (oder eine Zeile im Turm): Die Kamera zoomt heran und **folgt** ihr, eine Fokuskarte zeigt Name, Team, Rolle, was sie gerade tut und warum. Klick ins Leere, Esc oder „Zurück zur Regie“ gibt die Kamera zurück.
- **Eingriffe** in TDM und Hockey: Zuruf, Taktik, Auswechseln, Auszeit. Sie **wirken sofort und sichtbar** (Entscheidung 9.5): Zeichen über den Figuren, ein Fragezeichen bei dem, der nicht zuhört, rotes Ziel beim Zuruf, die Formation verschiebt sich bei der Taktik, die Figur wird getauscht beim Auswechseln, das Spiel steht bei der Auszeit (einmal je Spiel). Jeder Eingriff nennt seinen Preis.
- **Ausgearbeitet** (mit Spielstand, Abstandszeile, klickbarem Turm, Kommentar, bei der Bahn die Streckenleiste): TDM, Hockey (Feldspiel), Spurt (Bahn), Fechten (Duell), Gewichtheben.
- **Echt:** die PixelLab-Figuren mit ihren vorhandenen Streifen für Laufen, Angriff, Treffer und Tod; nur Figuren aus der Schaufenster-Liste (echte Figur, acht Richtungen), keine Ersatzfiguren; Team-Logo; Sponsor-Wappen auf der Bande; Matrixgewichte; Kostenzahlen aus Abschnitt 5. Die Feldmaße im Steckbrief sind dieselben wie in Abschnitt 2.
- **Platzhalter aus Code:** Boden, Tribüne, alle Requisiten (Quader mit Beschriftung), Bälle, Schläger, alle Effekte. Genau diese Teile werden bestellt. Posen, für die es noch keine Animation gibt, sind aus Vorhandenem gestellt (Stufe 0 aus Abschnitt 4): Liegen ist das gekippte Treffer-Bild, Gleiten die geneigte Standfigur, die Pirouette schaltet Standrichtungen durch, Klettern nutzt den Lauf-Streifen in Rückenansicht.
- **Erfunden:** Spielstände, Uhren, Kommentarzeilen, Besetzungen, die Rolle je Figur. Kein Motor: Die Szenen sind gestellt, nichts wird gerechnet.
- URL-Schalter: `?d=<disziplin>` öffnet die Einzelansicht, `?hud=0` blendet die Einblendungen aus, `?t=<sekunden>` zeigt ein Standbild.

**Kontakt sichtbar je Disziplin** (was die Schleife zeigt):

| Nr. | Disziplin | Sichtbarer Kontakt bzw. was stattdessen passiert |
|---|---|---|
| 1 | TDM | Rempler mit Rückstoß und Sturz, Schlagabtausch, Stich von hinten, Tod, Respawn-Licht; Heilung, Zauberkreis mit Herauslaufen |
| 2 | Mini-DM | Schubser ins Stachelfeld (Stacheln fahren aus), Flammendüse löst bei Annäherung aus, Schlagabtausch |
| 3 | Battlefield | Zweikampf im Kreis mit Sturz; Ring füllt sich nur, wenn einer allein steht |
| 16 | Gewichtheben | Anrempeln unter Last: Stein fällt, Träger liegt; Tragen über die Hürde, Wuchten aufs Podest |
| 4 | Hockey | Bodycheck an die Bande mit Sturz; Schlägerei, Handschuhe auf dem Eis, Schiedsrichter trennt; Schuss aufs Tor |
| 5 | Football | Schieben an der Linie, Pass, Tackle mit Anlauf, Fänger am Boden |
| 6 | Basketball | Verteidiger prallt am Block ab und fällt, Ausboxen unter dem Korb, Passkette und Wurf |
| 7 | Spurt | Ellbogen von der Seite, gerissene Hürde bringt den Hintermann zu Fall |
| 8 | Takeshi | Stoß von der Brücke ins Wasser, Aufprall an der Mauer-Tür, Fegearm räumt ab; zweite Vierergruppe startet |
| 9 | Staffel | Übergabe im Lauf; dem Gegner wird der Stab aus der Hand geschlagen, er muss zurück |
| 10 | Climbing | Ziehen am Bein, Sturz ins Seil mit Pendeln, Stein trifft den Verfolger |
| 11 | Zeitfahren | Einholen in der Engstelle, der Langsame macht die Tür zu, der Schnelle strauchelt |
| 12 | Fechten | Stich mit Tod und Blut, Vorrücken, Sand in die Augen (Pfiff), Gegenstoß, Nächster kommt |
| 13 | Tennis | kein Körperkontakt über das Netz: Ballwechsel mit Schlägern, Schuss auf den Körper, geworfener Schläger, Verwarnung |
| 14 | Breaking | Kurbel an der Streckbank, Opfer zuckt, Blut; Kippstuhl ins Wasser; Aufgabe an der Glocke |
| 17 | Wettessen | Griff über den Tisch (Bissen geklaut), Tritt unter dem Tisch mit Pfiff, Würgen über dem Eimer; das Essen bewegt sich |
| 18 | Showcase | Sandsack fällt auf den Act, er spielt weiter; Gelb für den Saboteur; Tomate und Unterhosen fliegen; Gunst-Balken wandert |
| 19 | Eiskunstlauf | Sprung, dann Kufen-Attacke im Anlauf: Sturz und Rutschen, Pfiff; Pirouette; Laufspuren auf dem Eis |
| 20 | Speed-Schach | bewusst kein Körperkontakt: Figur schlägt Figur (Trümmer), Ablenken, vergessene Uhr läuft rot, Verwarnung |
| 15 | I-Spy | Tür eingetreten, Rempler an der Truhe mit Sturz, Fund aus der Hand gerissen; einer grübelt am Rätsel |

Sichtprüfung per Playwright (Mockup als Datei geöffnet, 1920×1080, Übersicht und Hockey zusätzlich 2560×1440), dritte Fassung: jede der 20 Szenen läuft von selbst; je Szene vier Aufnahmen im Verlauf (0,6 s, 2,8 s, 4,6 s, 6,9 s); Klick auf eine Figur (Kamera folgt, Fokuskarte), Esc und Klick ins Leere, Klick auf die Karte (Kamera springt), Etappenwechsel beim Zeitfahren, Turmzeile, vier Eingriffe in TDM und Hockey, Abspielknöpfe der Übersicht. Gemessen: kein Seitenscroll, kein Element außerhalb des Fensters, kein abgeschnittener Text, keine überlappenden Einblendungen, keine JS-Fehler. Angesehen habe ich die Verläufe von Takeshi, Zeitfahren (mit Talrunde) und Staffel, TDM und Mini-DM sowie die Übersicht bei 2560×1440.

Aufnahmen im Repo unter `docs/design/iso-alle-20-12-12/`: `welt-takeshi.jpg`, `welt-zeitfahren.jpg`, `welt-staffel.jpg` (je vier Zeitpunkte), `takeshis-castle-2.jpg`, `time-trial-3.jpg`, `time-trial-karte.jpg`, `staffel-2.jpg`, `tdm-2.jpg`, `tdm-eingriff-zuruf.jpg`, `hockey-2560.jpg`, `uebersicht-1920.jpg`, `uebersicht-2560.jpg`, dazu `verlauf-01.jpg` bis `verlauf-10.jpg` (alle 20 Szenen, je drei Zeitpunkte).

## 9. Offene Punkte außerhalb dieses Konzepts

- Speed-Schach: Feinkonzept für Zuggenerator und Bewertung (Abschnitt 2, Nr. 20), nach Chris' Antwort auf Freigabefrage 9.
- Dreck-System (Schiedsrichter-Charaktere mit Wirkung, Liga-Strafen, Doping, Bestechung): eigenes Konzept laut Bibel. Dieses Konzept stellt nur die Figuren und die Andockpunkte.
- Ton und Kommentar je neuer Ereignisart: Die Bibliothek braucht Zeilen für die neuen Formate (Tafel, Strongman, Lebendschach), für Derby, Revanche und Schlägerei. Auf die Formulierungen achten (Chris, 12.12.).
- Fundstelle zu Chris' früherer Beschreibung der Football-Gefahren-Arena in `docs/design` suchen (Interview Block 7, Nr. 7).
- Iso-Kachelpreis und Kachelbreite: klärt die Stilprobe.


## Nachtrag Chris 12.12.: Zeitfahren mit vielen Etappen-Typen

Chris will beim Zeitfahren „alles Mögliche“ an Etappen, jede mit eigenem Profil aus der Matrix in anderer Zusammensetzung, damit je Etappe andere Spieler gewinnen: Bergetappe (Alpe-d'Huez-Typ: Stamina, Power, Will), hügelige Etappe (Bergisches Land: wenige, kurze Anstiege, Rhythmus und Tempohärte), Wüstenstrecke (reine Ausdauer und Aushalten: Stamina, Health, Determination), Kopfsteinpflaster (Standfestigkeit und Stürze: Health, Dexterity, Power), Sprint- bzw. Flachetappe (Speed, Awareness, Positionskampf), klassisches Zeitfahren (gleichmäßiges Tempo: Speed, Intelligence, Stamina), dazu Küste und Stadt aus dem Konzept. Die Gewichte oben sind Richtung, keine Festlegung; die Profile werden beim Bau so gesetzt, dass der Satz die Matrixzeile trifft.
**Abnahme:** neue Regel in `docs/regeln/abnahme-arena.md` („Etappen- bzw. Strecken-Profile“): Pp-Abweichung über den Satz aller Etappen (gewichtet), rho je Etappe gegen deren Profil. Das Mockup zeigt vorerst Bergkurs und Talrunde; die übrigen Etappen sind Konzept.

## Nachtrag Chris 12.12. (abends): Umsetzung wie im Mockup, dazu prozedurale Welten

Chris hat das bewegte Mockup gesehen: „Das sieht schon mega gut aus.“ Besonders genannt hat er:
- Mini-DM mit der Falle, in die man die anderen schubst
- Battlefield, wo sich der Kreis füllt
- Hockey mit Bewegung und Prügelei
- Eiskunstlauf mit Kollisionen

**Vorgabe:** Umgesetzt wird so, wie es im Mockup aussieht. Dazu kommen **prozedural erzeugte Welten** mit fester Saat je Spiel, damit sich die Partien unterscheiden:
- **Zeitfahren:** Strecken aus Segmenten (flach, Anstieg, Abfahrt, Pflaster, Sand, Engstelle, Brücke) mit Landschafts-Deko je Typ, darunter Strand mit sichtbarem Meer, Berg, Wüste, Stadt und Hügel. Detailliert und hübsch, keine Kahlstrecke. Mini-Rundfahrt mit 3 Etappen und addierter Gesamtzeit.
- **Takeshi bzw. Hindernislauf:** Parcours aus einem Stationen-Baukasten (Wackelbrücke, Türenwand, Walze, Fegearm, Schlammgrube, Kletterwand …), Reihenfolge und Abstände je Spiel gezogen.
- **TDM:** verschiedene Arenen mit unterschiedlichen Requisiten bzw. Deckung (Säulen, Barrikaden, Trümmer, Fässer), je Spiel gezogen oder aus Bausteinen gelegt.
- **Mini-DM:** immer wieder andere Fallen (Stachelfeld, Flammendüse, Säge, Falltür, Kreatur), Auswahl und Lage je Spiel.

**Regeln für alle prozeduralen Welten:**
- Feste Saat aus dem Spiel, damit Server und Browser gleich rechnen (Bild = Wertung).
- Fairness-Prüfung der erzeugten Welt: Heim und Gast haben gleiche Wege und gleiche Fallen-Nähe.
- Abnahme über den Satz der möglichen Welten (Regel „Etappen-Profile“ in `docs/regeln/abnahme-arena.md` sinngemäß).
- Jede Variante ist ein `FORMAT_VARIANTEN`-Eintrag bzw. ein Stempel mit Rückweg.
- Assets für die Baukästen kommen in den gemeinsamen Katalog. Die Kosten wachsen mit der Zahl der Bausteine, nicht mit der Zahl der Welten.

**Erster Prüfstein:** das Zeitfahren (eigener Bau, 300 Generationen freigegeben). Danach werden die Kosten der übrigen Baukästen neu geschätzt.
