# PixelLab-Figur Bluschel (07.12.)

**Freigaben (Chris, 07.12.):**
- Erste Freigabe, wörtlich: „bleib beim alten chibi look mit 80px probier das mal mit bluschel“. Danach zunächst nur die
  Grundfigur mit QS, keine Animationen.
- Zweite Freigabe nach der Durchsicht, wörtlich: „mach das in ruhe dann fertig und wenn die nach QS gut aussehen statte
  sie mit den bisherigen animationen aus“. Dazu (über den Koordinator): eine neue Grundfigur wegen der QS-Mängel und ein
  Deckel von **45 Generationen** für Bluschel insgesamt.
- Regel vom selben Tag: Die Eigenheiten eines Charakters sollen sich in der fertigen Figur und in ihren Angriffen und
  Bewegungen wiederfinden.

Gilt nur für diese eine Figur (`player-2967-bluschel`, Tactician / Dragon, Subklasse Jungle).

**Ergebnis:**
- Bluschel ist als Kanon-Figur eingebunden: zweite Grundfigur `1ca21551-1179-4714-91c6-77419d71e2be` mit
  walk/angriff/treffer/tod in Süd, Ost und Nord.
- Verbraucht: **40 von 45 Generationen** (zwei Grundfiguren je 10, Animationen 18, Reparatur 2).
- Fingerabdruck unverändert, Figurentests grün.
- Bluschel steht in keinem Team (freier Spieler im aktiven Spielstand). Er erscheint deshalb automatisch in der Arena,
  sobald ihn ein Team aufstellt; die Zuordnung läuft wie bei allen Figuren über den Namens-Slug der Spieler-ID.

![Vergleichsblatt](figur-bluschel-07-12/vergleichsblatt.png)

Weitere Blätter:
- `figur-bluschel-07-12/vergleich-v1-v2.png`: erste gegen zweite Grundfigur, je 8 Richtungen.
- `figur-bluschel-07-12/animationen-bogen.png`: alle 12 Streifen, jedes zweite Bild, ×2.
- Arena-Aufnahmen unter `figur-bluschel-07-12/app/` (siehe „Sichtprüfung“).

## Weg

Kanon wie bei den D-P-Figuren (`docs/design/figuren-kader-dp-21-11.md`) und allen Tierfiguren. Leviathan, Mushu,
Brightpaw, Barkwing und Fyrn sind per `GET /characters/<id>` geprüft: alle `template_id: custom`,
`view: low top-down`, 80×80.

```sh
PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock python3 -I scripts/figuren-erzeuge-basis-charakter.py docs/design/figur-bluschel-07-12/subjekte.json bluschel --nur-basis --tag bluschel
PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock python3 -I scripts/figuren-erzeuge-basis-charakter.py docs/design/figur-bluschel-07-12/subjekte.json bluschel --character-id 1ca21551-1179-4714-91c6-77419d71e2be --warte-animationen --protokoll docs/design/figur-bluschel-07-12/bestellung-animationen.json
PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock python3 -I scripts/figuren-repariere-richtung.py docs/design/figur-bluschel-07-12/reparatur-auftraege.json --protokoll docs/design/figur-bluschel-07-12/reparatur-bestellungen.json
PIXELLAB_API_KEY=dummy python3 -I scripts/figuren-sprites-export.py --nur bluschel
node scripts/baue-arena-figuren.mjs
```

**Grundfigur:**
- `POST /create-character-pro` mit `method: create_from_concept` und dem Originalbild `public/portraits/bluschel.jpg`.
- `image_size` 80×80, 8 Richtungen, `template_id: custom`, `view: low top-down`, keine Stilangaben.
- **Warum `template_id: custom`:** PixelLab bietet für Vierbeiner `bear`/`cat`/`dog`/`horse`/`lion` an. Diese Vorlagen
  bringen ein Skelett und hängen „, on all fours“ an die Beschreibung. Gewählt wurde trotzdem `custom`, wie bei allen
  Bestands-Tierfiguren: Wir bestellen nur skelettfreie `pixminimax`-Animationen, und kein Hunde- oder Pferdeskelett passt
  zu einem geflügelten Drachen. „It stands on all four legs“ steht stattdessen im Text, so wie bei Mushu und Brightpaw.
- Beschreibung, Subjekte und Aktionstexte: `figur-bluschel-07-12/subjekte.json`. `beschreibung` ist die zweite Fassung,
  `beschreibung_v1` die erste.

**Neu am Kanon-Skript (`scripts/figuren-erzeuge-basis-charakter.py`):** Hat ein Eintrag einen Block `nord`, gehen die
Animationen in zwei Schritten raus:
1. Je Gruppe zuerst Süd und Ost mit dem normalen Subjekt.
2. Sobald die fertig sind, Nord an dieselbe Gruppe (`animation_group_id`), mit Rücken-Subjekt, Rücken-Startpose und
   eigenem Text.

