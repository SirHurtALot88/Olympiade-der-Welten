# Basketball spannend machen: drei Varianten (15.12.)

Mockup: `public/mockups/basketball-varianten-15-12.html` (Aufruf `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` für die ganze Halle). Standbilder: `/mnt/project-files/basketball-varianten/`.
Grundlage: `docs/design/disziplinen-spannung-15-12.md` (Abschnitte 5, 6, 8, Basketball-Zeile) und der Kontakt-Check in `docs/design/spiel-bibel.md`. Nur Mockup und Doku: keine Wertung, keine Matrix, keine neuen Posen.

## 1. Ausgangslage

Basketball steht heute auf Level 3: Zonen und Manndeckung, Spielzüge mit Taktik-Karte, Laufwege, Doppeln, Steals, Blocks, Fouls und Freiwürfe, Fastbreak, Wurfuhr, Puste, dazu das Format Dreier-Shootout (gezogen über `lib/resolve/format-varianten.ts`, unverändert). Das Geschehen ist gerechnet, das Bild ist alt und flach: Ausboxen und Blöcke sind Zahlen, kein Körper, Dreck hat kaum Folgen. Die Bibel verlangt als dritte Variante Streetball 1 gegen 1 (Solo). Basketball erbt später den TDM-Körper (Rempeln, Aufstellung nach Rolle). Diese Varianten zeigen, was man dort sehen soll. Die Dreier-Variante bleibt, wie sie ist, und ist hier nicht noch einmal gezeigt.

## 2. Gemeinsame Grundlage der drei Szenen

- Isometrisch, gemalter Hallenboden (Parkett, Linien, Zonen in Teamfarbe, Mittelkreis mit Wappen), zwei Körbe mit Brett, Ring und Netz, Bänke, Kampfgerichtstisch, Tribüne mit Publikum. Die Linien sind echte Spielfeldlinien (Dreierbogen, Zone, Freiwurflinie), keine Gitter-Optik.
- Gleiche Figuren wie im Rest der Reihe (Death Peaches gegen Stronghold Crusaders), Rollenkürzel über jedem Kopf, Schiedsrichter als Figur (außer im Käfig).
- Jede Szene dauert 26 s in Schleife, 3 Momente zum Anhaken, darunter der Vier-Minuten-Streifen (was ist neu, wo kann es kippen).
- Nichts ist gerechnet, alles gestellt. Gezeichnete Platzhalter: Korbanlage, Käfigzaun, Bänke, Wurf-Meter, Schub-Balken, Pass-Linien, Flamme, Groll-Faden, Blick-Linien, Puste-Balken. Vorhandene Bilder: Figuren, Parkett, Pflaster, Steinwand, Zuschauer, Ball, Wappen, Schiri.
- **KI dynamisch:** Im Anzeigefeld steht jede Wahl als „Neigung × Lage → Wahl“, zum Beispiel „Gast-HD hilfsbereit × Roll-Pass droht, Ecke weit → kommt nach innen“. Keine festen Quoten: dieselbe Neigung wählt in anderer Lage anders.
- **Kontakt nur bei Nähe:** Nachgemessen (Abstand der Figurenmitten in Feldeinheiten, 1 Einheit sind etwa 1,5 m): Block 0,62, Ausboxen 0,63, Foul auf den Arm 0,71 (A); Steal 0,45, Block von hinten 0,52, hartes Foul 0,35, Revanche-Block 0,60 (B); Ellbogen 0,61, Abklatschen 0,79 (C). Das Doppeln steht bei 1,0 auf beiden Seiten. Kein Kontakt zwischen Figuren, die mehr als eine Einheit trennt. Die Kamera zeigt Akteur und Ziel immer zusammen, bevor der Kontakt passiert.
- **Bild = Wertung (auf dem Papier):** Jeder Moment zeigt, welcher Wert ihn trägt (Awareness für Steal und Hilfe, Power fürs Ausboxen, Spirit und Intelligence für die Passkette, Torment für das harte Foul, Stamina fürs Durchhalten). Die Matrix bleibt unangetastet.

## 3. Die drei Varianten

### A · Spielzug-Duell (das normale Spiel mit sichtbaren Entscheidungen, 5 gegen 5)

