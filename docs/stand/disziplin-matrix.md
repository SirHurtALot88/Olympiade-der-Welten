# Disziplin-Matrix: wie weit ist jede der 20 Disziplinen?

Stand 2026-12-21. Quelle: Code auf origin/main (1706507a), docker-compose-Standards, Doku, Abnahmepakete; Basis: Messlatte vom 20.12. (plan/disziplin-vision-20-12.md), nachgeführt um alle Merges bis 21.12.

**Gesamtstand: 50 %** (Mittel über alle 20). Die Zahl ist nicht mit der Messlatte vom 20.12. (35 %) vergleichbar, siehe Abschnitt „So wird gerechnet“.

Legende: ✅ erledigt (im Standardpfad des Spiels, belegt) · 🟡 teilweise (gebaut, aber hinter Schalter, nur Teilumfang, nicht gesichtet oder mit Mangel) · ⬜ offen (nur Konzept oder gar nichts) · ➖ trifft nicht zu.

## Die Matrix

| Disziplin | Stand | Ablauf | 2–6 Slots | Wertung | Balance | Seed-Layout | Iso-Bühne | Strecke / Feld | Umgebung | Figuren 8 R. | Posen | Aktion sichtbar | Persönl. / Puste | Verletzung / Schiri | Kamera / Regie | HUD | Icons | Kommentar | Soundkulisse | Sicht-Wächter | Abnahme-Skript | Eingriff im Spiel | Flüssig / Start |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Bahn** | | | | | | | | | | | | | | | | | | | | | | | |
| Zeitfahren (Rundfahrt) | **77 %** | 🟡 | ✅ | ✅ | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 | ✅ | 🟡 | 🟡 | ✅ | ✅ | 🟡 | ✅ | 🟡 | ✅ | ✅ | ⬜ | 🟡 |
| Spurt (Hürden, Hatz, HYROX) | **52 %** | ✅ | 🟡 | ✅ | ✅ | ✅ | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | 🟡 | 🟡 | ✅ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Staffel (Große Staffel) | **70 %** | 🟡 | ✅ | ✅ | 🟡 | ✅ | ✅ | ✅ | ✅ | ✅ | 🟡 | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ✅ | ⬜ | 🟡 |
| Takeshi's Castle | **43 %** | 🟡 | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Climbing (Canyon, lange Route) | **48 %** | ✅ | ✅ | ✅ | ✅ | ⬜ | ⬜ | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| **Kampf und Kraft** | | | | | | | | | | | | | | | | | | | | | | | |
| TDM (Team-Deathmatch) | **68 %** | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ | ✅ | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ✅ | ⬜ | 🟡 |
| Mini-DM | **41 %** | ✅ | 🟡 | ✅ | ✅ | 🟡 | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | ⬜ | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Battlefield | **43 %** | ✅ | ✅ | ✅ | ✅ | 🟡 | ⬜ | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | ⬜ | 🟡 | ⬜ | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Breaking (Folter) | **52 %** | ✅ | ✅ | ✅ | 🟡 | ✅ | ⬜ | ✅ | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Gewichtheben | **55 %** | ✅ | ✅ | ✅ | ✅ | ✅ | ⬜ | ✅ | ✅ | 🟡 | 🟡 | ✅ | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| **Feldspiel und Duell** | | | | | | | | | | | | | | | | | | | | | | | |
| Basketball | **48 %** | ✅ | 🟡 | ✅ | 🟡 | ✅ | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Football | **45 %** | ✅ | 🟡 | ✅ | ✅ | ✅ | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Hockey | **52 %** | ✅ | ✅ | ✅ | 🟡 | ✅ | ⬜ | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Tennis | **48 %** | ✅ | ✅ | ✅ | ✅ | ⬜ | ⬜ | ✅ | ✅ | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Fechten | **36 %** | 🟡 | 🟡 | ✅ | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| **Bühne und Kopf** | | | | | | | | | | | | | | | | | | | | | | | |
| Showcase | **64 %** | ✅ | ✅ | ✅ | 🟡 | 🟡 | ✅ | ✅ | ✅ | ✅ | 🟡 | ✅ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | ✅ | ⬜ | 🟡 |
| Eiskunstlauf | **36 %** | 🟡 | 🟡 | 🟡 | ✅ | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Speed-Schach | **39 %** | 🟡 | 🟡 | 🟡 | ✅ | ⬜ | ⬜ | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| I-Spy | **41 %** | 🟡 | 🟡 | 🟡 | 🟡 | ✅ | ⬜ | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| Wettessen | **41 %** | 🟡 | 🟡 | 🟡 | ✅ | 🟡 | ⬜ | 🟡 | 🟡 | ✅ | 🟡 | 🟡 | ⬜ | ⬜ | 🟡 | 🟡 | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 | ⬜ | 🟡 |
| **Mittel je Schritt** | **50 %** | 80 | 75 | 88 | 78 | 60 | 23 | 75 | 68 | 65 | 50 | 60 | 33 | 15 | 45 | 53 | 45 | 20 | 50 | 10 | 60 | 0 | 50 |

