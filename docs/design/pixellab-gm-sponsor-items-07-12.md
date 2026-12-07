# PixelLab: GM-Porträts, Sponsor-Wappen, Item-Bilder (07.12.)

Freigabe Chris, 07.12. (wörtlich in `docs/regeln/pixellab.md`, oberster Abschnitt): offene Assets, neue Bilder für Items, die GMs
und **alle** Sponsoren, mit Review. Topf dieses Auftrags: höchstens 1200 Generationen. **Verbraucht: 340** (erste Runde 291, QS-Runde 2 weitere 47, QS-Runde 3 weitere 2).

## Ergebnis in Kürze

| Gruppe | vorher | unverändert | ersetzt | neu | Bestand jetzt | Generationen |
|---|---|---|---|---|---|---|
| GM-Porträts (192×224) | 32 von 100 | 21 | 11 | 68 | 100 von 100 | 88 |
| Sponsor-Wappen (96×96) | 55 von 200 | 0 | 55 | 145 | 200 von 200 | 208 |
| Ausrüstung (64×64, 8 Familien × 4 Stufen) | 3 von 32 | 3 | 0 | 29 | 32 von 32 | 32 |
| Materialien (64×64) | 0 von 8 | – | – | 8 | 8 von 8 | 8 |
| Truhen (128×128, zu/offen) | 2 von 6 | 2 | 0 | 4 | 6 von 6 | 4 |
| **Summe** | | | | | | **340** |

Je Bild genau ein POST auf `/v2/create-image-pixflux`, `usage.generations` jeweils 1,0 (steht je Datei in der `quellen.json`),
alles unter `flock /tmp/pixellab-bestell.lock`, keine automatische Wiederholung, kein Abbruch durch Fehler. In den 291 der ersten Runde stecken
**18 bewusste Zweit- und Drittaufträge von Hand** (GM 8, Wappen 8, Items 2), jeweils mit geändertem Prompt bzw. anderer Saat; die
verworfenen Versuche stehen in der `quellen.json` unter `ersetzt` am neuen Eintrag. Guthaben vor der ersten Bestellung 5001,41,
nach der letzten der ersten Runde 4166,41, nach der QS-Runde 2 3969,41; die Kontodifferenz taugt nicht als Verbrauch, weil zugleich Kulissen und eine Figuren-Stilprobe
bestellt wurden.

## QS-Runde 2 (07.12., Entscheidungen der Projektleitung)

| Posten | Auftrag | Ergebnis | Generationen |
|---|---|---|---|
| `gm-star-chaser-01`, `-09` | bleiben | tiefer Ausschnitt ist gewünscht (`docs/regeln/pixellab.md`, „Haut, Ausschnitt, knappe Kleidung“) | 0 |
| `gm-rivalry-hawk-08` (Gnom) | einmal neu | **neue Fassung gewählt:** klar Gnom (Riesenohren, rote Knollennase, großer Kopf). Nachteil: ganze Figur statt Büste; im Team-Profil sitzt der Ausschnitt oben am Kopf | 1 |
| `gm-star-chaser-06` (Dwarf) | einmal neu | **neue Fassung gewählt:** gedrungen, Spitzohren, Knollennase, großer Bart statt „Mensch mit Sonnenbrille“ | 1 |
| `robe-standard` | einmal neu | **neue Fassung gewählt:** graublaue Magierrobe mit Kapuze und Gürteltaschen statt Bademantel; sie ist dunkel, im Stufenrahmen aber lesbar | 1 |
| 42 alte Wappen | auf Stil 2 | alle 42 neu, dazu je ein zweiter Versuch für `fiat-automobili` (winziges Auto im leeren Schild) und `hilti-befestigung` (kleiner Bohrer auf schwarzem Feld). Deckel 50, gebraucht 44. `red-stag-energy` trägt jetzt wie alle anderen keine Schrift mehr | 44 |
| **Summe** | | | **47** |

Die verworfenen Fassungen stehen in der jeweiligen `quellen.json` unter `ersetzt`, die Bilder in der git-Historie (Commit a16539ffc).
Damit sind alle 200 Wappen im selben Stil (Schild mit Nietenrand, Sinnbild im Schild, leeres Banner).

## QS-Runde 3 (07.12.)

| Posten | Auftrag | Ergebnis | Generationen |
|---|---|---|---|
| `porsche-holding` | eigenes Sinnbild | geflügeltes silbernes Lenkrad auf dunkelrotem Feld im Stil 2; das steigende schwarze Pferd auf Gold (zu nah an einem echten Markenwappen) ist raus | 1 |
| `gm-rivalry-hawk-08` (Gnom) | einmal als Büste | **Büste gewählt:** Kopf und Schultern wie die anderen GMs, große Spitzohren, rote Knollennase, großer Kopf und langer Bart bleiben; die Ganzkörper-Fassung aus Runde 2 war gnomiger überzeichnet, passte aber nicht in die Reihe und in den Ausschnitt des Team-Profils | 1 |

