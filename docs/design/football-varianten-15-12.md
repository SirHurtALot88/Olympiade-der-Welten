# Football spannend machen: drei Varianten (15.12.)

Mockup: `public/mockups/football-varianten-15-12.html` (Aufruf `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` für das ganze Stadion). Standbilder: `/mnt/project-files/football-varianten/`.
Grundlage: `docs/design/disziplinen-spannung-15-12.md` (Abschnitte 5, 6, 8) und der Kontakt-Check in `docs/design/spiel-bibel.md`. Nur Mockup und Doku: keine Wertung, keine Matrix, keine neuen Posen.

## 1. Ausgangslage

Football steht heute auf Level 3: Downs, Formationen, Snap, Lauf plus vier Pass-Tiefen, Kicker, QB-Slot, dazu das Format Goal-Line-Stand. Das Geschehen ist gerechnet, das Bild ist alt und flach, Tackles haben keine Wucht, Dreck hat keine Folgen. Football erbt später den TDM-Körper (Rempeln, Aufstellung nach Rolle). Diese Varianten zeigen, was man dort sehen soll.

## 2. Gemeinsame Grundlage der drei Szenen

- Isometrisch, gemalter Rasen mit Mähstreifen, Torlinien, Endzonen in Teamfarbe, Torpfosten, Tribüne mit Publikum, Bänke. Keine Gitter-Optik, die 10-Yard-Linien sind echte Spielfeldlinien.
- Immer sichtbar wie im Fernsehen: blaue Anspiellinie, gelbe Linie fürs erste Down.
- Gleiche Besetzung in allen drei (Heim D-P: QB, RB, 2 WR, 2 OL; Gast S-C: 2 DL, LB, 2 CB, S), Rollenkürzel über jedem Kopf, Schiedsrichter als Figur.
- Jede Szene dauert 26 s in Schleife, 3 Momente zum Anhaken, darunter der Vier-Minuten-Streifen (was ist neu, wo kann es kippen).
- Nichts ist gerechnet, alles gestellt. Gezeichnete Platzhalter: Torpfosten, Bänke, Graben, Krake, Videobox, Flaggen, Linien, Ziel-Linien, Lücken-Ringe, Schub-Balken. Vorhandene Bilder: Figuren, Rasen, Ball, Zuschauer, Schiri.
- **KI dynamisch:** Im Anzeigefeld steht jede Wahl als „Neigung × Lage → Wahl“, zum Beispiel „Heim-QB wagemutig × 3. & 8, Blitz erkannt → kurz statt tief“. Keine festen Quoten: dieselbe Neigung wählt in anderer Lage anders.
- **Kontakt nur bei Nähe:** Nachgemessen (Abstand der Figurenmitten in Feldeinheiten, 1 Einheit sind etwa 5 Yards, die Figuren sind etwa eine Einheit breit): Alle Tackles, Blocks und Schläge liegen bei 0,1 bis 0,9. Der Anlauf des Safeties beginnt immer mindestens 3 Einheiten vor dem Treffer.

## 3. Die drei Varianten

### A · Lese-Duell (das normale Spiel mit sichtbaren Entscheidungen)

Vor jedem Spielzug wählen Angriff und Abwehr, beide Wahlen stehen auf der Tafel. Man schaut dem Quarterback beim Lesen zu.

1. **Der Quarterback liest den Blitz.** Der Linebacker schleicht an die Linie, der QB wechselt das Passziel (gestrichelte Ziel-Linien, die gewählte leuchtet gelb) vom tiefen Receiver auf den kurzen Läufer. Der Safety nimmt Anlauf, trifft erst bei Nähe.
2. **Vierter Versuch, welche Lücke?** Drei Lücken-Ringe (offen, zu, gewählt). Die Mitte schließt der Linebacker, der Läufer nimmt die rechte, ein Wide Receiver blockt den Cornerback, knapp über die gelbe Linie.
3. **Zu spät getroffen.** Pass Rusher trifft den QB nach dem Wurf. Pfiff, gelbe Flagge fliegt vom Schiedsrichter, 15 Yards, QB verletzt, Ersatzmann kommt.

