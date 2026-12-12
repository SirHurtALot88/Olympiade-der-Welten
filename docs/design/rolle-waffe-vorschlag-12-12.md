# Rolle und Waffe: Vorschlag für alle Kaderspieler (12.12.)

Stand: Vorschlag aus der Bildsichtung, **noch kein Code und keine Wertungsänderung**. Grundlage ist Abschnitt 2.2 des Kern-Konzepts (`claude/kern-konzept-12-12`) und die Entscheidung vom 12.12., dass ein Agent die Felder vorschlägt und Chris nur strittige Fälle bestätigt. Daten: `data/design/rolle-waffe-vorschlag-12-12.json`.

Umfang: **439 Spieler** aus den 32 Teamkadern des aktiven Spielstands (CF1, Abbild `live-save`). Jedes Porträt (`public/portraits/`) wurde einzeln angesehen, auf 22 Kontaktbögen mit Name, Klasse und Unterklassen. 166 Spieler haben zusätzlich eine eigene PixelLab-Figur, 273 noch nicht; deshalb war das Porträt die gemeinsame Bildquelle. **71 Fälle sind strittig** (Tabelle unten).

## Wertebereich

**Rolle:** Nahkampf, Fernkampf, Magie, Heiler, Assassine (Abschnitt 2.2).

**Waffe:** Abschnitt 2.2 nennt den Begriff, aber keine Liste. Ich schlage elf feste Werte vor. Die Waffe ist Optik, Animation und Lesbarkeit, sie ändert keine Wertung. Bitte als Teil der Bestätigung mit absegnen.

| Waffe | Id im JSON | gemeint | Spieler |
|---|---|---|---|
| Schwert | `schwert` | Klinge, Katana, Rapier, Lichtklinge | 55 |
| Axt | `axt` | Äxte, Beile, Axtblatt an der Stange | 9 |
| Hammer | `hammer` | Hammer, Keule, Streitkolben, Knüppel | 19 |
| Speer | `speer` | Speer, Lanze, Dreizack, Stangenwaffe | 13 |
| Dolch | `dolch` | Dolche, Messer, Wurfsterne | 14 |
| Fäuste | `faeuste` | unbewaffnet: Humanoide, Golems, Mechs | 58 |
| Klauen | `klauen` | Krallen, Pranken, Biss: Tiere und Monster | 76 |
| Bogen | `bogen` | Bogen, Armbrust | 4 |
| Schusswaffe | `schusswaffe` | Pistole, Gewehr, Geschütz, Kanone | 19 |
| Stab | `stab` | Zauberstab, Szepter, Priesterstab | 35 |
| Zauberhand | `zauberhand` | wirkt ohne Gegenstand: Hand, Buch, Kugel, Gesang | 137 |

## Zählung je Rolle

| Rolle | Spieler | Anteil |
|---|---|---|
| Nahkampf | 175 | 40 % |
| Fernkampf | 24 | 5 % |
| Magie | 117 | 27 % |
| Heiler | 56 | 13 % |
| Assassine | 67 | 15 % |

Rolle nach Klasse:

| Klasse | Nahkampf | Fernkampf | Magie | Heiler | Assassine |
|---|---|---|---|---|---|
| Badass | 7 | 2 | 2 |  |  |
| Bard | 2 | 2 | 16 | 30 |  |
| Berserker | 24 | 2 |  |  | 1 |
| Charger | 24 |  |  |  |  |
| Hero | 14 |  |  | 1 |  |
| Mage | 1 | 1 | 41 | 6 |  |
| Overseer | 3 | 3 | 13 | 5 | 2 |
| Rogue | 1 | 5 | 3 |  | 32 |
| Sprinter |  | 4 | 17 | 2 | 32 |
| Tactician | 5 | 3 | 24 | 11 |  |
| Tank | 40 | 1 |  | 1 |  |
| Templar | 17 |  | 1 |  |  |
| Warlord | 37 | 1 |  |  |  |

## Zählung je Team

