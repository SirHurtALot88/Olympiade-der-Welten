# Figur Jolia Noireclair mit Eclair (07.12.)

**Freigabe:** Chris am 07.12., wörtlich: „hier gehts um das gimmick mit eclair das du im hintergrund siehst, die müsstest du noch mal updaten sie müsste es dann irgendwo mit sich tragen oder werfen etc“.
**Umfang nach Chris' Änderung am selben Tag:** erst nur die neue Grundfigur (8 Richtungen) mit QS, **keine Animationen, keine Ersetzung** unter `public/sprites/figuren/jolia-noireclair/`. Die bisherige Figur bleibt im Spiel, bis Chris die neue gesehen hat.

Spieler: `player-2529-jolia-noireclair` (Rogue / Lizard, Assassin/Ninja/Trickster, PixelLab-Tag `nunchuckninjas`). Vorlage: `public/portraits/jolia-noireclair.jpg`.

Vergleichsblatt: `figur-jolia-eclair-07-12/vergleich.png` (Originalbild, alt gegen neu in 8 Richtungen 4×, Eclair-Lupe 12×, Arena-Größe 1× und 2×).

![Vergleich](figur-jolia-eclair-07-12/vergleich.png)

## Weg

**Weg A (neue Grundfigur), der Kanon-Weg:** `POST /create-character-pro`, `create_from_concept` mit dem Porträt, 80×80, `template_id: custom`, `view: low top-down`, ohne Stilanker (`scripts/figuren-erzeuge-basis-charakter.py --nur-basis`). Weg B (nur die Angriffsanimation als Wurf auf der alten Figur) scheidet aus, weil Chris das Eclair sichtbar „mit sich tragen“ will; die alte Figur trägt keins.

Die alte Figur (`77752f9f-65e2-4d0b-b903-a245816108cd`, 31.10.) wurde nur mit dem Kurztext „Jolia Noireclair, a Rogue of race Lizard, archetype Assassin/Ninja/Trickster. Full body pixel art character.“ erzeugt; das Aussehen kam allein aus dem Porträt. Der neue Text nennt die Merkmale des Bildes und das Eclair:

> Jolia Noireclair, a Rogue of race Lizard, archetype Assassin/Ninja/Trickster. Slender female black lizard warrior with a long crocodile-like black scaled head, glowing amber eyes and a row of sharp black spikes running down her head and back, wearing dark glossy black plate armor, holding two long straight dark steel swords, one in each hand. A large chocolate eclair pastry, long golden-brown choux bun with shiny black glaze on top, hangs clearly visible from her belt at her hip. Full body pixel art character.

Neue PixelLab-Figur: **`9fcae0d6-6b80-441b-b8c2-061e3c08f3d3`** (Tag `jolia-noireclair-eclair`), 80×80, 8 Richtungen. Bestelltext und Subjekt: `figur-jolia-eclair-07-12/subjekte.json`.

## Kosten

| Bestellung | erwartet | gemessen (`usage.generations`) | Job |
|---|---:|---:|---|
| Grundfigur, `create-character-pro` 80×80 | 10 | **10,0** | `6dc8a423-5ac6-48f2-b2a3-8008b3495839` |
| **Summe** | 10 | **10,0** | |

`/balance` vor dem Lock 4445,41, im Lock unmittelbar vor dem POST 4443,41, danach **4433,41** (Differenz 10,0, deckt sich mit dem Job). Ein POST, unter `flock /tmp/pixellab-bestell.lock`, nicht wiederholt. Protokoll: `figur-jolia-eclair-07-12/bestellung-basis.log`, `bestellung-basis-job.json`. Deckel des Auftrags 35, verbraucht 10.

## QS der Standfigur (gegen das Originalbild, 3× bis 12× Lupe)

