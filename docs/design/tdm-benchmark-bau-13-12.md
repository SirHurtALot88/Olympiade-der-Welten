# TDM-Benchmark: Bau-Stand je Schritt (13.12.)

Konzept: `konzept-tdm-benchmark.md` (Abschnitte 2, 6, 7). Dieses Dokument führt den Stand je Bauschritt P1 bis P11 und wächst mit jedem Schritt. Neue Schritte stehen unten.

## P1: Ereignisstrom mit Wichtigkeit und Etiketten (Stand 13.12.)

**Was P1 tut.** Jedes TDM-Ereignis (`takte[].ereignisse` aus `tdmSchlagwechsel()`, `arena-engine/82-02`) bekommt eine **Wichtigkeit von 1 bis 10** und **Etiketten** (Wörter). Spätere Schritte (Regie P5, Kommentar, Tabelle P6) lesen denselben Strom. **Eine einzige Quelle:** `tdmEreignisInfo(e)` gibt `{wichtigkeit, etiketten}` zurück, oder `null`, wenn der Stempel aus ist oder der Typ unbekannt ist. Das Spiel selbst (Wertung, Würfe, Reihenfolge der Berechnung) bleibt unverändert.

**Wo die Angabe liegt.** Nicht am Ereignisobjekt, sondern in einer `WeakMap` (`TDM_EREIGNIS_INFO`). Grund: Der Fingerabdruck der Wertung hasht `takte[].ereignisse` mit (`JSON.stringify` über das ganze Gefecht). Ein neues Feld am Objekt würde ihn bewegen. Die WeakMap ist für `JSON.stringify` unsichtbar. Die Angaben werden NACH dem Takt aus Ereignis und Zwischenstand abgeleitet; es gibt keinen neuen Würfelaufruf (`mdffaZufall`) und keine neue Reihenfolge. Fehlt ein Eintrag (zum Beispiel bei einer Kopie des Ereignisses), gilt die Grundstufe des Typs; die Wende-Stufe 9 gibt es nur am Original.

**Stempel.** `seasonState.arenaKern` (`lib/resolve/arena-kern.ts`, `arenaKernAktivFuer(gameState, matchdayId)`), Rückweg `OLY_ARENA_KERN=alt` (auch `aus`, `0`, `false`), Notbremse `aus-sofort` / `alt-sofort` (wirkt wie `alt`; weil nichts gewertet wird, gibt es keinen Unterschied zur Wirkung ab dem nächsten Spieltag). Neues Spiel ab Saison 1; laufender Spielstand erst ab dem nächsten Saisonwechsel; gebuchte Spieltage behalten ihre Regel. Der Stempel ist der **Sammelstempel der Kern-Bausteine**: P2 bis P6 und P8 hängen sich an denselben Stempel. Er wird in jedem Spielmodus gestempelt (wie `gastRueckfall`), weil der Umschlag ihn in jedem Modus liest.

**Weg in den Motor.** Wie bei `gastRueckfall`: Umschlag `formatByDisciplineId.arenaKern`, **nur der Rückweg `"alt"` reist mit** (nur für TDM, Mini-DM, Battlefield und `"alle"`); ohne Feld rechnet der Motor „neu“. Damit bleibt der Umschlag unter der neuen Regel Zeichen für Zeichen der alte. Messhebel `window.__arena.arenaKern("alt"|"neu"|null)`. Der **Eingabe-Hash des Vorlaufs** (`lib/battle/arena-eingabe-hash.ts`) bekommt das Feld bewusst **nicht**: Der Stempel ändert kein Ergebnis, der Hash beschreibt aber nur die Eingaben, die das Ergebnis bestimmen. So bricht kein Vorlauf, der vor dem Ausrollen berechnet und danach gebucht wird. Das ist eine Abweichung von der Checkliste des Regel-Werkzeugs (dort steht „Eintrag im Eingabe-Hash“) und gehört zu dieser Regel, weil sie reine Anzeige ist. Schritte, die später Ergebnisse ändern (P8), tragen sich in den Hash ein.

### Tabelle der Wichtigkeit (Startwerte, alles fürs End-Balancing)

| Ereignis | Wichtigkeit | Etiketten |
|---|---|---|
| `anlauf` (läuft an, schlägt noch nicht) | 1 | `anlauf` |
| `daneben` (Schlag verfehlt) | 1 | `daneben` |
| `treffer` | 3 | `treffer` |
| `schwachstelle` (Treffer auf einen Angeschlagenen) | 4 | `schwachstelle` |
| `atem` (einmaliger letzter Atem, Determination) | 7 | `atem`, `letzter-atem` |
| `ko` | 8 | `ko` |
| `ko`, das die Führung dreht | 9 | `ko`, `comeback` |
| `ko`, mit dem der letzte Stehende einer Seite fällt | 9 | `ko`, `letzter-gegner` |
| `seite-raus` (eine Seite hat keinen Stehenden mehr) | 10 | `seite-raus` |

Regeln dazu:

- **„Dreht die Führung“ (`comeback`):** Die Seite des Schützen lag im K.o.-Stand des Gefechts mit einem K.o. hinten und gleicht mit genau diesem K.o. aus (1:2 zu 2:2). Ein K.o., das nur von 0:2 auf 1:2 verkürzt, ist noch kein `comeback`. Das erste K.o. eines Gefechts (0:0 zu 1:0) auch nicht: Dort wurde nichts gedreht.
- **„Letzter Gegner“:** Das K.o., mit dem eine Seite ausscheidet. Es wird erst nach dem Takt bestimmt (weil in einem Takt mehrere Kämpfer gleichzeitig fallen und der letzte Atem einen Fall noch verhindern kann). Gewählt wird das zuletzt gebuchte K.o. dieser Seite im Takt; im selben Takt steht `seite-raus`.
- Hat ein K.o. beides, bleibt es bei 9, mit beiden Etiketten.
- Wichtigkeit und Etiketten sind **Zusatzangaben**: sie ändern weder Schaden noch Wertung noch die Reihenfolge.

### Was P1 NICHT tut

- Kein Rollen- oder Waffenfeld (P2), kein HUD (P3), keine Bühne (P4), keine Regie (P5), kein Support (P6, P9), kein Format (P7), kein Körper (P8).
- Keine Mini-DM- oder Battlefield-Ereignisse (deren Ereignisse haben eigene Typen; der Stempel und der Umschlag sind aber schon für sie offen).
- Keine Messläufe für rho oder Pp (Wertung unberührt, Konzeptphase).

### Prüfung

- `tests/arena-kern-tdm-ereignisse.test.ts` (Motor in Node): jedes Ereignis trägt beides; Tabelle stimmt; K.o. nur 8 oder 9; jede ausscheidende Seite hat im selben Takt ein K.o. mit `letzter-gegner`; Stempel `alt` (Messhebel und Umschlag) gibt `null`; **gleiche Saat gibt bit-gleiche Gefechte mit und ohne Stempel**, und im Gefecht steht kein neues Feld.
- `tests/arena-kern-stempel.test.ts`: Schalter, neues Spiel, laufender Spielstand, Saisonwechsel, Umschlag nur als Rückweg und nur für Kampf-Disziplinen, Manager-Spielstand.
- Wächter: `tests/engine-module-konsistent.test.ts`, `tests/arena-sonden-schluessel.test.ts` (zwei neue Sonden `arenaKern`, `tdmEreignisInfo`; Fixture auf 303 Schlüssel), `scripts/pruefe-saisonwechsel-stempel.ts`.
- Fingerabdruck der Wertung (`--node --soll-pruefen`): siehe PR-Text; unverändert gegen `data/generated/wertung-fingerabdruck-soll.json`.

## P2: Rolle und Waffe je Figur (Stand 13.12.)

**Was P2 tut.** Jede erfasste Figur hat jetzt zwei feste Felder: eine von fünf **Rollen** (Nahkampf, Fernkampf, Magie, Heiler, Assassine) und eine **Waffe**. Vorher hat der Code geraten: `istHeiler(p)` schaute in die Unterklasse (Cleric, Healer, Shaman, Druid), `p.fern` gab es in den echten Spielerdaten gar nicht (alle echten Spieler waren Nahkämpfer). Die Felder stehen in **`data/generated/kampfrollen.json`**, eine Zeile je Figur, leicht zu ändern.

**Bildsichtung.** Alle Figuren mit Sprite (386) und alle Figuren, die in den beiden aktiven Spielständen (Chris, Franky) in einem Kader stehen (weitere 401) wurden auf ihrem Portrait (`public/portraits/`) angesehen; Rolle und Waffe sind nach dem Bild gesetzt, die Unterklassen (Hunter, Assassin, Mage, Cleric ...) dienten als zweite Quelle. Das sind **787 Figuren**; wer nicht in der Datei steht, fällt auf das alte Raten zurück. Die Kontaktbögen mit Bild, Name, Rolle und Waffe liegen unter `/mnt/project-files/tdm-benchmark-13-12/rollen-vorschlag/` (`nahkampf-01.jpg` bis `assassine-03.jpg`, 28 Bögen, nach Rolle sortiert; farbiger Rand = Rolle; orangenes `?` = nach Bild geschätzt, bitte prüfen; rote Zeile = die Unterklasse widerspricht der Rolle, siehe unten).

| Rolle | Figuren gesamt | davon mit Sprite |
|---|---|---|
| Nahkampf | 387 | 195 |
| Fernkampf | 42 | 18 |
| Magie | 205 | 101 |
| Heiler | 67 | 28 |
| Assassine | 86 | 44 |
| **Summe** | **787** | **386** |

**Unsicher:** 322 von 787 Einträgen sind mit `sicher: false` markiert (Bild zeigt keine Waffe, Wesen ohne klare Rolle, Mischtypen). Die Unsicherheit liegt vor allem bei unbewaffneten Wesen (Fäuste oder Klauen? Nahkampf oder Magie?), bei Figuren ohne Waffe im Bild, die nach Klasse und Unterklasse einsortiert wurden, und bei Mischbildern (Magierin mit Schwert). Chris korrigiert in der Datei; `sicher` auf `true` setzen, wenn er eine Zeile bestätigt hat.

**So ändert man eine Zeile.** In `data/generated/kampfrollen.json` die Rolle oder Waffe ändern (nur Wörter aus den Listen `rollen` und `waffen` oben in der Datei), dann `node scripts/generiere-kampfrollen.mjs --schreiben` und `node scripts/engine-zusammensetzen.mjs`, beide Ergebnisse committen. Der Test `tests/arena-kern-kampfrollen.test.ts` meldet, wenn die Datei falsch ist oder das Engine-Modul nicht dazu passt.

### Die Liste (nach Rolle und Waffe; `?` = unsicher)

**Nahkampf (387)**

- Fäuste (unbewaffnet) (125): Abu-T, Aerius Marrel ?, Ampelato, Aqualina Bubbles ?, Ash, Bana ?, Biteback ?, Bloater, Bollum, Bombblitzer, Bongo Skydrop ?, Bovarox, Brontar, Bronzebrow, Bumblecrank, Cassian ?, Cinderbound Pentinent, Coralville, Crucible Warden, Curtis ?, Dalinya ?, Desiree ?, Devi ?, Die Liebenden ?, Dorya ?, Floralis ?, Frosttitan, Genta, Gideon, Glockenfresser, Glorpix ?, Greenkraut, Grieving Colossus, Grizz ?, Grommok One-Eye ?, Gronkslime, Grossmutter Igid, Haldor ?, Harold, Hartmut ?, Hippo ?, Hollow ?, Holzfaust ?, Horst Schlurff ?, Horst Wilhelm ?, Hulk, Iron Warlord, Ironstride ?, Italo-Delta ?, JACK-BOT ?, Johnny Smoke ?, Kaelith ?, Kebet ?, Keg ?, Kloeschen ?, Kogoro Mori ?, Korgo Velvetmane ?, Krag'Zul, Krolach, Kush'Mora ?, Lakshmi Ekelmann, Lava Golem, Lightning ?, Lionfrog, Lord Amaranth ?, Lucien Vellmoor ?, Magmus, Maribel ?, Maru, Mephisto, Milena Purchase ?, Moleman ?, Mora Schleck ?, Morb, Morphobrick, Morvak, Murky, Myrth ?, Nahli-Ke ?, Nefruet Pixelwick ?, Nessara ?, Node ?, Officer Jenny ?, Ogbor, Omniclops, Orkessa Glamcrusher ?, Pestilence ?, Petra Brezelstein, Phyriel ?, PIX-E ?, Prototype ?, Quarris, Ragnarok, Raven ?, Reefstrike, Remiel ?, Rhyx'Tal, Rustfire Golem, Schlurk, Scrappy, Sir Quacksalot ?, Snow Eagle, Steel Sentinel, Steroid, Stinger, Swiftfoot ?, Talahon ?, Terradon, Tidalwave, Towlie ?, Treantos, Vaprix ?, Varric Frankenstein, Velkin ?, Vero ?, Vexana ?, Vexon ?, Vladik Flotescu ?, Volcano, Vorrak, Whaam, Wurzelbert, Xelara ?, Xerathis ?, Yabbo ?
- Klauen, Zähne, Hörner (87): Abyssalfin ?, Abysskraken, Aquilla ?, Asher Caligo, Barkwing ?, Brightpaw, Brinefang, Burster, Buttercup ?, Butterfly ?, Cerberus, Chyros, Ciacia, Clankette, Cogfina Skyforge ?, Columbra & Dovian ?, Coral, Demonicon ?, Drift Marrow ?, Dyrth ?, Exsukkator ?, Falcon ?, Flarewing, Fog ?, Fyrn ?, Galactus, Garnis Brinemaw ?, Gralakar ?, Grimchoc ?, Grimflora, Grok'Na, Grondak, Grumpp ?, Hoptimus ?, Hydra, Ironclaw, Kaelthra ?, Kardenbelak, Kesselkind ?, King Gorak, Kirin ?, Knoedelsohn ?, Kraken, Kranoth, Lawuth, Lazkul, Leviathan ?, Lurker, Mawroot Titan, Mokra, Monochrome, Moro, Mushu ?, Nebrauk, Nemo, Nestinats ?, Nightshade ?, Nytharos, Orakelpfropf ?, Panzerblitz, Phoenix ?, Puschelix ?, Razorleaf, Rex, Rok Kyl ?, Skag, Skarn, Squawklyn ?, Steamhorse, Stormfang ?, Sunken Crown, Taurimoth ?, Terratron, Thornstrike, Tidelord ?, Tollim KS ?, Toothkrix, Tremble, Varkon Darkheed, Venanli, Venom, Venomouth, Vexel ?, Vigil ?, Volithor ?, Waechterbot, Warrior
- Schwert (77): Alyssa ?, Amber, Arabelle Stormtide, Avatar of Slaughter, Becky, Black Knight, Bladewarden, Bone, Caldor ?, Calista ?, Chonk Seraph ?, Countess Flint, D'Artagnon, Dark Cloud, Darrag Battlebender, Devastator, Elyon, Enoma, Eradicator ?, Eternia, Facecloak, Fallen Angel, Fox, Gary the Keeper, General Maneketh, Grimborg, Haekazura, Haki, Hargorin Todbringer, Inefinna ?, Ione the Unbreakable, Ivera, Jara ?, Jeraziah, Kael Rex, Kerrilandra ?, Killian, King Arlen Morgolor ?, King Garawall, Kyori, Lord Gildnor, Lord Zedd, Lucien Valecroft ?, Lyselith, Messiah, Muradin ?, Necrophos, Neyrissa, Nobunaga, Odr, Olivia ?, Oras Saftblut ?, Pha'tul, Phoebe ?, Qafsiel, Queen Loriana, Radditz ?, Ralazar the Balanced ?, Ronin, Runo, Rynna, Sarah ?, Serena, Shin Chan, Sir Percival, Sir Ruckus ?, Siren ?, Skull Knight, Small Red Machine ?, Tahra ?, Tenchu, The Thing, Thorun, Udjnyna ?, Voryne Darkclaw ?, Weevil ?, Zeynorr Driftblade ?
- Axt (28): Abe Lincoln, Apex, Armored Wraith, Avilia, Berzerk, Bjorn ?, Blood Cook Brutta, Brunhilde, Draco, Executioner, Gallahad ?, Gram, Grokka ?, Gunther, Ironhoof, Leif Eriksson, Mavra, Moonscourge, Ravok, Ser Camelot, Skeleton King, Sunny, Thrax, Tzeentch, Vega, Wahiru, Xhya, Zyra
- Speer (25): Amarie ?, Azuris ?, Chana ?, Com Clarksson, Concrypto, Cyrn, Demiora ?, Eiravelle, Furomar ?, Guardian Nurukan, Ieloma, Lamayan, Lucy, Pyrrhakos, Sir Finley, Sir Turlin Pfahlhut, Skenhylde, Sterling ?, Tidesprinter, Tyriana, Valkyrie, Vargan, Watcher, Yukine, Zhyrak ?
- Keule (21): Bearington, Byrd ?, Cerenna Garstochter ?, Chou ?, Grunak Crumbhand, Hereticus ?, Kappa Waterboard ?, Knorpsel ?, Lionel ?, Lizard, Minion Master ?, MIRA-K4, Myrkos ?, Nrogor ?, Rhazgul Icebound, Roddox Harthelm, Rootheart, Shield, Spineshard, Tartarus, Wavebreaker ?
- Hammer (15): Blacksmith, Blorgh, Broxingar, Catherine, Eisenherz, Enforcer, Hammertime, Johanna, Kora, Rubio Stone, Scavenger, Strider, Talissa, Vraccs, Zarrok
- Dolch (4): Afro ?, Jhin Fate ?, Mhu'Thak ?, Thorwald ?
- Sense (3): Black Death, Drash, Mortadello
- Schild (2): Bastian, Titania

**Fernkampf (42)**

