# Iso-Sicht: diagonale Richtungen der Figuren (12.12.)

Auftrag nach Chris' Freigabe vom 12.12. („Diagonalen auf jeden Fall“), Bezug `docs/design/kern-konzept-12-12.md` Abschnitt 3.3. **0 Generationen verbraucht:** `/balance` vor und nach dem Lauf 2894,046 (gleicher Wert), nur GET-Anfragen.

## Ergebnis

| Frage | Antwort | Beleg |
|---|---|---|
| Diagonale **Standbilder** ohne neue Generation abrufbar? | **Ja, für alle Figuren.** Alle acht Rotationen liegen bei PixelLab (`rotation_urls` mit south-east, south-west, north-east, north-west). | `GET /v2/characters/<id>`, 25 von 25 Figuren der Testteams |
| Diagonale **Animationen** ohne neue Generation abrufbar? | **Nur bei 7 von 25 Figuren.** Das sind die in 5-Richtungen-Erzeugung entstandenen Figuren (168er Pro-Figuren, Lava-Golem): Südost und Nordost mit je **9 Bildern** (die geraden Richtungen haben 17). Südwest und Nordwest gibt es auch dort nicht, sie werden gespiegelt (Kern-Konzept 3.3). | `animations[].directions[]` mit gefüllten `frames` |
| Alle übrigen (18 Figuren, alle 80er und Gram 104) | In den Animationsgruppen existieren nur Süd, Ost, Nord. **Diagonale Animationen müssen neu erzeugt werden.** | siehe Kostenschätzung |

Gespeichert wurden bisher nie Diagonalen: `scripts/figuren-sprites-export.py` kennt nur `ROTS = south/east/west/north` und `ANIM_DIRS = south/east/north`.

## Gewählte Teams

| Team | Kader | Quelle | Anmerkung |
|---|---|---|---|
| **Death Peaches** (D-P) | **14** | menschliches Team im aktuellen Spielstand CF1 (`live-save`, Stand 09.12.) | alle 14 haben walk/angriff/treffer/tod in Süd/Ost/Nord |
| **Vigilante Wranglers** (V-W) | **11** | menschliches Team im Spielstand vom 19.08.2026 (`new-game-1787123325719-swnjlk`), Kader dort vollständig | im aktuellen Spielstand haben nur 4 von 14 V-W-Spielern vollständige Figuren; in keinem aktuellen KI-Team sind alle Spieler vollständig, daher dieser ältere Kader |

Zusammen **25 Figuren**, ohne Überschneidung. Sie decken alle Größen des Bestands ab: 80 px (17), 128 px (Lava-Golem), 168 px (7, Pro-Figuren). Das Abbild wurde nur gelesen und danach gelöscht.

## Was neu im Repo liegt

- `public/sprites/figuren/<slug>/{south-east,south-west,north-east,north-west}.png` für alle 25 Figuren (100 Dateien).
- `public/sprites/figuren/<slug>/<name>-{south-east,north-east}.png` für die 7 Figuren mit Diagonalanimationen (Name wie die geraden Streifen, z. B. `walk-south-east.png`, `tod2-north-east.png`); Frames wie bei den geraden Richtungen zu einem Streifen zusammengesetzt. 27 Animationsgruppen, 54 Streifen.
- `data/generated/figuren-sprites.json`: je Figur `rotationen8`, je betroffene Animation `diagonalDirs`. Das bestehende Feld `rotationen` blieb unverändert (4 Richtungen), `lib/data/figurenSprites.ts` liest nur dieses, die Engine ändert sich nicht.
- `scripts/figuren-export-diagonalen.py` (nur GET) lädt die Diagonalen und führt den Index nach; Herkunft: gleiche `pixellabId` wie bisher, keine neue Figur.
- `scripts/baue-diagonalen-kontaktbogen.py` baut die Kontaktbögen.

Hinweis zu den Einzeldateien `quellen.json` je Figur: unverändert, die Quelle (PixelLab-ID, Animationsgruppen) ist dieselbe.

## Sichtprüfung

Kontaktbögen mit allen acht Richtungen (S, SO, O, NO, N, NW, W, SW; alle acht sind echte PixelLab-Rotationen) und darunter je Diagonalanimation das Mittelbild in SO/NO und in der Spiegelung als SW/NW: `docs/design/iso-diagonalen-12-12/bogen-01.png` bis `bogen-07.png`.

- Alle 25 Figuren: Blickrichtung stimmt in jeder der acht Richtungen; keine Drehung zur Kamera in NO/NW, Waffen und Merkmale (Pfeil und Bogen Camille, Schwert Ithuriel, Beil Draco, Stab Jorund, Flügel) bleiben erkennbar.
- Die diagonalen Animationen (Draco, Jorund, Lilithara, Krolach, Johanna, King Arlen, Lava-Golem) zeigen die richtige Pose und Richtung. Auffällig:
  - **Spiegelung (SW/NW aus SO/NO)** vertauscht die Händigkeit (z. B. Dracos Beil wechselt die Seite). Das ist derselbe Kompromiss wie bei West aus Ost und wurde bisher akzeptiert. Die Standbilder SW/NW sind echte Rotationen und müssen nicht gespiegelt werden.
  - **9 statt 17 Bilder:** Die diagonalen Streifen sind kürzer als die geraden. Die Engine muss die Abspielgeschwindigkeit je Streifen auf die Bildzahl normieren (nicht auf die gerade Richtung), sonst wirken sie doppelt so schnell.
  - Jorund `tod`/`tod2`: der Bestand enthält zwei Todesgruppen; die Diagonalen folgen derselben Benennung. Blut im Tod ist laut Regel erlaubt.

