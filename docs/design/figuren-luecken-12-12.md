# Figuren-Lücken im aktuellen Spielstand (12.12.)

Nur Prüfung und Schätzung, **nichts bestellt**. Anlass: In der Arena-Aufnahme (Spieltag 6, TDM, Vigilante Wranglers gegen Death Peaches) erscheinen Facecloak, Ivera, Liora Somnia und Fox als glatzköpfige Ersatzfiguren.

## Ergebnis in Kürze

- **Die vier Spieler gehören nicht zu einem menschlichen Team.** Im aktiven Spielstand (CF1, `new-game-1796654869247-gnyyyw`, Saison 1, Spieltag 6) ist nur **Death Peaches (D-P)** menschlich (`seasonState.teamControlSettings`, `ownerId` `user_local`, also Chris; Franky und Ramona haben in diesem Spielstand kein Team). **Vigilante Wranglers (V-W) ist ein KI-Team** und war der Gegner. Die Regel „eigener Kader: alle Figuren immer vorhanden“ ist damit **eingehalten**: alle 14 Death-Peaches-Spieler haben eine Figur mit allen vier Basis-Animationen in Süd, Ost und Nord.
- **Kein Zuordnungs-Bug.** Der Figurenindex (388 Einträge, davon 387 Spieler und der Schiedsrichter `__schiri`) deckt sich mit den Ordnern unter `public/sprites/figuren/` (389 Ordner, einziger Überzähliger: `corsair-legacy`, bewusste Ausnahme) und mit der Arena-Tabelle `public/mockups/battle-mode.figuren.js` (388 Einträge). Für jeden Spieler im Spielstand, dessen Slug im Index steht, liefert die Tabelle denselben Slug. Facecloak, Ivera, Liora Somnia und Fox fehlen schon im Index: sie haben **keine** Figur, sie werden also nicht verfehlt.
- **Lücke insgesamt:** 273 der 439 Kaderplätze in den 32 Teams haben keine Figur (62 %). Unter allen 2984 Spielern haben 387 eine Figur, 2597 keine.

## Wie die Arena eine Figur findet

1. Der Slug ist der Namensteil der Spieler-ID (`player-1498-facecloak` -> `facecloak`; `lib/data/figurenSprites.ts`, `slugFromPlayerId`).
2. Der Index `data/generated/figuren-sprites.json` führt je Slug Rotationen und Animationen; `scripts/baue-arena-figuren.mjs` macht daraus die Tabelle `public/mockups/battle-mode.figuren.js`, **Schlüssel ist der Spielername**.
3. Die Engine (`arena-engine/11-03-figur-sprite-koerper.js`, `ohneEigeneFigur`) nimmt für Namen ohne Tabelleneintrag die generische Standfigur `BAU_STD` (die glatzköpfige Ersatzfigur) und hängt eine runde Porträt-Marke darüber.
4. Ein Abgleich Index gegen Tabelle gegen Spielstand-Namen ergab keine Abweichung (keine doppelten Spielernamen, kein Namens- oder ID-Versatz). Alle 387 Spielerfiguren haben walk, angriff, treffer, tod in Süd, Ost und Nord; Unvollständiges gibt es nicht.
5. Hinweis am Rande: Der Kommentar in `11-03-figur-sprite-koerper.js` nennt noch „361 von 2984“ und „rund 88 %“; heute sind es 387 und 87 %. Reiner Kommentarstand, keine Wirkung.

## Menschliche Teams und Lücken

| Team | Manager | Kader | ohne Figur | unvollständige Animationen |
|---|---|---:|---:|---:|
| D-P Death Peaches | Chris (`user_local`) | 14 | 0 | 0 |

Frühere Spielstände in derselben Datenbank (nicht der aktive) haben menschliche Teams mit Lücken (T-G, S-C, C-C, N-N); sie sind Altlast und werden hier nicht gezählt. Franky und Ramona sind im aktiven Spielstand keinem Team zugeordnet; sobald sie eines führen, gilt für deren Kader dieselbe Regel.

## Kader ohne Figur, je Team (alle 32, Stand Abbild 12.12. 21:00)