- Schusswaffe (23): Angrod, Bladefin, Bond, Corven, Cpt Desert, Cyra, ETPPC, Harbinger ?, Leroy the Gunner, Pvt Smith, Ravager, Reiko, Robocop ?, Scout, Shas El T'Vara, Stryker ?, Tavascron, Tetora, Tucker, Umbra, Voltus ?, VX-88, Xyrena ?
- Bogen (10): Ashanti, Camille, Cassandra, Darkbow, Diana, Eclipsera, Elara, Mictone, Nyrell Winterfang, Vaelynn
- Kanone (9): Aegirion ?, Brother Kokonutt, Colonys Sting, Cyrven ?, Dromekar ?, Kreischende Kogge, Madcat, Nukka ?, Skye EX30

**Magie (205)**

- Zauber ohne Waffe (155): A'Kalya ?, Alarm ?, Andromeda ?, Arachna ?, Arun Shimmermore ?, Atchu ?, Aurora ?, Babuschinka ?, Belandria ?, Bluschel ?, Bonethrone ?, Brainvenom, Breeze, Brujo Oso, Calawynn ?, Callistra ?, Cardinal Richelieu, Chandra, Charity, Clara, Conan ?, Corsair, Corvus, Crumbsage, Darkfish ?, Darkray, Delamare ?, Don Micelio Valens ?, Dorothy ?, Dreadknight ?, Duskwhisper, Elaine, Eldara ?, Elyndra ?, Elyu ?, Emilia, Emissary Corwan, Eorialia ?, Etwas M ?, Eylgrin ?, Ferramina ?, Flamira ?, Flimmera ?, Frayja Accounting ?, Fungor ?, Glibbera Onboarding ?, Goldweaver ?, Gravemind Atoll ?, Hellraiser, Hollowmonk, Houndmaster Riaje ?, Hyperion, Illyra Fay ?, Ishtui, Iska ?, Issyria, Katniss ?, Kaya, Kelektros ?, King Aethar ?, Knisterl, Lady Mournvale ?, Lady Owen ?, Lili, Lilithara ?, Liluth ?, Lithara ?, Lord of Darkness ?, Luluria, Lunaro, Lynara ?, Lys Puppenkopf ?, Madora ?, Malagor ?, Marin Solis ?, Marzipella ?, Maura, Mentorax, Midas ?, Migraya, Mindflayer, Mindtamer, Mortivane, Muria Sisters ?, Myth, Nebelkind ?, Necromancer, Nefar Safety ?, Nelchael ?, Nevermore ?, Nhyra-Vel ?, Nimri ?, Nocture ?, Nula ?, Nyxiel ?, Nyxor ?, Orichalcos, Orun Hale, Pandemonium ?, Peter Poison, Pinkypie, Pitchblack, Prinz Faelyn ?, Prinz Morven ?, Professor Paranoix, Queen Butterfly ?, Rahel ?, Ravenor ?, Rook Mareth ?, Sage Mage, Salvador Mare ?, Seraphene, Shroud, Sloth ?, Soora Moonshadow ?, Soulstorm, Starbound, Starweaver, Steel Sinister, Sylzhe ?, Tentacle, Teravolt, Thalorien, The Unseen ?, Therella ?, Tidesinger, Timantha, Toxic ?, Tulpia ?, Umbrafond ?, Untaught Scribe, Vaal, Valara, Valtheris ?, Velveth Howl ?, Verla Compliance ?, Vireetha, Vision, Vodianoi, Voidbringer, Voidseer, Voldemort, Vortex, Webweaver ?, Weird, Wheatley ?, Wingless, Wispwhisker ?, Witzkralle, Wu Tang ?, Yaorenwo, Yuko ?, Zephyra, Zhauron, Zognkzod
- Stab (38): Anub'Ra, Auza ?, Brimlina, Celebrimbor, Danada, Devlish, Dreamsmash, Eike, Elythra, Emphi, Eremal, Etherealmind, Freyla, Frosthoof, Goddess of RNG, Hitomi, Jorund ?, King Leoric, Knochenrichter, Kols, Krosis, Moonveil, Moses, Mossbound ?, Nezhet, Prince Ravel, Ruxiliaa, Sage, Sage Arogur, Selara, Shadowsage ?, Starflame, Suzuna, Sweet Dreams, Weaver of Time, Zephie, Zorp, Zynara
- Instrument (10): Amalyth, Ember Callahan, Erna Wellenlaut ?, Hellvoice, Loli ?, Melody, Nekara ?, Soulsinger ?, Threnox, Violetscale ?
- Speer (1): Floodspirit ?
- Dolch (1): Hollowmind ?

**Heiler (67)**

- Zauber ohne Waffe (48): Aelindra ?, Amoreus, Asera ?, Aurelian the Blinded ?, Balrik, Dawnwhisper, Dr Ironmind, Earthshaper ?, Elda, Elea Cinnamora ?, Elum Kaa ?, Father Slurpentine ?, Frostseer, Fyrin, Hegrun ?, Humility, Hyeliaze, Inge ?, Leira, Liora Somnia, Lulu, Lumen Serene ?, Marenna ?, Mary Estelle Wren, Midorina ?, Mina Pumpkinveil ?, Mongrel ?, Monk Ambra, Neera, Nimril ?, Nunva Skyclaw, Nyrven ?, Sanctrix, Seraph-11, Seraphel Luxori, Sister Ilora, Sonnenherz, Sylvara, Toddy ?, Tropfina, Tsubaki Cleaning ?, Velza, Waxia ?, Whisperveil, Wurzelbart, Xaleth ?, Zhen Mu ?, Zhyrra ?
- Stab (18): Aeloria, Alara Silverlight ?, Belinda, Cadrael, Chronenhirte ?, Eldwyn, Faith, Greybeard ?, Hisihida, Isuzu, Krissy, Lady Yueqin, Matcha, Prinzessin Valeria, Runtha, Sarna, Xylaris, Yssara
- Fäuste (unbewaffnet) (1): Medibull ?

**Assassine (86)**

- Dolch (42): Adam Tricky, Akali, Aquamarino ?, Bladewalker, Byrnja ?, Darkblade, Drop Dead, Dutchess Vayne ?, Elyssa Nightclaw, Flayed Star Reaver, Jihanna, Jump & Slash ?, Kaijo Murane, Kati ?, Kiti ?, Lady Syrla, Lilly, Lorelei Lorafir, Lucky, Nachtschatten, Phantomblade, Pialina ?, Ranya, Schlurff ?, Scraddle ?, Shadowforge ?, Shadowrunner, Shadowsong, Shadowwing, Shady, Silentblade, Skrixx Patchborn, Synthra, T Mask ?, Taryn, The Dark Lady ?, The Surgeon, Van Zorring, Veza-Null ?, Xuteria, Yinen, Zolara ?
- Klauen, Zähne, Hörner (24): Alastor, Brobot ?, Circe ?, Evolve, Familie Flauschwinge ?, Ink, Mirrojor, Nekira ?, Nemenlirea ?, Noface ?, Othrama ?, PixiKat ?, Schattenwind, Sepik, Skittermind ?, Sylith, Umbramantis, Venosk, Vhor'Nath, Voidrake ?, Whispra ?, Xil'Vera, Yurei, Zephros ?
- Schwert (18): Aeon Flux ?, Akame Quicktooth, Butcher, Ciri Eisblatt, Deadface ?, Holly ?, Impulse ?, Ithuriel, Jolia Noireclair, Kento, Lhyor, Riley Le Rogue ?, Swordmaster Yamira, Talina, Vervain, Wavepiercer ?, Yarden, Zinnik
- Peitsche, Kette (2): Bubblegrim ?, Chain

### Wie die Figuren im Spiel erkannt werden (Wertung unverändert)

- **Nachschlagetabelle, kein neues Feld am Spielerobjekt.** Die Datei wird von `scripts/generiere-kampfrollen.mjs` als Tabelle `KAMPFROLLEN` in `arena-engine/20-01` geschrieben. Die Spieler, die der Fingerabdruck und der Eingabe-Hash der Wertung hashen, bekommen kein neues Feld.
- **Zugriffe im Motor:** `kampfRolle(p)` (nahkampf, fernkampf, magie, heiler, assassine), `kampfWaffe(p)` (Waffe oder `null`), `istHeiler(p)`. Messhebel am Motor: `window.__arena.kampfRolle`, `kampfWaffe`, `istHeiler`, `kampfHeilt`.
- **Stempel.** Dieselbe Regel wie P1 (`seasonState.arenaKern`, Rückweg `OLY_ARENA_KERN=alt`). Unter „alt“ und für jede Figur ohne Eintrag gilt das alte Raten **bit-gleich** (Heiler = Unterklasse, Fernkampf = `p.fern`, sonst Nahkampf, Waffe unbekannt). Im Motor liest eine eigene Abfrage den Umschlag (`formatByDisciplineId.arenaKern`), weil die P1-Abfrage in einem späteren Modul steht.
- **Mischrollen: Tags geben die Heilung, das Bild die Kampfart (Chris, 13.12. abends).** „Die Tags entscheiden, und Cleric und Healer können eben auch heilen“, dazu: „Es kann Multiclass geben, basierend auf Optik und Subclasses; ein Cleric ist auch ein Priester mit Heilung oder ein Paladin, nahkampfmäßig mit Heilung.“ Darum gibt es zwei getrennte Dinge:
  - **Heilung = Tag.** Wer eine der Unterklassen Cleric, Healer, Shaman, Druid hat, heilt im Kampf (`istHeiler(p)`, `kampfHeilt(p)`; liest nur die Tags). Das war schon immer die Wertung: **die Wertung ist unverändert**, der Heilerkreis-Schalter (`kampfRollenHeilerSchalter`) ist ersatzlos entfallen.
  - **Kampfart = Bild.** `kampfRolle(p)` und `kampfWaffe(p)` bleiben die Bildsichtung aus der Datei. Rolle „heiler“ heißt **reiner Heiler** (Priester). **Mischrollen (38 Figuren):** Tag heilt, Bild sagt etwas anderes, z. B. Sir Percival = Nahkampf mit Schwert, der heilt (wie ein Paladin); Elyssa Nightclaw = Assassine, die heilt; die meisten sind Magie mit Heilung. Die Namen stehen unten in der Liste.
  - **Regel im Skript verankert:** `scripts/generiere-kampfrollen.mjs` wertet aus den Tags aus (`heilerAbgleich()`: Mischrollen, reine Heiler, ohne Tag, ohne Eintrag) und `--pruefen` schlägt fehl, wenn jemand Rolle „heiler“ ohne Heiler-Tag einträgt. Einzige Ausnahme in der Datei: `heilerOhneTag: ["Medibull"]` (Bild Heiler, kein Tag, heilt im Kampf nicht; behält seine Rolle).
  - **Anzeige:** die Lesesonde `hudKampf()` meldet je Kämpfer zusätzlich `heilt: true|false`. Das HUD zeigt noch nichts davon (Rolle bleibt die Kampfart); ein kleines Heilzeichen an Karte und Blatt ist ein eigener, kleiner Bau mit Aufnahme.
  - Die 38 Mischrollen: A'Kalya (Magie), Arun Shimmermore (Magie), Atchu (Magie), Brimlina (Magie), Catherine (Nahkampf), Celebrimbor (Magie), Chonk Seraph (Nahkampf), Cyrn (Nahkampf), Eike (Magie), Elyssa Nightclaw (Assassine), Elythra (Magie), Flamira (Magie), Frosthoof (Magie), Glockenfresser (Nahkampf), Greenkraut (Nahkampf), Johnny Smoke (Nahkampf), Katniss (Magie), Kaya (Magie), Kelektros (Magie), Kirin (Nahkampf), Knochenrichter (Magie), Kush'Mora (Nahkampf), Lyselith (Nahkampf), Maura (Magie), Mossbound (Magie), Nefar Safety (Magie), Nezhet (Magie), Ruxiliaa (Magie), Sage Mage (Magie), Selara (Magie), Shadowsage (Magie), Sir Percival (Nahkampf), Soora Moonshadow (Magie), Soulstorm (Magie), The Unseen (Magie), Umbrafond (Magie), Velveth Howl (Magie), Weird (Magie).
- **Nicht angefasst:** `p.fern` (steuert heute Reichweite und Rückzug im Kampf) bleibt wie es war. Alle echten Spieler sind darum im Kampf weiter Nahkämpfer, auch Bogenschützen. Rolle Fernkampf als Verhalten ist P8.

### Was P2 NICHT tut

- Keine Anzeige (Bodensymbol, Rolle in Karte und Blatt): P3.
- Kein Verhalten nach Rolle, keine Waffe im Kampf, kein Fernkampf aus dem Feld: P8.
- Keine neuen Bilder oder Sprites, keine Messläufe (rho, Pp, Dauer).

### Prüfung

- `tests/arena-kern-kampfrollen.test.ts`: Datei gültig (fünf Rollen, Waffen aus der Liste, jeder Schlüssel ein echter Spieler, jede Figur mit Sprite erfasst); Engine-Modul passt zur Datei; `kampfRolle`/`kampfWaffe` geben für jede erfasste Figur den Eintrag; ohne Eintrag und unter „alt“ das alte Raten; `istHeiler` liest für alle 2984 Spieler nur die Tags (wie vor P2); Mischrollen (Sir Percival Nahkampf, der heilt; Faith reine Heilerin; Medibull Rolle heiler, heilt nicht); die Datei folgt der Regel (`heilerFehler()` leer); **gleiche Saat gibt bit-gleiche Gefechte** (Stempel neu, Messhebel alt, Umschlag alt).
- Wächter: `tests/arena-sonden-schluessel.test.ts` (vier neue Sonden, Fixture 311; `kampfHeilt` statt Heilerkreis-Schalter), `tests/engine-module-konsistent.test.ts`.
- Fingerabdruck der Wertung (`--node --soll-pruefen`): **gleich Soll** (GESAMT `651201f3ecfb`), gemessen am 13.12. nach dem Bau von P2.

## P3: HUD-Profil „Kampf“ (Stand 13.12.)

Reine Anzeige auf dem fertigen HUD „Spielerlebnis“ (`ArenaHudErlebnis.tsx`), nur für TDM und nur hinter dem Stempel `arenaKern` (Host: `arenaKernAktivFuer`, Motor: `arenaKernAktiv()`). Mit Stempel „alt“ sieht TDM aus wie vorher (Gegenprobe über den Messhebel `window.__arena.arenaKern("alt")`, Bilder `alt-*`). Der Fingerabdruck der Wertung bewegt sich nicht.

**Was es ist.**
- Karte je Kämpfer: Rollen-Bodensymbol am Porträt, Rollen-Schild oben rechts, eine Zeile „Slot · Eignung“, nach dem ersten Ausschalten oder Fallen „n Aussch. · m× gefallen“, Zeile „Support –“. Die kleinen Kompaktkarten fallen im Profil weg, alle Karten sind gleich groß, damit die Legende Platz hat.
- Rollen-Legende „woran man sie erkennt“ unter der linken Kartenspalte (fünf Rollen).
- Blatt Leistung: neue Spalte „Rolle“ (Symbol und Wort, sortierbar, vorn zuerst), Spalte „Support“ (immer da, Zellen „–“), Erklärungsfuß unter der Tabelle. Der Text kommt aus der Motor-Sonde (`hudErlebnisTabelle().fuss`), derselbe Wortlaut wie bei Climbing.
- Scorebug, Team-Score-Band, Impact-Balken unten und die eine Steuerleiste oben sind das bestehende HUD.

**Wo die Daten herkommen.**
- Neue Lesesonde `window.__arena.hudKampf()` in `arena-engine/82-02` (Block `hash-aus`, ändert keinen Vorlauf-Hash): je Figur Name, Seite, Rolle, Slot, Ausschaltungen, Gefallene, am Boden, Leben, Support. Gibt `null` ohne TDM, ohne Wiedergabe oder mit Stempel „alt“.
- Support ist überall `null`, gezählt wird erst in P6.
- Spalte „Support“ im Blatt: `90-03`, ebenfalls in `hash-aus`.

**Anschlusspunkt für P2 (Rolle).** Zwei Stellen, sonst nichts: `tdmHudRolle(u)` in `arena-engine/82-02` (heute liefert sie nur „heiler“, wenn der Motor es ohnehin weiß, sonst `null`) und `kampfRolleVon()` in `lib/foundation/battle-arena/arena-hud-kampf.ts` (nimmt eine der fünf Kennungen `nahkampf, fernkampf, magie, heiler, assassine`). Fehlt die Rolle, zeigt jedes Bauteil ein neutrales gestricheltes Symbol und das Wort „Rolle offen“, nie eine geratene Rolle.

**Abgleich mit dem Mockup.** Siehe Bericht; Bilder unter `/mnt/project-files/tdm-benchmark-13-12/p3-hud/`. Nicht gebaut (gehört zu anderen Schritten oder widerspricht früheren Chris-Entscheidungen): Bank der Ersatzspieler, Regie-Kasten, Kommentar und Spielverlauf, Minikarte, Eingriff/Regie-Knöpfe, Schiedsrichterkasten, Top-3-Leiste, Formatzeile „TDM · RESPAWN“, Bodenfläche und Kamera (P4, P5).

**Aufnahme-Skript.** `scripts/aufnahme-tdm-hud-p3.mjs` (Dev-Server auf einer Spielstandkopie; `--rollen=1` legt nur für die Aufnahme Beispielrollen auf die Sonde, `--alt=1` schaltet den Rückweg im Motor).

## P4: gemalte Bühne (Stand 13.12.)

