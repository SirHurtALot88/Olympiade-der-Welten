# Rolle und Waffe: Vorschlag für alle Kaderspieler (12.12.)

Stand: Vorschlag aus der Bildsichtung, **noch kein Code und keine Wertungsänderung**. Grundlage ist Abschnitt 2.2 des Kern-Konzepts (`claude/kern-konzept-12-12`) und die Entscheidung vom 12.12., dass ein Agent die Felder vorschlägt und Chris nur strittige Fälle bestätigt. Daten: `data/design/rolle-waffe-vorschlag-12-12.json`.

**Neu seit Chris (12.12.):** „Es gibt Charaktere, die z. B. Schwert und Magie nutzen oder nutzen könnten. Da kannst du beides festhalten bzw. taggen.“ Rollen und Waffen sind deshalb **Mehrfach-Tags**: `rollen` (Liste, erste = Hauptrolle, höchstens 2) und `waffen` (Liste, erste = Hauptwaffe, höchstens 3). `strittig: true` steht nur noch, wenn sogar die Hauptrolle unklar ist.

Umfang: **439 Spieler** aus den 32 Teamkadern des aktiven Spielstands (CF1, Abbild `live-save`). Jedes Porträt (`public/portraits/`) wurde einzeln angesehen. 166 Spieler haben zusätzlich eine eigene PixelLab-Figur, 273 noch nicht; deshalb war das Porträt die gemeinsame Bildquelle. Jeden Spieler mit Zweitrolle oder geänderten Waffen habe ich bei der Umstellung noch einmal im Porträt geprüft (Kontaktbögen, 106 von 107 Bildern; für „Jump and Slash“ gibt es kein Porträt, dort gilt die Beschreibung).

**Ergebnis der Umstellung:** Hauptrollen unverändert (siehe Zählung). **80 Spieler haben eine Zweitrolle.** **11 Fälle sind noch strittig** (vorher 71), Tabelle unten. 16 Spieler tragen mehr als eine Waffe.

## Wertebereich

**Rolle:** Nahkampf, Fernkampf, Magie, Heiler, Assassine (Abschnitt 2.2). Höchstens zwei Tags, die erste ist die Hauptrolle.

**Waffe (PM-Entscheid 12.12., fester Wertebereich):** elf Werte, höchstens drei Tags, die erste ist die Hauptwaffe. Die Waffe ist Optik, Animation und Lesbarkeit, sie ändert keine Wertung.

| Waffe | Id im JSON | gemeint | Hauptwaffe | alle Tags |
|---|---|---|---|---|
| Schwert | `schwert` | Klinge, Katana, Rapier, Lichtklinge, Kampfmesser | 55 | 55 |
| Axt | `axt` | Äxte, Beile, Streitaxt, Hellebarde | 9 | 9 |
| Hammer | `hammer` | Hammer, Keule, Streitkolben, Knüppel | 19 | 19 |
| Speer | `speer` | Speer, Lanze, Dreizack, Stangenwaffe | 13 | 14 |
| Dolch | `dolch` | Dolche, Messer, Wurfsterne | 14 | 15 |
| Fäuste | `faeuste` | unbewaffnet: Humanoide, Golems, Mechs | 58 | 58 |
| Klauen | `klauen` | Krallen, Pranken, Biss: Tiere und Monster | 76 | 76 |
| Bogen | `bogen` | Bogen, Armbrust | 4 | 4 |
| Schusswaffe | `schusswaffe` | Pistole, Gewehr, Geschütz, Kanone | 19 | 20 |
| Stab | `stab` | Zauberstab, Szepter, Priesterstab | 35 | 36 |
| Zauberhand | `zauberhand` | wirkt ohne Gegenstand: Hand, Buch, Kugel, Gesang | 137 | 149 |