| Prüfpunkt | Ergebnis |
|---|---|
| Eclair sichtbar | **ja**, in 7 von 8 Richtungen an der rechten Hüfte (Nordwest verdeckt es der Körper, das passt zur Seite). Seite bleibt über alle Richtungen gleich (Süd links im Bild, Nord rechts im Bild). |
| Eclair als Eclair erkennbar | **knapp.** Goldbraunes Gebäck mit dunkler Oberseite, etwa 7×4 px bei 80×80 (in der Arena 4 bis 5 px). Nicht deutlich länglich, die Glasur ist dunkelbraun statt schwarz, in Nordost wirkt es sichelförmig. Mit Lupe als Gebäck lesbar, in Spielgröße ein goldener Fleck am Gürtel. Farblich entspricht es dem Eclair im Originalbild (goldener Teig, dunkle Glasur). |
| Zwei Schwerter wie im Bild | **ja**, zwei lange, gerade dunkle Schwerter, eins je Hand (alte Figur: zwei kurze Klingen). In Nordost und Nordwest ist nur eins zu sehen, das zweite verdeckt der Körper. Keine doppelten Waffen. |
| Echsenkopf, Bernsteinaugen, Rückenstacheln | **ja**, langer Krokodilkopf wie im Bild (deutlich näher als die alte Figur), Bernsteinaugen in allen Vorderansichten, Stachelkamm auf Kopf und Nacken. Stacheln den Rücken hinunter nur angedeutet (wie bei der alten Figur). |
| Drehfehler | **keine.** West ist das saubere Gegenstück zu Ost, Nord zeigt den Rücken, Nordost/Nordwest den Rücken mit Profilkopf. |
| Chibi-Stil wie Kanon | **ja.** Inhalt 54 px hoch (alt 53), großer Kopf, kurzer Körper. Rüstung glänzender als bei der alten Figur, das trifft das Originalbild besser. Süd ist durch die gespreizten Schwerter 61 px breit (alt 33). |
| Arena-Größe | Maßstab aus der Süd-Grundpose (Inhalt auf 52 px, Breite höchstens 60, `zeichnePixelFigur()`): neu 0,963, alt 0,981. Die Breitenbremse greift knapp nicht, die Figur steht gleich groß wie bisher. |

**Urteil: Standfigur trifft die Vorlage besser als die alte Figur und ist sauber gedreht; einziger Mangel ist die Lesbarkeit des Eclairs in Spielgröße.** Das Eclair bekommt seinen Auftritt ohnehin im Angriff (Wurf, siehe unten). Wer es schon im Stand deutlich will: zweite Grundfigur mit dem Eclair **in der Hand** (z. B. linke Hand Eclair wie einen Dolch, rechte Hand Schwert, zweites Schwert auf dem Rücken), 10 Generationen. Das bricht aber „zwei Schwerter in den Händen“ und sprengt mit dem Animationsset den Deckel von 35 (10 + 10 + 15 bis 21).

