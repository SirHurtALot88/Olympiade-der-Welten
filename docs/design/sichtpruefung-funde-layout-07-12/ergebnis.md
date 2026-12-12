# Sichtprüfung 07.12.: Layout-Funde behoben

Reine Anzeige, Wertung unberührt. Prod-Build (`next build`, `tsx server.ts`, `OLY_AUSRUESTUNG=attribute`) auf frischer Kopie des Abbilds `live-save` (Death Peaches `D-P`), drei Fenstergrößen 1920×1080, 2560×1440, 1710×1112. Bilder in diesem Ordner: `vorher-<ansicht>-<breite>.png` (Stand `main`), `nachher-<ansicht>-<breite>.png`. Wächter-Läufe: `waechter-vorher.md`, `waechter-nachher.md` (gleiche 15 Ansichten, je 3 Größen, 132 Ansicht-Reiter-Prüfungen).

## Wächter-Ergebnis (15 Ansichten × alle Reiter × 3 Größen)

| Art | vorher | nachher |
|---|---|---|
| Seitenscroll | 32 | **0** |
| abgeschnittener Text | 302 | 86 (Rest siehe unten) |
| Plus/Minus ohne Farbe | 528 | 141 (Rest siehe unten) |
| Konsole / HTTP | 3 / 3 | 3 / 3 (Sell-Vorschau 409, nicht Teil dieses Auftrags, auf `main` inzwischen anders behandelt) |

## Funde

| # | Ursache | Änderung | Bilder |
|---|---|---|---|
| 1 Historie-Kopf | Regieband ist eine nicht umbrechende Flex-Zeile: fünf Reiter, sechs Kennzahlen, Spieltag, Kasse und „Weiter“ sind zusammen breiter als das Band (+77 px bei 1920, in em gemessen auch bei 2560 und 1710). | `historie-modern.css`: Kennzahl-Kacheln enger (Polster, Schrift 1,3 em), Reiter im Band mit `:has(.hi-bandkpis)` enger, Bandabstand kleiner. Nur Historie betroffen. Seitenbreite jetzt gleich Fensterbreite. | `vorher/nachher-historyV2-*` |
| 2 Einsatzliste | Zehn Zahlenspalten summierten 430 px, der Name blieb bei 46 px. | Zahlenspalten kompakter (332 px), „Ausr.“ und „bringt“ in einer Spalte übereinander, Name bricht auf zwei Zeilen um, „Beste: …“-Tipp bricht um (zwei Zeilen), Gegner-Duell enger. Feld und `ANTEIL_EIGEN_REIHIG` unberührt (Spaltenbreite des Kaders bleibt 28 vw). Namen: 142 px (1920), 166 px (2560), 83 px (1710, „Blood Cook / Brutta“ zweizeilig); kein Name mehr gekappt. | `vorher/nachher-lineup-*` |
| 5 Saisonstand | Feste Arbeitshöhe `100vh − 215 px` ignorierte Rahmen (32 oben, 48 unten) und Band. | `.ssm` bekommt die Höhe `100dvh − 81 px − 4,85 · --fb-u`, die Arbeitsfläche füllt den Rest. 0 px Scroll in allen drei Größen, alle Reiter. Dieselbe Formel in „Nach dem Spieltag“ (war +9/+34 px). | `vorher/nachher-seasonV2-*` |
| 4 mittlere Funde | Einzeilig gekappte Namen. | Umbruch auf zwei Zeilen (Ranks, Historie-Zeilen und Meisterkarten, Scouting-Warteschlange inkl. Sternezeile, Kredit-Untertitel, Leaders-Teamzeilen, Markt-Namen und Filterzeile, Training-Plan-Kader, Home-Kachelkopf, Bank und Teamnamen, Depth Chart, Gegner-Reiter); Team-Historie-Tabelle und Transfer-Raster auf Fensterbreite gerechnet; Markenzeichen in Historie-Zeilen unter 1800 px nur als Zeichen; Reiter „Sponsor“ in Kredite/Finanzen; Disziplin-Reiter in „Nach dem Spieltag“ enger. | `waechter-*.md` |
| 5 niedrige Funde | Farbe nur über Seitenregeln. | Delta-Baustein (`bc-delta`, `deltaKlasse`): Historie-Bilanz (`Cv`), Kasse, Einsatzliste „bringt“ und Belastungsabstand, „Abst.“ im Saisonstand, Fit-Zelle im Markt, Training-Heat und „Gebucht bisher“, Kredit „mit Kredit“. | – |

## Nicht erledigt oder bewusst gelassen (zur Einordnung)

- **Training-Band „Zur Taktik“** bleibt bei allen Größen gekappt: Das Band ist dort zu voll. Ein Versuch mit `flex: none` machte Seitenscroll (+65 px bei 2560) und wurde zurückgenommen. Braucht eine eigene Band-Entscheidung.
- Einsatzliste 1710: Formkarten-Knopfnamen und „Gegner“-Reiter („unbekannt“, „Opening Prep …“) weiter gekappt; Karten-Wert „+6,0“ (Kartenfarbe, kein Plus/Minus).
- Rest bei 1710: Home „Brightpaw“ (78 von 80), „Auf dem Spiel“, Historie-Deals (773 von 780), Markt „Big Red Machine“, Saison-Archiv Teamnamen bei sehr schmaler Spalte, Scouting „Brightpaw“, „D2 · gegen Wicked Wizards“; 2560 Leaders „W-W“ (26 von 28).
- Markt „Umschichten −13,0 C“ und „+1/+2/+3“ (Zeitachse) sind keine Gewinn/Verlust-Zahlen: bewusst ohne Farbe.
- `tsc` allein lief ohne die Heap-Einstellung des Servers in den Speicher; die Typprüfung des Prod-Builds war grün.
