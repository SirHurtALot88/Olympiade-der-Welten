# PixelLab-Stilprobe Figuren: v3 und Pro Flash gegen den Kanon (07.12.)

**Freigabe:** Chris am 07.12., wörtlich: „mach die stilprobe - nimm dafür eine figur die wir bereits haben damit wir die ergebnisse vergleichen können“. Anlass ist Empfehlung 2 aus `docs/design/pixellab-neuerungen-07-12.md` (zwei günstigere Figuren-Wege).

**Kurz:** Beide günstigen Wege liefern eine saubere, erkennbare Amarie, aber **keiner trifft unseren Kanon-Stil**. Verbraucht: **8 Generationen** (v3 2, Pro Flash 6). **Empfehlung: Kaderfiguren weiter über den Kanon (`create-character-pro` mit Porträt) bestellen.** Pro Flash ist der nähere der beiden Wege und einen zweiten, gezielten Versuch wert; v3 passt stilistisch nicht.

**Nachtrag Monster-Probe (07.12., Abschnitt „Monster-Probe und Gesamtkosten“ unten):** Leviathan über v3 mit der Kanon-Süd-Ansicht als Vorlage kostet gemessen **1 Generation** für die Basis und **2** für eine Walk-Richtung, genau wie beim Kanon. Fertige Figur hochgerechnet 22 statt 31 Generationen. Aber v3 stellt den liegenden Seeschlangen-Drachen in jeder Seitenansicht **aufrecht** hin; als Monster-Weg taugt es so nicht. Zweiter Versuch mit **128×128 und einer Kreatur ohne Beine** (Abyssalfin, Textweg): Basis **3**, eine Animationsrichtung **1** (Canvas 168), fertige Figur hochgerechnet 15 bis 24. v3 hat ihr aber **zwei Beine dazugezeichnet**. Für Monster bleibt der Kanon. **Größen (Chris’ Ziel „höchste Auflösung, Animation 1 je Richtung, meiste Bilder“):** gemessen kostet eine Animationsrichtung 1 Generation auf der 128er-Figur mit 16 Bildern und auf der 168er mit 12 Bildern (Vorschau der Oberfläche bestätigt), auf der 256er mit 16 Bildern 2. **Favorit 128×128 mit 16 Bildern, fertige Figur 15 Generationen**; Bedenken und Plan B im Abschnitt „Größen 128 / 168 / 256“.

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
4. **Bei Amarie nicht getestet (für v3 inzwischen am Monster gemessen, siehe Nachtrag unten: 1,0 Generation):** beide Endpunkte nehmen ein fertiges Süd-Sprite an und drehen es nur (v3 `reference_image`: 1 Generation bei 80×80; Pro Flash `first_frame`: 1 Generation). Hätten wir ein Süd-Sprite im Kanon-Stil, kostete die Figur 1 statt 10. Woher dieses Sprite ohne den Kanon-Endpunkt käme, ist offen; für Reparaturen einer vorhandenen Figur (Rotationen neu aus dem bestehenden Süd-Bild) wäre es schon heute ein billiger Weg. Ebenfalls nur nach Freigabe.

## Monster-Probe und Gesamtkosten (Nachtrag 07.12.)

**Freigabe:** Chris am 07.12., wörtlich: „die mitte also v3 fände ich am besten, hast du jeweils gemessen ob der verbrauch auch genau so war wie erwartet? wir hatten ja schon mal bei v3 dass du dachtest es wäre günstiger war aber dann noch deutlich teurer in summe! … Kannst du mal ein beispiel mit einem nicht menschlichen charakter, ein monster oder so machen wie das aussehen würde?“

**Antwort auf die Messfrage zu Amarie:** ja. Die 2,0 (v3) und 6,0 (Pro Flash) oben stammen aus `usage.generations` der Job-Antworten (`bestellung-v3.json`, `bestellung-proflash.json`), nicht aus der Kontodifferenz, und deckten sich mit der Erwartung. Gemessen war damit aber nur die **Basis**; keine Animation. Genau diese Lücke schließt dieser Abschnitt.

Vergleichsbogen: `pixellab-stilprobe-figuren-07-12/monster/vergleichsbogen-monster.png`

![Vergleichsbogen Monster](pixellab-stilprobe-figuren-07-12/monster/vergleichsbogen-monster.png)

### Monster und Modus

**Leviathan** (Charger / Dragon, Kanon-Figur vom 02.11., PixelLab-ID `33555e39-5a59-455e-bdfe-ab31a5722cde`, 80×80, `template_id=custom`): ein liegender Seeschlangen-Drache mit Flügeln, zwei Vorderklauen, goldener Mähne und Ketten. Gewählt, weil nichts an ihm menschlich ist und er den 80er-Rahmen fast ganz füllt (Süd 76×72 px), also der härteste Fall für Drehung und Animations-Canvas. Beschreibung wortgleich der Erzeugungs-Prompt der Kanon-Figur (`GET /characters/<id>`, Feld `prompt`).

**Gelaufen ist der Referenzmodus.** `/create-character-v3` nimmt laut API-Doku ein nach Süden blickendes Sprite als `reference_image` (höchstens 256×256) und dreht es nur; Preis `ceil(b·h·8/65536)`, bei 80×80 also 1. Mitgegeben wurde die Kanon-Süd-Ansicht (`monster/kanon/south.png`), dazu `n_directions` 8, `view` „low top-down“, `template_id` „custom“. Die Job-Antwort bestätigt `generation_mode: v3` (beim Textweg steht dort `pixen_v3`). Die Süd-Ansicht der v3-Figur ist pixelgleich mit der Vorlage. Neue PixelLab-ID `77a9c71f-230e-4d9a-beeb-accc870d7404`.

Darauf **eine** Animation: walk, Süd, `/characters/animations` mit `mode=pixminimax`, `frame_count` 16 (Kanon laut `scripts/figuren-bestelle-animationen.py`, geliefert 17 Bilder mit Startbild), Text „The sea serpent dragon slithers forward, its coiled body undulating in smooth waves and its wings beating slowly, then returns to the starting pose“.

### Gemessen (`usage.generations` der Job-Antworten)

| Bestellung | erwartet | **gemessen** | Canvas | Job |
|---|---:|---:|---|---|
| v3-Basis, Referenzmodus, 8 Richtungen | 1 (Formel) | **1,0** | 80×80 | `9884b130-b5ae-40f1-87ae-e2f665e9a3fa` |
| Walk Süd, pixminimax, 16 Bilder, auf der v3-Figur | 1 bis 2 | **2,0** | **108×108** | `48db3965-75a1-458f-8053-a8ac52216bf4` |
| v3-Basis, Textweg 60×60 (siehe „Zurückgezogen“ unten) | 2 (Formel) | **2,0** | 60×60 | `d34166d4-f534-41b3-b7e8-a5e0297dedf6` |
| **Summe Leviathan** | | **5,0** | | |

Mit den Größen-Proben weiter unten (128: 4,0; 168 und 256: 17,0) hat die Monster-Probe **26 Generationen** verbraucht, die ganze Stilprobe samt Amarie **34**. Je Bestellung genau ein POST unter `flock /tmp/pixellab-bestell.lock`, nichts wiederholt (`monster/bestelle-monster.py`, Protokolle `monster/bestellung-v3-*.json`). `/balance` als Nebenbeleg: 4759,41 → 4758,41 (Basis), 4757,41 → 4755,41 (Walk); dazwischen liefen fremde Bestellungen, maßgeblich sind die Job-Antworten.

**Es gibt keinen kostenfreien Kosten-Endpunkt für v3 und für pixminimax** (nur `/pro-flash/cost` und `/estimate-skeleton`, beide hier nicht zuständig). Vorab bestätigt wurde deshalb über die Formeln der API-Doku; die Basis traf genau, die Animation lag am oberen Ende der Spanne.

**Wächst der Animations-Canvas durch die v3-Figur?** Nein, nicht durch v3. Der Canvas der v3-Walk-Animation ist 108×108, **genau wie beim Kanon-Leviathan** (`public/sprites/figuren/leviathan/walk-south.png`, 17 Bilder je 108 px). Der Canvas hängt daran, wie ausladend die Figur ist, nicht am Endpunkt, mit dem sie erzeugt wurde. Die Vorschau der PixelLab-Oberfläche („Costs 1 generation per direction“) stimmt für solche Figuren nicht; abgerechnet wird nach dem vergrößerten Canvas.

**Wo die Grenze liegt (aus den Job-Kosten vom 21.11. und den Streifenhöhen im Repo abgelesen, nicht neu bestellt):** eine 16-Bilder-Richtung kostet 1 Generation bis Canvas 92 px und 2 ab 96 px (Conan 80, Emilia 84/88, Queen Loriana 92: je 1; Amarie Nord 96, Zynara 96/100, Zyra 104, Leviathan 108: je 2). Die 8-Bilder-Animation (Treffer) kostet immer 1.

