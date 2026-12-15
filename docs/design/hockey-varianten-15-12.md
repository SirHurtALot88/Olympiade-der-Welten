# Hockey spannend machen: drei Varianten (15.12.)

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

### B · Groll und Strafbank (Dreck mit Folgen)
1. **Stockschlag und Pfiff.** Der Gast-Flügel (Groll 8 von 10) schlägt dem Center auf die Hand, Pfiff, 2 Minuten (8 s Spielzeit) auf die Strafbank, Zähler läuft.
2. **Überzahl: das Karussell.** Fünf gegen vier, der Puck wandert um den Gast-Dreieck-Block, ein Verteidiger wirft sich in den Schuss und ist verletzt (humpelt zur Bank), der Torwart hält den nächsten Schuss.
3. **Handschuhe fallen.** Der Gefoulte (nachtragend) sucht seinen Täter, Handschuhe, drei Schläge, Power und Health entscheiden, der Schiri trennt, beide je 5 Minuten auf die Strafbank, Gast spielt mit einem Verteidiger weniger.
Preis: keine neue Pose; neu Strafzähler, Handschuhe auf dem Eis, Blut, Pfiff. Später mit Freigabe: Prügel-Posen, Niederschlag.

### C · Schlussminute (Uhr, leeres Tor, Ausgleich)
Heim liegt 2 : 3 zurück, 62 Sekunden.
1. **Auszeit: Torwart raus.** Das Spiel steht, der Trainer malt auf die Tafel, der Torwart geht, ein sechster Feldspieler springt aufs Eis.
2. **Der Befreiungsschlag aufs leere Tor.** Ein Pass wird abgefangen, der Puck fliegt über das ganze Eis aufs leere Tor, der Heim-Verteidiger jagt zurück und fegt ihn von der Linie, der Gegenspieler kommt zu spät.
3. **Ausgleich in der letzten Sekunde.** Wand aus fünf Gast-Spielern, Schuss geblockt, Schuss über den Riegel gehalten, Abpraller zum freien Flügel, Tor, Sirene, 3 : 3.
Preis: keine neue Pose; neu Taktiktafel, Torlicht, Sirene.

## 4. Kontakt-Check (grob, ✓ gezeigt, ~ teilweise)

| Frage | A | B | C |
|---|---|---|---|
| 1 Bild = Wertung | ✓ | ✓ | ✓ |
| 2 Kontakt bei Nähe | ✓ Check | ✓ Schlag, Block, Faust | ~ Block, Sweep |
| 3 Rollen sichtbar | ✓ | ✓ | ✓ |
| 4 Persönlichkeit sichtbar | ✓ Neigung im HUD | ✓ Groll | ✓ Mut des Trainers |
| 5 Dreck mit Folgen | ~ Check ohne Strafe | ✓ Strafbank, Verletzung | ~ keine Strafe |
| 6 Spannung, Comebacks | ~ | ✓ | ✓ |
| 7 Dauer 3 bis 5 Minuten | ✓ | ✓ | ✓ |
| 8 Varianten | ✓ | ✓ | ✓ |
| 9 Mehrere Wege | ✓ Schuss, Pass, Konter | ✓ Überzahl, Block, Rache | ✓ Schuss, Befreiung, Wand |

Rein auf dem Papier, nichts gerechnet: Bild = Wertung wird erst beim Bau eines gewählten Entwurfs geprüft.

## 4a. Spielerzahl 2 bis 6 (Chris-Regel 15.12.)

Die Szenen zeigen 6 gegen 6 (Torwart plus fünf). Die Engine kennt es schon: **Torwart ab 3 Spielern je Seite**, bei **2 gegen 2 kein Torwart** und dann genau ein Offensiver und ein Defensiver. Rollen fallen von der kleinsten Wirkung her weg: erst zweiter Verteidiger und zweiter Flügel, dann der Ersatzspieler (Wechsel A3) und der Trainer.
- 6: Torwart, Center, zwei Flügel, zwei Verteidiger (wie gezeigt).
- 5 und 4: ein Flügel bzw. ein Verteidiger weniger; Pass-Wahl (A1), Check (A2), Stockschlag (B1) und Faustkampf (B3) laufen unverändert.
- 3: Torwart, ein Offensiver, ein Defensiver. Check, Wechsel und Faustkampf gehen. Auszeit und leeres Tor (C1, C2) gehen nur mit Torwart, also ab 3.
- 2: kein Torwart. In A gibt es keinen Pass (nur ein Offensiver): die Wahl heißt Schuss, Check oder Ausweichen; B3 (Faustkampf) und B1 gehen weiter, C entfällt, weil es kein leeres Tor gibt. **Strafbank** gibt es nur, solange mindestens drei Feldspieler übrig bleiben (Engine: `HK_STRAFE_MIN_FELD=3`); bei zwei bis drei Feldspielern ersetzt ein Freischuss die Strafe. Das ist als offene Baufrage vermerkt.
- Der Wechsel (A3) nutzt Kaderspieler außerhalb der Slots; ob die Engine das heute so zählt, ist beim Bau zu prüfen.

## 5. Empfehlung

**A als Grundlage, dazu aus B Strafbank, Überzahl und Groll-Antwort (Faustkampf nur bei hohem Groll, selten), aus C Auszeit und leeres Tor als Endphasen-Regel.** Begründung: A macht die Entscheidungen sichtbar und erbt den TDM-Körper am saubersten. B ist die Dreck-Variante: sie zeigt, dass Foulen etwas kostet, und liefert von selbst Überzahl-Momente. C bringt die Comeback-Spannung, die die Engine als Endphase schon kennt (Torwart raus, Riegel).

## 6. Offene Fragen an Chris

1. Soll der **Faustkampf** (Handschuhe fallen, beide auf die Bank) ins Hockey, oder bleibt es bei Strafen ohne Schlägerei?
2. Sollen **Auszeit und leeres Tor** (C) ins Spiel, oder reicht die vorhandene Endphase ohne Auszeit?
3. Dürfen die Posen **Schuss, Torwart-Parade, Niederschlag** später mit Kostenschätzung vorgeschlagen werden (Stufe 2)?

## 7. Technik und Aufnahme

- Kern aus dem Football-Mockup (PR #2312), Canvas-Iso HALB=24. Alles in einer Datei, Daten als Drehbuch (Zeitmarken je Figur, Puck, Linien, Effekte). Eisfläche aus `public/sprites/kulissen/hockey/eis.jpg` (zugeschnitten) mit gezeichneten Linien.
- Aufnahme: Playwright, Seite über `python3 -m http.server` aus `public/` bedienen, `?v=A&t=7.4&pause=1`, 1920×1080. Kontakt-Abstände aus `fpos(S.F[a],t)` im Seitenkontext.
- Fallen: Nur Figuren mit allen 15 Bildern (walk, angriff, treffer in fünf Richtungen) einsetzen. Die Wege laufen mit Glättung je Strecke, die Spitzengeschwindigkeit ist etwa das 1,5-fache des Schnitts; Laufwege im Mockup deshalb nach Abständen prüfen (kreuzende Wege, über 6 Einheiten je Sekunde).

## 8. Verbrauch (Selbstschätzung, bekanntlich zu niedrig)

Grob 6 Mio. Tokens, 100 % Sonnet, keine Subagenten.
