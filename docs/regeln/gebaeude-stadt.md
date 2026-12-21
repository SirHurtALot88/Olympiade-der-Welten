# Gebäude-Stadt (Chris, 21.12.)

Chris, sinngemäß: Das Stadion als einzelner Punkt, dazu je Gebäude und Stufe ein kleines Bild, das mit jeder Stufe größer und cooler wird, damit man unten eine eigene kleine Stadt in unserem Look hat.

- **Wo:** Seite Gebäude (`view=facilitiesOverviewV2`), unten links, Reiter **Stadt** (Standard) und **Arena**. Code `app/foundation/facilities-v2/GebaeudeStadt.tsx`, CSS am Ende von `gebaeude-modern.css`. Nur Anzeige: die Stufe kommt aus `FacilityRowView.level`, Klick wählt das Gebäude wie in der Liste, das Stadion öffnet den Arena-Reiter.
- **Bilder:** `public/sprites/gebaeude-stadt/<gebaeude>_<stufe>.png` (8 Gebäude × 5 Stufen) plus `stadion.png` und `boden.png`; Größen in `gebaeude-stadt-sprites.ts` (erzeugt vom Schneide-Skript). Herkunft `quellen.json`.
- **Skripte:** `scripts/pixellab-gebaeude-stadt-21-12.py` (Bestellung, je Gebäude ein Aufruf, Limit im Skript), `scripts/schneide-gebaeude-stadt-21-12.py` (Bodenplatte wegschneiden, Größen schreiben), `scripts/gebaeude-stadt-boden-21-12.py` (gemalter Boden).
- **Stil:** isometrisch, freigestellt ohne Platte, gemalter Boden mit geschwungenem Weg, keine Kacheln, keine Gitter-Anordnung. Neue Gebäude: eine Zeile in `PLAETZE` (x, Fußpunkt) und fünf Bilder.
- **Marketing-Zentrale** (`marketing_center`, PR #2874) hat Bilder und Platz; sie erscheint, sobald eine Zeile mit der Kennung da ist. Das alte Arena-Gebäude steht nicht in der Stadt (das Stadion ersetzt es).
- **Nicht drin:** Bau-Animation, Zustand (Verschleiß) im Bild, Stufen des Stadions (ein Bild für alle Stufen).