### Hochgerechnet: fertige Kaderfigur (Basis + walk/angriff/treffer/tod in Süd/Ost/Nord)

Zwölf Animationsrichtungen: neun mit 16 Bildern, drei mit 8 Bildern.

| Figurtyp | Animationen | Kanon (Basis 10) | v3 Referenzmodus (Basis 1) | v3 Textweg (Basis 2) |
|---|---:|---:|---:|---:|
| ausladend, Canvas ≥ 96 in allen Richtungen (Leviathan) | 9·2 + 3·1 = 21 | **31** | **22** | 23 |
| mittel (Schnitt der sechs Kaderfiguren vom 21.11.: 87/6) | 14,5 | **24,5** (Ist: 147 für sechs) | 15,5 | 16,5 |
| kompakt, Canvas ≤ 92 (Conan) | 12 | **22** (Ist) | 13 | 14 |

Gemessen sind darin: die Kanon-Zeilen „mittel“ und „kompakt“ (Ist vom 21.11., `docs/design/figuren-kader-dp-21-11.md`), die v3-Basis (1,0 bzw. 2,0) und **eine** v3-Animationsrichtung (2,0). Alles andere ist gerechnet: die übrigen elf Richtungen des Leviathan nach der Grenze oben (seine Kanon-Streifen sind 108 bis 112 px), und die Annahme, dass eine v3-Figur dieselben Animationskosten hat wie die gleich große Kanon-Figur (für Süd gemessen, für Ost und Nord nicht).

**Was das für Chris’ Sorge heißt:**

- Die Animationen sind der größere Posten (12 bis 21 von 22 bis 31) und **bei v3 nicht billiger**. v3 spart nur an der Basis: 8 bis 9 Generationen je Figur, also 26 bis 41 %, nicht „ein Fünftel der Kosten“.
- **Der Fall „in Summe teurer“ ist real, aber er kommt aus der Figurgröße:** Die Text-v3-Amarie oben ist 77 px hoch und stößt an den Rand, die Kanon-Amarie 59 px. Zeichnet v3 eine Figur so groß, wächst ihr Animations-Canvas über 92 px, und alle neun 16-Bilder-Richtungen kosten 2 statt 1: 2 + 21 = **23** gegen 22 für eine kompakte Kanon-Figur (Conan) bzw. 25 für die Kanon-Amarie. Die Ersparnis ist dann weg oder fast weg. Für Amarie ist das nicht gemessen (keine Animation bestellt), nur aus der Grenze abgeleitet.
- Im Referenzmodus bestimmt die Vorlage die Größe, dort gibt es diesen Effekt nicht. Der Referenzmodus braucht aber ein fertiges Süd-Sprite; für eine **neue** Figur gibt es das nicht ohne den Kanon-Endpunkt (10) oder einen anderen Zeichner.

### Bewertung (selbst angesehen, Bogen und 3×-Lupe)

Hinweis aus der PixelLab-Oberfläche, den Chris weitergegeben hat: „Pro is recommended for custom characters — v3 assumes a standing, full-body subject and tends to add limbs.“ Genau das zeigt die Probe.

| Kriterium | v3 Referenzmodus gegen Kanon |
|---|---|
| **Haltung** | **Hauptmangel.** Der Kanon-Leviathan liegt in den Seitenansichten als waagerechte Schlange (Ost/West 74 px breit, 59 hoch). v3 richtet ihn in allen sieben gedrehten Ansichten auf wie eine stehende Figur (Ost/West 58 breit, 74 bis 75 hoch, Nordost 49 breit, 76 hoch): Oberkörper senkrecht, Schlangenleib als Sockel darunter. |
| **Gliedmaßen** | Keine zusätzlichen Beine, aber menschliche Deutung: in Nord hängen zwei Arme seitlich am aufrechten Rumpf, darunter ein brauner Fleck wie ein Gürtel oder Lendenschurz, den die Figur nicht hat. In Nordost/Nordwest wirkt der Rücken wie ein stehender Körper mit Flügeln. In Ost ist nur ein dünner Arm zu sehen, die Kanon-Klauen fehlen. |
| **Richtungen** | Blickrichtung stimmt überall, Ost und West sind echte Gegenstücke (kein West-Fehler wie bei der Text-Amarie). Der Schlangenleib liegt aber in jeder Ansicht anders (Schwanz links, Schleife, Doppelschleife); das tut er beim Kanon auch. |
| **Stiltreue** | Gut. Umriss, Farben (Blaugrün/Gold) und Flächigkeit kommen von der Vorlage. Etwas feinere Abstufung (54 bis 56 Farben je Bild gegen 38 bis 40), Zähne heller, Mähne als großer heller Schopf. |
| **Größe im Rahmen** | Passt, kein Anstoßen (Inhalt 2 bis 78), aber durch die aufrechte Haltung in Spielgröße schmaler und höher als der Kanon. |
| **Artefakte** | Keine losen Pixel, keine halbtransparenten Kanten. Die Ketten fehlen in fast allen Ansichten; der braune Fleck in Nord (siehe oben). |
| **Dasselbe Monster?** | Von vorn ja (identisch). In der Bewegung nein: im Spiel sähe man beim Richtungswechsel eine liegende Schlange zu einem stehenden Drachen werden. |
| **Walk Süd** | Brauchbar und dem Kanon ebenbürtig: Flügelschlag, Schwanz schwingt aus, Kopf und Farben bleiben stabil, keine Drehung. Der Kanon-Walk verformt den Leib in Bild 4 bis 7 stärker. Die Animation ist nicht das Problem. |

**Urteil:** Für ein Monster mit eigener Körperform liefert v3 trotz Kanon-Vorlage keine brauchbaren Rotationen; PixelLabs eigener Hinweis trifft zu. Für solche Figuren bleibt der Kanon (`create-character-pro`).

### Zurückgezogen: v3 in 60×60

Chris schlug zwischendurch vor, v3 mit kleinerem Rahmen zu probieren („ggf. mit 60x60 … ab WANN es weniger kostet“), und zog das kurz darauf zurück („60x60 musst du damit nicht mehr testen weil 80x80 auf jeden fall geht“). Die Basis war da schon bestellt (**2,0 Generationen**, Textweg, weil der Referenzmodus die Größe der Vorlage nimmt); **eine Animation darauf wurde nicht bestellt**, der Schritt ist im Skript gesperrt. Die Figur steht nur als Beleg in der dritten Zeile des Bogens (auf 80×80 gepolstert, nicht skaliert; PixelLab-ID `a3c0e4f9-94e8-4c15-a2b6-1a1d068f364d`):

- Sie zeigt nebenbei, was der **Textweg ohne Vorlage** aus der Leviathan-Beschreibung macht: einen gedrungenen, sitzenden westlichen Drachen in Orange und Blau, 58 px hoch, feinteilig (56 bis 65 Farben). Kein Seeschlangenleib, kein Leviathan, anderer Stil.
- Die Figur füllt den 60er-Rahmen bis zum Rand (Inhalt 1 bis 59). v3 zeichnet also „rahmenfüllend“, egal wie groß der Rahmen ist; über die Rahmengröße ließe sich die Figurhöhe steuern (60er-Rahmen ergibt etwa Kanon-Höhe).
- **Ob das Animationen billiger macht, ist nicht gemessen.** Laut API-Doku eher nicht: pixminimax rechnet nach dem hochskalierten Canvas (bis 64 px ×4, bis 128 px ×2), und nennt 64 px ausdrücklich als teuerste Klasse (2 für 16 Bilder). Billig ist nach den Ist-Zahlen das Fenster bis 92 px im Zweierbereich. Ein 60er-Canvas wäre demnach nicht günstiger als ein 80er mit kompakter Figur.

### v3 mit 128×128: Kreatur ohne Beine (Abyssalfin)

**Freigabe:** Chris am 07.12., wörtlich: „dann guck lieber wie der stand mit 128x128 mit v3 ist ob das funktioniert mit kreaturen die keine beine haben und was eine animation kostet“.

Vergleichsbogen: `pixellab-stilprobe-figuren-07-12/monster/vergleichsbogen-128.png`

![Vergleichsbogen 128](pixellab-stilprobe-figuren-07-12/monster/vergleichsbogen-128.png)

**Kreatur:** Abyssalfin (Kanon-Figur vom 31.10., `4a011ffc-2424-4d8d-84d4-0ce99f0de3df`, 80×80, `custom`): Meermann mit Flossenschwanz statt Beinen. Beschreibung wortgleich der Kanon-Prompt: „A deep-sea humanoid merman creature with a long finned tail instead of legs, translucent fins, bioluminescent skin, full body pixel art character.“