## Kostenschätzung für die fehlenden Diagonalanimationen

Voraussetzung: Chris gibt die Bestellung frei (neue Animationen). Preisregel aus `pixellab-stilprobe-figuren-07-12.md`: 8 Bilder (Treffer) 1 Generation je Richtung, 16 Bilder 1 Generation bis Canvas 92 px, ab 96 px 2.

| Umfang | Rechnung | Generationen |
|---|---|---|
| 12 Figuren mit Canvas unter 96 px | 12 × 4 Animationen × 2 Richtungen (SO, NO) | **96** |
| 6 Figuren mit Canvas 96 bis 104 px (Amber, Flimmera, Tyriana, Xelara, Inefinna, Gram) | Treffer 2, Walk, Angriff und Tod je 2 Richtungen × 2 Generationen = 14 je Figur | **84** |
| Lava-Golem (Walk, Angriff fehlen, Canvas 128) | 2 Animationen × 2 Richtungen, bis × 2 | 4 bis 8 |
| **Summe fehlend** | | **rund 184 bis 188** (untere Grenze bei durchweg 1 je Richtung: 148) |

Gerechnet über die Streifenhöhen im Repo: 96 + 84 + Lava-Golem 4 bis 8 = **184 bis 188**; wäre überall 1 je Richtung, wären es 148. Zum Vergleich: die Standbilder kosten nichts. Das Kern-Konzept hatte für zwei Testteams 240 geschätzt (30 Figuren × 4 × 2); die Zahl sinkt, weil sieben Figuren die Diagonalen schon haben.

## Nachtrag 12.12.: Diagonalanimationen der 18 Figuren bestellt (Freigabe Chris, 300 Generationen)

- **Bestellt:** Südost und Nordost für walk, angriff, treffer, tod der 18 Figuren (alyssa, amber, bubblegrim, camille, devlish, flimmera, gram, inefinna, ithuriel, lithara, lulu, rahel, rhyx-tal, runo, seraphene, tyriana, vision, xelara): 144 Aufträge (je ein POST, Modus pixminimax, an die bestehende Gruppe angehängt, Texte in `scripts/figuren-diagonalen-texte.json`, Protokoll `data/generated/figuren-diagonalen-bestellung.json`), dazu 1 Nachbestellung (Camille angriff NO). **Verbrauch Teil B: 175 Generationen** (1 je Richtung bei Canvas unter 96 px, 2 je Richtung bei Amber, Flimmera, Gram, Inefinna und teils Tyriana/Xelara).
- **Ergebnis:** alle 144 Streifen haben 17 Bilder (treffer 9), Richtung stimmt in allen. Streifenhöhe weicht je Richtung ab (wie schon bei S/O/N, z. B. Amber 96/92/100): die Engine muss die Höhe je Datei nehmen und am Fußpunkt verankern.
- **Bekannter Mangel:** Camille `angriff` Nordost, Bilder 5 bis 8: Dreiviertel-Drehung mit sichtbarem Profil und Augenblitz; auch die einmal nachbestellte Fassung zeigt das. Xelara `tod` Nordost: Brustemblem leuchtet durch den Rücken (Effekt).
- Kontaktbögen neu: `docs/design/iso-diagonalen-12-12/bogen-01.png` bis `bogen-07.png`. Lava-Golem (walk, angriff) bleibt offen.

## Nachtrag 12.12. (spaeter): zwei Mangel-Animationen repariert

- **Camille `angriff` Nordost:** Text geaendert (Angriff nach oben rechts, Ruecken und Kapuze bleiben zur Kamera, nur die Arme bewegen sich; Ruecken-Subjekt ohne Gesicht). Versuch 1 zeigte das Profil weiter, Versuch 2 ist sauber (alle 17 Bilder von hinten) und uebernommen.
- **Xelara `tod` Nordost:** Text ohne Emblem und ohne Leuchten ("nothing glows"). Versuch 1 ("no glow visible from behind") liess ein Leuchten am Kopf erscheinen, Versuch 2 ist ohne Leuchten und uebernommen.
- **Verbrauch: 4 Generationen** (je 1 je Versuch). Die API verlangt vor einer Neubestellung einer vorhandenen Richtung ein `DELETE .../animations?animation_group_id=...&direction=north-east`; die alten Streifen liegen weiter im Git.
- Kontaktbogen: `docs/design/iso-diagonalen-12-12/bogen-camille-xelara-repariert.png`, Streifen `camille-angriff-no-streifen.png`, `xelara-tod-no-streifen.png` (bogen-01 bis 07 zeigen noch den alten Stand dieser beiden).
- Der Mangel-Hinweis oben ("Bekannter Mangel") ist damit erledigt.
