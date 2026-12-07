# Figur Jolia Noireclair mit Eclair (07.12.)

**Freigabe:** Chris am 07.12., wörtlich: „hier gehts um das gimmick mit eclair das du im hintergrund siehst, die müsstest du noch mal updaten sie müsste es dann irgendwo mit sich tragen oder werfen etc“. Zuerst nur die Grundfigur mit QS, dann (Chris, 07.12.): „wenn die nach QS gut aussehen statte sie mit den bisherigen animationen aus … im hintergrund, reporte wenn alles durch ist mit screenshots“.

**Stand: fertig und im Spiel.** Neue Grundfigur mit Eclair am Gürtel, volles Kanon-Set (walk/angriff/treffer/tod, Süd/Ost/Nord), im Angriff wirft sie das Eclair, das in schwarze Splitter zerplatzt, dann ein Schwerthieb. Ersetzt unter `public/sprites/figuren/jolia-noireclair/` mit denselben Dateinamen. **22 Generationen** (Deckel 35).

Spieler: `player-2529-jolia-noireclair` (Rogue / Lizard, Assassin/Ninja/Trickster). In Chris' Spielstand ist sie derzeit vereinslos (Vertrag bei N-N zu Saisonende 1 ausgelaufen). Vorlage: `public/portraits/jolia-noireclair.jpg`.

Vergleichsblatt (Originalbild, alt gegen neu in 8 Richtungen 4×, neuer Angriffsstreifen, Eclair-Lupe 12×, Arena-Größe 1× und 2×):

![Vergleich](figur-jolia-eclair-07-12/vergleich.png)

Alle Animationen als GIF (3×, Spalten walk/angriff/treffer/tod, Zeilen Süd/Ost/Nord): `figur-jolia-eclair-07-12/jolia-animation.gif`.

## Weg

**Weg A (neue Grundfigur), der Kanon-Weg:** `POST /create-character-pro`, `create_from_concept` mit dem Porträt, 80×80, `template_id: custom`, `view: low top-down`, ohne Stilanker (`scripts/figuren-erzeuge-basis-charakter.py --nur-basis`). Weg B (nur die Angriffsanimation als Wurf auf der alten Figur) schied aus, weil Chris das Eclair sichtbar „mit sich tragen“ will; die alte Figur trägt keins.

Die alte Figur (`77752f9f-65e2-4d0b-b903-a245816108cd`, 31.10.) wurde nur mit dem Kurztext „Jolia Noireclair, a Rogue of race Lizard, archetype Assassin/Ninja/Trickster. Full body pixel art character.“ erzeugt. Der neue Text nennt die Merkmale des Bildes und das Eclair:

> Jolia Noireclair, a Rogue of race Lizard, archetype Assassin/Ninja/Trickster. Slender female black lizard warrior with a long crocodile-like black scaled head, glowing amber eyes and a row of sharp black spikes running down her head and back, wearing dark glossy black plate armor, holding two long straight dark steel swords, one in each hand. A large chocolate eclair pastry, long golden-brown choux bun with shiny black glaze on top, hangs clearly visible from her belt at her hip. Full body pixel art character.

Neue PixelLab-Figur: **`9fcae0d6-6b80-441b-b8c2-061e3c08f3d3`**, 80×80, 8 Richtungen. Tags jetzt `jolia-noireclair`, `nunchuckninjas`, `jolia-noireclair-eclair`; die alte Figur trägt statt `jolia-noireclair` den Tag `jolia-noireclair-superseded-07-12`, damit der Export (`figuren-sprites-export.py`: Tag gewinnt, `superseded` wird ausgelassen) die neue nimmt.

**Animationen:** je Gruppe zwei Bestellungen an dieselbe Gruppe: Süd+Ost mit Vorderseiten-Subjekt, Nord als eigene Rückenfassung (Rücken-Subjekt, `initial_pose` „standing with her back to the camera, two long swords held low“, Text beginnt mit „seen from behind, back to the camera the whole time, never turns around, face never visible“), Rezept aus `figuren-kader-dp-21-11.md`. Texte: `figur-jolia-eclair-07-12/animationen.json`, Skript `bestelle-animationen.py`.

## Kosten