| Team | Kader | ohne Figur | Spieler ohne Figur |
|---|---:|---:|---|
| A-A Armageddon Aftermath | 12 | 5 | Leira, Neyrissa, Nestinats, Keg, Morvak |
| B-B Blazing Beasts | 14 | 7 | Lurker, Atchu, Cerberus, Sylith, Drift Marrow, Mossbound, Weevil |
| B-P Black Panthers | 11 | 10 | Queen Butterfly, The Thing, Flayed Star Reaver, Pha'tul, Vega, Marenna, Moses, Bond, Duskwhisper, Ragnarok |
| C-C Cash Creators | 16 | 12 | Drash, Sage Mage, PIX-E, Yaorenwo, Loli, Migraya, Robocop, JACK-BOT, Eremal, Lightning, Hydra, Valtheris |
| C-S Cold Steel | 13 | 8 | Afro, Thorun, Hyeliaze, Com Clarksson, Garnis Brinemaw, Bastian, Concrypto, Tenchu |
| D-L Dire Legion | 16 | 11 | Avilia, Aelindra, Akame Quicktooth, Lord Zedd, Shin Chan, Jeraziah, Tetora, Nimril, Pvt Smith, Phoebe, Illyra Fay |
| D-P Death Peaches | 14 | 0 |  |
| G-G Golden Gladiators | 15 | 6 | Guardian Nurukan, Frosttitan, Auza, Qafsiel, Ironstride, Talissa |
| H-R Hell Raisers | 12 | 11 | Darkbow, Schattenwind, Nightshade, Tzeentch, Ishtui, Toothkrix, Black Knight, Berzerk, Xhya, Demonicon, Hellraiser |
| L-K Lost Kingdom | 16 | 12 | Killian, Mhu'Thak, Nrogor, Necrophos, Whisperveil, Pitchblack, Venanli, Elyndra, Eldwyn, Corvus, Morb, Steroid |
| L-R Last Ride | 14 | 11 | Monochrome, Amalyth, Armored Wraith, Charity, Lunaro, Kols, Grokka, Myth, Necromancer, Kebet, Monk Ambra |
| M-M Mayhem Mavericks | 13 | 7 | Synthra, Vaal, Devi, Grondak, Familie Flauschwinge, Maura, Kush'Mora |
| M-S Mortal Sin | 16 | 11 | Vervain, Tidalwave, Glibbera Onboarding, Messiah, Aeloria, MIRA-K4, Colonys Sting, Mary Estelle Wren, Witzkralle, Mirrojor, Dorothy |
| N-N Nunchuck Ninjas | 13 | 7 | Eorialia, Chandra, Sonnenherz, Soora Moonshadow, Ciri Eisblatt, Nyxiel, Starweaver |
| N-W Natures Wrath | 16 | 6 | Flarewing, Venosk, Ironclaw, Phoenix, Kardenbelak, Ruxiliaa |
| P-C Pirate Crew | 14 | 10 | Bongo Skydrop, Zephie, Jhin Fate, Siren, Tulpia, Schlurff, Ember Callahan, Brother Kokonutt, Cassian, Prototype |
| P-S Project Suicide | 11 | 4 | General Maneketh, Xuteria, Bovarox, Callistra |
| R-C Royal Court | 15 | 10 | Tentacle, Fallen Angel, Remiel, Alara Silverlight, Goldweaver, Amoreus, Aerius Marrel, Arun Shimmermore, Executioner, Weird |
| R-L Raging Lunatics | 11 | 7 | Moro, Jump & Slash, Columbra & Dovian, Venomouth, Rook Mareth, Taurimoth, Thornstrike |
| R-R Riptide Rivers | 13 | 10 | Demiora, Toxic, Nyrven, Sarna, Dorya, Kaelith, Wavebreaker, Yssara, Coral, Darkfish |
| S-C Stronghold Crusaders | 12 | 8 | Grunak Crumbhand, King Aethar, Kael Rex, Darkray, Wispwhisker, Zinnik, Kappa Waterboard, Dark Cloud |
| S-S Silver Soldiers | 14 | 9 | Mawroot Titan, Bonethrone, Voltus, Scrappy, Panzerblitz, Coralville, Lionfrog, Enoma, Dromekar |
| T-C The Chantry | 16 | 9 | Fyrin, Chonk Seraph, Elyu, Grimborg, Peter Poison, Lakshmi Ekelmann, Runtha, Desiree, Brimlina |
| T-G The Giants | 12 | 10 | Steamhorse, Magmus, Ieloma, King Gorak, Tidelord, Lawuth, Kranoth, Volcano, Frosthoof, Phyriel |
| T-T Terrible Teachers | 16 | 5 | Horst Wilhelm, Chronenhirte, Stryker, Knorpsel, Velveth Howl |
| U-A Undercover Agents | 16 | 9 | Udjnyna, ETPPC, Ravager, Soulstorm, Vaprix, Lucy, Shadowrunner, Muria Sisters, Yarden |
| V-D Vicious & Delicious | 13 | 9 | Ferramina, Dalinya, Andromeda, Hitomi, Sylzhe, Nessara, Waxia, Elaine, Nebelkind |
| V-V Vigorous Vikings | 12 | 8 | Muradin, Gunther, Mongrel, Sarah, Leif Eriksson, Thorwald, Vraccs, Skag |
| V-W Vigilante Wranglers | 14 | 10 | Xyrena, Lady Owen, Sir Finley, Facecloak, Danada, Ranya, Krissy, Fox, Liora Somnia, Ivera |
| W-L Wrecking Legionnaires | 13 | 11 | Fog, Ravenor, Haekazura, Sir Turlin Pfahlhut, Alastor, Butcher, Nobunaga, Chou, Corven, Hammertime, Rynna |
| W-W Wicked Wizards | 14 | 11 | Mentorax, Lamayan, Balrik, Luluria, Vortex, Prince Ravel, Inge, Eylgrin, Father Slurpentine, Hollowmonk, Flamira |
| Z-H Zero Heroes | 12 | 9 | Violetscale, Cinderbound Pentinent, T Mask, Vireetha, Celebrimbor, King Leoric, Silentblade, Nyxor, Skye EX30 |
| **Summe** | **439** | **273** | |