- **Hinter dem Stempel `arenaKern`** (Rückweg `alt` = altes Bild mit Kachelboden und Kästen). Neues Modul `arena-engine/61-10-tdm-buehne-gemalt.js`; `61-00` ruft es nur für TDM mit Stempel `neu` auf (`kr.gemalt`). Gezeichnet wird nur, die Wertung ist unberührt (Fingerabdruck gleich Soll).
- **Boden:** Sandarena 28 mal 18 m, pro Pixel gemalt aus drei PixelLab-Texturen (je Zelle feste Drehung, Farbverlauf durch eine gemeinsame Sandrampe, keine Kachelfugen), plus festgetretene Mitte, Kreidelinien, Spawn-Zonen, altes Blut. Tribünenring mit fünf Rängen und Publikum (vier Sprites, nach Rang abgedunkelt), Mauer mit Fackeln.
- **Bühnenbild:** Heimtor (Bogen mit Gitter, offen/zu), Gasttor (Fahnenpfosten, offen/zu), Kommentatorenkabine, Säulen (heil/gebrochen, je zwei Varianten), Barrikaden (zwei Varianten), Feuerschalen und Knochenhaufen aus den Höllen-Requisiten. Deckungsobjekte nur Bild, Wertung unverändert.
- **Effektbilder** (VFX, je Blatt): Zauberkreis, Heilstrahl, Heilpuls, Schutzbogen, Respawn-Licht, Pfeil, Lavakugel, Zauberkugel. Im Spiel sichtbar ist zunächst das Respawn-Licht an beiden Toren; die übrigen hängen an den Ereignissen aus P1/P7 (QA: `__arena.tdmBuehne({effekte:true})`).
- **QA-Hebel:** `__arena.tdmBuehne({tore:"offen"|"zu"|null, effekte:bool})`. Tore stehen ohne P7 auf offen.
- **Kamera:** `KERN_BUEHNEN.tdm.innenGemalt` = 0,2 und Figurgröße `T*0,0205` nur im gemalten Bild.
- **Assets:** `public/sprites/arena/tdm/` (Herkunft `quellen.json` dort), Bestellskript `scripts/pixellab-tdm-buehne-13-12.py`, Protokoll `data/generated/tdm-buehne-bestellung.json`, Rohbilder `data/generated/tdm-buehne-roh/`, Baukasten `scripts/tdm-buehne-assets-bauen.py`.
- **Bekannte Abweichungen zum Mockup:** Leinwand der App ist 2,64:1, die Bühne füllt daher nicht den ganzen 16:9-Schirm (App-weit, Vorschlag für P5); Gasttor steht als Requisit statt in der Wand; Kreide, Spawn-Ringe und Blut sind Programmbild über den gemalten Texturen.

## P5: Regie, die Kamera zum Wichtigsten (Stand 13.12.)

Die Kamera geht zum wichtigsten Geschehen, ist vorher da und sagt den Schnitt eine Sekunde vorher an. Alles hinter dem Stempel `arenaKern` (`arenaKernAktivFuer`); bei `alt` bleibt es bei der festen Totale, kein Regie-Feld, `regieStand()` gibt `null`.

### Bausteine

| Datei | Aufgabe |
|---|---|
| `arena-engine/61-10-kern-regie.js` | **Die Regie als reine Funktion** `regieSchritt(zustand, eingabe)`: Ereignisse (Zeit, Ort, Wichtigkeit, Etiketten) + Uhr + bisheriger Zustand gibt Einstellung, Ansage, Fensterinhalt. Weiss nichts von TDM; Mini-DM und Battlefield füttern sie mit ihrem Ereignisstrom. Kein Zufall, kein Schreibzugriff auf Spieler. |
| `arena-engine/82-04-tdm-regie.js` | Anschluss an TDM: Ereignisstrom aus dem vorab gerechneten Gefecht (`tdmRegieEreignisseAus`, Text und Grund auf Deutsch aus den Etiketten, Ortsname), knappes Ende (`tdmRegieKnapp`), Kamera (`kernRegieKameraFuer`, aus `kernBuehneBereit` aufgerufen), kleines Fenster (`kernRegieOben`, am Ende von `draw()`), freier Modus, Lesesonde `regieStand()`. |
| `lib/foundation/battle-arena/arena-hud-regie.ts`, `app/foundation/battle-arena/ArenaHudRegie.tsx`, `arena-hud-regie.css` | HUD: Regie-Feld, Rahmen des kleinen Fensters, Karte. Eigenes Teilmodul, getrennt von P3 (`ArenaHudKampf`). |

Alle Engine-Zeilen stehen in `// <hash-aus>`-Blöcken: der Motor-Hash des Vorlauf-Eingabe-Hashes ändert sich nicht (gestrippter Text gleich dem von vorher), Vorläufe bleiben gültig.

### Regeln (je Regel ein Test in `tests/arena-regie.test.ts`)

- **Priorität:** das wichtigste Ereignis im Vorlauf (Horizont 4,5 s) gewinnt; bei Gleichstand Verletzung vor Entscheidung (Seite raus, letzter Gegner) vor Kontakt/K.o. vor Führung/Comeback vor Revanche vor Rest, dann das frühere.
- **Vorher da:** Schnitt mindestens 0,5 s vor dem Ereignis. **Ansage** genau 1,0 s vorher: `in 1,0 s: Schnitt → <Ort>, weil <Grund aus den Etiketten>`.
- **Mindestdauer** 2,0 s je Einstellung, **3,0 s zwischen harten Schnitten**; liegt das Ziel im selben Ausschnitt gleicher Nähe, **fährt** die Kamera statt zu schneiden.
- **Drei feste Nähen**, ganze Faktoren auf die Totale: weit (Totale) 1, mittel 2, nah 3. Wichtigkeit unter 4 bleibt Totale, 4 bis 6 mittel, ab 7 nah. Nichts Wichtiges seit 3 s: zurück zur Totale (mit Ansage).
- **Kleines Fenster** zeigt das zweitwichtigste Geschehen (ab Wichtigkeit 3), wechselt erst nach 2 s, und nie dasselbe wie die Hauptkamera.
- **Knappes Ende** (beide Seiten haben noch Kämpfer, höchstens 3 je Seite, Unterschied höchstens 1, 2,5 s Vorschau): die Totale bleibt, angesagte Schnitte werden zurückgenommen, ab 4,5 s davor beginnt kein neuer Schnitt mehr. Kein Schnitt vor der Entscheidung.
- **Freier Modus:** Klick auf eine Figur der Bühne oder der Karte = Kamera folgt; Esc oder Klick ins Leere gibt sie zurück (Esc wird als `arenaVerbraucht` gemeldet, die Hülle verlässt die Arena nicht). Die Regie rechnet weiter und meldet sich im kleinen Fenster.
- **Keine Zeitlupe.** Uhr der Regie = Zuschauersekunden (`t * zeitFaktor()`); die Kamera beeinflusst nie die Rechnung.

Alle Zahlen stehen in `REGIE_REGELN` und sind fürs End-Balancing einstellbar.

### Sonden

`regieNeu, regieSchritt, regieRegeln, tdmRegieEreignisse, tdmRegieKnapp, regieStand, regieFrei, regieFenster, regieKamera` (alle in `tests/fixtures/arena-sonden-schluessel.json`). `regieStand()` liefert für das HUD: Modus, Nähe, Einstellung, Ort, Text, Grund, Etiketten, Wichtigkeit, Ansage `{inSek, text}`, Fenster, Karte, `ende {knapp, voraus}`.

### Hinweise für die anderen Schritte

- **P4 (Boden):** die Regie baut ihre Kamera mit `kernKameraBauen` neu und legt den Boden-Cache der abgeleiteten Kamera selbst an (Schlüssel auf 0,5 px gerastert). Ändert P4 `kernBodenZeichnen` oder den Cache-Schlüssel, bitte `kernRegieKrBauen` in 82-04 mitprüfen.
- **P3 (HUD Kampf):** einzige geänderte P3-Datei ist `ArenaHudErlebnis.tsx` (Einbindung `ArenaHudRegie`, Memo `regieAn`). Bei Zusammenführung: gleicher Import `arenaKernAktivFuer` doppelt, `sondenTdm()` in 82-02 trägt eine zusätzliche Zeile `...sondenTdmRegie()`, Fixture `anzahl` = Länge der Schlüsselliste.
- **Das kleine Fenster wird in die Leinwand gemalt** und muss deshalb ganz auf ihr liegen: das HUD setzt die Spalte höchstens so tief wie die Leinwand (`--rg-unten`).
- **Mini-DM, Battlefield:** nur Ereignisstrom (`zeit, ort, wichtigkeit, etiketten, text, grund`) und eigene Bindung schreiben; `regieSchritt` bleibt.

### Prüfung

- `tests/arena-regie.test.ts` (17 Tests, auch gegen echte Gefechte über sechs Saaten: Mindestdauer, 3 s Abstand, Ansage, Kamera vor dem Ereignis, knappes Ende bleibt Totale), `tests/arena-hud-regie.test.ts`, Wächter `engine-module-konsistent`, `arena-sonden-schluessel`.
- Fingerabdruck der Wertung (`--node --soll-pruefen`): siehe PR-Text.
- Sichtprüfung am echten Spielstand: `scripts/aufnahme-tdm-regie-p5.mjs` (Modi `stills`, `film`, `spur`, `alt`), Bilder unter `/mnt/project-files/tdm-benchmark-13-12/p5-regie/`.

## P4b: zweite Arena „Frost“ (Probe, Stand 15.12.)

Chris (14.12.): „ein paar verschiedene Arenen, nicht so krass unterschiedlich wie beim Zeitfahren“. Diese Probe ist **eine** zusätzliche Arena; nur Bild, kein Stempel nötig (die Wertung kennt kein Thema), Fingerabdruck der Wertung unberührt.

- **Auswahl wie bei den Kulissen:** `tdmBThemaId()` in `arena-engine/61-10-tdm-buehne-gemalt.js` liest die gewählte Kulisse (`kulisseAktiv`, Hash aus Saat, Teams, Spieltag oder die gebuchte Kulisse). Kulisse `frost` = Thema `frost` (Eis-Arena), alles andere (`basis`, `lava`) = Thema `sand` (unverändert). Die alte Kulissenwahl bleibt, nur zeigt die gemalte Bühne jetzt zu „Frost“ ihr eigenes Bild.
- **Thema = Daten** (`TDM_B_THEMEN`): drei Bodenbilder (Haupt, Rand, Mitte), Farbrampe, Einfärbung der gemeinsamen Bilder, Plätze und Bilder der Säulen und Barrikaden. Der Atlas wird je Thema einmal gebacken (`tdmBSt.atl`). Weitere Arenen sind ein weiterer Eintrag plus Bilder. Plätze, Tore, Kabine, Tribünenring und Kamera sind gleich, deshalb ändert sich für Regie und HUD nichts.
- **Neue Bilder (5 PixelLab-Generationen, `public/sprites/arena/tdm/eis/`):** `boden_eis_a` (klares Eis mit Rissen, Hauptfläche), `boden_schnee_b` (Pulverschnee, Rand), `boden_matsch_c` (zertretener Schneematsch, Mitte), `eis_saeule`, `eis_barrikade` (Iso, freigestellt). Bestellung `scripts/pixellab-tdm-arena-eis-15-12.py` (ein POST je Name, Schranke 5), Rohbilder `data/generated/tdm-arena-eis-roh/`, Protokoll `data/generated/tdm-arena-eis-bestellung.json`, Bau `scripts/tdm-arena-eis-assets-bauen.py`, Herkunft `eis/quellen.json`.
- **Ohne neue Bestellung:** Mauer, Stein, Tore, Kabine und zwei zerbrochene Säulen sind die Bilder der Sandarena, zur Laufzeit kalt eingefärbt (`tint` im Thema, nur auf die gezeichneten Pixel). Publikum, Feuerschalen, Fackeln, Effekte unverändert.
- **QA:** `__arena.kulisseQa("frost")` (oder `"basis"` für Sand), `__arena.tdmBuehne()` meldet jetzt `thema`. Aufnahme: `scripts/aufnahme-tdm-regie-p5.mjs ... --kulisse=frost`.

## P7: Format „Respawn“ (Stand 13.12.)

Wertungs-Schritt. Chris am 13.12.: TDM behält den Respawn (die Aussage vom 21.11. „keine Respawns“ gilt nicht mehr). Hauptformat: 4:00 Spielzeit, wer fällt, kehrt nach 5 s am eigenen Tor zurück (danach 1,5 s Schutz, ein Geschützter richtet auch keinen Schaden an), in den letzten 30 Sekunden ohne Rückkehr. Teamwertung = Ausschaltungen; Gleichstand nach 4:00: die nächste Ausschaltung entscheidet, nach 30 s ohne Entscheidung gewinnt der höhere Team-Impact. Einzelwertung unverändert (Schaden, K.o.-Bonus 15, Präsenz 0,5 je Takt, Präsenz nur auf dem Feld). „Last Team Standing“ ist nicht gebaut (höchstens spätere Variante), neue Animationen kommen später.

### Regel, Stempel, Rückweg

- **Registry:** `FORMAT_VARIANTEN.tdm` (`lib/resolve/format-varianten.ts`), Kennungen `"respawn"` (neu, Vorgabe) und `"serie"` (das heutige Best of 3 bzw. das Einzelgefecht je Dauer-Regel). TDM zieht **nicht** je Spiel (`freigegeben: false`): `formatVarianteFuer(gameState, "tdm", matchdayId)` liest den Stempel (Haken `stempelFormat`). Abfrage nur dort.
- **Stempel `seasonState.tdmFormat`** (`lib/resolve/tdm-format.ts`, angelegt mit `node scripts/neue-regel.mjs tdm-format --env OLY_TDM_FORMAT --umschlag`): neues Spiel ab Saison 1, **laufender Spielstand erst ab dem nächsten Saisonwechsel** (`neuErstAbSaisonwechsel`), gebuchte Spieltage behalten ihr Format. `tdmFormatAktivFuer`, `tdmFormatIdFuer` (Respawn nur mit der neuen Kampf-Regel `kampfRegel: "neu"`, sonst „serie“), `tdmFormatUmschlag`.
- **Rückweg** `OLY_TDM_FORMAT=alt` (Notbremse `alt-sofort`), nur Server (compose + `deploy/hetzner/.env.example`). Der Umschlag trägt nur den Rückweg (`formatByDisciplineId.tdmFormat = "serie"`), ohne Feld rechnet der Motor „respawn“.
- **Eingabe-Hash des Vorlaufs** (`lib/battle/arena-eingabe-hash.ts`) trägt jetzt das TDM-Format (P1 ließ ihn aus, weil nichts gewertet wurde; hier ändert das Format das Ergebnis). Motor-Hash ändert sich, weil der Motortext (außerhalb `hash-aus`) sich ändert: erwartet bei einer Wertungsänderung.
- **Schutzsumme `TDM-SERIE-ALT`** im Fingerabdruck (7 Zeilen `…/serie-alt`): rechnet unter `tdmFormat("serie")` und hat Zeichen für Zeichen die alten Werte. TDM-EINZEL, TDM-SERIE-MAX5 und GAST-RUECKFALL-ALT (TDM-Zeilen) laufen ebenfalls unter `tdmFormat("serie")` und blieben unverändert.

### Der Kampf (Motor, `arena-engine/82-02`, Takt-Modell)

- 96 Takte × 2,5 Zuschauersekunden = 4:00 (`TDM_RESPAWN_GRUND`: `spielSek 240, taktWand 2.5, dehnung 1.5, rueckSek 5, schutzSek 1.5, schlussSek 30, verlSek 30`). Alle Hebel über `tdmRespawnParameter`; Lesesonden `tdmRespStand`, `tdmRespZeiten`, `tdmFormat`.
- Rückkehr genau drei Takte nach dem K.o.-Takt (Ereignis `rueckkehr`, in 60 Saaten geprüft); Schutz = 0,6 Takt, in diesem Takt ×0,4 Schaden (Geschützter richtet dort keinen vollen Schaden an). Schlussphase = die letzten 12 Takte (Ereignis `schlussphase` bei Takt 84), danach keine Rückkehr. Verlängerung bis 12 Takte (`verlaengerung` bei Takt 96), die nächste Ausschaltung entscheidet; bleibt es gleich, entscheidet der höhere `teamWert`. Eine Seite ohne Stehende und ohne ausstehende Rückkehr ist ausgelöscht (`seite-raus`).
- **Entscheidungspunkt:** `seite` = Ausschaltungen, bei Entscheidung durch Verlängerung oder Team-Impact **plus ein Punkt** für den Sieger: so gibt es nie ein Unentschieden und die E1-Marge ist mindestens 1.
- Deterministisch aus dem Saatwert, kein neuer Zufall außerhalb `mdffaZufall`, kein Zustand außerhalb der Argumente. Heiler, Körper, Support und Schiedsrichter sind **nicht** Teil (P8/P9/P10).
- **Neue Ereignisse (P1-Strom):** `rueckkehr`, `schutz-ende`, `schlussphase`, `verlaengerung` mit Wichtigkeit und Etiketten über `tdmEreignisInfo`.

### Anzeige

- Scorebug: Marke „TDM · RESPAWN“ und die Restzeit als Uhr (Zähler läuft von 4:00 rückwärts); Zeile unter dem Spielstand nennt die Regel (Text aus `lib/resolve/wertungs-modus.ts`, Block `TDM_RESPAWN`, über `tdmSerieFuer` → `"respawn"`).
- **Streifen „Letzte 30 Sekunden“** (rot) bzw. „Verlängerung“ (gold) als letzte Zeile des Spielstands (kein eigenes Schwebe-Panel, damit er nie den Spielstand überdeckt).
- Karte einer Figur: „Rückkehr in N s“ solange sie wartet, „Geschützt“ in der Schutzzeit. Wartemarke „↻ Name N s“ am Tor, blinkender Ring beim Schutz, Respawn-Licht (`fx_respawn_licht`) am Tor; Tore der gemalten Bühne (P4, `61-10`) in Schlussphase und Verlängerung zu (`tdmBToreOffen` liest `tdmRespStand().tore`; der QA-Hebel `tdmBuehne({tore})` hat Vorrang).
- Endstand-Tafel: „Respawn · 4 gegen 4“, gespielte Zeit samt Verlängerung. Alles Anzeige in `hash-aus`-Blöcken; keine neuen Animationen (Wartende sind am Tor ausgeblendet, Rückkehrer erscheinen am Tor).