Das ist die Lehre aus der D-P-Reparatur vom 21.11., diesmal gleich bei der Erstbestellung angewendet: Alle vier
Nord-Streifen saßen im ersten Versuch. Die Kosten je Richtung sind dieselben. Außerdem neu im Skript:
- `--protokoll` schreibt `usage.generations` je Job.
- `--trocken` gilt jetzt auch mit `--character-id`. Vorher hätte ein Trockenlauf mit `--character-id` echte Animationen
  bestellt.

## Kosten

Jede Zahl stammt aus `usage.generations` der Job-Antwort. Jeder POST ging genau einmal raus, alles unter
`flock /tmp/pixellab-bestell.lock`.

| Bestellung | erwartet | gemessen | Jobs / Protokoll |
|---|---:|---:|---|
| Grundfigur v1 (`a7fb2d54-…`, verworfen) | 10 | **10,0** | `7d7ff655-…`, `bestellung-basis-v1.json` |
| Grundfigur v2 (`1ca21551-…`, eingebunden) | 10 | **10,0** | `84ea5c2b-…`, `bestellung-basis-v2.json` |
| walk Süd+Ost (16 Bilder) | 2 bis 4 | **3,0** | `bestellung-animationen.json` |
| angriff Süd+Ost (16) | 2 bis 4 | **3,0** | 〃 |
| treffer Süd+Ost (8) | 2 | **2,0** | 〃 |
| tod Süd+Ost (16) | 2 bis 4 | **3,0** | 〃 |
| walk / angriff / tod Nord (16) | je 1 bis 2 | **je 2,0** | 〃 |
| treffer Nord (8) | 1 | **1,0** | 〃 |
| Reparatur treffer Süd und Ost (8) | 2 | **2,0** | `reparatur-bestellungen.json` |
| **Summe** | 41 geschätzt (10 + 10 + 21) | **40,0** von 45 | |

**`/balance`:**

| Abschnitt | vorher | nachher | Differenz |
|---|---:|---:|---:|
| Grundfigur v1 | 4459,41 | 4449,41 | 10 |
| Grundfigur v2 | 4411,41 | 4401,41 | 10 |
| Animationen | 4352,41 | 4334,41 | 18 |
| Reparatur | 4296,41 | 4294,41 | 2 |

Jede Differenz deckt sich mit den Jobs. Zwischen den Abschnitten liefen fremde Bestellungen.

**Größe der Animationsstreifen:**
- Süd: 88 px. Mit 16 Bildern kostet das 1 Generation je Richtung.
- Ost: 112 px, je 2 Generationen.
- Nord: 96 px, je 2 Generationen.
- Treffer (8 Bilder) kostet immer 1.

## QS der Grundfigur gegen das Originalbild (3×- bis 6×-Lupe)

**Erste Grundfigur (verworfen, `grundfigur-v1/`):**
- Form, vier Beine, Richtungen und Chibi-Stil bestanden.
- Der Körper war kühles, gesättigtes Mint (`#abecc2`). Das Original ist warmes, blasses Salbei- bzw. Pistaziengrün
  (`#d6d5b7`, `#afaa80`).
- Die Flügel waren zu klein, die Mähne ein kurzer Stachelkamm.
- In PixelLab ist sie jetzt als `bluschel-superseded` getaggt, damit der Export sie überspringt.

**Zweite Grundfigur (eingebunden, `grundfigur-v2/`).** Text zusätzlich „muted warm sage/pistachio green body (not mint),
very large pale petal wings, long swept-back feathery leaf mane, pink sheen on the front of the neck“.