| Team | Name | Kader | Nahkampf | Fernkampf | Magie | Heiler | Assassine | strittig |
|---|---|---|---|---|---|---|---|---|
| A-A | Armageddon Aftermath | 12 | 5 | 1 | 3 | 2 | 1 | 2 |
| B-B | Blazing Beasts | 14 | 8 | 1 | 2 | 1 | 2 | 3 |
| B-P | Black Panthers | 11 | 5 | 1 | 4 | 0 | 1 | 2 |
| C-C | Cash Creators | 16 | 7 | 0 | 5 | 2 | 2 | 1 |
| C-S | Cold Steel | 13 | 8 | 0 | 3 | 0 | 2 | 1 |
| D-L | Dire Legion | 16 | 5 | 2 | 6 | 2 | 1 | 6 |
| D-P | Death Peaches | 14 | 1 | 1 | 6 | 1 | 5 | 2 |
| G-G | Golden Gladiators | 15 | 9 | 0 | 2 | 4 | 0 | 3 |
| H-R | Hell Raisers | 12 | 8 | 1 | 2 | 0 | 1 | 3 |
| L-K | Lost Kingdom | 16 | 8 | 0 | 4 | 3 | 1 | 2 |
| L-R | Last Ride | 14 | 3 | 1 | 7 | 2 | 1 | 0 |
| M-M | Mayhem Mavericks | 13 | 7 | 0 | 2 | 2 | 2 | 2 |
| M-S | Mortal Sin | 16 | 3 | 1 | 4 | 5 | 3 | 3 |
| N-N | Nunchuck Ninjas | 13 | 2 | 0 | 5 | 2 | 4 | 1 |
| N-W | Natures Wrath | 16 | 6 | 0 | 2 | 3 | 5 | 2 |
| P-C | Pirate Crew | 14 | 3 | 3 | 3 | 2 | 3 | 5 |
| P-S | Project Suicide | 11 | 4 | 0 | 4 | 0 | 3 | 1 |
| R-C | Royal Court | 15 | 4 | 2 | 6 | 1 | 2 | 5 |
| R-L | Raging Lunatics | 11 | 7 | 0 | 2 | 1 | 1 | 0 |
| R-R | Riptide Rivers | 13 | 4 | 0 | 4 | 2 | 3 | 2 |
| S-C | Stronghold Crusaders | 12 | 6 | 0 | 3 | 1 | 2 | 1 |
| S-S | Silver Soldiers | 14 | 10 | 1 | 0 | 1 | 2 | 1 |
| T-C | The Chantry | 16 | 4 | 0 | 6 | 5 | 1 | 4 |
| T-G | The Giants | 12 | 8 | 0 | 1 | 0 | 3 | 0 |
| T-T | Terrible Teachers | 16 | 8 | 1 | 3 | 2 | 2 | 3 |
| U-A | Undercover Agents | 16 | 4 | 3 | 3 | 0 | 6 | 3 |
| V-D | Vicious & Delicious | 13 | 1 | 1 | 5 | 4 | 2 | 6 |
| V-V | Vigorous Vikings | 12 | 9 | 0 | 3 | 0 | 0 | 3 |
| V-W | Vigilante Wranglers | 14 | 6 | 1 | 3 | 3 | 1 | 1 |
| W-L | Wrecking Legionnaires | 13 | 8 | 1 | 2 | 0 | 2 | 2 |
| W-W | Wicked Wizards | 14 | 1 | 1 | 9 | 3 | 0 | 0 |
| Z-H | Zero Heroes | 12 | 3 | 1 | 3 | 2 | 3 | 1 |

Auffällig: Fernkampf ist mit 24 Spielern die kleinste Rolle. Das ist kein Fehler der Sichtung: Die Porträts zeigen kaum Bögen oder Schusswaffen, die Klassen sind überwiegend Nahkämpfer, Magier und Unterstützer. Für den Pilot (TDM mit zwei Testteams) reicht es, falls beide Testteams mindestens zwei Fernkämpfer haben; das prüft der Bau-Agent bei der Teamwahl. Wenn Chris mehr Fernkämpfer will, wären die Kandidaten die strittigen Fälle mit Alternative Fernkampf.

## Regeln, nach denen ich entschieden habe

