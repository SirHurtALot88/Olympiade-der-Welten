# Drei fehlende Figuren im D-P-Kader: Calista, Blood Cook Brutta, Camille (07.12.)

**Anlass:** Im aktiven Live-Spielstand (`new-game-1795114260527-nzr0z9`, Team D-P „Death Peaches“, Chris) hatten drei
Spieler keine PixelLab-Figur. In der Arena erschienen sie als Baukasten-Figur, im Verkaufsfenster stand „KEINE FIGUR“.

**Freigabe:** keine Rückfrage nötig. Chris am 21.11.: „mein Kader sollte auf jeden Fall immer alle Figuren generiert haben +
die Basis-Animationen“ (`docs/regeln/pixellab.md`, Abschnitt „Eigener Kader: immer alle Figuren“). Es gelten die Regeln vom
07.12.:
- Maßstab ist das Originalbild.
- QS der Standfigur vor jeder Animation.
- 80×80 Chibi bleibt Standard.
- Ausdruck wie im Bild.
- Eigenheiten in Figur und Bewegung.
- Haut und knappe Kleidung sind erlaubt, Wirkung cool statt sexualisiert.

**Kurz:**
- Alle drei Standfiguren treffen ihr Porträt im ersten Anlauf, es gab keine Zweitbestellung.
- Alle drei haben das Kanon-Set walk/angriff/treffer/tod in Süd, Ost und Nord. Die Texte greifen die Eigenheiten auf.
- Zwei Nord-Streifen drehten zur Kamera und sind repariert: Calista Tod Nord und Camille Treffer Nord, Camille im zweiten
  Versuch.
- **Verbraucht: 78 Generationen** (Deckel 3 × 35 = 105). Keine Figur liegt über 35.
- Mit diesen drei hat jetzt **jeder der 11 Spieler im D-P-Kader** eine Figur. Das ist am live-save-Abbild vom 07.12.
  gegen `data/generated/figuren-sprites.json` geprüft.

## Kosten (`usage.generations` aus `GET /background-jobs/<id>`)

| Figur | Spieler-ID | Klasse / Rasse | PixelLab-ID | Grundfigur erwartet / gemessen | Animationen erwartet / gemessen | Reparatur | **Summe** | Deckel |
|---|---|---|---|---:|---:|---:|---:|---:|
| Calista | `player-2056-calista` | Badass / Human | `b578b8a3-b43f-4097-8e61-291f8dbf4e7f` | 10 / **10** | 12–21 / **12** (Canvas 80) | 1 (Tod Nord) | **23** | 35 |
| Blood Cook Brutta | `player-0400-blood-cook-brutta` | Templar / Orc | `62ec3613-8b9c-4bb3-bdef-ceb7a1481feb` | 10 / **10** | 12–21 / **21** (Canvas 100–104) | – | **31** | 35 |
| Camille | `player-0750-camille` | Rogue / Elf | `e237342b-6d80-4c0e-a705-6d1a65397e61` | 10 / **10** | 12–21 / **12** (Canvas 80–84) | 2 (Treffer Nord, zwei Versuche) | **24** | 35 |
| **Summe** | | | | **30** | **45** | **3** | **78** | 105 |

**Erwartung vorher:**
- Grundfigur: 10 (80×80 `create-character-pro`).
- Je Animationsrichtung 1 Generation, bei Canvas ab 96 und 16 Bildern 2 (Erfahrung vom 07.12.). Das ergibt 12 bis 21 je
  Figur.
- Ergebnis: Brutta zahlt als massige Figur mit ausladendem Hackbeil den hohen Satz (2 je 16er-Richtung), Calista und
  Camille den niedrigen.

**`/balance`:** **3967,41** vor der ersten Bestellung, **3889,41** nach der letzten. Die Differenz von 78,0 deckt sich mit
der Summe der Job-Antworten.

