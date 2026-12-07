# Blut-QS der PixelLab-Figuren (07.12.)

**Anlass:** Chris am 07.12., wörtlich: „du musst noch mal ne QS machen und ggf diverse spieler mit ihren angriffen noch mal
anpassen! Bei todesanimationen darf blut spritzen, da kann aber auch grünes kommen je nach kreatur - oder sowas wie das
verwelken was du bei dem walddrachen hast das ist sehr schön! so kreatives gefällt mir sehr gut und gibt denen richtig
charakter!“ Nachtrag am selben Tag (Blut-Effektsystem wird gebaut): „wichtig und teurer wird eher die effekte aus den
ganzen animationen raus zu entfernen“. Regel: `docs/regeln/pixellab.md`, Abschnitt „Blut: nicht in Angriff/Treffer
einbacken, im Tod passend zur Kreatur“.

**Kurz:** Alle 376 Figuren geprüft (alle Angriff-, Treffer- und Tod-Streifen in Süd/Ost/Nord, 3399 Streifen). Verstöße:
**56 Streifen mit Blut in Angriff/Treffer** (39 Figuren), **31 Streifen mit eingebackenem roten Treffer-Effekt** (27 Figuren; Hiebstrich,
Splitter, Tropfen), **27 Tod-Streifen mit falscher Blutfarbe** (11 Figuren). Repariert: **alles außer sechs bewusst
belassenen** (Eigenheit oder kein Blut, siehe unten), dazu sieben Nord-Drehungen in den Kadern der Menschen.
**115 Streifen an 72 Figuren neu, 124 Bestellungen, 148 Generationen** (Deckel 500). Die Liste für das Blut-Effektsystem: `data/generated/figuren-eingebackenes-blut.json`.

## 1. Bestandsaufnahme

**Weg (ohne Kosten):**

1. `blut-qs-07-12/scan.py` zählt in jedem Bild eines Streifens die Blutpixel (Rot bis Bordeaux: R ≥ 70, G ≤ 0,38·R,
   B ≤ 0,55·R, R−G ≥ 55) und vergleicht mit dem Startbild (= Standfigur). Dazu Blutpixel in abgelösten kleinen Teilen
   (Spritzer, Tropfen). Ergebnis je Streifen in `blut-qs-07-12/scan-ergebnis.json` (nur Streifen mit Ausschlag).
2. Kandidaten (Zuwachs ≥ 80 px oder ≥ 10 abgelöste Blutpixel, 307 Angriff/Treffer-Streifen) und alle Tode von Rassen, die
   nicht rot bluten (111 Streifen), auf Kontaktbögen mit eigenen Augen geprüft. Fehlalarme: rote Kleidung und Rüstung
   (Small Red Machine, King Arlen), Flammen und Lava (Emilia, Bloater, Brontar, Crucible Warden, Lava-Golem, Rex),
   Magie (Zynara, Nefar Safety), Farbe (Salvador Mare).
3. Die Kader der Menschen (D-P von Chris, T-G aus Frankys Spielstand) Bild für Bild komplett angesehen.
4. Rasse aus `data/generated/oly-player-stats.json`, im Zweifel das Porträt.
5. Aktionstexte: `subjekte.json`/`animationen.json` der Runden vom 21.11. und 07.12. Ausdrücklich „blood spraying /
   blood spattering / pool of blood“ bestellt hatten: Kaelthra (Angriff, Treffer, Tod), Zyra und Amarie (Tod), Jolia
   Noireclair (Tod), Blood Cook Brutta (Angriff, Tod). Die übrigen ~360 Bestandsfiguren haben keine gespeicherten Texte;
   dort kam das Blut von pixminimax selbst („is struck by a heavy hit“ reicht ihm für Spritzer).

**Ausnahme Aussehen:** Kaelthras blutverschmierter Körper und Kadaver, Brutas blutiges Beil und Schürze bleiben (stehen in
der Standfigur). Ersetzt wurden nur neue Spritzer, Fontänen und Lachen in der Bewegung.

**Kontaktbögen (Bestand vor der Reparatur, je Zeile Startbild plus die Bilder um den Blut-Höchstwert):**
`blut-qs-07-12/kontaktbogen-01.png` bis `-05.png`. Befundliste je Streifen: `blut-qs-07-12/befund.txt`
(A = Blut in Angriff/Treffer, B = roter Treffer-Effekt, T = Tod falsche Farbe, E = Tod mit rotem Blut erlaubt,
X = sonstiger Mangel, nicht Blut).

### a) Blut in Angriff/Treffer (A, 56 Streifen, alle repariert)

