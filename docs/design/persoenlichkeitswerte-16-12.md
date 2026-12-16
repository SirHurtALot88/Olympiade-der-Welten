# Versteckte Persönlichkeitswerte (Konzept, 16.12.)

Chris, 16.12.: „Es gibt ja beim Football Manager so versteckte Stats wie Professionalität, Aggressivität […] Dass du da auch einen wirklichen Wert hast, den du dir ableitest, aber für den Spieler nicht direkt anzeigst. […] aus den Attributen, den Unterklassen und vor allen Dingen den Traits. […] Renegade oder Scandalous ist ein guter Trait, um eine höhere Aggressivität zu haben. […] So könnten wir auch einen Begriff finden für den Spieler, der am ehesten dazu passt. […] Das ist eine der wichtigsten Sachen für mich. Dass die Spieler eine eigene Persönlichkeit haben, die man auf dem Feld auch sehen kann. Und dass sowas wie Freundschaft, Rivalität etc. wirkt.“

**Stand 16.12., 07:00: Chris hat alle fünf Fragen entschieden (Abschnitt 13), die Entscheidungen sind unten eingearbeitet.**

**Nur Konzept.** Kein Spielcode, keine Messläufe, keine Bestellung. Die Zahlen zur Verteilung stammen aus einer Wegwerf-Rechnung über die 2.984 Spieler in `data/generated/oly-player-stats.json` (Skript: `/mnt/project-files/persoenlichkeit/rechne.py`). Mockup: `public/mockups/persoenlichkeitswerte-16-12.html`.

## 0. Kurzfassung

- **Den Gedanken gab es schon, gebaut ist er nicht.** Am 08.11. wurde ein großes Konzept geschrieben (`persoenlichkeits-taxonomie-konzept-08-11.md`: neun verdeckte Charakterzüge, zwanzig Persönlichkeiten nach Football-Manager-Vorbild). Davon ist **nichts im Spiel**. Im Spiel gibt es heute nur sechs **Kampfstile** (Draufgänger, Beschützer, Schleicher …), die das Verhalten in der Arena steuern.
- **Vorschlag: neun versteckte Werte von 1 bis 100**, 50 ist die Mitte: Aggressivität, Professionalität, Ehrgeiz, Nervenstärke, Fairness, Loyalität, Teamgeist, Rampenlicht, Führung.
- **Herkunft:** zu etwa zwei Dritteln aus den Traits, dazu Attribute, Unterklassen, Gesinnung und ein wenig Klasse. Chris' Beispiel stimmt in der Rechnung: Spieler mit Renegade liegen bei Aggressivität im Schnitt bei 71, mit Renegade und Scandalous bei 79, alle Spieler bei 54.
- **Veränderbar:** Die Veranlagung bleibt, dazu kommt eine Prägung durch Erlebnisse, höchstens 10 Punkte je Saison und 30 insgesamt (Chris, 16.12.).
- **Ein Begriff je Spieler** aus zwanzig (Musterprofi, Hitzkopf, Schlitzohr, Treue Seele, Egomane …) plus ein Beiwort („Hitzkopf, laut“). Kein Begriff trifft mehr als 10 % der Spieler. Die Zahlen sieht man nur im Profil der eigenen Spieler; Scouting deckt bei fremden Spielern nur den Begriff auf, nie die Zahlen (Chris, 16.12.).
- **Auf dem Feld sichtbar:** wer Dreck macht und wann, wer zurückschlägt, wer sich vor einen Freund stellt, wer das Risiko nimmt. Dazu jeweils das Wort im Einblender.
- **Freundschaft und Rivalität:** Hitzige nehmen Fouls persönlicher, Faire verzeihen schneller, Treue halten Freundschaften länger, Illoyale verraten eher.
- **Grundregel bleibt:** Persönlichkeit bestimmt, **was** jemand tut, nicht **wie gut**. So bleibt die Wertung ehrlich.

## 1. Was es heute gibt (nachgesehen im Code)

| Baustein | Stand | Fundstelle |
|---|---|---|
| 36 Traits (18 gute, 18 schlechte) je Spieler | im Spiel | `traitsPositive` / `traitsNegative` |
| Sechs **Kampfstile** aus Klasse, Rasse, Unterklassen, Traits | im Spiel | `leitePers()` in `arena-engine/50-01` |
| Vier Kontakt-Regler (Kontaktbereitschaft, Härte, Disziplin, Ausweichen) plus Schalter Revanche und Schutz | im Spiel (Spurt, Takeshi, I-Spy, Zeitfahren) | `kontaktProfil()` in `arena-engine/20-02` |
| Foul-Neigung beim Schiri (Kampfstil, Regler Disziplin, Freund/Rivale) | im Spiel | `foulNeigung()` in `lib/resolve/schiri-kern.ts`, `61-14`, `82-05` |
| Wort im Einblender („Draufgänger Tidesprinter greift an“), Führungszeit je Kampfstil | im Spiel (Zeitfahren, TDM) | `61-12` Abschnitt B3b, `82-01` |
| Freundschaften und Rivalitäten (−100 bis +100) | im Spiel hinter Stempel | `lib/beziehungen/` |
| Traits außerhalb der Arena (Training, Moral, Vertrag, Kapitän, Marketing) | im Spiel, aber **sechs getrennte Trait-Listen** | u. a. `training-mode-demand-service.ts`, `marketing-modell.ts` |
| **Neun Charakterzüge, zwanzig Persönlichkeiten** | **nur Papier (08.11.), nie gebaut** | `persoenlichkeits-taxonomie-konzept-08-11.md` |