**Bestellweg:**
- Jeder POST ging genau einmal raus, unter `flock /tmp/pixellab-bestell.lock`.
- Die Protokolldatei wird vor dem POST geschrieben und sperrt einen zweiten Lauf.
- Abgewartet wurde nur HTTP 429 „not enough job slots“ (dabei hat PixelLab nichts angenommen).

| Zeit (UTC, Auftrag angenommen bzw. erster POST) | Bestellung | Job(s) | Generationen |
|---|---|---|---:|
| 12:59 | Calista Grundfigur | `ac41475a-ec2a-4ec6-91da-15d611f39773` | 10 |
| 13:01 | Blood Cook Brutta Grundfigur | `a7b8c7e4-2326-495f-881e-35467a5df5ea` | 10 |
| 13:02 | Calista 8 Animations-POSTs (12 Richtungen) | siehe `calista/animationen-bestellung.json` | 12 |
| 13:03 | Camille Grundfigur | `54cfbf8b-2ee4-4873-b8bd-933f1a4720da` | 10 |
| 13:05 | Brutta 8 Animations-POSTs | siehe `blood-cook-brutta/animationen-bestellung.json` | 21 |
| 13:06 | Camille 8 Animations-POSTs | siehe `camille/animationen-bestellung.json` | 12 |
| 13:09 | Reparatur Calista Tod Nord, Camille Treffer Nord | `c7a7b0a4-…`, `c47d270a-…` | 2 |
| 13:11 | Reparatur Camille Treffer Nord, 2. Versuch | `43204888-316a-4731-9aec-fbed3e661888` | 1 |

```sh
flock /tmp/pixellab-bestell.lock python3 -I docs/design/figuren-dp-rest-07-12/bestelle-basis.py <slug>
flock /tmp/pixellab-bestell.lock python3 -I docs/design/figuren-dp-rest-07-12/bestelle-animationen.py <slug> --ohne-warten
python3 -I docs/design/figuren-dp-rest-07-12/bestelle-animationen.py <slug> --nur-warten
PIXELLAB_API_KEY=dummy flock /tmp/pixellab-bestell.lock python3 -I scripts/figuren-repariere-richtung.py docs/design/figuren-dp-rest-07-12/reparatur-auftraege.json --protokoll docs/design/figuren-dp-rest-07-12/reparatur-protokoll.json
python3 -I docs/design/figuren-dp-rest-07-12/arten-eintragen.py <slug>
PIXELLAB_API_KEY=dummy python3.12 -I scripts/figuren-sprites-export.py --nur <slug>
python3 -I docs/design/figuren-dp-rest-07-12/quellen-schreiben.py <slug>
node scripts/baue-arena-figuren.mjs
python3.12 -I scripts/baue-figuren-fussabdruck.py
```

Die Skripte sind Kopien aus `figuren-basis-07-12/` mit angepassten Pfaden. `quellen-schreiben.py` liest die
Reparaturprotokolle hier gemeinsam (`reparatur-protokoll*.json`).

## Verfahren

Kanon-Weg wie bei allen Bestandsfiguren, im Einzelnen in `figuren-basis-07-12.md` beschrieben.

**Grundfigur:**
- `POST /create-character-pro`, 80×80, 8 Richtungen, `create_from_concept` mit `public/portraits/<slug>.jpg`.
- `template_id: custom`, `view: low top-down`, kein Stil-Anker.
- Tag = Slug.
- Prompt nach der Freizügig-Probe (`figuren-freizuegig-probe-07-12.md`):
  - „A confident, powerful, cool …“ steht vorn.
  - Jedes Kleidungsstück ist mit Material benannt.
  - Freie Haut ist ausdrücklich genannt (Calistas Ausschnitt, Bruttas nackte Arme und Schultern).
  - Das Requisit ist als „one single …“ festgelegt.
- Texte: `figuren-dp-rest-07-12/subjekte.json`.