### E1- und PP-Anker für das Respawn-Format (wichtig, erst spät gefunden)

PP-Quantil-Abbildung (`dauerWertFaktorFuer`) und Ergebnisskala E1 waren auf **ein Gefecht bis zur Ausschaltung** (bzw. die Serie) gezogen. Das Respawn-Spiel hat eine andere Verteilung des Anteils und als Seitenstand Ausschaltungen. Deshalb eigene Anker, gemessen mit `scripts/werte-tdm-respawn-anker.ts 6 --schreibe` (alle 45 Paare der Kader-Familie, **jeder Kader auf die besten k gekürzt wie die echte Aufstellung**, Saatströme 0 und 10000000; Prüfung auf Strom 4242424):

- `data/generated/dauer-wert-faktor.json` → `faktoren["tdm-respawn"][k]` (Quantile `qAlt` = Einzelgefecht auf derselben gekürzten Familie, `qNeu` = Respawn; `marge: 1`). Wirkt nur im Format Respawn, unabhängig von der Dauer-Regel (`dauerWertFaktorFuer`; `dauerAnkerVariante` liefert dafür `undefined`).
- `data/generated/ergebnis-skala-kalibrierung.json` → `disziplinen.tdm.duellRespawn` (Margen-Quelle „marge“ = Unterschied der Ausschaltungen, Knoten je k; Marge-Median k=2: 9, k=3: 15, k=4: 19, k=5: 23, k=6: 27; p95 k=6: 71,5). Variante `"respawn"` in `ergebnisSkalaAnker`, Auswahl in `legacy-matchday-resolve-engine.ts` (`tdmAnkerRespawn`) und im HUD (`ArenaHudErlebnis.tsx`): gezeigt = gebucht.
- **PP-Prüfung der Anker (Strom 4242424):** PP-Mittel Einzelgefecht gegen Respawn mit Faktor je k: 1,69/1,70, 1,48/1,47, 1,43/1,44, 1,58/1,59, 1,51/1,51 (k=2..6); p90 3,29/3,24, 3,41/3,45, 3,14/3,12, 3,25/3,25, 3,24/3,25: „ANKER STIMMEN“ (Toleranz ΔMittel 0,3, Δp90 0,5).

### Messung (Wertung)

**Fund am Messwerkzeug:** `tdmGefechtSonde`/`tdmGefechtEinfluss` und `miss-tdm-gefecht-abnahme.mjs` gaben bisher die **vollen Familien-Kader** (9 bis 14 Spieler je Seite) hinein; `jeSeite` begrenzte nur die Rollen-Plätze. Das echte Spiel kürzt über `tdmDuellRoster()` auf k. Alle alten Zahlen (und die ersten dieses Schritts) sind „volle Kader“-Zahlen (rho fast unabhängig von k). Neu: Schalter `--abschneiden` (kürzt jeden Kader auf die besten k) und sechster Parameter `abschneiden` von `tdmGefechtEinfluss`. Beide Zahlen stehen unten; „volle Kader“ ist mit den alten Dokumenten vergleichbar (Gegenprobe: Serie k=6 Pp 12,5/12,6 wie 12,5/12,5 im alten Eintrag), „echte Kadergröße“ ist die ehrlichere.

**rho je Spiel (Median über 30 Paare × 8 Spiele, Saatströme 0 / 10000000, `OLY_FORM_MODUS=echt`, Gast wie Heim nach Disziplinwert):**

| k | Serie (vorher), volle Kader | Respawn, volle Kader | Serie, echte Größe | Respawn, echte Größe |
|---|---|---|---|---|
| 2 | 0.902 / 0.903 | 0.940 / 0.944 | 0.925 / 0.912 | 0.912 / 0.925 |
| 3 | 0.902 / 0.902 | 0.946 / 0.953 | 0.936 / 0.939 | 0.943 / 0.943 |
| 4 | 0.896 / 0.897 | 0.940 / 0.943 | 0.926 / 0.921 | 0.951 / 0.952 |
| 5 | 0.886 / 0.886 | 0.947 / 0.947 | 0.936 / 0.927 | 0.960 / 0.959 |
| 6 | 0.901 / 0.904 | 0.940 / 0.946 | 0.911 / 0.913 | 0.953 / 0.951 |

Respawn, echte Kadergröße, k=6: Star auf Rang 1 82,5 / 85,4 %, Star unter den ersten zwei 95,8 / 97,1 %, Paartreue (Abstand ≥ 15) 99,9 / 99,9 %, bestes Team gewinnt 92,5 / 92,9 %, rho Saison 0,951 / 0,953. k=2 (schwächster Fall): rho 0,912 / 0,925, 5 und 7 von 30 Paaren unter 0,80 (Serie echt 2 und 5), Star auf Rang 1 82,1 / 87,5 %. Ende: 67 % nach Zeit, der Rest durch Auslöschung in der Schlussphase bzw. Verlängerung. Das Spiel dauert 94 bis 96 Takte (Serie: 65 bis 72).

**Kopfwert** (`node scripts/miss-alle-disziplinen.mjs --node 24 tdm`, 5 Kader-Varianten × 24 Spiele, echte Aufstellung k=6, Messcache neu gemessen): rho je Spiel **0,930** (vorher 0,930, Basislinie 0,929), Spannweite 0,064 (vorher 0,038), rho Saison **0,965** (vorher 0,958). `HUD_RANGTREUE_JE_SPIEL.tdm` bleibt 0,93.

**Pp-Abweichung** (`miss-tdm-gefecht-abnahme.mjs 4 --nur-pp --pp=48 --pp-je-seite=2,3,6 --node [--abschneiden] --format=…`, n=48, Saatströme 0 / 10000000; Pflichtschranke ≤ 25, Optimum < 15):

| k | Serie vorher, volle Kader | Respawn, volle Kader | Serie, echte Größe | Respawn, echte Größe |
|---|---|---|---|---|
| 2 | 13,6 / 13,5 (alter Eintrag) | 17,4 / 18,0 | 25,5 / 21,9 | **30,7 / 31,9** |
| 3 | 14,2 / 15,2 (alter Eintrag) | 17,7 / 17,4 | 18,9 / 17,3 | **25,2 / 25,2** |
| 6 | 12,5 / 12,6 | 17,0 / 15,5 | 11,9 / 10,2 | 13,9 / 17,1 |

Aufteilung k=6 Respawn, Strom 0: power 25,2 (Matrix 28), charisma 15,9 (10), health 15,1 (20), stamina 15,1 (14), spirit 11,8 (12). Der K.o.-Bonus 15 zählt bei ~40 Ausschaltungen je Seite viel stärker als im Einzelgefecht und verschiebt Anteil von power/health nach charisma. Der K.o.-Bonus ist Chris-Vorgabe (13.12.), deshalb **nicht** angefasst. **Offener Punkt für den Review:** mit echter Kadergröße liegt Respawn bei k=2 (30,7 / 31,9) und k=3 (25,2 / 25,2) über der Pflichtschranke 25; das alte Format hatte bei k=2 schon 25,5 / 21,9 (nie so gemessen, weil das Werkzeug volle Kader nahm). Nach dem eingeführten Protokoll (volle Kader) liegt alles ≤ 18.

**Spieldauer** (`node scripts/miss-spieldauer-gebucht.mjs tdm --k=2,4,6 --saaten=1,7,42`): Wand k=6 **241 s** (4:01), Sechzigstel 246 s (3 Saaten gleich), k=2: 238/246/238 s, k=4: 246 s. Ziel etwa 4:00, Fenster 3 bis 5 min, keine Zeitlupe (Abspieltempo gleich).

### Fingerabdruck der Wertung (geänderte Zeilen)

`node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-schreiben` (alte Sollwerte vorher gesichert), Sollwerte in `data/generated/wertung-fingerabdruck-soll.json`:

- GESAMT `651201f3ecfb` → `cf85db924945` (93 Einträge); `TDM-GEFECHT` `b29ded6e81af` → `b2b4a7f85aea`; neue Schutzsumme `TDM-SERIE-ALT` `466810452eca` (7 Zeilen).
- Geändert: `disziplinProbe tdm` cdd5212b9d17 → 73c98fc2937c; `spiele tdm 1|7|42` f0753f1bbb8e → 10d1ca72355c, e65799ad7a99 → d6dca5885855, 8ecd7372e938 → 6d6f35d21a67; `spieleTdmGefecht 1|7|42` 9356499e6a9b → f29298298853, a20f183a4972 → 7335939e722e, e13b38906745 → 8ce6c829ae52.
- Neu (= die alten Werte Zeichen für Zeichen): `spieleTdmGefecht/serie-alt 1|7|42`, `spiele tdm/serie-alt 1|7|42`, `disziplinProbe tdm/serie-alt`. Alle übrigen Summen (TDM-EINZEL, TDM-SERIE-MAX5, TDM-GEFECHT-ALT, GAST-RUECKFALL-ALT, Mini-DM, alle anderen Disziplinen) unverändert.

### Prüfung

- `tests/tdm-format-respawn.test.ts` (9: 5 s Rückkehr, 1,5 s Schutz, Schlussphase ohne Rückkehr, Gleichstand, Verlängerung, Impact-Entscheidung, Determinismus, Ereignis-Info, „serie“ bit-gleich zu vor P7 für Saaten 1/7/42), `tdm-format-stempel`, `tdm-format-anker` (4), `tdm-team-text-dauer-regel`, `dauer-tdm-01-12` (Stempel „alt“), `format-varianten-29-11`, `arena-regie`, `arena-hud-kampf`, `arena-sonden-schluessel` (344 Sonden), `engine-module-konsistent`, `arena-eingabe-stabil/instabil`, Saisonwechsel-Wächter `scripts/pruefe-saisonwechsel-stempel.ts stempel` (0 Fehler).
- Wächter `node --import tsx scripts/pruefe-rangtreue-schranke.mjs`: bestanden (TDM 0,939 gegen Basislinie 0,929, +0,010; alle Disziplinen ok). Fingerabdruck `--node --soll-pruefen`: gleich Soll (GESAMT `cf85db924945`). `arena-node-runner-paritaet` 28 Tests grün (Playwright mit `PLAYWRIGHT_BROWSERS_PATH`, weil die installierte Version Chromium 1223 erwartet). `tsc --noEmit -p tsconfig.next.json` sauber.
- Sichtprüfung: `scripts/aufnahme-tdm-format-p7.mjs` (Modi `stills`, `film`, `verlaengerung`), Bilder unter `/mnt/project-files/tdm-benchmark-13-12/p7-format/`, Vergleichsliste siehe PR-Text.

### Sichtprüfung am echten Spielstand und Abgleich mit dem Mockup (Szenen 1, 2, 6)

Aufnahmen aus der echten App (Dev-Server auf einer Kopie des Spielstands, Spieltag 6 mit TDM und fertigem Vorlauf, Saison mit den Stempeln `arenaKern` und `tdmFormat` auf „neu“ von Hand gesetzt, weil ein laufender Spielstand das Format erst nach dem Saisonwechsel bekommt), 1920×1080 und 2560×1440, Ordner `/mnt/project-files/tdm-benchmark-13-12/p7-format/`: `format-anpfiff-*`, `format-rueckkehr-*` (Regie-Kamera) und `format-rueckkehr-totale-*` (feste Totale mit Wartemarke und Schutzring), `format-schluss-*` und `format-schluss-totale-*` (Streifen „Letzte 30 Sekunden“, Tore zu), `format-verlaengerung-*` (QA-Lauf mit verkürzter Spielzeit, damit ein Gleichstand sicher vorkommt), `format-ende-*`, Video `tdm-respawn-p7-film.mp4` (ganzes Spiel bei Tempo 4×, 1920×1080), Messprotokoll `format.json` (kein Seitenscroll, nichts außerhalb des Fensters, kein abgeschnittener Text, keine Überlappung der Hauptteile in allen Bildern).

| Szene | drin | angepasst | fehlt (gehört zu späteren Schritten) |
|---|---|---|---|
| 1 Anpfiff | Scorebug mit „TDM · RESPAWN“ und 4:00, Regelzeile, Spielstand-Balken, Karten mit Rolle und Eignung, Respawn-Licht an beiden Toren | Zeile unter der Uhr „bereit · Ausschaltungen“ statt „Respawn nach 5 s · 1,5 s Schutz“ (die Regel steht in der Regelzeile); Bühne ist die gemalte P4-Bühne (rechteckig), nicht die ovale des Mockups | Anpfiff-Karte des Schiedsrichters, Kommentatorenfeld „Gorrak & Vex“ (P9, P10) |
| 2 Mittelphase | Kartenzeile „Rückkehr in 5 s“, „Geschützt“; Wartemarke „↻ Name N s“ am eigenen Tor, Schutzring um den Rückkehrer; Regie-Kamera zoomt auf den Kampf | Wartende sind am Tor ausgeblendet statt als eigene Figur gezeigt (keine neue Animation) | Revanche-Banner, Etiketten-Kommentar, Support-Werte, Heiler-Figur mit „heilt“ (P6, P8, P9) |
| 6 Schlussphase | Streifen „Letzte 30 Sekunden · keine Rückkehr mehr · die Tore sind zu“, Tore der Bühne geschlossen, Uhr 0:27, in der Verlängerung gold „Verlängerung · die nächste Ausschaltung entscheidet“ | Streifen ist die letzte Zeile des Spielstands (rot), nicht ein schwebendes Banner mit großem Spielstand 16 : 16 (das hätte den Spielstand überdeckt); Spielstand steht im Scorebug | „On Fire!“-Einblender in dieser Lage (kam in den Aufnahmen nicht vor), Schiedsrichter-Zeile „Tore zu“ |

Bei der Sichtprüfung gefunden und behoben: (1) der Format-Streifen lag hinter dem Scorebug (jetzt in ihm), (2) die Regelzeile nannte noch „gewonnene Gefechte (Serie …)“ und „Gleiche Summe = Unentschieden“ (jetzt Text für Respawn, ohne Unentschieden), (3) die Endstand-Tafel zeigte „0:00 gespielt“ (jetzt „4:00 gespielt“, mit Verlängerung länger). Beobachtung, nicht von P7: bei stark herangezoomter Regie-Kamera zeigt der Boden der gemalten Bühne die Kachelfugen (Übersicht ohne Zoom sauber); gehört zu P4/P5.

### Offene Punkte

1. ~~Pp bei echter Kadergröße k=2 und k=3 über der Pflichtschranke 25~~ erledigt in P7b (siehe unten): jetzt k=2 20,9 / 19,6, k=3 17,0 / 18,4.
2. Messwerkzeuge `miss-tdm-gefecht-abnahme.mjs`/`tdmGefechtEinfluss` nahmen bisher volle Kader; für andere Disziplinen mit „Kader auf k kürzen“ prüfen, ob dieselbe Lücke besteht.
3. Laufender Spielstand bekommt das Format erst nach dem nächsten Saisonwechsel; Aufnahmen mit handgesetztem Stempel.
4. `FORMAT_VARIANTEN.tdm` ist `freigegeben: false` (kein Ziehen je Spiel, Hauptformat Respawn): Last Team Standing könnte später als dritte Kennung dazukommen.

## P7b: Pp-Abweichung des Respawn-Formats bei kleinen Kadern (Stand 13.12.)

Wertungs-Schritt, nur Format Respawn. Auftrag: Pp bei echter Kadergröße (k=2 und k=3) von 30,7 / 31,9 und 25,2 / 25,2 unter die Pflichtschranke 25 bringen, ohne rho (je Spiel, Median) unter 0,85 zu drücken und ohne die Spieldauer zu ändern. **Nicht angefasst:** K.o.-Bonus 15 (Chris-Vorgabe), Präsenz 0,5, die Eignungsmatrix, das Serie-Format (Stempel „alt“, Schutzsumme `TDM-SERIE-ALT` unverändert).

### Ursache (Budget-Methode)

Ist-Anteile je Attribut gegen das Matrixgewicht (Matrix: power 28, health 20, stamina 14, spirit 12, charisma 10, determination 6, intelligence 6, awareness 2, torment 2). k=2, Strom 0, vorher: power 21,0 (−7), health 13,1 (−6,9), charisma 17,1 (+7,1), spirit 17,6 (+5,6), stamina 15,7 (+1,7). Die Kanäle Befehl (charisma) und Deckung (spirit) tragen im Respawn-Spiel zu viel, Wucht (power) und Stand (health) zu wenig. Grund: im Respawn-Spiel zählt der K.o.-Bonus über etwa 40 Ausschaltungen je Seite, und jedes Plus am Befehl macht jeden Schlag stärker, also mehr Ausschaltungen. Dazu sind die Kanalstärken (Spreizung 3, kappaWege 0,25) für das Einzelgefecht gezogen; im Respawn-Spiel schlägt die spitze Wirkung der taktischen Kanäle stärker durch als die gleichmäßige Wirkung über die Gesamteignung.

Was nicht hilft (gemessen): mehr Wucht (`hebel.wucht` 5 bis 14) verschlechtert power sogar (Sättigung), mehr Stand (8 bis 30) bewegt health kaum. Der Hebel, der trägt, ist die **Gesamtstärke der Kanäle**: Spreizung 3 → 2 (Strom 0, n=48: k=2 30,7 → 22,3, k=3 25,2 → 18,3) und kappaWege 0,25 → 0,12 (die taktischen Kanäle folgen weniger der einzelnen Fähigkeit). Die Feinwerte (`stand` 6,5 → 8, `befehl` 4 → 3,5, `deckung` 6 → 5) sind kleine Korrekturen in dieselbe Richtung; eine Zufallssuche über alle Hebel (24 Kandidaten, n=96) fand nichts Besseres, k=2 liegt bei jeder Wahl um 19 bis 22 (Rauschboden bei zwei Kämpfern je Seite).

