# Hockey spannend machen: drei Varianten (15.12., Stand nach Chris' Rückmeldung)

Mockup: `public/mockups/hockey-varianten-15-12.html` (Aufruf `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` für die ganze Halle). Standbilder: `/mnt/project-files/hockey-varianten/`.
Grundlage: `docs/design/disziplinen-spannung-15-12.md` (Abschnitte 5, 6, 8), Vorlage `docs/design/football-varianten-15-12.md` und der Kontakt-Check in `docs/design/spiel-bibel.md`. Nur Mockup und Doku: keine Wertung, keine Matrix, keine neuen Posen.

## 1. Ausgangslage

Hockey steht auf Level 3 und ist im Bild alt und flach. Gerechnet wird schon viel (Engine `arena-engine/31-04…`, `31-07…`): drei Drittel zu je 80 s (zusammen 240 s), Rollen Scorer, Playmaker und Defensive, Bandenduell, Bodycheck, Torwart-Güte, kleine Strafe mit 2 Minuten, die als 8 s Spielzeit laufen, mindestens drei Feldspieler auf dem Eis, Endphase mit Torwart raus, Shootout. Man sieht davon wenig: keine Wahl, keine Strafbank, keine Folgen. Hockey erbt später den TDM-Körper (Rempeln, Aufstehen, Treffer mit Wucht).

## 2. Gemeinsame Grundlage der drei Szenen

- Isometrische Halle: gemalte Eisfläche mit roter Mittellinie, blauen Linien, Anspielkreisen und Torraum, Bande mit Plexiglas, Tore mit Netz, Tribüne mit Publikum, Bänke und Strafbank (vorhandene Bilder, Puck und Strafbank aus `public/sprites/arena/hockey/`). Keine Gitter-Optik.
- Besetzung 6 gegen 6 (Torwart plus fünf Feldspieler): Heim D-P (orange) Sir Percival (Center), Ronin, Ithuriel (Flügel), Drop Dead, Ironhoof (Verteidiger), Buttercup (Torwart); Gast S-C (blau) Yukine (Center), Suzuna, Devlish (Flügel), Brontar, Devastator (Verteidiger), Rahel (Torwart). Ersatzspieler Camille, Trainer und Schiedsrichter stehen am Rand.
- Jede Szene dauert 26 Sekunden in der Schleife, hat drei nummerierte Momente (Haken „nehme ich mit“), einen Vier-Minuten-Streifen und ein HUD mit Zeit, Stand, Rollen und der Wahl-Zeile „Neigung × Lage → Wahl“. Gestellte Szenen, nichts gerechnet: Die KI wählt nach Neigung und Lage, nie nach festen Quoten.
- Alle Aktionen mit Wirkung haben Täter und Ziel im Bild, die Kamera hält kurz drauf. Kontakte nur bei echter Nähe (alle ≲ 1 Feldeinheit, Check etwa 0,8, Faustkampf etwa 0,5).

## 3. Die drei Varianten

### A · Linien lesen (das normale Spiel mit sichtbaren Entscheidungen)
Sechs gegen sechs, jeder mit Rolle. Der Puckführer wählt Schuss oder Pass (Zielstriche auf Torwart und Passweg), Verteidiger wählen Passweg, Check oder Block, wer müde ist, wird gewechselt.
1. **Zwei gegen eins: Pass statt Schuss.** Torwart deckt den kurzen Pfosten, Verteidiger im Passweg, Pass auf den Flügel, Direktschuss, Tor (2 : 2).
2. **Check an die Bande.** Der Scorer setzt in der Ecke nach, echter Aufprall, Eisspray, Puck frei, Gegenzug endet an der Torwarthand.
3. **Frischer Läufer: Wechsel und Konter.** Der Center hat 14 % Puste und fährt zur Bank, Camille springt über die Bande, holt den Abpraller, weiter Pass, Alleingang, Tor (3 : 2).
Preis: keine neue Pose; neu gezeichnet Zielstriche, Eisspray, Torlicht, Bank mit Ersatzleuten.

### B · Strafschießen (Chris' Wahl, neu gebaut)
Das ganze Spiel als Strafschießen (die Engine kennt es schon, hier als Format): fünf Schützen je Team, einer allein gegen den Torwart. Der Schütze wählt Finte, Direktschuss oder Umlaufen, der Torwart Ecke, Rausgehen oder Pokecheck. Gleichstand: Sudden Death. Die wartenden Spieler stehen in einer Reihe an der Bande.
1. **Finte: der Torwart fällt drauf rein.** Runde 1, der Heim-Center täuscht nach rechts, der Gast-Torwart geht mit, Tor, 1 : 0.
2. **Parade: der Torwart liest die Ecke.** Runde 3, der Gast-Flügel ist ungeduldig und schießt früh, der Heim-Torwart geht entgegen und lenkt ab, es bleibt 2 : 1.
3. **Sudden Death: Pokecheck und Nachschuss.** 3 : 3, der Gast-Torwart fährt raus und haut nach dem Puck (Abstand etwa 1,1), der Schütze holt sich den Puck und schiebt ihn ins leere Tor, 4 : 3.
Preis: keine neue Pose; neu Rundenanzeige, Torlicht, Funken. Später mit Freigabe: Schusspose, Hechtsprung des Torwarts.