**Animationen:**
- `POST /characters/animations`, `pixminimax`, 16/16/8/16 Bilder.
- Je Art zuerst ein POST für Süd und Ost mit Vorderseiten-Subjekt.
- Danach ein zweiter POST für Nord an dieselbe Gruppe. Er hat ein Rücken-Subjekt, eine Rücken-Startpose und den Vorsatz
  „seen from behind, back to the camera the whole time, never turns around“.
- Texte: `figuren-dp-rest-07-12/animationen.json`.

## QS je Figur

Vorgehen:
- Zuerst nur die Standfigur in allen 8 Richtungen neben dem Originalbild prüfen. Animationen wurden erst nach bestandener
  QS bestellt.
- Danach jeden Streifen prüfen: Süd und Ost im Bogen, Nord Bild für Bild vergrößert auf Drehungen.

Blätter:
- `figuren-dp-rest-07-12/blatt-<slug>.png`: oben Originalbild, 8 Richtungen ×4 und Arena-Größe neben Kanon-Figuren
  (Formel des Motors), darunter der Animationsbogen (walk/angriff/treffer/tod × Süd/Ost/Nord, jedes zweite Bild, ×2).
- Die Teile liegen auch einzeln vor: `vergleich-<slug>.png` und `<slug>/animationen-bogen.png`.
- Alle Süd-Ansichten ×4: `alle.png`.

### Calista: bestanden

![Calista](figuren-dp-rest-07-12/blatt-calista.png)

**Eigenheiten** (Bild, Name, Klasse Badass, Unterklassen Warrior/Royalty, Makel „Diva“):
- Adlige Duellantin im roten Brokatkleid mit Goldstickerei, hohem Stehkragen und V-Ausschnitt.
- Breiter Goldgürtel mit runder Medaillonschnalle, lange rote Schleppe bzw. Umhang, dunkles Haar hochgesteckt.
- Hält ein Langschwert mit Goldheft gesenkt.
- Haltung ruhig und selbstsicher.

**Standfigur:**
- Rotes Kleid mit Goldbesatz, Stehkragen, Goldgürtel, Umhang, Haarknoten.
- **Genau ein Schwert** in allen 8 Richtungen, in Süd in ihrer rechten Hand wie im Bild.
- Chibi wie Queen Loriana und der übrige Kanon.

**Mängel der Standfigur:**
- Der Ausschnitt ist bei 80 px nur als goldenes V zu lesen.
- Die Medaillonschnalle ist ein gelber Gürtel.
- Die Figur ist schlanker als die kurvige Frau im Porträt.

**Animationen:**
- Walk: gemessener Schritt, Kleid und Umhang schwingen.
- Angriff: Fechtstellung, dann Ausfall und weiter Hieb mit Klingenbogen (Süd, Nord) bzw. Stoß (Ost).
- Treffer: wankt, der Umhang schlägt, in Ost mit Treffer-Funken.
- Tod: das Blut breitet sich auf dem Mieder aus, das Schwert fällt, sie sinkt auf die Knie und liegt im Kleid wie in einer
  Lache.

**Reparatur, 1 Generation:**
- **Tod Nord** drehte in Bild 4 bis 6 ins Profil, das Gesicht war zu sehen.
- Neu bestellt mit „shoulders stay square to the camera, head does not turn“ und Sturz „forward away from the camera“.
- Jetzt ist der Rücken in allen 17 Bildern zu sehen. Die Klinge tritt am Rücken aus, sie sackt nach vorn und der Umhang
  breitet sich aus.

**Nord geprüft:** Walk, Angriff und Treffer Nord bleiben in jedem Bild Rückenansicht. Im Angriff wechselt das Schwert im
Schwung auf die andere Seite, ohne dass der Kopf dreht.

### Blood Cook Brutta: bestanden

![Blood Cook Brutta](figuren-dp-rest-07-12/blatt-blood-cook-brutta.png)

