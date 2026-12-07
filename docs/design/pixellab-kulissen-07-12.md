# PixelLab-Kulissen 07.12.: Climbing (Eisfall, Halle, Übergänge) und Takeshi (Burghof)

Freigabe Chris, 07.12.: PixelLab ist wieder aktiv, „du bekommst hiermit schon mal die Freigabe, die Assets, Hintergründe etc. zu bauen, die du noch offen hattest“.
Abgearbeitet sind die zwei Kulissen-Posten aus `docs/design/offene-punkte-backlog.md`; I-Spy (zweite Halle) und Breaking (Runde 2) folgen später.
Keine Figuren, keine Animationen. Reine Anzeige: die Wertung ist unberührt (Abschnitt 5).

## 1. Bestellungen und Kosten

Topf dieser Runde: höchstens 1500 Generationen. **Verbraucht: 226,0** (Summe der `usage.generations` aller Aufträge; 176 in der ersten Runde, 50 für die zwei Übergangsstücke im Nachtrag, Abschnitt 2a). Guthaben vor dem ersten Auftrag 4998,41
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
| `uebergang_portal_halle`, `uebergang_portal_eis` (Nachtrag) | generate-image-v2 | 160×600 | 50 | Treffer |
| **Summe** | | | **226** | 25 Aufträge, 21 Treffer (2 mit Abstrich), 4 verworfen (52 Gen.) |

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

### 2a. Nachtrag: Naht an den Gebietsgrenzen, Buzzer

Befund der Projektleitung an `climbing-1920-122s`: am Übergang Eisfall → Halle endete der Schneeboden mitten in der Luft und die Eiswand stieß hart an die
graue Hallenwand (in der Lücke standen nur die gestreckten, abgedunkelten Randstreifen der zwei Wände). Dieselbe Bauart hatte die Grenze Canyon → Eisfall.

- **Übergangsstück je Lücke** (PixelLab, 160×600, liegt je 30 px über dem Rand beider Wände, Seitenränder weich ausgeblendet, Oberkante auf die Höhe der
  Nachbarwände geschnitten): Canyon → Eisfall geht Sandstein in Eis über; Eisfall → Halle trifft die Eiskante die Außenwand der Halle (Wellblech, Stahlrahmen,
  Fenster, Warnlampe) mit einer Schneewehe davor. Fehlt das Bild, bleibt die alte Fuge.
- **Boden:** der Wandfuß des Eisfalls (Schneewehe) läuft durchgehend von der Mitte der linken Lücke bis zur Kante der Hallenwand; der Schneeboden reicht bis
  dorthin, der Hallenboden beginnt an der Hallenwand.
- **Buzzer statt Glocke** am Gipfel der Halle (`halle_buzzer.png` und `fx-climbing-buzzer-lite` vom 18.11., bisher nicht verdrahtet); die kurze Route behält die Glocke.

Naht vorher / nachher (Engine, 1920): `naht-vorher-climbing-1920-122s.jpg` → `climbing-1920-122s.jpg` (Eisfall → Halle),
`naht-vorher-climbing-1920-046s.jpg` → `climbing-1920-046s.jpg` (links Canyon → Eisfall, rechts Eisfall → Halle). In der App: `app/app-climbing-2560-064s.jpg`.

Bilder (Leinwand der Engine, Pixeldichte der App bei 1920 bzw. 2560 Fensterbreite, k = 6, Saat 1): `pixellab-kulissen-07-12/climbing-<breite>-<s>s.jpg`.

| Zeit | zeigt |
|---|---|
| 034 s | Seilbrücke Canyon → Eisfall, Abseilstand und Seil an den Eisterrassen, Eisfall in der Totale |
| 046 s | Eisfall in der Totale: links das Übergangsstück vom Canyon, rechts die Hallen-Außenwand |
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

