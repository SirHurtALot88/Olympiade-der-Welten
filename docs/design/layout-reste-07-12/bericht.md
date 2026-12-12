# Layout-Reste 07.12. (Rest aus PR #1982)

Prod-Build, Kopie des Live-Abbilds (Death Peaches, D-P), Seiten-Wächter für `trainingCompact` und `lineup` bei 1920×1080, 2560×1440, 1710×1112. Bilder: `vorher/bilder`, `nachher/bilder`; Wächter-Listen `vorher/seiten-waechter.md`, `nachher/seiten-waechter.md`. Seitenscroll: vorher und nachher 0 Funde.

## Training: Band-Knopf „Zur Taktik“
Ursache: Das Regieband trug Reiter, acht Kennzahlen, Saison, Kasse, Suche, Knopf und Taktgeber. Lösung nur über `.fb-band:has(.te-slot)` in `training-modern.css` (`rahmen.css` unverändert):
- Kennzahl „Trainingszentrum“ im Band entfällt (steht schon im Kopf der Trainingshalle),
- Reiter und Abstände im Band enger (wie bei der Historie),
- Knopf `flex: none`, keine Breitenkappung.

Gekappt (Wächter): vorher 9 Funde (3 Ansichten × 3 Fenster), nachher 0. Knopf sichtbar „Zur Taktik“ bei allen drei Größen.

## Einsatzliste (`einsatzliste-optik.css`)
- Formkarten-Knöpfe: Name bricht auf zwei Zeilen um (Karte etwas höher, Namenszeile feste Mindesthöhe). Funde „Blood Cook Brutta“: vorher 7 je Reiter-Sicht bei 1920/2560/1710, nachher 0.
- Reiter Gegner, „Platz gegen Platz“: leere Porträt-Rahmen entfallen, Namen und Rollenzeile brechen um (Namen 2, Rolle 3 Zeilen). „unbekannt“ und „Opening Prep …“: vorher 4 Funde bei 1920 und 1710, nachher 0.
- `ANTEIL_EIGEN_REIHIG`, `entzerre`, Kaderspalte 28 vw unberührt.

## Weiter offen (nicht Teil des Auftrags)
- Kaderliste bei 1710: Name „Blood Cook Brutta“ zweizeilig geklemmt (Höhe 33 von 49).
- Gegner-Kopfkarte bei 1710: „Terrible Teachers“ 94 von 102 Breite.
