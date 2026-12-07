# PixelLab-Figur Bluschel: Grundfigur und QS (07.12.)

**Freigabe:** Chris am 07.12., wörtlich: „bleib beim alten chibi look mit 80px probier das mal mit bluschel“. Gilt nur für
diese eine Figur (`player-2967-bluschel`, Tactician / Dragon, Subklasse Jungle). **Nachtrag am selben Tag (über den
Koordinator):** erst nur die Grundfigur (8 Richtungen) mit QS, **keine Animationen**, Grundfigur **nicht** unter
`public/sprites/figuren/` einbinden; die Animationen kommen nach Chris' Durchsicht.

**Stand:** Grundfigur bestellt und geprüft, **keine Animation bestellt**, nichts im Spiel eingebunden
(`data/generated/figuren-sprites.json` und `public/sprites/figuren/` unverändert). Verbraucht: **10 Generationen**.

![Vergleichsblatt](figur-bluschel-07-12/vergleichsblatt.png)

## Weg

Kanon wie bei den D-P-Figuren (`docs/design/figuren-kader-dp-21-11.md`) und allen Tierfiguren (Leviathan, Mushu,
Brightpaw, Barkwing, Fyrn: per `GET /characters/<id>` geprüft, alle `template_id: custom`, `view: low top-down`, 80×80):

```sh
PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock python3 -I scripts/figuren-erzeuge-basis-charakter.py docs/design/figur-bluschel-07-12/subjekte.json bluschel --nur-basis --tag bluschel
```

- `POST /create-character-pro`, `method: create_from_concept`, `concept_image` = `public/portraits/bluschel.jpg`,
  `image_size` 80×80, 8 Richtungen, `template_id: custom`, `view: low top-down`, keine Stilangaben.
- **`template_id`:** PixelLab bietet für Vierbeiner `bear`/`cat`/`dog`/`horse`/`lion` (Skelett, hängt „, on all fours“
  an die Beschreibung). Gewählt wurde trotzdem `custom` wie bei allen Bestands-Tierfiguren, weil wir nur skelettfreie
  `pixminimax`-Animationen bestellen und kein Hunde-/Pferdeskelett zu einem geflügelten Drachen passt; „It stands on all
  four legs“ steht stattdessen im Text (so auch bei Mushu und Brightpaw).
- Beschreibung und Animations-Subjekt: `figur-bluschel-07-12/subjekte.json` (Kanon-Vorlage „<Name>, a <Klasse> of race
  <Rasse> …“, dazu Chibi-Proportionen, vier Beine, blassgrün mit rosa Schimmer, Blütenblatt-Flügel, Blattmähne, langer
  Schweif). Die Animationstexte stehen dort für später (Abschnitt „Eigenheiten und Animationsvorschlag“), bestellt ist nichts.
- PixelLab-ID **`a7fb2d54-9255-4f11-9d19-2bf982562c25`**, Tag `bluschel`, Seed 666532. Protokoll:
  `figur-bluschel-07-12/bestellung-basis.json`. Die acht Rotationen liegen unter `figur-bluschel-07-12/grundfigur/`.

## Kosten

| Bestellung | erwartet | gemessen (`usage.generations`, Job) | Job |
|---|---:|---:|---|
| Grundfigur, `create-character-pro`, 80×80, 8 Richtungen | 10 | **10,0** | `7d7ff655-a41f-469f-b48d-6e4a933f7ed7` |
| Animationen | – | nicht bestellt | |
| **Summe** | | **10,0** (Deckel 35) | |

`/balance` unmittelbar vor dem POST (unter dem Lock) **4459,41**, danach **4449,41** (Differenz 10,0, deckt sich mit
dem Job). Vor Arbeitsbeginn stand das Konto bei 4465,41; die 6 dazwischen waren fremde Bestellungen. Ein POST, nicht
wiederholt.

**Schätzung für die Animationen** (wenn Chris freigibt, Kanon-Set walk 16 / angriff 16 / treffer 8 / tod 16, je
Süd/Ost/Nord): Bluschel füllt in Ost/West den Rahmen fast ganz (Schweif bis 1 px an den Rand), der Animations-Canvas
wird also wie bei Mushu (108 bis 112) und Brightpaw (96 bis 108) über 92 px wachsen: 9 × 2 + 3 × 1 = **21**, fertige
Figur **31**, Rest bis zum Deckel 35 also 4 für Reparaturen (zwei Nord-Streifen). Bei Nord empfiehlt sich gleich das
Rücken-Subjekt aus der D-P-Reparatur.

## QS der Standfigur (3×- und 6×-Lupe, gegen das Originalbild)

