# Steckbrief: Assets und PixelLab

## Ziel
Ein einheitlicher PixelLab-Stil für alle 20 Disziplinen: Figuren, Kulissen, Requisiten, VFX, Porträts. Alle Assets liegen lokal unter `public/sprites/`, Herkunft in `quellen.json`.

## Bibel-Leitplanken
- „Arena als Sportübertragung“: 2,5D, gekachelte Kulissen, keine Einzel-Bitmap als Feld; alle 20 Disziplinen im Look.
- „Arbeitsweise zu Konzepten“: Animationen als Baukasten (Schlag, Schuss/Zauber, Treffer, Niederschlag, Schubsen, Abwehr, Klettern, Steal/Rebound), nur für aktive Charaktere, in Monatsschüben mit Kostenschätzung zur Freigabe.
- „Gattung, Vorbilder, Ton“: Gewalt alles erlaubt, Blut, brutale Tode passend zum Charakter.

## Chris-Entscheidungen
- **Keine neuen PixelLab-Figuren oder -Animationen ohne ausdrückliche Freigabe für genau diesen Fall**; fehlende Pose vorschlagen mit Umfang und Kostenschätzung. Requisiten, Kulissen, VFX frei bestellbar.
- Eigener Kader (menschliche Teams): alle Figuren mit Basis-Animationen immer vorhanden. Reparaturen an bestehenden Animationen sofort nachbestellen.
- 07.12.: 5000 Generationen im Monat, höchstens 1200 für GMs, Sponsoren, Items; höchstens 1500 für Climbing/Takeshi-Kulissen; Rest für I-Spy/Breaking-Kulissen, Kader, Reparaturen. Mit Blick auf 1.0 gehen die Generationen künftig vor allem in Disziplin-Assets und Animationen.
- 07.12.: Haut, Ausschnitt, knappe Kleidung erlaubt, cool statt sexualisiert. Blut nicht in Angriff/Treffer einbacken (im Prompt nicht erwähnen); im Tod passend zur Kreatur.
- 12.12.: **Alle 20 Disziplinen im 2,5D-Look**, Hintergründe und Kulissen werden dafür (neu) bestellt; Altlasten wie das heutige Gewichtheben komplett neu.
- 12.12.: „wenn du zb assets erstellst etc bitte erst sichtprüfung machen bevor du sie als fertig meldest damit wir wissen sie funktionieren und sind im game auch sauber“. Ein Asset gilt erst nach selbst angesehener Aufnahme bzw. Darstellung im Spiel als fertig.

## Stand
- PR #2109: 4 Kommentatoren-Porträts (Gorrak wirkt zu jung, Neubestellung 1 Generation, Chris fragen).
- Diagonale Animationen (SO/NO) kosten ca. +67 %: **offen**, ob „mit Laufen zuerst“ oder nur Angriff/Treffer/Tod. Neue Figuren für Neyrissa und Keg (A-A): nur mit Freigabe.
- Animations-Pilot (Liste „benötigt / vorhanden“, zwei Testteams): **offen**, welche zwei Teams, fragt der PM.

## Offene Aufgaben
1. Kulissen und Hintergründe für 2,5D je Disziplin (nach Konzept, Kostenschätzung vorher).
2. Baukasten-Animationen: Liste und Kosten je Schub an Chris.
3. Doppelnutzung von Animationen über Disziplinen suchen (Angriff in TDM, Mini-DM, Rempeln).
4. Porträts und Wappen stets reviewen (rassengerecht, Geschlecht, Büste, kein Markenzeichen).

## Wichtige Dateien und Regeln
- `docs/regeln/pixellab.md` (Bestellregeln, Rahmen), `public/sprites/`, `quellen.json`
- `scripts/pixellab-gm-portraets.py`, `scripts/lib/pixellab_api.py` (nicht für Bestellungen benutzen)
- `docs/design/pixellab-gm-sponsor-items-07-12.md`

## Was ein Agent hier NIE tun darf
- Figuren oder Animationen ohne Freigabe bestellen (auch nicht „probeweise“); einen POST wiederholen.
- Bestellen ohne Kostenschätzung, `/balance`, `flock /tmp/pixellab-bestell.lock`, Stilprobe und Protokoll.
- Assets aus OpenGameArt/Kenney, Canvas-Primitive oder alte Szenen-HTMLs verwenden; zur Laufzeit von PixelLab nachladen.
- Ein Asset „fertig“ melden, ohne es selbst im Spiel angesehen zu haben.
- Blut in Angriff/Treffer einbacken oder Haut „entschärfen“.
