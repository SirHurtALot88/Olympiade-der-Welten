# PixelLab-Kulissen 07.12.: Climbing (Eisfall, Halle, Übergänge) und Takeshi (Burghof)

Freigabe Chris, 07.12.: PixelLab ist wieder aktiv, „du bekommst hiermit schon mal die Freigabe, die Assets, Hintergründe etc. zu bauen, die du noch offen hattest“.
Abgearbeitet sind die zwei Kulissen-Posten aus `docs/design/offene-punkte-backlog.md`; I-Spy (zweite Halle) und Breaking (Runde 2) folgen später.
Keine Figuren, keine Animationen. Reine Anzeige: die Wertung ist unberührt (Abschnitt 5).

## 1. Bestellungen und Kosten

Topf dieser Runde: höchstens 1500 Generationen. **Verbraucht: 176,0** (Summe der `usage.generations` aller Aufträge). Guthaben vor dem ersten Auftrag 4998,41
(`/balance` zu Beginn 5001,41; ein zweiter Agent hat parallel bestellt, deshalb zählt nur `usage.generations`, nicht die Kontodifferenz).
Jeder Auftrag ging als genau ein POST hinaus, alle unter `flock /tmp/pixellab-bestell.lock`; das Skript schreibt den Protokolleintrag vor dem POST und überspringt
jeden Namen, der schon im Protokoll steht (auch nach einem Fehler). Prompt, Saat, Job und Guthaben je Auftrag: `data/generated/pixellab-kulissen-07-12/protokoll.json`.

| Auftrag | Endpunkt | Größe | Gen. | Ergebnis |
|---|---|---|---:|---|
| `hof_brunnen` | pixflux | 96×96 | 1 | Treffer (Stilprobe) |
| `hof_fackel` | pixflux | 48×80 | 1 | Treffer (Stilprobe) |
| `hof_tor` | pixflux | 176×176 | 1 | Treffer (Stilprobe): Doppelflügel-Tor mit zwei Wachtürmen, frontal |
| `uebergang_seilbruecke_canyon` | pixflux | 384×64 | 1 | Treffer (Stilprobe) |
| `hof_tor_seite`, `hof_tor_seite_b` | pixflux | 128×208 | 2 | verworfen: bestellt war ein Tor in Laufrichtung (Weg von links nach rechts), beide kamen wieder frontal |
| `hof_galerie` | pixflux | 160×80 | 1 | Treffer |
| `hof_wappen` | pixflux | 128×128 | 1 | Treffer |
| `hof_standarte` | pixflux | 48×96 | 1 | Treffer |
| `hof_treppe` | pixflux | 80×80 | 1 | Treffer mit Abstrich: ein Treppenturm statt einer Treppe, blaustichig (im Zuschnitt entsättigt) |
| `hof_karren` | pixflux | 48×64 | 1 | Treffer mit Abstrich: ein Marktstand statt eines Karrens |
| `uebergang_seilbruecke_eis` | pixflux | 384×64 | 1 | Treffer |
| `uebergang_abseilstand_eis`, `_halle` | pixflux | 64×64 | 2 | Treffer |
| `uebergang_seil` | pixflux | 32×128 | 1 | Treffer (der gerade Strang ist die Kachel, die Öse ist abgeschnitten) |
| `uebergang_seilende` | pixflux | 64×48 | 1 | Treffer |
| `hof_boden_kacheln` | create-tiles-pro | 16 Kacheln zu 32×32 | 10 | Treffer: benutzt sind Kachel 4 (Platten), 13 (Ziegel), 10 (dunkles Pflaster) |
| `eisfall_wand_oben` | generate-image-v2 | 792×300 | 25 | Treffer; zugleich die Größenprobe: 792×300 wird geliefert |
| `eisfall_wand_unten` | generate-image-v2 | 792×300 | 25 | Treffer |
| `halle_wand_oben`, `halle_wand_unten` | generate-image-v2 | 792×300 | 50 | verworfen: mit der ganzen alten Wand als Stilbild kam fast eine Kopie der alten Wand zurück |
| `halle_wand_oben_b`, `halle_wand_unten_b` | generate-image-v2 | 792×300 | 50 | Treffer: Stilbild nur ein Paneel-Ausschnitt ohne Wandaufbau |
| **Summe** | | | **176** | 23 Aufträge, 19 Treffer (2 mit Abstrich), 4 verworfen (52 Gen.) |