- **Das Bild geht vor der Klasse.** Rolle und Waffe stehen im Porträt (Waffe in der Hand, Bogen, Stab, Zauber, Klauen). Die Klasse und die Unterklassen sind nur der Tiebreaker, weil die Unterklassen laut `lib/battle/subclass-archetypes.ts` bewusst unscharf sind (Warrior kommt 371 Mal vor, sagt aber nur, dass jemand vorn steht).
- **Nahkampf:** sichtbare Nahkampfwaffe oder Körperwaffen, und alle Tank, Warlord, Charger, Berserker, Templar, Hero, Badass, solange das Bild nichts Gegenteiliges zeigt. Tiere, Monster und Golems ohne Gerät: Waffe Klauen bzw. Fäuste.
- **Fernkampf:** nur mit sichtbarem Bogen, Gewehr, Pistole, Geschütz oder Wurfspeer. Ein Schütze in einer Nahkampfklasse (zum Beispiel Berserker mit Pistole) bleibt Fernkampf und ist strittig.
- **Magie:** sichtbarer Zauber, Buch, Kugel oder Stab mit Zauberwirkung. Waffe Stab, wenn ein Stab oder Szepter in der Hand ist, sonst Zauberhand. Elementar- und Geisterwesen mit Zauberhand zählen als Magie.
- **Heiler:** Priester, Engel, Druiden, Ärzte und Barden mit heilendem oder stützendem Bild (Licht, Lied, Pflege). Die Unterklassen Cleric, Healer, Shaman und Druid (heutiges `istHeiler`) waren ein Hinweis, kein Zwang: 56 Heiler im Vorschlag gegenüber 59 Spielern mit einer dieser Unterklassen.
- **Assassine:** Klinge, Dolch, Krallen und Tempo, vor allem bei Rogue und Sprinter. Wer schnell und schleichend wirkt, ohne Magie zu zeigen, ist Assassine; Waffe Klauen, wenn nichts in der Hand ist.
- **Ohne Bildhinweis gilt die Klassenregel.** Zeigt das Porträt keinen Gegenstand und keine Geste, nehme ich die häufigste Rolle der Klasse (Bard: Heiler, Mage, Tactician und Overseer: Magie, Sprinter und Rogue: Assassine). Wo ich dabei zwischen zwei Rollen schwanke, ist der Fall strittig.
- **Strittig** ist ein Fall, wenn (a) das Bild der Klasse widerspricht (zum Beispiel ein Sprinter, der wie ein Magier aussieht) oder (b) zwei Rollen gleich gut passen und das Bild keinen Hinweis gibt. In der JSON steht dann `alternative` und `grundStrittig`. Bei nicht strittigen Fällen steht in `alternative` höchstens eine Nebenrolle als Hinweis.
- Die Felder ändern nie eine Wertung, Eignung oder Matrix (Abschnitt 2.2). Waffe und Rolle sind unabhängig: ein Heiler kann ein Schwert tragen, ein Assassine einen Speer.

## Strittige Fälle (71)

Bitte pro Zeile mit „ok“ bestätigen oder die Alternative nennen. Alles, was hier nicht steht, gilt als bestätigt.