Prozent je Disziplin = (erledigt + ½ × teilweise) ÷ Zahl der zutreffenden Schritte. Mittel je Schritt: dieselbe Rechnung über alle 20 Disziplinen (in Prozent).

## Rangliste

| Rang | Disziplin | Stand | ✅ | 🟡 | ⬜ | Messlatte 20.12. |
|---:|---|---:|---:|---:|---:|---:|
| 1 | Zeitfahren (Rundfahrt) | **77 %** | 13 | 8 | 1 | 42 % |
| 2 | Staffel (Große Staffel) | **70 %** | 10 | 11 | 1 | 30 % |
| 3 | TDM (Team-Deathmatch) | **68 %** | 9 | 12 | 1 | 47 % |
| 4 | Showcase | **64 %** | 9 | 10 | 3 | 41 % |
| 5 | Gewichtheben | **55 %** | 8 | 8 | 6 | 33 % |
| 6 | Spurt (Hürden, Hatz, HYROX) | **52 %** | 5 | 13 | 4 | 38 % |
| 7 | Breaking (Folter) | **52 %** | 6 | 11 | 5 | 30 % |
| 8 | Hockey | **52 %** | 5 | 13 | 4 | 39 % |
| 9 | Climbing (Canyon, lange Route) | **48 %** | 5 | 11 | 6 | 37 % |
| 10 | Basketball | **48 %** | 3 | 15 | 4 | 33 % |
| 11 | Tennis | **48 %** | 6 | 9 | 7 | 33 % |
| 12 | Football | **45 %** | 4 | 12 | 6 | 31 % |
| 13 | Takeshi's Castle | **43 %** | 1 | 17 | 4 | 31 % |
| 14 | Battlefield | **43 %** | 5 | 9 | 8 | 34 % |
| 15 | Mini-DM | **41 %** | 3 | 12 | 7 | 31 % |
| 16 | I-Spy | **41 %** | 2 | 14 | 6 | 31 % |
| 17 | Wettessen | **41 %** | 2 | 14 | 6 | 39 % |
| 18 | Speed-Schach | **39 %** | 2 | 13 | 7 | 30 % |
| 19 | Fechten | **36 %** | 1 | 14 | 7 | 29 % |
| 20 | Eiskunstlauf | **36 %** | 1 | 14 | 7 | 34 % |

## Wo uns am meisten fehlt (Schritte nach Mittelwert, schwächste zuerst)

- **Eingriff im Spiel: 0 %**. Manager kann im laufenden Spiel eingreifen (Zuruf, Haltung, Auszeit). Vor dem Spiel zählt nicht.
- **Sicht-Wächter: 10 %**. Sicht-Wächter „Bild = Wertung“ in der CI angeschlossen.
- **Verletzung / Schiri: 15 %**. Verletzung, Dreck und Foul, Schiri mit Blickkegel sind im Bild und in der Rechnung.
- **Kommentar: 20 %**. Kommentar-Abspieler oder Hallensprecher angeschlossen.
- **Iso-Bühne: 23 %**. 2D-isometrische Bühne (Iso-Raute, Welt größer als der Schirm) im Standardpfad.
- **Persönl. / Puste: 33 %**. Persönlichkeit, Beziehungen und sichtbare Erschöpfung (Schweiß, Atemwolken) wirken im Bild.
- **Kamera / Regie: 45 %**. Regie-Kamera folgt Führung und Spannung und hält kurz auf gerechnete Aktionen.
- **Icons: 45 %**. Disziplin-, Rassen-, Klassen- und Status-Icons sauber im Spielbild eingebunden.

## Letzter Stand und freie Zusatzaufgaben je Disziplin