**Modus: Textweg** (`generation_mode: pixen_v3`), `image_size` 128×128, 8 Richtungen, `view` „low top-down“, `template_id` „custom“. Der Referenzmodus schied aus, weil er die Größe der Vorlage übernimmt und die Kanon-Vorlage 80×80 ist; so entsteht auch eine neue Figur, für die es noch kein Sprite gibt. Neue PixelLab-ID `9f8fbe07-8677-4107-a494-cc264206aa16`. Darauf eine Fortbewegungs-Animation Süd, pixminimax, 16 Bilder, Text „glides forward on its long finned tail, the tail undulating from side to side and the arms swinging naturally, then returns to the starting pose“ (bewusst ohne „walks“, damit der Text keine Beine nahelegt).

| Bestellung | erwartet (Doku) | **gemessen** | Canvas | Job |
|---|---:|---:|---|---|
| v3-Basis Textweg 128×128, 8 Richtungen | 3 (Staffel 91 bis 128 px) | **3,0** | 128×128 | `f61c910e-6064-4732-9688-b42878140bfc` |
| Fortbewegung Süd, pixminimax, 16 Bilder | 1 bis 2 | **1,0** | **168×168** | `4640045e-6ef6-4cba-9724-3e6e60e7acc0` |

Vorab geprüft über die Preisstaffel im Werkzeugführer der API (einen kostenfreien Kosten-Endpunkt gibt es für v3 und pixminimax nicht): v3 aus Text 2 bis 90 px, 3 bis 128 px, 4 bis 156 px; zum Vergleich kostet der Kanon-Endpunkt bei 114 bis 128 px **25**. `/balance` als Nebenbeleg 4728,41 vor der Basis, 4721,41 → 4720,41 um die Animation. Die Abfrage nach dem Basis-POST brach ein Zeitlimit der Shell ab; Job und Figur wurden per kostenlosem GET nachgetragen, kein zweiter POST.

**Die Animation kostet bei 128 weniger als bei 80, und das ist kein Zufall.** PixelLab hat den Animations-Canvas auf 168 px vergrößert. pixminimax rechnet nach dem hochskalierten Canvas: bis 128 px wird verdoppelt, darüber nicht mehr. 168 px bleibt also 168, während der 108er-Canvas des Leviathan als 216 abgerechnet wird. Deshalb 1,0 hier und 2,0 dort. Teuer (2) wäre ein Animations-Canvas von genau 96 bis 128 px; ob eine 128er-Figur dort landen kann, wenn die Bewegung keinen Platz braucht, ist nicht gemessen.

**Hochrechnung fertige Figur (Basis + zwölf Animationsrichtungen):**

| | Basis | Animationen | Summe |
|---|---:|---:|---:|
| Kanon 80×80, Abyssalfin (Streifen im Repo 104 bis 112 px, also 9·2 + 3·1) | 10 (Ist) | 21 (gerechnet nach der Grenze vom 21.11.) | **31** |
| v3 128×128, wenn alle Richtungen wie Süd auf über 128 px wachsen | 3,0 (gemessen) | 12 (eine Richtung gemessen, elf gerechnet) | **15** |
| v3 128×128, schlechtester Fall (alle neun 16-Bilder-Richtungen bei 2) | 3,0 | 21 | **24** |
| Kanon-Endpunkt in 128×128 (nur zum Vergleich, nie bestellt) | 25 (Doku) | 12 bis 21 | 37 bis 46 |

Rein nach Kosten ist v3 in 128 der günstigste Weg dieser Probe, etwa die Hälfte des Kanons. Nicht eingerechnet: 168er-Streifen sind als Dateien gut zweieinhalbmal so groß wie 104er (Fläche je Bild).

**Bewertung: funktioniert v3 ohne Beine? In diesem Lauf nein; über alle drei Größen (Abschnitt „Größen 128 / 168 / 256“ unten) in einem von drei Läufen ja. Verlässlich ist es nicht.**

| Kriterium | v3 128×128 gegen Kanon |
|---|---|
| **Beine** | **v3 hat zwei Beine dazugedichtet**, in allen acht Richtungen, mit Füßen, obwohl der Text „a long finned tail instead of legs“ sagt. Der Schwanz kommt zusätzlich als Anhängsel am Rücken. Das ist genau PixelLabs Warnung („assumes a standing, full-body subject and tends to add limbs“). Der Kanon zeigt den Schlangenleib ohne Beine. |
| **Haltung** | Aufrecht stehender Mensch mit Flossen an Unterarmen und Hüfte. Artgerecht (aufgerollter Schwanz als Standfläche) ist nur der Kanon. In der Animation **geht** die Figur auf den Beinen, trotz „glides on its tail“. |
| **Richtungen** | Blickrichtung stimmt in allen acht, Ost und West sind Gegenstücke. Zwei Brüche: von hinten hat die Figur langes, glattes Haar bis zur Hüfte, von vorn nur Kopfflossen; und die Schwanzflosse wechselt die Seite (Süd rechts, Südost verschwunden, Nord doppelt). |
| **Detail und Stil** | Viel mehr Detail als der Kanon (Bauchschuppen, Muskeln, Flossenstrahlen; 46 Farben je Bild gegen 17 bis 18), realistische Proportionen (etwa 6 Köpfe hoch) statt gedrungen mit großem Kopf (etwa 2,5). Sauber gezeichnet, aber ein anderer Stil als unsere Figuren. |
| **Größe** | 120 px hoch im 128er-Rahmen, füllt ihn fast ganz. In Originalgröße doppelt so hoch wie der Kanon-Abyssalfin (65 px). |
| **Auf 80×80 gerechnet** | Faktor 0,625 ist kein ganzzahliges Verhältnis: Umrisse brechen auf, Gesicht und Bauchschuppen werden zu Rauschen, die Figur ist 75 px hoch und damit immer noch größer als Kanon-Figuren. Die feinen Details, für die man 128 bestellt, gehen dabei verloren. 128er-Figuren sind nur in Originalgröße sinnvoll (wie Voidrake und Lava-Golem im Bestand, `canvas: 128`). |
| **Artefakte** | Keine losen Pixel, keine halbtransparenten Kanten. |
| **Animation** | Flüssig, Farben und Gesicht stabil, keine Drehung zur Kamera; der Schwanz schwingt, die Beine schreiten. Technisch gut, inhaltlich die falsche Kreatur. |

**Korrektur (Chris, 07.12.): auch die 168er-Figur hat einen Fuß (Süd, rechts unten unter dem Schwanz); die Aussage „in 168 ein richtiger Meermann ohne Beine“ in diesem und im nächsten Abschnitt ist falsch, siehe „168 ohne Beine“ unten. Mit dem alten Kanon-Text blieb also keiner der drei Läufe beinlos.**

**Urteil:** v3 in 128×128 ist billig und zeichnet schön, hält aber die Körperform einer beinlosen Kreatur nicht verlässlich. Derselbe Text ergab in 128 und 256 einen stehenden Zweibeiner mit Schwanz und in 168 einen richtigen Meermann ohne Beine; das ist Würfelglück je Lauf, keine Frage der Größe. Zusammen mit dem Leviathan (mit Vorlage: aufgerichtet; ohne Vorlage: sitzender Drache statt Seeschlange) hielt v3 die Körperform in einem von fünf Monster-Versuchen. Ob eine deutlich schärfere Beschreibung („no legs, no feet, lower body is a single snake tail“) die Quote hebt, ist nicht getestet.

### Größen 128 / 168 / 256 und die Ein-Generationen-Grenze der Animation

**Freigabe und Ziel:** Chris am 07.12., wörtlich: „erstelle noch mal nur das haupt bild von einem 168x und 256x charakter. evtl können wir doch noch detaillierter werden, wichtig ist nur dass die animationen pro richtung immer 1 kosten! das ist das teure am ende!“ und: „was ich sehe bei 168x sind bis 12 frames nur 1 generation -> das wäre mega! (pixminimax) … Ich möchte dass du am ende bewertest und dass wir die höchste auflösung nehmen mit größtem detail und nähe an der vorlage die bei animationen 1 pro richtung kostet mit maximaler frame anzahl. Denke dann sieht es am smoothesten aus – bei bedenken sag mir gerne was anderes.“

Vergleichsbogen: `pixellab-stilprobe-figuren-07-12/monster/vergleichsbogen-groessen.png`

![Vergleichsbogen Größen](pixellab-stilprobe-figuren-07-12/monster/vergleichsbogen-groessen.png)

Dieselbe Beschreibung (Abyssalfin) im Textweg, je Größe ein eigener Lauf; v3 liefert immer alle acht Rotationen, „nur das Hauptbild“ gibt es bei diesem Endpunkt nicht. Die drei Figuren sind deshalb drei verschiedene Zeichnungen, nicht dieselbe Figur in drei Auflösungen.

#### Gemessen

