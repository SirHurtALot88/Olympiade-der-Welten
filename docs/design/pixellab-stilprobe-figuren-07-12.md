# PixelLab-Stilprobe Figuren: v3 und Pro Flash gegen den Kanon (07.12.)

**Freigabe:** Chris am 07.12., wörtlich: „mach die stilprobe - nimm dafür eine figur die wir bereits haben damit wir die ergebnisse vergleichen können“. Anlass ist Empfehlung 2 aus `docs/design/pixellab-neuerungen-07-12.md` (zwei günstigere Figuren-Wege).

**Kurz:** Beide günstigen Wege liefern eine saubere, erkennbare Amarie, aber **keiner trifft unseren Kanon-Stil**. Verbraucht: **8 Generationen** (v3 2, Pro Flash 6). **Empfehlung: Kaderfiguren weiter über den Kanon (`create-character-pro` mit Porträt) bestellen.** Pro Flash ist der nähere der beiden Wege und einen zweiten, gezielten Versuch wert; v3 passt stilistisch nicht.

**Nachtrag Monster-Probe (07.12., Abschnitt „Monster-Probe und Gesamtkosten“ unten):** Leviathan über v3 mit der Kanon-Süd-Ansicht als Vorlage kostet gemessen **1 Generation** für die Basis und **2** für eine Walk-Richtung, genau wie beim Kanon. Fertige Figur hochgerechnet 22 statt 31 Generationen. Aber v3 stellt den liegenden Seeschlangen-Drachen in jeder Seitenansicht **aufrecht** hin; als Monster-Weg taugt es so nicht.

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
| **Summe Monster-Probe** | | **5,0** | | |

Zusammen mit Amarie hat die Stilprobe damit **13 Generationen** verbraucht. Je Bestellung genau ein POST unter `flock /tmp/pixellab-bestell.lock`, nichts wiederholt (`monster/bestelle-monster.py`, Protokolle `monster/bestellung-v3-*.json`). `/balance` als Nebenbeleg: 4759,41 → 4758,41 (Basis), 4757,41 → 4755,41 (Walk); dazwischen liefen fremde Bestellungen, maßgeblich sind die Job-Antworten.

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

### Empfehlung nach der Monster-Probe

1. **Monster und alles ohne Menschenkörper: Kanon, nicht v3.** Aufrechte Haltung und menschliche Gliedmaßen sind ein Modellverhalten von v3, kein Zufallstreffer.
2. **Wenn v3 für menschliche Kaderfiguren gewünscht ist** (Chris’ Favorit), dann mit zwei Auflagen: die Figur muss im 80er-Rahmen bei rund 60 px Höhe bleiben (sonst kosten die Animationen das Gesparte), und vor dem Umstieg gehört eine vollständige Figur mit allen zwölf Richtungen gemessen (etwa 14 bis 23 Generationen, braucht eigene Freigabe). Bisher ist für v3 genau eine Animationsrichtung gemessen.
3. **Rechengröße für Planungen:** Basis 10 (Kanon), 2 (v3 Text) oder 1 (v3 mit Vorlage); Animationen 12 bis 21 je Figur, unabhängig vom Weg; die Vorschau „1 je Richtung“ gilt nur bis 92 px Canvas.

## Dateien

- `pixellab-stilprobe-figuren-07-12/vergleichsbogen.png`: Bogen (Zeilen Kanon / v3 / Pro Flash, 8 Richtungen in 2×, Lupe 3× Süd und Ost, Spielgröße auf dunklem Boden), gebaut mit `baue-vergleichsbogen.py`.
- `pixellab-stilprobe-figuren-07-12/kanon/`, `v3/`, `proflash/`: je acht Rotationen 80×80.
- `bestelle-stilprobe.py`, `bestellung-v3.json`, `bestellung-proflash.json`: Bestellweg und Job-Antworten.
- `pixellab-stilprobe-figuren-07-12/monster/`: Monster-Probe. `vergleichsbogen-monster.png` (gebaut mit `baue-monsterbogen.py`: 8 Richtungen 2×, Lupe 3× Ost/Nord/West, Spielgröße auf Arena-Boden, Walk-Filmstreifen Kanon und v3), `kanon/`, `v3/`, `v3-60/` (je acht Rotationen), `v3-walk-south/` (17 Bilder 108×108), `bestelle-monster.py`, `bestellung-v3-basis.json`, `bestellung-v3-walk.json`, `bestellung-v3-basis60.json`.

Nichts davon liegt unter `public/sprites/figuren/` oder im Index `data/generated/figuren-sprites.json`; die Probe-Figuren (Amarie v3 und Pro Flash, Leviathan v3 und v3 60×60) sind nicht im Spiel.