| Name | Team | Klasse | Vorschlag | Alternative | Grund |
|---|---|---|---|---|---|
| Frayja Accounting | A-A | Mage | Magie, Zauberhand | Fernkampf | kein Hinweis im Bild: Schreibtisch-Magierin, kein Zauber sichtbar |
| Knisterl | A-A | Sprinter | Magie, Zauberhand | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Feen-Feuerlicht in Händen |
| Atchu | B-B | Sprinter | Magie, Zauberhand | Heiler (Druid) | Klasse widerspricht Bild: Glitzerhauch, Echse mit Blumen |
| Drift Marrow | B-B | Badass | Fernkampf, Schusswaffe | Nahkampf | Klasse widerspricht Bild: Tintenfisch mit Gewehr |
| Floralis | B-B | Berserker | Nahkampf, Fäuste | Magie | kein Hinweis im Bild: Pflanzenfrau, ohne Waffe |
| Bond | B-P | Berserker | Fernkampf, Schusswaffe | Nahkampf (Berserker) | Klasse widerspricht Bild: Agentin mit Pistole |
| Queen Butterfly | B-P | Sprinter | Magie, Zauberhand | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Feenkönigin, Pet Master |
| Yaorenwo | C-C | Sprinter | Magie, Zauberhand | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Runenzeichen in der Hand |
| Tenchu | C-S | Bard | Nahkampf, Schwert | Assassine | Klasse widerspricht Bild: Sitzender Samurai, Katana |
| Avilia | D-L | Overseer | Nahkampf, Axt | Magie (Klasse Overseer) | Klasse widerspricht Bild: Riesige Streitaxt |
| Bana | D-L | Overseer | Magie, Zauberhand | Heiler | kein Hinweis im Bild: Mädchen im Hoodie, nichts sichtbar |
| Madora | D-L | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Taucherin, leuchtende Hand |
| Phoebe | D-L | Badass | Magie, Stab | Nahkampf (Badass) | Klasse widerspricht Bild: Eiskristall-Stab |
| Pvt Smith | D-L | Berserker | Fernkampf, Schusswaffe | Nahkampf (Berserker) | Klasse widerspricht Bild: Soldat mit Sturmgewehr |
| Tetora | D-L | Badass | Fernkampf, Schusswaffe | Nahkampf (Klasse Badass) | Klasse widerspricht Bild: Maschinenpistole |
| Devlish | D-P | Sprinter | Magie, Stab | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Totenkopfstab, Flamme in der Hand |
| Rahel | D-P | Sprinter | Magie, Zauberhand | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Federschmuck, Energiewirbel |
| Auza | G-G | Sprinter | Heiler, Stab | Nahkampf | Klasse widerspricht Bild: Engel mit goldenem Szepter |
| Die Liebenden | G-G | Tank | Heiler, Zauberhand | Nahkampf (Tank) | Klasse widerspricht Bild: Heilkreis, Liebende |
| Xelara | G-G | Bard | Magie, Zauberhand | Heiler | kein Hinweis im Bild: Alien-Diplomatin, ohne Waffe |
| Ishtui | H-R | Sprinter | Magie, Zauberhand | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Geisterfrau, Lichtkugel |
| Nightshade | H-R | Badass | Nahkampf, Klauen | Assassine | kein Hinweis im Bild: Gepanzerte Succubus, ohne Waffe |
| Tzeentch | H-R | Rogue | Nahkampf, Axt | Assassine (Rogue) | Klasse widerspricht Bild: Dämon mit Hellebarde-Axt |
| Necrophos | L-K | Tactician | Nahkampf, Schwert | Magie (Klasse Tactician) | Klasse widerspricht Bild: Untoter Ritter, Schwert |
| Nrogor | L-K | Mage | Nahkampf, Hammer | Magie (Klasse Mage) | Klasse widerspricht Bild: Zombie mit Stachelkeule |
| Synthra | M-M | Overseer | Assassine, Dolch | Magie (Klasse Overseer) | Klasse widerspricht Bild: Echsenfrau, zwei Dolche |
| Vaal | M-M | Rogue | Magie, Zauberhand | Assassine (Rogue) | Klasse widerspricht Bild: Energiekugel, Wraith |
| Iska | M-S | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Roboterfrau, Wasserlicht |
| Lord Amaranth | M-S | Bard | Magie, Zauberhand | Assassine | kein Hinweis im Bild: Narbengesicht, nichts sichtbar |
| MIRA-K4 | M-S | Tactician | Nahkampf, Fäuste | Fernkampf | Klasse widerspricht Bild: Mechanikerin, Cyborg-Arm |
| Small Red Machine | N-N | Tactician | Nahkampf, Schwert | Magie (Warlock) | Klasse widerspricht Bild: Rote Rüstung, Schwert |
| Puschelix | N-W | Bard | Heiler, Zauberhand | Assassine | kein Hinweis im Bild: Pflanzenkätzchen, ohne Waffe |
| Zhyrra | N-W | Bard | Heiler, Zauberhand | Magie | kein Hinweis im Bild: Traurige Goblinfrau, ohne Waffe |
| Brother Kokonutt | P-C | Bard | Fernkampf, Schusswaffe | Heiler (Klasse Bard) | Klasse widerspricht Bild: Strandkanone, Hawaiihemd |
| Nimri | P-C | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Leuchtende Fee, Lichtmagie |
| Schlurff | P-C | Tactician | Magie, Zauberhand | Assassine | kein Hinweis im Bild: Alter Kobold, nichts sichtbar |
| Siren | P-C | Tactician | Nahkampf, Schwert | Assassine | Klasse widerspricht Bild: Rotes Rosenkleid, Rapier |
| Tulpia | P-C | Rogue | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Blütenfee, Kind |
| Caldor | P-S | Bard | Nahkampf, Schwert | Heiler | Klasse widerspricht Bild: Goldrüstung, Schwert |
| Aerius Marrel | R-C | Sprinter | Assassine, Fäuste | Heiler | kein Hinweis im Bild: Entspannter Engel, ohne Waffe |
| Alarm | R-C | Mage | Fernkampf, Schusswaffe | Magie | Klasse widerspricht Bild: Alarm-Roboter, Stöckelschuh |
| Amoreus | R-C | Sprinter | Heiler, Zauberhand | Magie | Klasse widerspricht Bild: Herzaugen-Wesen |
| Remiel | R-C | Rogue | Assassine, Klauen | Nahkampf | kein Hinweis im Bild: Dunkler Engel, unbewaffnet |
| Weird | R-C | Templar | Magie, Zauberhand | Nahkampf (Templar) | Klasse widerspricht Bild: Pestmaske, Feuerkarten |
| Darkfish | R-R | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Leuchtende Qualle |
| Tidesinger | R-R | Sprinter | Magie, Zauberhand | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Meerjungfrau, Wasserwirbel |
| Darkray | S-C | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Succubus, Dämonenflügel |
| Wheatley | S-S | Sprinter | Fernkampf, Schusswaffe | Assassine | Klasse widerspricht Bild: Fliegende Augenkugel |
| Desiree | T-C | Tactician | Magie, Zauberhand | Assassine | kein Hinweis im Bild: Leoparden-Look, nichts sichtbar |
| Elyu | T-C | Tactician | Magie, Zauberhand | Fernkampf | kein Hinweis im Bild: Gerüsteter Engel, nichts sichtbar |
| Peter Poison | T-C | Badass | Magie, Zauberhand | Nahkampf (Badass) | Klasse widerspricht Bild: Gift-Engel, grüner Zauber |
| Runtha | T-C | Hero | Heiler, Stab | Nahkampf (Hero) | Klasse widerspricht Bild: Zentaurin, Schamanenstab |
| Velveth Howl | T-T | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Feuerfrau, Glut |
| Wurzelbert | T-T | Overseer | Nahkampf, Klauen | Magie | Klasse widerspricht Bild: Holzwesen, Wurzelhände |
| Yukine | T-T | Tactician | Nahkampf, Speer | Fernkampf | Klasse widerspricht Bild: Goldspeer, Kriegerin |
| Cyra | U-A | Sprinter | Fernkampf, Schusswaffe | Assassine | Klasse widerspricht Bild: Cyborg mit Gewehr |
| ETPPC | U-A | Tank | Fernkampf, Schusswaffe | Nahkampf (Tank) | Klasse widerspricht Bild: Panzer-Mech, Minigun |
| Ravager | U-A | Warlord | Fernkampf, Schusswaffe | Nahkampf | Klasse widerspricht Bild: Orangener Mech, Geschütze |
| Dalinya | V-D | Bard | Heiler, Zauberhand | Magie | kein Hinweis im Bild: Edeldame, nichts sichtbar |
| Jihanna | V-D | Berserker | Assassine, Dolch | Nahkampf (Berserker) | Klasse widerspricht Bild: Elfin mit zwei Dolchen |
| Mictone | V-D | Sprinter | Fernkampf, Bogen | Assassine (Klasse Sprinter) | Klasse widerspricht Bild: Zentaurin mit Bogen |
| Nessara | V-D | Sprinter | Assassine, Fäuste | Fernkampf | kein Hinweis im Bild: Rennende Elfe, ohne Waffe |
| Sloth | V-D | Rogue | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Fee liest im Buch |
| Sylzhe | V-D | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Nebelfee |
| Delamare | V-V | Sprinter | Magie, Zauberhand | Assassine | Klasse widerspricht Bild: Tintenfischfrau, Tiefsee |
| Mongrel | V-V | Sprinter | Magie, Zauberhand | Heiler | Klasse widerspricht Bild: Feuernarr mit Laterne |
| Sarah | V-V | Overseer | Nahkampf, Schwert | Fernkampf | Klasse widerspricht Bild: Rüstung, Schwertgriff |
| Xyrena | V-W | Bard | Fernkampf, Schusswaffe | Heiler | Klasse widerspricht Bild: Rote Cyborg-Hand, nichts sichtbar |
| Alastor | W-L | Overseer | Assassine, Klauen | Magie | Klasse widerspricht Bild: Vampir mit Krallenhänden |
| Corven | W-L | Sprinter | Fernkampf, Schusswaffe | Assassine | Klasse widerspricht Bild: Gasmaske, Pistole |
| Kloeschen | Z-H | Bard | Heiler, Zauberhand | Magie | kein Hinweis im Bild: Baby, nichts sichtbar |