| Bestellung | erwartet (Doku) | **gemessen** | Canvas | Job |
|---|---:|---:|---|---|
| v3-Basis 128×128 | 3 | **3,0** | 128, Figur 120 px | `f61c910e-…` (oben) |
| v3-Basis 168×168 | 5 | **5,0** | 168, Figur 153 px | `7caa3cbb-1945-46d3-9d6d-0baba355c855` |
| v3-Basis 256×256 | 9 | **9,0** | 256, Figur 229 px | `38d87f1f-d04a-4703-bbe2-0d6403cbacb3` |
| Animation Süd auf 128, **16** Bilder | 1 bis 2 | **1,0** | **168** | `4640045e-…` (oben) |
| Animation Süd auf 168, **12** Bilder | 1 (Vorschau der Oberfläche) | **1,0** | **216** | `da55acab-2436-441b-93ce-56e62ed3a9c8` |
| Animation Süd auf 256, **16** Bilder | 2 | **2,0** | **256** | `bfe94a08-fe73-4b9d-9dfc-52c03ce296dd` |

**Die Vorschau der Oberfläche stimmt mit der Abrechnung überein:** 168er-Figur, Canvas 216, 12 Bilder, 1 Generation, genau wie in Chris’ Bildschirmfoto. PixelLab-IDs: 168 `fdba6eef-2a36-4b76-8b5c-806a42c478a3`, 256 `a4dbb5a4-f201-47f6-a83a-a4fe8c996a99`.

Verbrauch dieses Abschnitts 17 Generationen; die ganze Monster-Probe **26**, die Stilprobe samt Amarie **34**.

**Einen kostenfreien Kosten- oder Vorschau-Endpunkt für `/characters/animations` gibt es nicht** (geprüft: `openapi.json`, `llms.txt`, Werkzeugführer; nur `/pro-flash/cost` und `/estimate-skeleton`, beide nicht zuständig; kein Trockenlauf-Feld). Die Tabelle unten stützt sich deshalb auf die Regel im Werkzeugführer und auf sechs echte Abrechnungen.

#### Wo die Grenze liegt

Regel laut Werkzeugführer: pixminimax kostet 1 für jede Animation mit 4 oder 8 Bildern; längere folgen dem **hochskalierten Animations-Canvas** (Kante bis 64 px ×4, bis 128 px ×2, darüber ×1). Alle sechs Messpunkte passen auf eine Faustformel: **1 Generation, solange (hochskalierte Kante)² × Bildzahl unter 589.824 bleibt** (das ist 768²), sonst 2.

| Messpunkt | hochskalierte Kante | Bilder | Kante² × Bilder | abgerechnet |
|---|---:|---:|---:|---:|
| 128er-Figur, Canvas 168 (heute) | 168 | 16 | 451.584 | 1 |
| Kanon 80, Canvas 92 (21.11.) | 184 | 16 | 541.696 | 1 |
| 168er-Figur, Canvas 216 (heute) | 216 | 12 | 559.872 | 1 |
| Kanon 80, Canvas 96 (21.11.) | 192 | 16 | 589.824 | 2 |
| Leviathan v3 80, Canvas 108 (heute) | 216 | 16 | 746.496 | 2 |
| 256er-Figur, Canvas 256 (heute) | 256 | 16 | 1.048.576 | 2 |

Die Formel ist aus den Messungen abgelesen, nicht von PixelLab bestätigt; für den oberen Bereich (40 Bilder) nennt die Doku höhere Werte als die Formel.

**Entscheidend ist der Animations-Canvas, nicht die Figurgröße.** PixelLab wählt ihn selbst, etwa 30 % größer als die Figur, wenn die Bewegung Platz braucht (128 → 168, 168 → 216; 256 bleibt 256, das ist die Obergrenze).

| Figur | Animations-Canvas (beobachtet) | 8 Bilder | 12 Bilder | 16 Bilder (Kanon) | 20 Bilder | **meiste Bilder für 1 Gen.** |
|---|---|---:|---:|---:|---:|---|
| 80, kompakt | 80 bis 92 (zählt 160 bis 184) | 1 | 1 | **1** (gemessen) | 1 bei Canvas 80 bis 84, sonst 2 (gerechnet) | 16, bei sehr kompakten 20 |
| 80, ausladend | 96 bis 112 (zählt 192 bis 224) | 1 | 1 bis Canvas 108, bei 112 2 (gerechnet) | **2** (gemessen) | 2 | 12 |
| 128 | 168 (bei Bestandsfiguren 132 bis 172) | 1 | 1 | **1** (gemessen) | 1 (gerechnet: 564.480) | **16 sicher, 20 wahrscheinlich** |
| 128, Canvas wächst nicht | 128 (zählt 256) | 1 | 2 | 2 (Doku) | 2 | 8 |
| 168 | 216 | 1 | **1** (gemessen) | 2 (gerechnet: 746.496, derselbe Wert wie die Leviathan-Messung) | 2 | **12** |
| 256 | 256 | 1 (Doku) | 2 (gerechnet) | **2** (gemessen) | 3 (gerechnet) | **8** |

Zwei Dinge fallen auf. Erstens: **128 ist die höchste Auflösung, bei der die volle Kanon-Bildzahl (16 + Startbild) 1 Generation kostet.** 168 schafft das nur mit 12 Bildern, 256 nur mit 8. Zweitens: es gibt bei 128 eine Falle. Bleibt der Animations-Canvas bei genau 128 (im Bestand: Lava-Golem), wird er verdoppelt gezählt und 16 Bilder kosten 2. v3-Figuren füllen den Rahmen fast ganz (120 von 128 px), darum ist das Wachsen auf 168 der Normalfall, garantiert ist es nicht.

#### Gesamtkosten einer fertigen Figur (Basis + walk/angriff/treffer/tod in Süd/Ost/Nord)

| Weg | Basis | Animationen | **Summe** | Bilder walk/angriff/tod | Herkunft |
|---|---:|---:|---:|---|---|
| Kanon 80 (`create-character-pro`, mit Porträt) | 10 | 12 bis 21 | **22 bis 31** (Schnitt 24,5) | 16 | Ist vom 21.11. |
| v3 80, Textweg | 2 | 12 bis 21 | 14 bis 23 | 16 | Basis gemessen, Animation eine Richtung gemessen |
| **v3 128, Textweg** | 3 | 12 | **15** | 16 | Basis und eine Richtung gemessen, elf gerechnet |
| v3 168, Textweg, 12 Bilder | 5 | 12 | **17** | 12 | Basis und eine Richtung gemessen, elf gerechnet |
| v3 168, Textweg, 16 Bilder | 5 | 21 | 26 | 16 | gerechnet |
| v3 256, Textweg, 16 Bilder | 9 | 21 | 30 | 16 | Basis und eine Richtung gemessen |
| v3 256, Textweg, 8 Bilder | 9 | 12 | 21 | 8 | gerechnet |
| Kanon-Endpunkt in 128 (mit Porträt; 25 laut Doku, größer geht er nicht) | 25 | 12 | 37 | 16 | Doku, nicht bestellt |

#### Bewertung gegen das Ziel, mit den Bedenken

**(a) Kommt das Detail in der Arena an?** Nur zum Teil. Der Spiel-Motor zeichnet jede Figur auf dieselbe Höhe normiert: 52 px mal Arena-Maßstab, Faktor zwischen 0,3 und 1,8, ohne Glättung (`arena-engine/11-01-figur-pixel.js`, `zeichnePixelFigur`: `PIXEL_HOEHE`, `imageSmoothingEnabled=false`). Eine 120 px hohe Figur wird bei Maßstab 1 also auf 43 % verkleinert, eine 229 px hohe auf den Mindestfaktor 30 % (und steht dann mit 69 px sogar größer da als alle anderen). Der Bogen zeigt drei Maßstäbe:

- **Maßstab 1,0 (52 px):** Der Kanon ist am besten lesbar. 128 und 168 werden zu dunklem Pixelrauschen, Gesicht und Schuppen sind weg; 256 ist ein dunkler Fleck.
- **Maßstab 1,5 (78 px):** 128 und 168 lesbar, aber körnig; der Kanon wirkt grob, bleibt klar.
- **Maßstab 2,0 (104 px):** Hier gewinnt die höhere Auflösung sichtbar, 128 sauber, 168 mit dem meisten Detail; der Kanon zeigt Klötzchen. 256 bleibt verrauscht, weil es immer noch auf 45 % verkleinert wird.

Welchen Maßstab die Arena auf den Zielbildschirmen tatsächlich nutzt, ist hier **nicht gemessen**. Das lässt sich ohne eine einzige Generation prüfen, siehe (b).