Mehrfachwaffen (16): Neyrissa (Speer + Zauberhand), Teravolt (Fäuste + Zauberhand), Lightning (Fäuste + Zauberhand), Tyriana (Stab + Speer), Runo (Schwert + Zauberhand), Inefinna (Schwert + Zauberhand), Tidalwave (Fäuste + Zauberhand), Flarewing (Klauen + Zauberhand), Phoenix (Klauen + Zauberhand), Prototype (Fäuste + Zauberhand), Jump & Slash (Fäuste + Dolch), Kael Rex (Schwert + Schusswaffe), Tidelord (Klauen + Zauberhand), Floodspirit (Speer + Zauberhand), King Leoric (Hammer + Stab), Cinderbound Pentinent (Fäuste + Zauberhand).

## Zählung je Rolle

| Rolle | Hauptrolle | Anteil | als Zweitrolle | alle Tags |
|---|---|---|---|---|
| Nahkampf | 175 | 40 % | 20 | 195 |
| Fernkampf | 24 | 5 % | 6 | 30 |
| Magie | 117 | 27 % | 30 | 147 |
| Heiler | 56 | 13 % | 8 | 64 |
| Assassine | 67 | 15 % | 16 | 83 |

Zweitrollen nach Paar (Haupt + Zweit):

| Paar | Spieler |
|---|---|
| Nahkampf + Magie | 16 |
| Heiler + Magie | 10 |
| Nahkampf + Assassine | 8 |
| Fernkampf + Nahkampf | 7 |
| Magie + Heiler | 5 |
| Magie + Assassine | 5 |
| Assassine + Nahkampf | 5 |
| Magie + Nahkampf | 4 |
| Heiler + Nahkampf | 4 |
| Assassine + Magie | 4 |
| Nahkampf + Fernkampf | 3 |
| Magie + Fernkampf | 2 |
| Fernkampf + Assassine | 2 |
| Assassine + Heiler | 2 |
| Heiler + Assassine | 1 |
| Nahkampf + Heiler | 1 |
| Assassine + Fernkampf | 1 |

Hauptrolle nach Klasse:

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

Haupt = Hauptrolle; „Fernkampf ges.“ = Haupt- oder Zweitrolle Fernkampf; „mit Zweitrolle“ = Spieler mit zwei Rollen-Tags.