**Noch nicht gemacht (nach Chris' Änderung):** keine Animation bestellt, nichts unter `public/sprites/figuren/jolia-noireclair/` ersetzt, Index `data/generated/figuren-sprites.json` unverändert. Die alte Fassung liegt für den späteren Tausch als 8 Rotationen unter `figur-jolia-eclair-07-12/alt-pixellab-8/`, die neue unter `figur-jolia-eclair-07-12/neu/`.

## Eigenheiten und Animationsvorschlag

Eigenheiten aus dem Bild und dem Namen („noir éclair“, schwarzer Blitz): schwarze Echsen-Assassinin, zwei Langschwerter, ein schwarz glasiertes Eclair, schwarze Splitter, die um sie fliegen. Rogue, also schnell und hinterhältig, kein schwerer Krieger. Vorschlag für das Kanon-Set (Süd/Ost/Nord, 16/16/8/16 Bilder), noch **nicht bestellt**:

| Gruppe | Aktionsbeschreibung (Süd/Ost) | Nord-Fassung |
|---|---|---|
| `walk` | „prowls forward low and fast like a stalking lizard, both long swords held low and angled back, tail swaying, the black-glazed eclair bouncing on her belt, then returns to the starting pose“ | „seen from behind, back to the camera the whole time, never turns around, face never visible: prowls away from the camera, swords low, tail swaying, then returns to the starting pose“ |
| `angriff` | „snatches the black-glazed eclair from her belt and hurls it at an enemy in front, it bursts into a spray of sharp black shards, then she follows with a fast diagonal slash of her right sword and returns to the starting pose“ | „seen from behind, back to the camera the whole time, shoulders stay square, head does not turn: throws the eclair overhead at an enemy beyond her at the top of the picture, then a fast slash, returns to the starting pose“ |
| `treffer` | „recoils sharply from a hit, black shards of her armor glaze flying off, hisses, then steadies with both swords raised“ | „seen from behind, back to the camera the whole time: jolts forward away from the camera from a hit, then steadies“ |
| `tod` | „is run through, drops both swords, falls to her knees and the black eclair on her belt is crushed under her, black cream splattering like blood, she collapses face down in a pool of dark glaze and blood“ | „seen from behind, back to the camera the whole time: drops the swords, falls forward away from the camera, face down, the crushed eclair spilling black cream and blood“ |

Für Nord gilt das Rezept aus `figuren-kader-dp-21-11.md`, Abschnitt Reparatur: ein **Rücken-Subjekt** (`subject_description` „seen from behind: black spiked lizard head crest, glossy black back plate, long black tail, two long swords“) und `initial_pose` „standing with her back to the camera“. Alternativ `direction_prompts` je Richtung (Neuerungsprüfung 07.12., Empfehlung 4).

**Kostenschätzung Animationsset:** treffer 3 × 1, die drei 16-Bild-Gruppen je Richtung 1 (Canvas bis 92 px) oder 2 (ab 96 px; die langen Schwerter können ihn vergrößern), also **15 bis 21 Generationen**. Mit der Grundfigur zusammen 25 bis 31, unter dem Deckel 35.

**Erwartete Schwäche:** pixminimax kann in 16 Bildern ein fliegendes Wurfgeschoss nur innerhalb des Canvas zeigen (es verlässt die Hand und verschwindet am Rand). Den eigentlichen Flug zum Gegner kann das Figuren-Sprite nicht abbilden.

## Was die Engine nicht als Sprite kann: Requisite und VFX (Vorschlag, nichts bestellt)

Die Arena zeichnet echte Geschosse heute nur für Fernkampf-Skills mit `projektil` (`shoot`, `barrage`; `arena-engine/52-01-kampf-mechanik.js`, „ECHTE PROJEKTILE“) und dann als Strich mit Punkt in Teamfarbe (`arena-engine/70-01-ui-effekte-zeit-livestand.js`, Abschnitt „Pfeile“). Jolias Grundangriff ist Nahkampf.

1. **Requisite „Eclair-Geschoss“**: ein schwarz glasiertes Eclair, etwa 16×8 px, Seitenansicht, transparent (`create-image-pixflux` bzw. `pixen`, etwa 1 Generation, frei bestellbar als Requisit). Ablage `public/sprites/arena/eclair_geschoss.png`, Herkunft in `public/sprites/arena/quellen.json`.
2. **VFX „schwarze Splitter“**: kurzer Splitterregen beim Aufschlag, wie die fliegenden Scherben im Bild (`/vfx` lite, 1 Generation, Angebot bis 2×).
3. **Einbau, reine Anzeige**: Wenn Jolias `angriff`-Streifen startet, fliegt das Eclair-Sprite in wenigen Zehntelsekunden zum Ziel und platzt dort als Splitter-VFX. Das ist ein reiner Anzeigeeffekt: keine Trefferentscheidung, kein Aufruf des Simulations-Zufalls, Zustand nur in einer WeakMap oder einem modulweiten Array (CLAUDE.md, Fingerabdruck). Bei einem `shoot`-Skill könnte dasselbe Sprite statt Strich und Punkt gezeichnet werden. Umfang: ein Modul in `arena-engine/`, danach `node scripts/engine-zusammensetzen.mjs`, Fingerabdruck prüfen.

## Dateien

- `figur-jolia-eclair-07-12/neu/*.png`: neue Grundfigur, 8 Richtungen, 80×80
- `figur-jolia-eclair-07-12/alt-pixellab-8/*.png`: alte Grundfigur, 8 Richtungen aus PixelLab (im Repo liegen davon nur 4)
- `figur-jolia-eclair-07-12/subjekte.json`, `bestellung-basis.log`, `bestellung-basis-job.json`, `quellen.json`
- `figur-jolia-eclair-07-12/baue-vergleich.py` (`python3.13 -I docs/design/figur-jolia-eclair-07-12/baue-vergleich.py docs/design/figur-jolia-eclair-07-12`)

## Nächste Schritte (nach Chris' Durchsicht)

1. Grundfigur abnehmen oder mit Eclair in der Hand neu bestellen.
2. Animationsset wie oben auf `9fcae0d6-…` bestellen (`figuren-erzeuge-basis-charakter.py … --character-id 9fcae0d6-6b80-441b-b8c2-061e3c08f3d3 --warte-animationen`, mit den Texten oben im Subjekt-Eintrag), jede Richtung prüfen.
3. Alte Dateien aus `public/sprites/figuren/jolia-noireclair/` nach `figur-jolia-eclair-07-12/alt/` sichern, mit `figuren-sprites-export.py --nur jolia-noireclair` ersetzen, Index-Eintrag (`pixellabId`, `gid`, Bildzahl) nachziehen, `node scripts/baue-arena-figuren.mjs`, Tests und Fingerabdruck.
4. Requisite und VFX bestellen und einbauen.