**(b) Stilbruch neben den vorhandenen Figuren?** Den Mix gibt es schon: von 367 Figuren im Index haben 328 den Canvas 80, **30 den Canvas 168** (darunter Lilithara aus Chris’ Kader, The Unseen, Noface, Draco; Figurhöhe 96 bis 126 px, Walk-Streifen mit 8 + 1 Bildern), **8 den Canvas 128** (A-Kalya, Kiti, Voidrake, Lava-Golem …) und eine 96. Wie eine hochaufgelöste Figur neben 80ern in der echten Arena aussieht, kann man also heute am Spielstand ansehen. Der eigentliche Bruch ist der Zeichenstil von v3 (realistische Proportionen, viele Farbstufen) gegen den gedrungenen Kanon, nicht die Pixelzahl.

**(c) Datei- und Ladegröße.** Ein Walk-Süd als Einzelbilder: 78 kB (Canvas 108), 163 kB (168), 239 kB (216, nur 13 Bilder), 355 kB (256). Im Bestand wiegt eine ganze Figur im Median 92 kB (80), 178 kB (128), 260 kB (168). Schwerer wiegt der Speicher nach dem Entpacken, zwölf Streifen je Figur: rund 10 MB bei Canvas 108, 23 MB bei 168, 29 MB bei 216 (13 Bilder), 53 MB bei 256. Zwölf Figuren in einer Arena: etwa 115 MB, 275 MB, 350 MB, 640 MB. 128 ist damit gut tragbar, 256 nicht.

**(d) Bildzahl.** Der Kanon hat 16 + 1 Bilder für walk, angriff und tod. 168 erzwingt für 1 Generation 12 Bilder, 256 nur 8; das ist weniger flüssig, also das Gegenteil von „am smoothesten“. Nur 128 hält die 16 (und laut Rechnung sogar 20). Der Motor kommt mit abweichender Bildzahl zurecht (der Index führt sie je Animation; die 168er im Bestand haben 9).

**(e) Nähe zur Vorlage.** v3 nimmt **kein Porträt und kein Konzeptbild**, in keiner Größe. Es kennt nur Text oder ein fertiges Süd-Sprite (`reference_image`, höchstens 256×256), das es dann dreht. Das Porträt als Vorlage nimmt allein der Kanon-Endpunkt (`create-character-pro`, `create_from_concept`), und der endet bei 128 px und kostet dort 25. Höchste Auflösung und Nähe zur Vorlage gehen bei v3 also nicht zusammen. Dazu kommt die Körperform: Menschen trifft v3, Monster in dieser Probe in einem von fünf Läufen.

**Optisch:** 128 ist der beste Kompromiss (klar gezeichnet, bei großem Maßstab deutlich feiner als der Kanon, verliert verkleinert am wenigsten). 168 hat am meisten Detail und in diesem Lauf die richtige Körperform, braucht aber großen Maßstab und 12 Bilder. 256 lohnt nicht: teuer, dunkel, verrauscht nach dem Verkleinern, 8 Bilder für 1 Generation, hoher Speicher.

#### Empfehlung mit Zahlen

**Favorit, wenn Chris bei v3 bleiben will: 128×128, Textweg, Animationen mit 16 Bildern (Kanon-Bildzahl), 1 Generation je Richtung. Fertige Figur 3 + 12 = 15 Generationen** statt 24,5 im Schnitt beim Kanon. Das ist nach Chris’ eigener Regel (höchste Auflösung, bei der die Animation mit den meisten Bildern 1 kostet) die richtige Größe: 168 wäre höher aufgelöst, hat aber nur 12 Bilder. Nur für Figuren mit Menschenkörper; nach jeder Animationsbestellung `usage.generations` und den Canvas prüfen (Falle Canvas 128).

Vor einem Umstieg zwei Dinge, die kein oder wenig Guthaben kosten:

1. **Sichtprüfung am echten Spielstand, 0 Generationen:** Lilithara (168) und A-Kalya (128) neben 80er-Figuren in Feldspiel, Bahn und Bühne bei 1920×1080 und 2560×1440 ansehen. Wirken sie dort schärfer oder nur körniger? Das entscheidet Bedenken (a) und (b) ehrlicher als jeder Bogen.
2. **Eine vollständige 128er-Figur messen** (15 Generationen erwartet, eigene Freigabe): alle zwölf Richtungen, damit die elf gerechneten Werte belegt sind, und ob 20 Bilder wirklich noch 1 kosten.

**Plan B, falls (a) oder (b) überwiegen oder die Porträt-Treue zählt: beim Kanon 80 bleiben** (`create-character-pro` mit Porträt, 10 + 12 bis 21). Den Animationsposten kann man auch dort drücken: ausladende Figuren (Canvas 96 bis 108) kosten mit 12 statt 16 Bildern 1 statt 2 je Richtung, das spart bis zu 9 Generationen je Figur, bei kompakten Figuren ändert sich nichts. Für Monster und alles ohne Menschenkörper ist der Kanon ohnehin der einzige verlässliche Weg.

**Nicht empfohlen:** 256 (jede Rechnung dagegen) und 168 als Standard (12 Bilder, 17 Generationen, fast doppelter Speicher gegenüber 128).

### Empfehlung nach der Monster-Probe

1. **Monster und alles ohne Menschenkörper: Kanon, nicht v3.** Aufrechte Haltung und menschliche Gliedmaßen sind ein Modellverhalten von v3, kein Zufallstreffer; bei der beinlosen Kreatur kamen in zwei von drei Läufen zwei Beine dazu.
2. **Wenn v3 für menschliche Kaderfiguren gewünscht ist** (Chris’ Favorit), dann mit zwei Auflagen: die Figur muss im 80er-Rahmen bei rund 60 px Höhe bleiben (sonst kosten die Animationen das Gesparte), und vor dem Umstieg gehört eine vollständige Figur mit allen zwölf Richtungen gemessen (etwa 14 bis 23 Generationen, braucht eigene Freigabe). Bisher ist für v3 genau eine Animationsrichtung gemessen.
3. **Größenwahl:** siehe „Empfehlung mit Zahlen“ im Abschnitt davor (Favorit v3 128×128 mit 16 Bildern für Figuren mit Menschenkörper, Plan B Kanon 80).
4. **Rechengröße für Planungen:** Basis 10 (Kanon), 2 (v3 Text) oder 1 (v3 mit Vorlage); Animationen 12 bis 21 je Figur, unabhängig vom Weg; die Vorschau „1 je Richtung“ gilt bei 16 Bildern nur bis 92 px Animations-Canvas und wieder ab etwa 132 px, dazwischen 2.

## 168 ohne Beine (Nachtrag 07.12.)

**Freigabe (Chris, 07.12., wörtlich):** „v3 referenz sieht hier am besten aus, bei abyssalfin haben wir das problem dass er immer beine bekommt und nicht schlangenmäßig unterwegs ist wie im original. Wenn ich das richtig sehe schaffen wir bis 8 frames auf 256px und 168px mit 12 frames bei pixminimax. tendenz bei mir würde 168 sagen, aber bekommen wir leute auch ohne beine hin wäre die frage?“

**Drei Präzisierungen während der Probe (Chris, 07.12.):**

1. „kannst du als referenz nicht das ursprüngliche BILD nehmen anstatt die ursprüngliche figur? so wollen wir das ja generell machen und daran müssen wir messen. Und sinnvoll wäre eh immer eine QS zu machen beim generieren BEVOR man dann in die animationen geht, also immer nur den stillstehenden charakter zeigen und animationen nur wenn der wirklich aussieht wie die vorlage.“ Maßstab ist seitdem das **Originalbild** (`public/portraits/abyssalfin.jpg`), nicht die 80er-Kanonfigur. Der geplante Weg C (Kanon-Süd per `/resize` hochziehen) entfiel und wurde nie bestellt.
2. „bitte schau mal auch bei 168px war ein fuß mit dabei! das darf dann nicht passieren“. Das betrifft die 168er-v3-Figur aus dem Abschnitt „Größen 128 / 168 / 256“ oben: **die dortige Bewertung „richtiger Meermann ohne Beine“ war falsch**, in der Süd-Ansicht steht rechts unten unter dem Schwanz ein einzelner Fuß (Lupe: `beinlos-168/lupe-v3-168.png`). Seitdem gilt: jede Richtung einzeln in der 3×-Lupe, jeder Ansatz von Fuß, Bein, Zehe, Knie oder Stand auf zwei Punkten ist ein Fehler.
3. Kurswechsel mit eigener Freigabe: **v3 wird nicht weiterverfolgt, weil es kein Bild als Vorlage nimmt.** Stattdessen genau eine neue Figur im Kanon-Weg: `/create-character-pro` in 168 mit dem Originalbild als `concept_image`, Deckel 30 Generationen.