| Bestellung | erwartet | gemessen (`usage.generations`) | Jobs |
|---|---:|---:|---|
| Grundfigur, `create-character-pro` 80×80 | 10 | **10,0** | `6dc8a423-5ac6-48f2-b2a3-8008b3495839` |
| walk Süd+Ost / Nord (16 Bilder) | 3 bis 6 | **2,0 / 1,0** | `3d532d2d…`, `41b5e110…` / `2889dfa7…` |
| angriff Süd+Ost / Nord (16) | 3 bis 6 | **2,0 / 1,0** | `a251a133…`, `a2349db7…` / `0869abeb…` |
| treffer Süd+Ost / Nord (8) | 3 | **2,0 / 1,0** | `695162bb…`, `205fd00c…` / `75ba3153…` |
| tod Süd+Ost / Nord (16) | 3 bis 6 | **2,0 / 1,0** | `d846987a…`, `9dd5e5d5…` / `e55a66a9…` |
| Reparaturen | 0 bis 4 | **0** (keine nötig) | |
| **Summe** | 25 bis 31 | **22,0** | |

Jede Richtung kostete 1 Generation: der Animations-Canvas blieb bei 80 (Ost, Nord) bzw. 88 px (Süd), also unter der 92-px-Grenze. `/balance`: vor der Grundfigur 4445,41 (im Lock vor dem POST 4443,41), danach 4433,41; vor den Animationen 4391,41, danach 4380,41. Die Differenzen bei den Animationen taugen nicht als Beleg, weil parallel ein anderer Agent über dasselbe Lock bestellte; maßgeblich sind die Job-Antworten. Jeder POST genau einmal, unter `flock /tmp/pixellab-bestell.lock`, nichts wiederholt (Wartezeit auf freie Job-Slots einmal, dabei nimmt PixelLab nichts an). Protokolle: `bestellung-basis.log`, `bestellung-basis-job.json`, `bestellung-animationen.log`, `bestellung-animationen.json`. Tags umstellen (`PATCH /characters/<id>/tags`) kostet nichts.

## QS der Standfigur (gegen das Originalbild, 3× bis 12× Lupe)

| Prüfpunkt | Ergebnis |
|---|---|
| Eclair sichtbar | **ja**, in 7 von 8 Richtungen an der rechten Hüfte (Nordwest verdeckt es der Körper, das passt zur Seite). Seite bleibt über alle Richtungen gleich. |
| Eclair als Eclair erkennbar | **knapp.** Goldbraunes Gebäck mit dunkler Oberseite, etwa 7×4 px bei 80×80 (in der Arena 4 bis 5 px). Nicht deutlich länglich, Glasur dunkelbraun statt schwarz, in Nordost sichelförmig. In Spielgröße ein goldener Fleck am Gürtel; seinen großen Auftritt hat es im Angriff. Farblich wie das Eclair im Originalbild. |
| Zwei Schwerter wie im Bild | **ja**, zwei lange, gerade dunkle Schwerter, eins je Hand (alte Figur: zwei kurze Klingen). In Nordost/Nordwest verdeckt der Körper das zweite. Keine doppelten Waffen. |
| Echsenkopf, Bernsteinaugen, Rückenstacheln | **ja**, langer Krokodilkopf wie im Bild, Bernsteinaugen in allen Vorderansichten, Stachelkamm auf Kopf und Nacken; Stacheln den Rücken hinunter nur angedeutet (wie bisher). |
| Drehfehler | **keine.** |
| Chibi-Stil wie Kanon | **ja.** Inhalt 54 px hoch (alt 53), großer Kopf, kurzer Körper, glänzendere Rüstung (näher am Bild). Süd durch die gespreizten Schwerter 61 px breit (alt 33). |
| Arena-Größe | Maßstab aus der Süd-Grundpose (`zeichnePixelFigur()`: Inhalt 52 px, Breite höchstens 60): neu 0,963, alt 0,981. Gleich groß wie bisher. |

**Urteil: bestanden** (trifft die Vorlage besser als die alte Figur, sauber gedreht); Mangel: Eclair im Stand nur knapp lesbar.

## QS der Animationen (jedes Bild, 2× bis 4×)

| Gruppe | Süd | Ost | Nord |
|---|---|---|---|
| `walk` | schleicht mit tief gehaltenen Schwertern, Eclair am Gürtel | geduckter Echsengang, Schwanz schwingt | durchgehend Rücken, keine Drehung |
| `angriff` | zieht das Eclair, hält es hoch, es zerplatzt in einem schwarzen Splitterkranz, dann Sichelhieb | wirft das Eclair nach rechts aus der Hand, Splitterfächer, Schwerthieb | durchgehend Rücken; dunkles Eclair über dem Kopf, platzt in Splitter, Sichelhieb |
| `treffer` | zuckt zurück, faucht (rotes Maul), Schuppensplitter fliegen | dito im Profil | durchgehend Rücken |
| `tod` | fremde Klinge fährt durch sie, bricht in die Knie, Blutlache mit zerquetschtem Eclair | stürzt nach vorn, Blutfontäne, liegt in der Lache | wird in den Rücken getroffen, sinkt nach vorn weg von der Kamera, liegt mit dem Kopf vom Betrachter weg in Blut und Eclair-Creme |

