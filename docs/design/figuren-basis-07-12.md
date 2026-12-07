# Fünf neue Figuren mit Kanon-Animationen (07.12.)

**Freigaben (Chris, 07.12.):** „bitte die mal alle bauen aber noch ohne animationen“ (Grundfiguren Morphobrick, Orkessa
Glamcrusher, Kaelthra, Korgo Velvetmane, Mortadello), für Kaelthra „bitte auch so brutal bauen wie auf dem bild“, für
Mortadello „hier soll mortadello natürlich zb immer auf der vespa sitzen“, danach „mach das in ruhe dann fertig und wenn
die nach QS gut aussehen statte sie mit den bisherigen animationen aus“. Dazu die Regel „die charaktere haben ihre
eigenheiten und diese soll man auch in der fertigen figur oder ihren angriffen bewegungen etc wiederfinden“
(`docs/regeln/pixellab.md`, PR #2007).

**Kurz:** Alle fünf Grundfiguren treffen ihr Originalbild, Korgo im zweiten Anlauf (der erste hatte kaum Zigarre und keine
Brille). Alle fünf haben das Kanon-Set walk/angriff/treffer/tod in Süd/Ost/Nord mit Eigenheiten-Texten und sind ins Spiel
eingebunden. **Verbraucht: 145 Generationen** (Deckel 5 × 35 = 175), keine Figur über 35. Eine Reparatur (Mortadello
Angriff Ost und Nord).

## Kosten (`usage.generations` aus `GET /background-jobs/<id>`)

| Figur | Spieler-ID | Grundfigur erwartet / gemessen | Animationen | Reparatur | **Summe** | Deckel |
|---|---|---:|---:|---:|---:|---:|
| Morphobrick | `player-2872-morphobrick` | 10 / **10** | 21 (Canvas 96–108, 2 je 16er-Richtung) | – | **31** | 35 |
| Orkessa Glamcrusher | `player-2820-orkessa-glamcrusher` | 10 / **10** | 12 (Canvas 80) | – | **22** | 35 |
| Kaelthra | `player-2838-kaelthra` | 10 / **10** | 15 (Canvas 92–96) | – | **25** | 35 |
| Korgo Velvetmane | `player-2821-korgo-velvetmane` | 10 / **10 + 10** (Zweitbestellung) | 12 (Canvas 80–84) | – | **32** | 35 |
| Mortadello | `player-2368-mortadello` | 10 / **10** | 21 (Canvas 100–108) | 4 (Angriff Ost + Nord, je 2) | **35** | 35 |
| **Summe** | | **60** | **81** | **4** | **145** | |

Erwartet waren je Grundfigur 10 (80×80 `create-character-pro`) und je Animationsrichtung 1 (8 Bilder, oder 16 Bilder bis
Canvas 92) bzw. 2 (16 Bilder ab Canvas 96), also 12 bis 21 je Figur. Alles lag in dieser Spanne. Die drei ausladenden Figuren
(Monster mit Steinwolke, Roller mit Sense, Kadaver über der Schulter) zahlen den höheren Satz.

`/balance`: **4446,41** vor der ersten Bestellung, **4199,41** nach der letzten. Die Differenz ist kein Beleg, weil
gleichzeitig Bluschel, Jolia Noireclair und Sponsorwappen über dasselbe Lock bestellt wurden; maßgeblich sind die
Job-Antworten (Protokolle je Figur).

**Weg:** jeder POST genau einmal unter `flock /tmp/pixellab-bestell.lock`; die Protokolldatei wird vor dem POST
geschrieben und sperrt einen zweiten Lauf. Nur HTTP 429 „not enough job slots“ (nichts angenommen) wurde abgewartet.

```sh
flock /tmp/pixellab-bestell.lock python3 -I docs/design/figuren-basis-07-12/bestelle-basis.py <slug> [--zweit]
flock /tmp/pixellab-bestell.lock python3 -I docs/design/figuren-basis-07-12/bestelle-animationen.py <slug> --ohne-warten
python3 -I docs/design/figuren-basis-07-12/bestelle-animationen.py <slug> --nur-warten
python3 -I docs/design/figuren-basis-07-12/arten-eintragen.py <slug>
PIXELLAB_API_KEY=dummy python3.12 -I scripts/figuren-sprites-export.py --nur <slug>
python3 -I docs/design/figuren-basis-07-12/quellen-schreiben.py <slug>
node scripts/baue-arena-figuren.mjs
```

(Hinweis Umgebung: das System-`python3` 3.11 lädt Pillow hier nicht; Export und Bögen liefen mit `python3.12`.)

## Verfahren

- **Grundfigur:** Kanon-Weg wie alle Bestandsfiguren: `POST /create-character-pro`, 80×80, 8 Richtungen,
  `create_from_concept` mit `public/portraits/<slug>.jpg` als `concept_image`, `template_id: custom`, `view: low top-down`,
  kein Stil-Anker. `custom` ist auch die Vorlage der Monster (Leviathan, per `GET /characters/<id>` nachgesehen) und die
  einzige, die für einen Fahrer auf Roller passt: PixelLab kennt als Körpervorlagen nur `mannequin` und Vierbeiner
  (`bear`/`cat`/`dog`/`horse`/`lion`), keine Fahrzeug- oder Reitervorlage. Texte: `figuren-basis-07-12/subjekte.json`.
- **Animationen:** `POST /characters/animations`, `mode: pixminimax`, 16/16/8/16 Bilder (Kanon), je Art zwei POSTs:
  Süd+Ost mit Vorderseiten-Subjekt, dann Nord an dieselbe Gruppe (`animation_group_id`) mit Rücken-Subjekt, Rücken-Startpose
  und „seen from behind, back to the camera the whole time, never turns around“ (Lehre der Nord-Reparatur 21.11.). Texte:
  `figuren-basis-07-12/animationen.json`.
- **Einbindung:** Export `scripts/figuren-sprites-export.py --nur <slug>` nach `public/sprites/figuren/<slug>/`,
  Gruppen-Arten in `data/generated/figuren-sprites-animationsarten.json` (Quelle im Index `gespeichert`), Herkunft in
  `public/sprites/figuren/<slug>/quellen.json`, Arena-Brücke `public/mockups/battle-mode.figuren.js` per
  `node scripts/baue-arena-figuren.mjs`. Zuordnung zum Spieler über den Tag/Slug der Spieler-ID wie im Kanon.

## QS je Figur (Standfigur in 8 Richtungen 3×/4×, danach jeder Animationsstreifen)

Vergleichsblätter (Originalbild, 8 Richtungen ×4, Arena-Größe bei Maßstab 1,0 und 1,5 neben Kanon-Figuren, nach der
Formel des Motors `min(52·G/Höhe, 60·G/Breite)`, nearest-neighbor), Sammelblatt und Animationsbögen:

- `figuren-basis-07-12/vergleich-<slug>.png` für alle fünf, `figuren-basis-07-12/alle.png` (alle Süd-Ansichten ×4)
- `figuren-basis-07-12/<slug>/animationen-bogen.png` (walk/angriff/treffer/tod × Süd/Ost/Nord, jedes zweite Bild, ×2)
- `figuren-basis-07-12/korgo-velvetmane/erst-gegen-zweit.png` (verworfene gegen genommene Korgo-Fassung)

![Alle](figuren-basis-07-12/alle.png)

### Morphobrick: bestanden

![Morphobrick](figuren-basis-07-12/vergleich-morphobrick.png)

- **Treue:** klar aus einzelnen bunten Klemmbausteinen gebaut (Rot, Blau, Gelb, Schwarz, Grau, Beige, Grün), Kaiju auf zwei
  Beinen mit Schwanz, Maul voller Steinzähne, Klauen, Steine fliegen um ihn herum. Keine Echse mit Steinmuster.
- **Mängel:** das rote Glühauge ist nur in den Seitenansichten als roter Punkt zu sehen, in Süd verschwindet es im
  aufgerissenen Maul; der Steinregen aus dem Maul ist in der Standfigur nur angedeutet (in der Angriffsanimation ist er da).
  Von hinten (Nord) wirkt der Rücken wie ein gleichmäßiges Bausteinraster.
- **Rahmen:** füllt den 80er-Rahmen fast (Inhalt x 2–78), stößt nicht an. Als Monster deutlich größer als die Chibi-Kanon-
  figuren, ähnlich Leviathan; im Spiel normiert der Motor ohnehin auf 52 px.
- **Animationen:** keine Drehung in Nord, Angriff spuckt sichtbar eine Steinsalve, Treffer wirft Steine ab, Tod zerfällt zu
  einem Steinhaufen. In Angriff Ost fliegen die Steine bis an den rechten Bildrand.

### Orkessa Glamcrusher: bestanden

![Orkessa](figuren-basis-07-12/vergleich-orkessa-glamcrusher.png)

- **Treue:** grüne Haut, rosa Langhaar, spitze Ohren, dunkle Lippen, schwarze Lack-Korsage, schwarze Armstulpen, rotes
  Tüll-Tutu, schwarze Overknee-Stiefel, Hand an der Hüfte in allen Richtungen. Chibi wie der Kanon.
- **Mängel:** Goldohrringe und Glitzer sind bei 80 px nicht zu erkennen; muskulöser im Bild als in der Figur.
- **Animationen:** Laufsteg-Walk mit Hand an der Hüfte, Angriff mit Haarwurf und High-Heel-Tritt (Süd und Ost), theatralischer
  Diva-Tod. Treffer Ost hat einen roten Hiebeffekt im zweiten Bild (Effekt, keine Drehung, wie Zynara 21.11.). Nord bleibt in
  allen Streifen Rückenansicht.

### Kaelthra: bestanden

![Kaelthra](figuren-basis-07-12/vergleich-kaelthra.png)

- **Treue und Brutalität:** blutverschmiert am ganzen Körper, Blut tropft vom Kadaver und von den Klauen, Kette aus
  Raubtierzähnen, Fellumhang, Fellschurz, Fellstiefel, Fellschweif, Elfenohren, wildes Haar, böser Blick. Der blutende
  Wolfskadaver liegt über der Schulter. Nicht „brav“.
- **Mängel:** **in West ist der Kadaver verdeckt** (er hängt über der rechten Schulter, die West-Ansicht zeigt die linke
  Seite); Blut und Klauen sind auch dort zu sehen. Im Spiel zeigt der Motor für Bewegungen nach links den gespiegelten
  Ost-Streifen, dort ist der Kadaver sichtbar; nur das West-Standbild ist betroffen.
- **Animationen:** Angriff schwingt den Kadaver als Keule mit Blutspritzern und reißt mit den Klauen, Treffer spritzt Blut,
  Tod in allen drei Richtungen mit Blutfontäne und Blutlache. In Angriff Ost dreht sie sich im Schwung kurz mit dem Rücken
  zur Kamera, in Angriff Nord kurz ins Halbprofil; beides ist Teil der Ausholbewegung, kein Zurückdrehen zur Kamera.

### Korgo Velvetmane: bestanden im zweiten Anlauf

![Korgo](figuren-basis-07-12/vergleich-korgo-velvetmane.png)

![Korgo erst gegen zweit](figuren-basis-07-12/korgo-velvetmane/erst-gegen-zweit.png)

- **Erstbestellung verworfen** (`a353dd9d-…`, Tag jetzt `korgo-velvetmane-superseded`, Bilder unter
  `korgo-velvetmane/erstbestellung/`): Zigarre nur in Süd/Südost als winziger Punkt, kaum Rauch, keine runde Goldbrille, in
  West kein Gehstock. Zweitbestellung mit gezielter Korrektur (`beschreibung_2` in `subjekte.json`: Zigarre am Mund mit Rauch
  „visible from every side“, Brille „clearly visible“, ein Gehstock „planted on the ground“).
- **Wahl und Animationen (Chris 07.12.: „guck dass du nicht bei beiden alle animationen baust sondern schau welcher besser
  passt“):** genommen ist die Zweitbestellung, weil sie die Markenzeichen in allen Richtungen trägt (erhobene Zigarre mit
  Rauch, runde Goldbrille, ein Gehstock; Goldketten, Pelzkragen und lila Anzug haben beide). Animiert ist **nur diese
  Fassung** (12 Streifen); die Erstbestellung hat 0 Animationen und trägt den Tag `korgo-velvetmane-superseded`, damit der
  Export sie überspringt (per `GET /characters/<id>` nachgeprüft).
- **Zweitbestellung (`cf26c6d7-…`):** Zigarre in allen 8 Richtungen, Rauchfahne in drei, runde Goldbrille, Glatze, Hauer,
  lila Anzug mit Weste, schwarzer Pelzkragen, Fliege, dicke Goldketten mit Medaillon, Gehstock mit Goldknauf in allen 8
  Richtungen, **genau ein Gehstock**.
- **Mängel:** Goldringe und Armbanduhr bei 80 px nicht erkennbar.
- **Animationen:** gemächliches Boss-Stolzieren mit Stock und Zigarre (Rauch auch in Nord über der Schulter), Angriff mit
  Stockschwung und Rauchwolke, in Nord der Stock über dem Kopf. Der Stockhieb in Süd ist zurückhaltend, die Rauchwolke dominiert.
  Tod: Zigarre und Stock fallen, er kippt um. Kein doppelter Stock in irgendeinem Bild.

### Mortadello: bestanden

![Mortadello](figuren-basis-07-12/vergleich-mortadello.png)

- **Treue:** Skelett in schwarzer Kapuzenjacke mit schwarzer Cap, sitzt in **allen 8 Richtungen** auf dem dunklen, verbeulten
  Roller mit leuchtendem Scheinwerfer, schwarze Pizzabox mit „PIZZA“ hinten, **eine** rostige Sense in der Hand.
- **Mängel:** in Süd verdeckt der Fahrer die Pizzabox (sie sitzt hinten auf dem Roller); in den anderen sieben Richtungen
  ist sie zu sehen. Die Sense reicht in Süd bis 2 px an den rechten Rand (stößt nicht an).
- **Animationen:** Walk fährt mit Auspuffwölkchen (Süd und Nord), Angriff Sensenhieb vom Roller, Treffer wackelt der Roller,
  Tod: Roller kippt, die Knochen fallen auseinander. Dabei verschwindet der Roller im Tod nach dem Umkippen fast ganz, die
  Pizzabox färbt sich in Süd rot; als Tod passend, so belassen.
- **Reparatur (4 Generationen, `mortadello/reparatur-*.json`, `scripts/figuren-repariere-richtung.py`):** Angriff Ost
  zeichnete ab Bild 4 eine fremde rot-gelbe Gegnerfigur an den rechten Bildrand (im Spiel auch gespiegelt in West). Neu
  bestellt mit „through the empty air in front of him, no other character anywhere in the picture“: jetzt nur noch Mortadello
  mit Sensenschwung. Angriff Nord drehte im Schwung den Schädel ins Profil; neu bestellt mit Rücken-Subjekt und „head does not
  turn“. **Restbefund:** auch die neue Fassung zeigt etwa in Bild 6 bis 10 den Schädel im Profil über der Schulter (nicht frontal,
  die Pizzabox bleibt zur Kamera). Mortadello steht damit genau auf dem Deckel 35, ein weiterer Versuch war nicht mehr drin.

## Eigenheiten und Animationsvorschlag (so bestellt)

Wörtliche Texte in `figuren-basis-07-12/animationen.json` (Nord jeweils mit Rücken-Vorsatz). Was die Engine als Sprite nicht
abbilden kann, steht als Requisiten-/VFX-Vorschlag dabei (nicht bestellt).

**Morphobrick** (Bausteine, Steine spuckendes Maul, glühendes Auge)
- walk: stampft schwer auf den Steinbeinen, Schwanz schwingt, lose Steine klappern ab.
- angriff: reißt das Steinmaul auf und spuckt eine Salve bunter Steine nach vorn.
- treffer: zuckt zurück, einzelne Steine fliegen vom Körper.
- tod: bricht auseinander und zerfällt zu einem Haufen bunter Klemmbausteine, das rote Auge erlischt.
- VFX-Vorschlag: Steinsalve als fliegendes Geschoss (kleine bunte Bausteine) für Fernangriffe in TDM/Battlefield; Bausteine,
  die nach dem Tod liegen bleiben.

**Orkessa Glamcrusher** (Diva-Pose, Glitzer-Glamour, Lack und Tutu)
- walk: Laufsteg-Walk auf High Heels, Hüftschwung, eine Hand an der Hüfte.
- angriff: Diva-Haarwurf, dann High-Heel-Tritt.
- treffer: beleidigtes Diva-Keuchen, Hand an die Brust, dann wieder Pose.
- tod: theatralische Ohnmacht, sinkt auf die Knie, das rote Tutu breitet sich aus.
- VFX-Vorschlag: Glitzerfunken beim Tritt und beim Laufsteg-Walk (bei 80 px nicht in der Figur sichtbar).

**Kaelthra** (Kadaver und Blut)
- walk: schweres, wildes Schleichen, der Kadaver auf der Schulter wippt und tropft.
- angriff: schwingt den blutigen Kadaver wie eine Keule und reißt mit den Klauen, Blut spritzt.
- treffer: Blut spritzt, sie faucht und fängt sich.
- tod: Blut schießt aus Brust und Mund, sie lässt den Kadaver fallen, bricht in eine wachsende Blutlache.
- VFX-Vorschlag: Blutlache, die nach dem Tod liegen bleibt; Blutspur beim Walk.

**Korgo Velvetmane** (Gehstock, Zigarre mit Rauch, Goldketten)
- walk: gemächliches Boss-Stolzieren auf den Stock gestützt, pafft die Zigarre.
- angriff: hebt den Stock und schlägt zu, danach eine Wolke Zigarrenrauch.
- treffer: Goldketten schwingen, Brille verrutscht, fängt sich am Stock.
- tod: greift sich an die Brust, Zigarre und Stock fallen, kippt schwer um.
- VFX-Vorschlag: Rauchring als kleiner Effekt über dem Kopf im Stand; Goldglanz an den Ketten.

**Mortadello** (sitzt immer auf der Vespa, Pizzabox, Sense)
- walk: fährt auf dem Roller, bleibt sitzen, Auspuffwölkchen hinten, Scheinwerfer leuchtet.
- angriff: Sensenhieb vom Roller in weitem Bogen. Alternative (nicht bestellt): wirft eine Pizza; das wäre ein fliegendes
  Geschoss und gehört als Requisit/VFX (Pizzakarton, der fliegt und aufklappt) in den Motor, nicht in den Figurenstreifen.
- treffer: Roller wackelt, Knochen klappern.
- tod: der Roller kippt, die Knochen fallen auseinander und liegen neben der Pizzabox.
- VFX-Vorschlag: fliegende Pizza (s. oben), Abgaswolke als eigenes Partikel bei Sprints.

## Aufnahmen aus der App

Aufnahmen bei 1920×1080 aus der Arena-Seite `public/mockups/battle-mode.html` mit dem echten, zusammengesetzten Motor und
`battle-mode.figuren.js` (kein Dev-Server, kein Login; der Kader ist die Variante „vigilante-armageddon“ aus
`data/generated/kaderfamilie-live-save.json`, die ersten fünf Heimspieler gegen die neuen Figuren getauscht,
`figuren-basis-07-12/app/kader.json`). Aufnahme mit `scripts/screenshot-kader-figuren.mjs` unter
`flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800`; das Skript nimmt jetzt `OLY_CHROMIUM` als Browserpfad (hier lag nur
Chromium 1243, das fest eingetragene 1194 fehlt). `figurenStand()` meldet in allen drei Disziplinen `ohneGrundpose: []`,
`ohneAlleBilder: []`, keine Seitenfehler.

- `figuren-basis-07-12/app/tdm-2-lauf.png` (alle fünf auf dem Feld), `tdm-3-arena.png`, `tdm-1-start.png`
- `figuren-basis-07-12/app/gewichtheben-2-lauf.png` (Morphobrick auf der Hebebühne, die anderen vier in der Reihe), dazu `-1-start`, `-3-arena`
- `figuren-basis-07-12/app/staffel-2-lauf.png` (Kaelthra und Korgo im Staffelkader), dazu `-1-start`, `-3-arena`

![TDM](figuren-basis-07-12/app/tdm-2-lauf.png)

## Prüfung

- `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` (mit allen fünf Figuren im Index
  und in der Arena-Brücke): **„Fingerabdruck gleich Soll (GESAMT 7149de1b9551)“**, Wertung unberührt.
- `npx vitest run tests/arena-pixel-figuren.test.ts tests/battlefield-aufklaerungsnebel-bug69.test.ts --pool=forks --maxWorkers=2`:
  16 grün; die 5 Browser-Tests von bug69 werden übersprungen, weil der Test nur nach Chromium 1194 bzw. `~/.cache/ms-playwright`
  sucht (hier liegt Chromium 1243 unter `/opt/pw-browsers`).
- Index: gegenüber `main` sind nur die fünf neuen Schlüssel hinzugekommen, kein anderer Eintrag hat sich geändert.

## Dateien

- Bestellprotokolle: `figuren-basis-07-12/<slug>/bestellung.json` (Grundfigur), `bestellung-2.json` (Korgo, Zweitbestellung),
  `animationen-bestellung.json` (je Schritt Body, Gruppe, Jobs, `generations`), `mortadello/reparatur-auftraege.json` und
  `reparatur-protokoll.json`.
- Richtungsbilder der Grundfigur (8 PNG, 80×80) je `figuren-basis-07-12/<slug>/`.
- Spiel: `public/sprites/figuren/<slug>/` (4 Grundposen, 12 Streifen, `quellen.json`), Index
  `data/generated/figuren-sprites.json`, Arten `data/generated/figuren-sprites-animationsarten.json`, Arena-Brücke
  `public/mockups/battle-mode.figuren.js`.
- Skripte: `bestelle-basis.py`, `bestelle-animationen.py`, `arten-eintragen.py`, `quellen-schreiben.py`, `baue-vergleich.py`,
  `baue-animationsbogen.py` unter `figuren-basis-07-12/`.