### Änderung (nur Motor, `arena-engine/82-02`)

- Neues Feld `TDM_RESPAWN_GRUND.kanal` überschreibt Felder von `TDM_GEFECHT` **nur im Respawn-Pfad** (`tdmRespP()`, gelesen von `tdmGefechtRespawn` und `tdmSchlagwechselRespawn`; `tdmKaempfer` bekommt die Werte als sechsten Parameter): `kanal: { spreizung: 2, kappaWege: 0.12, hebel: { stand: 8, befehl: 3.5, deckung: 5 } }`. Das Best of 3 und das Einzelgefecht lesen `TDM_GEFECHT` unverändert (Test: Serie bleibt bit-gleich, Saat 7 `4de5dde9964a`).
- Messhebel: `tdmRespawnParameter({kanal: {...}})` ersetzt die Kanalwerte (`kanal: {}` rechnet exakt wie vor P7b), `--respawn='{"kanal":{...}}'` am Messwerkzeug.
- Nicht berührt: K.o.-Bonus, Präsenz, Rückkehr (5 s), Schutz (1,5 s), Schlussphase, Verlängerung, alle Zeiten.

### Vorher / nachher

Messung wie in P7: `OLY_FORM_MODUS=echt`, Pp mit `--nur-pp --pp=48 --pp-je-seite=2..6 --node --abschneiden` (echte Kadergröße), rho mit `8 --je-seite=2..6 --node --abschneiden` (30 Paare × 8 Spiele, Median), Saatströme 0 / 10000000.

| k | Pp vorher | Pp nachher | Pp nachher, dritter Strom 4242424 | rho vorher | rho nachher |
|---|---|---|---|---|---|
| 2 | 30,7 / 31,9 | **20,9 / 19,6** | 20,2 | 0,912 / 0,925 | 0,950 / 0,950 |
| 3 | 25,2 / 25,2 | **17,0 / 18,4** | 14,8 | 0,943 / 0,943 | 0,943 / 0,932 |
| 4 | 18,4 / 21,0 | 9,7 / 12,4 | 13,7 | 0,951 / 0,952 | 0,958 / 0,959 |
| 5 | 17,5 / 16,7 | 11,3 / 11,4 | 10,9 | 0,960 / 0,959 | 0,952 / 0,959 |
| 6 | 13,9 / 17,1 | 10,2 / 11,1 | 11,4 | 0,953 / 0,951 | 0,958 / 0,960 |

- **Pp, volle Kader** (Vergleich mit den alten Dokumenten): k=2 17,4 / 18,0 → 13,6 / 13,9; k=3 17,7 / 17,4 → 11,3 / 11,7; k=6 17,0 / 15,5 → 7,8 / 11,4.
- **rho:** jedes k über 0,93 (Schranke 0,75, Ziel 0,85); k=2 deutlich höher (0,950 statt 0,912/0,925), k=3 (0,943/0,932) und k=5 (0,952/0,959) im Rauschen des Vorher-Stands, k=4 und k=6 etwas höher. Paare unter 0,80 bei k=2: 7 und 5 von 30 (vorher 5 und 7), bei k=3: 3 und 0, sonst 0. Star auf Rang 1: k=2 88,3 / 90,8 %, k=6 85,8 / 84,2 %; Paartreue (Abstand ≥ 15) 100 %. **Kopfwert** (`miss-alle-disziplinen.mjs --node 24 tdm`, echte Aufstellung k=6): rho je Spiel **0,940** (vorher 0,930), Spannweite 0,051, rho Saison **0,979** (vorher 0,965).
- **Ist-Anteile k=2, Strom 0, nachher:** power 23,5 (28), stamina 15,8 (14), spirit 14,8 (12), health 14,1 (20), charisma 11,5 (10); k=6: power 27,6, stamina 16,7, health 16,6, spirit 11,8, charisma 10,6. Charisma und spirit sind jetzt auf der Matrix, übrig bleibt bei k=2 ein Rest bei health (−6) und power (−4,5).
- **Spieldauer** (`miss-spieldauer-gebucht.mjs tdm --k=2,4,6 --saaten=1,7,42`): Sechzigstel 246 s bei k=2, 4 und 6 in allen drei Saaten (unverändert), Wand k=6 242 s (vorher 241); keine Zeitlupe.

### Anker neu gemessen

Die Kanäle verschieben die Verteilung des Anteils und der Ausschaltungs-Marge leicht: `scripts/werte-tdm-respawn-anker.ts 6 --schreibe` neu gelaufen. Marge-Median k=2..6: 8 / 13 / 19 / 23 / 26 (vorher 9 / 15 / 19 / 23 / 27), p95 k=6 68,1 (vorher 71,5). Prüfung auf Strom 4242424: PP-Mittel Einzelgefecht gegen Respawn 1,69/1,70, 1,48/1,49, 1,43/1,45, 1,58/1,59, 1,51/1,52 (k=2..6), p90 innerhalb 0,07: „ANKER STIMMEN“. Geändert: `data/generated/dauer-wert-faktor.json` (`tdm-respawn`) und `data/generated/ergebnis-skala-kalibrierung.json` (`tdm.duellRespawn`).

### Fingerabdruck der Wertung (geänderte Zeilen)

`node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-schreiben`: GESAMT `cf85db924945` → `541c8f0b5bd9`; `TDM-GEFECHT` `b2b4a7f85aea` → `d860d1309c50`. Geändert (genau die neun Respawn-Zeilen aus P7): `spiele tdm 1|7|42` 10d1ca72355c → 521e5189de47, d6dca5885855 → 8e6d3fcf0045, 6d6f35d21a67 → 921f0533665b; `disziplinProbe tdm` 73c98fc2937c → 1d7d43279ac0; `spieleTdmGefecht 1|7|42` f29298298853 → 49f60e843b13, 7335939e722e → d81d95500770, 8ce6c829ae52 → e128b2bb1976. **Unverändert:** `TDM-SERIE-ALT` (alle sieben Zeilen), TDM-EINZEL, TDM-SERIE-MAX5, GAST-RUECKFALL-ALT, alle anderen Disziplinen.

### Prüfung

`tests/tdm-format-respawn.test.ts` (10; neu: Kanalwerte nur im Respawn-Pfad, Serie bit-gleich; die Saaten des Impact-Tests 5/19/22 → 3/9/15, weil sich mit den neuen Kanälen die Gleichstände verschoben haben), `tdm-format-anker`, `tdm-format-stempel`, `engine-module-konsistent`, `arena-sonden-schluessel`, `arena-regie`, `arena-hud-kampf`, `dauer-tdm-01-12`, `tdm-team-text-dauer-regel`, `format-varianten-29-11`: 98 Tests grün.

## P7c: Fixes aus dem Opus-Review und Hochheben auf main (Stand 15.12.)