| Figur | Streifen | Befund |
|---|---|---|
| Kaelthra | angriff S/O/N, treffer S/O/N | Blutfontänen, Blutexplosion beim Treffer |
| Blood Cook Brutta (D-P) | angriff S/O/N, treffer S/O/N | Blutfontäne beim Hieb, Spritzer beim Treffer |
| Zynara (D-P) | treffer S | dunkelroter Schlierenhieb mit Tropfen |
| Brightpaw (D-P) | treffer N | Blutspritzer am Kopf |
| Calista (D-P) | treffer O | roter Spritzer mit Tropfen |
| Moonscourge | angriff O/N, treffer O | Blutschwung mit Tropfenregen |
| Snow Eagle (Roboter) | angriff O/N | brach im Angriff blutend zusammen |
| Venom | angriff S/N | zerhackt eine fremde Figur, Blut |
| Isuzu | angriff2 S | Zusammenbruch in Blutlache statt Angriff |
| Lilly | angriff S | Blutfleck am Boden |
| Taryn | angriff N | Blutstropfen, Drehung zur Kamera |
| Delamare | treffer O/N | Spritzer |
| Impulse | treffer O/N | Spritzer |
| Grumpp | treffer S/O | Hieb mit Blutstreifen |
| A-Kalya, Angrod, Brobot, Furomar, Kaijo Murane, Serena, Sloth, Vexon, Zephyra, Barkwing, Don Micelio Valens, Elum-Kaa, Faith, Puschelix, Talahon, Tremble, Umbrafond, Xerathis, Yinen | je treffer (eine Richtung) | Spritzer, Tropfen |
| Steel Sinister, Abysskraken, Cyrn, Riley le Rouge, Vargan, Wheatley | je treffer N | Spritzer, meist mit Drehung zur Kamera |

### b) Roter Treffer-Effekt (B, 31 Streifen; 25 repariert, 6 belassen)

Roter Hiebstrich, roter Pfeil, rote Splitter, die das kommende Treffer-Effektsystem doppeln würden. Repariert: Arachna,
Glorpix, Knödelsohn, Nytharos, Orkessa Glamcrusher (O/N), Roddox Harthelm, Rubio Stone (N), Scavenger, Stormfang, Tahra,
Wavepiercer, Frayja Accounting, Großmutter Igid, Harbinger, Hulk, King Arlen Morgolor, Kyori, Lucien Valecroft, Nimri,
Camille (S), Lilly (angriff O), Velkin (angriff S), Moonscourge (angriff S, treffer N).

**Belassen (status `belassen`):** The Dark Lady (angriff S/O/N, Blutmagie ist ihr Markenzeichen, stilisiert), Small Red
Machine (treffer N, rote Funken an roter Rüstung), VX-88 (treffer O, roter Funke am Roboter), Lava-Golem (treffer O, Lava).

### c) Tod mit falscher Blutfarbe (T, 27 Streifen, alle repariert)

| Figur | Rasse | vorher | nachher |
|---|---|---|---|
| Zyra (D-P) | Dämon | hellrote Blutlache | Flammen brechen aus den Rüstungsritzen, sie verbrennt zu Asche und Glut, Axt und Rüstung bleiben |
| Amarie (D-P) | Göttlich/Gefallener Engel | rotes Blut aus der Brust | Flügel reißen und zerfallen in schwarze Federn und Asche, schwarzer Rauch |
| Nahli-Ke | Alien | rote Lache | grüner Alien-Schleim |
| Zeynorr Driftblade | Alien | rote Lache | grüner Schleim, die Rüstungslichter erlöschen |
| Jolia Noireclair | Echse | rote Lache | grüner Echsenschleim mit schwarzer Creme vom zerdrückten Eclair |
| Steel Sentinel | Konstrukt | rote Lache | Funken, Rauch, Panzerplatten brechen ab, Visier erlischt |
| Wächterbot | Konstrukt | rote Lache | Funken, Rauch, blaue Augen erlöschen |
| Vorrak | Konstrukt | rote Streifen | Funken und Rauch, rotes Auge erlischt |
| Threnox | Konstrukt (Skelett) | Blutspritzer | Knochenstaub, zerfällt zum Knochenhaufen |
| A-Kalya | Alien | Blutfleck (N) | zerbricht in graue Steinsplitter |
| Darkblade | Voidborn-Wraith | hellrote Wunde und Lache | löst sich in schwarzen Rauch und violette Schatten auf, Kapuze, Maske und Klingen bleiben liegen |

**Golems und Konstrukte (Nachtrag Koordinator):** Alle 57 Konstrukte und die Golems im Tod angesehen
(`kontaktbogen` plus eigene Bögen). Lava-Golem, Rustfire-Golem, Crucible Warden, Brontar, Rex: Lava und Glut, passend.
Gravemind-Atoll, Quarris, Krag-Zul, Terradon: zerbröckeln bzw. Steinplatten. Krolach: Kristalle. Rotes Blut hatten nur
Steel Sentinel, Wächterbot, Vorrak, Threnox, Snow Eagle (im Angriff), alle repariert. Ein Eis-Golem ist im Bestand nicht
als Figur vorhanden.