Gelernt: (1) `generate-image-v2` liefert 792×300 weiterhin (25 Gen.). (2) Ein Stilbild mit Aufbau zieht den Aufbau mit; für ein neues Gelände nur einen
Materialausschnitt als Stilbild geben. (3) `create-tiles-pro` kostet für 16 Kacheln zu 32 px mit Stilvorlage 10 Gen., nicht 1. (4) pixflux zeichnet Bauten frontal,
auch wenn eine Seitenansicht bestellt ist; das Außentor ist deshalb aus Teilen des frontalen Tors gebaut (Abschnitt 3).

Kontaktbögen (Rohbilder, 2-fach bzw. 1-fach): `pixellab-kulissen-07-12/kontaktbogen-takeshi-hof.png`, `kontaktbogen-climbing-uebergaenge.png`,
`kontaktbogen-climbing-waende.png` (die letzten beiden Wände im Bogen sind die verworfene erste Halle).

## 2. Climbing: eigenes Gelände für Eisfall und Halle

Bisher zeigten Eisfall und Halle den Canyon-Aufbau auf anderer Wand: dieselbe Ankertabelle, die Wände waren Varianten der Canyon-Wand. Jetzt hat jedes Gebiet
eine eigene, neu gestaltete Wand (obere und untere Hälfte, je 792×300) und eine eigene Tabelle `CANYON_GELAENDE[g]` (`arena-engine/65-01-climbing-canyon-zeichnen-hud.js`):
`band` (Motor-x auf Band und Boden), `anker` (die übrigen Knoten des Routengraphen), `glocke` (Gipfel) und `boden` (Farben des Bodens unter der Wand).
Der Motor rechnet unverändert auf demselben Graphen; nur der Ort jedes Knotens im Bild ist je Gebiet ein anderer.

| Stelle des Graphen | Canyon (unverändert) | Eisfall | Halle |
|---|---|---|---|
| Abseilstelle | – | linke Kante über den Eisterrassen, Stand aus Eisschrauben | linke Kante, Stahlplatte mit Ring |
| Einstieg | Wand und Kamin links | glatte Eiswand links, Rinne am linken Rand | Einstiegsplatte, Kamin ganz links |
| Engstelle | Blöcke | Querung der gefrorenen Säule | Boulderblock-Passage (über den kleinen Block) |
| Technikweg | Spalt zwischen den Türmen, Seilbrücke | Kamin neben der Säule, Leiterbrücke hinüber zum Couloir | über den Bogen der Höhle, den Riss hinauf, Hängebrücke an der Oberkante |
| Kraftweg | Dach und Lippe | Höhle unter dem Serac, um die Zapfenkante auf den Serac | unter dem Stufen-Überhang, über die Kante der obersten Stufe |
| Ausdauerweg | Flanke und Leiter | rechte Flanke neben dem Serac | rote Speed-Bahn |
| Gipfel | Grat mit Glocke (kurze Route) | oberes Ende des Couloirs | Oberkante über dem Überhang, Glocke |

Dazu aus den Ankern abgeleitet statt fest auf Canyon-Koordinaten: Griffreihen der drei Wege, Leiter des Ausdauerwegs, Brücke des Technikwegs, Rastpodest, Wegweiser,
Startbogen, Überholbuchten, Routenlinien und das Routen-Inset. Der Boden unter Eisfall (Schnee) und Halle (Hallenboden) ist nicht mehr Canyon-Sand.

**Übergänge:** eine Seilbrücke je Lücke (Holz-Seilbrücke Canyon → Eisfall, vereiste Brücke Eisfall → Halle), gespannt vom Gipfel des vorigen Gebiets zum
Abseil-Kopf des nächsten (bisher das gekachelte Technikweg-Brückchen); an der Abseilstelle ein Stand am Kopf, ein Seil bis zum Wandfuß und das Seilende am Boden
(bisher zwei Striche mit Leiterstücken). Fehlt ein Bild, zeichnet der Motor die alte Fassung.

Die kurze Route (Rückweg `OLY_CLIMBING_ROUTE=kurz`) zeigt nur den Canyon und ist unverändert.

Bilder (Leinwand der Engine, Pixeldichte der App bei 1920 bzw. 2560 Fensterbreite, k = 6, Saat 1): `pixellab-kulissen-07-12/climbing-<breite>-<s>s.jpg`.