Vergleichsbogen: `pixellab-stilprobe-figuren-07-12/beinlos-168/vergleichsbogen-beinlos-168.png` (Originalbild links, je Weg acht Richtungen 1:1, die vier Süd-Kandidaten von Weg B, Arena-Spielgröße in Maßstab 1,0 / 1,5 / 2,0, zwei Filmstreifen). Lupen 3× je Richtung: `beinlos-168/lupe-pro.png`, `lupe-b.png`, `lupe-a.png`, `lupe-v3-168.png`.

![Vergleichsbogen 168 ohne Beine](pixellab-stilprobe-figuren-07-12/beinlos-168/vergleichsbogen-beinlos-168.png)

### Was die API hergibt (OpenAPI gelesen am 07.12.)

- **`/create-character-v3` hat kein Negativ-/Avoid-Feld und nimmt kein Konzeptbild.** Hebel im Textweg sind nur `description`, `detail`, `outline`, `view`, `template_id`. Im Referenzmodus nimmt es ein fertiges Süd-Sprite (höchstens 256×256) und übernimmt dessen Größe.
- Ein **Bild als Vorlage bei 168 px** nehmen: `/generate-image-v2` (`reference_images`, bis vier, plus `style_image`; bei 86 bis 170 px vier Bilder je Auftrag) und `/create-character-pro` (`concept_image` bis 1024×1024, `image_size` 32 bis 168). `/create-image-pixen` nimmt kein Bild, Pro Flash nur ein Stilbild (6 Gen. bei 168 laut `/pro-flash/cost`), `/portrait-character-pro` hat kein Textfeld und endet bei 160, `/resize` (1 Gen., höchstens 200×200) nimmt nur ein Sprite.
- **Einzelne Richtung neu drehen:** `/create-character-v3` und `/generate-8-rotations-v3` nehmen `direction_images`: mitgegebene Richtungen bleiben unverändert, gezeichnet werden nur die fehlenden. Ein Preisnachlass dafür ist nicht dokumentiert (Referenzmodus bei 168: 4 Gen.; sind alle Richtungen mitgegeben, kostet der Import 0,25). `/create-character-pro` kann nur alle acht neu drehen (`rotate_character`). **Nicht gemessen**, weil in dieser Probe keine Richtung durchfiel.

### Wege und gemessene Kosten (`usage.generations` der Job-Antworten)

Je Bestellung ein POST unter `flock /tmp/pixellab-bestell.lock`, nichts wiederholt (`beinlos-168/bestelle-beinlos.py`, Protokolle `beinlos-168/bestellung-*.json`).

| Schritt | Endpunkt | erwartet | **gemessen** | Ergebnis | Job |
|---|---|---:|---:|---|---|
| A Basis | `/create-character-v3` Textweg 168, scharfe Körperbeschreibung („NO legs and NO feet … ONE single long thick serpentine fish tail that lies coiled on the ground … never stands on feet“) | 5 | **5,0** | 168, Figur 156 px | `979f37a6-ae17-4e32-9867-8d1b1e808ec9` |
| B Stufe 1 | `/generate-image-v2` 168×168, **nur das Originalbild** als `reference_images`, kein Stilbild, dieselbe Körperbeschreibung mit den Merkmalen des Bildes | 10 | **15,0** | vier Süd-Kandidaten | `636f9c1c-2435-4de0-b006-a2adec5ccc08` |
| B Stufe 2 | `/create-character-v3` Referenzmodus mit Kandidat 1 | 4 (Formel) | **4,0** | 168, Figur 137 px | `921c314a-8314-4abe-b4dd-b26c49fdbed5` |
| B Animation | pixminimax, Süd, 12 Bilder, „slithers forward on its tail“ | 1 | **1,0** | 13 Bilder, **Canvas 200** | `cd965ec9-cdef-468d-b409-edef06d6aa6b` |
| **PRO Basis** | `/create-character-pro` 168×168, `create_from_concept`, `concept_image` = Originalbild, `template_id` custom, `view` low top-down (Parameter wie `scripts/figuren-erzeuge-basis-charakter.py`, kein Stil-Anker) | etwa 19 (Preisliste), höchstens 25 (Doku) | **25,0** | 168, Figur 121 bis 129 px | `79420025-183f-4886-bd3b-adbe20205e0d` |
| **PRO Animation** | pixminimax, Süd, 12 Bilder, „slithers forward on its tail“ | 1 | **1,0** | 13 Bilder, **Canvas 172** | `e96c47c3-dc10-47b6-9b37-8d45fa036a83` |

**Summe: 25 Generationen im ersten Topf (Deckel 40) und 26 für die Pro-Bestellung (Deckel 30), zusammen 51.** `/balance` 4604,41 vor dem ersten und 4521,41 nach dem letzten Schritt (dazwischen liefen fremde Bestellungen; maßgeblich sind die Job-Antworten). PixelLab-IDs: A `ad01d7e4-cd4b-43e1-800d-43ccbc038ce3`, B `c2f6c696-9fde-4487-a13c-2db4e1133d86`, PRO `ddaf369e-f66e-4fc4-b4c1-4fc3fbf9b29d`.

Zwei Abweichungen von der Schätzung, beide nach oben: `/generate-image-v2` kostet **mit Referenzbild 15 statt 10**, und `/create-character-pro` kostet bei 168 **25, nicht 19** (die Preisliste nennt 19, die Endpunkt-Doku „10 bis 25“). Nie bestellt und im Skript gesperrt: Weg C, ein zweiter Textlauf (A2), Animationen auf A.

Beide Animationen kosten 1,0 und passen auf die Faustformel oben (Kante² × Bildzahl unter 589.824): 172² × 12 = 355.008, 200² × 12 = 480.000. Die Grenze liegt bei 12 Bildern rechnerisch bei einem Canvas von 221 px. Die chibi-gedrungene Pro-Figur (125 px im 168er-Rahmen) lässt PixelLab kaum wachsen (172), die rahmenfüllende alte v3-Figur wuchs auf 216.

### QS der Standfiguren gegen das Originalbild (jede Richtung in der 3×-Lupe)

Beine/Füße je Richtung (S, SO, O, NO, N, NW, W, SW):

| Weg | S | SO | O | NO | N | NW | W | SW |
|---|---|---|---|---|---|---|---|---|
| v3 168 alt (Monster-Probe) | **ja** (einzelner Fuß rechts unten unter dem Schwanz) | **ja** (Fuß rechts unten) | **ja** (zwei Standpunkte) | **ja** (zwei Beine) | **ja** (zwei Beine unter dem Lendenschurz) | **ja** | **ja** | **ja** |
| A (v3 Text, scharf) | keine | keine | keine | keine | keine | keine | keine | keine |
| B (Bild → Süd → v3-Referenz) | keine | keine | keine | keine | keine | keine | keine | keine |
| **PRO 168** | keine | keine | keine | keine | keine | keine | keine | keine |

| Kriterium | A: v3 Text | B: Bild → v3-Referenz | **PRO 168** |
|---|---|---|---|
| **Schlangenhaltung** | in allen acht: aufgerichteter Oberkörper auf einem großen Ring, Schwanzflosse hoch | in allen acht: Oberkörper auf doppelter Schlinge; die Lage der Schlinge wechselt je Richtung leicht | in allen acht: Oberkörper auf einer Schlinge. **Schönheitsfehler:** in Ost und West schaut gegenüber der großen Schwanzflosse eine zweite kleine Schwanzspitze mit Flosse aus der Schlinge (kein Fuß, liegt flach) |
| **Silhouette gegen das Bild** | fern: gedrungener Drachen-Naga, breite Schlinge, keine wehenden Flossen | **am nächsten:** schlanker hoher Oberkörper, lange Arme, wehende Flossenbänder, schmale Kopfflossen | mittel: Chibi (großer Kopf, kurzer Rumpf), Stachelkamm und Kopfflossen da, die langen wehenden Flossenbänder fehlen |
| **Farben** | zu hell und zu bunt (Blaugrün mit Leuchtpunkten, heller Bauch), orange Augen statt blau | trifft: sehr dunkles Schiefergrau-Blau, blasse Flossen, hellblaue Augen | trifft: dunkles Schieferblau, blasse Flossen; dazu leuchtend cyanfarbene Rippen- und Stirnstreifen, die das Bild so nicht hat (aus „bioluminescent“) |
| **Merkmale** | Fischkopf mit Kamm, Klauen; freundlich-neutraler Ausdruck | Rippen, Klauenhände, glatter Alien-Kopf; Ausdruck ruhig, nicht böse; von hinten ein auffälliger Kranz heller Hüftflossen | **böse:** glühende blaue Augen mit Zornfalte, gefletschte Zähne, Klauen, Stacheln am Rücken |
| **Stil neben dem Kanon** | v3-Stil: realistische Proportionen, viele Farbstufen (Bruch zum Kanon) | wie A, noch feiner; neben 80er-Figuren ein anderes Spiel | **Kanon-Stil:** Chibi, klare Flächen, schwarzer Umriss; wirkt wie eine größere Schwester der 80er-Figur |
| **Arena-Größe** | bei Maßstab 1,0 Pixelrauschen | bei 1,0 kaum lesbar (dunkel, dünn), ab 1,5 gut | bei 1,0 lesbar (Augen, Umriss), bei 1,5 und 2,0 sauber |
| **QS-Urteil** | Beine bestanden, Vorlage nicht getroffen: **keine Animation** | bestanden (vor dem Kurswechsel): eine Animation | **bestanden: eine Animation** |