Vor dem Angriff wählt der Floor General den Spielzug, die Abwehr ihre Antwort. Man sieht die Wege: wer den Block setzt, wer hilft, wer dafür offen bleibt.

1. **Pick-and-Roll: Block, Hilfe, offene Ecke.** Die Center setzt den Block, die Verteidigerin des Floor Generals prallt ab. Der gegnerische Center tritt heraus, die Hilfsverteidigerin kommt nach innen, die Eckenverteidigerin sackt mit. Drei Pass-Linien (Roll gedeckt, Ecke offen, selbst), die gewählte leuchtet gelb. Der Dreier ist unbedrängt, das Wurf-Meter zeigt die Güte.
2. **Ausboxen unter dem Korb.** Der Wurf springt vom Ring. Beide Center boxen aus, der Schub-Balken zeigt, wer wen verdrängt. Heim gewinnt den Rebound, springt, legt nach, die Hilfsverteidigerin schlägt auf den Arm: Pfiff, der Korb zählt, ein Freiwurf folgt.
3. **Foul Nummer fünf, Freiwurf zum Ausgleich.** Die Hilfsverteidigerin ist ausgeschlossen, eine frische Spielerin kommt. Am Wurf-Meter entscheiden die Nerven über den Ausgleich.

Spannung über vier Minuten: Wege lesen, Foul-Belastung wächst (wer vier hat, spielt weicher), Rebounds, Freiwurf-Nerven, Schlussminute.
Preis: keine neue Pose.

### B · Heißer Lauf (Hitze, Groll und Körper, 4 gegen 4)

Das Spiel erzählt von Läufen und offenen Rechnungen. Die Hitze steht als Zeichen über dem Kopf, die Folgen sieht man am Körper.

1. **Steal, Fastbreak, Block von hinten.** Griff in den Dribbel, Sprint zum Korb, die Beraubte holt im Sprung auf und blockt den Dunk von hinten. Der Lauf ist gestoppt.
2. **Hartes Foul, Verletzung, Revanche.** Flagrantes Foul auf den Floor General (Knöchel, raus, Ersatz kommt). Ein roter Groll-Faden verbindet die Kollegin mit dem Täter. Sie nimmt ihn mit einem harten Block mit, ein Mitspieler ist frei zum Korb.
3. **Heiß, gedoppelt, freie Ecke.** Die Heißeste trägt die Flamme, zwei Verteidigerinnen doppeln sie, sie spielt ab auf den, der frei ist, Dreier mit der Sirene, 81 : 80.

Spannung über vier Minuten: Läufe bilden sich, Härte nimmt zu, Verletzung und Rache, Doppeln gegen heiße Schützen, Schlussminute.
Preis: keine neue Pose (Sprint, Sprung als Höhe, Angriffspose für Block, Schlag und Dunk). Später mit Freigabe: Dunk-, Block-, Hinfall- und Jubelpose.

### C · Käfig-Streetball (Solo-Variante der Bibel, 1 gegen 1, der Rest am Zaun)

Käfig, ein Korb, bis sieben Punkte, Gewinner bleibt, Verlierer geht, der Nächste vom anderen Team kommt. Der Sieg zählt für die Einzelwertung und für die Mannschaft. Keine Schiedsrichterin: Fouls ruft man selbst.

1. **Finte, Verteidigerin springt, Durchbruch.** Die Verteidigerin ist gierig (Neigung) und greift nach dem Ball. Der Angreifer täuscht den Wurf an, sie springt, er geht vorbei und legt ab. Die Lesart steht auf der Tafel.
2. **Ellbogen ohne Schiri, der Zaun entscheidet.** Die Angreiferin postiert und schlägt den Ellbogen in die Rippen. Er ruft Foul, sie bestreitet es. Die vier am Zaun schauen hin (goldene Blick-Linien), drei von vier haben es gesehen, der Ball wechselt.
3. **Müde, Tausch am Zaun, Spielpunkt.** Der Puste-Balken des Angreifers ist leer. Er klatscht seinen frischen Kollegen ein, der übernimmt und dunkt über die erschöpfte Verteidigerin zum 7 : 6.

