# I-Spy-Assets (16.12.): Probe und Masse, 43 Generationen

Chris (16.12.): alle I-Spy-Assets bauen, auch die drei neuen Hüllen. Probe vor Masse; Masse nach Sichtung durch den Koordinator, je Skriptaufruf eine Gruppe. Nichts verdrahtet, keine Figuren oder Animationen.

Skripte: `scripts/pixellab-ispy-assets-16-12.py` (ein POST je Name, Befehl `bestelle <name>` oder `gruppe <g>`, Gesamtlimit 60), `scripts/schneide-ispy-probe-16-12.py` (Boden per Polygon bzw. Farbschlüssel wegschneiden, 0 Gen), `scripts/ispy-zustaende-16-12.py` (Tor-Riss, Tor-offen, Sternenuhr gelöst aus Bestand, 0 Gen), `scripts/ispy-kontaktbogen.py`. Rohbilder `data/generated/ispy-assets-roh/`, Protokoll `data/generated/ispy-assets-bestellung.json`. Fertige, benannte Bilder und Kontaktbögen unter `/mnt/project-files/ispy-assets/` (`final/`, `gesamt-kontaktbogen.png`).

## Ergebnis (38 brauchbare Bilder, alle Iso, 43 Gen, je 1,0)

- **Hüllen (4):** Gewölbekeller Wand und Gittertür-Ecke, Sternwarte Wand, Zeughaus Wand. Hallenböden gestrichen (Hallen sind gemalt; pixflux lieferte dicke Platten).
- **Deko (8):** Säule, Fasswand, Regalblock, Statue, Fackelständer, Kampfteppich, Paravent, Zettelstapel.
- **Fundorte, Möbel (11):** Truhe ×3 Stufen plus offen, Aktenschrank zu/auf, Schreibtisch zu/durchsucht, Bücherwand, Zeugenstuhl, Waage.
- **Fundorte, Mechanik/Spezial (7):** Spiegel, Kristall, Hebelpult, Gittertor, Spitzenfeld, Siegel mit Obelisk, Rammbock.
- **Sternenuhr, Tor, Hinweiswand, Tresor, Tisch (8):** Sternenuhr und gelöst (Umfärbung), Tor-Kammer, Tor angeschlagen und aufgebrochen (Skript), Hinweiswand mit Tresor, Tresor offen, Ablagetisch.
- Druckplatten: Plattenfeld aus der Takeshi-Welle (`takeshi-assets`) wiederverwenden, 0 Gen.

## Verworfen oder nur Reserve
Probe-Tor (fast frontal), Zeughaus-Wand v1 (wie Bücherregal), drei Böden, `t_tor_riss`/`t_tor_offen`/`g_sternenuhr_geloest` (andere Bauform als das Grundbild, deshalb Zustände per Skript).

## Lehren
- Wand- und Raumteile kommen als Raumecke mit Boden, dann wegschneiden statt neu bestellen. Prompt „corner section of a wall where two walls meet at a right angle“ liefert klaren Iso-Winkel.
- Möbel kommen oft auf einem Boden-Flicken; Polygon-Zuschnitt reicht. Zustände aus dem guten Bild ableiten, nicht neu bestellen (andere Geometrie).
- Offene Schwächen: Aktenschrank offen ist rostiger als geschlossen, Hebelpult zeigt Messgeräte statt Hebel (Hebel aus Hindernis-Kern nutzen), Stein-Schatten am Ablagetisch, am Tresorfuß ein Bodenrest.