**Eigenheiten** (Name ernst genommen: blutige Köchin, brutal; Templar, Orc):
- Riesige muskulöse Orkfrau mit großen Hauern, Narben und breitem bösen Grinsen.
- Schwarzer Haarknoten mit rotem Band, langer Zopf mit roten Wicklungen, Knochenkette.
- Trägt nur eine blutgetränkte Lederschürze, die Arme sind nackt und blutbespritzt.
- Hält ein riesiges blutiges Hackbeil.
- Im Hintergrund des Porträts hängen Fleischhälften.

**Standfigur:**
- Alle Markenzeichen sind da: blutiges Hackbeil (**genau eines**, in jeder Richtung außer Nord sichtbar), blutige Schürze
  mit Halsriemen, nackte Arme mit Blutspritzern, Lederwicklungen, Haarknoten mit rotem Band, Zopf mit roten Wicklungen,
  Knochen- und Zahnkette, Hauer, Narben.
- Brutal wie im Bild, nicht „brav“.

**Mängel der Standfigur:**
- Die Haut ist grüner als im Porträt (dort oliv).
- In Nord verdeckt der massige Körper das Hackbeil (es ist vorn in der Hand).
- Das Grinsen ist bei 80 px weniger breit.

**Animationen:**
- Walk: schwerer, breitbeiniger Gang, das Beil tropft.
- Angriff: Beil über den Kopf, dann Hackschlag wie beim Fleischzerlegen, mit Blutfontäne (Süd, Ost) bzw. Blutspritzern
  (Nord).
- Treffer: Blut spritzt an der Schulter, sie grinst weiter.
- Tod: Blut schießt aus Brust und Mund, das Beil fällt, sie schlägt auf die Knie und kippt wie ein geschlachtetes Tier mit
  dem Gesicht in eine wachsende Blutlache. In Nord liegt sie mit den Stiefeln zur Kamera.

**Nord:** keine Drehung in irgendeinem Streifen. Beim Hackschlag Nord verschwindet das Beil kurz vor dem Körper. Keine
Reparatur.

### Camille: bestanden

![Camille](figuren-dp-rest-07-12/blatt-camille.png)

**Eigenheiten** (Rogue, Elf):
- Schwarze Assassinen-Bogenschützin mit Kapuze und Gesichtsmaske, nur die rot glühenden Augen sind frei.
- Langes schwarzes Haar, eng anliegende schwarze Lederrüstung mit Stahlhandschuhen und Schulterplatten.
- Langer schwarzer Umhang, Köcher mit schwarzen Pfeilen.
- Großer schwarzer Recurvebogen mit klingenartigen Wurfarmen.
- Haltung: gespannter Schuss.

**Standfigur:**
- Kapuze, Maske, rote Augen (in allen Vorder- und Seitenansichten), Rüstung mit Stahlplatten, Umhang, Köcher.
- **Genau ein Bogen** in allen 8 Richtungen.
- Chibi wie der Kanon.

**Mängel der Standfigur:**
- Das lange Haar verschwindet unter Kapuze und Umhang.
- In Ost und West hält sie den Bogen waagrecht vor dem Körper.
- Schwarz auf Schwarz ist auf dunklem Grund schwach lesbar. Auf der hellen TDM-Eisfläche ist die Figur klar zu sehen.

**Animationen:**
- Walk: geduckt schleichend.
- Angriff: zieht einen Pfeil aus dem Köcher, legt an, zieht die Sehne bis zur Maske und schießt. Die roten Augen flammen
  auf. In Ost liegt der Pfeil sichtbar auf der Sehne.
- Treffer: roter Aufblitz-Effekt am Kopf (Süd, Ost), der Umhang schlägt.
- Tod: Pfeil in der Brust, Blut läuft über die schwarze Rüstung, die Augen erlöschen, sie sinkt in den Umhang, darunter eine
  dunkle Blutlache.

