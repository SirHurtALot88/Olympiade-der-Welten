# PixelLab-Stilprobe Figuren: v3 und Pro Flash gegen den Kanon (07.12.)

**Freigabe:** Chris am 07.12., wörtlich: „mach die stilprobe - nimm dafür eine figur die wir bereits haben damit wir die ergebnisse vergleichen können“. Anlass ist Empfehlung 2 aus `docs/design/pixellab-neuerungen-07-12.md` (zwei günstigere Figuren-Wege).

**Kurz:** Beide günstigen Wege liefern eine saubere, erkennbare Amarie, aber **keiner trifft unseren Kanon-Stil**. Verbraucht: **8 Generationen** (v3 2, Pro Flash 6). **Empfehlung: Kaderfiguren weiter über den Kanon (`create-character-pro` mit Porträt) bestellen.** Pro Flash ist der nähere der beiden Wege und einen zweiten, gezielten Versuch wert; v3 passt stilistisch nicht.

Vergleichsbogen: `pixellab-stilprobe-figuren-07-12/vergleichsbogen.png`

![Vergleichsbogen](pixellab-stilprobe-figuren-07-12/vergleichsbogen.png)

## Figur und Vorgaben

Amarie (Charger / Divine, Death Peaches, `player-0919-amarie`), Kanon-Figur vom 21.11. (`1c716dad-1b5e-42b9-b7cc-d2732037a87e`, `docs/design/figuren-kader-dp-21-11.md`). Gewählt, weil sie mit Flügeln, Hörnern, Schwanz und langem Speer viel Umriss hat, an dem Drehfehler sofort auffallen.

Beschreibungstext für alle drei Wege wörtlich derselbe (aus `docs/design/figuren-kader-dp-21-11/subjekte.json`):

> Amarie, a Charger of race Divine. Slender female dark winged warrior with very long straight black hair, pale skin, pointed ears, two large black curved horns, big dark bat-like wings with red-tinted membranes, a thin black tail, sleek black spiked plate armor with small red glowing accents, black thigh-high armored boots, holding a long jagged black spear. Full body pixel art character.

| | Kanon | v3 | Pro Flash |
|---|---|---|---|
| Endpunkt | `/create-character-pro` | `/create-character-v3` | `/create-character-pro-flash` |
| Größe / Richtungen | 80×80 / 8 | 80×80 / 8 | 80×80 / 8 |
| `view` / `template_id` | `low top-down` / `custom` | `low top-down` / `custom` | `low top-down` / `custom` |
| Bildvorlage | `create_from_concept` mit Porträt `public/portraits/amarie.jpg` (400×400) | keine (Textweg, Pixen zeichnet Süd, v3 dreht) | keine Konzeptvorlage; Stilanker `style_image` = `public/sprites/figuren/zyra/south.png` |
| Sonstiges | keine Stilangaben | Standard (`outline` „single color black outline“, `detail` „medium detail“) | `style_options`: Umriss, Detail, Schattierung ja, Farbpalette nein; `seed` 0 |
| PixelLab-ID | `1c716dad-…` | `3814530a-d7f6-41dd-9d95-e45ac45207ed` | `4c30d558-e4f3-45ba-bde4-0187f2cad982` |

**Zwei Abweichungen von „exakt gleich“, beide erzwungen bzw. bewusst:**

1. **Das Porträt lässt sich in keinem der beiden Wege mitgeben.** v3 nimmt als `reference_image` nur ein fertiges, nach Süden blickendes Sprite (höchstens 256×256), Pro Flash als `first_frame` ebenso; ein Konzeptbild wie beim Kanon gibt es dort nicht (`max_reference_images: 0`). Beide Figuren sind also allein aus dem Text entstanden. Das ist der wichtigste Unterschied zum Kanon, bei dem das Porträt das Aussehen trägt.
2. **Pro Flash bekam einen Stilanker** (Zyras Kanon-Süd, ohne Farbübernahme), weil das die einzige Stellschraube ist, die dieser Weg für Stiltreue bietet, und wir ihn im Ernstfall so nutzen würden. v3 hat im Textweg keine solche Möglichkeit. Ein Lauf ohne Anker wurde nicht bestellt (ein POST je Weg).

Die Kanon-Zeile im Bogen zeigt die acht Original-Rotationen aus PixelLab (`GET /characters/{id}`, kostenlos); im Repo liegen nur vier davon.

## Kosten