## Inventur

- **GMs:** 100 Profile (10 Archetypen × 10 Varianten, `lib/foundation/team-general-managers.ts`, Aussehen `data/gm-aussehen.json`).
  Vor dem Auftrag lagen 32 Porträts (die GMs der aktiven Teams vom 22.11.), 68 fehlten.
- **Sponsoren:** 200 Dachmarken (`lib/sponsor/sponsor-brand-parents.ts`). Jede Variante, jedes Angebot, jeder Vertrag, Farb-Partner
  und Sponsortermin zeigt auf eine Dachmarke (`sponsorWappenPfadFuer`: `sponsorParentBrandId`, dann `sponsorBrandId` vor dem
  Doppelpunkt, zuletzt der Name); es gibt keine zweite Bildsorte für Ärmel- oder Disziplin-Sponsoren. Vor dem Auftrag 55 Wappen, 145 fehlten.
- **Items:** Ausrüstung 8 Familien × 4 Stufen = 32 Bilder, davon lagen 3 (Icon-Probe 22.11.), der Rest waren Linien-Glyphen im Code.
  Materialien (8) waren zwei Buchstaben im Kreis. Truhen: die Seite zeichnete alle drei als SVG aus dem Mockup; als PixelLab-Bild
  lag nur die Eisentruhe (zu/offen). Die übrigen Icon-Ordner (`public/sprites/icons/…`: Gebäude, Kabine, Postfach, Awards,
  Formkarten, Verpflegung) sind schon vollständig PixelLab.

## Review-Maßstab