**Reparatur, 2 Generationen:**
- **Treffer Nord** drehte in Bild 2 bis 5 ins Halbprofil, das Gesicht mit den Augen war zu sehen.
- Der erste Neuversuch (Text „flinches forward … head does not turn“) zeigte das Gesicht in Bild 1 noch einmal im Profil.
- Der zweite Versuch hat:
  - den Zusatz „never turns to the side, hood always facing away toward the top of the picture“,
  - ein Subjekt „seen from directly behind“,
  - den Bogen „held low at her side“.
  
  Jetzt ist der Rücken in allen 9 Bildern zu sehen, mit einem roten Trefferpunkt im Rücken.

**Restbefund, so belassen:**
- **Angriff Nord**: zum Schuss nach oben dreht sie den Körper seitlich, Bogen senkrecht.
- Kapuze und Köcher bleiben zur Kamera, das Gesicht wird in keinem Bild sichtbar.
- Das ist die natürliche Bogenschützenhaltung und kein Zurückdrehen zur Kamera.

## Eigenheiten und Animationsvorschlag (so bestellt)

Die wörtlichen Texte stehen in `figuren-dp-rest-07-12/animationen.json`, Nord jeweils mit Rücken-Vorsatz. Was die Engine
nicht als Sprite abbilden kann, steht als Requisiten- oder VFX-Vorschlag dabei. Diese Vorschläge sind nicht bestellt.

**Calista** (Duellantin im Ballkleid, Diva, königlich)
- walk: gemessener, anmutiger Schritt, Kleid und Umhang fließen, das Schwert locker gesenkt.
- angriff: Fechtstellung, schneller Ausfall und weiter Hieb, der Umhang wirbelt.
- treffer: wankt, fängt sich mit Haltung und hebt das Kinn (Diva).
- tod: durchbohrt, das Schwert fällt klirrend, sie sinkt anmutig auf die Knie, das rote Kleid breitet sich wie eine Blutlache
  aus.
- VFX-Vorschlag: rote Stoffbanner bzw. Rosenblätter beim Sieg; Klingenblitz beim Ausfall.

**Blood Cook Brutta** (Schlachterin, Hackbeil, Blut)
- walk: schwerer, breitbeiniger Gang, das blutige Hackbeil schwingt und tropft.
- angriff: Hackbeil hoch über den Kopf und mit voller Wucht herunter wie beim Fleischzerlegen, Blut spritzt, sie grinst.
- treffer: Blut spritzt von der Schulter, sie grunzt, grinst und packt das Beil fester.
- tod: niedergehackt, Blut aus Brust und Mund, das Beil fällt, sie fällt wie ein geschlachtetes Tier in die Blutlache.
- VFX-Vorschlag: geworfenes Hackbeil als Fernangriff (fliegendes Geschoss); Fleischerhaken oder Schlachtblock als
  Requisit, wenn sie in Wettessen antritt.

**Camille** (Assassinen-Bogenschützin, rote Augen)
- walk: lautloses, geducktes Anschleichen, der Umhang schleift, der Bogen ist bereit.
- angriff: Pfeil aus dem Köcher, anlegen, Sehne an die Maske, Schuss mit schnalzender Sehne, die Augen flammen auf.
- treffer: zuckt zusammen, der Umhang peitscht, die Augen glühen auf, dann wieder geduckt.
- tod: Pfeil in der Brust, die roten Augen flackern und erlöschen, sie fällt in ihren schwarzen Umhang, darunter eine
  Blutlache.
- VFX-Vorschlag: **fliegender schwarzer Pfeil** als Geschoss (wie Morphobricks Steinsalve). In der Süd-Ansicht verlässt
  der Pfeil zwangsläufig den Rahmen, deshalb ist er im Streifen nicht gezeichnet (Lehre Conan 21.11.).

## Aufnahmen aus der Arena

**Aufbau:**
- Aufnahmen bei 1920×1080 aus der Arena-Seite `public/mockups/battle-mode.html` mit dem echten, zusammengesetzten Motor
  und `battle-mode.figuren.js`.