| Kriterium | Ergebnis |
|---|---|
| **Vier Beine** | **erfüllt.** Ost/West/Südost/Südwest zeigen vier Beine (die fernen dunkler), Süd die zwei Vorderbeine, Nord die Hinterbeine mit den Vorderbeinen seitlich. Keine zusätzlichen Gliedmaßen, keine Arme. |
| **Drehfehler** | **keine.** Alle acht Richtungen blicken richtig; West ist ein sauberes Gegenstück zu Ost; Nord, Nordost und Nordwest zeigen den Rücken, kein Gesicht zur Kamera. |
| **Chibi-Stil** | **erfüllt.** Großer Kopf, kompakter Körper, kurze Beine; neben Barkwing und Fyrn stimmig, deutlich chibi-hafter als Mushu. Umriss schwarz, flächige Schattierung wie der Kanon. |
| **Merkmale** | Blütenblatt-Flügel (groß, blass weißgrün, hell geädert), Mähne als Kamm spitzer Blätter mit rosa Spitzen, langer Schweif mit Blattbüschel, rosa Brust/Kehle: alles da. |
| **Markenzeichen in allen Richtungen** (Chris, 07.12.: Eigenheiten müssen sich in der fertigen Figur wiederfinden) | **erfüllt.** Gezählt je Rotation (deckende Pixel): Blütenblatt-Flügel in allen acht sichtbar (195 bis 563 helle Flügelpixel, am wenigsten in Nordost/Nordwest, wo ein Flügel den anderen verdeckt). Blattmähne in allen acht (Kamm über Kopf und Nacken, auch von hinten). Rosa Schimmer in allen acht: Süd/Südost/Südwest/Ost/West 128 bis 179 rosa Pixel (Brust, Kehle, Mähnenspitzen), Nordost/Nordwest 61 bis 66, **Nord nur 34, und zwar nur an den Mähnenspitzen** (y 10 bis 19); die rosa Brust ist von hinten naturgemäß nicht zu sehen. |
| **Rahmen 80×80** | **knapp erfüllt.** Inhalt Süd 13–67 × 12–66, Nord 13–66 × 9–70. In Ost reicht die Schweifspitze bis x = 1, in West bis x = 78: 1 px Rand, nichts abgeschnitten, aber kein Spielraum. |
| **Farbe gegen Original** | **Mangel.** Der Körper ist ein kühles, gesättigtes Mint (`#abecc2`); das Original ist ein warmes, blasses Salbei-/Pistaziengrün (`#d6d5b7`, `#afaa80`, Schatten olivgrün). Das Rosa (`#ebc9e1` im Original) sitzt als Brustplatte statt als Streifen an der Halsvorderseite. |
| **Gestalt gegen Original** | Bewusst chibi statt der schlanken, hochbeinigen Gestalt des Originals (Chris' Vorgabe). Die Flügel sind im Verhältnis kleiner als im Bild (dort riesig, weiß mit rosa-grünem Ansatz); die Mähne ist ein kurzer Stachelkamm statt der langen, nach hinten fließenden Federmähne. |

**Urteil:** Form, Beine, Richtungen und Stil bestehen; erkennbar Bluschel. **Mangel ist der Farbton** (Mint statt
Salbeigrün), dazu kleinere Flügel und kürzere Mähne als im Original. Ob das reicht oder die Grundfigur neu soll
(weitere 10 Generationen, Text etwa „muted warm sage-green / pistachio, not mint“, „very large wings“, „long swept-back
feathery mane“), entscheidet Chris bei der Durchsicht. Erst danach Animationen.

## Eigenheiten und Animationsvorschlag (nichts bestellt)

**Regel (Chris, 07.12., über den Koordinator):** Die Eigenheiten eines Charakters sollen sich in der fertigen Figur und
in ihren Angriffen und Bewegungen wiederfinden. **Bestellt ist davon nichts**; das ist der Vorschlag für Chris' Durchsicht.

**Eigenheiten Bluschels** (Originalbild und Spielerdaten: Tactician / Dragon, Subklasse Jungle, Fearless, Cool,
Ambitious, Egomaniac, ColdBlooded): ein Drache, der aus Blütenblättern *besteht*, nicht nur damit geschmückt ist;
durchscheinende Blütenblatt-Flügel, federartige Blattmähne, rosa Schimmer an Hals und Brust, langer Blattschweif.
Ruhig, elegant, kaltblütig: er kämpft nicht mit Klauen und Feuer, sondern mit den eigenen Blättern. Daraus:

- **Bewegung:** leichtfüßig, die Flügel wippen wie Blüten im Wind, Blätter der Mähne und des Schweifs wehen nach.
- **Angriff:** ein Blütenblattsturm aus den Flügeln, kein Biss, kein Feuer.
- **Treffer:** Blätter stieben vom Körper ab, er faltet die Flügel schützend, fängt sich.
- **Tod:** er welkt wie eine Blume und zerfällt in welke, braune Blätter.

**Aktionsbeschreibungen** (Kanon-Set: Bildanzahl walk 16, angriff 16, treffer 8, tod 16; Richtungen Süd/Ost/Nord). Für
Nord gelten die Lehren der D-P-Reparatur (`figuren-kader-dp-21-11.md`): eigener Text mit Rückenansicht, Rücken-Subjekt
und Rücken-Startpose, damit die Figur sich nicht zur Kamera dreht. Wortgleich in `figur-bluschel-07-12/subjekte.json`
(Schlüssel `walk`, `angriff`, `treffer`, `tod`, dazu `nord` mit Subjekt, Startpose und den vier Nord-Texten).

| Art | Süd / Ost |
|---|---|
| `walk` | The petal dragon walks forward lightly on all four legs with a graceful steady stride, its translucent petal wings bobbing like blossoms in the wind, the leafy mane and long petal tail fluttering behind it, then returns to the starting pose |
| `angriff` | The petal dragon plants its four legs, spreads its large petal wings wide and beats them forward once, unleashing a swirling storm of pale green and pink petals that sweeps at an enemy in front, the petals whirling close around it and staying in the picture, then folds its wings and returns to the starting pose |
| `treffer` | The petal dragon recoils backward sharply as if struck by a heavy hit, a puff of loose petals bursting off its body, it flinches and folds its petal wings around itself, then steadies |
| `tod` | The petal dragon is struck down: its pink shimmer fades and its petals turn brown and wilted, its petal wings droop and crumble, its four legs buckle and it sinks to the ground, then its whole body falls apart into a heap of withered brown leaves that settle and lie still |

| Art | Nord (Rückenansicht) |
|---|---|
| Subjekt | a small chibi petal dragon seen from behind: the back of its leafy petal crest mane, its pale green petal-covered back, two large translucent pale petal wings and a long leafy petal tail |
| Startpose | standing on all four legs with its back to the camera, wings raised |
| `walk` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon walks away from the camera on all four legs with a light steady stride, petal wings bobbing, leafy tail swaying, then returns to the starting pose |
| `angriff` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon spreads its petal wings and beats them once, sending a swirling storm of pale green and pink petals at an enemy beyond it at the top of the picture, then folds its wings and returns to the starting pose |
| `treffer` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon flinches from a heavy hit, a puff of loose petals bursting off its back, wings folding for a moment, then steadies in the starting pose |
| `tod` | seen from behind, back to the camera the whole time, never turns around, face never visible: the petal dragon's petals wilt and turn brown, its wings droop and crumble, it sinks down forward away from the camera and falls apart into a heap of withered brown leaves, lying still |

**Kostenrisiko:** Der Blütenblattsturm im Angriff ist ein ausladender Effekt und kann den Bildausschnitt der Animation
vergrößern. Bei Bluschel liegt er ohnehin wahrscheinlich über 92 px, sodass eine Richtung mit 16 Bildern 2 Generationen
kostet. Der Text hält die Blätter deshalb „close around it and staying in the picture“ (Lehre aus Conans Strahl). Die
Schätzung oben (21 für die Animationen, 31 für die fertige Figur) gilt auch für diesen Vorschlag.

**Bestellweg später:** Das Kanon-Skript bestellt je Gruppe Süd/Ost/Nord in einem POST mit einem Subjekt. Damit Nord
gleich mit Rücken-Subjekt läuft, wäre je Gruppe Süd/Ost über das Kanon-Skript und Nord als zweiter POST an dieselbe
Gruppe (`animation_group_id`, wie in `scripts/figuren-repariere-richtung.py`, nur ohne vorheriges Löschen) zu bestellen;
gleiche Kosten je Richtung, aber weniger Reparaturen.

## Nicht gemacht (mit Absicht)

- Keine Animation, kein Export nach `public/sprites/figuren/bluschel/`, kein Eintrag im Index, kein
  `node scripts/baue-arena-figuren.mjs`. Damit auch kein App-Screenshot und kein Fingerabdruck-Lauf nötig (reine Doku,
  nichts im Spiel).
- Zum Einbinden später: Animationen mit `--character-id a7fb2d54-9255-4f11-9d19-2bf982562c25 --warte-animationen`,
  Arten der neuen Gruppen in `data/generated/figuren-sprites-animationsarten.json` eintragen, dann
  `python3 -I scripts/figuren-sprites-export.py --nur bluschel` und `node scripts/baue-arena-figuren.mjs`.