| Weg | vorher geschätzt | `usage.generations` (Job) | Job |
|---|---:|---:|---|
| Kanon (21.11., zum Vergleich) | 10 | 10 | |
| v3 | 2 (Formel der Doku: 1 Pixen + ceil(80·80·8/65536) = 1; die „~5“ aus der Neuerungsprüfung stammen aus der USD-Preisliste und sind zu hoch) | **2,0** | `f1979ceb-4679-486a-901a-bd8eb7c1ba35` |
| Pro Flash | 6 (`GET /pro-flash/cost?operation=character&width=80&height=80`: Bild 5 + Drehung 1) | **6,0** (Bild 5 + Drehung 1) | `1f7fcc94-ecf0-47bb-a398-9f2a11aaf763` |
| **Summe Stilprobe** | 8 | **8,0** | |

`/balance` vor der ersten Bestellung 4864,41, nach der zweiten 4830,41. Die Differenz taugt nicht als Beleg, weil gleichzeitig andere Bestellungen (Kulissen, GM-Porträts) über dasselbe Lock liefen; maßgeblich sind die Job-Antworten. Für v3 gibt es keinen kostenlosen Kosten-Endpunkt, nur die Formel in der API-Doku; sie hat gestimmt. Je Weg genau ein POST, unter `flock /tmp/pixellab-bestell.lock`, ohne Wiederholung (`pixellab-stilprobe-figuren-07-12/bestelle-stilprobe.py`, Protokolle `bestellung-v3.json`, `bestellung-proflash.json`). Keine Animation bestellt.

## Bewertung

| Kriterium | v3 | Pro Flash |
|---|---|---|
| **Umriss** | dunkler Einzelumriss wie Kanon, aber viel feinteiliger | dunkler Umriss, weicher, stellenweise ausgefranst (Flügelkanten, Haar) |
| **Schattierung** | harte Glanzlichter, Rüstung wirkt wie polierter Stahl; Kanon ist matt-flächig | matt und flächig wie Kanon, aber kontrastärmer, Gesicht und Körper saufen ins Dunkle ab |
| **Palette** | Schwarz/Rot stimmt, dazu viel Stahlgrau und Hautton, die der Kanon nicht hat (48 bis 65 Farben je Bild, Kanon 66 bis 71) | Schwarz/Rot stimmt, Rot etwas kräftiger; Speer glüht rot statt schwarz (40 bis 57 Farben) |
| **Detailgrad** | deutlich höher als Kanon (Rüstungsteile, Speerspitze, Gürtel) | etwa Kanon-Niveau, eher darunter |
| **Proportionen** | realistisch, etwa 5 Köpfe hoch; Kanon ist gedrungen mit großem Kopf (etwa 3 Köpfe) | großer Kopf, kurzer Körper, nah am Kanon |
| **Größe im 80×80-Rahmen** | Figur 77 px hoch (Kanon 59), Flügel und Speer stoßen an den Rand (Inhalt 2 bis 79); neben Kanon-Figuren ein Drittel größer | Figur 71 px hoch, etwa 20 % größer als Kanon, Rand bleibt frei (Inhalt 4 bis 76) |
| **Richtungs-Konsistenz** | Süd bis Nordwest stimmig. **West ist ein Drehfehler:** die Figur zeigt den Rücken mit Flügel vor dem Körper statt des Profils nach links, kein Gegenstück zu Ost. Speerhaltung wechselt (schräg, senkrecht, schräg). | alle acht Richtungen stimmig, West ist ein sauberes Profil nach links, Speer bleibt in derselben Hand und Lage. In Ost verschwinden die Flügel fast (beim Kanon ähnlich). |
| **Artefakte** | keine losen Pixel; der West-Fehler ist das einzige | keine losen Pixel; leichte Unschärfe an Flügelkanten |
| **Erkennbar dieselbe Figur?** | Als „Amarie nach Beschreibung“ ja, als unsere Amarie nein: andere Rüstung (Stahl), anderes Gesicht, erwachsene Proportionen | näher dran (Körperbau, matte schwarze Rüstung), aber rote Augen, glühender Speer, anderes Gesicht |
| **Im Spiel auf dunklem Boden** | gut lesbar, sticht aber als fremder Stil und zu groß heraus | fügt sich besser ein, ist aber die dunkelste der drei und am schlechtesten lesbar |

