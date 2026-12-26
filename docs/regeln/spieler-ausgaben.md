# Ausgaben der Spielerliste

Chris, 26.12. (Bauplan Spieler-Werkstatt, Schritt 1): Neue und geänderte Spieler gelten nur in neuen Spielen, laufende Spiele bleiben unverändert. Jedes Spiel behält die Ausgabe, mit der es begonnen hat, ein neues Spiel nimmt immer die neueste.

## So ist es gebaut

- Ein Spielstand trägt **seine Spieler vollständig** (Tabelle `players`, je Spieler eine volle Zeile, Marke `spielerListeImStand` in `game_metadata`). Er liest keine Spieler aus `player_catalog`.
- Die Grundwerte (Baselines) kommen weiter aus `player_baseline_catalog` plus eigene Zeilen, aber **nur für die Spieler des Stands**. Der Katalog wird nur ergänzt, nie überschrieben.
- Neue Spiele lesen die Dateien im Repo (`loadImportedPlayerStats`) und dazu die in der Werkstatt freigeschalteten Figuren (`<Volume>/werkstatt/freigeschaltet.json`, `docs/regeln/spieler-werkstatt.md`). Die Nummer steht in `seasonState.spielerAusgabe` (`SPIELER_AUSGABE_AKTUELL`, plus deren `stand`; `spielerAusgabeFuer`); ohne Stempel: Ausgabe 1.
- Beim Laden füllt die Attributtabelle nur Blöcke, die einem Spieler ganz fehlen.
- Altstände mit Differenz-Zeilen (`storage: "delta"`) lesen noch den Katalog und werden beim nächsten Speichern vollständig.

## Regeln für eine neue Ausgabe

- `SPIELER_AUSGABE_AKTUELL` hochzählen (Repo-Dateien). Freischaltungen zählen ihren `stand` selbst. Neue Figuren rechnen keine Marktwerte der vorhandenen Spieler neu; in der Werkstatt geänderte Spieler („Alle Spieler“) bekommen nur ihre eigenen neu.
- Marktwerte nur für die neue Ausgabe neu rechnen. Kein Weg schreibt in bestehende Spielstände.
- Neue Werte je Spieler, die beim Laden aus einer Datei nachgeschlagen werden, sind verboten: sie gehören in den Spieler oder den Spielstand. Bilder und Figurengröße (`getPlayerGroesse`, reine Zeichnung) dürfen weiter aktuell gelesen werden.