Spannung über vier Minuten: Wahl gegen Wahl, erste Flagge und Verletzung, vierte Versuche als echte Frage, Schlussminute.
Preis: keine neue Pose.

### B · Torlinie mit Graben (Körper und Gefahr, Goal-Line-Format)

Der Kampf um die letzten Yards. Die nahe Seitenlinie ist ein Wassergraben mit einer Kreatur (Chris' Idee Gefahren-Arena aus der Spannungs-Doku). Wer hineingestoßen wird, fehlt.

1. **Linie gegen Linie, der Läufer wählt.** Zwei Schub-Balken über den Linienpaaren (links gewinnt Heim, rechts verliert Heim). Der Läufer geht dort durch, wo seine Linie gewinnt. Der Safety stoppt ihn einen Schritt vor dem Tor.
2. **Der Ball springt heraus.** Aus dem Haufen fliegt der Ball. Receiver und Cornerback rennen hin, wer wacher ist, springt. Heim holt ihn in der Endzone: Touchdown (Ball als Objekt, Gerangel).
3. **Zwei Punkte oder Wasser.** Der Safety stößt den Läufer in den Graben, die Krake greift. Ein Heim-Lineman schlägt aus Wut zu: Flagge, Ausschluss, Ersatzmann.

Preis: keine neue Pose (Schub ist die Angriffs-Pose, Hechtsprung eine Hochbewegung, Sinken das vorhandene Absinken). Später mit Freigabe: Block, Hechtsprung, Aufstehen.

### C · Schlussviertel (Uhr und Mut)

Die letzten zwei Minuten, Heim liegt 18 : 21 zurück. Die Uhr steht, läuft und wird knapp, jede Entscheidung kostet Sekunden oder Auszeiten.

1. **Besprechung, dann an die Linie.** Die Mannschaft im Kreis, Stimmung steigt. Out-Pass an die Seitenlinie, der Receiver steigt aus, die Uhr steht.
2. **Challenge: war er vorn?** Vierter Versuch, der QB läuft selbst und wird eine Handbreit vor der Linie gestoppt. Der Trainer wirft die rote Flagge (Auszeit weg), der Schiedsrichter geht zur Videobox, die Entscheidung dreht sich.
3. **Feldtor oder Hail Mary.** Sechs Sekunden. Der Kicker steht bereit, die Mannschaft geht auf alles. Vier Receiver in die Endzone, ein Safety springt dazwischen, der Ball fällt dem Kleinen in die Hände: 24 : 21, Jubel.

Preis: keine neue Pose (Hail Mary ist Laufen und Sprung). Später: Fangen, Werfen, Jubel.

## 4. Kontakt-Check (grob, ✓ gezeigt, ~ teilweise)

| Frage | A | B | C |
|---|---|---|---|
| 1 Bild = Wertung | ✓ | ✓ | ✓ |
| 2 Kontakt bei Nähe | ✓ | ✓ | ~ (wenig Körper, dafür Uhr) |
| 3 Rollen sichtbar | ✓ | ✓ | ✓ |
| 4 Persönlichkeit sichtbar | ✓ | ✓ | ✓ |
| 5 Dreck mit Folgen | ✓ Flagge, Verletzung | ✓ Flagge, Ausschluss, Graben | ~ Challenge, Strafe fehlt |
| 6 Spannung, Comebacks | ~ | ✓ | ✓ |
| 7 Dauer 3 bis 5 Minuten | ✓ | ✓ | ✓ |
| 8 Varianten | ✓ | ✓ | ✓ |
| 9 Mehrere Wege | ✓ Lauf, kurz, tief | ✓ Schub, Lücke, Ball | ✓ Pass, Lauf, Kick |

Rein auf dem Papier, nichts gerechnet: Bild = Wertung wird erst beim Bau eines gewählten Entwurfs geprüft.

## 4a. Spielerzahl 2 bis 6 (Chris-Regel 15.12.)

Die Szenen zeigen 6 gegen 6. Mit weniger Spielern fallen die Rollen mit der kleinsten Wirkung zuerst weg: erst die zweite Blockerin und der zweite Verteidiger in der Tiefe, dann der Ersatz-Quarterback (A) bzw. der Trainer (C). Bei 2 gegen 2 bleiben Quarterback/Läufer gegen Verteidiger; Lese-Moment (A1), Lücke (A2) und Schub (B1) funktionieren weiter, der Graben-Stoß (B3) und die Challenge (C2) auch. Nur die Flagge in A3 braucht die Schiedsrichterin, die ohnehin keine Spielerin ist.

## 5a. Entscheidung Chris (15.12., 12:42)

- **Format 1 = A (Lese-Duell).** Gut so. Das Spielfeld wird noch größer: es muss nicht in einen Bildausschnitt passen, die Kamera folgt dem Ball (im Mockup mit `?karte=1` sieht man schon das ganze Stadion).
- **Format 2 = B, aber umgebaut:** Der Graben liegt bei beiden Teams jeweils **vor der Touchdown-Linie** (nicht nur auf einer Seite). **In der Mitte des Feldes steht ein Korb, den man treffen muss.** Wie der Korb wirkt (Wurf, Punkte, Ballbesitz) ist noch offen.
- Beide Formate müssen noch verfeinert werden. Der Mockup bleibt in dieser Fassung stehen; ein neuer Mockup folgt erst auf Auftrag vom Koordinator.

## 5. Empfehlung

**A als Grundlage, dazu aus B Schub-Balken, Ballverlust und Graben als zweites Format (Goal-Line-Stand ersetzt), aus C Uhr, Besprechung und Challenge als Schlussviertel-Regeln.** Begründung: A löst das Hauptproblem (Entscheidungen sichtbar) und erbt den TDM-Körper am saubersten. B ist die Körper- und Chaos-Variante und passt zum Goal-Line-Format, das schon existiert. C erzeugt von selbst Comebacks, braucht aber die meisten neuen Regeln (Auszeiten, Challenge, Uhr stoppen) und eine Wertungsprüfung der Dauer.

## 6. Offene Fragen an Chris

1. Gefällt dir die **Krake im Graben** an der Seitenlinie, oder soll Football ohne Gefahren-Arena bleiben?
2. Sollen **Challenge-Flagge und Auszeiten** (C) ins Spiel, oder ist das zu viel Regelwerk für Zuschauer?
3. Dürfen die Posen **Block, Hechtsprung, Fangen, Jubel** später mit Kostenschätzung vorgeschlagen werden (Stufe 2), oder bleibt es bei den vorhandenen?

## 7. Technik und Aufnahme

- Kern aus dem Fechten-Mockup (PR #2309) übernommen, Canvas-Iso HALB=24. Alles in einer Datei, Daten als Drehbuch (Zeitmarken je Figur, Ball, Linien, Effekte).
- Aufnahme: Playwright, Seite über `python3 -m http.server` aus `public/` bedienen, `?v=A&t=7.4&pause=1`, 1920×1080. Kontakt-Abstände: `fpos(S.F[a],t)` im Seitenkontext auslesen.
- Casting-Falle: `glockenfresser` hat keine Diagonal-Laufbilder, deshalb steht `brontar` als Linienspieler. Nur Figuren mit allen 15 Bildern (walk, angriff, treffer in fünf Richtungen) einsetzen.

## 8. Verbrauch (Selbstschätzung, bekanntlich zu niedrig)

Grob 6 Mio. Tokens, 100 % Sonnet, keine Subagenten.