P7 und P7b (Commits des Bundles `wt-tdm-p7b`) liegen jetzt auf dem Stand von main (nach P4b Frost, #2282). Konflikte nur in Stempelketten (`stempleTdmFormat` neben `stempleArenaKern`, in `save-repository.ts` außen), Registern (`format-varianten-anzeige.ts`, `olyDataTypes.ts`, `.env.example`, compose), HUD (`ArenaHudErlebnis.tsx`: Zeitfahr-Klassen und Kampf-Banner beide behalten) und der Sonden-Fixture (344 Schlüssel).

Änderungen gegenüber dem Bundle:

1. **Rückkehr nach dem Fall-Takt geprüft** (`tdmSchlagwechselRespawn`, `arena-engine/82-02`): bisher blieb liegen, wer zwischen 0:37 und 0:30 fiel (die Rückkehr hätte hinter 0:30 gelegen). Jetzt entscheidet der Fall-Takt: `k.rueckTakt = t <= Q.rueckLetzt ? t + 1 + Q.rueck : null`. Wer vor 0:30 fällt, kommt zurück, auch wenn die Rückkehr schon in die Schlussphase reicht; wer in den letzten 30 s fällt, bleibt liegen. Tests angepasst (`tdm-format-respawn`: Prüfung auf den Fall-Takt, später Fall ohne Rückkehr).
2. **`formatVarianteFuer(gameState, "tdm", …)` gibt immer die Antwort des Stempels** (`lib/resolve/format-varianten.ts`), nicht mehr im Nicht-Battle-Modus den Standard. Hash, Anker und Abfrage lesen dieselbe Funktion (`tdmFormatIdFuer`); Test in `tdm-format-stempel`.
3. **Letzter Gleichstandsbrecher:** ist selbst der Team-Impact auf drei Stellen gleich, entscheidet `|saat| mod N` (deterministisch, nie ein gebuchtes Unentschieden).
4. **`HUD_RANGTREUE_JE_SPIEL.tdm`** 0,93 → 0,94 (gemessen 0,940 in P7b).
5. Hinweis für P10: Verletzte dürfen nach P10 nicht zurückkehren (heute gibt es im Gefecht keine Verletzung).

**Fingerabdruck der Wertung** (neu geschrieben, `--soll-schreiben`): GESAMT `651201f3ecfb` (main) → `c8b6a90a868d`. Geändert sind genau die neun TDM-Respawn-Zeilen (`spiele tdm 1|7|42`, `disziplinProbe tdm`, `spieleTdmGefecht 1|7|42`, Summe `TDM-GEFECHT`); alle anderen Schutzsummen, auch `TDM-SERIE-ALT`, `TDM-EINZEL`, `TDM-SERIE-MAX5` und alle Zeitfahren-Summen, sind gleich geblieben.

**Freischaltung und Messung (Chris 15.12.: „kein Messen jetzt, alles am Ende messen, wenn wir mit den Features glücklich sind“):** Das Format ist auf dem Server **aus**, bis es freigegeben ist: `deploy/hetzner/docker-compose.yml` setzt `OLY_TDM_FORMAT` auf den Standard `alt` (Best of 3 wie gehabt), der laufende Spielstand bekommt den Stempel `alt`. Freischalten heißt `OLY_TDM_FORMAT=neu` in `deploy/hetzner/.env` (neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel); Rückweg `alt`. **Vor der Freischaltung** (nicht gemessen) sind nötig:

- Pp-Abweichung des Respawn-Formats je k=2..6, zwei Saatströme (`scripts/messe-arena-einfluss.mjs`, n=48, `OLY_FORM_MODUS=echt`): etwa 10 bis 20 Minuten. Pflicht ≤ 25, zuletzt 9,7 bis 20,9.
- rho je Spiel (`scripts/miss-alle-disziplinen.mjs --node 30 tdm` bzw. `pruefe-rangtreue-schranke.mjs`): etwa 20 bis 30 Minuten. Ziel über 0,80, zuletzt 0,940.
- Dauer (`scripts/miss-spieldauer-gebucht.mjs`): wenige Minuten. Zuletzt 4:01 bis 4:06.

**Anzeigetexte (P7c, nur Anzeige, Fingerabdruck unverändert):** Im Respawn-Format meldet das Ticker-/Einblender-Wort „X fällt — kommt in 5 s zurück.“ (vor 0:30) bzw. „X fällt — bleibt liegen.“ (letzte 30 s) statt „raus aus dem Kampf!“. FIRST BLOOD steht beim ersten Fall (der Einblender bleibt einige Sekunden stehen, bei Tempo 4 liegt dann schon der Spielstand 0:4 darunter). Die Scorebug-Marke kommt aus dem Disziplinnamen des Spieltags (`formatAnzeigeFuer`), im echten TDM-Spieltag also „TDM · Respawn“ (Test `tdm-format-stempel`); in den Aufnahmen aus der Spielstandkopie steht „Mini DM · Respawn“, weil TDM dort nur per `setDisc` eingeschoben ist.

## P8a: Körper nach Rolle (Stand 15.12.)

Chris 14.12.: Die Figuren stehen dynamisch nach Rolle. Fernkämpfer halten Abstand, Heiler bleiben hinten bei ihren Leuten, Nahkämpfer gehen vorn rein, Assassinen laufen außen herum. Kein Knäuel in der Mitte, sichtbar wer wen trifft. **Nur im Format „Respawn“** (also hinter dem Stempel `tdmFormat`, Server-Standard `alt`); die Serie und das Einzelgefecht rechnen Zeichen für Zeichen wie vorher (Schutzsummen `TDM-SERIE-ALT`, `TDM-EINZEL`, … unverändert). Heilen, Abfangen und Support kommen erst in P8b, nichts davon ist hier gebaut.

**Rolle:** je Kämpfer `k.rolle` (nahkampf, fernkampf, magie, heiler, assassine) aus `data/generated/kampfrollen.json`, in der Rechnung immer aus der Tabelle (`tdmKoerperRolleVon`, unabhängig vom Anzeige-Stempel `arenaKern`, der nie eine Wertung ändert; ohne Eintrag das alte Raten über `fern`/Heiler-Tags). Gruppen: Nahkampf und Rolle ohne Eintrag verhalten sich wie bisher, Fernkampf und Magie gelten als „fern“. Die Anzeige liest die Rollen aus einer WeakMap am Gefecht (`TDM_KOERPER_ROLLEN`), nicht aus dem Protokoll.

**Was sich in der Rechnung ändert (nur Ort und Reichweite, Kanäle, Schaden, K.o. und Präsenz bleiben gleich), Konstanten `KZW_KOERPER` in `arena-engine/82-01`:**
- **Startaufstellung** (`kzwStartTdmKoerper`): Reihen von vorn nach hinten, vorn die Nahkämpfer mit den Assassinen an den Enden, dahinter Fernkampf und Magie, ganz hinten die Heiler (erste Reihe 340 Punkte von der Feldmitte, also an den Spawn-Säulen und mit gut 600 Punkten Abstand zwischen den Teams; 95 Punkte je Reihe, 92 je Platz); leere Reihen entfallen. Im Körper-Modus ist das Feld oben und unten um 45 Punkte breiter (Platz für eine Front statt eines Haufens).
- **Fernkampf und Magie:** stellen sich 230 Punkte vor das Ziel (auf der Linie zu ihrem bisherigen Ort, leicht gefächert) und nie weiter vor als der Schwerpunkt der eigenen Nahkämpfer minus 110 (gemessen im Protokoll: Fern/Magie stehen im Mittel 170 bis 250 Punkte hinter der eigenen Front, auch wenn der Kampf am Heimtor liegt, soweit die Wand es zulässt). Sie treffen bis 290 Punkte (Schusslinie), Nahkämpfer wie bisher nur am erreichten Platz (rund 65 Punkte).
- **Heiler:** warten 150 Punkte hinter dem Schwerpunkt der eigenen Nahkämpfer, untereinander 76 Punkte gefächert; Reichweite 210. Mischfiguren (Heil-Tag, aber Bild Nahkampf, z. B. Sir Percival) kämpfen vorn, Rolle „heiler“ gilt nur für die reinen Heiler.
- **Assassinen:** gehen nicht auf den Gegner zu, sondern zur Rückseite ihres Ziels (69° neben der Rückachse, außen), die Anzeige zeichnet den Weg als Bogen nach außen.
- **Mehr Luft im Nahkampf (gegen das Knäuel):** Nahkämpfer und Assassinen stehen 58 Punkte vom Ziel (Schlagdistanz, im Protokoll 66 bis 72 Punkte, also rund 1,5 m) und mindestens 58 Punkte voneinander (`KZW_KOERPER.nah`); Gegner kommen nur durch die Front-Regel zusammen, nicht durch Dichte; Fokusfeuer ist im Körper-Modus schwächer gewichtet (`ziel.fokusMind`), damit jeder eher den Gegner seiner Bahn nimmt. Gemessen im Protokoll (9 Spiele): mittlerer Schlagabstand Nahkampf 66 bis 72, Assassine 63 bis 65, Fernkampf 136, Magie 197 bis 222, Heiler 114.
- **Zielwahl nach Rolle mit Neubewertung** (Chris 15.12.: „Top-Prio, dass die Figuren dynamisch umsetzen, was wir ihnen geben“; `kzwWahl`, Gewichte `KZW_KOERPER.ziel`): die Assassine bekommt +0,9 auf Fernkämpfer, Magier und Heiler als Ziel (sie jagt die Schwachen hinten); Fernkämpfer und Magier +0,5 auf den, der sie angeht; Heiler +0,4 mal Nähe (der Nächste). **Neubewertung:** ein Ziel jenseits eines Schritts (312 Punkte) wird für Nahkämpfer und Assassine um 0,8 abgewertet; ein Ziel, dem die Figur schon nachläuft, ohne heranzukommen (letzter Takt nicht erreicht und dem Ziel nicht mindestens 25 Punkte näher), um 1,4: sie priorisiert um. **Sichtbar:** neues Ereignis `zielwechsel` (Wichtigkeit 2): Pfeilstrich zum neuen Ziel, Ring am Ziel, „Neues Ziel: Name“; gemeldet wird der Wechsel durch Nicht-Herankommen oder die erste Jagd der Assassine auf einen Fernkämpfer/Heiler, je Figur 6 Takte Pause und im ganzen Gefecht höchstens alle 5 Takte (etwa 0 bis 7 je Spiel).
- **Front-Regel** (zweite PM-Sichtung 15.12.): ein Nahkämpfer (nicht die Assassine) verlässt die Linie nur für ein Ziel innerhalb 230 Punkten (`KZW_KOERPER.nah.leine`); sonst rückt er mit seinem Team 170 Punkte je Takt vor (`vorstoss`), nie über sein Ziel hinaus und in der eigenen Bahn (steht er neben dem Ziel, läuft er quer), und schlägt dabei nicht. Das Duell in der Mitte gilt nur innerhalb der Leine. **Prüfmaß:** in Takt 7 liegen von den gegnerischen Nahkämpfern (ohne Assassinen) so viele hinter der eigenen Front (Schwerpunkt der eigenen Nahkämpfer): in 9 Spielen und 17 Seiten im Mittel 0,8, höchstens 3, bei 16 von 17 Seiten höchstens 2. Die eine Seite mit drei Gegnern hinter der Front (Spiel 1) ist nicht näher untersucht; Front-Feinschliff bleibt P8c.
- **Duell in der Mitte** (zwei, die sich gegenseitig angehen, treffen sich auf halbem Weg) gilt nur noch, wenn beide Nahkämpfer sind.
- **Rempler** (neues Ereignis `rempler`, Wichtigkeit 2, Etikett „koerper“): ein Nahkämpfer, der auf seinem Weg (mindestens 150 Punkte) neben einen anderen gegnerischen Nahkämpfer gerät als sein Ziel, rempelt ihn an. Selten (je Figur 40 Takte, im ganzen Gefecht 30 Takte Pause, etwa 3 je Spiel), **ohne Wirkung auf Schaden oder Reichweite**, nur Anzeige: Stoßring, zwei Staubstriche, „Rempler“, Kamera auf beiden (die Regie bekommt das Ereignis mit Ort beider Figuren).

**Anzeige** (`arena-engine/82-02`, Block `<hash-aus>` „KÖRPER NACH ROLLE“, aufgerufen aus `70-01`):
- **Schuss mit Schusslinie:** jeder Schlag eines Fernkämpfers, Magiers oder Heilers (Treffer, Schwachstelle, daneben) bekommt sein Geschoss: Pfeil (Bogen), Leuchtspur (Schusswaffe, Kanone), Kugel in Seitenfarbe (Zauber, Stab, Instrument), helle grüne Kugel (Heiler). Der Schuss fliegt in 0,2 s vom Schützen zum Ziel, mit Mündungsblitz und Einschlagfunken; ein Fehlschuss fliegt am Ziel vorbei und verblasst. Die Zielstriche (`zeichneTdmZiele`) sind für diese Rollen durchgezogen und heller statt gestrichelt.
- **Block:** ein Fehlschlag eines Nahkämpfers gegen einen Nahkämpfer wird als Block gezeigt (Funkenbogen am Ziel, kurzes Aufbäumen; kein Schwebetext, der stapelte sich); keine neue Rechnung, die Aktion „daneben“ ist jetzt sichtbar.
- Lese- und Aufnahme-Hebel: `window.__arena.tdmKoerper("alt"|"neu"|null)` (rechnet den Stand davor), `tdmKoerperStand()` (Rollen je Figur, laufende Effekte), `tdmKoerperFriere(true|false)` (Standbild der Effekte).

**Prüfung:** Tests `tests/arena-kern-tdm-ereignisse`, `tdm-format-respawn` (Verlängerungs-Test sucht Saaten 3 bis 237, weil sich die Spiele geändert haben), `arena-regie`, `arena-sonden-schluessel` (drei neue Schlüssel), `messcache`, `tdm-format-anker` grün. Aufnahmeskript `scripts/aufnahme-tdm-koerper-p8a.mjs` (Bilder und Rollen-/Effekt-Protokoll aus der echten App bei 1920×1080 und 2560×1440, Bilder unter `/mnt/project-files/tdm-p8a/`).

**Fingerabdruck der Wertung** (neu geschrieben, `--soll-schreiben`): GESAMT `c8b6a90a868d` (P7c) → `c955c324e0e6`. Geändert sind genau dieselben neun TDM-Respawn-Zeilen wie in P7/P7c (`spiele tdm 1|7|42`, `disziplinProbe tdm`, `spieleTdmGefecht 1|7|42` und die Summe `TDM-GEFECHT`); `TDM-SERIE-ALT`, `TDM-EINZEL`, `TDM-SERIE-MAX5`, `TDM-GEFECHT-ALT` und alle anderen Disziplinen bleiben gleich.

**Nicht gemessen (Chris 15.12.: alles am Ende, wenn wir mit den Features zufrieden sind).** Ausstehend wie bei P7: Pp je k=2..6 (Pflicht ≤ 25), rho je Spiel (über 0,80, zuletzt 0,940), Dauer. Fernkämpfer und Heiler stehen jetzt weiter hinten und treffen später; ob das die Pp-Abweichung bei kleinen Kadern verschiebt, zeigt erst die Messung. Hebel dafür: `KZW_KOERPER.fern.halt/reich`, `heiler.reich`, im Zweifel `tdmKoerper("alt")` zum Vergleichen.

**Vorschlag P8c (Chris-Ideen 15.12., noch nicht gebaut, ändert die Wertung):** Fernkämpfer weichen langsamen Nahkämpfern aus (Kiten), aber wer zielt und schießt, bewegt sich langsamer, damit sie nicht zu stark werden; angeschlagene Figuren ziehen sich zurück, bevorzugt zum eigenen Heiler; neu positionieren, wenn der Gegner zu viel Rüstung hat. Dazu gehören ein Regenerationswert je Figur, Rüstungsklassen und Resistenzen sowie zu den Zauberern passende Zauber-Animationen (Feuerblitz, Eiszauber statt Pfeil). Eigener Schritt mit Messung, weil Bewegung und Rückzug die Pp-Abweichung verschieben.

**Offen (P8b gebaut, siehe unten; P8c und später):** Heiler-Parität-Messung, Abprall-Bild für Fernkämpfer, eigene Animationen (Bogen spannen, Zauber wirken; die Figuren nutzen bis dahin ihre Angriffspose), Verletzte nach P10.

## P8b: Heilen, Abfangen, Support (Stand 15.12.)

Chris 14.12./15.12.: Heiler heilen sichtbar, Mitspieler fangen Schläge für andere ab, beides wird als **Support** gezählt (Spalte „Support“). Heiler dürfen weder benachteiligt noch übermächtig sein: die Heilung hängt am selben Maß wie der Schaden. Jede Figur bewertet in jedem Takt neu, was die Lage braucht; die Persönlichkeit ist nur ein Gewicht. **Nur im Format „Respawn“** (Stempel `tdmFormat`, Rückweg damit unverändert), Hebel `window.__arena.tdmSupport("alt")` rechnet den Stand von P8a. Das Einzelgefecht und die Serie rechnen Zeichen für Zeichen wie vorher (`TDM-SERIE-ALT`, `TDM-EINZEL`, `TDM-GEFECHT-ALT` unverändert).

**Wer macht was (Entscheidung je Takt, `kzwUnterstuetzung` in `arena-engine/82-01`, Zahlen `KZW_KOERPER.lage/.neigung/.weich`):** Nutzen = Lage × Neigung + Dranbleiben − Risiko (+ Beziehung). Keine Quoten und keine Schalter: wie viele heilen oder decken, ergibt sich aus der Lage.
- **Lage Heilen:** wie viel Leben dem Verletzten fehlt (ab 12 %), ob ihn ein Gegner angeht, wie nah er ist; ein zweiter Heiler am selben Patienten sieht den ersten (Lage × 1/1,8).
- **Lage Schützen:** wird ein Mitspieler angegangen, wie schutzbedürftig ist er (Heiler 0,5, Fernkampf/Magie 0,4, Rest 0,15, dazu fehlendes Leben), wie nah bin ich; wer schon deckt, senkt die Lage für die Nächsten.
- **Neigung** (Gewicht 0,5 bis 1,5 je Persönlichkeit, Schützen auch nach Robustheit der Figur): Beschützer und Bollwerk neigen zum Decken und Heilen, Draufgänger und Duellant zum Angreifen. **Klugheit** (Intelligence/Awareness) bestimmt, wie genau die Lage gelesen wird (fester Wurf, `KZW_ZWECK.lage`). **Dranbleiben** +0,15 für die laufende Handlung. **Beziehung** (Freund in Gefahr zieht an, Rivale als Ziel zieht an, höchstens ±0,3): der Haken `kzwBeziehung(A,B)` steht, liefert aber 0, weil der Motor noch keine Spieler-Beziehungen kennt.

**Heilen (`KZW_KOERPER.heilen`):** nur reine Heiler (Rolle „heiler“, Mischfiguren wie Sir Percival kämpfen vorn). Die Heilung ist **Wucht × Müdigkeit × Befehl × Trefferchance × (1 − Grunddeckung)**, also genau der Schaden, den der Heiler im Mittel machen würde (nur ohne die Deckung des Gegners), nie mehr als das fehlende Leben, nie auf Gefallene, nie auf sich selbst. In dem Takt schlägt der Heiler nicht zu. Er läuft hinter den Patienten (72 Punkte zur eigenen Seite) und heilt **nur auf höchstens 88 Punkte (2 m)**; bleibt er weiter weg, heilt er nicht. Die Heilung wirkt vor den Schlägen desselben Taktes. Im Impact zählt sie wie Schaden (Gutschrift 1,0 je geheilter Einheit), damit ein Heiler nicht schlechter dasteht als jemand, der Schaden macht. Ereignis `heilen` (Wichtigkeit 3, bei einem Patienten unter 30 % 5 und Etikett „rettung“, immer Etikett „support“).

**Abfangen (`KZW_KOERPER.schutz`):** ein Nahkämpfer, der einen bedrohten Mitspieler deckt, läuft zwischen den Schützling und den Angreifer (62 Punkte vom Schützling, zum Angreifer hin) und greift diesen an, wenn er dicht dran steht (92 Punkte), sonst steht er nur als Schutz da. Trifft der Angreifer den Schützling und der Decker steht auf höchstens 88 Punkten (2 m) am Schützling, fängt er **einen** Treffer je Takt mit Chance 0,3 (± Klugheit) ab: der Schaden trifft ihn mit seiner Deckung; danach braucht er 4 Takte, bis er wieder abfängt. Ereignis `abfang` (Wichtigkeit 5, Etikett „support“) steht **vor** dem Treffer-Ereignis, das jetzt den Decker als Ziel trägt. Im Impact Gutschrift 0,5 je abgefangener Schadenseinheit.

**Support-Zahl:** Teil des Impacts aus Helfen = geheilte Einheiten × 1,0 + abgefangener Schaden × 0,5, gezählt aus dem Ereignisstrom bis zum gezeigten Takt (Karte „Support“, Spalte im Blatt Leistung, Serie: über alle Gefechte). Ohne Heilen oder Abfangen steht 0,0.

**Anzeige (Block `hash-aus` in `82-02`):** Heilen: grüner Strahl mit wandernden Kreuzen vom Heiler zum Patienten, Ring und aufsteigende Kreuze am Patienten, „+n“ grün, der Heiler schaut zum Patienten. Abfangen: Schildbogen am Decker in Richtung Angreifer, Schutzlinie zum Schützling, Ring am Schützling, „Abgefangen!“ über dem Decker, danach der Treffer mit Blut und Zahl am Decker. Die Regie bekommt beide Ereignisse mit Ort beider Figuren und Satz („X heilt Y“, „X rettet Y mit einer Heilung“, „X fängt den Schlag von Z für Y ab“); Abfangen (5) wird angefahren (Mittel); Heilen (3) kommt ins kleine Fenster, die Hauptkamera schneidet nur bei „rettung“ (5) darauf. Sonde `tdmKoerperStand().fx` trägt jetzt je Effekt `wer`, `ziel` und `abstand` (Leinwandpunkte, 66 = 1,5 m).

**Zahlen aus dem Node-Motor (Standardkader, 10 Spiele, nur zur Plausibilität, keine Abnahme):** Abfangen im Mittel 27 je Spiel (21 bis 31), Heilen 20 (15 bis 33; der Standardkader hat nur einen schwachen Heiler, Seraph-11 mit Wucht 4,4, deshalb sind die Heilmengen klein), Ausschaltungen 42,4 gegen 48,6 ohne P8b (minus 13 %: der Schaden verteilt sich auf robustere Figuren, der Gesamtschaden sinkt nur um etwa 4 %). Abstände am Takt-Ende: Heilen 37 bis 88 Punkte, Abfangen bis 88. **Das minus 13 % bei den Ausschaltungen ist die Stelle, auf die die Schlussmessung (rho über 0,80, Pp ≤ 25, Dauer) besonders achten muss;** Hebel dafür: `schutz.p` (Chance), `schutz.warte` (Pause), `lage.angriff` (wie früh ein Decker lieber angreift), `heilen.ab`.

**Prüfung:** Tests `tests/tdm-support-p8b.test.ts` (Abstände höchstens 2 m, Heilen nur durch reine Heiler und nie über das volle Leben, Abfangen höchstens einmal je Decker und Takt und danach der Treffer auf den Decker, Wichtigkeit und Etiketten, Rückweg `alt`), `arena-regie` (Saat 123 gegen 22 getauscht, weil Saat 123 nicht mehr knapp endet; erlaubte Ereignisschlüssel um `heil` und `von` erweitert), `arena-sonden-schluessel` (neuer Schlüssel `tdmSupport`), `arena-kern-tdm-ereignisse`, `tdm-format-respawn`, `engine-module-konsistent` grün. Aufnahmeskript `scripts/aufnahme-tdm-support-p8b.mjs` (Bilder aus der echten App bei 1920×1080 und 2560×1440 mit Abständen, Bilder unter `/mnt/project-files/tdm-p8b/`; `AV_FAMILIE=3` nimmt die Kaderfamilie mit zwei Heilern, sonst hat der Spieltag-Kader keinen).

**Fingerabdruck der Wertung** (neu geschrieben, `--soll-schreiben`): GESAMT `c955c324e0e6` (P8a) → `617015e17fb8`, TDM-GEFECHT `399854b34cba` → `8883fe1de845`. Geändert sind genau dieselben neun TDM-Respawn-Zeilen wie in P7/P8a (`spiele tdm 1|7|42`, `disziplinProbe tdm`, `spieleTdmGefecht 1|7|42`); alle Schutzsummen (`TDM-SERIE-ALT`, `TDM-EINZEL`, `TDM-SERIE-MAX5`, `TDM-GEFECHT-ALT`) und alle anderen Disziplinen bleiben gleich.

**Nicht gemessen (Chris: alles am Ende).** Ausstehend: Pp je k=2..6 (Pflicht ≤ 25), rho je Spiel (über 0,80), Dauer, und die **Heiler-Parität** (Heiler und Nicht-Heiler gleicher Eignung müssen im Mittel gleich viel Impact und PP bringen; Abfangen darf Robuste nicht dauerhaft bevorzugen).

**Offen / nicht in P8b:** Regeneration, Puste und Rückzug zum Heiler (Konzept `kampfsystem-leicht-15-12.md`, Scheibe K3 und P8c), Beziehungen zwischen einzelnen Spielern (der Haken `kzwBeziehung` ist vorbereitet), eigene Heil- und Zauber-Animationen (die Figuren nutzen ihre Angriffspose), Verletzte nach P10.

**Sichtprüfung in der echten App (15.12., Aufnahmen 1920×1080 und 2560×1440, Ordner `/mnt/project-files/tdm-p8b/`, Messprotokoll `p8b.json`, Skript `scripts/aufnahme-tdm-support-p8b.mjs` mit `AV_FAMILIE=3`, weil Chris' Aufstellung keinen Heiler hat):** Abstände zwischen Akteur und Ziel am Effekt gemessen: Heilen 66, 68 und 82 Punkte, Abfangen 46, 66 und 71 Punkte (Grenze 88 = 2 m, also alles darunter). Heilstrahl, Kreuze und „Abgefangen!“ sind lesbar, die Support-Werte stehen in den Karten (z. B. Father Slurpentine 4,3 und 13,9, Murky 15,7 und 18,8). Die Regie fährt bei Abfangen auf das Ereignis (Mittel, Text „Murky fängt den Schlag von Steam Machine für Thraxis ab“). Nicht schön: die Figuren stehen bei diesem 6-gegen-6 mit fast nur Nahkämpfern weiter als Haufen in der Mitte (P8c, Front-Linie); die Figuren sind in der Aufnahmeumgebung Platzhalter-Bilder.

## P8c: Front-Linie, Rückzug und Ausweichen (Stand 15.12.)

Chris 14.12.: Die Figuren stehen dynamisch nach Rolle, kein Knäuel in der Mitte, sichtbar wer wen trifft. **Nur im Format „Respawn“** (Stempel `tdmFormat`), Hebel `window.__arena.tdmFront("alt")` rechnet den Stand von P8b; Serie, Einzelgefecht und alle anderen Disziplinen bleiben Zeichen für Zeichen gleich. Konstanten `KZW_KOERPER.front`, `.ziel2`, `.beziehung` in `arena-engine/82-01`.

**Was neu rechnet (alles im Format Respawn):**
- **Front-Linie:** die Nahkämpfer verteilen sich auf Bahnen quer zum Feld (84 Punkte Abstand, je Takt 70 % des Weges zur Bahn), solange kein Gegner innerhalb der Leine (230) ist. Verbündete halten 72 Punkte Mindestabstand (P8a: 58). Ein Nahkämpfer nimmt lieber die gegnerische Front als einen Fernkämpfer oder Heiler dahinter (Abzug 0,8 in der Zielwahl, wenn das Ziel mindestens 60 Punkte hinter dem Schwerpunkt der gegnerischen Nahkämpfer steht; Assassinen jagen sie weiter).
- **Heiler hinten:** auch beim Heilen mindestens 90 Punkte hinter dem Schwerpunkt der eigenen Nahkämpfer (sonst wie bisher 150 dahinter); kommt ihnen ein Gegner näher als 110, weichen sie aus.
- **Rückzug** (`kzwRueckzug`): wer unter 35 % Leben fällt und einen lebenden Heiler hat, zieht sich zu ihm zurück (58 Punkte vor ihm), schlägt dabei nicht, bis 60 % Leben oder höchstens 8 Takte, danach 10 Takte Pause; der Heiler sieht ihn bevorzugt (+0,25 Lage). Er deckt in der Zeit niemanden (kein Abfangen). Ohne Heiler (oder mit `tdmSupport("alt")`) gibt es keinen Rückzug.
- **Ausweichen (Kiting):** ein Fernkämpfer oder Magier (und ein Heiler, der nicht heilt), dem ein gegnerischer Nahkämpfer näher als 150 (Heiler 110) kommt, weicht 140 Punkte aus (ein Normalschritt ist 240) und zielt in dem Takt nicht („wer zielt, bewegt sich langsamer“); danach 3 Takte Pause, nicht in der Wandnähe (80 Punkte).
- **Freund/Rivale:** Haken `kzwBeziehung(A,B)` liest `Kämpfer.beziehung[Name]` (-1 bis 1, aus dem optionalen Spielerfeld `beziehungen`) und zieht die Zielwahl um höchstens ±0,2 (Rivale lieber, Freund weniger gern). **Es gibt im Motor noch keine Datenquelle für Spieler-Beziehungen** (Rivalität liegt bisher nur auf Teamebene, `lib/rivalries`), bis dahin ist der Einfluss 0 und der Fingerabdruck unberührt.

**Neue Ereignisse (nur Anzeige und Regie, Etikett „koerper“):** `rueckzug {wer, ziel = Heiler}` (Wichtigkeit 3, gemeldet im ersten Takt: grüner Strich zum Heiler, „Rückzug“, Eintrag im Verlauf) und `ausweichen {wer, ziel = Gegner}` (Wichtigkeit 2, „Weicht aus“, im ganzen Gefecht höchstens alle 3 Takte gemeldet; die Bewegung geschieht immer). Kein Anlauf-Ereignis mehr für sie.

**Namenskürzel:** in der Raute (`kr`) werden Kürzel, die sich überlappen würden (weniger als 30 Punkte seitlich und 9 Punkte hoch auseinander), wie in der alten Bühne um eine Zeile (10 Punkte) nach unten gestaffelt (`70-01`, reine Zeichnung).

**Werte aus dem Node-Motor** (`scripts/messe-tdm-front-p8c.mjs`, Standardkader aller fünf Kaderfamilien, 15 Spiele; Familie 3 mit zwei Heilern, 10 Spiele; **keine Messung im Sinn der Abnahme**), alt = P8b, neu = P8c:

| | alt (alle) | neu (alle) | alt (Fam. 3) | neu (Fam. 3) |
|---|---|---|---|---|
| Heiler hinter dem Schwerpunkt der eigenen Nahkämpfer (Mittel, Punkte) | 172 | 162 | 170 | 164 |
| Takte mit einem Gegner unter 120 Punkten am Heiler | 59 % | 45 % | 51 % | 50 % |
| Mittel zum nächsten Verbündeten (Punkte) | 90 | 93 | 101 | 97 |
| Verbündetenpaare unter 70 Punkten | 19,5 % | 14,3 % | 13,8 % | 11,6 % |
| Streuung der Nahkämpfer quer zur Front (Punkte) | 41 | 52 | 42 | 49 |
| Abstand beim Treffer, Nahkampf (Mittel, Punkte; 88 = 2 m) | 68 | 77 | 67 | 72 |
| Abstand beim Treffer, Fernkampf / Magie (Mittel) | 203 / 206 | 207 / 224 | – / 207 | – / 224 |
| Abstand beim Treffer, Heiler (Mittel) | 108 | 129 | 120 | 130 |
| Rückzüge / Ausweichen je Spiel | 0 / 0 | 2,3 / 2,0 | 0 / 0 | 10,8 / 8,1 |
| Ausschaltungen je Spiel | 52,3 | 49,9 | 40,3 | 35,7 |

Ehrlich gelesen: die Linie ist breiter und die Verbündeten stehen weniger dicht, die Heiler stehen etwas seltener im Gefecht, aber 6 gegen 6 mit fast nur Nahkämpfern bleibt ein dichter Kampf in der Mitte (die Hälfte der Takte hat noch einen Gegner nahe am Heiler, meist beim Heilen eines Verletzten an der Front). **Die Ausschaltungen sinken bei den Kadern mit Heilern um etwa 11 % (Rückzug und Ausweichen nehmen Schläge aus dem Gefecht): auf diese Stelle muss die Schlussmessung (rho über 0,80, Pp ≤ 25, Dauer 3 bis 5 Minuten) achten.** Hebel: `front.rueckAb/rueckMax/rueckWarte`, `front.gefahr/weg/warte`, `front.abstand`, `ziel2.hinterFront`.

**Prüfung:** `tests/tdm-front-p8c.test.ts` (Rückzug nur zu einem Heiler der eigenen Seite und ohne Schlag in dem Takt, Ausweichen nur durch Fern/Magie/Heiler vor einem gegnerischen Nahkämpfer, Heiler im Mittel über 110 Punkte hinter der Front, Rückweg `alt`), dazu `tdm-support-p8b`, `arena-regie`, `arena-kern-tdm-ereignisse`, `tdm-format-respawn`, `arena-sonden-schluessel` (neuer Schlüssel `tdmFront`, 351 Sonden), `engine-module-konsistent`.

**Fingerabdruck der Wertung** (neu geschrieben, `--soll-schreiben`): GESAMT `617015e17fb8` (P8b) → `977e2b648f9b`, TDM-GEFECHT `8883fe1de845` → `5054e32b4b1a`; geändert sind genau dieselben neun TDM-Respawn-Zeilen wie in P7/P8a/P8b (`spiele tdm 1|7|42`, `disziplinProbe tdm`, `spieleTdmGefecht 1|7|42`) und die Summe `TDM-GEFECHT`; alle Schutzsummen und alle anderen Disziplinen bleiben gleich.

**Restpunkte aus der PM-Sichtung (15.12., kommen in einen frischen Folge-Thread):** (1) Zwei Knäuel bleiben sichtbar (Fällt die eigene Front, landen die Gegner an den Heilern; 6 gegen 6 mit fast nur Nahkämpfern bleibt dicht in der Mitte). (2) Die Schwebetexte „Rückzug“ und „Weicht aus“ überlagern sich mit Schadenszahlen. (3) Freund/Rivale wartet auf das Beziehungs-Konzept (PR #2329); bis dahin bleibt `kzwBeziehung` ohne Daten.

**Offen:** Messung (Pp je k=2..6, rho, Dauer, Heiler-Parität), Spieler-Beziehungen als Datenquelle, Regeneration und Rüstungsklassen, eigene Zauber- und Heilanimationen, Verletzte nach P10.

## P8d: Zweikämpfe statt Knäuel, Einblender versetzt (Stand 15.12.)

Restpunkte aus der PM-Sichtung von P8c. **Nur im Format „Respawn“ und nur mit Front** (Stempel `tdmFormat`); Rückweg-Schalter `window.__arena.tdmPaare("alt")` rechnet den Stand von P8c (Zeichen für Zeichen), Konstanten `KZW_KOERPER.paar` in `arena-engine/82-01`. Freund/Rivale ist nicht angefasst (wartet auf PR #2329).

**Was neu rechnet (Zielwahl der Nahkämpfer, `kzwWahl`):** ein Nahkämpfer (nicht die Assassine) nimmt lieber den Gegner **seiner Bahn** (je 100 Punkte seitlichem Abstand ab 40 Punkten kostet das Ziel 0,8) und ungern einen, den schon Mitspieler angehen (zweiter Angreifer −0,5, ab dem dritten zusätzlich −1,2). Ein angeschlagener Gegner (unter 25 % Leben) zählt nicht als überlaufen, die Schwachstellen-Regel bleibt, wie sie war. So entstehen Paarungen über die Bahnen und Kleingruppen (zwei auf einen) statt eines Haufens um ein Ziel. Die Bewegung selbst ist unverändert.

**Einblender:** „Rückzug“ und „Weicht aus“ stehen jetzt 58 Punkte über der Figur (Schadenszahlen 26, „Neues Ziel“ 34, „Abgefangen!“ 62) und 30 Punkte zur eigenen Seite versetzt, klein (12 px) und mit dunklem Rand gezeichnet (Flag `status` am Schwebetext, `70-01`, nur Anzeige).

**Werte aus dem Node-Motor** (`scripts/messe-tdm-front-p8c.mjs --paare alt|neu`, Standardkader aller fünf Familien, 15 Spiele; **keine Messung im Sinn der Abnahme**), alt = P8c, neu = P8d:

| | alt | neu |
|---|---|---|
| Nahkämpfer je getroffenem Ziel im selben Takt (Mittel) | 1,85 | 1,51 |
| Ziele, die drei oder mehr Nahkämpfer im selben Takt treffen | 23,7 % | 12,3 % |
| Verbündetenpaare unter 70 Punkten | 14,3 % | 12,7 % |
| Mittel zum nächsten Verbündeten (Punkte) | 93 | 101 |
| Streuung der Nahkämpfer quer zur Front (Punkte) | 52 | 56 |
| Abstand beim Treffer, Nahkampf (Mittel; 88 = 2 m) | 77 | 76 |
| Nahkämpfer-Treffer auf Heiler je Spiel | 1,6 | 1,9 |
| Ausschaltungen je Spiel | 49,9 | 54,5 |

Ehrlich gelesen: das **Fokusfeuer ist halbiert** (drei und mehr auf ein Ziel von 24 auf 12 %), aber **ein Kader mit nur Nahkämpfern steht im Bild weiter dicht in der Mitte**. Grund: das Kampffeld ist im Körper-Modus nur etwa 330 Punkte hoch, sechs Bahnen haben dort 55 Punkte Abstand, und die Streuung quer zur Front bleibt bei etwa 55. Wer das Knäuel im Bild wirklich lösen will, braucht ein höheres Feld bzw. eine breitere Bühne (Bühnen-Layout, nicht Zielwahl). Ausprobiert und verworfen: Verbündetenabstand 84 (Paare unter 70 nur noch 8 %, aber Treffer-Abstand 86 und Treffer auf Heiler 4,1 je Spiel) und ein Zug zur eigenen Bahn im Zweikampf (keine messbare Wirkung). **Die Ausschaltungen steigen um etwa 9 %** (weniger Überkill auf ein Ziel): auf diese Stelle muss die Schlussmessung (rho über 0,80, Pp ≤ 25, Dauer 3 bis 5 Minuten) achten; 8 Ausschaltungen mehr sind keine Zeitlupe, das Format hat feste 4:00.

**Prüfung:** `tests/tdm-paare-p8d.test.ts` (Anteil „drei und mehr“ mit Paarungen höchstens 80 % des Standes von P8c; Rückweg schaltet um), dazu `tdm-front-p8c`, `tdm-support-p8b`, `arena-regie`, `arena-sonden-schluessel` (neuer Schlüssel `tdmPaare`, 352 Sonden), `engine-module-konsistent`. Werkzeuge: `scripts/messe-tdm-front-p8c.mjs` (neu: `--paare`, Messwerte „je Ziel“ und „auf Heiler“), `scripts/aufnahme-tdm-paare-p8d.mjs` (`AV_FAMILIE=1` für zwei Seiten nur Nahkämpfer, `AV_PAARE=alt` für den Vergleich). Bilder: `/mnt/project-files/tdm-p8d/`.

**Fingerabdruck der Wertung** (neu geschrieben): GESAMT `977e2b648f9b` → `67609b699a86`, TDM-GEFECHT `5054e32b4b1a` → `d5b96f56d024`; geändert sind genau dieselben neun TDM-Respawn-Zeilen (`spiele tdm 1|7|42`, `disziplinProbe tdm`, `spieleTdmGefecht 1|7|42`) und die Summe `TDM-GEFECHT`; alle Schutzsummen und alle anderen Disziplinen bleiben gleich.

## P8e: Größere Kampffläche, Zweikämpfe im Revier ihrer Bahn (Stand 15.12., nach PM-Sichtung)

Diagnose aus P8d: das Feld im Körper-Modus war nur etwa 330 Punkte hoch (y 105 bis 435), sechs Bahnen lagen 55 Punkte auseinander, und alle Zweikämpfe trafen sich in der Mitte zwischen den beiden Kämpfern. **Nur im Format „Respawn“ und nur mit Front** (Stempel `tdmFormat`); Rückweg-Schalter `window.__arena.tdmFlaeche("alt")` rechnet den Stand von P8d (Zeichen für Zeichen), Konstanten `KZW_KOERPER.flaeche` in `arena-engine/82-01`. Die Bühne selbst (28 × 18 m, gemalter Atlas, Requisiten, Tore) bleibt unverändert; die Leinwand ist 470 Punkte hoch, also hat das Feld nach unten und oben keine Reserve mehr.

**Was neu rechnet:**
1. **Feldhöhe** (`kzwFeldHoehe`): Körper-Modus nutzt y 36 bis 452 (die ganze gemalte Tiefe, 1,4 bis 17,3 m), Mitte 244; vorher 105 bis 435. Start, Bahnen, Mitte-Zug und Begrenzung lesen alle dieselbe Funktion. Bahnabstand höchstens 96 Punkte (bei sechs Nahkämpfern etwa 69 statt 55). **Ecken abgerundet** (`kzwEckenKlemme`, Radius 3,4 m): die gemalte Arena hat abgerundete Ecken (Radius 2,8 m), im größeren Feld standen Figuren sonst in den Ecken außerhalb des Bodens.
2. **Revier** (nur Zweikämpfe, bei denen sich zwei Nahkämpfer gegenseitig angehen): sie treffen sich nicht mehr in der Mitte zwischen den beiden, sondern wandern je Takt zu 80 % zum Revier ihrer Bahn: y = Mittel der beiden Bahnen, x = Feldmitte plus 130 Punkte je Bahn nach hinten versetzt. Das ergibt eine **schräge Linie von Zweikämpfen**, die in der Iso-Ansicht quer durchs Bild läuft (nebeneinander statt hintereinander).
3. **Zielwahl:** die Bahnkosten gegen Nahkämpfer steigen von 0,8 auf 2,4 je 100 Punkte seitlichem Abstand (Heiler und Fernkämpfer behalten 0,8); die Front-Vorrang-Regel vor Heilern und Fernkämpfern von 0,8 auf 3,2.
4. **Harte Regel „Treffer nur bei echter Nähe“** (Chris 13.12., PM-Sichtung 15.12.): ein Nahkampf-Schlag (Nahkämpfer, Assassine, schützender Nahkämpfer) zählt nur, wenn beide am Ende des Taktes höchstens 86 Punkte auseinander stehen (`flaeche.nahMax`, 88 = 2 m minus Rundung der Ablage), sonst läuft er an. Ein Abfangen gilt nur, wenn der Abfangende höchstens `nahMax` vom Nahkampf-Angreifer entfernt steht. Vorher zählte nur, dass der Kämpfer seinen **Platz** erreicht hatte, nicht dass das Ziel noch dort stand: im Stand von P8d lagen **22,7 % der Nahkampf-Treffer über 88 Punkten** (1.646 von 7.257, höchster Wert 298, davon 110 über das Abfangen); jetzt **0 %** (höchster Wert 86).
5. **Blut nur auf dem Boden** (Anzeige, `blutBodenKlemme` in 70-01): die Blut-Schicht (Flecken, Lachen, fliegende Teile) wird auf einen achteckigen Ausschnitt des Bodens (28 × 18 m, 0,3 m Rand, Ecken abgeschnitten) begrenzt; wer dicht an Mauer oder Vorderkante steht, bekommt keinen fliegenden Spritzer, keine Tropfen und keine Fontäne (nur die Lache beim K.o.). Vorher flog ein Bogen samt Pfütze über die Bande in die Tribüne.

**Kamera und Regie:** die Totale zeigt weiter die ganze Bühne, die Regie-Nahaufnahme rahmt ein Ereignis und zeigt dabei mehrere getrennte Zweikämpfe. Kamera, Zoom und Regie-Regeln sind nicht angefasst.

**Werte aus dem Node-Motor** (`scripts/messe-tdm-front-p8c.mjs --flaeche alt|neu`, Standardkader aller fünf Familien, 15 Spiele; **keine Messung im Sinn der Abnahme**), alt = P8d, neu = P8e:

| | alt | neu |
|---|---|---|
| Nahkampf-Treffer über 88 Punkte | 22,7 % (Max 298) | 0 % (Max 86) |
| Abstand beim Treffer, Nahkampf (Mittel; 88 = 2 m) | 76 | 66 |
| Figuren im Pulk (vier und mehr unter 100 Punkten, alle Takte) | 29,7 % | 14,4 % |
| Ziele, die drei oder mehr Nahkämpfer im selben Takt treffen | 12,3 % | 4,6 % |
| Verbündetenpaare unter 70 Punkten | 12,7 % | 8,4 % |
| Mittel zum nächsten Verbündeten (Punkte) | 101 | 120 |
| Streuung der Nahkämpfer quer zur Front (Punkte) | 55 | 88 |
| Nahkämpfer im Zweikampf (gehen sich gegenseitig an) | 26 % | 37 % |
| Nahkämpfer-Treffer auf Heiler je Spiel | 1,9 | 2,5 |
| Ausschaltungen je Spiel | 54,5 | 47,3 |

Nur Nahkämpfer (Familie 1): Pulk 43,5 → 18,2 %, Streuung quer 61 → 103, drei und mehr auf ein Ziel 16,2 → 5,4 %, Ausschaltungen 57,7 → 50,3. Familie 3 (zwei Heiler): Pulk 17,0 → 15,5 %, Ausschaltungen 44,0 → 36,1, Treffer auf Heiler 11,8 → 9,7. **Die Ausschaltungen sinken um 13 % (Familie 3: 18 %), weil ein Fünftel der alten Treffer aus der Ferne kam:** das ist die Stelle für die Schlussmessung (rho über 0,80, Pp ≤ 25; die Dauer ist fest 4:00, also keine Zeitlupe).

**Knäuel-Befund aus der PM-Sichtung (Rückkehrer?):** von den Figuren im Pulk sind nur 19 % Rückkehrer (innerhalb von sechs Takten nach dem Tor, 405 von 2.148). Rückkehrer auf freie Bahnen zu setzen (ausprobiert, Rückkehr-y auf die freieste Bahn) änderte Pulk, Streuung und Paare nicht und löste das Respawn-Licht vom Tor; deshalb **nicht gebaut**. Ehrlich gelesen bleibt ein Knäuel, wo mehrere Zweikämpfe gleichzeitig enden und die Überlebenden dasselbe Ziel nehmen, und in gemischten Kadern mit Heilern und Fernkämpfern.

**Prüfung:** `tests/tdm-flaeche-p8e.test.ts` (Streuung quer mindestens 25 % über dem Stand von P8d, niemand verlässt das Feld y 36 bis 452 bzw. alt 105 bis 435, **kein Nahkampf-Treffer über 88**, Rückweg schaltet um), dazu `tdm-paare-p8d`, `tdm-front-p8c`, `tdm-support-p8b`, `arena-regie` (Saaten von sechs auf zwölf erweitert, weil weniger Gefechte knapp enden), `arena-sonden-schluessel` (neuer Schlüssel `tdmFlaeche`, 353 Sonden), `engine-module-konsistent`, `arena-sicht-waechter`. Werkzeuge: `scripts/messe-tdm-front-p8c.mjs` (neu: `--flaeche`, Messwerte „Pulk“, „Treffer über 88“, „Zweikampf“), `scripts/aufnahme-tdm-flaeche-p8e.mjs` (Schnellweg ohne App-Build über `battle-mode.html`; `AV_FAMILIE=1`, `AV_FLAECHE=alt`, `--regie=20,45`), `scripts/aufnahme-tdm-paare-p8d.mjs` (App, mit `AV_FLAECHE=alt`). Bilder: `/mnt/project-files/tdm-p8e/`.

**Fingerabdruck der Wertung** (neu geschrieben, `--soll-schreiben`): GESAMT `67609b699a86` (P8d) → `d5d6c35f414f`, TDM-GEFECHT `d5b96f56d024` → `811d2437dab9`; geändert sind genau dieselben neun TDM-Respawn-Zeilen (`spiele tdm 1|7|42`, `disziplinProbe tdm`, `spieleTdmGefecht 1|7|42`) und die Summe `TDM-GEFECHT`; alle Schutzsummen (auch `TDM-GEFECHT-ALT`) und alle anderen Disziplinen bleiben gleich.

## P8f: Rollen-Abstände in allen Phasen, kein Knäuel in der Mitte (Stand 18.12., Benchmark-Runde 1, Befund M10)

Befund: Sichtung 18.12. zeigt in der Spätphase ein Knäuel auf der Platte in der Bühnenmitte, Heiler mittendrin. Nachgemessen (Node, 15 Spiele): kein Kippen mit der Zeit, sondern von Anfang an ein Haufen (ab 4 andere Figuren unter 100 Punkten) von 14 bis 17 % der Figuren-Takte, 11 bis 13 % der Heiler stehen im Pulk, 35 % aller Figuren stehen im Umkreis von 130 Punkten um die Mitte. Ursachen: Zielwahl nimmt Ziele mitten im Pulk gleich gern wie freie, Verbündete halten nur 72 Punkte Abstand, alle Zweikämpfe liegen auf einer schmalen Linie um die Feldmitte (Revier-Versatz 130), zwei Heiler stehen 76 Punkte auseinander, Heiler weichen erst ab 110 Punkten aus, Heiler hinter der gegnerischen Front kosten als Ziel nur 3,2.

Bau (nur Respawn mit Fläche, Hebel `tdmKnaeuel("alt")` rechnet P8e Zeichen für Zeichen, `KZW_KNAEUEL` in `82-01`): Gedränge-Abzug in der Zielwahl (1,2 je weitere Figur ab zwei unter 100 Punkten um das Ziel), Verbündete halten 100 Punkte Abstand, Heiler 140 Punkte untereinander und Ausweichen ab 180, Revier-Versatz 150 statt 130, `hinterFront` 7 statt 3,2 (sonst wären Heiler im Pulk-Abzug das freie Ziel). Test `tests/tdm-knaeuel-p8f.test.ts`; Sonde `scripts/messe-tdm-front-p8c.mjs --knaeuel alt|neu`, Bilder `scripts/aufnahme-tdm-flaeche-p8e.mjs` mit `AV_KNAEUEL=alt`.

## P9: Hindernisse und Fallen, erste Scheibe (Stand 15.12.)

Chris-Wunsch vom 14.12.: benutzbare Hindernisse und Fallen (durch eine Pappwand brechen, Falle trifft alle). Erste Scheibe nur im **Format Respawn** (Körper-Modus mit Front und Kampffläche, `tdmFlaecheAktiv`), gebaut auf P8e. **Kein Auto-Merge, Halt zur PM-Sichtung.**

**Zerstörbare Deckung (Pappwand).** Zwei Wände (`KZW_HIND.waende`: bei x 560/y 120 und x 680/y 368, Länge 117 Punkte ≈ 4,4 m, je drei Segmente à 1,5 m, je Segment 30 Leben, Dicke 9). Sie laufen in der Iso-Ansicht von links unten nach rechts oben und stehen in den Revieren der äußeren Bahnen. Ein **intaktes Segment ist fest**: keine Figur steht darin (der Weg wird gesperrt, ist der Umweg höchstens 64 Punkte, gleitet die Figur entlang, sonst **schlägt sie die Wand ein**). Ein Fernkampf-Schuss oder Wurf, dessen Linie ein intaktes Segment kreuzt, **trifft die Wand statt des Ziels** (Wucht × Müdigkeit × Befehl × Treffer wird zum Wandschaden, das Ziel bleibt heil). Ist ein Segment bei 0 Leben, **bricht es** (Trümmer, Papier-Fetzen, Einblender „Pappwand bricht!“), und an der Stelle ist ein Durchgang. Ereignisse `wand {wer,wand,seg,wucht,hp,x,y}` und `wand-bricht`; Wandtreffer zählen **nicht** als Treffer auf Gegner (kein Impact, kein Support). Ein Nahkämpfer, dem die Wand den Weg zum Ziel versperrt (Umweg über 64 Punkte), schlägt sie ein (`wandSchlag`); Nahkampf-Schläge auf Gegner gelten weiter nur bis 86 Punkte (P8e).

**Falle (Stachelplatte).** Eine Platte in der Feldmitte (Mitte 620/244, Ellipse rx 84 ≈ 1,9 m, ry 52 ≈ 2,0 m), die nach **fester Uhr** auslöst: erstmals in Takt 6, dann alle 9 Takte (`phase 6`, `periode 9`), also etwa elf Mal je Spiel. Der Takt davor gibt es eine **Warnung** (`falle-warn`, roter gestrichelter Rand, Einblender „Falle gleich!“), im Auslöse-Takt fahren die **Stacheln** aus (`falle-an`). Wer in der Ellipse steht, bekommt Schaden (14 % des Startlebens × Müdigkeit, `falle {ziel,wucht,x,y}`, **ohne Schützen**, trifft **beide Teams**, auch Verbündete). Wer rechtzeitig reagiert, **springt über** (`falle-aus`, Würfel 43, 25 % plus 40 % × Klugheit; Anzeige „Springt über!“, Figur bleibt an ihrer Stelle, **keine Positionsänderung**, damit die 86er-Nähe-Regel hält). Die Falle kann niemanden „abschießen“: ein Tod durch die Falle hat `wer: null`.

**Würfel und Rückweg.** Eigene Würfelzwecke (43), die alten Würfe verschieben sich nicht. Hebel `window.__arena.tdmHindernis("alt")` (Sonde, wie `tdmFlaeche`) schaltet alles ab: dann entsteht kein Layout, kein Ereignis, und der Fingerabdruck der Gefechte ist gleich dem Stand von P8e. Format-Rückweg bleibt `OLY_TDM_FORMAT=alt`/`alt-sofort`.

**Anzeige** (Zustand ist aus den Protokoll-Ereignissen abgeleitet, „gezeigt = gebucht“): Bilder aus **Takeshi Asset-Welle 1** (PR #2331, `data/generated/takeshi-welle1-bau/`, Pappwand Iso, Dornenfeld, Plattenfeld), zugeschnitten mit `scripts/baue-tdm-hindernis-p9.py` nach `public/sprites/arena/tdm/hindernis/` (`info.json`): die Pappwand in drei Segmente, je drei Zustände (**heil**, **Riss** unter 55 % Leben, **Trümmer**), 380 ms Fallanimation, 280 ms Wackeln beim Treffer; Platte mit Glühen und gestricheltem Rand (rot bei Warnung und Auslösung), Dornen wachsen in 250 ms, bleiben bis 1250 ms, ziehen bis 1700 ms ein. Alles nach Tiefe sortiert (`tdmBRequisiten`), freigestellt ohne Sockel. **Keine neuen PixelLab-Generationen**, nur Zuschnitt vorhandener Bilder. **Regie:** die Nahaufnahme rahmt bei Wand, Wandbruch, Warnung, Auslösung und Fallentreffer die Stelle samt der Figuren (82-04: Punkt zu den Rahmenpunkten), gleiche Verweilzeit wie bei einem Schlag. In den Aufnahmen unten ist die Regie-Nahaufnahme **nicht** zu sehen (das Skript schaltet sie nicht zuverlässig um, bekannt seit P8d), das ist nur über Daten und Test belegt.

**Werte aus dem Node-Motor** (`scripts/messe-tdm-hindernis-p9.mjs`, `scripts/messe-tdm-front-p8c.mjs`, Standardkader aller fünf Familien, 15 Spiele; **keine Messung im Sinn der Abnahme**): Wandtreffer je Spiel Nahkampf 9,9 / Fernkampf 7,2; Segmentbrüche 2,1 von sechs (mittlerer Bruch in Takt 36 von etwa 95); Falle löst 10,7 Mal aus, trifft 8,1 Mal, 5,7 Mal Sprung drüber; **Figuren in intakter Wand: 0**; **Nahkampf-Treffer über 88 Punkte: 0 %** (höchster Wert 86); Pulk 16,1 % (P8e 14,4 %); Ausschaltungen je Spiel 45,7 (P8e 47,3): Stelle für die Schlussmessung (rho über 0,80, Pp ≤ 25). Die Dauer ist fest 4:00.

**Prüfung:** `tests/tdm-hindernis-p9.test.ts` (Layout im Protokoll, Wandtreffer und Bruch mit Leben, niemand in intakter Wand auch nach dem Bruch, Falle nach fester Uhr mit Warnung im Takt davor und Treffern auf beiden Seiten, Falle ohne Schützen, Rückweg `tdmHindernis("alt")` entfernt alles, Determinismus), dazu `tdm-flaeche-p8e`, `tdm-paare-p8d`, `tdm-front-p8c`, `tdm-support-p8b`, `arena-regie` (erlaubte Schlüssel `wand`, `seg`, `hp`), `arena-sonden-schluessel` (neu `tdmHindernis`, `tdmHindernisStand`), `engine-module-konsistent`, `tdm-format-respawn`. Werkzeuge: `scripts/aufnahme-tdm-hindernis-p9.mjs` (Schnellweg ohne App-Build, `AV_FAMILIE=1|3`, `--schritte=…`, `--folge=falle|wand`), Bilder und Daten `/mnt/project-files/tdm-p9/`.

**Fingerabdruck der Wertung:** GESAMT `d5d6c35f414f` (P8e) → `77c1b8dc47e0`, TDM-GEFECHT `811d2437dab9` → `8abb2b07ad2e`; geändert sind genau die neun TDM-Respawn-Zeilen (`spiele tdm 1|7|42`, `disziplinProbe tdm`, `spieleTdmGefecht 1|7|42`) und die Summe `TDM-GEFECHT`, alle anderen Disziplinen und Schutzsummen bleiben gleich. (Nach dem Heben von P8d/P8e auf `main` nochmals geprüft: unverändert.)

**Bekannte Schwächen / offen:** Trümmer-Stumpf hat wenig Kontrast; „Stacheln!“-Einblender klein; der Nahkampf-Schlag auf die Wand hat noch keine eigene Animation (nur Wackeln, Fetzen und Einblender); nur ein Layout je Arena (feste Plätze), keine Variante je Saat; kein Ton; weitere Fallen (Fegearm, Wippe) und Hindernisse mit Wirkung auf Wege (Schlamm) sind P10/P11; Freunde und Rivalen bleiben offen.

**Folgepunkte aus der PM-Sichtung P9 (15.12., nicht in P9 gebaut):** (1) Der Einblender „Pappwand bricht!“ sitzt nicht direkt an der brechenden Wand, sondern muss an den Wandpunkt (x,y aus dem Ereignis). (2) Die Falle in der Feldmitte zieht die Kämpfe wieder zu einem Knäuel zusammen, und die Namenskürzel dort überlappen: Falle aus der Mitte rücken bzw. Zielwahl und Bahnen um die Platte herum, Kürzel-Staffelung dort prüfen. (3) Die Kamera soll beim Wandbruch und beim Fallen-Treffer kurz heranholen (Regie-Nahaufnahme, in den Bildern bisher nicht belegt).

## P10: Schiris im TDM (Stand 15.12.)

Eigene Datei: `docs/design/schiri-tdm-15-12.md`. Kurz: Stempel `schiriRegel` (Standard aus), Engine-Modul `82-05-tdm-schiri.js` als Port des Kerns (Parität per Test), Rempler, Block und Nahkampf-Treffer bis 2,0 m werden bewertet, Zeitstrafe 15 s und Platzverweis ohne Punktabzug, Schiri-Figur am Rand mit Pfiff und Karte, Einblender mit Platzwahl aus B4. Fingerabdruck unverändert, keine Messung.

## T1: Textblasen im Gedränge begrenzen (Stand 18.12.)

Sichtung M3/M14: im Gefecht standen bis zu zwölf Wörter und Zahlen übereinander. Reine Anzeige im Format Respawn (Modul `82-05`, Block `hash-aus` am Ende; Einhängen in `70-01` ebenfalls `hash-aus`, Motor-Eingabe-Hash und Fingerabdruck unverändert). Rückweg-Hebel `window.__arena.tdmTextblasen("alt")`.

- Obergrenze gleichzeitig im Bild: 3 Aktionswörter, 2 kleine Statustexte, 8 Zahlen (ab 5 Zahlen klein). Wer darüber liegt, bleibt weg (kein Flackern).
- Vorrang (1 zuerst): Aktion 1 Abgefangen!, Schiri-Meldung (Schubser!, Spawn-Camping!, Von hinten!); 2 Pappwand bricht!, taumelt, letzter Atem; 3 Falle gleich!, Stacheln!. Status 1 Springt über!; 2 Rückzug, Weicht aus; 3 Neues Ziel; 4 Rempler und sonstige Kurzwörter; 5 Persönlichkeitssätze. Zahlen: Heilung vor Wucht-Treffer vor Schaden. Gleichstand: der jüngste.
- Gleiche Figur: Zahlen gleichen Vorzeichens an derselben Stelle werden zu einer Summe (solange die erste frisch ist).
- Abstand: jeder Text hat eine Box aus echter Breite und Höhe; keine Überlappung mit anderen Texten, Namen und Gesichtsmarken; belegt = zeilenweise höher (Aktion bis 5 Zeilen, Zahl 5, Status 3), sonst entfällt er. Eine neue Aktion verdrängt Status-Texte an ihrer Stelle. Gesetzte Texte behalten ihre Zeile.
- Test `tests/tdm-textblasen-t1.test.ts`; Sonden `tdmTextblasenProbe`, `tdmTextblasenStand`, `tdmTextblasenSzene` (nur Aufnahme); Aufnahme `AV_TEXTBLASEN=alt`, `AV_TB_SZENE=1`, `AV_SCHWEBE=n` in `scripts/aufnahme-tdm-flaeche-p8e.mjs`; Bilder `/mnt/project-files/benchmark-runde-2/tdm/textblasen/`.

## T6: Status- und Persönlichkeitswörter auf kleiner Plakette (20.12.)

Benchmark-Runde 3, Punkt T6 (Messlatte 6.6 „Persönlichkeit wirkt sichtbar“): „Rückzug“, „Weicht aus“, „Neues Ziel: …“, „holt Hilfe“, „schleicht heran“ und die Fallen-Warnungen („Falle gleich!“, „Stacheln!“) standen als dünne helle Schrift mit Rand direkt auf Sand, Blut und Figuren und gingen unter. Jetzt stehen sie auf einer kleinen dunklen Plakette (84 % deckend, 1 px Rand: hellgrün für Status, orange für Fallen-Warnungen), ohne Stiel (sie hängen an ihrer Figur). Die Planung in `82-05` rechnet den Platz der Plakette mit (`TDM_TB.kleinPolster` 2 Punkte), Obergrenzen und Vorrang bleiben. Reine Anzeige im Block `hash-aus`, Fingerabdruck GESAMT unverändert (e66607abe917), kein Stempel nötig (Rückweg wie T1: `tdmTextblasen("alt")`). Test `tests/tdm-status-plakette-t6.test.ts`. Bilder `/mnt/project-files/abnahme/tdm-persoenlichkeit-20-12/` (gleiche Szene vorher/nachher, `tdmTextblasenSzene`). Offen aus T6: Faden zum Geschützten bei Beschützer-Aktion (nur Beziehungs-Faden B4 vorhanden), Persönlichkeit in der Hover-Karte (braucht Feld im Motor).