**Erlaubt (status `erlaubt`):** Tode mit rotem Blut bei Menschen, Elfen, Orks, Tieren usw. (121 Streifen laut Rotzählung
mit deutlichem Zuwachs). Ausdrücklich geprüft: Aurora (Vampirin, dunkelrot: passt), Fyrn (Drache, rote Lache mit Feuer:
rot für Drachen zulässig, wie im Blut-Effekt-Konzept), Brutta (Orc), Camille (Elfe).

### d) Generische Tode („nur Umkippen“, nicht repariert, nur vermerkt)

Heuristik: Tode ohne neue Farben gegenüber dem Startbild (72 Figuren), davon angesehen. Wirken wie bloßes Hinfallen:
Ashanti, Buttercup, Catherine, Deadface, Die Liebenden, Dyrth, Elea Cinnamora, Elum-Kaa, Faith, Frayja Accounting,
Greybeard, Grimflora, Großmutter Igid, Grok-Na, Jara, Kento, Kora, Lord Gildnor, Marin Solis, Mictone, Mindtamer, Mushu,
Myrth, Nyrell Winterfang, Ronin, Rubio Stone, Ser Camelot, Shadowforge, Soulsinger, Sunny, Swiftfoot, Swordmaster Yamira,
Timantha, Xerathis, Yukine, Yurei. **Ohne Todesbewegung** (Figur bleibt stehen): Don Micelio Valens, Chain, Kloeschen,
Vexel. Kreativ und in Ordnung (Auswahl): Aegirion (Absturz), Floodspirit (Wasser), Murky (zerfließt), Gravemind-Atoll und
Quarris (zerbröckeln), Shroud, Wavepiercer, Verla Compliance (verblasst), Terratron (Panzer kippt). Schätzung bei Reparatur:
je Figur 3 Richtungen, 3 bis 6 Generationen, zusammen etwa 160.

### e) Nebenbefunde (kein Blut)

Nord-Animationen, die zur Kamera drehen (Chris 21.11.: immer fixen). **Repariert** in den Kadern der Menschen: Akali
(angriff/treffer/tod N), Brightpaw (angriff/tod N), Rootheart (angriff/treffer N, Kader T-G), dazu Taryn, Wächterbot und
Darkblade bei der Blut-Reparatur. **Offen** (andere Teams, 26 Streifen, geschätzt 30 bis 40 Generationen): Byrnja,
D'Artagnon, Hegrun, Hollow, Lady Mournvale, Salvador Mare, Shield, Stormfang, Titania, Umbra, Lucien Valecroft, Nebrauk,
Puschelix (angriff N), Isuzu, Lady Mournvale, Lord Amaranth (tod N), Shadowforge, Stormfang, Abyssalfin, Furomar, Myrkos,
Nefar Safety, Nefruet Pixelwick, Orichalcos, Puschelix, Tartarus (treffer N). Fremde Figur im Angriff-Ost-Streifen:
Corsair, Lucien Valecroft. Camille angriff N dreht ins Profil (D-P, nicht Blut, offen).

## 2. Reparatur

**Weg:** `scripts/figuren-repariere-richtung.py` (Richtung löschen, an dieselbe Gruppe mit derselben Bildzahl neu, pixminimax),
jetzt mit `--ohne-warten` (Bestell-Lock nur für den POST) und `--nur-warten <protokoll>`; die Gruppe wird über den
Streifennamen gefunden (`angriff2`). Aufträge: `blut-qs-07-12/auftraege-bauen.py` → `auftraege.json`, zweite Versuche
`auftraege-zweit.json`. Jeder POST genau einmal unter `flock /tmp/pixellab-bestell.lock`, Protokoll mit Job-IDs und
`usage.generations`: `blut-qs-07-12/protokoll.json`.

**Lehre aus der Stilprobe:** Verneinungen wie „no blood effects, no blood splatter“ ziehen das Blut bei pixminimax erst
herein. Kaelthras Treffer und Zyras Tod kamen damit wieder blutrot (Probe, 4 Generationen, verworfen). Die Texte nennen
Blut deshalb gar nicht mehr und beschreiben positiv, was zu sehen ist: „Only a small white impact flash, nothing else flies
off“, im Tod Funken, Rauch, Asche, grüner Schleim. Auch das Subjekt nennt kein Blut („dark stained skin“ statt
„blood-soaked“); das Aussehen kommt ohnehin aus dem Startbild. **Diese Formulierung für alle künftigen Bestellungen
übernehmen**, „no blood …“ nicht. Nord immer als Rückenfassung (Subjekt, Startpose, „seen from behind …“).

