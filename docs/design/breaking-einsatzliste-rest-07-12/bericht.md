# Breaking-Einsatzliste, Reste (07.12.)

Prod-Build auf Kopie des Live-Abbilds (Death Peaches, `D-P`; in der Kopie Spieltag 4 gesetzt, damit Breaking Disziplin 1 ist). Reine Anzeige, Wertung unberührt.

## Befunde vorher (`vorher-breaking-*.png`, `vorher-breaking-messung.jsonl`)
- 2560×1440: `entzerre` rechnete die untere Grenze der Karten ohne die Beschriftung („Folter-Kette: …“); die unterste Karte (Unbroken) lag über der Beschriftung (hinwUeber 1, z 0,86).
- 1920×1080: Feld ohne Überlappung (Kartenraster, z 1); eng war der Formkarten-Block: der Spielername auf den Formkarten („Blood Cook Brutta“) wurde in der zweiten Zeile gekappt (Karte 84 von 92 px).
- 1710×1112: ohne Fund im Feld.

## Änderungen
- `EinsatzlisteModern.tsx` `entzerre`: deckt das gefundene Ergebnis die Beschriftung, läuft die Suche einmal erneut mit freigehaltenem Streifen unten (`schutz`); sonst unverändert. `ANTEIL_EIGEN_REIHIG` unberührt.
- `einsatzliste-optik.css`: Formkarten-Knopf `height` clamp(94px, 5.1vw, 132px) (vorher 84/4,6vw/122), damit zwei Namenszeilen passen.

## Nachher (`nachher-breaking-*.png`, `nachher-breaking-messung.jsonl`)
Breaking: bei allen drei Größen 0 Überlappungen, Beschriftung frei (2560: z 0,74), kein Seitenscroll, kein gekappter Formkarten-Name.
Stichproben (`nachher-<disziplin>-*`, je 1920/2560/1710): Hockey, Football, Klettern (Bahn), Showcase (Bühne), Mini-DM, Basketball: keine Überlappung, Beschriftung frei, kein Seitenscroll. Nicht geprüft: Spurt (Disziplin 2).
Nebenwirkung: Basketball bei 1080 ist das Feld etwa 19 px niedriger (159 px, Karten z 0,84), ohne Überlappung.

## Seiten-Wächter `lineup` (`waechter/`)
Keine Funde im Feld oder Einsatz-Block, kein Scroll, keine Überlappung. Übrig, nicht Breaking-bezogen und schon vorher da: Plus/Minus-Chips der Kader-Tabelle (farbig hinterlegt, Fehlalarm) und bei 1710 der Name „Blood Cook Brutta“ in der Kader-Tabelle mit „…“ gekappt.
