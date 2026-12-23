# Asset-Bedarf aller 20 Disziplinen: Requisiten, Kulissen, Effekte (15.12.)

Stand 15.12. nachmittags. **Nur Doku, nichts bestellt, nichts gebaut.** Ziel (Chris, 15.12.): Was brauchen die 20 Disziplinen noch an Werkzeugen, Möbeln, Hindernissen, Hallen und Effekten, damit der Bau wirklich wie die Mockups aussieht? Vom Werkzeug beim Breaking bis zum Essen beim Wettessen.

**Nicht Teil dieses Dokuments:** Figuren-Animationen (Jubel, Sprung, Sitzen usw.) stehen in `animationsbedarf-15-12.md` (PR #2320). Das dortige **Effekt-Paket** (sieben Element-Geschosse und -Einschläge, Pfeil, Bolzen, Kugel, Wucht- und Stich-Bogen, rund 30 bis 40 Generationen) ist hier nicht noch einmal gezählt. Hier stehen nur die **disziplintypischen** Effekte.

**Quellen:** `docs/design/bauplan-disziplinen-15-12.md` (Abschnitt 4 Asset-Bedarf), die Konzept-Dokus `*-varianten-15-12.md` und `*-pool-15-12.md` (Abschnitte Requisiten, Platzhalter, Grenzen), `animationsbedarf-15-12.md` Abschnitt 8, dazu der Bestand unter `public/sprites/` (nur Dateinamen und je ein Kontaktbogen, Bögen unter `/mnt/project-files/assetbedarf/`). Mockup-HTML wurde nicht gelesen.

---

## 1. Kurzfassung

- **Bestand:** rund 310 Arena-Bilder (`arena/**`, davon 36 `fx_*`), 79 Kulissen-Bilder, 431 Bilder der Zeitfahr-Welten. Sauber isometrisch und freigestellt sind **nur** die Zeitfahr-Teile (`welten/zf-requisiten`, `zf-tor`, #2259, #2263), die TDM-Arena (`arena/tdm/`) und ein Teil von `arena/vielfalt/` und `arena/climbing/`.
- **Der Rest ist Vorder- oder Seitenansicht** (Einschätzung nach Kontaktbogen und den Hinweisen der Mockup-Docs): fast alles in `arena/*.png` (Hindernisse, Burg, Fallen, I-Spy-Möbel, Truhen, HYROX-Geräte), Hockey-Tor und Strafbank, Tennisnetz, Jurypult, Hantel und Heben-Teile, Schachsteine, Wettessen-Teller und Eimer. Für den Bau in Iso müssen sie neu. Die Handgeräte (`arena/handgeraete/`, `folter-*`, Waffen) sind kleine Hand- und Anzeigebilder und bleiben so brauchbar.
- **Lücke gesamt:** grob **560 bis 650 Generationen** für Requisiten, Kulissen und disziplinspezifische Effekte (Genauigkeit etwa ±40 %), mit 25 % Puffer **700 bis 800**. Davon rund 110 für **gemeinsame Bausteine**, die mehrere Disziplinen brauchen und deshalb zuerst gebaut werden. Das passt in den Monatsrahmen (5.000 Generationen laut `docs/regeln/pixellab.md`), braucht aber Probe-vor-Masse je Gruppe.
- **Größte Posten:** I-Spy (Pool mit 12 Fundort-Typen, etwa 100), Takeshi (Pool, etwa 45 bis 55 plus gemeinsame), Showcase, Wettessen, Schach (zwölf Steinfiguren in Iso), Mini-DM.
- **Kein Asset-Bedarf** (Code genügt): Linien, Pillen, Balken, Ringe, Pfeile, Kurven, Zahlen auf Tafeln, Blickkegel, Lärmring, Fährtenlinie, Spannungskurve. Das sind Zeichnungen der Anzeige, keine Bilder.

---

## 2. Lesehilfe und Methode

**Status je Asset:**

| Zeichen | Bedeutung |
|---|---|
| **iso** | vorhanden, isometrisch und freigestellt, im Bau direkt nutzbar (PM-Sichtung beim Einbau trotzdem Pflicht) |
| **seite** | vorhanden, aber Vorder- oder Seitenansicht; für Iso neu zu bestellen. Als Platzhalter nutzbar, nicht als Endzustand |
| **?** | vorhanden, Ansicht nur nach Kontaktbogen geschätzt (Schrägsicht ohne klare Seite); vor Verwendung einmal im Spiel ansehen |
| **fehlt** | gibt es nicht, im Mockup gezeichneter Platzhalter oder Overlay |
| **Code** | braucht kein Bild |

**Gemeinsam** nennt die anderen Disziplinen, die dasselbe Teil brauchen (siehe Abschnitt 3, Kennung G1 bis G17).

**Schätzmodell (Generationen, Iso, freigestellt, ein Teil je Bild):** aus den gemessenen Bestellungen am 14.12.: Zeitfahr-Requisiten 127 Generationen für 52 Teile (rund 2,4 je Teil, `zeitfahren-requisiten-14-12.md`), Tor, Tafel, Zentrum 18 für 12 Bilder (1,5 je Bild, `zeitfahren-tor-tafel-zentrum-14-12.md`), breites Tor 10 für 4 Gebiete (`strecken-assets-probe-14-12.md`). Daraus:

| Art | Generationen |
|---|---|
| einfaches Teil (Pfosten, Tafel, Kiste) | 2 |
| Teil mit Plattenproblem oder Tor mit Balken (Iso-Tor nur „um 45 Grad gedreht“) | 3 bis 4 |
| jeder weitere Zustand (zu, offen, kaputt, an, aus) | 1 bis 1,5 |
| Gruppe aus Bausteinen | je Baustein 2, Gruppe wird im Bauskript zusammengesetzt |
| Effekt-Sprite (Blatt mit 3 bis 6 Bildern) | 2 bis 4 |

Das sind Erfahrungswerte, keine Preise. Das Bauskript schneidet Platten und Flecken weg und spart Generationen (Lehre #2259). **Lehren, die für alle Bestellungen gelten:** pixflux statt pixen, ein Gegenstand je Bild, nur positive Prompts („kein Sockel“ macht es schlimmer), Tore nur „turned 45 degrees and seen diagonally from a corner“, Rauch weglassen (macht die Engine).

---

## 3. Gemeinsame Assets (zuerst bauen, sonst doppelt)

Jedes Teil wird **einmal** bestellt und von allen genannten Disziplinen genutzt. Die Zahl ist die Schätzung für alle Zustände zusammen.

| Kennung | Asset (Iso, freigestellt) | Zustände | Gebraucht von | Bestand | Gen |
|---|---|---|---|---|---:|
| **G1** | **Hochstuhl des Schiris** (plus Wandrichter-Plattform) | Stuhl, Plattform | Fechten B, Tennis, Climbing, Spurt, Eiskunstlauf (Spotter), Football, Hockey | fehlt; Schiri-Figur ist da, Blickkegel ist Code | 5 |
| **G2** | **Jurypult mit Lampen und Tafeln** (Buzzer, fünf Tafelrahmen, Zahl ist Code) | Pult, Tafel hoch/durchgestrichen, Lampe an/aus | Showcase, Eiskunstlauf | `showcase-jurypult`, `kampfrichterlampen` = seite | 7 |
| **G3** | **Hebel, Hebelpult und Kurbelrad** | Hebel oben/unten, Rad ruhig/dreht | Breaking, Takeshi (Kurbel mit Plattform), Mini-DM (Hebelpult mit Kabel), Battlefield, I-Spy | fehlt | 6 |
| **G4** | **Tor mit Fallgitter und Rammbock** | zu, halb, offen, Risse, kaputt | Takeshi (O12), Spurt B, Battlefield B, I-Spy (Tor-Kammer), TDM (Stil) | `burg_tor`, `hof_tor`, `viel-takeshi-steintor` = seite/?; TDM-Tore (`tor_*`) = iso, aber andere Art | 9 |
| **G5** | **Fass-Familie** (Pechfass, Sprengfass, Wasserfass) | heil, brennt, geplatzt | Battlefield, Mini-DM, Breaking (Eimer), Takeshi | `viel-faesser`, `viel-minidm-fass-explosiv`, `falle_fass` = ?/seite | 5 |
| **G6** | **Pappwand (durchbrechbar)** | heil, Riss, kaputt | Mini-DM, Takeshi, TDM (Chris-Wunsch 14.12.) | fehlt | 4 |
| **G7** | **Seil (spannbar) und Rammbock-Stamm** | gespannt, schlaff, gekappt; Stamm | Climbing (Seil 9 m), Gewichtheben A (Tauziehen), Battlefield, I-Spy | `hind_seil`, `climbing_seilsack` = seite; `uebergang_seil` (Climbing) = ? | 6 |
| **G8** | **Eishallen-Bande** (gerade, Ecke, Tor-Lücke, Plexiglas), **Eistor, Strafbank, Auswechselbank** | Teile je Typ | Eiskunstlauf, Hockey, Basketball (Bank), Football (Bank) | `hockey-tor`, `hockey-strafbank`, `kiss-and-cry` = seite/?; `tdm/eis_*` nur Boden und Säule | 10 |
| **G9** | **Bodenhindernisse** (Dornenhecke, Stachelfeld, Schlammfeld) | je ein Feld, Stück-Bausteine | Takeshi (O05, O09), Mini-DM, Spurt | `grube_*`, `viel-takeshi-schlammpfuetze`, `falle_spitzen` = ?/seite | 8 |
| **G10** | **Tafel am Stiel, Uhr, Votum-Tafel** (Text ist Code) | Rahmen, Uhr 2 Bilder | Eiskunstlauf (Ansage), Showcase (Risiko-Tafel entfällt mit C), Schach (Kreidetafel, Votum), Football (Anzeige), Takeshi (Wegweiser) | `schachuhr`, `menueschild`, `climbing wegweiser` = ? | 6 |
| **G11** | **Tisch, Bank, Podest** (lang, kurz, klein, groß) | je Baustein | Wettessen (Tafel, Bänke), Schach (Podeste, Tische), Breaking (Werkzeugtisch), I-Spy (Ablagetisch), Showcase (Zauberkiste-Stand), Gewichtheben (Plattform) | `bankettafel`, `heben-plattform`, `ispy_schreibtisch` = seite | 8 |
| **G12** | **Bühnen-Baustein** (Planken, Vorhang, Rampenlicht, Laufsteg, Mikroständer) | Teile, Vorhang zu/auf | Showcase, Eiskunstlauf (Kiss-and-Cry-Ecke), Schach (Lebendschach-Podium), Wettessen (Festhalle) | `buehne/*` (nur Schachsteine), `showcase-*` = seite | 9 |
| **G13** | **Fackelständer, Lichtquellen** (Fackel, Laterne, Scheinwerfer) | an, aus | Fechten, Takeshi, Schach, Breaking, I-Spy | `fackel.png`, `viel-fackel` = ?; `climbing halle_scheinwerfer` = ? | 3 |
| **G14** | **Tribüne und Zuschauer-Gruppen in Iso** | Tribünen-Baustein (gerade, Ecke), Zuschauer sitzt/jubelt | Hockey, Football, Basketball, Tennis, Eiskunstlauf, Spurt A, Battlefield (fehlt am Rand), Showcase | `tdm/publikum_*`, `basketball/zuschauer`, `takeshi_tribuene`, `climbing halle_tribuene` = seite/?; Zeitfahr-Zuschauer Wüste = iso | 10 |
| **G15** | **Netz, Wand, Gitterzaun** (Tennisnetz, Wandtennis-Wand mit Zielscheibe und Loch, Käfigzaun gerade und Ecke) | Wand heil/Loch, Zaun an/aus | Tennis A und B, Basketball C (Käfig), Mini-DM (Strom-Käfig), Football (Graben-Zaun) | `tennis-netz` = seite; `kaefig_*` = ? (Mini-DM) | 9 |
| **G16** | **Fahnen und Banner** (Mast, Teamfarben per Einfärbung) | Fahne steht, schlaff, geklaut | Battlefield (Besitz), Climbing (Fahne), Takeshi (Zielband), Gewichtheben (Fahne am Seil), Spurt | `battlefield-fahnenmast` = seite; `viel-takeshi-fahnenreihe`, `deko_banner` = ?/seite | 4 |
| **G17** | **Wurf- und Fundstücke** (Rose, Plüschtier, Tomate, Zettel, Umschlag, Krone, Ball klein) | je ein Bild, zweimal mit Zustand | Eiskunstlauf, Showcase, I-Spy (Zettel), Fechten D, Mini-DM (Krone), Tennis (Ball) | Bälle (`basketball/ball`, `ball_football`) = iso-tauglich; Rest fehlt | 6 |
| | | | **Summe G1 bis G17** | | **115** |

**Reihenfolge der gemeinsamen Teile:** G4, G3, G7, G6, G5 (Hindernis-Kern für Takeshi, Mini-DM, Battlefield, Breaking), danach G9, G11, G12 (Hallen und Pool-Teile), dann G1, G2, G8, G10, G14 bis G17.

---

## 4. Tabelle je Disziplin

Nur Requisiten, Kulissen, Effekte. „Gen“ = Schätzung der Generationen für **disziplineigene** Teile **ohne** die gemeinsamen G1 bis G17.

### 4.1 Zeitfahren (Benchmark Bahn)

Läuft in eigenen Threads. Hier nur, was offen ist.

| Asset | Status | Gemeinsam mit |
|---|---|---|
| 13 Teile und 4 Gruppen je Gebiet (Fels, Baum, Busch, Gipfel, Bergwertung, Zuschauer) | **iso** (#2259, 127 Gen) | Staffel (Strecke gleich) |
| Tor, Tafel, Zentrum je Gebiet (4 Gebiete) | **iso** (#2263), in die Welt noch nicht eingebaut | Staffel, Spurt, Takeshi-Start |
| breites Start- und Ziel-Tor (4 Gebiete) | **iso** (#2269), noch nicht eingebaut | Staffel, Takeshi (Tor für 2 bis 8 Spuren) |
| Zuschauer Höllenschlund und Moorwald | **fehlt** (Platte bzw. Baumrahmen, mehrere Versuche, entfallen) | G14 |
| Höllen-Startbogen und Startblöcke | **fehlt** | Spurt (Startblock) |
| Felsentor, Brücke, Absperrung, Tribüne je Gebiet | **fehlt** (laut `strecken-assets-probe-14-12.md` offen) | G14, Takeshi |
| karierte Start- und Ziellinie am Boden | **Code** (Einfärbung des gemalten Wegs) | Staffel, Spurt |
| `zf-startpodest`, `zf-leitpfosten`, `zf-warnschild`, `zf-zwischenzeit-tor` | seite, durch die iso Teile ersetzt | |
| Windschatten-Sog, Rundfahrt-Peloton | **Code** (Linien, Staub aus `fx_bodenstaub`) | |

**Gen (eigen): rund 25** (Hölle-Start 6, Felsentor und Brücke je Gebiet 12, Absperrung 4, Rest Nachbesserung).

### 4.2 TDM (Benchmark Kampf)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Tore (4), Säulen heil/Bruch, Barrikaden, Kabine, Mauer, Boden (Matsch, Schnee, Eis, Sand) | **iso** (`arena/tdm/`, #2282) | Stil-Vorbild für alle Hallen |
| Publikum sitzt und jubelt | **seite** | G14 |
| FX: Heilpuls, Heilstrahl, Lavakugel, Pfeil, Respawn-Licht, Schutzbogen, Zauberkreis, Zauberkugel | **vorhanden** (acht Sprites) | Effekt-Paket (#2320) |
| Pappwand und Fallen (Chris 14.12., P10/P11) | **fehlt** | G6, G9, G5 |
| Element-Geschosse und -Einschläge (Eis, Blitz, Gift, Schatten, Licht, alle Einschläge) | **fehlt** | Effekt-Paket (#2320), hier nicht gezählt |
| Rüstungs-Zeichen („prallt ab“) | **Code** plus `fx_funken` | Breaking, Mini-DM |

**Gen (eigen): rund 14** (Publikum Iso 6, Deckungs-Teile 4, Nachbesserung 4).

### 4.3 Takeshi (Hindernis-Pool, Welle 1)

Pool aus 12 Hindernissen und rund 14 Bausteinen (Pfosten, Torbalken, Balken lang, Steinwand und Zinne, Plattenfeld, Gitter, Seil, Kurbel mit Plattform, Band mit Rollen, Hecke, Schlammfeld, Wasserfläche, Banner und Tafel, Zielband). Bewegung gehört dem Requisit, nicht der Figur.

| Hindernis / Teil | Status | Gemeinsam mit |
|---|---|---|
| O01 Fegearm mit Nabe | `falle_fegearm` = **seite**, `viel-takeshi-pendelaxt` = ? | Mini-DM (Säge), Battlefield |
| O02 Kanone | `viel-takeshi-kanone` = ? | Battlefield |
| O03 Gabelung: Wackelbrücke, Türenwand, Wegweiser | `bruecke_wackel_*` = seite, `viel-takeshi-holzbruecke` = ?, `falle_tuer` = seite; Türenwand und Wegweiser **fehlen** | G10 |
| O04 Mauer mit Räuberleiter (**Probe zuerst**), Kletterseil | `burg_mauer`, `hind_mauer` = seite; Seil **fehlt** iso | G7, Climbing |
| O05 Schlammgrube | `grube_*`, `viel-takeshi-schlammpfuetze` = ? | **G9** |
| O06 Rätseltor mit Scheiben | **fehlt** | I-Spy (Tor-Kammer, Siegel) |
| O07 Torwächter (vorhandene Figur) | Figur da, Torbogen `viel-takeshi-steintor` = ? | G4 |
| O08 Leuchtpfad, Leuchtplatten | **fehlt** (Plattenfeld mit Zustand aus/leuchtet) | I-Spy (Druckplatten) |
| O09 Dornenhecke | **fehlt** iso | **G9** |
| O10 Balken-Wippe mit Gegengewicht | `hind_balken` = seite | |
| O11 Gegenlauf-Band mit Rollen | **fehlt** | |
| O12 Fallgitter mit Kurbel | **fehlt** | **G3, G4** |
| Start- und Zielbogen, Startgatter, Aus-Bank, Zielband | `takeshi_torii`, `hof_tor` = ?/seite; Rest **fehlt** | Spurt, Zeitfahren (Tor 2 bis 8 Spuren) |
| Hof-Kulisse | `arena/takeshi-hof/` (13 Bilder) = ? | |
| Staub, Funken, Spritzer, Einschlag | **vorhanden** (`fx_*`) | |

**Gen (eigen): rund 45** (14 Bausteine je 2 bis 3 = 35, Zustände 10). **Probe: Mauer, 3 bis 5 Gen, dann Halt.**

### 4.4 Staffel (D Große Staffel, gemergt #2292–#2294, Bau noch offen)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Stab (Boden und Hand) | `geraet-staffelstab` = Handgerät, Boden-Stab **fehlt** | |
| Wechselposten je Team (16 Teams = Teamfarbe per Einfärbung) | **fehlt** | G16 |
| Zonenmarkierung, Wechselgasse | **Code** (Boden-Decal) | |
| Eisfläche (Frostpass-Etappe) | Boden Frostpass **iso**, `tdm/boden_eis` | G8 |
| Rangturm, Schilder, Regie | **Code** | |
| Strecken, Tore, Zuschauer | wie Zeitfahren (iso) | Zeitfahren |

**Gen (eigen): rund 8.**

### 4.5 Spurt (A Pulk, B Hatz, C HYROX; alle ja)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Startblock | **fehlt** | Zeitfahren (Hölle-Start) |
| Zielbogen | `spurt_bogen_in`, `spurt_bogen_finish` = **seite**; `spurt-kopfstreifen`, `-fussstreifen` = seite | Zeitfahren-Tor |
| Hürde | `hind_huerde` = seite | |
| Tribüne (A) | `takeshi_tribuene` = seite | **G14** |
| Fallgitter (B) | **fehlt** | **G4** |
| Schlammgrube, Fackeln, Steinbruch-Wände (B) | Schlamm ?, Fackel ?, Wände **fehlen** | G9, G13 |
| Hallenboden, Roxzone-Schilder (C) | Boden **fehlt**, Schilder **fehlen** | G10 |
| HYROX-Geräte (Burpee, Farmers, Sandsack, Schlitten, SkiErg, Wall Ball) | `hyrox_*` = **seite** (acht Bilder), `hyrox_arena.jpg` Kulisse | |

**Gen (eigen): rund 15** (Start/Zielbogen 4, Hürde 2, Steinbruch-Wände 4, Hallenboden 3, HYROX nur wenn Seite stört: +10 optional).

### 4.6 Wettessen (B Das Band, Welle 2)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Tafel, Bänke | `bankettafel` = seite | **G11** |
| Band (Laufband-Segmente, Wende zur Halbzeit) | **fehlt** | G9 (Band-Familie Takeshi O11) |
| Schüsseln, Teller, Tellerstapel, Krug, Eimer | `wettessen_teller_normal`, `wettessen-eimer`, `-flaschen` = seite | |
| vier Gerichte mit je zwei Bildern (voll, angebissen) | **fehlt** | |
| lebende Gerichte (Würmer, Iso) | `monster/wurm_klein`, `wurm_gross` = seite (alte Ansicht) | |
| Servierwagen, Küchenluke | **fehlt** | |
| Menüschild, Wimpelkette | `menueschild`, `wettessen-wimpelkette` = seite | G10 |
| Flammen (C, Höllenschärfe als Würze), Soße, Würge-Wolke, Spritzer | `fx_spritzer`, `fx_funken` vorhanden; Flamme und Wolke **fehlen** | Basketball B (Flamme) |
| Halle: Jahrmarkt, Bierzelt, Nachtmarkt | `kulissen/wettessen/*.jpg` (breite Kulisse) | |

**Gen (eigen): rund 38** (Band 6, Geschirr 8, Gerichte 10, Würmer 4, Wagen und Luke 4, Effekte 6).
**Posen** (Sitzen und Essen, Zurücklehnen) stehen in #2320, nicht hier.

### 4.7 Breaking (Folter; A Doppelkerker, B Reihe)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| zehn Werkzeuge (Brandeisen, Daumenschraube, Keil, Nagelkeule, Peitsche, Rute, Säge, Strick, Vorschlaghammer, Zange) in zwei Fassungen | **vorhanden** (`folter-*`, `folter2-*`), Hand- und Anzeigebilder | Mini-DM, TDM |
| Streckbank, Bock, Glutbecken, Käfig, Ketten, Stachelstuhl, Jungfrau, Eimer, Pfahl | `ring-*` = ?/seite (Bock, Streckbank, Stachelstuhl sehen schräg aus, Ketten und Käfig frontal) | |
| Werkzeugtisch mit echten Werkzeug-Bildern | **fehlt** (Tisch leer, Werkzeuge als Overlay) | **G11** |
| Kurbelrad (Zustand ruhig/dreht), Glocke, Hebel | **fehlt** | **G3** |
| Gitterwand für Eingriff vom Rand | **fehlt** | G15 (Zaun) |
| Dampf, Eimerwurf (Wasser), Funken | Funken, Blut (14 Bilder) **vorhanden**; Dampf und Wasserwurf **fehlen** | Wettessen, Eiskunstlauf |
| „Rüstung prallt ab“ | **Code** plus `fx_funken` | TDM |
| Kerker-Kulisse | `kulissen/breaking/keller*.jpg` | |

**Gen (eigen): rund 14** (Werkzeugtisch über G11, Gitterwand 4, Dampf 2, Wasser 2, Streckbank und Bock neu in Iso 6 nach Sichtung).
**Pose Liegen und Sitzen (Opfer)** steht in #2320.

### 4.8 Gewichtheben (A Das Seil, B Das Lastenlager; v2 Strongman-Halle)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Hantel, Plattform, Rampe, Sack, Silo, Lampen | `heben-*`, `kampfrichterlampen` = **seite** | G2 (Lampen) |
| Seil mit Mittelfahne, Fersenpflöcke, Boden-Linien | **fehlt** | **G7, G16** |
| Säcke in Stapeln, Sack-Zustände (liegt, getragen) | `heben-sack` = seite | |
| Stein (heute ein Amboss als Platzhalter) | `viel-ambosse` = ?; Findling **fehlt** | |
| Lastenlager (Regal, Rampe, Silo) in Iso | **fehlt** | |
| Scheiben in vier Größen, Kreidebecken, Lastentafel (C Hantel-Finale, Reserve) | **fehlt** | G10, Climbing (Kreide) |
| Strongman-Halle (#2299): Hafen, Oase, Sandsack-Kulisse | `kulissen/gewichtheben/*.jpg` | |
| Staub, Schweiß, Kreidewolke | `fx_bodenstaub` ja; Kreide: `fx-climbing-kreide-lite` nutzbar | Climbing |

**Gen (eigen): rund 24** (Sack-Familie 6, Findling 3, Lastenlager 8, Silo/Rampe iso 4, Hantel iso 3).
**Posen Ziehen, Tragen, Stemmen** stehen in #2320.

### 4.9 Showcase (A Doppelbühne, B Casting; C entfällt)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Bühne mit Planken und Rampenlicht, Vorhang | **fehlt** iso | **G12** |
| Jurypult mit Buzzer und Lampen | `showcase-jurypult` = seite | **G2** |
| Seilwinde, Sandsack, Falltür, Nebelmaschine | **fehlt** | Gewichtheben (Sandsack) |
| Mikroständer, Zauberkiste, Hantel, Reifen mit Ständer, Sprungmatte, Tomatenkiste | `geraet-mikrofon` = Hand; Rest **fehlt**; Hantel `heben-hantel` = seite | G17, Gewichtheben |
| Felsbrocken, Zielscheibe (alte Showcase-Requisiten) | `showcase-felsbrocken`, `-zielscheibe` = seite | |
| Risiko-Tafel (C) | **entfällt** mit C | |
| Nebel, Rauch, Konfetti, Wurf-Effekte, Lichtkegel | Konfetti, Feuerwerk **vorhanden**; Nebel, Lichtkegel **Code** oder 2 Gen | |
| Kulisse Bühne, Festival, Zirkus | `kulissen/showcase/*.jpg` | |

**Gen (eigen): rund 28** (Seilwinde, Falltür, Nebelmaschine, Zauberkiste je 3 = 12, Reifen, Matte, Kiste, Hantel 10, Effekte 6).

### 4.10 Eiskunstlauf (A Eis-Duell, B Paarlauf; fünf Juroren)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Bande mit Tor, Eistor, Strafbank | `hockey-strafbank`, `kiss-and-cry` = seite/? | **G8** |
| Jurytafeln mit Zahlen, Durchstreichen | **fehlt** | **G2** |
| Ansage-Tafel, Votum | **fehlt** | **G10** |
| Umschlag, Rosen, Plüschtiere | **fehlt** | **G17** |
| Eisfläche in Iso mit Rille (Decal), Kufenspur | `kulissen/eiskunstlauf/*.jpg`, `tdm/boden_eis_a` | Hockey, Staffel (Eis) |
| Kiss-and-Cry-Ecke | `arena/eiskunst/kiss-and-cry` = ? | G12 |
| Eisstaub, Eissplitter | `fx_eisstaub` **vorhanden**, Splitter: `fx_blut_eissplitter` nutzbar | Hockey |
| Kufe | `geraet-kufe` = Hand | |

**Gen (eigen): rund 8** (Eisboden Iso 3, Rille und Kufenspur 2, Nachbesserung 3). Der Rest ist gemeinsam (G2, G8, G10, G17).
**Posen** (Gleiten, Pirouette, Sprung, Sturz, Hebung) stehen als Stufe 2 in #2320, nicht beauftragt.

### 4.11 Schach (A Lebendschach, B Beratungsschach)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| zwölf Steinfiguren (sechs Typen, zwei Farben) in Iso | `buehne/schach_weiss`, `schach_schwarz` = **seite** (Vorderansicht, sechs Typen) | |
| Brett-Boden (Felder, gemalt) | **fehlt** | Bodenbausteine |
| Podeste, Tische | **fehlt** | **G11** |
| Kreidetafel, Votum-Tafel, Schachuhr | `schachuhr` = ? | **G10** |
| Trommel (Zeitdruck) | **fehlt** | |
| Schlag-Effekte (Stein zerbricht) | `fx_blut_truemmer`, `fx_bodenstaub` nutzbar | |
| Kulisse Park, Zug | `kulissen/speed-schach/*.jpg` | |

**Gen (eigen): rund 32** (zwölf Steine je 2 = 24, Brett-Boden 3, Trommel 2, Schlag-Effekte 3). Probe: ein Turm weiß und einer schwarz, dann Halt.

### 4.12 Battlefield (A Bündnisse, C Der Wagen; B Reserve)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Fahnen (vier Teams, Besitz) | `battlefield-fahnenmast` = seite | **G16** |
| Pechfass, Sprengfass | `viel-battlefield-*`, `falle_fass` = ? | **G5** |
| Palisade, Panzersperre, Sandsackmauer, Stacheldraht, Wachturm, Kratertrichter, Munitionskiste, Funkmast | `viel-battlefield-*` (7 Bilder) = **?** (Schrägsicht, ansehen) | Mini-DM |
| **Wagen** (Fracht, Räder, Last), **Gleis-Baukasten**, vier Team-Tore | **fehlt** (C, Chris-Wahl) | G4 (Tore) |
| Burg: Mauer, Tor, Fallgitter, Hebel, Wehrgang, Rammbock (nur B, Reserve) | `burg_*` = seite; Rest fehlt | **G3, G4, G7** |
| Zuschauer am Rand | **fehlen** | G14 |
| Truhe (Kriegskasse) | `truhe_*` = seite | I-Spy |
| Wurf-Bogen, Geschosse | **Code** plus Effekt-Paket | |
| Kulisse Wüstenruine, Eroberung | `kulissen/battlefield/*.jpg` | |

**Gen (eigen): rund 22** (Wagen 6 mit Zuständen, Gleis-Baukasten 6, Tore je Team 4, Truhe Iso 3, Zuschauer über G14).

### 4.13 I-Spy (Pool mit 12 Typen, Hallen-Baukasten, Welle 3)

Der Pool-Doc nennt **50 bis 70 Einzelbilder**, Umfang in Generationen **nicht geschätzt**. Meine Schätzung mit 2 Gen je Bild:

| Gruppe | Status | Gemeinsam mit |
|---|---|---|
| Truhe ×3 Stufen (zu/auf), Aktenschrank, Schreibtisch, Bücherwand mit ziehbaren Büchern, Zeugenstuhl und Zeuge, Waage mit Gewichten | `truhe_1..3`, `ispy_aktenschrank*`, `ispy_schreibtisch*`, `ispy_verhoerstuhl` = **seite** („taugen nicht“, Doc) | G11 |
| Tor in vier Rissstufen, Rammbock | **fehlt** | **G4, G7** |
| Spiegel mit Lichtquelle und Kristall | **fehlt** | |
| Druckplatten mit Gittertor, Spitzenfelder, Hebel | **fehlt** | **G3, G9, Takeshi O08** |
| Hinweiswand mit Zetteln, Tresor | **fehlt** | G17 |
| Sternenuhr mit Pult und Räderwerk; Siegelplatte mit Obelisk | **fehlt** | |
| Hüllen: Wanddeko und Boden für Gewölbekeller, Sternwarte, Zeughaus (Werkstatt, Archiv, Salon sind da) | `kulissen/i-spy/*.jpg` (6 Kulissen) | |
| Deko (Säule, Fasswand, Regalblock, Statue, Fackelständer, Kampfteppich, Paravent, Zettelstapel) | **fehlt**; Säule und Fackel ?, | G13 |
| Zahnrad und Funken, Lärmring, Fährtenlinie, Platzring | Funken da, Rest **Code** | |

**Gen (eigen): rund 100** (Fundorte 60, Hüllen 25, Deko 10, Zustände 5; schwankt stark mit Probe). **Probe: Sternenuhr, Tor-Kammer, Hinweiswand, je Spielweise ein Typ, 3 bis 5 Gen**, danach Halt (steht schon als „ja“ im Pool-Doc).

### 4.14 Mini-DM (A Die Grube greift an; C nur Krone)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Deckung-Kiste, explosives Fass, Jersey-Barriere, Medipack, Neonrohr, Stahlfass | `viel-minidm-*` (6 Bilder) = ? (Schrägsicht) | G5 |
| Stachelfeld, Flammendüse mit Pfosten, Säge, Hammersäule, Abdeckplatten | **fehlt**; `falle_spitzen`, `falle_walze`, `falle_fegearm` = seite | **G9**, Takeshi O01 |
| Pappwand | **fehlt** | **G6** |
| Sprengfass | `viel-minidm-fass-explosiv` = ? | **G5** |
| Hebelpult mit Kabel | **fehlt** | **G3** |
| Krone (wandert) | **fehlt** | G17 |
| Team-Banner, Brüstung | **fehlen** | G16 |
| Käfig mit Strom (an/aus) | `kaefig_ecke_an/aus`, `kaefig_gerade_an/aus` = ? | **G15** |
| Kulisse Basis, Sägewerk, Strom-Käfig | `kulissen/mini-dm/*.jpg` | |
| Gitter-Podest | **entfällt** (Besiegte bleiben liegen) | |
| Funken, Flammen, Blut, Rauch | Blut, Funken **vorhanden**; Flamme **fehlt** | Wettessen, Basketball |

**Gen (eigen): rund 20** (Falle je Zustand: Säge, Hammersäule, Flammendüse je 4 = 12, Abdeckplatten 3, Brüstung und Banner 3, Flamme 2).
**Reparatur Elyssa** (Nordost und Südost ohne Angriff, Treffer, Tod) ist Figuren-Arbeit (#2320, #2322).

### 4.15 Tennis (A Schlagwahl, B Wandtennis)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Netz in Iso | `tennis-netz` = **seite** | **G15** |
| Wand mit Zielscheibe und Loch (Wandtennis, **Probe zuerst**), Bretterwand | **fehlt** | **G15** |
| Hochstuhl | **fehlt** | **G1** |
| Schläger-Handrequisit | `geraet-tennisschlaeger` **vorhanden** | |
| Ball (klein, Spur) | **Code** oder 1 Gen | G17 |
| Linien, Zielmarke, Rufwelle | **Code** | |
| Plätze: Court, Dach, Riviera | `kulissen/tennis/*.jpg` | |
| Staub, Splitter | `fx_bodenstaub`, `fx_funken` | |

**Gen (eigen): rund 10** (Boden-Decal Linien in Iso 3, Ball 1, Bank und Handtuch 3, Nachbesserung 3).

### 4.16 Fechten (A Planke; B Blinder Fleck und C Brüchiger Boden offen)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Planke mit Arealen, Abgrund (Lücke), Fackelpfosten, Pforten, Balkon (A) | **fehlt** | G13 (Fackel), G4 (Pforte) |
| Hochstuhl, Piste mit Linien, Trefferlampen, Krüge (B) | **fehlt** | **G1**, G2 (Lampen) |
| Steinplatten mit Rissen, Gong, Bohle, Wasserfläche (C, Reserve) | **fehlt** | |
| Spruchbuch, Zettel, Daumen-Hand, Fahnen der Menge (D, nur Overlay) | **Code** oder G17 | |
| Degen | `geraet-degen` **vorhanden** | |
| Kulisse Piste, Schlosshof | `kulissen/fechten/*.jpg` | |
| Blitz (Parade), Funken, Stoßring | `fx_klingen`, `fx_funken`, `fx_hieb` **vorhanden** | |

**Gen (eigen): rund 15** (nur A und B: Planke und Abgrund 6, Pforten und Balkon 5, Piste und Lampen 4; C optional +10).

### 4.17 Climbing (A Kreuzende Routen mit Seil-Regel, B Boulder-Halle)

Hat den **größten vorhandenen Bestand** an Wand, Griffen, Rastpodesten, Übergängen und FX (`arena/climbing/`, `kulissen/climbing-*`, 59 Dateien, Wand in drei Stufen). Ansicht nach Kontaktbogen nicht geprüft (?).

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Wand, Griffe (vier Farben), Rastpodest, Seilbrücke, Abseilstand, Seil-Übergänge, Buzzer, Tribüne, Scheinwerfer, Startbogen | **vorhanden** (canyon, eisfall, halle) | G14, G13 |
| Seil 9 m (spannbar, reißt, gekappt) | `uebergang_seil` = ?; spannbar **fehlt** | **G7** |
| Haken, Block, Zapfen, Eisbrücke, Fahne, Matte, Richterplattform (A und B) | **fehlt**; `climbing_matte`, `climbing_kreidebeutel`, `climbing_eiszapfen` = seite | **G1, G16** |
| FX: Buzzer, Eisbruch, Glocke, Kreide, Steinschlag | **vorhanden** (fünf Sprites, `-lite`) | Gewichtheben |

**Gen (eigen): rund 10** (Haken, Block, Zapfen je 2, Eisbrücke 3, Matte 2; Fahne und Plattform über G16/G1).

### 4.18 Football (A Lese-Duell, B umgebaut: Graben und Korb)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Feld (Rasen, Strand) | `kulissen/football/*.jpg`, `rasen.png` | |
| Ball, Helme | `ball_football`, `helmet_*` **vorhanden** | G17 |
| Torpfosten, Bänke | **fehlen** | G8 (Bank) |
| **Graben** (Wassergraben mit Rand, vier Teile), **Krake** (Auftauchen, Zugriff) | **fehlt** | G15 (Zaun) |
| Korb in der Mitte | **offen**: Wirkung noch nicht entschieden, **keine Bestellung vor Chris' Urteil** | Basketball (Korb) |
| Videobox, Flaggen (Strafe) | **fehlen** | G16, G1 |
| Linien, Ziel-Linie, Lücken-Ringe, Schub-Balken | **Code** | |
| Wasser, Tentakel-Spritzer | `fx_spritzer` **vorhanden** | Wettessen |

**Gen (eigen): rund 18** (Graben 8, Krake 5, Torpfosten 3, Videobox 2).

### 4.19 Basketball (A Spielzug-Duell, B Heißer Lauf, C Käfig-Streetball; ohne Chris-Urteil)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Parkett, Streetcourt, Linien | `basketball/parkett.png`, `kulissen/basketball/*` **vorhanden** | |
| Ball, Wappen, Zuschauer, Schussuhr | `basketball/ball`, `wappen_*`, `zuschauer`, `schussuhr_rahmen` **vorhanden** | G14, G10 |
| Korb in acht Richtungen (`korb_links/rechts/hinten/vorne/front/seite/topdown`) | **vorhanden**, aber im Maßstab zu groß (Ring läge auf Kopfhöhe, Mockup-Doc); Neubestellung nach Richtungsentscheid | Football (Korb) |
| Käfigzaun (C) | `kaefig_*` ? | **G15** |
| Bänke, Auswechselbank | **fehlt** | G8 |
| Flamme (B Heißer Lauf), Groll-Faden, Blick-Linien, Wurf-Meter, Puste-Balken | Flamme **fehlt**; Rest **Code** | Wettessen, Mini-DM |

**Gen (eigen): rund 8** (Korb neu im richtigen Maßstab 3, Flamme 3, Bank 2).

### 4.20 Hockey (A Linien lesen, B Groll und Strafbank, C Schlussminute; ohne Chris-Urteil)

| Asset | Status | Gemeinsam mit |
|---|---|---|
| Eisfläche mit Linien | `kulissen/hockey/eis.jpg`, `tdm/boden_eis_a`; Linien **Code** | Eiskunstlauf, Staffel |
| Bande mit Plexiglas, Tore mit Netz, Strafbank, Auswechselbank | `hockey-tor`, `hockey-strafbank` = **seite** | **G8** |
| Puck, Pfeife, Schiri | `hockey-puck`, `hockey-schiedsrichter-pfeife` **vorhanden** | G1 |
| Schläger | `geraet-hockeyschlaeger` **vorhanden** | |
| Tribüne mit Publikum | **fehlt** iso | **G14** |
| Eisstaub, Kufenspur | `fx_eisstaub` **vorhanden**, Kufenspur **Code** | Eiskunstlauf |

**Gen (eigen): rund 6** (Tore im Hockey-Maßstab 4, Netz 2; der Rest über G8, G14).

---

## 5. Effekte

### 5.1 Schon vorhanden (nur Dateinamen geprüft)

| Gruppe | Bestand |
|---|---|
| Blut, Treffer | 14 Blut-Bilder (`fx_blut_*`), `fx_hieb`, `fx_klingen`, `fx_funken`, `fx_spritzer` |
| Staub, Eis | `fx_bodenstaub`, `fx_eisstaub`, `fx_blut_eissplitter` |
| Fest | `fx_konfetti`, `fx_feuerwerk` |
| Waffen | `waffen/muendungsfeuer*` (drei) |
| TDM (iso) | `fx_heilpuls`, `fx_heilstrahl`, `fx_lavakugel`, `fx_pfeil`, `fx_respawn_licht`, `fx_schutzbogen`, `fx_zauberkreis`, `fx_zauberkugel` |
| Climbing | Buzzer, Eisbruch, Glocke, Kreide, Steinschlag (`-lite`) |

### 5.2 Fehlt und wird von Disziplinen gebraucht

Das **Element-Paket** (Eis, Blitz, Gift, Schatten, Licht, Einschläge) steht in #2320 und ist hier nicht gezählt. Disziplin-Effekte:

| Effekt | Gebraucht von | Art | Gen |
|---|---|---|---:|
| **Flamme** (Höllenschärfe, Heißer Lauf, Flammendüse) | Wettessen C, Basketball B, Mini-DM, Takeshi | Sprite-Blatt, Schleife | 3 |
| **Dampf und Rauch** (Werkstatt, Küche) | Breaking, Wettessen, Mini-DM | Sprite-Blatt (Rauch macht sonst die Engine) | 2 |
| **Wasser, Eimerwurf, Spritzer groß** | Breaking, Wettessen, Football (Graben), Tennis (Loch) | Sprite-Blatt | 3 |
| **Holz- und Steinsplitter** (Bohle, Pappwand, Mauer bricht) | Fechten C, Mini-DM, Takeshi, Battlefield | Sprite-Blatt | 3 |
| **Zahnrad und Funkenregen** (Räderwerk springt auf) | I-Spy, Takeshi (Kurbel) | Sprite-Blatt | 2 |
| **Nebel und Lichtkegel** (Rampenlicht) | Showcase, Eiskunstlauf, Schach | 2 Sprites, Rest Code | 3 |
| **Schweiß, Atemwolke, Kreide** | Gewichtheben, Eiskunstlauf, Climbing | vorhanden nutzen, höchstens 1 Blatt | 2 |
| **Rosen und Plüschtiere im Flug** | Eiskunstlauf, Showcase | über G17 | (in G17) |
| Lärmring, Blickkegel, Fährtenlinie, Platzring, Pillen, Pfeile, Kurven, Ringe | I-Spy, Fechten, Tennis, Battlefield, alle | **Code** | 0 |
| **Summe Effekte (disziplin)** | | | **18** |

---

## 6. Kulissen und Böden

Für alle 20 gibt es **breite gemalte Kulissen** (`kulissen/<disziplin>/*.jpg`, 79 Dateien, PixelLab). Die Mockups bauen die Halle dagegen **in Iso aus Boden-Kacheln und Wand-Bausteinen**. Was dort fehlt:

| Boden oder Halle | Gebraucht von | Bestand | Gen |
|---|---|---|---:|
| Hallenboden (Pflaster, Parkett, Planken) in Iso | Wettessen, Schach, Showcase, Spurt C, Basketball | `boden_pflaster`, `parkett`, `boden_stein` = Kacheln **vorhanden** | 3 (Planken, Brett-Boden Schach in Schach gezählt) |
| Eisfläche in Iso mit Rille und Kufenspur | Eiskunstlauf, Hockey, Staffel | `tdm/boden_eis_a`, `boden_eis` **vorhanden** | (in Eiskunstlauf) |
| Käfig-, Streetcourt-Boden | Basketball C, Mini-DM | `kaefig_*`, `streetcourt` | 0 bis 3 |
| Steinbruch-Wände | Spurt B | **fehlt** | (in Spurt) |
| Gewölbekeller, Sternwarte, Zeughaus (Hüllen) | I-Spy | **fehlt** | (in I-Spy) |
| Wand-Bausteine Halle (Steinwand, Ecke, Tür) | alle Hallen-Disziplinen | `boden_stein`, `mauer_ziegel`, `tdm/mauer_front` = seite | 6 (einmal, gemeinsam) |

**Gen: rund 9 zusätzlich** (Wand-Bausteine und Planken), Rest steckt in den Disziplinen.

---

## 7. Generationen-Schätzung

**Annahme:** Probe-vor-Masse (je Gruppe 3 bis 5 Gen Probe), ein POST je Bild, Ausschuss im Schnitt eingerechnet, Figuren und Animationen **nicht** gezählt.

| Block | Gen (Schätzung) |
|---|---:|
| Gemeinsame Bausteine G1 bis G17 | 115 |
| Wand-Bausteine und Planken (Abschnitt 6) | 9 |
| Disziplinspezifische Effekte (Abschnitt 5.2) | 18 |
| Zeitfahren (offene Teile) | 25 |
| TDM | 14 |
| Takeshi | 45 |
| Staffel | 8 |
| Spurt | 15 |
| Wettessen | 38 |
| Breaking | 14 |
| Gewichtheben | 24 |
| Showcase | 28 |
| Eiskunstlauf | 8 |
| Schach | 32 |
| Battlefield | 22 |
| I-Spy | 100 |
| Mini-DM | 20 |
| Tennis | 10 |
| Fechten (A und B) | 15 |
| Climbing | 10 |
| Football | 18 |
| Basketball | 8 |
| Hockey | 6 |
| **Summe** | **rund 600** |
| mit 25 % Puffer (Nachbestellungen, Reparaturen, Stilkorrekturen) | **rund 750** |

**Einordnung:** Von den 5.000 Generationen des Monatsrahmens sind das 12 bis 15 Prozent. Nicht eingerechnet sind das Element-Effekt-Paket (30 bis 40), die Figuren-Animationen (#2320, bis D-P rund 135 Gen in Stufe 1) und die Diagonalen-Lücke (eigener Auftrag). Die Schwankung liegt vor allem bei **I-Spy** (60 bis 150), **Takeshi** (35 bis 70) und den Iso-Neuaufnahmen von Seitenbildern, die oft Platten oder Flecken liefern (#2259: 127 Gen für 52 Teile, davon viel Nachbesserung). **Einsparhebel:** gemeinsame Bausteine zuerst; Zustände aus Bausteinen im Bauskript zusammensetzen; Einfärbung statt Neubestellung für Teamfarben (Fahnen, Posten, Banner); Seitenbilder als Platzhalter weiterverwenden, bis die Disziplin an der Reihe ist.

---

## 8. Reihenfolge (passend zum Bauplan)

Der Bauplan (`bauplan-disziplinen-15-12.md`) fährt **Zeitfahren und TDM zuerst und ungestört**, dann Phase A (Bausteine), dann Welle 1 (Takeshi, Staffel D, Showcase). Die Zahlen der Schritte sind gerundet und summieren sich auf etwa 600 bis 650. Die Assets laufen **einen Schritt vor dem Bau** der jeweiligen Scheibe, damit die Scheibe nicht auf Bilder wartet. **Pro Schritt eine Probe (3 bis 5 Gen), dann Pflicht-Halt und PM-Sichtung, erst bei „sehr gut“ die Masse.** Kein Asset-PR ohne PM-Sichtung mergen. Ein Thread je Gruppe, Skripte bestellen je Aufruf nur eine Gruppe.

| Schritt | Inhalt | Gen | Wann | Haltepunkt |
|---|---|---:|---|---|
| **0** | Zeitfahren und TDM (eigene Threads): Einbau der Tore und Tafeln (#2263, #2269), Höllen-Start, Pappwand und Fallen für TDM P10/P11 | 25 + 14 | läuft, ungestört | je Gebiet Sichtung, Chris-Freigabe je Gebiet vorher |
| **1** | **Hindernis-Kern** (Phase A4, bewegte Requisiten): G4 Tor mit Fallgitter, G3 Hebel und Kurbel, G7 Seil, G6 Pappwand, G5 Fass; Probe **Mauer** (Takeshi O04) | ~30 | vor Takeshi Scheibe 2 | nach der Mauer: Halt; dann Gruppe für Gruppe |
| **2** | **Takeshi Welle 1:** G9 (Dornen, Schlamm), Fegearm, Wippe, Band, Plattenfeld, Start-/Zielbogen, Zielband | ~55 | Welle 1 (Scheiben 2 bis 5) | je Familie (Takt, Kopf, Wille, Leute) eine Probe |
| **3** | **Staffel D:** Stab, Wechselposten, Eisfläche (Frostpass), 16er-Zielgasse | 8 | Welle 1, Spur 1 | nach Stab und Posten |
| **4** | **Showcase** (Spur 4): G12 Bühne, G2 Jurypult, Seilwinde, Falltür, Nebel, Zauberkiste, Mikro, Reifen, Matte | ~50 | Welle 1, Scheibe 1 | nach Bühne und Pult; Stufe 1 nur Requisit und Effekt |
| **5** | **Halle und Pool:** G11 Tisch/Bank/Podest, G13 Fackel, G14 Tribüne, G10 Tafel/Uhr, G17 Wurfstücke, Wand-Bausteine | ~45 | vor Welle 2 | nach Tisch und Tribüne |
| **6** | **Welle 2:** Mini-DM (Fallen), Eiskunstlauf (G8 Bande, G2 Tafeln), Wettessen (Band, Gerichte, Würmer, Flamme), Spurt (Zielbogen, Steinbruch), Climbing (Haken, Block, Matte, Fahne) | ~120 | je Disziplin vor ihrer ersten Scheibe | je eine Probe: Bandsegment, Gericht, Stachelfeld, Bande |
| **7** | **Welle 3:** Battlefield (Wagen, Gleis, Fahnen), Breaking (Werkzeugtisch, Kurbelrad, Glocke), Gewichtheben (Seil, Säcke, Lastenlager), I-Spy (Probe Sternenuhr, Tor-Kammer, Hinweiswand, dann Typ für Typ), Schach (Probe: ein Turm weiß und schwarz) | ~210 | Welle 3 | Probe I-Spy und Schach ausdrücklich getrennt |
| **8** | **Welle 4 (Ballfeld):** Hochstuhl, Netz, Wand (Probe Wandtennis), Planke (Fechten A), Graben (Football), Korb im Maßstab, Hockey-Tore, G15 Zaun | ~60 | zuletzt, erst nach den Urteilen von Chris | Football-Korb und Hockey-Tore erst **nach** Chris' Antwort |
| **Effekte** | Flamme, Dampf, Wasser, Splitter, Zahnrad, Nebel (18 Gen) laufen **mit** dem jeweiligen Schritt, nicht als eigener Block (in den Zahlen oben enthalten) | | | |

**Querverbindungen zu #2320:** Das Element-Effekt-Paket und die Stufe-1-Animationen (Jubel, Sprung, Schwung, Sitzen) laufen davon unabhängig. Der Schritt „Reparatur Elyssa“ und die Diagonalen-Lücke sind Figuren-Arbeit (#2322).

---

## 9. Offene Punkte und Risiken

1. **Ansicht der „?“-Bilder** (`viel-*`, `kaefig_*`, `ring-*`, `uebergang_*`, Climbing, `hof_*`) ist nach Kontaktbogen geschätzt, nicht im Spiel gesichtet. **Vorschlag:** vor Schritt 1 eine Sichtung aller „?“ im Spiel (Aufnahme am echten Spielstand), das spart Bestellungen für Teile, die schon iso sind. Gen-Einsparung: bis zu 40.
2. **Football-Korb, Hockey-Tore, Basketball:** erst nach Chris' Urteil bestellen (Bauplan Abschnitt 5). Football-Korb hat noch keine Wirkungsfestlegung.
3. **Showcase C entfällt** (Risiko-Tafel streichen), **Battlefield B ist Reserve** (Burg nur bei Bedarf), **Fechten C** und **Gewichtheben C** sind Reserve: zusammen rund 40 Gen, **nicht** eingerechnet.
4. **I-Spy** ist der größte Einzelposten und hängt an offenen Fragen (Tragen, Bluff, Pool-Hüllen); die Probe (3 bis 5 Gen) ist freigegeben, die Masse nicht.
5. **PixelLab-Zugang:** laut Projektnotizen hat die neue Umgebung ihn, vor jeder Bestellung `/balance` lesen, Auto-Modus blockierte am 14.12. Bestellungen bis zur Zustimmung von Chris auf der Karte; Freigabe je Gebiet vorher holen.
6. **Zuschauer in Iso** gelingt nicht in jedem Gebiet (Höllenschlund, Moorwald entfielen nach mehreren Versuchen); G14 beginnt deshalb mit Probe in Frostpass und Wüste.
7. **Matrix, Stempel, Messung** sind kein Teil dieser Doku: jede Disziplin braucht am Ende rho und Pp ≤ 25, teure Messläufe nur nach Chris' Ja.

---

## 10. Verbrauch dieses Threads

Grobe Selbstschätzung (App-Zahlen liegen erfahrungsgemäß 5 bis 10 mal höher): etwa 3 bis 4 Mio. Tokens, **100 % Sonnet 5.5**, keine Subagenten, kein Opus, kein Fable. Gelesen wurden nur Überschriften, Requisiten- und Grenzen-Abschnitte der Konzept-Dokus, die Bauplan-Tabellen, Dateilisten und drei Kontaktbögen; keine Mockup-HTML, keine Bestellung, keine Messung.