**Ergebnis: bestanden, keine Reparatur.** Richtung stimmt überall, keine Drehung zur Kamera in Nord (keine Bernsteinaugen, kein Maul), Eclair bleibt über alle Streifen auf derselben Hüftseite. Zwei Hinweise ohne Handlungsbedarf: im Süd-Tod ist kurz eine helle fremde Klinge zu sehen (die, die sie durchbohrt, so bestellt); in Nord-Tod Bild 8 bis 10 hebt sie beide Schwerter seitlich, der Kopf bleibt dabei Hinterkopf.

## Einbau

- Alte Fassung gesichert: `figur-jolia-eclair-07-12/alt/` (16 Dateien aus `public/`), dazu die 8 alten PixelLab-Rotationen in `alt-pixellab-8/`.
- `PIXELLAB_API_KEY=dummy python3.13 -I scripts/figuren-sprites-export.py --nur jolia-noireclair`: dieselben 16 Dateinamen. **Bildzahl unverändert** (17/17/9/17), Canvas im Index bleibt 80 (Rotationen). **Süd-Streifen jetzt 88 px hoch** (1496×88 statt 1360×80), Ost und Nord 80. Das ist wie bei den D-P-Figuren und Maru: der Motor rechnet die Bildbreite aus Streifenbreite durch Bildzahl, der Index braucht dafür keine Änderung.
- Index `data/generated/figuren-sprites.json`: nur der Jolia-Eintrag (neue `pixellabId`, neue `gid`s). `figuren-sprites-animationsarten.json`: vier neue Gruppen. `node scripts/baue-arena-figuren.mjs`: `battle-mode.figuren.js` unverändert. `python3.13 -I scripts/baue-figuren-fussabdruck.py`: nur Jolias Rahmen (`[80,10,13,70,66]` statt `[80,25,13,57,65]`).
- Herkunft: `public/sprites/figuren/jolia-noireclair/quellen.json` (neu, gleicher Inhalt wie `figur-jolia-eclair-07-12/quellen.json`).

## Prüfung

- `npx vitest run tests/arena-pixel-figuren.test.ts tests/battlefield-aufklaerungsnebel-bug69.test.ts tests/verhandlung-bild-sprite.test.tsx tests/saisonende-feier-seite.test.tsx --pool=forks --maxWorkers=2`: 36 grün, 5 übersprungen.
- `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: **Fingerabdruck gleich Soll (GESAMT 7149de1b9551)**.

## Aufnahmen aus der echten App (1920×1080)

Prod-Build (`npm run build`, dann `npm start`, kein Dev-Server) auf einer **Kopie** des aktuellen `live-save` (frisch laut `pruefe-spiegel-frische.ts`), alles unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800`. Weil Jolia im Spielstand vereinslos ist, legt `arena-vorbereiten.ts` auf der Kopie einen Kaderplatz bei D-P an, setzt Mini-DM auf Spieltag 2 und lässt die KI aufstellen; die KI hat Jolia selbst auf Platz 3 (Trick Fighter, Runde 3) gesetzt. Aufnahme: `app-aufnahme.sh` / `app-aufnahme.mjs`. `figurenStand()`: `alle: true`, `ohneGrundpose: []`, `ohneAlleBilder: []`.

- `figur-jolia-eclair-07-12/app/app-1920-aufstellung-mini-dm.png`: Aufstellungsseite, neue Figur in Jolias Karte
- `figur-jolia-eclair-07-12/app/app-1920-angriff-eclair-wurf.jpg`: Runde 3, Jolia im Profil wirft das Eclair
- `figur-jolia-eclair-07-12/app/app-1920-kampf-nord.jpg`: Kampf im Ring, Nord-Ansicht (Rücken)
- `figur-jolia-eclair-07-12/app/app-1920-tod.jpg`: K.o., Tod-Animation mit Blutlache
- `figur-jolia-eclair-07-12/app/app-jolia-lupe.png`: Ausschnitt um Jolia, neun Aufnahmen hintereinander (Gang, Eclair-Wurf, Kampf Nord, Tod)

Jolias Auftritt in der Mini-DM ist kurz (sie fällt nach gut zwei Sekunden), die Aufnahmen sind deshalb im 0,3-s-Takt als JPEG entstanden.

## Eigenheiten und Animationsvorschlag