| Zeit | zeigt |
|---|---|
| 034 s | Seilbrücke Canyon → Eisfall, Abseilstand und Seil an den Eisterrassen, Eisfall in der Totale |
| 046 s | Abseilen in den Eisfall, Seilende am Wandfuß, Schneeboden; rechts die Halle |
| 078 s | Leiterbrücke zum Couloir, Serac mit Zapfen, vereiste Brücke zur Halle |
| 110 s | Abseilen in die Halle (Kamin, Einstiegsplatte, Startbogen, Matten) |
| 122 s | Halle: Boulderblöcke, Höhle mit Riss, Stufen-Überhang, Speed-Bahn |
| 160 s, 236 s | Halle in der Totale, Zieleinlauf an der Glocke |

Vorher: `docs/design/climbing-lange-route-30-11/app/` (Stand 30.11.) und die alten Wände in der Git-Historie von `public/sprites/kulissen/climbing-eisfall/` und `…-halle/`.

## 3. Takeshi: Burghof (Kurs weit)

Der Hof war aus der Kopfsteinkachel, Strichen und den vorhandenen Burgteilen gebaut. Neu (`arena-engine/61-04-takeshi-route-boden.js`, Bilder unter
`public/sprites/arena/takeshi-hof/`, geladen beim ersten Takeshi-Bild und in `aBild` eingetragen, damit der Boden-Cache sie mitzählt):

| Teil | Einbau |
|---|---|
| Hof-Boden | graue Platten mit Moosfugen als Muster; der Weg bleibt helles Kopfsteinpflaster und hebt sich ab. Ziegelband am Mauerfuß, Schlagschatten der Mauer, weiche Lichtinseln |
| Wappenplatz | Vorhof westlich des Haupttors: Ziegelring mit dem Löwenwappen als Boden-Medaillon, Marktstand an der Mauer; keine Bäume mehr auf dem Pflaster |
| Brunnen | in der Kehre am Ostwall, das Feld läuft um ihn herum |
| Galerien | Zuschauergalerie in jedem mittleren Mauerfeld zwischen zwei Türmen |
| Feuerkörbe | am Mauerfuß, an beiden Toren und im Streifen zwischen den zwei Bahnen; flackernder Lichtschein je Bild über dem Boden-Cache |
| Standarten, Treppentürme | vor der Mauer, im Wechsel mit den Feuerkörben |
| Haupttor | echtes Doppelflügel-Tor mit zwei Wachtürmen am Routenende, die Durchfahrt liegt auf dem Ziel (statt des Torhauses mit zwei geschlossenen Bögen) |
| Außentor | Torturm nördlich des Wegs, Schwelle aus dunklem Pflaster, die zwei Torflügel stehen offen (statt Balken mit gelber Strichlinie), Standarte und zwei Feuerkörbe |

Die Kurse „alt“ und „lang“ (ohne `innenhof`) zeichnen wie bisher. Fehlt ein Bild, bleibt je Teil die alte Zeichnung.

Bilder (Arena-Feld der Motor-Seite, Vierer-Pod, k = 6): `pixellab-kulissen-07-12/takeshi-<breite>-<s>s.jpg`; vorher bei 1920: `vorher-takeshi-1920-<s>s.jpg`.

| Zeit | zeigt | vorher |
|---|---|---|
| 056 s | Ende Abschnitt 1, Außentor mit Torflügeln, Wappenplatz, Haupttor | `vorher-takeshi-1920-056s.jpg` |
| 100 s | Hof in der Totale: Mauer mit Galerien, Brunnen in der Kehre | – |
| 125 s | Hof, zwei Bahnen, Feuerkörbe mit Lichtschein | `vorher-takeshi-1920-125s.jpg` |
| 215 s | Zieleinlauf am Haupttor (Zoom) | `vorher-takeshi-1920-215s.jpg` |

## 4. Sichtprüfung

Aufnahmen mit `scripts/screenshot-kulissen-07-12.mjs` (Motor-Seite `public/mockups/battle-mode.html`, dieselbe Engine-Datei wie im Spiel) unter
`flock /tmp/oly-aufnahme.lock`, in der Pixeldichte des Felds bei 1920 und 2560 Fensterbreite (Leinwand 1923×729 bzw. 2561×971), jede Aufnahme selbst angesehen.

- **Aus einer Hand:** Eisfall und Halle tragen denselben Pixelstil wie die Canyon-Wand (gleiche Pixelgröße, Wandpixel = Figurenpixel); der Hof passt zur Mauer, zu
  den Türmen und Bannern der Takeshi-Karte (graue Burg, rot-goldener Löwe).