**Animationen (je 12 Bilder + Startbild, Süd):** In keinem Bild ein Bein. PRO: Schwanzflosse schwingt weit aus, Rumpf und Schlinge wiegen, Gesicht und Farben stabil, das letzte Bild schließt sauber ans erste an. B: sehr verhalten, fast nur die Schwanzflosse bewegt sich, und sie endet an anderer Stelle als sie beginnt (Schleife springt). Ein echtes Vorwärtsgleiten zeigt keine der beiden; die Figur bleibt am Platz und wogt, was für die Arena reicht, weil der Motor die Figur versetzt.

### Antwort auf Chris’ Frage

**Ja, Figuren ohne Beine gehen in 168, und zwar verlässlich: drei von drei Läufen dieser Probe blieben in allen acht Richtungen beinlos.** Entscheidend war nicht der Endpunkt, sondern die Beschreibung: der alte Kanon-Text („humanoid merman … tail instead of legs … full body“) lädt zu Beinen ein; der neue Text verbietet Beine und Füße ausdrücklich, beschreibt den Unterleib als EINEN Schlangenschwanz, der aufgerollt am Boden liegt, und lässt „humanoid“ und „merman“ weg. Der Schönheitsfehler der Pro-Figur (zweite Schwanzspitze in Ost/West) zeigt aber, dass die QS je Richtung nötig bleibt.

### Empfehlung: fester Erzeugungsweg für 168

**`/create-character-pro`, `image_size` 168×168, `create_from_concept` mit dem Originalbild, `template_id` custom, `view` low top-down** (der Kanon-Weg, nur größer). Er ist der einzige Weg, der das Bild direkt nimmt, im Stil unserer Figuren zeichnet und in Arena-Größe lesbar bleibt. In die Beschreibung gehören: (1) Charakter wie im Bild (hier: böse, glühende Augen, Zähne, Klauen, Stacheln), (2) bei beinlosen Wesen der Körperbau-Satz von oben, (3) „Chibi proportions like a small retro game sprite: big head, short compact torso“.

| Kosten einer fertigen 168er-Figur | Basis | 12 Animationsrichtungen (walk/angriff/treffer/tod in Süd/Ost/Nord, je höchstens 12 Bilder) | **Summe** | Herkunft |
|---|---:|---:|---:|---|
| **PRO 168 (Empfehlung)** | 25,0 | 12 | **37** | Basis und eine Richtung gemessen, elf gerechnet |
| B: Bild → Süd (generate-image-v2) → v3-Referenz | 19,0 | 12 | 31 | Basis und eine Richtung gemessen, elf gerechnet |
| A: v3 nur Text (nimmt kein Bild) | 5,0 | 12 | 17 | Basis gemessen, keine Animation |
| zum Vergleich Kanon 80, 16 Bilder | 10 | 12 bis 21 | 22 bis 31 | Ist vom 21.11. |

Die 12 gelten nur, solange der Animations-Canvas unter 221 px bleibt und keine Animation mehr als 12 Bilder hat (heute hat der Kanon 16 für walk, angriff und tod). Gemessen ist bei PRO eine Richtung (Süd, Canvas 172); Angriff und Tod brauchen mehr Platz als Fortbewegung, dort kann der Canvas wachsen. Nach jeder Animationsbestellung `usage.generations` und Canvas prüfen.

Weg B ist 6 Generationen billiger und dem Bild in Silhouette und Farbe am nächsten, liefert aber den v3-Stil (Bruch zum Kanon, in kleiner Arena-Größe schlecht lesbar) und ist nach Chris’ Kurswechsel ohnehin vom Tisch. Er bleibt als Beleg im Bogen.

**Bedenken zur Empfehlung:** 37 Generationen je Figur sind 50 % mehr als der Kanon-Schnitt (24,5). Bei 4521 Generationen Guthaben sind das rund 120 fertige Figuren; der Bestand hat 367. Und 12 statt 16 Bilder je Animation heißt weniger flüssig als heute. Ob 168 in der Arena den Aufpreis wert ist, zeigt die Sichtprüfung am Spielstand (Lilithara und andere 168er im Bestand neben 80ern), die oben schon empfohlen ist.

### Vorschlag für die Dauerregel (`docs/regeln/pixellab.md`, trägt die Projektleitung ein)

> **Erst Standfigur, dann QS gegen das Originalbild, erst dann Animationen (Chris, 07.12.):** „sinnvoll wäre eh immer eine QS zu machen beim generieren BEVOR man dann in die animationen geht, also immer nur den stillstehenden charakter zeigen und animationen nur wenn der wirklich aussieht wie die vorlage.“ Ablauf für jede neue Figur: (1) nur die Standfigur bestellen (acht Richtungen), Vorlage ist das Originalbild des Spielers, nicht eine ältere Pixelfigur; (2) Bogen bauen: Originalbild links, acht Richtungen 1:1, jede Richtung in 3×-Lupe, Arena-Größe; (3) QS je Richtung: Körperform (bei beinlosen Wesen kein Bein, kein Fuß, auch kein einzelner, kein Stand auf zwei Punkten), Silhouette, Farben, Merkmale und Ausdruck wie im Bild, Stil wie der Kanon; (4) fällt eine Richtung durch, wird nicht animiert, sondern berichtet bzw. neu erzeugt; (5) erst nach bestandener QS (bei neuen Wegen oder Zweifeln: Freigabe am Bogen) die Animationen, und nach der ersten Richtung `usage.generations` und Canvas prüfen, bevor die übrigen elf bestellt werden.

## Amarie in 168 über den Kanon-Weg (Nachtrag 07.12.)

**Freigabe (Chris, 07.12., wörtlich):** „das mit amarie auch noch mal machen“. Gemeint: Amarie bei 168 über den alten Weg, genau wie der Pro-168-Abyssalfin. Deckel 30 Generationen. Während der Bestellung kam der Hinweis, anzuhalten, falls der POST noch nicht raus ist (Chris überlegt, ob größer als 80 überhaupt nötig ist); **der Basis-POST war zu diesem Zeitpunkt schon raus**, es lief also wie vorgesehen weiter (QS, dann eine Walk-Richtung).

Vergleichsblatt: `pixellab-stilprobe-figuren-07-12/amarie-168/vergleichsblatt-amarie-168.png` (Originalbild, Kanon 80 in 4× und Pro 168 in 2× in gleicher Anzeigegröße, je acht Richtungen, Arena-Spielgröße in drei Maßstäben, beide Walk-Süd-Streifen).

![Vergleichsblatt Amarie 168](pixellab-stilprobe-figuren-07-12/amarie-168/vergleichsblatt-amarie-168.png)

**Bestellt:** `/create-character-pro`, `image_size` 168×168, `create_from_concept` mit `public/portraits/amarie.jpg` als `concept_image`, Beschreibung **wortgleich** der Kanon-Amarie (`docs/design/figuren-kader-dp-21-11/subjekte.json`), `template_id` custom, `view` low top-down, kein Stil-Anker. Danach eine Walk-Richtung Süd, pixminimax, 12 Bilder, Kanon-Walk-Text („walks forward with a steady stride, arms swinging naturally, then returns to the starting pose“). Skript und Protokolle: `amarie-168/bestelle-amarie.py`, `bestellung-pro-basis.json`, `bestellung-walk-pro.json`.

| Schritt | erwartet | **gemessen** | Ergebnis | Job |
|---|---:|---:|---|---|
| Pro-Basis 168, 8 Richtungen | 25 | **25,0** | Canvas 168, Figur 118 bis 123 px | `64fe9f75-2fde-4ede-bf9a-b8cb478a1080` |
| Walk Süd, 12 Bilder | 1 | **1,0** | 13 Bilder, **Canvas 168** (nicht gewachsen) | `ab5edab0-2c9f-4b92-9bd1-db171eeaff71` |

Summe 26 (Deckel 30). `/balance` 4515,41 → 4490,41 (Basis), 4484,41 → 4483,41 (Walk). PixelLab-ID `07e79ac4-7231-4531-9597-92ea179b30dc`. Die Pro-168-Basis kostet damit in zwei von zwei Läufen 25, die 12-Bilder-Richtung in zwei von zwei Läufen 1 (Canvas 168 bzw. 172).

**QS der Standfigur (alle acht Richtungen in 3× angesehen), bestanden:**