**Abgleich in der echten App (Nachtrag):** Prod-Build (`env -u NODE_OPTIONS OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run build`; mit dem `NODE_OPTIONS`
dieser Maschine bricht der Build ab) und Prod-Server auf einer Kopie des Live-Abbilds vom 07.12., Build und Aufnahmen unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout …`.
`scripts/kulissen-app-aufnahmen-07-12.mjs` legt Climbing bzw. Takeshi auf Spieltag 1 des Spielstands `new-game-1795092009146-liasqn` (Team Nunchuck Ninjas, derselbe Weg
wie `scripts/arena-alle-disziplinen-aufnahmen.mjs`), öffnet die Arena und nimmt bei Tempo 2× alle 12 s die ganze Seite auf, bis zum Endstand; kein Escape, kein Dev-Server.

| Lauf | Bilder | Leinwand | im Fenster | Seitenscroll | Spielerkarten über der Leinwand | Seitenfehler |
|---|---:|---|---|---|---:|---:|
| Climbing 1920×1080 (3 gegen 3) | 9 | 1899×720 | ja | nein | 8,8 % | 0 |
| Climbing 2560×1440 | 9 | 2560×970 | ja | nein | 8,3 % | 0 |
| Takeshi 1920×1080 (Vierergruppe) | 10 | 1899×720 | ja | nein | 0 % (keine Kartenspalten im Pod) | 0 |
| Takeshi 2560×1440 | 11 | 2560×970 | ja | nein | 0 % | 0 |

Gesehen (Bilder `app/app-<disziplin>-<breite>-<s>s.jpg`, Maße `app/messung.jsonl`): Die Spielerkarten liegen bei Climbing oben links und rechts über dem Bildrand; die
Regie-Kamera hält die Kletterer in der Mitte, keine Brücke, Abseilstelle oder Figur verschwindet hinter einer Karte. Kopfleiste, Duell-Leiste und Fußleiste liegen über
bzw. unter der Leinwand, das Routen-Inset unten rechts ist frei. Im Hof stehen Galerien, Feuerkörbe, Brunnen und Wappenplatz frei, die Einblender („Ausgeschieden“,
Fallen-Zeile) liegen wie bisher über der Karte. Alle drei Gebiete, beide Übergangsstücke und der Buzzer am Hallengipfel sind in der App zu sehen. Der Spielstand ist ein
Testspiel aus dem Abbild (Saison 1, Spieltag 1), nicht Chris' laufende Saison: dort stehen Climbing und Takeshi gerade nicht auf dem nächsten Spieltag.

Bekannt und nicht geändert: der Turm des Außentors steht nur nördlich des Wegs (südlich des Wegs ist bis zum Kartenrand kein Platz
für einen zweiten Turm; ein Tor in Laufrichtung lieferte PixelLab nicht).

## 5. Wertung, Tests

- `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: **Fingerabdruck gleich Soll** (GESAMT `7149de1b9551`).
- Geändert sind nur `65-01` (Climbing zeichnen) und `61-04` (Takeshi Boden), beide EIGEN; `node scripts/engine-zusammensetzen.mjs --pruefen` sauber.
  Neue Daten liegen in modulweiten Tabellen, nichts an Läufer- oder Kantenobjekten.
- Vitest (`--pool=forks --maxWorkers=2`): `engine-module-konsistent`, `arena-kulissen`, `arena-kulisse`, `arena-kulisse-bit-identisch`, `climbing-canyon`,
  `climbing-route-30-11`, `takeshi-langer-kurs-30-11`, `takeshi-kurs-29-11`, `hud-system-climbing`, `claude-md-groesse` grün (98 Tests).
  `arena-kulisse-motor` startet hier nicht (sucht Chromium unter `/opt/pw-browsers/chromium-1194`, das es auf dieser Maschine nicht gibt; unabhängig von dieser Änderung).

## 6. Dateien

- App-Abgleich: `scripts/kulissen-app-aufnahmen-07-12.mjs`; Engine-Aufnahmen: `scripts/screenshot-kulissen-07-12.mjs`.
- Bestellen: `scripts/pixellab-kulissen-07-12.py` (ein POST je Auftrag, Protokoll vor dem POST). Zuschnitt und Herkunft: `scripts/baue-kulissen-07-12.py` (ohne Netz).
- Rohbilder und Protokoll: `data/generated/pixellab-kulissen-07-12/`.
- Kulissen: `public/sprites/kulissen/climbing-eisfall/`, `…/climbing-halle/` (`wand`, `wand_oben`, `wand_unten`, `reihe_e3` ersetzt).
- Requisiten: `public/sprites/arena/climbing/uebergang_*.png`, `public/sprites/arena/takeshi-hof/hof_*.png`.
- Herkunft: `public/sprites/kulissen/quellen.json`, `public/sprites/arena/quellen.json` (bei ersetzten Dateien steht der alte Auftrag unter `vorher`).

## 7. Offen

- Abgleich an Chris' laufender Saison, sobald dort ein Spieltag mit Climbing oder Takeshi ansteht (bisher am Testspiel des Abbilds).
- I-Spy (zweite Halle) und Breaking (Runde 2): erledigt 07.12., `docs/design/kulissen-ispy-breaking-07-12.md`.