- **Nähte:** die Fuge zwischen den Wänden bleibt der abgedunkelte Randstreifen; die Brücke überspannt sie jetzt in einem Stück. Die Naht der zwei Wandhälften liegt
  wie bisher auf dem Band (Schneeband bzw. Galerie-Laufsteg). Die Hallendecke über der Oberkante ist spaltenweise entfernt (erste Fassung ließ Dachbinder-Reste stehen).
- **Korrekturschleife:** (1) Halle-Wand neu bestellt (Kopie der alten). (2) Deckenreste über der Hallenwand entfernt. (3) Anker nach den Aufnahmen nachgemessen
  (Gipfelpunkte an die Oberkante, Kamin im Eisfall auf den Spalt). (4) Tanne des Eisfalls stand auf dem Ausdauerweg, jetzt links. (5) Canyon-Sand unter Eisfall und
  Halle ersetzt. (6) Wappenplatz lag unter dem Turm des Außentors, nach Westen gerückt; der Brunnen in die Kehre. (7) Feuerkorb stand vor einem Treppenturm und auf
  dem Pranger am Haupttor, versetzt. (8) Treppenturm entsättigt.
- **HUD:** Kamera, HUD-Bänder und Routen-Inset sind nicht angefasst; die Kulissen liegen in der Welt unter den Figuren. Im Hof steht nichts Hohes zwischen den zwei
  Bahnen (nur verkleinerte Feuerkörbe), damit keine Figur hinter einem Bau läuft.

**Nicht gelaufen:** der Abgleich in der echten App (Prod-Build auf der Kopie des Live-Abbilds, mit den Spielerkarten der App über dem Feld). Die Bilder oben zeigen die
Engine mit dem HUD der Motor-Seite. Bekannt und nicht geändert: der Turm des Außentors steht nur nördlich des Wegs (südlich des Wegs ist bis zum Kartenrand kein Platz
für einen zweiten Turm; ein Tor in Laufrichtung lieferte PixelLab nicht).

## 5. Wertung, Tests

- `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: **Fingerabdruck gleich Soll** (GESAMT `7149de1b9551`).
- Geändert sind nur `65-01` (Climbing zeichnen) und `61-04` (Takeshi Boden), beide EIGEN; `node scripts/engine-zusammensetzen.mjs --pruefen` sauber.
  Neue Daten liegen in modulweiten Tabellen, nichts an Läufer- oder Kantenobjekten.
- Vitest (`--pool=forks --maxWorkers=2`): `engine-module-konsistent`, `arena-kulissen`, `arena-kulisse`, `arena-kulisse-bit-identisch`, `climbing-canyon`,
  `climbing-route-30-11`, `takeshi-langer-kurs-30-11`, `takeshi-kurs-29-11`, `hud-system-climbing`, `claude-md-groesse` grün (98 Tests).
  `arena-kulisse-motor` startet hier nicht (sucht Chromium unter `/opt/pw-browsers/chromium-1194`, das es auf dieser Maschine nicht gibt; unabhängig von dieser Änderung).

## 6. Dateien

- Bestellen: `scripts/pixellab-kulissen-07-12.py` (ein POST je Auftrag, Protokoll vor dem POST). Zuschnitt und Herkunft: `scripts/baue-kulissen-07-12.py` (ohne Netz).
- Rohbilder und Protokoll: `data/generated/pixellab-kulissen-07-12/`.
- Kulissen: `public/sprites/kulissen/climbing-eisfall/`, `…/climbing-halle/` (`wand`, `wand_oben`, `wand_unten`, `reihe_e3` ersetzt).
- Requisiten: `public/sprites/arena/climbing/uebergang_*.png`, `public/sprites/arena/takeshi-hof/hof_*.png`.
- Herkunft: `public/sprites/kulissen/quellen.json`, `public/sprites/arena/quellen.json` (bei ersetzten Dateien steht der alte Auftrag unter `vorher`).

## 7. Offen

- Abgleich in der echten App am Live-Abbild (Spielerkarten über dem Feld).
- I-Spy (zweite Halle) und Breaking (Runde 2): eigene Runde, sobald die Engine-Arbeiten dort fertig sind.
- Halle: eigener Topp-Buzzer statt der Glocke (`halle_buzzer.png` liegt seit dem 18.11. vor, ist im Motor nicht verdrahtet).