Vigilante Wranglers (V-W), Gegner der Aufnahme: Xyrena, Lady Owen, Sir Finley, Facecloak, Danada, Ranya, Krissy, Fox, Liora Somnia, Ivera (zehn von 14).

## Kostenschätzung (Generationen)

Messbasis: sechs Figuren vom 21.11. (`docs/design/figuren-kader-dp-21-11.md`): Basis fest 10, Animationen 12 bis 18, Summe 22 bis 28, **Mittel 24,5**. Eine 16-Bilder-Richtung kostet 1 Generation bis Canvas 92 px, 2 ab 96 px; Treffer (8 Bilder) immer 1. Der Kanon liefert nur Süd, Ost, Nord (West gespiegelt), das sind 12 Animationsrichtungen je Figur.

| Umfang | Figuren | Schätzung | Spanne |
|---|---:|---:|---:|
| Eigener Kader (Death Peaches) | 0 | 0 | 0 |
| Vigilante Wranglers (nur falls Chris es freigibt) | 10 | rund 245 | 220 bis 280 |
| Alle 32 Kader | 273 | rund 6.700 | 6.000 bis 7.650 |
| Alle Spieler (2984) | 2597 | rund 63.600 | 57.000 bis 72.700 |

Fünf Blickrichtungen (S, SO, O, NO, N, Rest gespiegelt) wären im Kanon nicht vorgesehen: SO und NO brächten je Figur acht weitere Animationsjobs, also etwa 8 bis 12 Generationen mehr (32 bis 38 je Figur). Das ist eine Hochrechnung ohne Messung; der Index kennt heute nur Süd, Ost, Nord.

Einordnung: Das Monatskontingent beträgt 5000 Generationen (Chris, 07.12.), von denen GMs, Sponsoren, Items und Kulissen schon Anteile binden. Alle 32 Kader in einem Monat sind damit nicht machbar; das Gesamtkonzept braucht eine Reihenfolge (zum Beispiel nur Spieler, die in den nächsten Spieltagen im Einsatz stehen, oder Stufen nach Team). Für andere Teams als das eigene bleibt die Sperre bestehen, bis Chris freigibt.