| Team | Name | Kader | Nahkampf | Fernkampf | Magie | Heiler | Assassine | Fernkampf ges. | mit Zweitrolle | strittig |
|---|---|---|---|---|---|---|---|---|---|---|
| A-A | Armageddon Aftermath | 12 | 5 | 1 | 3 | 2 | 1 | 2 | 2 | 1 |
| B-B | Blazing Beasts | 14 | 8 | 1 | 2 | 1 | 2 | 1 | 4 | 0 |
| B-P | Black Panthers | 11 | 5 | 1 | 4 | 0 | 1 | 1 | 2 | 0 |
| C-C | Cash Creators | 16 | 7 | 0 | 5 | 2 | 2 | 0 | 3 | 0 |
| C-S | Cold Steel | 13 | 8 | 0 | 3 | 0 | 2 | 0 | 2 | 0 |
| D-L | Dire Legion | 16 | 5 | 2 | 6 | 2 | 1 | 2 | 5 | 1 |
| D-P | Death Peaches | 14 | 1 | 1 | 6 | 1 | 5 | 1 | 3 | 0 |
| G-G | Golden Gladiators | 15 | 9 | 0 | 2 | 4 | 0 | 0 | 4 | 0 |
| H-R | Hell Raisers | 12 | 8 | 1 | 2 | 0 | 1 | 1 | 2 | 0 |
| L-K | Lost Kingdom | 16 | 8 | 0 | 4 | 3 | 1 | 0 | 4 | 0 |
| L-R | Last Ride | 14 | 3 | 1 | 7 | 2 | 1 | 1 | 1 | 0 |
| M-M | Mayhem Mavericks | 13 | 7 | 0 | 2 | 2 | 2 | 0 | 2 | 0 |
| M-S | Mortal Sin | 16 | 3 | 1 | 4 | 5 | 3 | 1 | 3 | 1 |
| N-N | Nunchuck Ninjas | 13 | 2 | 0 | 5 | 2 | 4 | 0 | 2 | 0 |
| N-W | Natures Wrath | 16 | 6 | 0 | 2 | 3 | 5 | 0 | 4 | 1 |
| P-C | Pirate Crew | 14 | 3 | 3 | 3 | 2 | 3 | 3 | 4 | 1 |
| P-S | Project Suicide | 11 | 4 | 0 | 4 | 0 | 3 | 0 | 0 | 0 |
| R-C | Royal Court | 15 | 4 | 2 | 6 | 1 | 2 | 2 | 4 | 1 |
| R-L | Raging Lunatics | 11 | 7 | 0 | 2 | 1 | 1 | 1 | 3 | 0 |
| R-R | Riptide Rivers | 13 | 4 | 0 | 4 | 2 | 3 | 0 | 1 | 0 |
| S-C | Stronghold Crusaders | 12 | 6 | 0 | 3 | 1 | 2 | 1 | 1 | 0 |
| S-S | Silver Soldiers | 14 | 10 | 1 | 0 | 1 | 2 | 1 | 0 | 0 |
| T-C | The Chantry | 16 | 4 | 0 | 6 | 5 | 1 | 1 | 5 | 2 |
| T-G | The Giants | 12 | 8 | 0 | 1 | 0 | 3 | 0 | 1 | 0 |
| T-T | Terrible Teachers | 16 | 8 | 1 | 3 | 2 | 2 | 2 | 4 | 0 |
| U-A | Undercover Agents | 16 | 4 | 3 | 3 | 0 | 6 | 3 | 3 | 0 |
| V-D | Vicious & Delicious | 13 | 1 | 1 | 5 | 4 | 2 | 2 | 4 | 2 |
| V-V | Vigorous Vikings | 12 | 9 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| V-W | Vigilante Wranglers | 14 | 6 | 1 | 3 | 3 | 1 | 1 | 2 | 0 |
| W-L | Wrecking Legionnaires | 13 | 8 | 1 | 2 | 0 | 2 | 1 | 1 | 0 |
| W-W | Wicked Wizards | 14 | 1 | 1 | 9 | 3 | 0 | 1 | 1 | 0 |
| Z-H | Zero Heroes | 12 | 3 | 1 | 3 | 2 | 3 | 1 | 3 | 1 |

**Fernkampf bei den Testteams:** Death Peaches 1 (Hauptrolle: Camille; Zweitrolle: keiner). Vigilante Wranglers 1 (Hauptrolle: Xyrena; Zweitrolle: keiner). Auch mit Zweitrollen kommt kein weiterer Fernkampf dazu, weil kein Kaderspieler der beiden Teams Bogen, Schusswaffe oder Wurfwaffe zeigt. Xyrena ist dazu der schwächste Fall (rote Cyborg-Hand, keine sichtbare Waffe, Klasse Bard). Der Pilot (TDM, mindestens zwei Fernkämpfer je Testteam) ist mit diesen Kadern nicht erfüllt. Ausweg für Chris: Testteams tauschen (Fernkampf ges. in der Tabelle oben, zum Beispiel U-A mit 3) oder die Fernkampf-Rolle bei Magiern mit Projektil-Zauber (Energiekugel, Feuerball) als Zweitrolle freigeben.

Fernkampf bleibt mit 24 Hauptrollen (30 mit Zweitrollen) die kleinste Rolle. Das ist kein Fehler der Sichtung: Die Porträts zeigen kaum Bögen oder Schusswaffen.

## Regeln, nach denen ich entschieden habe