| Kriterium | Befund |
|---|---|
| **Treue zum Originalbild** | Gut: zwei große gebogene Hörner, langes glattes schwarzes Haar, blasse Haut, spitze Ohren, große Fledermausflügel mit roten Membranen, dünner Schwanz, schwarze Stachelrüstung mit Ausschnitt und kleinen roten Punkten, hohe Stiefel mit freiem Oberschenkel, langer gezackter schwarzer Speer. Es fehlt wie beim Kanon das rote Leuchten in der linken Hand. |
| **Ausdruck** | Kühl und streng (schmale Augen), passt zum Bild; kein Lächeln, nicht niedlich-brav. |
| **Chibi-Stil** | Ja, dieselben Proportionen wie die Kanon-Amarie (großer Kopf, kurzer Körper), klare Flächen, dunkler Umriss. Nur 14 Farben je Bild (Kanon 65 bis 123): ruhiger und sauberer als der Kanon, der verrauschte Flächen hat. |
| **Drehfehler** | Keine. Blickrichtung stimmt in allen acht, Ost und West sind Gegenstücke, der Rücken zeigt Haar, Flügelansatz und Schwanz. |
| **Waffen** | Genau ein Speer in jeder Richtung, immer in der rechten Hand, Spitze nach vorn unten. Keine doppelte Waffe. |
| **Kleine Mängel** | Die Flügelmembran ist von hinten uneinheitlich: in Nord rot, in Nordost fast schwarz, in Nordwest ein Flügel rot und einer dunkel. In Nord liegt der Speer quer über dem Rücken. Beides hat der Kanon ähnlich. |
| **Gegen den Kanon 80** | Gesicht, Hörner, Rüstungskanten und Speerspitze sind deutlich klarer; in Arena-Größe ist der Unterschied bei Maßstab 1,0 klein, bei 1,5 und 2,0 sichtbar (der Kanon zeigt Klötzchen, Pro 168 bleibt glatt). |

**Walk Süd:** Beine schreiten sichtbar (zwei Schritte), Flügel und Schwanz schwingen leicht mit, Speer und Gesicht bleiben stabil, keine Drehung, letztes Bild schließt ans erste an. Mit 12 statt 16 Bildern etwas weniger weich als der Kanon, im Streifen kaum zu merken. Der Animations-Canvas blieb bei 168; beim Kanon wuchs er für dieselbe Figur von 80 auf 92 bis 96 (deshalb dort 2 Generationen für Nord).

**Was das für die Größenfrage heißt:** Der Kanon-Weg skaliert sauber auf 168 und trifft das Bild bei einer Menschenfigur wie bei der beinlosen Kreatur. Der Preis ist die Basis (25 statt 10) und die Bildzahl (12 statt 16); die Animationsrichtungen bleiben bei 1. Fertige Figur gerechnet 25 + 12 = **37** gegen 22 bis 31 beim Kanon 80 (Amarie am 21.11.: 25). Ob das Mehr an Schärfe in der Arena den Aufpreis trägt, entscheidet der Maßstab, in dem die Arena tatsächlich zeichnet; bei Maßstab 1,0 sieht man es kaum.

### Gesamtausgabe dieses Tages-Nachtrags und der Deckel von 40

Der ursprüngliche Topf für „168 ohne Beine“ war 40 Generationen. **Ausgegeben wurden über alle drei Freigaben 77**, also deutlich mehr; innerhalb des ersten Topfs blieb es bei 25, die beiden Pro-Bestellungen hatten je eine eigene Freigabe mit eigenem Deckel von 30.

| Posten | Generationen | Freigabe |
|---|---:|---|
| v3 Textweg 168 (Weg A) | 5,0 | Topf 40 |
| `/generate-image-v2` 168, Süd-Ansicht aus dem Originalbild (Weg B Stufe 1) | 15,0 | Topf 40 |
| v3 Referenzmodus 168 (Weg B Stufe 2) | 4,0 | Topf 40 |
| Walk Süd auf Weg B | 1,0 | Topf 40 |
| Pro 168 Abyssalfin + Walk Süd | 25,0 + 1,0 | Kurswechsel, Deckel 30 |
| Pro 168 Amarie + Walk Süd | 25,0 + 1,0 | „amarie auch noch mal“, Deckel 30 |
| **Summe** | **77,0** | |

**Wofür die 15 bei `/generate-image-v2` waren:** Chris’ erste Präzisierung verlangte, die 168er-Süd-Ansicht aus dem **Originalbild** zu bauen, und v3 nimmt kein Bild. `/generate-image-v2` war der einzige Einzelbild-Endpunkt, der bei 168 px ein Konzeptbild als `reference_images` annimmt; er liefert in einem Auftrag vier Kandidaten, aus denen die Süd-Vorlage für den v3-Referenzmodus gewählt wurde. Geschätzt waren 10 (Preisliste „bis 256×256“), abgerechnet wurden 15; der Aufschlag kommt offenbar vom Referenzbild und steht nicht in der Doku. Mit dem Kurswechsel weg von v3 ist dieser Weg überholt.

## Dateien

- `pixellab-stilprobe-figuren-07-12/vergleichsbogen.png`: Bogen (Zeilen Kanon / v3 / Pro Flash, 8 Richtungen in 2×, Lupe 3× Süd und Ost, Spielgröße auf dunklem Boden), gebaut mit `baue-vergleichsbogen.py`.
- `pixellab-stilprobe-figuren-07-12/kanon/`, `v3/`, `proflash/`: je acht Rotationen 80×80.
- `bestelle-stilprobe.py`, `bestellung-v3.json`, `bestellung-proflash.json`: Bestellweg und Job-Antworten.
- `pixellab-stilprobe-figuren-07-12/monster/`: Monster-Probe. `vergleichsbogen-monster.png` (gebaut mit `baue-monsterbogen.py`: 8 Richtungen 2×, Lupe 3× Ost/Nord/West, Spielgröße auf Arena-Boden, Walk-Filmstreifen Kanon und v3), `kanon/`, `v3/`, `v3-60/` (je acht Rotationen), `v3-walk-south/` (17 Bilder 108×108), `bestelle-monster.py`, `bestellung-v3-basis.json`, `bestellung-v3-walk.json`, `bestellung-v3-basis60.json`. 128er-Probe: `vergleichsbogen-128.png` (`baue-bogen-128.py`: Kanon, v3 in Originalgröße, v3 auf 80 gerechnet, Arena-Boden, Filmstreifen), `kanon-abyssalfin/`, `v3-128/`, `v3-128-walk-south/` (17 Bilder 168×168), `bestellung-v3-basis128.json`, `bestellung-v3-walk128.json`. Größen-Probe: `vergleichsbogen-groessen.png` (`baue-bogen-groessen.py`: Originalgröße, Arena-Spielgröße in drei Maßstäben, drei Filmstreifen), `v3-168/`, `v3-256/`, `v3-168-walk-south/` (13 Bilder 216×216), `v3-256-walk-south/` (17 Bilder 256×256), `bestellung-v3-basis168.json`, `bestellung-v3-basis256.json`, `bestellung-v3-walk168.json`, `bestellung-v3-walk256.json`.

- `pixellab-stilprobe-figuren-07-12/beinlos-168/`: Probe „168 ohne Beine“. `vergleichsbogen-beinlos-168.png` und `lupe-pro.png`, `lupe-b.png`, `lupe-a.png`, `lupe-v3-168.png` (gebaut mit `baue-bogen-beinlos.py`), `portraet.jpg` (Originalbild), `kanon/`, `a/`, `b/`, `pro/` (je acht Rotationen), `b-sued/` (vier Süd-Kandidaten und `gewaehlt.png`), `b-walk-south/` (13 Bilder 200×200), `pro-walk-south/` (13 Bilder 172×172), `bestelle-beinlos.py`, `bestellung-a-basis.json`, `bestellung-b-sued.json`, `bestellung-b-basis.json`, `bestellung-walk-b.json`, `bestellung-pro-basis.json`, `bestellung-walk-pro.json`.

- `pixellab-stilprobe-figuren-07-12/amarie-168/`: Amarie Pro 168. `vergleichsblatt-amarie-168.png` (gebaut mit `baue-bogen-amarie.py`), `portraet.jpg`, `pro/` (acht Rotationen 168×168), `pro-walk-south/` (13 Bilder 168×168), `bestelle-amarie.py`, `bestellung-pro-basis.json`, `bestellung-walk-pro.json`.

Nichts davon liegt unter `public/sprites/figuren/` oder im Index `data/generated/figuren-sprites.json`; die Probe-Figuren (Amarie v3 und Pro Flash, Leviathan v3 und v3 60×60, Abyssalfin v3 128, 168 und 256, Abyssalfin 168 Weg A, Weg B und PRO, Amarie PRO 168) sind nicht im Spiel.