### C · Groll und Strafbank (Alternative zum Schießen: Dreck mit Folgen, Faustkampf bestätigt)
1. **Stockschlag und Pfiff.** Der Gast-Flügel (Groll 8 von 10) schlägt dem Center auf die Hand, Pfiff, 2 Minuten (8 s Spielzeit) auf die Strafbank, Zähler läuft.
2. **Überzahl: das Karussell.** Fünf gegen vier, der Puck wandert um den Gast-Dreieck-Block, ein Verteidiger wirft sich in den Schuss und ist verletzt (humpelt zur Bank), der Torwart hält den nächsten Schuss.
3. **Handschuhe fallen.** Der Gefoulte (nachtragend) sucht seinen Täter, Handschuhe, drei Schläge, Power und Health entscheiden, der Schiri trennt, beide je 5 Minuten auf die Strafbank, Gast spielt mit einem Verteidiger weniger.
Dies ist die frühere Variante B aus dem ersten Entwurf, jetzt als C. Der Faustkampf ist von Chris bestätigt. Preis: keine neue Pose; neu Strafzähler, Handschuhe auf dem Eis, Blut, Pfiff. Später mit Freigabe: Prügel-Posen, Niederschlag.


## 4. Kontakt-Check (grob, ✓ gezeigt, ~ teilweise)

| Frage | A | B Strafschießen | C Groll und Strafbank |
|---|---|---|---|
| 1 Bild = Wertung | ✓ | ✓ | ✓ |
| 2 Kontakt bei Nähe | ✓ Check | ~ Pokecheck, sonst Duell auf Abstand | ✓ Schlag, Block, Faust |
| 3 Rollen sichtbar | ✓ | ✓ Schütze, Torwart | ✓ |
| 4 Persönlichkeit sichtbar | ✓ Neigung im HUD | ✓ ungeduldig, mutig | ✓ Groll |
| 5 Dreck mit Folgen | ~ Check ohne Strafe | ~ nur Pokecheck | ✓ Strafbank, Verletzung |
| 6 Spannung, Comebacks | ~ | ✓ Sudden Death | ✓ |
| 7 Dauer 3 bis 5 Minuten | ✓ | ~ eher 3 Minuten, mit Runden-Pausen | ✓ |
| 8 Varianten | ✓ | ✓ | ✓ |
| 9 Mehrere Wege | ✓ Schuss, Pass, Konter | ✓ Finte, Schuss, Umlaufen, Pokecheck | ✓ Überzahl, Block, Rache |

Rein auf dem Papier, nichts gerechnet: Bild = Wertung wird erst beim Bau eines gewählten Entwurfs geprüft.

## 4a. Spielerzahl 2 bis 6 (Chris-Regel 15.12.)

Die Szenen zeigen 6 gegen 6 (Torwart plus fünf). Die Engine kennt es schon: **Torwart ab 3 Spielern je Seite**, bei **2 gegen 2 kein Torwart** und dann genau ein Offensiver und ein Defensiver. Rollen fallen von der kleinsten Wirkung her weg: erst zweiter Verteidiger und zweiter Flügel, dann der Ersatzspieler (Wechsel A3) und der Trainer.
- 6: Torwart, Center, zwei Flügel, zwei Verteidiger (wie gezeigt).
- 5 und 4: ein Flügel bzw. ein Verteidiger weniger; Pass-Wahl (A1), Check (A2), Stockschlag (C1) und Faustkampf (C3) laufen unverändert.
- 3: Torwart, ein Offensiver, ein Defensiver. Check, Wechsel und Faustkampf gehen. Das Strafschießen (B) braucht einen Torwart, also ab 3 (bei 2 gegen 2 hält der Verteidiger).
- 2: kein Torwart. In A gibt es keinen Pass (nur ein Offensiver): die Wahl heißt Schuss, Check oder Ausweichen; C1 (Stockschlag) und C3 (Faustkampf) gehen weiter. **Strafbank** gibt es nur, solange mindestens drei Feldspieler übrig bleiben (Engine: `HK_STRAFE_MIN_FELD=3`); bei zwei bis drei Feldspielern ersetzt ein Freischuss die Strafe. Das ist als offene Baufrage vermerkt.
- Strafschießen (B): jedes Team nennt so viele Schützen, wie es Feldspieler hat (höchstens fünf); bei 2 gegen 2 hält der Verteidiger das Tor, weil es dort keinen Torwart gibt. Jeder Schütze schießt einmal, danach Sudden Death.
- Der Wechsel (A3) nutzt Kaderspieler außerhalb der Slots; ob die Engine das heute so zählt, ist beim Bau zu prüfen.

