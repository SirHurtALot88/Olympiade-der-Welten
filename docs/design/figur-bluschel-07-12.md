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
  Schweif). Die Animationstexte (walk/angriff/tod) stehen dort schon für später, bestellt ist nichts.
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
| **Rahmen 80×80** | **knapp erfüllt.** Inhalt Süd 13–67 × 12–66, Nord 13–66 × 9–70. In Ost reicht die Schweifspitze bis x = 1, in West bis x = 78: 1 px Rand, nichts abgeschnitten, aber kein Spielraum. |
| **Farbe gegen Original** | **Mangel.** Der Körper ist ein kühles, gesättigtes Mint (`#abecc2`); das Original ist ein warmes, blasses Salbei-/Pistaziengrün (`#d6d5b7`, `#afaa80`, Schatten olivgrün). Das Rosa (`#ebc9e1` im Original) sitzt als Brustplatte statt als Streifen an der Halsvorderseite. |
| **Gestalt gegen Original** | Bewusst chibi statt der schlanken, hochbeinigen Gestalt des Originals (Chris' Vorgabe). Die Flügel sind im Verhältnis kleiner als im Bild (dort riesig, weiß mit rosa-grünem Ansatz); die Mähne ist ein kurzer Stachelkamm statt der langen, nach hinten fließenden Federmähne. |

**Urteil:** Form, Beine, Richtungen und Stil bestehen; erkennbar Bluschel. **Mangel ist der Farbton** (Mint statt
Salbeigrün), dazu kleinere Flügel und kürzere Mähne als im Original. Ob das reicht oder die Grundfigur neu soll
(weitere 10 Generationen, Text etwa „muted warm sage-green / pistachio, not mint“, „very large wings“, „long swept-back
feathery mane“), entscheidet Chris bei der Durchsicht. Erst danach Animationen.

## Nicht gemacht (mit Absicht)

- Keine Animation, kein Export nach `public/sprites/figuren/bluschel/`, kein Eintrag im Index, kein
  `node scripts/baue-arena-figuren.mjs`. Damit auch kein App-Screenshot und kein Fingerabdruck-Lauf nötig (reine Doku,
  nichts im Spiel).
- Zum Einbinden später: Animationen mit `--character-id a7fb2d54-9255-4f11-9d19-2bf982562c25 --warte-animationen`,
  Arten der neuen Gruppen in `data/generated/figuren-sprites-animationsarten.json` eintragen, dann
  `python3 -I scripts/figuren-sprites-export.py --nur bluschel` und `node scripts/baue-arena-figuren.mjs`.