**Prüfung jeder neuen Animation:** Kontaktbogen vorher/nachher angesehen (Richtung, keine Drehung zur Kamera, kein neues
Blut, Charakter erhalten) und Rotzählung erneut (`scan.py` auf die neuen Streifen). Verworfen und einmal neu bestellt:
Akali angriff N (lief in die Tiefe und wurde winzig), Isuzu angriff2 S (fremder Kopf am Bildrand), Taryn angriff N
(Gesicht zur Kamera), Threnox tod N (schrumpfte auf Puppengröße), Wächterbot tod N und Darkblade tod N (Drehung nach vorn).
Rest: Kaelthra angriff N hat beim Kadaver-Schwung noch eine kurze dunkle Tropfenspur (deutlich weniger als vorher, vom
blutigen Kadaver); Brutta treffer O/N lassen ein paar dunkle Krümel fliegen (vom fleckigen Beil); Bruttas Angriff hackt
jetzt auf einen Fleischblock (Eigenheit Metzgerin, rosa Fleisch statt Blutfontäne); Zyras Tod zeigt Flammen und Glut
(orange-rot, kein Blut).

**Einbau:** `blut-qs-07-12/einbauen.py holen` setzt die Bilder wie der Export zu Streifen zusammen (gleiche Palette-
Reduktion), `uebernehmen` sichert den alten Streifen nach `blut-qs-07-12/alt/<slug>/` und kopiert nur die reparierte Datei.
Der Export `figuren-sprites-export.py --nur` wurde bewusst nicht benutzt (schreibt alle Streifen einer Figur neu).
Bildzahl und Kantenlänge blieben überall gleich, deshalb ändern sich `figuren-sprites.json`, `figuren-fussabdruck.json` und
`battle-mode.figuren.js` nicht (nachgebaut, kein Diff). Gegen den Abzweig geprüft: geändert sind genau die Streifen, die
unter `alt/` liegen, und `alt/` ist byte-gleich mit main. `quellen.json` ergänzt bei Kaelthra, Jolia Noireclair und
Orkessa (die übrigen Figuren haben keine eigene; Herkunft dort im Protokoll).

**Vorher/Nachher je Figur:** `blut-qs-07-12/vergleich/<slug>.png` (je Streifen zwei Zeilen, jedes zweite Bild).

## 3. Kosten

| Posten | Streifen | Generationen |
|---|---:|---:|
| Stilprobe mit „no blood …“ (verworfen, Richtungen danach neu) | 3 | 4 |
| Zweite Stilprobe (übernommen) | 5 | 6 |
| D-P-Kader (Zyra, Amarie, Zynara, Brightpaw, Akali) | 12 | 16 |
| Figuren in Kadern laut Spielstand, dann die übrigen (inkl. Akali-Zweitversuch) | 86 | 97 |
| Zweite Versuche Isuzu, Taryn, Threnox, Wächterbot | 4 | 5 |
| Rootheart Nord (Kader T-G) | 2 | 2 |
| Darkblade Tod S/O/N (inkl. Zweitversuch Nord) | 4 | 7 |
| D-P-Rest (Brutta, Calista, Camille; kam erst nach dem Rebase auf main dazu) | 8 | 11 |
| **Summe** | **124 Bestellungen, 115 Streifen** | **148** |

Eine Richtung kostet 1 Generation, 2 ab Canvas 96 mit 16 Bildern (Kaelthra Angriff S, Moonscourge, Venom, Wächterbot …).
`/balance`: 3889,41 vor der ersten Bestellung, 3674,05 nach der letzten. Die Kontodifferenz taugt nicht als Beleg (parallel bestellten andere Runden);
maßgeblich ist `usage.generations` je Job im Protokoll.

## 4. Liste für das Blut-Effektsystem

`data/generated/figuren-eingebackenes-blut.json`, erzeugt von `blut-qs-07-12/liste-schreiben.py` aus `befund.txt`,
`scan-ergebnis.json` und `alt/`. Je Eintrag `slug`, `animation` (Streifenname), `richtung`, `kategorie`, `status`
(`offen`, `repariert`, `belassen`, `erlaubt`), `befund`. Das Effektsystem setzt keinen zusätzlichen Blut-Effekt, solange
ein Streifen `offen`, `belassen` oder `erlaubt` ist. `erlaubt` enthält auch Tode mit viel neuem Rot aus der automatischen
Zählung (Blut oder rote Effekte wie Flammen), damit dort nicht doppelt geblutet wird.

## 5. Prüfung

- Fingerabdruck `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: gleich Soll (GESAMT f9631712c6ab).
- `npx vitest run tests/arena-pixel-figuren.test.ts tests/saisonende-feier-seite.test.tsx --pool=forks --maxWorkers=2`: 18 von 18 grün.