| Kriterium | Ergebnis |
|---|---|
| **Farbe** | **erfüllt.** Körper Salbei/Pistazie (`#b3c78c`, `#a5ba7f`, Schatten `#718a61`) wie im Original statt Mint. |
| **Flügel** | **erfüllt.** Deutlich größer als bei v1, weiß mit rosa Hauch und grünem Ansatz wie im Bild. |
| **Mähne** | **erfüllt.** Lange, nach hinten gestrichene Blattmähne mit rosa Spitzen statt Stachelkamm. |
| **Rosa Schimmer** | **erfüllt.** Rosa an Halsvorderseite und Brust, in den Seitenansichten als Streifen vorn am Hals wie im Original. |
| **Markenzeichen in allen Richtungen** | **erfüllt.** Gezählt je Rotation (deckende Pixel): Flügel 261 bis 490 helle Pixel, rosa Anteile 285 bis 480 in jeder Richtung. Auch in Nord ist Rosa an Mähne und Flügelansatz zu sehen (476). Die Mähne ist in allen acht Richtungen sichtbar. |
| **Vier Beine** | **erfüllt.** In Ost, West, Südost und Südwest vier Beine; in Süd die Vorderbeine; in Nord die Hinterbeine. Keine zusätzlichen Gliedmaßen. |
| **Drehfehler** | **keine.** West ist ein sauberes Gegenstück zu Ost. Nord, Nordost und Nordwest zeigen den Rücken. |
| **Chibi-Stil** | **erfüllt, etwas weniger chibi als v1.** Großer Kopf, kompakter Körper, kurze Beine; sitzt zwischen Barkwing/Fyrn und Mushu. |
| **Rahmen 80×80** | **knapp erfüllt.** Die Schweifspitze reicht in Ost bis x = 1 und in West bis x = 78: 1 px Rand, nichts abgeschnitten. Alle anderen Richtungen haben 4 px Rand oder mehr. |

**Urteil:** Die zweite Grundfigur ist klar besser und trifft die Vorlage. Sie wurde eingebunden.

## QS der Animationen (Bild für Bild, ×2)

| Animation | Süd | Ost | Nord |
|---|---|---|---|
| **walk** | sauber, Beine und Flügel wippen | sauber, vier Beine im Schritt, Schweif schwingt | Rücken in allen 17 Bildern, keine Drehung |
| **angriff** | Blütenblattsturm als Ring um ihn, zurück zur Grundpose | Sturm wirbelt nach vorn und um ihn, Blick bleibt rechts | Rücken in allen Bildern, Blätter fliegen nach oben zum Gegner |
| **treffer** | **repariert**, siehe unten | **repariert**, siehe unten | Blätter stieben ab, Flügel kurz gefaltet, ab Bild 5 wieder Grundpose |
| **tod** | welkt, färbt sich braun-orange, sinkt flach zusammen | welkt, sackt seitlich zu Boden, liegt still | Rücken, welkt und sinkt flach, keine Drehung |

- **Reparatur treffer Süd und Ost:** Im ersten Lauf blieben die Flügel am Ende vor dem Körper eingefaltet. Beim Rücksprung
  in die Grundpose wäre das ein sichtbarer Sprung gewesen. Beide Richtungen wurden mit
  `scripts/figuren-repariere-richtung.py` neu bestellt (je 1 Generation; Text „wings stay spread open … never folded in
  front of the body“). Jetzt enden sie in der Grundpose.
- **Restbefund tod:** Die Figur welkt und färbt sich braun bis rostorange, zerfällt aber nicht sichtbar in einzelne
  Blätter. Sie liegt am Ende als flacher, welker Drache da. In Süd und Ost blitzt der rosa Schimmer in Bild 1 bis 2 noch
  einmal kräftig auf, bevor er erlischt. Beides passt zum Charakter. Nicht nachbestellt, weil das keine Drehung und kein
  Bruch ist; eine weitere Tod-Bestellung kostete 2 je Richtung.

## Eigenheiten und Aktionstexte (bestellt)

**Eigenheiten Bluschels**, aus dem Originalbild und den Spielerdaten (Tactician / Dragon, Subklasse Jungle, Fearless,
Cool, Ambitious, Egomaniac, ColdBlooded):
- Ein Drache, der aus Blütenblättern *besteht*, nicht nur damit geschmückt ist.
- Durchscheinende Blütenblatt-Flügel, federartige Blattmähne, rosa Schimmer an Hals und Brust, langer Blattschweif.
- Ruhig, elegant, kaltblütig: Er kämpft nicht mit Klauen und Feuer, sondern mit den eigenen Blättern.

Umgesetzt in den Animationen:
- **Bewegung:** leichtfüßig, die Flügel wippen wie Blüten im Wind.
- **Angriff:** ein Blütenblattsturm aus den Flügeln.
- **Treffer:** Blätter stieben vom Körper ab.
- **Tod:** er welkt wie eine Blume.

Die Texte stehen wortgleich in `figur-bluschel-07-12/subjekte.json`.

| Art | Süd / Ost |
|---|---|
| `walk` | The petal dragon walks forward lightly on all four legs with a graceful steady stride, its translucent petal wings bobbing like blossoms in the wind, the leafy mane and long petal tail fluttering behind it, then returns to the starting pose |
| `angriff` | The petal dragon plants its four legs, spreads its large petal wings wide and beats them forward once, unleashing a swirling storm of pale green and pink petals that sweeps at an enemy in front, the petals whirling close around it and staying in the picture, then folds its wings and returns to the starting pose |
| `treffer` | The petal dragon recoils backward sharply as if struck by a heavy hit, a puff of loose petals bursting off its body, it flinches and folds its petal wings around itself, then steadies (Süd und Ost danach ersetzt, Texte in `reparatur-auftraege.json`) |
| `tod` | The petal dragon is struck down: its pink shimmer fades and its petals turn brown and wilted, its petal wings droop and crumble, its four legs buckle and it sinks to the ground, then its whole body falls apart into a heap of withered brown leaves that settle and lie still |