Eigenheiten aus Bild und Namen („noir éclair“): schwarze Echsen-Assassinin, zwei Langschwerter, ein schwarz glasiertes Eclair, schwarze Splitter, die um sie fliegen; Rogue, also schnell und hinterhältig. Umgesetzt (Texte wörtlich in `animationen.json`):

| Gruppe | Süd/Ost | Nord |
|---|---|---|
| `walk` | „prowls forward low and fast like a stalking lizard, both long swords held low, tail swaying, the eclair bouncing on her belt, then returns to the starting pose“ | Rückenfassung: „prowls forward away from the camera, both swords held low, tail swaying …“ |
| `angriff` | „pulls the black-glazed eclair from her belt and hurls it at an enemy in front of her, it bursts into a spray of sharp black shards close in front of her, then she follows with a fast slash of her sword …“ | Rückenfassung: „shoulders stay square, head does not turn, hurls a black eclair overhead at an enemy beyond her at the top of the picture, it bursts into black shards, then a fast sword slash …“ |
| `treffer` | „recoils backward sharply as if struck by a heavy hit, flinching and hissing, a few black scale shards flying off, then steadies with her swords raised“ | Rückenfassung: „jolts forward away from the camera as if struck in the back …“ |
| `tod` | „is run through by a blade, drops both swords, falls to her knees and collapses face down onto the eclair on her belt, crushing it, black cream and blood splatter into a dark pool around her, she lies still“ | Rückenfassung: „is struck in the back, drops both swords, falls forward away from the camera face down into a pool of blood and black cream, lies still“ |

**Grenze des Sprites:** pixminimax zeigt das geworfene Eclair nur innerhalb des Canvas (in Ost fliegt es am rechten Rand aus dem Bild, in Süd und Nord platzt es direkt vor bzw. über ihr). Den Flug bis zum Gegner kann das Figuren-Sprite nicht abbilden.

## Was die Engine nicht als Sprite kann: Requisite und VFX (Vorschlag, nichts bestellt)

Die Arena zeichnet echte Geschosse heute nur für Fernkampf-Skills mit `projektil` (`shoot`, `barrage`; `arena-engine/52-01-kampf-mechanik.js`, „ECHTE PROJEKTILE“) und dann als Strich mit Punkt in Teamfarbe (`arena-engine/70-01-ui-effekte-zeit-livestand.js`, Abschnitt „Pfeile“). Jolias Grundangriff ist Nahkampf.

1. **Requisite „Eclair-Geschoss“**: schwarz glasiertes Eclair, etwa 16×8 px, Seitenansicht, transparent (`create-image-pixflux` bzw. `pixen`, etwa 1 Generation, frei bestellbar als Requisit). Ablage `public/sprites/arena/eclair_geschoss.png`, Herkunft in `public/sprites/arena/quellen.json`.
2. **VFX „schwarze Splitter“**: kurzer Splitterregen beim Aufschlag (`/vfx` lite, 1 Generation, Angebot bis 2×).
3. **Einbau, reine Anzeige**: Wenn Jolias `angriff`-Streifen startet, fliegt das Eclair-Sprite in wenigen Zehntelsekunden zum Ziel und platzt dort als Splitter-VFX. Keine Trefferentscheidung, kein Aufruf des Simulations-Zufalls, Zustand nur in einer WeakMap oder einem modulweiten Array (Fingerabdruck). Umfang: ein Modul in `arena-engine/`, danach `node scripts/engine-zusammensetzen.mjs`, Fingerabdruck prüfen.

## Dateien

- `figur-jolia-eclair-07-12/neu/`, `alt-pixellab-8/`: neue und alte Grundfigur, je 8 Richtungen; `alt/`: die ersetzten 16 Spieldateien
- `subjekte.json`, `animationen.json`, `quellen.json`, Bestellprotokolle (`bestellung-*.log`, `bestellung-*.json`)
- Skripte: `bestelle-animationen.py`, `baue-vergleich.py` (`python3.13 -I docs/design/figur-jolia-eclair-07-12/baue-vergleich.py docs/design/figur-jolia-eclair-07-12`), `arena-vorbereiten.ts`, `app-aufnahme.sh`, `app-aufnahme.mjs`
- Bilder: `vergleich.png`, `jolia-animation.gif`, `app/`

## Offen

- Requisite „Eclair-Geschoss“ und VFX „schwarze Splitter“ (oben), nur nach Freigabe.
- Eclair im Stand größer (z. B. in der Hand) nur, wenn Chris es in Spielgröße deutlicher will: neue Grundfigur 10 plus Animationsset 12.
