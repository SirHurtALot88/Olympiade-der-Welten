# Attribute gleichmäßig verteilt, Persönlichkeit gestreckt (nur neue Spiele)

## Chris, 29.12.

- „Was, wenn wirklich ca. 30 Spieler jeden Attributpunkt haben?“ und danach „bau das mal wirklich so um“.
- Persönlichkeit: „dann mach nicht 30%, aber streck mal um 20%“; 10 bis 29 soll etwa so voll sein wie 70 bis 89.

## So rechnet es (`lib/alter/attribut-verteilung.ts`)

Beim Anlegen eines Spiels, über Spielerliste plus freigeschaltete Werkstatt-Figuren:

- Jedes der zwölf Attribute rangtreu auf 1 bis 100, je Punkt gleich viele Spieler.
- Von Chris selbst verstellte Werte (gegen Liste bzw. Vorschlag) bleiben.
- Disziplinen, Gesamtwert, Marktwert, Gehalt ziehen als Unterschied mit. Eine Klasse zieht nur mit, wenn sie schon vorher aus den Werten folgte.
- Persönlichkeit: gerechnete Werte aus den alten Attributen, gestreckt (oben mal 1,2, unten je Wert 1,2 bis 1,9), als `Player.persoenlichkeitVersatz`. Festgelegte Zahlen bleiben. Die Schlitzohr-Schwelle wandert mit, Hitzkopf beginnt bei Aggressivität 82 statt 80 (bleibt bei rund 10 %).

Stempel `seasonState.attributVerteilung = "gleich"`. Rückweg: `OLY_ATTRIBUT_VERTEILUNG=alt` (nur beim Anlegen gelesen). Laufende Spiele ändern sich nie.

## Gemeinsamer Rang beim Anlegen (`lib/werkstatt/start-rang.ts`, 02.01.)

Disziplinwerte, Marktwert und Gehalt sind Rangwerte. Kommen Werkstatt-Figuren dazu (oder sind Werte verstellt), wird vor der Verteilung die ganze Welt gemeinsam gerankt. Vorher waren Draftpreise und Startgehälter zu hoch und fielen am 1. Spieltag auf einen Schlag. Nur neue Spiele, Rückweg `OLY_START_RANG=alt` (nur beim Anlegen gelesen).