Was fehlt, ist genau das, was Chris beschreibt: ein echter Wert je Eigenschaft, aus dem alles andere liest. Heute fragt jede Stelle die Traits selbst ab, und dreizehn Traits (darunter Scandalous, Egomaniac, Diva, Cruel, Cheater) liest der Kampfstil gar nicht.

**Verhältnis zum 08.11.:** Dieses Konzept übernimmt die neun Züge und die zwanzig Namen von dort und ändert fünf Dinge: Skala 1 bis 100 statt −100 bis +100; „Temperament“ heißt jetzt Aggressivität und liest Renegade und Scandalous stärker (Chris' Beispiel); Unterklassen und Gesinnung zählen mit; die Werte sind langsam veränderbar; Anschluss an Schiri, Beziehungen und Scouting, die es im November noch nicht gab. Die sechs Kampfstile bleiben, wie sie sind: Der Kampfstil sagt, **wie einer kämpft**, die Persönlichkeit, **wer er ist**.

## 2. Die neun Werte

1 bis 100, 50 ist die Mitte. Ab 63 bzw. unter 37 gilt ein Wert als auffällig.

| Wert | Kürzel | hoch heißt | niedrig heißt |
|---|---|---|---|
| Aggressivität | AGG | geht schnell und hart auf andere los, schlägt zurück | ruhig, weicht Streit aus |
| Professionalität | PRO | trainiert, hält sich an den Plan | lässig, unzuverlässig |
| Ehrgeiz | EHR | will nach oben, nimmt die große Chance | zufrieden, wo er ist |
| Nervenstärke | NER | bleibt unter Druck kalt | wird unter Druck fahrig |
| Fairness | FAI | sauber, respektvoll | foult, trickst, macht Dreck |
| Loyalität | LOY | bleibt, verzeiht, hält zu seinen Leuten | geht, wo es mehr gibt |
| Teamgeist | TEA | Mannschaft vor sich selbst | sich selbst vor der Mannschaft |
| Rampenlicht | RAM | sucht die Bühne, redet, provoziert | scheu, verschlossen |
| Führung | FUE | geht voran, zieht andere mit | lässt sich führen |

## 3. Herleitung

    Wert = 50 + Traits + Attribute + Unterklassen + Klasse + Gesinnung      (begrenzt auf 1 bis 100)

Anteil am Gesamtausschlag über alle Spieler: **Traits 67 %**, Attribute 17 %, Unterklassen 9 %, Gesinnung 5 %, Klasse 3 %.

### 3.1 Traits (Hauptquelle)

18 Punkte = Leit-Trait, 10 bis 15 = starkes Signal, bis 8 = Färbung.

| Trait | AGG | PRO | EHR | NER | FAI | LOY | TEA | RAM | FUE |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Altruistic | | | | | +10 | +5 | **+18** | | |
| Ambitious | | +5 | **+18** | | | −5 | | | |
| Caring | −5 | | | | +10 | | +13 | | |
| Cool | −15 | | | +12 | | | | | |
| Diligent | | **+18** | +5 | | | | | | |
| Disciplined | −10 | +15 | | | +5 | | | | |
| Eloquent | | | | | | | | +10 | **+18** |
| Fair | −5 | | | | **+18** | | | | |
| FanFavorite | | | | | | | | **+18** | +5 |
| Fearless | +3 | | +5 | **+18** | | | | | |
| FiredUp | +8 | | +10 | +5 | | | | | |
| Flexible | −5 | +5 | | | | +5 | +8 | | |
| Healthy | | +8 | | +5 | | | | | |
| Loyal | | | | | | **+18** | +8 | | |
| Motivated | | +10 | +10 | | | | | | +8 |
| Relaxed | **−18** | −8 | −5 | | | | | | |
| Resourceful | | +5 | | +8 | −5 | | | | |
| Sexy | | | | | | | −3 | +13 | |
| Timid | −8 | | | **−18** | | | | −15 | −8 |
| Cheater | | −5 | | | **−18** | | | | |
| ColdBlooded | | | | +15 | −8 | | −5 | | |
| Cruel | +10 | | | | −15 | | −5 | | |
| Devious | | | | +5 | −15 | | −8 | | |
| Diva | +3 | −8 | | | | −5 | −13 | +13 | |
| Egomaniac | | | +10 | | | | **−20** | +10 | +3 |
| FaintHearted | −5 | | −5 | **−18** | | | | | |
| Feisty | **+15** | | | | −5 | | | | |
| Gambler | +4 | −10 | +5 | | −8 | | | | |
| Lazy | | **−20** | −8 | | | | | | |
| Manipulative | | | | +5 | −13 | | −8 | | +8 |
| Mercenary | | | +8 | | | **−20** | −5 | | |
| Obsessive | +4 | +13 | +10 | −5 | | | | | |
| Paranoid | +4 | | | −8 | | −8 | −5 | −15 | |
| Renegade | **+10** | −8 | | | −8 | −15 | | +8 | |
| Scandalous | **+6** | −10 | | | −8 | | | +15 | |
| Vindictive | +12 | −5 | | | −8 | −5 | | | |

**Chris' Beispiel nachgerechnet** (Aggressivität im Schnitt): alle Spieler 54 · mit Renegade 71 · mit Scandalous 70 · mit beiden 79 · mit Feisty 73 · ohne jeden hitzigen Trait 43.

### 3.2 Attribute (was bei ihm heraussticht)

Es zählt nicht die Höhe, sondern der **Abstand zum eigenen Durchschnitt** der zwölf Attribute. Sonst wäre jeder Star automatisch nervenstark und führungsstark, und Persönlichkeit wäre nur ein zweites Wort für Stärke.

    Beitrag = (Attribut − eigener Schnitt) / 4, je Wert höchstens ±8

| Attribut | wirkt auf |
|---|---|
| Torment | Aggressivität voll, Fairness halb dagegen |
| Determination | Professionalität voll, Nervenstärke halb |
| Will | Nervenstärke |
| Charisma | Führung voll, Rampenlicht halb |
| Spirit | Teamgeist halb |

Beispiel Lava Golem: Torment 96 bei eigenem Schnitt 40 gibt Aggressivität +8 (Deckel), Fairness −7.

### 3.3 Unterklassen (zusammen höchstens ±8 je Wert)

| Wert | hebt | senkt |
|---|---|---|
| AGG | Maniac +6 · Destroyer, Viking, Executioner +5 · Beast, Prime Evil +4 · Warrior, Behemoth, Vigilante, Rebel, Amazoness, Creature +3 · Jungle +2 | Monk −5 · Druid, Healer −4 · Bot, Strategist −3 · Mage −2 |
| PRO | Spec Ops, Monk +5 · Bot, Agent, Strategist, Engineer +4 · Augmented, Scout +3 · Hunter, Alchemist +2 | Maniac −4 · Rebel, Creature −3 · Beast, Jungle −2 |
| EHR | Warlock, Lord, Vampire +3 · Swashbuckler +2 | |
| NER | Assassin, Undead, Spec Ops +4 · Hunter, Viking, Ninja, Executioner +3 · Warrior, Behemoth, Apparition, Shaman +2 | |
| FAI | Angel +5 · Knight, Cleric +4 · Ambassador +3 · Vigilante +2 | Prime Evil −6 · Trickster, Pirate −5 · Assassin, Succubus, Drainer −4 · Warlock, Wraith, Vampire, Fallen Angel, Executioner −3 · Destroyer, Alchemist −2 |
| LOY | Servant +5 · Knight +4 · Guardian +3 | Rebel −5 · Wayfarer, Fallen Angel, Pirate −4 · Whore −3 |
| TEA | Healer +6 · Guardian +5 · Servant, Pet Master, Shaman, Angel, Cleric +3 · Druid +2 | Isolated −5 · Vigilante, God, Drainer −3 · Undead, Royalty, Controller −2 |
| RAM | Swashbuckler, Succubus +5 · Royalty, Whore, God +4 · Trickster +2 | Ninja −5 · Isolated, Agent, Apparition −4 · Wraith −3 · Scout −2 |
| FUE | Lord, God +5 · Ambassador, Royalty +4 · Amazoness, Controller +3 | Servant −4 |

### 3.4 Klasse und Gesinnung (klein)

- **Klasse:** Berserker AGG +4 · Tank PRO +2, LOY +2 · Bard RAM +4 · Hero FUE +4 · Templar FAI +4, PRO +2 · Tactician PRO +4 · Rogue FAI −4 · Overseer PRO +2, FUE +2 · Mage AGG −2, NER +2 · Warlord FUE +4, EHR +2 · Badass RAM +4, AGG +2 · Sprinter EHR +2 · Charger AGG +2, NER +2.
- **Gesinnung** (Feld `alignment`, bei 2.523 von 2.984 Spielern gesetzt): rechtschaffen PRO +3, LOY +3 · chaotisch PRO −3, LOY −3 · gut FAI +4, TEA +2 · böse FAI −4, AGG +3. Neu erzeugte Spieler haben heute keine Gesinnung, bei ihnen entfällt der Posten.

### 3.5 So fällt die Liga aus

| Wert | 10 % liegen unter | Mitte | 10 % liegen über | Anteil ab 75 |
|---|---:|---:|---:|---:|
| Aggressivität | 30 | 53 | 81 | 16 % |
| Professionalität | 35 | 54 | 75 | 11 % |
| Ehrgeiz | 45 | 58 | 77 | 12 % |
| Nervenstärke | 35 | 55 | 72 | 7 % |
| Fairness | 21 | 43 | 67 | 4 % |
| Loyalität | 30 | 47 | 68 | 3 % |
| Teamgeist | 32 | 48 | 70 | 7 % |
| Rampenlicht | 36 | 54 | 77 | 12 % |
| Führung | 42 | 52 | 75 | 11 % |

Die Welt ist rau: Fairness liegt in der Mitte bei 43, jeder sechste Spieler unter 25. Das passt zur Bibel (Dreck gehört dazu). Wirklich faire und wirklich treue Spieler sind selten und damit etwas wert.

## 4. Langsam veränderbar

    Wert = Veranlagung (Abschnitt 3, fest) + Prägung (−30 bis +30, im Spielstand)

Die Prägung ändert sich nur am Saisonwechsel, je Wert höchstens **10 Punkte je Saison und 30 insgesamt** (Chris, 16.12.). Traits ändern sich nicht. Wer sich im Training verändert (Attribute), verschiebt seine Veranlagung von selbst ein wenig.

| Wert | steigt um 3, wenn … | sinkt um 3, wenn … |
|---|---|---|
| Aggressivität | je neuem Erzfeind | Saison ganz ohne Strafe; ruhiger Kapitän mit Führung ab 70 |
| Professionalität | Kapitän als Vorbild (seine PRO ab 70); ganze Saison hart trainiert | Kapitän mit PRO bis 35; beim Doping erwischt (−6) |
| Ehrgeiz | Titel, Rekord, Auszeichnung | fast die ganze Saison auf der Bank |
| Nervenstärke | Entscheidung gewonnen (Finale, letzter Versuch) | in der Entscheidung versagt |
| Fairness | Sperre abgesessen und PRO ab 50 (Lehre gezogen) | drei oder mehr unentdeckte Dreck-Aktionen („kommt damit durch“) |
| Loyalität | jede volle Saison im selben Team (+2, zusammen höchstens +10); Titel mit dem Team (+5) | gebrochenes Versprechen (−5); gegen seinen Willen verkauft (−8, beim neuen Team) |
| Teamgeist | je Bund im eigenen Kader | je Erzfeind im eigenen Kader |
| Rampenlicht | Fanliebling, Rekord, großer Auftritt | lange verletzt oder vergessen auf der Bank |
| Führung | Saison als Kapitän (+5) | |

Mehrere Anlässe in einer Saison zählen zusammen, aber nie über 10 je Wert. Ein Spieler kann sich so in drei Saisons deutlich wandeln, etwa vom Zauderer zum Eisblock. Kippt dadurch der Begriff, gibt es eine Nachricht in der Inbox und einen Eintrag in der Spielerakte („Lava Golem ist ruhiger geworden: jetzt Rampensau statt Hitzkopf“). Das ist der Teil, der Figuren über Saisons leben lässt.

## 5. Der Begriff

Zwanzig Begriffe (Namen aus dem 08.11.-Konzept). Jeder ist eine Schablone über zwei bis vier Werte; der Begriff mit der besten Passung gewinnt. Wer nirgends auffällt, ist „Unauffällig“.

| Begriff | Schablone (fett = Hauptmerkmal) | Anteil | Begriff | Schablone | Anteil |
|---|---|---:|---|---|---:|
| Hitzkopf | **AGG ab 80**, FAI niedrig | 9,3 % | Einzelgänger | **RAM niedrig**, FUE niedrig | 3,9 % |
| Schlitzohr | **FAI bis 27**, NER hoch | 9,2 % | Musterprofi | **PRO hoch**, AGG niedrig, FAI hoch | 3,5 % |
| Rampensau | **RAM hoch**, PRO niedrig | 8,3 % | Unbeugsamer | NER, EHR, PRO hoch | 3,4 % |
| Treue Seele | **LOY hoch**, TEA hoch | 7,9 % | Sportsmann | **FAI hoch**, AGG niedrig | 2,8 % |
| Mannschaftsspieler | **TEA hoch**, FAI hoch | 7,5 % | Anführer | **FUE hoch**, TEA hoch, NER hoch | 2,4 % |
| Ehrgeizling | **EHR hoch**, LOY niedrig | 7,0 % | Zauderer | **NER niedrig**, EHR niedrig | 2,1 % |
| Perfektionist | **PRO hoch**, EHR hoch, AGG hoch | 6,5 % | Schlendrian | **PRO niedrig**, EHR niedrig | 2,1 % |
| Söldner | **LOY niedrig**, EHR hoch | 6,0 % | Hasardeur | FAI, PRO niedrig, AGG, EHR hoch | 1,2 % |
| Egomane | **TEA niedrig**, EHR hoch, RAM hoch | 5,4 % | Frohnatur | **AGG niedrig**, RAM hoch, NER hoch | 1,0 % |
| Eisblock | **NER hoch**, AGG niedrig | 4,8 % | Nörgler | LOY, PRO, TEA niedrig, AGG hoch | 0,2 % |
| Unauffällig | kein Wert auffällig genug | 5,6 % | | | |

**Hitzkopf strenger (Chris, 16.12.).** In der ersten Fassung war jeder fünfte Spieler ein Hitzkopf (20 %). Jetzt gilt der Begriff erst ab Aggressivität 80, und Schlitzohr erst bei Fairness bis 27. Damit liegen beide bei rund 9 %, kein Begriff liegt über 10 %, und die übrigen verteilen sich gleichmäßiger. Wer knapp darunter liegt, bekommt seinen nächstbesten Begriff und „hitzig“ als Beiwort (Krolach: „Treue Seele, hitzig“).

Rechenregel: Ein Merkmal ist bei 75 (bzw. 25) voll erfüllt, bei 50 gar nicht; Hauptmerkmale zählen doppelt; ein Begriff braucht mindestens 45 % Passung. Rund drei Viertel der Spieler haben drei passende Begriffe, gezeigt wird nur der beste.

**Beiwort.** Hinter dem Begriff steht der auffälligste Wert, der nicht schon im Begriff steckt: hitzig/sanft, fleißig/lässig, ehrgeizig/genügsam, nervenstark/nervös, fair/dreckig, treu/wechselwillig, teamdienlich/eigensinnig, laut/scheu, führungsstark/Mitläufer. So wird aus einem von zwanzig Begriffen ein eigener Mensch: „Hitzkopf, treu“ ist ein anderer als „Hitzkopf, dreckig“.

**Zwei ehrliche Befunde.** Nörgler, Frohnatur und Hasardeur sind als Hauptbegriff selten (zusammen 2,4 %); sie bleiben als seltene Typen oder fallen später weg. Und im Bestand gibt es ein paar Tippfehler (Unterklasse „Klasse“ 5-mal; 5 Traits kleingeschrieben oder in der falschen Liste), die beim Bau bereinigt werden sollten.

## 6. Echte Spieler, durchgerechnet

| Spieler | Traits | AGG | PRO | EHR | NER | FAI | LOY | TEA | RAM | FUE | Begriff |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **Lava Golem** | FanFavorite, Healthy, FiredUp / Vindictive, Scandalous | 90 | 35 | 62 | 58 | 23 | 38 | 45 | 90 | 67 | **Hitzkopf, laut** |
| **Umbros** | Diligent, FiredUp / ColdBlooded, Renegade | 84 | 53 | 65 | 79 | 23 | 28 | 45 | 56 | 45 | **Hitzkopf, nervenstark** |
| **The D** | FiredUp, Healthy, Fearless / Cruel, Renegade, Obsessive | 98 | 69 | 75 | 85 | 14 | 34 | 37 | 51 | 42 | **Hitzkopf, nervenstark** |
| **Krolach** | Loyal, Eloquent / Vindictive | 70 | 55 | 50 | 58 | 42 | 66 | 62 | 58 | 63 | **Treue Seele, hitzig** |
| **Tidesprinter** | Ambitious, Flexible, FiredUp / Gambler, Cheater | 67 | 47 | 83 | 57 | 17 | 47 | 51 | 48 | 42 | **Schlitzohr, ehrgeizig** |
| **Draco** | Fair, Diligent, Loyal / Renegade, Egomaniac | 63 | 69 | 67 | 56 | 60 | 60 | 36 | 70 | 65 | **Perfektionist, laut** |
| **Johanna** | Loyal, Motivated, Fearless / FaintHearted, Obsessive | 56 | 81 | 70 | 53 | 60 | 78 | 67 | 49 | 56 | **Treue Seele, fleißig** |
| **Sir Percival** | Loyal, Altruistic / Timid | 34 | 56 | 50 | 36 | 77 | 81 | 87 | 41 | 42 | **Mannschaftsspieler, treu** |
| **King Arlen Morgolor** | Eloquent, Altruistic | 45 | 55 | 50 | 44 | 64 | 58 | 72 | 70 | 84 | **Mannschaftsspieler, führungsstark** |
| **Rhyx'Tal** | Caring, Loyal / FaintHearted, Timid, Lazy | 28 | 30 | 37 | 6 | 67 | 68 | 76 | 35 | 44 | **Mannschaftsspieler, nervös** |
| **Cloud Strife** | Motivated, FanFavorite, Ambitious / Egomaniac, Diva | 57 | 61 | 90 | 46 | 54 | 37 | 18 | 94 | 69 | **Egomane, führungsstark** |
| **Kiti** | Ambitious, Resourceful / Vindictive, Timid, Cheater | 50 | 45 | 68 | 35 | 21 | 33 | 54 | 37 | 48 | **Ehrgeizling, dreckig** |
| **Ivy Sentinel** | (Musterbeispiel) | 34 | 89 | 65 | 71 | 91 | 62 | 61 | 50 | 50 | **Musterprofi, nervenstark** |
| **Camille** | Flexible, Diligent / Diva | 50 | 67 | 55 | 49 | 41 | 47 | 46 | 61 | 47 | **Unauffällig, fleißig** |

So liest sich ein Wert, am Beispiel Lava Golem, Aggressivität 90: Mitte 50 · FiredUp +8 · Vindictive +12 · Scandalous +6 · Unterklasse Behemoth +3 · Torment 96 gibt +8 · böse Gesinnung +3.

Zwei Dinge fallen auf: Umbros und The D haben denselben Begriff, sind aber zwei Sorten Hitzkopf. Umbros ist kalt (Nerven 79) und illoyal (28), ein Vollstrecker, der geht, wenn es woanders mehr gibt. Krolach ist auch hitzig (70), aber zuerst treu (66): Er schlägt zurück, wenn es einen der Seinen trifft. Draco ist zerrissen: fair und fleißig, aber Renegade und Egomaniac ziehen den Teamgeist auf 36.

## 7. Wie es auf dem Feld sichtbar wird

Grundregel (steht seit 16.11. im Code und im Kern-Konzept vom 12.12.): **Persönlichkeit bestimmt, was jemand tut und wie oft, nie wie gut es gelingt.** Ob ein Tackle sitzt, liest weiter nur die Eignung. Jede Entscheidung aus dem Charakter bekommt ihr Wort im Einblender (höchstens eins je Figur in 7 Sekunden, wie heute im TDM), und sie passiert nur bei echter Nähe.

### 7.1 Dreck und Schiri

Heute bekommt jeder Kampfstil einen festen Aufschlag auf die Foul-Schwere (Draufgänger +0,10 bis Bollwerk −0,06). Neu kommt der Aufschlag aus den Werten:

    Aufschlag = (50 − Fairness) / 50 × 0,08 + (Aggressivität − 50) / 50 × 0,05        (−0,13 bis +0,13)

| Spieler | Fairness | Aggressivität | Aufschlag | im TDM-Abwägen (×1,5, Schwelle 0,5) |
|---|---:|---:|---:|---:|
| Lava Golem | 23 | 90 | +0,083 | +0,12: wagt Dreck deutlich öfter |
| Umbros | 23 | 84 | +0,077 | +0,12 |
| Draco | 60 | 63 | −0,003 | ±0 |
| Sir Percival | 77 | 34 | −0,059 | −0,09: fast nie |

Dazu zwei Typen, die man im Bild erkennt:
- **Sportsmann-Schalter:** Fairness ab 75 macht nie absichtlich Dreck, auch nicht bei Rückstand.
- **Schlitzohr-Schalter:** Fairness bis 30 und Nervenstärke ab 65 wartet, bis der Schiri wegschaut (Dreck nur, wenn dessen Sicht-Chance unter 40 % liegt). Wer hitzig, aber nicht kalt ist (Lava Golem, Nerven 58), foult auch direkt vor dem Schiri. Einblender: „Schlitzohr · hinter dem Rücken des Schiris“.

### 7.2 Kontakt: wer sucht ihn, wer schlägt zurück, wer schützt

Die vier Kontakt-Regler behalten ihre Basis aus dem Kampfstil. Die heutigen Zuschläge aus 24 einzelnen Traits werden durch die Werte ersetzt (je Regler höchstens ±30 wie heute):

| Regler | Zuschlag |
|---|---|
| Kontaktbereitschaft | (AGG − 50) × 0,4 |
| Härte | (AGG − 50) × 0,2 + (50 − FAI) × 0,3 |
| Disziplin | (PRO − 50) × 0,3 + (FAI − 50) × 0,3 |
| Ausweichen | (50 − NER) × 0,4 |

| Schalter | heute | neu |
|---|---|---|
| Revanche („sinnt auf Revanche“) | Feisty, Vindictive | AGG ab 65 und FAI unter 50 |
| keine Revanche | ColdBlooded | NER ab 70 und AGG unter 60 |
| Schutz („springt für Mitspieler ein“) | Loyal, Caring, Altruistic | TEA ab 65 oder LOY ab 65 |
| kein Schutz | Egomaniac | TEA bis 30 |

Beispiel: Krolach (AGG 70, FAI 42, LOY 66) bekommt Revanche und Schutz: Er schlägt zurück und stellt sich vor die Seinen. Sir Percival (TEA 87) stellt sich vor jeden Mitspieler. Cloud Strife (TEA 18) hilft niemandem.

### 7.3 Risiko

    Wagnis = 50 + 0,4 × (EHR − 50) + 0,3 × (AGG − 50) + 0,3 × (RAM − 50)

Wagnis verschiebt nur die Schwelle, ab der eine Figur die riskante Wahl nimmt, um höchstens ±15 %: Angriff am Berg in der Rundfahrt, der schwere Versuch im Gewichtheben, der lange Pass im Football, der schwierige Sprung im Eiskunstlauf. Cloud Strife (Wagnis 81) greift früh und allein an, Rhyx'Tal (34) bleibt im Feld. Einblender: „Egomane · geht allein“.

### 7.4 Nerven

**Entschieden (Chris, 16.12.): nur Verhalten**, „sonst wäre es ja ein Boost im Vergleich zu allen anderen“. In Druckmomenten (letzter Versuch, knapper Stand in der Schlussphase, Kopf an Kopf vor dem Ziel) weicht der Nervöse (NER bis 30) dem Zweikampf aus und nimmt die sichere Wahl, der Nervenstarke (ab 70) zieht durch.

### 7.5 Wort, Fokuskarte, Kommentar

Heute steht der Kampfstil im Einblender. Neu steht dort der Begriff, sobald der Charakter die Entscheidung getragen hat, mit dem Grund: „Hitzkopf Lava Golem rächt sich an Tidesprinter“, „Treue Seele Johanna stellt sich vor Krolach“. Die Fokuskarte zeigt Begriff und Beiwort. Der Kommentar bekommt je Begriff eigene Sätze (später, mit den Stimmen).

## 8. Freundschaft und Rivalität

Heute bucht jedes Ereignis für alle gleich viel (nur die Team-Rivalität gewichtet). Neu gewichtet der Charakter, **wie** jemand etwas aufnimmt:

| Was | Regel | Beispiel |
|---|---|---|
| Foul, Tackle, K. o. gegen mich | Buchung × (1 + (meine AGG − 50) / 100), also ×0,5 bis ×1,5 | Lava Golem (90) nimmt ein Foul ×1,4 persönlich, Sir Percival (34) ×0,84 |
| Hilfe, Heilung, Anschieben für mich | Buchung × (1 + (mein TEA − 50) / 100) | Percival (87) ×1,37, Cloud Strife (18) ×0,68 |
| Groll verblasst | normal ×0,85 je Saison; Fairness ab 70: ×0,75 (verzeiht); AGG ab 75: ×0,92 (nachtragend) | |
| Freundschaft verblasst | ×(0,85 + (LOY − 50) / 500), also 0,75 bis 0,95 | Johanna (78) hält Freunde fast doppelt so lange wie Umbros (28) |
| Revanche in der Zielwahl | der Posten „Beziehung“ bleibt bei höchstens 0,3; AGG ab 65 erreicht ihn schon bei Rivalität −45 statt −60 | |
| Verrat (Bündnisse, z. B. Battlefield) | kommt nur in Frage bei LOY unter 40 oder FAI unter 35 | Umbros ja, Johanna nie |
| Streit im eigenen Kader | zwei Hitzköpfe (AGG ab 70) mit Teamgeist bis 40 im selben Kader: eine Reiberei je Saison | wirkt über die Stimmung (B7) |
| Kapitän | Führung ab 70 dämpft Streit unter Mitspielern (negative Buchungen ×0,7) | King Arlen (84) hält den Laden zusammen |

Die Grenzen des Beziehungs-Systems bleiben (höchstens ±0,3 in der Zielwahl, Stimmung ±1 je Beziehung und ±3 gesamt, Jury nie).

## 9. Außerhalb des Feldes (ein Wert statt sechs Listen)

| Bereich | liest heute | liest neu |
|---|---|---|
| Training (Intensitäts-Wunsch) | zwei Trait-Listen | Professionalität und Ehrgeiz |
| Moral (wer meckert, wer hält still) | zwei Trait-Listen | Aggressivität, Rampenlicht, Loyalität |
| Vertrag (bleibt er, was fordert er) | Loyal, Mercenary, Diva, Egomaniac | Loyalität und Ehrgeiz |
| Kapitänswahl | eigene Trait-Liste | Führung und Teamgeist |
| Marketing (Posten „Persönlichkeit“) | eigene Trait-Liste | Rampenlicht und Führung |

Das ist Aufräumarbeit und kommt zuletzt. Die Wirkungen sollen dabei so stark bleiben wie heute.

**Ausnahme Kapitän (Chris, 16.12.): Führung fließt in die Auswahl des Team-Kapitäns ein**, und zwar früh (Scheibe P2). Die Kapitäns-Empfehlung und die Wahl der KI-Teams lesen Führung zuerst und Teamgeist als Zweites. Bei den eigenen Spielern steht Führung als Zahl in der Auswahl, bei allen anderen entscheidet sie nur im Hintergrund.

## 10. Was der Manager sieht

**Entschieden (Chris, 16.12.): Die Zahlen stehen im Spielerprofil, aber nur bei Spielern des eigenen Teams. Durch Scouting findet man sie nie heraus.** Fremde Spieler zeigen höchstens Begriff, Beiwort und Auffälligkeiten in Worten. Das Wissen ist je Team getrennt (Mehrspieler: Chris, Franky und Ramona sehen jeweils nur die Zahlen ihrer eigenen Spieler und nur, was ihr eigenes Scouting weiß).

| Stufe | Wann | Was man sieht |
|---|---|---|
| 0 | fremder Spieler, nie gesichtet | „Charakter unbekannt“ |
| 1 | fremder Spieler, gesichtet (Scouting-Kurzbericht) | der Begriff |
| 2 | fremder Spieler, Scout-Auftrag abgeschlossen | Begriff, Beiwort und zwei Auffälligkeiten in Worten („neigt zu Dreck“, „nachtragend“) |
| 3 | **eigener Spieler**, ab dem ersten Tag | Begriff, Beiwort und alle neun Werte als Zahl von 1 bis 100 im Profil |

Wechselt ein Spieler das Team, sieht der neue Manager die Zahlen, der alte behält nur Begriff und Beiwort. Neben einer Zahl steht kein Wort („hoch“), das gibt es nur dort, wo keine Zahl gezeigt wird.

Wo es steht: Spielerakte (eigener Block „Charakter“ neben den Beziehungen), Kaderliste und Transfermarkt (Spalte Begriff), Einsatzliste (Begriff am Spieler), Arena (Einblender, Fokuskarte). Sortieren und Filtern nach dem Begriff zeigt nur, was das eigene Team weiß; Unbekannte stehen am Ende. Nach den Zahlen sortieren kann man nur im eigenen Kader. Das hält die Scouting-Nebel-Regel ein (nie eine Schätzzahl um den wahren Wert).

## 11. Leitplanken

- **Wertung:** Alles in Abschnitt 7 und 8 ändert, wer was tut, und bewegt damit den Fingerabdruck. Jede Scheibe mit Wirkung bekommt den Stempel, nennt die geänderten Zeilen und hält rho (gegen die reine Eignung) und die Pp-Schranke ein. Messläufe nur nach Chris' Ja. Sollte der Attribut-Anteil die Pp-Prüfung stören (Torment steuert Verhalten in einer Disziplin, die Torment nicht bezahlt), liest die Arena die Werte ohne Attribut-Anteil.
- **Stempel:** `seasonState.persoenlichkeitsRegel`, Abfrage `persoenlichkeitAktivFuer(gameState)`, Rückweg `OLY_PERSOENLICHKEIT=aus`, Notbremse `aus-sofort`. Die Veranlagung wird gerechnet und nicht gespeichert; nur die Prägung liegt im Spielstand.
- **Matrix als Daten**, nicht im Code verstreut (eine Datei unter `data/source/`), damit Chris' Änderungswünsche an einzelnen Traits eine Zeile sind.
- **Eignungsmatrix unangetastet.** Kein neuer Trait, keine neuen Spielerdaten.
- **Mehrspieler:** Wissen je Team, nichts hängt an einem festen Benutzer.

## 12. Bau in Scheiben (je ein frischer Thread, ein PR)

| Scheibe | Inhalt | Wertung |
|---|---|---|
| P1 Kern | Herleitung, Begriff, Beiwort, Stempel, Tests, Verteilungs-Sonde | neutral |
| P2 Anzeige und Kapitän | Block „Charakter“ im Profil (Zahlen nur im eigenen Team), Spalten, Wissensstufen, Scouting-Anschluss; Führung in der Kapitänswahl | neutral für die Arena |
| P3 Schiri und Dreck | Werte in die Arena (wie `bz`), Aufschlag und die zwei Schalter in Zeitfahren und TDM | ändert Fingerabdruck |
| P4 Kontakt | Regler und Schalter aus den Werten statt aus 24 Traits, zuerst nur die zwei Benchmarks | ändert Fingerabdruck |
| P5 Beziehungen | Charakter-Gewicht bei Buchung und Verblassen, Verrat-Bedingung | hinter dem Beziehungs-Stempel |
| P6 Prägung | langsame Veränderung am Saisonwechsel, Inbox und Akte | neutral für die Arena |
| P7 Außerhalb | Training, Moral, Vertrag, Marketing lesen die Werte | Wirtschaft und Entwicklung |
| P8 Risiko und Nerven (nur Verhalten) | je Disziplin beim jeweiligen Disziplin-Bau | je Disziplin |

P1 und P2 können sofort gebaut werden und stören den Zeitfahren- und TDM-Bau nicht.

## 13. Chris' Entscheidungen (16.12.)

| Frage | Entscheidung |
|---|---|
| 1. Die neun Werte | „Super, passt sehr gut.“ Zusatz: Führung soll in die Auswahl des Team-Kapitäns einfließen (Abschnitt 9, Scheibe P2). |
| 2. Die Begriffe | Chris wollte die Aufteilung in Prozent sehen: Tabelle in Abschnitt 5. Hitzkopf von 20 % auf 9,3 % gesenkt, kein Begriff über 10 %. Zu den Namen selbst gab es keinen Einwand. |
| 3. Was man sieht | Die Zahlen stehen im Spielerprofil, aber nur bei eigenen Spielern. Scouting deckt sie nie auf (Abschnitt 10). |
| 4. Nervenstärke | Nur Verhalten, keine Leistungswirkung (Abschnitt 7.4). |
| 5. Tempo | Höchstens 10 Punkte je Saison und 30 insgesamt (Abschnitt 4). |

Damit sind die Scheiben P1 und P2 baubar.