Die Zusatzaufgaben stehen nicht in den 22 Schritten, weil sie nur zu dieser Disziplin passen. „(Frage an Chris)“ heißt: der Bau wartet auf eine Entscheidung.

### Zeitfahren (Rundfahrt) (77 %)

*Zuletzt und nächste Lücke:* Zuletzt 21.12. Tore nach Wegrichtung, größere Banner, Zuschauer (#2862, #2871) und Kamera-Feldbild (#2855); größte Lücke: Rundfahrt ungemessen (R8) und Eingriff im Spiel.

- [ ] Rundfahrt R8: rho, Pp, Dauer messen (nur nach Chris' Ja)
- [ ] Ausdauer/Regeneration zwischen den Etappen (Chris 15.12., fehlt)
- [ ] Hauptfeld-Bildung und Start-Knäuel bei 12 Einzelstarts
- [ ] Atemwolken/Schweiß in der Iso-Welt (heute nur Seitenansicht)
- [ ] Kommentar-Anschluss der Etappentafel; Requisiten mit Bewegung (B5)

### Spurt (Hürden, Hatz, HYROX) (52 %)

*Zuletzt und nächste Lücke:* Zuletzt 20.12. Kommentar angeschlossen (#2673) und Kamera/Schwebetexte (#2661); größte Lücke: Varianten A-C (Pulk, Fallgitter, HYROX-Doppel) und Schiri/Dreck.

- [ ] Variante A: Pulk, Innenbahn, Fotofinish im Standard (heute nur QA-Schalter)
- [ ] Hatz im Steinbruch mit Fallgitter (Letzter fliegt raus)
- [ ] HYROX als Doppel Läufer + Kraftmensch, Joker bei 3 Spielern
- [ ] Dreck mit Schiri: Fehlstart, Bein stellen, Hürde umtreten; Iso-Bahn
- [ ] Kopfwert 'Stand als Ergebnis' widerspricht Spielstand (5:1 gegen 10:0, Sichtung 20.12.)

### Staffel (Große Staffel) (70 %)

*Zuletzt und nächste Lücke:* Zuletzt 20.12. Große Staffel als Server-Standard (#2638), Gelände-Rundkurs (#2643), Übergabe-Kamera (#2672); größte Lücke: keine Messung (rho, Pp, Dauer) und kein Ton.

- [ ] Rho/Pp/Dauer der Großen Staffel messen (nur nach Chris' Ja)
- [ ] 6-Minuten-Ausnahme bestätigen (Frage an Chris)
- [ ] Greif-Pose für Stabübergabe (PixelLab nur mit Chris-Freigabe)
- [ ] Kamera-Rotbefund Saat 12 beheben, Überrundung in echtem Lauf sichten
- [ ] Töne für Stab, Übergabe, Überrundung in der Großen Staffel

### Takeshi's Castle (43 %)

*Zuletzt und nächste Lücke:* Zuletzt 20.12. Pool-Stempel im Server-Standard an (#2663) und Zielband/Wechselzone (#2662); größte Lücke: Pool-Rechenkern ist nicht ans Rennen angeschlossen, Spiel läuft alt.

- [ ] Chassis-Anschluss Pool (Scheibe 6): Stempel steht auf pool, wirkt aber nicht
- [ ] Stationen O10 (Wippe) und O12 (Kurbel) fehlen, Bilder dafür nur mit Chris-Freigabe
- [ ] Dauer langer Kurs über 5 Min (Chris 18.12. ok), rho/Pp Pool messen (nur nach Chris' Ja)
- [ ] Helferpunkte und Hilfsbereitester (B8), Kein-Ausscheiden-Regel
- [ ] Sicht-Wächter und Kommentar für Takeshi

### Climbing (Canyon, lange Route) (48 %)

*Zuletzt und nächste Lücke:* Zuletzt 29.11./30.11. (Bedienleiste, lange Route); seit 19.12. nichts gemergt; größte Lücke: Seil-Regel, Wandrichter und Sichtbarkeit (Kamera, Kommentar, Wächter).

- [ ] Seil-Regel (Seil ca. 9 m: reißen, warten, helfen) fehlt
- [ ] Boulder-Halle (Variante B, Griff-Rätsel, Spotter); Varianten-Doc nur im Draft-PR #2310
- [ ] Wandrichter mit Sichtkegel; Seil kappen behalten? (Frage an Chris)
- [ ] Echte Kletteranimationen (PixelLab, nur mit Chris-Freigabe)
- [ ] Iso-Wand und Zufalls-Route aus Saat

### TDM (Team-Deathmatch) (68 %)

*Zuletzt und nächste Lücke:* Zuletzt: Rollen-Staffel tdmRollen Server-Standard (#2846, 21.12.) und T3 Ziele verteilen/Luft zwischen Figuren (#2865, 21.12.); größte Lücke: Eingriff im Spiel, Neumessung der Balance, Sound/Schweiß-Effekte.

- [ ] Neumessung rho/Pp nach leichtem Kampf, tdmRollen, K2/K3 (nur nach Chris' Ja, Mess-Regel)
- [ ] Schweißtropfen/Atemwolken am Spieler (K3 Puste bisher nur Balken und Einblender)
- [ ] Last Team Standing als zweites Format (Chris-Wunsch, ohne Rückkehr)
- [ ] Diagonal-Richtungen (8 Richtungen) in der Raute; Attribute über Primär-/Nebenweg (besetzung-rollen.ts nicht angeschlossen)
- [ ] Sicht-Wächter Vollanschluss (Nähe/Blick/Kamera) statt Teilwächter

### Mini-DM (41 %)

*Zuletzt und nächste Lücke:* Zuletzt: Testansicht startet Mini-DM ohne Zusatzklick (#2658, 20.12.); seit der FFA-Abnahme (06.12.) kein Spielcode; größte Lücke: gewählte Richtung Grube/Fallen/Krone und Iso/Kamera fehlen komplett.

- [ ] Grube greift an: Fallen (zwei scharf je Runde, neutral) und Stempel miniDmGrube bauen
- [ ] Krone (Treffer x1,5 auf den Führenden, wandert) und 'Besiegte bleiben liegen'
- [ ] Iso-Bühne und Regie-Kamera mit eigenem Ereignisstrom (kern-regie existiert, Mini-DM nicht angeschlossen)
- [ ] Assets: Stachelfeld, Flammendüse, Säge, Hammersäule, Hebelpult, Sprengfass (PixelLab nur mit Chris-Freigabe) (Frage an Chris)
- [ ] Beispiel-Teamnamen und leere Porträts in der Testansicht beheben

### Battlefield (43 %)

*Zuletzt und nächste Lücke:* Zuletzt: Format domination5frei und Messung (28.11.); seither kein Spielcode; größte Lücke: Bündnisse/Wagen, Iso-Bühne und Regie-Kamera fehlen, Pod-Pfad ohne Wächter.

- [ ] Bündnisse und Verrat über Saisons (Variante A, Chris 15.12.); Beziehungs-Stempel liegt auf dem Server, nicht angeschlossen
- [ ] Der Wagen (Variante C): Schub-Duell lib/resolve/schub-duell.ts hängt an OLY_SCHUB_DUELL (leer = aus), nicht in arena-engine
- [ ] Platzhalterfiguren, Orts-Labels über Figuren, Besitz ohne Besatzung lesbar machen
- [ ] Star Rang 1 (7,5 %) und Paartreue (69 %) liegen unter den Schwellen 60/97: Balance-Nachbesserung (Frage an Chris, ob Pflicht)
- [ ] Zweites Format je Spiel ziehen (CTF/King of the Hill) statt nur domination5frei

### Breaking (Folter) (52 %)

*Zuletzt und nächste Lücke:* Zuletzt: Sichtung am Live-Stand 20.12. (Kerker, Werkzeugtisch, Willensbalken sichtbar); seit Tag-Team (22.11.) kein Spielcode; größte Lücke: Doppelkerker/Reihe, Werkzeug-Wirkung im Bild, Kamera/Sound/Kommentar.

- [ ] Doppelkerker (Variante A): zwei Plätze gleichzeitig, Werkzeugwahl nach Schwäche des Opfers
- [ ] Die Reihe (Variante B): Sieger bleibt, Eingriff vom Rand mit Verwarnung durch den Schiri
- [ ] Werkzeug gegen Rüstung (B11) und Rüstungstypen/Werkzeugtabelle (noch nicht festgelegt) (Frage an Chris)
- [ ] Werkzeug im Bild: Eisen glüht, Dampf, Funken, Kurbelrad, Glocke; Pose Liegen/Sitzen (PixelLab-Freigabe) (Frage an Chris)
- [ ] Balance k=2 absichern (rho vor Umbau 0,721) und Dauer-Vorgabe 3-5 Min gegen 4-6 Min der Vision klären (Frage an Chris)

### Gewichtheben (55 %)

*Zuletzt und nächste Lücke:* Zuletzt: Sichtung am Live-Stand 20.12. (Hantel-Duell 4:52, Hafenbühne); seit der Schicht (30.11.) kein Spielcode; größte Lücke: Seil nicht im Spiel, Iso/Kamera/Kommentar fehlen.

- [ ] Das Seil (Tauziehen als Schub-/Zug-Duell, Variante A): Modul lib/resolve/schub-duell.ts nicht an die Arena angeschlossen
- [ ] Schicht (Lastenlager) im Standardpfad sichten: im Lauf 20.12. kam sie nicht vor, Dauer 3-5 Min nicht gemessen
- [ ] Entscheidungen offen: Fahne, 4 Versuche bis 6 Min, Dreck mit/ohne Strafe (Frage an Chris)
- [ ] Posen Ziehen und Stemmen (PixelLab-Freigabe) (Frage an Chris)
- [ ] Hover-Erklärung statt Dauertext der Regelzeile; Iso-Bühne mit Griffen und Schubbalken

### Basketball (48 %)

*Zuletzt und nächste Lücke:* Zuletzt Rebounds nach Kraft/Größe (#2602, 20.12., Server an) und Testansicht-Chip Feldspiel (#2658); größte Lücke: rho nach der Rebound-Regel unter 0,75 möglich und das Feldspiel nie gesichtet.

- [ ] Spielzug-Duell A (Pick-and-Roll, Block, Hilfe, Ausboxen mit Schub-Balken, Foul-Meter) als Mechanik im Mannschaftsspiel (Chris-Wahl 15.12.)
- [ ] Heißer Lauf B im Mannschaftsspiel: On Fire als echter Leistungsbonus, Flammen-Icon, Doppeln, Groll-Faden (nur im Dreier gerechnet)
- [ ] Rebound-Regel #2602: rho und Pp neu messen, Stellschrauben kraft/groesse (nur nach Chris' Ja, Mess-Regel)
- [ ] Feldspiel in der Testansicht sichten (Chip Feldspiel seit #2658): Halle, Figuren, Kamera, Ton, Dauer bei k=6
- [ ] Käfig-Streetball 1 gegen 1 (C, Solo) und Zaun-Zeugen statt Schiri (Frage an Chris)

### Football (45 %)

*Zuletzt und nächste Lücke:* Zuletzt nur Sound-Fix (#2660, 20.12.: Pfiff statt Basketball-Buzzer); größte Lücke: flaches Feld ohne Iso, Regie, Kommentar, Flagge und die Chris-Wahl Lese-Duell/Graben.

- [ ] Lese-Duell A (Blitz-Erkennung, Passziel-Wechsel, Lücken-Ringe, Flagge) und umgebautes B (Graben vor den Endlinien, Korb in der Mitte) bauen
- [ ] Korb-Wirkung und Auszeit/Challenge-Flagge als Trainer-Eingriff (Frage an Chris)
- [ ] Ball-Sprite: Kenney-CC0 (61-01 Z.218-226) gegen Regel 'nur PixelLab' (Frage an Chris: Ausnahme oder Altlast?)
- [ ] Endzonen, Torpfosten, Videobox als Requisiten; Überdeckung TOUCHDOWN-Schriftzug und Namen beheben
- [ ] Formationsklumpen an der Goal-Line (bekannter Mangel, football-formationsklumpen-goalline-bekannt.png)

### Hockey (52 %)

*Zuletzt und nächste Lücke:* Zuletzt Sound-Fix (#2660, 20.12.: Pfiff statt Basketball-Buzzer); größte Lücke: flach ohne Iso, ohne Regie/Kommentar/Eingriff, Strafschießen nicht nach Chris und Feldspieler-rho 0,716.

- [ ] Chris-Strafschießen: Torwart-Slot, 10 Schüsse je Schütze, 30 s Puck-Jagd, beide Teams gleichzeitig (heute alte Shootout-Fassung 32-01)
- [ ] Faustkampf mit Handschuhen und Schlägerei, Groll/Rache-Schlag (Frage an Chris: ja oder nein?)
- [ ] Rangtreue der Feldspieler allein über 0,75 heben (heute 0,716) und Hockey von ABNAHME_OFFEN nehmen
- [ ] Posen Schuss/Parade/Niederschlag, Torwart-Hechtsprung (PixelLab-Freigabe nötig, Frage an Chris)
- [ ] Wechsel an der Bank (Ersatzspieler, Puste) und Auszeit/leeres Tor als Eingriff

### Tennis (48 %)

*Zuletzt und nächste Lücke:* Seit der Messlatte unverändert (nur Sichtung 20.12.); Rechnung und Balance sind stark, größte Lücke: flacher Platz ohne Iso, Regie, Kommentar, Eingriff und Wandtennis.

- [ ] Variante B (Plan: Wandtennis 3 gegen 3 mit Wand, Zielscheibe, Loch; Bauplan 15.12.: Rundlauf) klären, Wand-Asset bestellen (Frage an Chris)
- [ ] Schlagwahl (Lob, Slice, Volley, Stopp) als sichtbare Entscheidung vor dem Schlag
- [ ] Schiri-Stuhl mit Blickkegel und Dreck (Körperschuss, Verwarnung) mit Folgen in der Rechnung
- [ ] ZEIT_DEHNUNG: tennis fehlt in 70-01 Z.1775, Doku nennt 3,0 (Widerspruch beheben)
- [ ] Iso-Platz mit neuem Netz-Asset (Netz heute Vorderansicht, PixelLab-Bestellung nötig, Frage an Chris)

### Fechten (36 %)

*Zuletzt und nächste Lücke:* Zuletzt Planke als Server-Standard eingeschaltet (#2644, 20.12.) nach Scheibe 1/2 (#2332/#2333, 15.12.); größte Lücke: die Planke ist nur Rechnung (kein Bild, keine Messung), Bühne weiter flach.

- [ ] Planke im Bild: fünf Areale, Front, Respawn-Anzeige, Abgrund, Sprechblasen, Gunst-Anzeige (Scheibe 3)
- [ ] Schiri-Zettel, Gelb (Maulkorb), Dreck mit Folgen (Scheibe 4); Eingriff vom Rand über Fackelpfosten
- [ ] Planke messen: rho, Pp, Dauer, Remis-Häufigkeit, Gummiband, Wort-Wirkung (nur nach Chris' Ja, Mess-Regel)
- [ ] Spruch-Fundus (30 Sprüche, #2333) im Bild zeigen; Parade-/Riposte-Posen (PixelLab-Freigabe, Frage an Chris)
- [ ] Varianten B Blinder Fleck und C Brüchiger Boden: noch ohne Chris-Urteil (Frage an Chris)

### Showcase (64 %)

*Zuletzt und nächste Lücke:* Zuletzt S4 Jury-Schlusswertung (#2650) und Server-Standards Doppelbühne + Jury an (#2644), beide 20.12.; größte Lücke: Doppelbühne + Jury sind ungemessen, danach Casting, Kommentar, Wächter und Eingriffe.

- [ ] Casting S5 als zweites gezogenes Format (Solo 1:1, Buzzer, drei Juroren)
- [ ] Doppelbühne + Jury messen: rho, Pp, Dauer, Kipp-Häufigkeit der Jury (Chris-Messung offen)
- [ ] Winde, Nebelmaschine, Zauberkiste, Hantel, Reifen, Falltür: fehlende Requisiten-Bilder
- [ ] Seil beim Kappen nur dünne Linie; Ensemble Lyselith im hinteren Bogen (Rest aus S3-Sichtung)
- [ ] Sicht-Wächter Showcase (Sabotage, Gunst, Jury) anschließen

### Eiskunstlauf (36 %)

*Zuletzt und nächste Lücke:* Seit 14.12. kein Bau-PR für Eiskunstlauf; am 20.12. nur gesichtet, der Jury-Stempel steht seit #2644 an, wird aber nicht gelesen; größte Lücke: Eis-Duell und Paarlauf nicht gebaut.

- [ ] Eis-Duell (A): beide Läufer gleichzeitig, Kollision über Anläufe, Kufen-Attacke mit Gelb
- [ ] Paarlauf (B): Hebung, Gleichlauf, Spotter an der Bande
- [ ] Jury mit fünf Juroren (lib/resolve/jury-regel) im Eiskunstlauf-Motor anschließen
- [ ] Posen Gleiten, Pirouette, Sprung, Hebung (PixelLab nur mit Chris-Freigabe)
- [ ] Bestechliche Richter als Dreck mit Folge (Frage an Chris: noch gewollt?)

### Speed-Schach (39 %)

*Zuletzt und nächste Lücke:* Zuletzt #2660 (20.12., Schach-Verlauf ohne Wettessen-Zeilen, nur Anzeige); größte Lücke: Lebendschach/Wellen nicht gebaut, keine Iso-Sicht, kein Wächter.

- [ ] Lebendschach-Rollen Zieher, Wächter an der Uhr, Ablenker, Kapitän (Besetzung 2 bis 6) verdrahten
- [ ] Brettduelle in Wellen mit Wartenden (stören, schubsen, Zugwahl lernen)
- [ ] Vorteil-Balken mit lesbarem Füllstand
- [ ] Requisiten: Podeste, Tische, Kreidetafel, Trommel, Beuteschalen
- [ ] Schiri-Gelb mit Zeitgutschrift (Schiri-Kern anschließen)

### I-Spy (41 %)

*Zuletzt und nächste Lücke:* Zuletzt #2660 (20.12., Staffelzeile im Pod-Hinweis nur zur gewählten Disziplin, nur Anzeige); größte Lücke: Sternen-Rätsel/Wege nicht verdrahtet und rho bei k=2 unter Schranke.

- [ ] Pool-Zusammensteller (Saat, Familien, Budget) an den Motor anschließen
- [ ] Vier-/Fünf-Sterne-Rätsel mit zwei Plätzen (Sternenuhr) und Wege B/C (Tor eintreten, Fährtenlinie)
- [ ] rho bei k=2 über 0,75 heben (bekannte Schwäche 0,704)
- [ ] 38 Iso-Bilder aus PR #2441 einbauen (Chris-Entscheidung zur Iso-Bühne offen)
- [ ] Kamera: Nahschwenk auf Akteur und Ziel bei Fund und Schubsen

### Wettessen (41 %)

*Zuletzt und nächste Lücke:* Zuletzt #2660 (20.12.): Endstand zeigt gespielte Zeit, Regeltext mit echter Spielerzahl (nur Anzeige, Bildpaar q2-q3-20-12); größte Lücke: Band, Klauen und Treten fehlen.

- [ ] Band (B): Gerichte fahren vorbei, Richtungswechsel, Wahl nach Magen und Wille
- [ ] Klauen erlaubt, Treten verwarnt (Schiri) als gerechnete Aktion
- [ ] Puste-Balken und Schweißtropfen/Atemwolken (Puste-Kern B3 anschließen)
- [ ] Würgen und Platzen an der Mauer als sichtbare Folge (Chris-Wunsch)
- [ ] Krug als Teamhilfe (C2) (Frage an Chris: noch gewollt?)

## Die 22 Schritte

| Nr | Gruppe | Schritt | Wann ✅ |
|---:|---|---|---|
| 1 | A Regeln und Rechnung | Ablauf | Simulation und Ablauf: Format und Regeln laufen vollständig im Standardformat, Dauer 3 bis 5 Minuten. |
| 2 | A Regeln und Rechnung | 2–6 Slots | 2 bis 6 Spieler je Team, jeder Slot mit sichtbarer Aufgabe, Rollen nur als Neigung nach Werten. |
| 3 | A Regeln und Rechnung | Wertung | Wertung hängt an Spielstand-Stempel mit Rückweg, in der Arena-Wertungsmenge, Server-Standard an. |
| 4 | A Regeln und Rechnung | Balance | rho je Spiel ab 0,75 und Pp-Abweichung höchstens 25 für das tatsächlich gespielte Format belegt. |
| 5 | A Regeln und Rechnung | Seed-Layout | Strecke, Karte oder Format wird je Spiel aus dem Seed anders gezogen (nicht nur die Kulisse). |
| 6 | B Bühne und Bild | Iso-Bühne | 2D-isometrische Bühne (Iso-Raute, Welt größer als der Schirm) im Standardpfad. |
| 7 | B Bühne und Bild | Strecke / Feld | Strecke oder Spielfeld mit disziplintypischen Elementen (Start/Ziel, Tore, Linien, Planke) gemalt, kein Gitter-Look. |
| 8 | B Bühne und Bild | Umgebung | Kulisse: Gebiete, Zuschauer, Requisiten, Höhen sichtbar. |
| 9 | B Bühne und Bild | Figuren 8 R. | Echte Spielerfiguren ohne Platzhalter, Blick in Laufrichtung (8 Richtungen). |
| 10 | B Bühne und Bild | Posen | Aktions-Posen und Animationen (Angriff, Treffer, Sturz, Jubel) vorhanden; neue PixelLab-Posen nur mit Chris' Freigabe. |
| 11 | B Bühne und Bild | Aktion sichtbar | Jede gerechnete Aktion ist sichtbar, Akteur und Ziel zusammen im Bild, Kontakt nur bei echter Nähe (Bild = Wertung). |
| 12 | B Bühne und Bild | Persönl. / Puste | Persönlichkeit, Beziehungen und sichtbare Erschöpfung (Schweiß, Atemwolken) wirken im Bild. |
| 13 | B Bühne und Bild | Verletzung / Schiri | Verletzung, Dreck und Foul, Schiri mit Blickkegel sind im Bild und in der Rechnung. |
| 14 | C Kamera und Anzeige | Kamera / Regie | Regie-Kamera folgt Führung und Spannung und hält kurz auf gerechnete Aktionen. |
| 15 | C Kamera und Anzeige | HUD | HUD „Spielerlebnis“: Stand oder Rangband, Hover-Karten, Endstand erklärt die Wertung. |
| 16 | C Kamera und Anzeige | Icons | Disziplin-, Rassen-, Klassen- und Status-Icons sauber im Spielbild eingebunden. |
| 17 | D Ton | Kommentar | Kommentar-Abspieler oder Hallensprecher angeschlossen. |
| 18 | D Ton | Soundkulisse | Effekte, Ambiente und Musik; Aufruf vorhanden und gehört. |
| 19 | E Prüfen und Betrieb | Sicht-Wächter | Sicht-Wächter „Bild = Wertung“ in der CI angeschlossen. |
| 20 | E Prüfen und Betrieb | Abnahme-Skript | Festes Abnahme- und Aufnahme-Skript samt Abnahmepaket. |
| 21 | E Prüfen und Betrieb | Eingriff im Spiel | Manager kann im laufenden Spiel eingreifen (Zuruf, Haltung, Auszeit). Vor dem Spiel zählt nicht. |
| 22 | E Prüfen und Betrieb | Flüssig / Start | Start ohne Hänger (höchstens 10 s, keine Platzhalter) und flüssiges Bild, am echten Spiel belegt. |

## So wird gerechnet

- **Statusregel (für alle gleich):** ✅ nur, wenn die Sache im Standardpfad des Spiels läuft (Server-Standard in `deploy/hetzner/docker-compose.yml`, leer heißt aus) **und** belegt ist (Code, Test, Messung oder gesichtete Aufnahme). 🟡, wenn sie gebaut ist, aber hinter einem Schalter mit Standard aus liegt, nur teilweise gilt, einen bekannten Mangel hat oder nicht gesichtet ist. Ein Mockup allein ist immer ⬜.
- **Jede Zelle hat einen Beleg** in `docs/stand/disziplin-matrix-belege.md`. Wo nichts belegbar war, steht ⬜; es wurde nicht geraten.
- **Unterschied zur Messlatte** (`plan/disziplin-vision-20-12.md`, 9 Bereiche, rund 150 Punkte je Disziplin gegen die volle Vision): Die Matrix zählt nur die 22 gemeinsamen Bauschritte, alle gleich gewichtet, und fragt „läuft im Standard und ist belegt“, nicht „ist die ganze Vision erreicht“. Darum liegen die Prozente höher. Die Messlatte bleibt die strengere Zahl für die Vision, die Matrix ist die Arbeitsliste.
- **Grenzen:** Die Belege stammen aus Code, Tests, Stempeln, Doku und vorhandenen Abnahmepaketen. Es wurden keine Tests und keine Messläufe gefahren und nichts neu im Spiel gesichtet. Zellen zu Bildqualität (Kamera, Figuren, Umgebung) stützen sich auf frühere Aufnahmen, nicht auf ein neues Hinsehen.

## Pflege

Wer einen Schritt abschließt, ändert die Zelle in `docs/stand/disziplin-matrix.json` (Status `E`, `T`, `O`, `N` und Beleg mit PR-Nummer oder Aufnahme) und ruft `node scripts/baue-disziplin-matrix.mjs` auf. Das Skript schreibt diese Datei, die Belege-Datei und die farbige HTML-Tabelle neu. Neue Schritte: in `spalten` ergänzen und in jeder Disziplin eine Zelle nachtragen; die Prozente sinken dann ehrlich.