Spannung über vier Minuten: die ersten Duelle lesen, die Müden werden ausgetauscht, der Zaun wird zum Mitspieler, der Letzte gegen den Letzten entscheidet die Mannschaftswertung.
Preis: keine neue Pose (Finte als kleiner Hüpfer, Ellbogen und Abklatschen mit der Angriffspose). Später mit Freigabe: Finten-, Dunk-, Hinfall- und Abklatsch-Pose.

## 4. Kontakt-Check (grob, ✓ gezeigt, ~ teilweise)

| Frage | A | B | C |
|---|---|---|---|
| 1 Bild = Wertung | ✓ | ✓ | ✓ |
| 2 Kontakt bei Nähe | ✓ Block, Ausboxen, Foul | ✓ Steal, Block, Foul, Revanche | ✓ Ellbogen, Abklatschen, Dunk |
| 3 Rollen sichtbar | ✓ FG, PE, RP, HD, C | ✓ | ~ nur zwei im Duell, der Rest am Zaun |
| 4 Persönlichkeit sichtbar | ✓ hilfsbereit, kopfstark | ✓ nachtragend, mannschaftsdienlich | ✓ gierig, dreckig, Schlitzohr |
| 5 Dreck mit Folgen | ✓ Foul 5, Foul-Out, Freiwurf | ✓ flagrant, Verletzung, Wechsel | ✓ Ellbogen, Zeugen, Ballwechsel |
| 6 Spannung, Comebacks | ~ Ausgleich | ✓ Sirenen-Dreier | ✓ Spielpunkt 6 : 6 |
| 7 Dauer 3 bis 5 Minuten | ✓ | ✓ | ✓ (Duell nach Duell) |
| 8 Varianten | ✓ | ✓ | ✓ Solo-Variante der Bibel |
| 9 Mehrere Wege | ✓ Passkette, Ausboxen, Hilfe | ✓ Tempo, Härte, Doppeln | ✓ Finte, Körper, Ausdauer |

Rein auf dem Papier, nichts gerechnet: Bild = Wertung wird erst beim Bau eines gewählten Entwurfs geprüft.

## 4a. Spielerzahl 2 bis 6 (Chris-Regel 15.12.)

- **A** zeigt 5 gegen 5. Mit weniger Spielern fallen die Rollen mit der kleinsten Wirkung zuerst weg: erst der Center-Ersatz und die Wing-Verteidigerin, dann die Help-Defense-Rolle. Bei 2 gegen 2 bleiben Floor General und Center gegen Verteidiger: Pick-and-Roll (A1), Ausboxen (A2) und Freiwurf (A3) funktionieren weiter, die Hilfe von der schwachen Seite fehlt, dafür bleibt die Entscheidung Roll oder Wurf. Foul-Out und Ersatz brauchen eine Bank, bei 2 bis 3 gibt es nur Pfiff und Freiwurf.
- **B** zeigt 4 gegen 4. Steal, Fastbreak und Block (B1) laufen schon bei 2 gegen 2. Das Doppeln (B3) braucht mindestens 3 gegen 3, bei 2 gegen 2 wird die Heiße einfach enger gedeckt und wirft schwerer. Verletzung und Revanche (B2) gehen mit 2, der Ersatz kommt von der Bank, sonst fehlt die Spielerin ganz (sie bleibt weg wie heute bei Verletzten).
- **C** ist von Natur aus 1 gegen 1, ganz unabhängig von der Mannschaftsgröße. Mit 2 Spielern je Team steht ein Wartender am Zaun (zwei Zeugen, Entscheidung 2 : 2 geht an den Foulenden zurück), mit 6 bis zu fünf. Die Mannschaftswertung wächst mit der Zahl der Duelle.

## 5. Empfehlung

**A als Grundlage, aus B die Hitze (Flamme, Doppeln, Revanche) als zweite Schicht obendrauf, C als echte dritte Variante Streetball.** Begründung: A löst das Hauptproblem (Entscheidungen und Körper sichtbar) und erbt den TDM-Körper am saubersten, Block, Ausboxen und Foul sind dort ohnehin Pflicht. B ist die Stimmungs-Schicht und macht aus Läufen Geschichten, das meiste davon ist Anzeige und KI-Neigung, wenig Neubau. C ist von der Bibel verlangt, braucht aber als einzige Variante einen eigenen Ort (Käfig), eine eigene Wertung (bis 7) und die Zaun-Regel für Fouls.