**Gesamturteil:** v3 ist für 2 Generationen erstaunlich gut gezeichnet, aber ein anderer Stil (hochauflösend, realistisch) und mit einem echten Drehfehler; neben den rund 360 Kanon-Figuren fiele so eine Figur sofort auf. Pro Flash liegt mit Stilanker näher am Kanon und dreht sauberer, trifft ihn aber auch nicht (größer, dunkler, weicher). Beiden fehlt das Porträt als Vorlage, deshalb sieht keine aus wie die Amarie, die Chris aus dem Spiel kennt.

## Passen unsere Animationen auf solche Figuren? (nur Doku gelesen, nichts bestellt)

Ja, laut API-Doku ohne Einschränkung für unseren Weg:

- Beide Endpunkte speichern das Ergebnis als normalen Charakter („same system as `/create-character-with-8-directions` — so it can be animated, downloaded, and listed“).
- `template_id=custom` (wie beim Kanon) heißt: kein Skelett. Gesperrt sind damit nur die Skelettwege (`template_animation_id`, `mode=skeleton-v3`). Wörtlich aus dem Werkzeugführer: „What animates it is mode='v3' or mode='pixminimax' from an action_description.“ `POST /characters/animations` mit `mode=pixminimax` ist also genau der vorgesehene Weg.
- Preis pixminimax unverändert: 1 Generation je Richtung für 4 oder 8 Bilder, längere Clips nach hochskaliertem Canvas (bei uns bisher 1 bis 2 je Richtung). **Achtung v3-Figur:** sie füllt den 80er-Rahmen bis zum Rand; PixelLab vergrößert den Animations-Canvas, wenn die Bewegung Platz braucht, das hat am 21.11. bei ausladenden Figuren 2 statt 1 je Richtung gekostet. Die Ersparnis an der Basis (8 Generationen) wäre bei zwölf Animationsrichtungen schnell wieder weg.
- Ungeprüft bleibt die Qualität: ob pixminimax die feinen v3-Details über 16 Bilder hält, zeigt nur eine Bestellung (rund 12 bis 18 Generationen je Figur, nicht freigegeben).

## Empfehlung

1. **Kaderfiguren weiter über den Kanon bestellen** (`create-character-pro`, `create_from_concept` mit Porträt, 10 Generationen). Die Basis macht nur 10 von 22 bis 28 Generationen einer fertigen Figur aus; der Wechsel spart je Figur 4 (Pro Flash) bis 8 (v3) Generationen, also höchstens ein Drittel, und kostet dafür den einheitlichen Stil und die Porträt-Treue. Bei einer Handvoll neuer Kaderspieler im Monat und rund 4800 Generationen Guthaben lohnt das nicht.
2. **v3 im Textweg: nicht für Figuren verwenden** (anderer Stil, zu groß, Drehfehler West).
3. **Pro Flash: optionaler zweiter Versuch, falls Chris die Ersparnis will** (6 Generationen, braucht eigene Freigabe): gleicher Text plus Größen- und Stilvorgabe im Text („small chibi proportions, about 58 px tall, matte flat shading, black spear“), Stilanker wieder eine Kanon-Figur. Erst wenn das den Kanon trifft, lohnt eine Animationsprobe.
4. **Nicht getestet, aber der eigentlich interessante Weg:** beide Endpunkte nehmen ein fertiges Süd-Sprite an und drehen es nur (v3 `reference_image`: 1 Generation bei 80×80; Pro Flash `first_frame`: 1 Generation). Hätten wir ein Süd-Sprite im Kanon-Stil, kostete die Figur 1 statt 10. Woher dieses Sprite ohne den Kanon-Endpunkt käme, ist offen; für Reparaturen einer vorhandenen Figur (Rotationen neu aus dem bestehenden Süd-Bild) wäre es schon heute ein billiger Weg. Ebenfalls nur nach Freigabe.

## Dateien

- `pixellab-stilprobe-figuren-07-12/vergleichsbogen.png`: Bogen (Zeilen Kanon / v3 / Pro Flash, 8 Richtungen in 2×, Lupe 3× Süd und Ost, Spielgröße auf dunklem Boden), gebaut mit `baue-vergleichsbogen.py`.
- `pixellab-stilprobe-figuren-07-12/kanon/`, `v3/`, `proflash/`: je acht Rotationen 80×80.
- `bestelle-stilprobe.py`, `bestellung-v3.json`, `bestellung-proflash.json`: Bestellweg und Job-Antworten.

Nichts davon liegt unter `public/sprites/figuren/` oder im Index `data/generated/figuren-sprites.json`; die beiden Probe-Figuren sind nicht im Spiel.