GM: rassengerecht (Chris 22.11., #1700), Geschlecht wie im Datensatz, Büste statt Ganzkörper, Büro-Hintergrund wie die anderen, kein
echtes Markenzeichen und keine Schrift auf der Kleidung. Wappen: Schild mit Metallrand, Sinnbild im Schild, leeres Banner, keine
Schrift, kein kopiertes Logo, in klein lesbar. Jedes Bild wurde in Kontaktbögen bei 1- bis 3-facher Größe angesehen.

Zwei Lehren stecken jetzt in den Skripten:
- **Schwache Rassen** (Dwarf, Voidborn, Mutant, Tauren, Gnom) kamen als „Mensch im Kostüm“. `scripts/pixellab-gm-portraets.py` stellt
  deshalb einen Rassen-Vorsatz vor den Prompt (`RASSE_VORSATZ`), dazu Einzel-Vorsätze (`GM_VORSATZ`) und für Trainingsjacken
  „ohne Markenzeichen“. Trefferquote der 68 neuen: 64 im ersten Versuch.
- **Wappen-Stil 2:** beim Stil vom 22.11. kam etwa jedes vierte Wappen ohne Schild. `scripts/pixellab-sponsor-wappen.py` nennt
  den Schild jetzt zuerst und das Sinnbild „inside the shield“ (`STIL2_VORN/HINTEN`). Trefferquote der 145 neuen: 141 im ersten Versuch;
  alle 13 Ersatz-Wappen im ersten Versuch. Schuhe ziehen Markenzeichen an (zwei Laufschuh-Wappen kamen mit fremden Streifen bzw.
  Buchstaben); ein Wappen bekam deshalb ein anderes Sinnbild (Stoppuhr über Laufbahn).

## Review-Liste

### GMs (100)

| GM | Name | Rasse | Stand | Warum |
|---|---|---|---|---|
| bargain-hunter-01 | Odile Marwick | Human w | ok (22.11.) |  |
| bargain-hunter-02 | Grask Dunmar | Orc m | neu |  |
| bargain-hunter-03 | Veshka Mirewood | Mutant w | neu |  |
| bargain-hunter-04 | Aerendil Thorne | Elf m | neu |  |
| bargain-hunter-05 | Sisska Dornscale | Lizard w | neu |  |
| bargain-hunter-06 | Pip Ratchetwick | Gnom m | ok (22.11.) |  |
| bargain-hunter-07 | Zhaela Quor | Alien w | ok (22.11.) |  |
| bargain-hunter-08 | Bramwell Oakenhusk | Plant m | neu |  |
| bargain-hunter-09 | Brasilda Tickwell | Construct w | ok (22.11.) |  |
| bargain-hunter-10 | Dorn Ironledger | Dwarf m | neu |  |
| culture-keeper-01 | Hazel Hearthbottom | Gnom w | ok (22.11.) |  |
| culture-keeper-02 | Ooru Kell | Alien m | ok (22.11.) |  |
| culture-keeper-03 | Willowyn Mossheart | Plant w | neu |  |
| culture-keeper-04 | Basil Copperhand | Construct m | neu |  |
| culture-keeper-05 | Hilda Longhall | Dwarf w | ersetzt | alt: Menschenfrau, kein Dwarf; neu: gedrungen, Spitzohren |
| culture-keeper-06 | Mogwick Stewpot | Goblin m | neu |  |
| culture-keeper-07 | Evangeline Haloway | Divine w | neu |  |
| culture-keeper-08 | Brannoch Fieldhoof | Tauren m | neu |  |
| culture-keeper-09 | Lilitha Embergrace | Demon w | ok (22.11.) |  |
| culture-keeper-10 | Corrin Brinewater | Aqua m | neu |  |
| depth-spammer-01 | Umbrielle Vael | Voidborn w | ok (22.11.) |  |
| depth-spammer-02 | Bjarn Thickfur | Animal (brown bear) m | neu |  |
| depth-spammer-03 | Ignatha Scalecrest | Dragon w | ok (22.11.) |  |
| depth-spammer-04 | Cormac Ellerby | Human m | neu |  |
| depth-spammer-05 | Brogha Ironhide | Orc w | ok (22.11.) |  |
| depth-spammer-06 | Skrelm Blightcoil | Mutant m | neu |  |
| depth-spammer-07 | Liriel Moonwhisper | Elf w | neu (2. Versuch) | 1. Versuch mit dickem schwarzem Bildrahmen |
| depth-spammer-08 | Ketzal Dryscale | Lizard m | neu |  |
| depth-spammer-09 | Tilda Pennywhistle | Gnom w | neu |  |
| depth-spammer-10 | Qorvax Illum | Alien m | neu |  |
| elite-curator-01 | Aurelia Prismcore | Construct w | neu |  |
| elite-curator-02 | Gimrik Deepvault | Dwarf m | neu |  |
| elite-curator-03 | Vixa Silvertooth | Goblin w | neu |  |
| elite-curator-04 | Lucien Halcyon | Divine m | neu |  |
| elite-curator-05 | Magra Stormhoof | Tauren w | neu |  |
| elite-curator-06 | Belphor Vance | Demon m | neu |  |
| elite-curator-07 | Maris Coralsong | Aqua w | neu |  |
| elite-curator-08 | Vorax Nihil | Voidborn m | ersetzt | alt: grauer Mensch im Smoking, kein Voidborn; neu: Rauchkopf mit Leuchtaugen |
| elite-curator-09 | Shadra Nightpaw | Animal (black panther) w | neu |  |
| elite-curator-10 | Vermithrax Auric | Dragon m | neu |  |
| facility-architect-01 | Karga Stoneforge | Orc w | neu |  |
| facility-architect-02 | Mugrim Lumpbrick | Mutant m | neu |  |
| facility-architect-03 | Elowen Silverbrook | Elf w | neu |  |
| facility-architect-04 | Tezcan Sunbrick | Lizard m | neu |  |
| facility-architect-05 | Nettle Cogwhistle | Gnom w | neu (2. Versuch) | 1. Versuch Kindergesicht im Comic-Stil, fiel aus der Reihe |
| facility-architect-06 | Yurex Domeline | Alien m | neu |  |
| facility-architect-07 | Fernella Rootwright | Plant w | neu |  |
| facility-architect-08 | Corvin Steelbeam | Construct m | neu |  |
| facility-architect-09 | Brunhild Anvilhelm | Dwarf w | ersetzt | alt: Menschenfrau, kein Dwarf; neu: gedrungen, Spitzohren |
| facility-architect-10 | Grizzik Scrapwright | Goblin m | neu |  |
| risk-gambler-01 | Vaska Longhorn | Tauren w | neu |  |
| risk-gambler-02 | Franky | Demon m | neu |  |
| risk-gambler-03 | Lorelei Undertow | Aqua w | ok (22.11.) |  |
| risk-gambler-04 | Cassius Umbral | Voidborn m | neu |  |
| risk-gambler-05 | Corvina Blackwing | Animal (raven bird) w | ersetzt | alt: Fuchs statt Rabe (Corvina Blackwing); 1. Neuversuch Menschenfrau, 2. Neuversuch Rabenkopf |
| risk-gambler-06 | Pyrrhus Cindermaw | Dragon m | neu |  |
| risk-gambler-07 | Rosalind Fairweather | Human w | ok (22.11.) |  |
| risk-gambler-08 | Mogrul Redtusk | Orc m | ok (22.11.) |  |
| risk-gambler-09 | Mawra Threefold | Mutant w | ersetzt | alt: Menschenfrau mit Schminkflecken, kein Mutant; neu: violette Mutantenhaut |
| risk-gambler-10 | Thalion Ravenwood | Elf m | neu |  |
| rivalry-hawk-01 | Aquila Sharpwing | Animal (hawk bird) w | ok (22.11.) |  |
| rivalry-hawk-02 | Karnath Wrathscale | Dragon m | neu |  |
| rivalry-hawk-03 | Isolde Grimshaw | Human w | ersetzt | alt: alter Mann mit Schnauzbart statt Frau (Isolde); neu: alte Frau mit Dutt |
| rivalry-hawk-04 | Drogash Skullsplitter | Orc m | ok (22.11.) |  |
| rivalry-hawk-05 | Hexa Gnarlbone | Mutant w | neu |  |
| rivalry-hawk-06 | Caladrel Nightbloom | Elf m | ok (22.11.) |  |
| rivalry-hawk-07 | Vissra Bladetail | Lizard w | neu |  |
| rivalry-hawk-08 | Rufus Spitegear | Gnom m | neu (2. Versuch) | QS-Runde 2: las sich als kleiner bärtiger Mensch, neu klar Gnom, aber ganze Figur; QS-Runde 3: als Büste nachbestellt, Büste gewählt |
| rivalry-hawk-09 | Kaelith Zorn | Alien w | neu |  |
| rivalry-hawk-10 | Thornley Barbwood | Plant m | neu |  |
| star-chaser-01 | Ssaryn Gleamback | Lizard w | neu |  |
| star-chaser-02 | Fizzwick Brightcap | Gnom m | ersetzt | alt: Ganzkörper-Figur im Chibi-Stil statt Büste; neu: Büste |
| star-chaser-03 | Xelithra Vaun | Alien w | neu |  |
| star-chaser-04 | Thistle Greenbough | Plant m | neu |  |
| star-chaser-05 | Gildenia Brightplate | Construct w | neu |  |
| star-chaser-06 | Thrain Gildhammer | Dwarf m | ersetzt | QS-Runde 2: las sich als bärtiger Mensch; neu gedrungen mit Spitzohren und Knollennase; neue Fassung gewählt |
| star-chaser-07 | Snikka Glitterfingers | Goblin w | ok (22.11.) |  |
| star-chaser-08 | Solarion Dawnbringer | Divine m | ok (22.11.) |  |
| star-chaser-09 | Hyrra Redhorn | Tauren w | ok (22.11.) |  |
| star-chaser-10 | Valdrek Ashmantle | Demon m | neu |  |
| systems-tinkerer-01 | Chris | Dwarf w | neu |  |
| systems-tinkerer-02 | Fizzgit Sparkwrench | Goblin m | neu |  |
| systems-tinkerer-03 | Ophaniel Lattice | Divine w | neu |  |
| systems-tinkerer-04 | Bovar Tallyhorn | Tauren m | ersetzt | alt: Menschengesicht mit Hörnern, kein Tauren; neu: Stierkopf |
| systems-tinkerer-05 | Zylphia Brandmark | Demon w | neu |  |
| systems-tinkerer-06 | Pelagos Currentwright | Aqua m | neu |  |
| systems-tinkerer-07 | Vesperia Nox | Voidborn w | ersetzt | alt: Mensch mit lila Haaren; 1. Neuversuch ebenso, 2. Neuversuch Schattenfigur mit Leuchtaugen |
| systems-tinkerer-08 | Bandit Nimblepaw | Animal (raccoon) m | neu |  |
| systems-tinkerer-09 | Aurelith Coilwing | Dragon w | neu |  |
| systems-tinkerer-10 | Ignatius Brassfield | Human m | neu (2. Versuch) | 1. Versuch junger Mann statt „alt, hager“ |
| talent-builder-01 | Seraphine Lumen | Divine w | neu |  |
| talent-builder-02 | Torgan Hornwind | Tauren m | neu |  |
| talent-builder-03 | Morvessa Cinder | Demon w | ok (22.11.) |  |
| talent-builder-04 | Nerek Tidewhisper | Aqua m | neu |  |
| talent-builder-05 | Nyxara Hollow | Voidborn w | neu |  |
| talent-builder-06 | Fenris Greymantle | Animal (grey wolf) m | ok (22.11.) |  |
| talent-builder-07 | Drakessa Emberwing | Dragon w | neu |  |
| talent-builder-08 | Aldric Penhallow | Human m | neu (2. Versuch) | 1. Versuch mit Kauderwelsch-Schriftzug auf der Jacke |
| talent-builder-09 | Uzgha Bonecrest | Orc w | neu |  |
| talent-builder-10 | Gorlub Twistmaw | Mutant m | ersetzt | alt: Mensch mit lila Flecken; 1. Neuversuch mit echtem Markenzeichen auf der Jacke, 2. Neuversuch sauber |

Summe GMs: 21 unverändert, 11 ersetzt, 68 neu; **88 Generationen**.

### Sponsoren (200)


| Marke | Spielname | Stand | Warum |
|---|---|---|---|
| adidas-sport | Adivas Sport Performance | neu |  |
| adobe-creative | Abode Creative | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| aldi-nordpack | Alldi Nordpack | neu |  |
| allianz-versicherung | Alleanz Versicherung | neu |  |
| alphasearch-global | Alphasearch Global | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| amd-semiconductor | AMB Semiconductor | neu |  |
| american-express | Americano Express | neu |  |
| apple-core | Apfelkern Technology | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| asics-running | Asyx Running | neu (2. Versuch) |  |
| audi-sport | Audix Sport Partner | neu (2. Versuch) |  |
| axel-springer | Axel Sprenger Media | neu |  |
| barclays-bank | Barkley's Bank | neu |  |
| basf-chemie | BASK Chemie Partner | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| bauhaus-arena | Bauhütte Arena | neu |  |
| bayer-pharma | Baier Pharma Labs | neu |  |
| beiersdorf-nivea | Beiersburg Nivella | neu |  |
| bertelsmann-content | Bertelsmeier Content | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| bmw-motoren | BMV Motoren | neu |  |
| bosch-hausgeraete | Bosko Hausgeräte | neu |  |
| brose-fahrzeugteile | Brosse Fahrzeugteile | neu |  |
| canon-imaging | Kanon Imaging | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| carlsberg-brewery | Karlsbrau Brewery | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| carrefour-retail | Carrefort Retail | neu |  |
| chrysler-motors | Kreisler Motors | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| cisco-networking | Cisko Networking | neu |  |
| cola-classic | Koka-Kolla Beverages | neu |  |
| commerzbank-sport | Kommerzbank Sport | neu |  |
| conrad-elektronik | Konradin Elektronik | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| continental-reifen | Kontinent Reifen | neu |  |
| converse-classics | Conversa Classics | neu |  |
| costco-wholesale | Costko Wholesale | neu |  |
| dachser-logistik | Dachsbau Logistik | neu |  |
| danone-dairy | Danona Dairy | neu |  |
| db-schenker-fracht | TB Schenkel Fracht | neu |  |
| decathlon-sport | Dekathlon Sport | neu |  |
| deichmann-schuhe | Deichmeier Schuhe | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| dekra-pruef | Dekrax Prüfstelle | neu |  |
| dell-technologies | Dahl Technologies | neu |  |
| deutsche-bahn | Teutonia Bahn Mobilität | neu |  |
| deutsche-bank | Teutonia Bank Partner | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| dhl-logistik | DXL Logistik | neu |  |
| dm-drogeriemarkt | dn Drogeriemarkt | neu |  |
| douglas-beauty | Dougall Beauty | ersetzt | alt: Flakon ohne Schild |
| dr-oetker | Dr. Oedeker Gastronomie | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| dws-investments | DVS Investments | neu |  |
| edeka-frischemarkt | Edeko Frischemarkt | neu |  |
| emirates-airlines | Emiratos Airlines | neu |  |
| enbw-strom | EnWB Strom | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| eon-energie | E.ONN Energie | neu |  |
| ergo-versicherung | Ergono Versicherung | neu |  |
| eurowings-connect | Euroschwingen Connect | neu |  |
| evonik-materials | Evonix Materials | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| fedex-express | Fedox Express | neu |  |
| ferrari-corse | Ferrali Corse | ersetzt | alt: Raute statt Schild, kein Banner |
| ferrero-suesswaren | Ferrara Süßwaren | neu |  |
| fiat-automobili | Fiato Automobili | ersetzt | QS-Runde 2: auf Stil 2 gezogen (2 Versuche: erst winziges Auto im leeren Schild) |
| fischer-duebelwerke | Fischler Dübelwerke | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| flixnet-media | Flixnet Media | neu |  |
| ford-motor-company | Fjord Motor Company | neu |  |
| fressnapf-tierbedarf | Fresstrog Tierbedarf | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| galeria-kaufhof | Galeria Kaufhalle | neu |  |
| general-motors | Generic Motors | ersetzt | alt: leerer Schild im Schild, kein Sinnbild |
| golden-arches | Mac Dougall's Restaurants | neu |  |
| goodyear-tires | Goodyard Tires | neu |  |
| gucci-luxury | Gucchi Luxury | neu (2. Versuch) |  |
| guinness-stout | Guinnis Stout | neu |  |
| hagebau-united | Hagelbau United | neu |  |
| hannover-rueck | Hannober Rück | ersetzt | alt: einfarbig, Schirm als Schildform |
| haribo-suesswaren | Harimbo Süßwaren | neu |  |
| harley-davidson | Harly-Davison | neu |  |
| heineken-brewery | Heinicken Brewery | neu |  |
| hella-fahrzeuglicht | Hellix Fahrzeuglicht | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| henkel-waschmittel | Henkelmann Waschmittel | neu |  |
| hermes-paket | Hermos Paket | ersetzt | alt: nur Flügel, kein Paket, kein Schild |
| hilti-befestigung | Hilto Befestigung | ersetzt | QS-Runde 2: auf Stil 2 gezogen (2 Versuche: erst kleiner Bohrer auf schwarzem Feld) |
| hm-fashion | H&N Fashion | neu |  |
| honda-engineering | Hanta Engineering | neu |  |
| hornbach-co | Hornberg & Co | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| hp-hardware | HQ Hardware | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| hsbc-banking | HSBK Banking | neu |  |
| huawei-networks | Huwai Networks | neu |  |
| hugo-boss | Hugo Bosser Premium | neu |  |
| hyundai-motor-group | Hyondai Motor Group | neu |  |
| ibm-watson | IBN Wattson Tech | neu |  |
| ikea-home | IKEO Home Arena | neu |  |
| infineon-chips | Infinitron Chips | ersetzt | alt: eckiger Rahmen statt Schild |
| intel-processors | Inteil Processors | neu |  |
| jaguar-land-rover | Jagwar Land Roamer | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| johnson-health | Jackson & Jackson Health | neu |  |
| jpmorgan-chase | JPMorgen Chaser | neu |  |
| kaufland-gruppe | Kaufwald Gruppe | neu |  |
| kelloggs-cereals | Kellock's Cereals | neu |  |
| kia-motors | Kiya Motors | neu |  |
| knorr-bremssysteme | Knarr Bremssysteme | neu |  |
| kuehne-nagel-fracht | Kühle & Nagel Fracht | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| kuka-automation | Kuxa Automation | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| lamborghini-automobili | Lambargini Automobili | neu |  |
| leica-kamera | Leiko Kamera | ersetzt | alt: kein Schild |
| lenovo-computing | Lenavo Computing | neu |  |
| levis-jeans | Levvi's Jeans | neu |  |
| lg-electronics | LJ Electronics | neu |  |
| lidl-plus | Liedl Plus | neu |  |
| linde-gases | Lindau Gases | neu |  |
| lindt-schokolade | Lindtz Schokolade | neu |  |
| loreal-cosmetics | LaRoyal Cosmetics | ersetzt | alt: kein Schild |
| lufthansa-sky | Luftbansa Sky Partner | neu |  |
| mahle-motoren | Mahlke Motoren | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| man-truck | MÄN Truck & Bus | neu |  |
| mars-confectionery | Mors Confectionery | neu |  |
| mastercard-payments | Meistercard Payments | neu |  |
| mazda-motor | Mazdi Motor | neu |  |
| mediamarkt-saturn | Medienmarkt Jupiter | neu |  |
| mercedes-mobilitaet | Mercator-Bänz Mobilität | neu |  |
| metaworld-social | Metaworld Social | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| metro-grosshandel | Metra Großhandel | neu |  |
| michelin-reifen | Mitchelin Reifen | neu |  |
| microsoft-dynamics | Mikroweich Dynamics | neu |  |
| miele-hausgeraete | Miela Hausgeräte | ersetzt | alt: Waschmaschine ohne Schild |
| montblanc-writing | Montblanko Writing | ersetzt | alt: Feder las sich als Schwert |
| muenchener-rueck | Münchhausen Rück | neu |  |
| nestle-nutrition | Nestel Nutrition | neu |  |
| netto-markendiscount | Nettio Markendiscount | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| new-balance-running | Neu Balanz Running | neu (2. Versuch) |  |
| nike-just-do-it | Nikay Sportswear | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| nike-just-win | Nyke Just Win | neu |  |
| nissan-motor | Nissen Motor | neu |  |
| nvidia-graphics | Envidia Graphics | neu |  |
| o2-telefonica | Oh2 Telefonika | neu |  |
| obi-baumarkt | Oberbau Baumarkt | neu |  |
| opel-motors | Opelt Motors | neu |  |
| oracle-enterprise | Orakel Enterprise | neu |  |
| otto-versand | Ottokar Versand | neu |  |
| panasonic-systems | Panasonik Systems | neu |  |
| paypal-payments | PayPol Payments | neu |  |
| penny-markt | Pfennig Markt | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| pepsico-beverages | PapsiCo Beverages | neu |  |
| peugeot-automobiles | Peujot Automobiles | neu |  |
| pfizer-pharma | Pfeifer Pharma | neu |  |
| philips-healthtech | Filipps Healthtech | neu |  |
| pirelli-tyres | Pirelo Tyres | neu |  |
| porsche-holding | Porschen Holding | ersetzt | QS-Runde 2: auf Stil 2 gezogen; QS-Runde 3: eigenes Sinnbild (geflügeltes Lenkrad) statt steigendem Pferd |
| procter-gamble | Prokter & Gambel | neu |  |
| prosieben-media | ProAcht Media | ersetzt | alt: Fernseher ohne Schild |
| puma-athletica | Pumao Athletica | neu |  |
| qatar-sky | Qatara Sky Airways | neu |  |
| rainforest-commerce | Rainforest Commerce | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| recaro-sitze | Rekaro Sitze | neu |  |
| red-stag-energy | Red Stag Energy | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| reebok-athletics | Reebuk Athletics | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| renault-mobility | Renolt Mobility | ersetzt | alt: farblose graue Raute |
| rewe-united | Rewo United | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| ritter-sport | Ritterburg Sport | neu |  |
| rolex-timepieces | Rolux Timepieces | neu |  |
| rossmann-drogerie | Rossmeier Drogerie | neu |  |
| rtl-deutschland | RTK Deutschland | neu |  |
| rwe-power-partner | RVE Power Partner | neu |  |
| salesforce-crm | Salesforge CRM | neu |  |
| samsung-electronics | Samsang Electronics | neu |  |
| santander-bank-partner | Santandor Bank Partner | neu |  |
| sap-business | SOP Business Cloud | neu |  |
| schaeffler-antrieb | Schäffner Antrieb | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| sennheiser-audio | Sennhauser Audio | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| shell-energy | Muschel Energy | neu |  |
| siemenswerk | Simmenswerk AG | neu |  |
| skoda-auto | Skodra Auto | neu |  |
| sky-deutschland-sport | Himmel Deutschland Sport | neu |  |
| sony-entertainment | Sonnie Entertainment | neu |  |
| sparkassen-allianz | Sparkasten Allianz | neu |  |
| starbucks-coffee | Sternbucks Coffee Co | neu |  |
| stihl-motorgeraete | Stiehl Motorgeräte | neu |  |
| talanx-gruppe | Talanix Gruppe | neu |  |
| tchibo-kaffee | Tschimbo Kaffee | neu |  |
| telekom-mobil | Telecom Teutonia Mobil | neu |  |
| teslara-motors | Teslara Motors | neu |  |
| thyssen-stahl | Thürsen Stahl | neu |  |
| toom-werkstadt | Tumm Werkstatt | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| total-energies | Totalis Energies | neu |  |
| toyota-way | Toyato Way Mobility | ersetzt | alt: kein Schild, nur Rahmen |
| trumpf-lasertechnik | Trumpfel Lasertechnik | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| ubs-wealth | UBX Wealth | neu |  |
| under-armour-gear | Unter Amour Gear | neu |  |
| unilever-brands | Unilover Brands | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| uniper-finance | Unipor Energy Finance | neu |  |
| uniqlo-basics | Uniklo Basics | neu |  |
| ups-brown | UPZ Braun Logistics | neu |  |
| viessmann-waerme | Wiessmann Wärmesysteme | neu |  |
| visa-worldwide | Visum Worldwide | neu |  |
| vodafone-arena | Wodaphone Arena Partner | neu |  |
| volkswagen-gruppe | Völkerwagen Gruppe | neu |  |
| volvo-safety | Volvox Safety Motor | neu |  |
| walmart-stores | Walmarkt Stores | neu |  |
| wdr-sport | WRD Sportpartner | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| webasto-comfort | Webasco Comfort | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| wuerth-handwerk | Würtz Handwerk | neu |  |
| xiaomi-mobile | Xiaomu Mobile | neu |  |
| zalando-fashion | Zalendo Fashion | ersetzt | QS-Runde 2: auf Stil 2 gezogen |
| zara-fashion | Zora Fashion | neu |  |
| zeiss-optik | Zeuss Optik | neu |  |
| zf-getriebe | ZG Getriebe | neu |  |
| zurich-insurance | Zürick Insurance | neu |  |

Summe Sponsoren: 0 unverändert, 55 ersetzt, 145 neu; **208 Generationen**.

Zweit- und Drittaufträge unter den neuen Wappen: `audi-sport` (Kauderwelsch-Schrift im Schild), `asics-running` (zweimal Schuh mit
fremdem Markenzeichen, dann anderes Sinnbild), `gucci-luxury` (Streifen zu nah am Vorbild, jetzt schlichte Ledertasche),
`new-balance-running` (zu klein und dunkel).

### Items

| Posten | Bilder | Generationen | Anmerkung |
|---|---|---|---|
| Ausrüstung, 29 fehlende Stufen | 29 | 32 | Zweitaufträge: `plattenpanzer-standard` (flache Platte statt Brustpanzer), `robe-standard` (erst blasses graues Gespenst, dann Bademantel, in QS-Runde 2 Magierrobe) |
| Materialien | 8 | 8 | Seil, Eisen, Feder, Linse, Rauchkraut, Kristall, Banner, Leder |
| Truhen Holz und Gold, je zu/offen | 4 | 4 | passend zur Eisentruhe vom 22.11. |

Stufen sind an der Farbe zu lesen wie in der App: Standard grau/braun, Selten blau, Episch violett, Legendär gold mit eigenem Motiv.

## Kontaktbögen

Alle 100 GM-Porträts (alphabetisch nach gmId):

![GM 1](pixellab-gm-sponsor-items-07-12/gm-alle-1.png)
![GM 2](pixellab-gm-sponsor-items-07-12/gm-alle-2.png)

Alle 200 Wappen:

![Wappen 1](pixellab-gm-sponsor-items-07-12/sponsoren-alle-1.png)
![Wappen 2](pixellab-gm-sponsor-items-07-12/sponsoren-alle-2.png)

Ausrüstung und Materialien, Truhen:

![Ausrüstung](pixellab-gm-sponsor-items-07-12/ausruestung-1.png)
![Truhen](pixellab-gm-sponsor-items-07-12/truhen-1.png)

## Einbau

- **Wappen:** `lib/sponsor/sponsor-wappen.ts` kennt jetzt alle 200 Dachmarken; Sponsorenseite, Finanzen, Postfach, Liga-Rechnung
  und Angebotskarten (`SponsorWappen`) zeigen damit überall das Wappen statt des Monogramms. `tests/sponsor-wappen.test.ts` prüft
  Datei, Herkunftseintrag und Liste gegeneinander und dass jede Katalogmarke ein Wappen hat.
- **GM-Porträts:** waren bisher nur in der Galerie `public/mockups/gm-galerie-22-11.html` zu sehen, in der App nirgends. Neu:
  Team-Profil, Karte „Führung“ zeigt das Porträt statt des Kreises „GM“ (`gmPortraetPfadNachName`, eigenes und fremde Teams,
  kein fester Team- oder Benutzerbezug). `data/gm-aussehen.json` führt alle 100 als `bestellt`.
- **Ausrüstung:** `iconBildPfad` liefert für alle 32 Familie-Stufe-Paare ein Bild (Katalog, Lager, Kaderzeile, Einsatzliste, Funde);
  Materialien über `materialBildPfad` (Lagerzeile, Fund); Truhen über `truheBildPfad` (`TruheBild` in „Ruhm & Truhen“: Shop-Karten
  und Gutscheine, das SVG des Mockups ist raus). Neuer Wächter `tests/ausruestung-bilder.test.ts`.
- Reine Anzeige, keine Wertung berührt.

## Sichtprüfung

Produktions-Build auf einer Kopie des Live-Abbilds (`origin/live-save`, Stand 07.12. 08:50 UTC, `PRAGMA quick_check` ok),
Spielstand `new-game-1795114260527-nzr0z9`, Team Death Peaches, 1920×1080, mit `scripts/seiten-waechter.mjs` unter
`flock /tmp/oly-aufnahme.lock`. Angesehen:

| Seite | Befund |
|---|---|
| Team, Reiter Profil | GM-Porträt sitzt in der Karte „Führung“, nichts verschoben, kein Fund des Wächters ![Team-Profil](pixellab-gm-sponsor-items-07-12/app-team-profil-1920.png) |
| Ausrüstung, Ruhm & Truhen | Holz-, Eisen-, Goldtruhe als Bild in Shop und Gutscheinen, kein Fund ![Truhen](pixellab-gm-sponsor-items-07-12/app-ausruestung-truhen-1920.png) |
| Ausrüstung, Katalog | alle 32 Bilder im Stufenrahmen, kein Fund ![Katalog](pixellab-gm-sponsor-items-07-12/app-ausruestung-katalog-1920.png) |
| Sponsoren | Wappen am laufenden Vertrag, keine 404 mehr (im ersten Lauf vor Ende der Serie sechs 404 für noch fehlende Wappen, im zweiten keine); der Seitenscroll der alten Sponsorenseite ist ein Altbefund (Seiten-Wächter 06.12.) ![Sponsoren](pixellab-gm-sponsor-items-07-12/app-sponsoren-1920.png) |

Nicht im Bild geprüft: Lagerzeile mit Material und der Fund-Dialog (Chris' Lager ist im Abbild leer), 2560×1440 und 1710×1112.

## Offene Punkte

1. **GM-Porträts an weiteren Stellen** (Tabelle/Liga, Postfach, Transfer-Einschätzung, Budgetgespräch): bisher nur Team-Profil.
   Das ist Seitenbau, kein Bildauftrag; Vorschlag aus `docs/design/gm-portraets-22-11.md` Frage 4 steht noch.
2. Geschmacksfragen, Stil-1-Wappen, `porsche-holding` und die Gnom-Büste sind mit den QS-Runden 2 und 3 erledigt (Abschnitte oben).
3. **`target_palette`** (neue API-Funktion für einheitliche Farben) wurde nicht benutzt: Wappen sollen je Marke eigene Farben tragen,
   die Item-Stufen eigene Stufenfarben.
4. Signatur-Teile (Fund-Kategorie `signatur` der Goldtruhe) wurden nicht untersucht; ob sie ein eigenes Bild brauchen, ist offen.