| Art | Nord (Rückenansicht) |
|---|---|
| Subjekt | a small chibi petal dragon seen from behind: the back of its long swept-back leafy petal mane, its muted sage-green petal-covered back, two very large translucent pale petal wings and a long leafy petal tail |
| Startpose | standing on all four legs with its back to the camera, wings raised |
| `walk` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon walks away from the camera on all four legs with a light steady stride, petal wings bobbing, leafy tail swaying, then returns to the starting pose |
| `angriff` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon spreads its petal wings and beats them once, sending a swirling storm of pale green and pink petals at an enemy beyond it at the top of the picture, then folds its wings and returns to the starting pose |
| `treffer` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon flinches from a heavy hit, a puff of loose petals bursting off its back, wings folding for a moment, then steadies in the starting pose |
| `tod` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon's petals wilt and turn brown, its wings droop and crumble, it sinks down forward away from the camera and falls apart into a heap of withered brown leaves, lying still |

## Einbindung

- **`public/sprites/figuren/bluschel/`:**
  - 4 Grundposen (south/east/west/north).
  - 12 Animationsstreifen (walk/angriff/tod je 17 Bilder, treffer 9).
  - `quellen.json` mit Herkunft, PixelLab-ID, Jobs, Reparaturen und der verworfenen ersten Fassung.
- **`data/generated/figuren-sprites.json`:** ein neuer Eintrag `bluschel`, 367 auf 368 Figuren. Kein anderer Eintrag
  hat sich geändert.
- **`data/generated/figuren-sprites-animationsarten.json`:** die vier neuen Gruppen mit ihrer Art, Quelle `gespeichert`.
- **`public/mockups/battle-mode.figuren.js`:** neu gebaut. Bluschel ist über den Spielernamen zugeordnet; die Zuordnung
  läuft über den Namens-Slug `player-2967-bluschel` → `bluschel`.
- Nichts wird zur Laufzeit von PixelLab geladen.

## Prüfung

- `npx vitest run tests/arena-pixel-figuren.test.ts tests/battlefield-aufklaerungsnebel-bug69.test.ts tests/verhandlung-bild-sprite.test.tsx --pool=forks --maxWorkers=2`:
  32 grün, 5 übersprungen. Die übersprungenen Browser-Fälle des Nebel-Tests werden auch ohne diese Änderung
  übersprungen.
- `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: **„Fingerabdruck gleich
  Soll (GESAMT 7149de1b9551)“**. Die Figur ist reine Anzeige; ihre Größe kommt weiter aus den Spielerdaten.

## Sichtprüfung (1920×1080)

**Warum nicht über einen Spieltag:** Bluschel steht im aktiven Spielstand (`live-save` vom 07.12., 10:40) in keinem
Kader. Eine Aufnahme über einen Spieltag hätte einen Eingriff in eine Spielstand-Kopie gebraucht.

**Stattdessen:** Aufgenommen wurde die Arena-Seite, die die App einbettet (`public/mockups/battle-mode.html`, Motor und
Figurentabelle wie in der App). Dazu dient `scripts/screenshot-kader-figuren.mjs`, das schon die D-P-Kaderprüfung vom
21.11. benutzt hat, gelaufen unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800`.
- Heimkader: Bluschel, Mushu, Brightpaw, Barkwing, Fyrn, Zyra (`figur-bluschel-07-12/baue-kader.mjs`).
- Im Skript ist der Browserpfad repariert: Der feste Chromium 1194 existiert nicht mehr.

**Ergebnis:**
- `figurenStand()` meldet in allen drei Disziplinen `ohneGrundpose: []` und `ohneAlleBilder: []`, keine Seitenfehler.
- Aufnahmen unter `figur-bluschel-07-12/app/`: `staffel-*`, `hockey-*`, `tdm-*` (je Start, Lauf, nur Spielfläche).
- Ausschnitte ×3: `tdm-ausschnitt-3x.png` (Bluschel im Lauf nach Osten neben Mushu, Brightpaw, Barkwing, Fyrn) und
  `hockey-ausschnitt-3x.png`.
- In der Staffel liegt im Bild „Lauf“ eine Einblendung über dem Startpulk. Bluschel ist dort in der Läuferkarte und im
  Pulk zu sehen, aber verdeckt.