- **Das Bild geht vor der Klasse.** Rolle und Waffe stehen im Porträt (Waffe in der Hand, Bogen, Stab, Zauber, Klauen). Die Klasse und die Unterklassen sind nur der Tiebreaker, weil die Unterklassen laut `lib/battle/subclass-archetypes.ts` bewusst unscharf sind.
- **Zweitrolle (neu):** Wer Klinge und Magie zeigt oder plausibel beides nutzt, bekommt beides. Eine Zweitrolle gibt es, wenn (a) das Bild zwei Dinge zeigt (Flammenschwert und Blitzhand, Dreizack und Wasserkugel, Messer und Gewehr), oder (b) die Klasse eine andere Rolle nahelegt als das Bild und das Bild dem nicht widerspricht (Berserker mit Pistole: Fernkampf + Nahkampf; Bard mit Stab: Heiler + Magie). Reine Klassenhinweise ohne jeden Bildbezug (zum Beispiel Sprinter-Fee, die nur zaubert) bleiben bei einer Rolle.
- **Waffen:** Hauptwaffe zuerst, dazu höchstens zwei weitere, nur wenn sie sichtbar sind oder die Zweitrolle sie verlangt (Schwert + Zauberhand).
- **Strittig** ist nur noch ein Fall, wenn die Hauptrolle selbst offen ist: das Bild zeigt nichts (Schreibtisch, Hoodie, Edeldame, Baby) oder die beiden Rollen liegen weit auseinander (Heiler oder Assassine, Assassine oder Fernkampf) und kein Bilddetail entscheidet. In der JSON stehen dann `alternative` und `grundStrittig`; die beiden Rollen stehen trotzdem schon in `rollen`.
- Die Felder ändern nie eine Wertung, Eignung oder Matrix (Abschnitt 2.2). Waffe und Rolle sind unabhängig: ein Heiler kann ein Schwert tragen, ein Assassine einen Speer.

## Strittige Fälle (11)

Bitte pro Zeile mit „ok“ bestätigen oder die Hauptrolle nennen. Alles, was hier nicht steht, gilt als bestätigt.

| Name | Team | Klasse | Vorschlag (Rollen, Waffen) | Alternative | Grund |
|---|---|---|---|---|---|
| Frayja Accounting | A-A | Mage | Magie + Fernkampf, Zauberhand | Fernkampf | kein Hinweis im Bild: Schreibtisch-Magierin, kein Zauber sichtbar |
| Bana | D-L | Overseer | Magie + Heiler, Zauberhand | Heiler | kein Hinweis im Bild: Mädchen im Hoodie, nichts sichtbar |
| Lord Amaranth | M-S | Bard | Magie + Assassine, Zauberhand | Assassine | kein Hinweis im Bild: Narbengesicht, nichts sichtbar |
| Puschelix | N-W | Bard | Heiler + Assassine, Zauberhand | Assassine | kein Hinweis im Bild: Pflanzenkätzchen, ohne Waffe |
| Schlurff | P-C | Tactician | Magie + Assassine, Zauberhand | Assassine | kein Hinweis im Bild: Alter Kobold, nichts sichtbar |
| Aerius Marrel | R-C | Sprinter | Assassine + Heiler, Fäuste | Heiler | kein Hinweis im Bild: Entspannter Engel, ohne Waffe |
| Desiree | T-C | Tactician | Magie + Assassine, Zauberhand | Assassine | kein Hinweis im Bild: Leoparden-Look, nichts sichtbar |
| Elyu | T-C | Tactician | Magie + Fernkampf, Zauberhand | Fernkampf | kein Hinweis im Bild: Gerüsteter Engel, nichts sichtbar |
| Nessara | V-D | Sprinter | Assassine + Fernkampf, Fäuste | Fernkampf | kein Hinweis im Bild: Rennende Elfe, ohne Waffe |
| Dalinya | V-D | Bard | Heiler + Magie, Zauberhand | Magie | kein Hinweis im Bild: Edeldame, nichts sichtbar |
| Kloeschen | Z-H | Bard | Heiler + Magie, Zauberhand | Magie | kein Hinweis im Bild: Baby, nichts sichtbar |