## 5. Entscheidung von Chris (15.12.)

- **A** normales Hockey, Grundlage.
- **C (Groll, Strafbank, Überzahl, Faustkampf, Verletzung) kommt in A hinein.** Chris (12:27): „C nehmen wir auch im Spiel mit auf (A)“. Im Mockup zeigt Reiter C diese Zutaten; beim Bau sind sie Teil des normalen Spiels, kein eigenes Format. Faustkampf gibt es im Hockey (Chris, 12:17).
- **B Strafschießen wird ein eigenes Spiel (eigene Disziplin), nicht das Ende von A.** Chris (12:27): „ein Spieler X hat Versuche zu scoren“. Das Mockup-Reiter B zeigt die Szenen (Finte, Parade, Sudden Death mit Pokecheck); Anzahl der Versuche je Spieler (X), Reihenfolge und Wertung sind noch nicht festgelegt.
- Die frühere Schlussminute (Auszeit, leeres Tor) ist nicht mehr im Mockup (im ersten Stand dieses PR nachzusehen) und als Zutat für A offen.
- Posen (Schuss, Parade, Niederschlag) dürfen später vorgeschlagen werden; vorher läuft ein großer Lauf, der sammelt, welche Animationen für Synergien gebraucht werden.

## 5a. Strafschießen als eigenes Spiel: Torwart-Slot und Schusszahl (Chris, 15.12. 14:25)

- **Im Tor steht immer einer der Spieler des Teams, dafür gibt es einen eigenen Slot** (Chris). Die übrigen Slots sind Schützen. Bei 2 bis 6 Spielern je Team: 1 Torwart plus 1 bis 5 Schützen (bei 2 Spielern also 1 Schütze und 1 Torwart).
- **Regel von Chris (14:25): jeder Schütze hat höchstens 10 Schüsse und 30 Sekunden Zeit.** Er muss sich den Puck jedes Mal selbst holen (er liegt nach dem Schuss oder der Parade irgendwo, oft weiter weg) und darf dabei Richtung Tor laufen und im Laufen schießen. Das macht die Wege zum Spiel: wer nah am Tor bleibt, schießt oft, wird aber leichter gelesen; wer weit ausholt, verliert Zeit. Hier ist nicht mehr ein Schuss je Runde, sondern ein Zeitfenster mit Puck-Jagd.
- **Entschieden (Chris, 15.12. 15:18): beide Teams schießen gleichzeitig, jeweils auf eine Seite des Feldes** (zwei Tore, zwei Torwarte, je ein Team pro Hälfte). Zeit: 30 s je Schütze, bei 1 bis 5 Schützen je Team 30 s bis 2,5 Minuten plus Ansage und Wertung, also im Rahmen von 3 bis 5 Minuten. Nichts gemessen, Schätzung.
- **Gleichstand (Vorschlag des Koordinators, von Chris noch nicht bestätigt): Sudden Death mit je einem Schuss**, bis ein Team trifft und das andere nicht.
- Das Mockup (Reiter B) zeigt noch den alten Stand mit einem Schuss je Runde, abwechselnd; es wird nicht umgebaut, die Doku gilt.
- Der Slot „Torwart“ braucht eine Eignungsprüfung gegen die Matrix (nicht anfassen, Override auf tieferer Ebene); beim Bau zu klären.

## 6. Offene Fragen an Chris

1. Passt Sudden Death mit je einem Schuss bei Gleichstand?
2. Auszeit und leeres Tor aus der früheren Schlussminute: als Zutat für A mitnehmen?

## 7. Technik und Aufnahme

- Kern aus dem Football-Mockup (PR #2312), Canvas-Iso HALB=24. Alles in einer Datei, Daten als Drehbuch (Zeitmarken je Figur, Puck, Linien, Effekte). Eisfläche aus `public/sprites/kulissen/hockey/eis.jpg` (zugeschnitten) mit gezeichneten Linien.
- Aufnahme: Playwright, Seite über `python3 -m http.server` aus `public/` bedienen, `?v=A&t=7.4&pause=1`, 1920×1080. Kontakt-Abstände aus `fpos(S.F[a],t)` im Seitenkontext.
- Fallen: Nur Figuren mit allen 15 Bildern (walk, angriff, treffer in fünf Richtungen) einsetzen. Die Wege laufen mit Glättung je Strecke, die Spitzengeschwindigkeit ist etwa das 1,5-fache des Schnitts; Laufwege im Mockup deshalb nach Abständen prüfen (kreuzende Wege, über 6 Einheiten je Sekunde).

## 8. Verbrauch (Selbstschätzung, bekanntlich zu niedrig)

Grob 6 Mio. Tokens, 100 % Sonnet, keine Subagenten.