- Kein Dev-Server, kein Login.
- Aufgenommen mit `scripts/screenshot-kader-figuren.mjs` unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800`.

**Kader:**
- Heim ist der **echte D-P-Kader** laut live-save-Abbild vom 07.12.: 11 Spieler, die drei neuen vorn. Die Werte stammen aus
  `data/generated/oly-player-stats.json`.
- Gast wie in `figuren-basis-07-12/app/kader.json`.
- Datei: `figuren-dp-rest-07-12/app/kader.json`.
- Die Kopfzeile zeigt den Standard-Teamnamen der Mockup-Seite („Vigilante Wranglers“), weil das Skript nur den Kader
  hereinreicht.

**Ergebnis:** `figurenStand()` meldet in allen drei Disziplinen `ohneGrundpose: []` und `ohneAlleBilder: []`, keine
Seitenfehler.

**Bilder:**
- `figuren-dp-rest-07-12/app/tdm-2-lauf.png` (Gesamtseite) und `tdm-3-arena.png` (nur Spielfläche): Calista, Blood Cook
  Brutta und Camille auf dem Feld, dazu Amarie, Brightpaw und Zyra.
- `figuren-dp-rest-07-12/app/gewichtheben-2-lauf.png` / `-3-arena.png`: alle drei in der Wartereihe neben Zynara, Akali und
  Brightpaw.
- `figuren-dp-rest-07-12/app/staffel-*.png`: Staffelkader ohne die drei, zur Vollständigkeit.

![TDM](figuren-dp-rest-07-12/app/tdm-3-arena.png)

## Prüfung

- **Fingerabdruck:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`, mit allen
  drei Figuren im Index und in der Arena-Brücke. Ergebnis: **„Fingerabdruck gleich Soll (GESAMT 12e97513cf76)“**, die
  Wertung ist unberührt.
- **Tests:** `npx vitest run tests/arena-pixel-figuren.test.ts tests/saisonende-feier-seite.test.tsx
  tests/verhandlung-bild-sprite.test.tsx tests/battlefield-aufklaerungsnebel-bug69.test.ts --pool=forks --maxWorkers=2`.
  Ergebnis: 36 grün. Die 5 Browser-Tests von bug69 sind übersprungen (sie suchen Chromium 1194).
- **Abgleich gegen `origin/main`** (per Skript, JSON-Schlüssel und Objektliteral der Arena-Brücke verglichen):
  - In `figuren-sprites.json`, `figuren-fussabdruck.json` und `battle-mode.figuren.js` sind nur die drei neuen Einträge
    hinzugekommen.
  - In `figuren-sprites-animationsarten.json` sind nur deren 12 Gruppen-IDs hinzugekommen.
  - Kein anderer Eintrag hat sich geändert, keiner ist weggefallen.

## Dateien

**Bestellprotokolle:**
- `figuren-dp-rest-07-12/<slug>/bestellung.json` (Grundfigur, mit `balance` vorher und nachher).
- `<slug>/animationen-bestellung.json` (je Schritt Body, Gruppe, Jobs und `generations`).
- `reparatur-auftraege.json` / `reparatur-protokoll.json` (erster Reparaturlauf) und `reparatur-auftraege-2.json` /
  `reparatur-protokoll-2.json` (Camille, zweiter Versuch).

**Bilder:**
- Richtungsbilder der Grundfigur: 8 PNG mit 80×80 je `figuren-dp-rest-07-12/<slug>/`.

**Spiel:**
- `public/sprites/figuren/<slug>/`: 4 Grundposen, 12 Streifen, `quellen.json`.
- Index `data/generated/figuren-sprites.json`.
- Arten `data/generated/figuren-sprites-animationsarten.json`.
- Fußabdruck `data/generated/figuren-fussabdruck.json`.
- Arena-Brücke `public/mockups/battle-mode.figuren.js`.

**Skripte** unter `figuren-dp-rest-07-12/`:
- `bestelle-basis.py`
- `bestelle-animationen.py`
- `arten-eintragen.py`
- `quellen-schreiben.py`
- `baue-vergleich.py`
- `baue-animationsbogen.py`
- `baue-blatt.py`