## 6. Offene Fragen an Chris

1. **Käfig ohne Schiedsrichter:** Gefällt dir, dass die Zuschauer am Zaun über Fouls abstimmen, oder soll im Käfig doch ein Schiri-Kampfrichter stehen?
2. **Hitze und Groll:** Sollen Flamme (On Fire) und Groll-Faden echte Spielwerte sein (Schütze wird gedoppelt, Revanche-Block nimmt Form mit), oder reine Anzeige?
3. **Posen:** Dürfen Wurf, Block, Dunk, Hinfallen und Abklatschen später mit Kostenschätzung vorgeschlagen werden (Stufe 2), oder bleibt es bei den vorhandenen Posen?

## 6a. Chris' Entscheidungen (15.12. 13:24)

- **Formate:** das normale Spiel und das 3P-Shootout bleiben beide, Chris findet beides gut. Das 1v1 gibt es gern im Käfig, mit Zuschauern, die entscheiden (Zaun-Zeugen statt Schiri: Frage 1 mit ja beantwortet).
- **A und B sind Spielzüge für das normale Spiel**, keine eigenen Spielarten. Sie werden ins normale Spiel eingebaut (Pick-and-Roll, Ausboxen, Steal und Fastbreak, Doppeln, Revanche).
- **On Fire wirkt spielerisch:** ein Spieler in der Flamme performt wirklich besser, nicht nur in der Anzeige (Frage 2 mit ja beantwortet). Die genauen Werte legt der Bau-Auftrag fest, mit Stempel und Abnahme.
- **Hallenboden:** statt der Teamnamen später die echten Logos des Heimteams. Mockup bleibt unverändert.
- **Posen** (Wurf, Block, Dunk, Hinfall, Abklatschen) dürfen aufgenommen werden (Frage 3 mit ja beantwortet). Umfang und Kosten kommen vorab als Vorschlag.
- Kein Umbau des Mockups, kein Bau; die Verfeinerung plant der Koordinator zentral.

## 7. Technik und Aufnahme

- Kern aus dem Football-Mockup (PR #2312) und davor aus dem Fechten-Mockup (PR #2309) übernommen, Canvas-Iso HALB=24. Alles in einer Datei, Daten als Drehbuch (Zeitmarken je Figur, Ball, Linien, Effekte). Neu: Hallen- und Käfigboden mit gemalten Linien, Korbanlage in zwei Schichten (Pfosten und Brett hinter dem Ball, Ring vorn und Netz davor), Käfigzaun, Wurf-Meter, Flamme, Groll-Faden, Blick-Linien, Puste-Balken.
- Aufnahme: Playwright, Seite über einen kleinen Webserver aus `public/` bedienen, `?v=A&t=5.6&pause=1`, 1920×1080. Kontaktabstände: `fpos(S.F[a],t)` im Seitenkontext auslesen. Seitenläufer: alle Bilder alle 0,25 s durchgezeichnet, keine Skriptfehler.
- Figuren mit allen 15 Bildern (walk, angriff, treffer in fünf Richtungen): sir-percival, ithuriel, drop-dead, ronin, ironhoof, camille (Heim) und yukine, suzuna, devlish, rahel, brontar, devastator (Gast). Der Schiri hat nur Stehen und Pfeifen.
- Korb: Die vorhandenen `korb_*`-Bilder (Pfosten und Brett hinter, Ring und Netz vor dem Ball) sind nicht benutzt. Aus ihren Maßen läge der Ring im Bild etwa auf Kopfhöhe der Figuren (nur gerechnet, nicht im Bild ausprobiert). Deshalb ist die Korbanlage hier gezeichnet (Pfosten, Brett, Ring, Netz). Ein PixelLab-Korb im richtigen Maßstab wäre eine freie Bestellung (Requisit), sobald die Richtung steht.
- Boden-Falle: Im Käfig ist der Spielfeldboden Asphalt (gemalt), nicht das Pflaster daneben, sonst verschwindet das Spielfeld im Rest.

## 8. Verbrauch (Selbstschätzung, bekanntlich zu niedrig)

Grob 9 Mio. Tokens, 100 % Sonnet, keine Subagenten.
