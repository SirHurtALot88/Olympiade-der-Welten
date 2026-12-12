# Welten und Hindernisse: der Olymp zieht durch die Reiche (Konzept, Fable, 12.12.)

Konzept, kein Code, keine Bestellung. Baut auf `docs/design/spiel-bibel.md` und auf `docs/design/iso-alle-20-konzept-12-12.md` auf (Raster-Regel 3.1, Weltgrößen 1.7, Höhen 1.9, Nachträge zu Etappen und prozeduralen Welten). Mockup: `public/mockups/welten-12-12.html`.

Die Eignungsmatrix bleibt unangetastet. Alle Zahlen zu Profilen in diesem Papier sind **Planrechnungen** (Soll-Budgets), keine Messungen; gemessen wird einmal beim End-Balancing.

## 0. Kurzfassung für Chris

**Die Idee in drei Sätzen.** Die Olympiade ist eine Tournee: Die Liga baut ihre Strecken, Parcours und Stadien in zwölf Reichen auf, von der Hölle bis zum Orbitalring. **Die Welt ist alt und dreckig, die Liga ist neu und glänzt:** Jedes Reich ist Dark Fantasy bzw. Sci-Fi-Ruine, darüber liegt überall dieselbe Liga-Technik (Weltentore, Zeitmessbögen, Holo-Schilder, Kameradrohnen, Energiezäune). Aus einem Baukasten von **37 Hindernissen in 7 Familien** legt ein Generator je Spiel eine neue Strecke. Das System ist das **I-Spy-Prinzip, verallgemeinert** (Stufen, Balken, Nebenweg, Wegwahl; Abschnitt 4.0); jedes Hindernis hat zwei Prüfungen (**Erkennen**, dann **Überwinden**), mindestens zwei Wege und eine sichtbare Folge.

**Die zwölf Welten.**

| Nr. | Welt | Was sie fürs Spielgefühl bringt |
|---|---|---|
| 1 | **Höllenschlund** | Mut und Aushalten: Wer durch die Flammen geht, spart den Umweg. Heimspiel für Hell Raisers und Peaches. |
| 2 | **Himmelsfeste** | Schmale Goldstege über dem Nichts: Geschick und Nerven, jeder Sturz ist tief. Der Himmel hat eine Hausordnung. |
| 3 | **Orbitalring Kranz-7** | Schnell und kalt: lange Geraden, Schleusen im Takt, Abschnitte mit halber Schwerkraft. |
| 4 | **Gruftmoor** | Zäh: Schlamm, Nebel, Hände aus dem Boden. Ausdauer und Orientierung. Heimspiel für Last Ride. |
| 5 | **Schädelsteppe** | Rohe Kraft im Ödland: Schrottbarrikaden, Sandsturm, Drachenknochen als Brücken. |
| 6 | **Welkwald** | Der Wald täuscht: Trugbilder, Sporen, Wurzeln, die greifen. Erkennen und Kopf. |
| 7 | **Neon-Moloch** | Dächer, Gassen, Werbeholos im Regen: Linie, Sprünge, Abkürzungen für Schlaue. |
| 8 | **Frostgrab** | Eis trägt oder trägt nicht: Rutschen, Spalten, Schneesturm. Tempo gegen Kontrolle. |
| 9 | **Ertrunkenes Reich** | Ebbe und Flut als Uhr: Der kurze Weg ist nur zeitweise frei. Der dunkle Strand. |
| 10 | **Glimmertiefe** | Kristallschächte im Dunkeln: Lichtkegel, Loren, enge Stollen. Erkennen und Gedränge. |
| 11 | **Schlackewerk** | Die Titanenschmiede: Förderbänder, Pressen, Schmelztiegel. Takt und Kraft. |
| 12 | **Bruchwelt** | Das Nichts zwischen den Welten: Schollen aller Reiche treiben im Leeren. Die Sonderetappe, fast ohne eigene Assets. |

**Warum das trägt.**
- Zeitfahren, Staffel, Takeshi, Spurt, Battlefield, Climbing, TDM, Mini-DM, Fechten und I-Spy gehen **hinaus in die Welt**. Hockey, Basketball und Co. bleiben Stadien, aber das Stadion **steht in einer Welt** (Bande, Tribüne, Horizont im Stil des Reichs).
- **Heimspiel in der Heimwelt** (Chris, 12.12.): mehr Publikum in Teamfarben, Banner, Sprechchöre, Kommentar dazu; kein Wertungsvorteil.
- **Die Welt fragt, was ihre Bewohner können.** In der Hölle liegen mehr Mut- und Aushalte-Hindernisse; die Hell Raisers haben hohen Willen und kommen so ehrlich auf ihre Kosten, ohne Heimbonus in der Rechnung.
- Die Matrix bleibt der Maßstab: Eine einzelne Etappe darf abweichen, der **Satz** muss die Matrixzeile treffen (Planrechnung Zeitfahr-Rundfahrt: Etappen 47 bis 59 daneben, Rundfahrt 20; Takeshi-Beispielkurs 17; Schranke 25).
- Glück gibt es nur in einer schmalen Grauzone beim Erkennen, und Heim und Gast würfeln mit denselben Zahlen.

**Kosten grob (Generationen, Guthaben rund 2.700).**

| Paket | untere Grenze | obere Grenze |
|---|---:|---:|
| Liga-Schicht (einmal, für alle Welten) | 33 | 52 |
| Stilprobe Welten (Rest nach PR #2130) | 10 | 20 |
| Pilot-Welt für das Zeitfahren (Kernsatz klein, mit Publikum und Bannern), je Welt | 52 | 86 |
| **Pilot Zeitfahren mit 3 Welten** | **199** | **330** |
| vierte Pilot-Welt | +52 | +86 |
| Vollausbau einer Pilot-Welt (für Takeshi, TDM, Mini-DM …) | +33 | +60 |
| jede weitere Welt komplett | 85 | 146 |
| Bruchwelt (nutzt die Kacheln der anderen) | 14 | 22 |

Die Zahlen rechnen mit den gemessenen Preisen der Stilprobe (Bodensatz 10, Requisit 1, Höhen als Block-Objekte). Freigegeben sind 300 für das Zeitfahren; drei Welten passen im günstigen und mittleren Fall hinein (199 bis 330). Alle zwölf Welten komplett wären rund 990 bis 1.700 und passen nicht ganz neben den Rest des Iso-Plans. Empfehlung: Pilot mit 3 Welten, danach 3 weitere, der Rest in Monatsschüben.

## 1. Leitgedanken

1. **Tournee statt Arena.** Die Liga reist. Ein Spiel findet in einer Welt statt; bei der Zeitfahr-Rundfahrt in drei. Zwischen den Etappen springen die Läufer durch ein **Weltentor**. Das ist zugleich die Fernseh-Überblendung mit Gesamtwertung.
2. **Alt gegen neu.** Welt-Assets sind Dark Fantasy bzw. verfallene Sci-Fi. Liga-Assets sind saubere Sci-Fi-Übertragungstechnik und in jeder Welt dieselben. Das hält zwölf Welten lesbar und spart Geld: Start, Ziel, Zeitmessung, Absperrung, Hinweisschild und Kamera werden einmal bestellt.
3. **Welt und Profil sind getrennt.** Die Welt bestimmt Aussehen, Wetter und eine **Neigung** (welche Hindernis-Familien dort häufiger liegen). Das Profil der Strecke kommt aus dem Hindernis-Mix und wird gegen die Matrixzeile geprüft. So kann jede Disziplin in jeder passenden Welt laufen.
4. **Jedes Hindernis ist eine Datenzeile**, kein Sonderbau. Eine Zeile gilt für alle Disziplinen und alle Welten; die Welt liefert nur das Bild dazu.
5. **Lesen, dann lösen.** Erst erkennt die Figur, was vor ihr liegt (oder nicht), dann überwindet sie es über einen von mindestens zwei Wegen. Beides sieht man.
6. **Dreck gehört dazu.** An jedem Hindernis kann geschubst, blockiert, geholfen oder verraten werden; der Schiedsrichter steht daneben.

## 2. Die zwölf Welten

Jede Welt hat dieselben Felder. „Neigung“ nennt die Familien aus Abschnitt 4, die der Generator dort bevorzugt. „Zu Hause“ ist ein **Vorschlag** aus Teamnamen und Rassenvorlieben (`data/source/team-fit-matrix.json`), Chris korrigiert.

### 2.1 Höllenschlund

- **Stimmung:** ein Krater, in dem es nie dunkel wird. Unten kocht es, oben hängen Ketten. Die Fans sitzen auf Knochentribünen und werfen mit Kohle.
- **Palette:** Basaltschwarz, Glutrot, Lavaorange, Schwefelgelb, Knochenweiß.
- **Boden und Kanten:** Basaltplatte, Aschefeld (zehrt), Knochenpflaster (Sturzgefahr), Lava (tödlich, Respawn bzw. Zeitstrafe), Kanten als geborstene Säulen.
- **Höhen:** Schlotwände +2/+4, Kettenbrücken, Rippenbögen als Rampen, Lavagraben −1.
- **Deko:** Kettenbündel, Schädelhaufen, Folterrad, Feuerschalen, Dämonenstatue, Käfige mit Zuschauern, Schwefelquellen, Hörnerbanner, glühende Risse, Pfahlreihe.
- **Hindernisse:** Flammendüsen im Takt, Glutbett (Schmerzgasse), Kettenschwung über Lava, Knochensteg, Höllenhund im Zwinger, Trugtor aus Rauch, Aschefeld, fallende Schlacke, Seelenwind (Schreckgasse), Prügelgasse der Verdammten.
- **Wetter:** Ascheregen (Sicht), Hitzewelle (zehrt Puste, Health mildert).
- **Neigung:** Mut und Aushalten, Kraft.
- **Zu Hause:** Hell Raisers, Death Peaches, Mortal Sin.

### 2.2 Himmelsfeste

- **Stimmung:** weißer Marmor, Gold, Glas, Wolken darunter. Alles ist rein, streng und gnadenlos; Engel mit Klemmbrett führen Strafregister. Blut auf Marmor sieht man besonders gut.
- **Palette:** Marmorweiß, Gold, Himmelblau, Morgenrosa, als Störfarbe Blutrot.
- **Boden und Kanten:** Marmor (schnell), Glasboden (trägt oder trägt nicht), Wolke (weich, bremst), Kanten ohne Geländer.
- **Höhen:** Himmelsleiter (lange Treppe), Säulenterrassen +2/+4/+6, Goldbrücken, schwebende Inseln.
- **Deko:** Säulen, Harfenautomat, Waage, Engelsstatue ohne Kopf, Glocken, Lichtbrunnen, Opferstock, Wolkenfetzen, Posaunenchor, Urteilstafel.
- **Hindernisse:** Goldsteg, Glasplatten (echt oder Trug), Lichtschranken des Urteils (Takt), Glockenpendel, Wolkensprung (Mutsprung), Prüfung der drei Pforten, Blendlicht (Blindstrecke), Gegenwind, Chor der Mahner (Schreckgasse, hier als Schuldgefühl).
- **Wetter:** Blendsonne, Fallwind an den Kanten.
- **Neigung:** Geschick, Erkennen.
- **Zu Hause:** Golden Gladiators, The Chantry.

### 2.3 Orbitalring Kranz-7

- **Stimmung:** ein halb verlassener Ring im Orbit, Sponsorenlogos an jeder Schleuse, draußen dreht sich ein toter Planet. Die Hausmeister-Roboter haben schlechte Laune.
- **Palette:** Stahlblau, Titanweiß, Warnorange, Kaltcyan, Weltraumschwarz.
- **Boden und Kanten:** Gitterdeck (schnell), Magnetplatte (klebt), Glaskorridor, Leck mit Sog, Kante ins All mit Energiezaun.
- **Höhen:** Laderampen, Hubplattformen, Rohrbrücken, Wartungsschacht −1.
- **Deko:** Container, Antennen, Kabelbäume, defekte Drohnen, Kryotanks, Warnleuchten, Aussichtsfenster, Sponsorenwürfel, Frachtgreifer, Hydrokultur-Kübel.
- **Hindernisse:** Schleusentakt, Laserraster (Kriechgang), Halbschwerkraft-Sprung, Magnetfeld (Sog), Frachtcontainer schieben, Putzroboter-Patrouille, Hologramm-Wand (Trugwand), Laufband gegen die Richtung, Druckabfall (Dünnluft).
- **Wetter:** Trümmerschauer (getaktet, mit Vorwarnung), Stromausfall (kurze Blindstrecke).
- **Neigung:** Tempo, Umwelt-Takt, Erkennen.
- **Zu Hause:** Silver Soldiers, Undercover Agents.

### 2.4 Gruftmoor

- **Stimmung:** ein Friedhof, der im Sumpf versinkt. Nebel bis zum Knie, Irrlichter, und die Zuschauer sind größtenteils schon länger tot.
- **Palette:** Moosgrün, Schlammbraun, Nebelgrau, Irrlichtgrün, fahles Violett.
- **Boden und Kanten:** Bohlenweg (schnell, schmal), Moor (zehrt stark), Grabplatten (Trittsteine), Tümpel, Kanten als umgestürzte Grabsteine.
- **Höhen:** Grabhügel +1/+2, Gruft −1, Galgenbaum als Kletterpunkt.
- **Deko:** Grabsteine, Trauerweiden, Laternen, Sargstapel, Krähen, Mausoleum, Knochenhände, Kutsche ohne Pferd, Pilzringe, Glockenturm im Schlamm.
- **Hindernisse:** Moorfeld, Grabplatten-Trittsteine, greifende Hände (Lockvogel bzw. Festhalten), Irrlicht-Abzweig (Trugbild), Nebelbank, Sarkophag schieben, Gruftschacht mit falschem Boden, Leichenzug als Engpass, Ghul-Patrouille.
- **Wetter:** Nebel (Sicht), Dauerregen (Moor wird tiefer).
- **Neigung:** Ausdauer, Erkennen.
- **Zu Hause:** Last Ride, Project Suicide.

### 2.5 Schädelsteppe

- **Stimmung:** Ödland nach dem großen Knall. Ork-Lager aus Schrott, Drachengerippe als Landmarken, Kriegstrommeln.
- **Palette:** Rostrot, Ocker, Staubbeige, Knochenweiß, Ölschwarz.
- **Boden und Kanten:** Hartlehm (schnell), Sand (zehrt), Schrottfeld (Sturzgefahr), Teergrube, Kanten als Rippenbögen.
- **Höhen:** Tafelberge +2/+4, Schrotttürme, Rippenbrücken, Krater −1.
- **Deko:** Totempfähle, Wracks, Trommeln, Zeltlager, Geierstangen, Reifenstapel, Schädelpyramide, Windräder, Kakteen mit Stacheln, Kriegsbanner.
- **Hindernisse:** Schrottbarrikade (Rammtor), Sandfeld, Schleppe mit Wrackteil, Reifenwall klettern, Bestienzwinger, Trommler-Spießrutenlauf, Teergrube (falscher Boden), Sandsturmfront, Nadelöhr im Canyon.
- **Wetter:** Sandsturm (Sicht und Zehrung), Mittagshitze.
- **Neigung:** Kraft, Ausdauer, Gedränge.
- **Zu Hause:** Mayhem Mavericks, Raging Lunatics, Armageddon Aftermath, Vigilante Wranglers.

### 2.6 Welkwald

- **Stimmung:** ein Elfenwald, der fault. Riesige Wurzeln, leuchtende Pilze, ein Hofstaat, der so tut, als wäre alles in Ordnung.
- **Palette:** Dunkelgrün, Fäulnisviolett, Pilzorange, Sporengelb, Rindenbraun.
- **Boden und Kanten:** Wurzelweg, Laub (leise, rutschig), Pilzteppich (federt), Dornen, Kanten als Wurzelwände.
- **Höhen:** Wurzelrampen, Astbrücken +2/+4, Baumhöhle −1, Riesenbaum als Kletterwand.
- **Deko:** Riesenpilze, verfallene Elfenstatuen, Lianen, Spinnennetze, Laternenkäfer, Thronruine, Dornenhecken, Blütenmäuler, Runensteine, morsche Pavillons.
- **Hindernisse:** Spiegelgang aus Trugbildern, Sporenwolke (Blindstrecke), Lianenschwung, Dornenhecke (durch oder außen herum), Pilztrampolin, beißende Blüte (Lockvogel), Wurzelgriff, Astbalken, morsche Brücke.
- **Wetter:** Sporenflug (Sicht, bei schwachem Willen kurze Verwirrung), Dämmerung.
- **Neigung:** Erkennen, Geschick.
- **Zu Hause:** Natures Wrath, Wicked Wizards, Royal Court, Vicious & Delicious.

### 2.7 Neon-Moloch

- **Stimmung:** eine Megastadt im Dauerregen. Unten Gassen und Garküchen, oben Dächer und Werbeholos, überall Kameras.
- **Palette:** Nachtblau, Magenta, Cyan, Giftgelb, nasser Asphalt.
- **Boden und Kanten:** Asphalt (schnell), nasses Blech (rutscht), Glasdach, Gitterrost, Dachkanten.
- **Höhen:** Feuertreppen, Dächer +2/+4/+6, Stege zwischen Häusern, Kanal −1.
- **Deko:** Neonschilder, Automaten, Garküchen, Klimaanlagen, Kabelknäuel, Müllcontainer, Drohnenschwarm, Plakatwände, Dampfschächte, Rikscha-Wracks.
- **Hindernisse:** Dachsprung, Holo-Wand, Markt-Nadelöhr, Drei Türen im Hinterhof, Laser-Kriechgang, rutschiges Blechdach, Rolltreppe gegen die Richtung, Wachdrohne, Fan-Balkone (Fankurve).
- **Wetter:** Starkregen (rutschig), Stromausfall.
- **Neigung:** Geschick, Erkennen, Publikum.
- **Zu Hause:** Cash Creators, Nunchuck Ninjas, Terrible Teachers, Black Panthers.

### 2.8 Frostgrab

- **Stimmung:** ein Gletscher, in dem Riesen eingefroren sind. Stille, dann bricht irgendwo das Eis.
- **Palette:** Eisblau, Schneeweiß, Tiefblau, Nordlichtgrün, Blutrot als Spur im Schnee.
- **Boden und Kanten:** Firn (normal), Blankeis (schnell, rutscht), Tiefschnee (zehrt), dünnes Eis, Spaltenkanten.
- **Höhen:** Eisterrassen, Gletscherwand, Schneebrücken, Spalte −2.
- **Deko:** eingefrorene Riesen, Runensteine, Langschiff im Eis, Eiszapfen, Feuerkörbe, Fellzelte, Walskelett, Wegstangen, Schneewehen, Eisthron.
- **Hindernisse:** Blankeisbahn, dünnes Eis (falscher Boden), Spaltensprung, Tiefschneefeld, Eiswand, Lawinenstrich (Takt), Eisblock schieben, Schneesturmfront, Yeti-Patrouille.
- **Wetter:** Schneesturm (Sicht, Zehrung), Kälte (wer steht, kühlt aus).
- **Neigung:** Geschick bei Tempo, Ausdauer.
- **Zu Hause:** Vigorous Vikings, Cold Steel, Dire Legion.

### 2.9 Ertrunkenes Reich

- **Stimmung:** eine versunkene Königsstadt an der Küste. Bei Ebbe ragen Türme und Wracks heraus, bei Flut gehört alles wieder dem Meer.
- **Palette:** Tiefseeblau, Türkis, Algengrün, Korallenrot, nasser Sandstein.
- **Boden und Kanten:** nasser Sand (zehrt leicht), Kai-Pflaster, Planken, Flachwasser (bremst), Tiefwasser (schwimmen), Kaikanten.
- **Höhen:** Turmstümpfe +2/+4, Wrackdecks, Stege, Becken −1.
- **Deko:** Wracks, Korallen, Anker, Leuchtfeuer, Netze, Muschelbänke, Statuen mit Seepocken, Fässer, Tentakel im Hintergrund, Glockenboje.
- **Hindernisse:** Flutweg (bei Ebbe kurz, bei Flut Umweg), Planke am Wrack, Trittsteine aus Turmspitzen, Strömungsrinne (Stemmstrecke), Netz klettern, Krakenarm (Patrouille), Schatztruhe (Lockvogel), Algenhang, Mastschwung.
- **Wetter:** Gezeiten als sichtbare Uhr, Sturmflut-Welle (Takt), Gischt.
- **Neigung:** Umwelt-Takt, Ausdauer, Geschick.
- **Zu Hause:** Riptide Rivers, Pirate Crew, Blazing Beasts, Lost Kingdom.

### 2.10 Glimmertiefe

- **Stimmung:** Zwergenstollen in einem Kristallberg. Es ist dunkel, die Kristalle summen, jeder Läufer trägt seinen Lichtkegel.
- **Palette:** Höhlenschwarz, Amethyst, Kristallcyan, Fackelorange, Gold.
- **Boden und Kanten:** Stollenboden, Schienen, Geröll (Sturzgefahr), Kristallplatte (spiegelt), Schachtkanten.
- **Höhen:** Schächte −2, Galerien +2/+4, Förderkörbe, Leitern.
- **Deko:** Kristalldrusen, Loren, Stützbalken, Grubenlampen, Schmiedeamboss, Goldadern, Stalaktiten, Zwergenstatuen, Seilwinden, Fledermäuse.
- **Hindernisse:** Dunkelstollen (Blindstrecke), Spiegelkristalle (Spiegelgang), Lore schieben, Stollen-Nadelöhr, Fallgitter, Steinschlag (Takt), Leiterschacht, Wippe am Förderkorb, Drei Stollen (Drei Tore).
- **Wetter:** Dunkelheit als Dauerzustand (Awareness bestimmt den Lichtkegel), Grubengas (zehrt).
- **Neigung:** Erkennen, Gruppe, Kraft.
- **Zu Hause:** Stronghold Crusaders.

### 2.11 Schlackewerk

- **Stimmung:** eine Gießerei, in der Dämonen und Maschinen gemeinsam Titanen bauen. Schichtbetrieb ohne Feierabend, alles bewegt sich im Takt.
- **Palette:** Gusseisen, Glutorange, Messing, Ölgrün, Dampfweiß.
- **Boden und Kanten:** Stahlplatte, Förderband (trägt oder bremst), Gitterrost über Glut, Schlacke (zehrt), Kanten mit Kettengeländer.
- **Höhen:** Laufstege +2/+4, Hochofen als Kletterwand, Gießgrube −1, Kranbrücken.
- **Deko:** Schmelztiegel, Zahnräder, Dampfventile, halbfertige Titanenköpfe, Kettenzüge, Ambosse, Stechuhr, Kohlehalden, Schweißroboter, Werkssirene.
- **Hindernisse:** Stampfpresse (Takt), Förderband gegen die Richtung, Tiegelguss (Takt), Kolbengasse (Pendel), Kettenzug mit Last, Gussform-Trittsteine, Dampfwand (Blindstrecke), Schrottpresse als Fallgitter, Wachgolem.
- **Wetter:** Schichtsirene (alle Takte werden kurz schneller), Dampf.
- **Neigung:** Umwelt-Takt, Kraft.
- **Zu Hause:** The Giants, Wrecking Legionnaires.

### 2.12 Bruchwelt

- **Stimmung:** das Nichts zwischen den Reichen. Schollen aus Hölle, Himmel, Moor und Stahl treiben nebeneinander, die Weltentore flackern.
- **Palette:** Leerenviolett, Schwarz, Sternweiß, dazu die Farben der Schollen.
- **Boden und Kanten:** Kacheln **aller anderen Welten** auf schwebenden Schollen, dazwischen Leere; Kanten mit violettem Abbruch.
- **Höhen:** Schollen auf verschiedenen Stufen, Lichtbrücken.
- **Deko:** treibende Trümmer der anderen Welten, Sternsplitter, halbe Tore, Augen im Dunkel.
- **Hindernisse:** jede Scholle bringt ein Hindernis ihrer Herkunftswelt mit; eigen sind Schollensprung, kippende Scholle, Sog der Leere, flackernde Lichtbrücke.
- **Wetter:** Schwerkraftwechsel (getaktet, angekündigt).
- **Neigung:** keine; hier wird am saubersten nach Matrixzeile gemischt.
- **Zu Hause:** Zero Heroes (Voidborn). Sonst niemand, deshalb der neutrale Boden für Derbys und Finalspiele.

### 2.13 Heimwelt

**Entscheidung Chris (12.12.):** Spielt ein Team zu Hause **und** findet die Disziplin in seiner Heimwelt statt (Hell Raisers in der Hölle), sind die Fans deutlich lauter und sichtbarer, und die Kommentatoren reagieren darauf. Kein Wertungsvorteil.

| Welt | Heimteams (Vorschlag) |
|---|---|
| Höllenschlund | Hell Raisers, Death Peaches, Mortal Sin |
| Himmelsfeste | Golden Gladiators, The Chantry |
| Orbitalring Kranz-7 | Silver Soldiers, Undercover Agents |
| Gruftmoor | Last Ride, Project Suicide |
| Schädelsteppe | Mayhem Mavericks, Raging Lunatics, Armageddon Aftermath, Vigilante Wranglers |
| Welkwald | Natures Wrath, Wicked Wizards, Royal Court, Vicious & Delicious |
| Neon-Moloch | Cash Creators, Nunchuck Ninjas, Terrible Teachers, Black Panthers |
| Frostgrab | Vigorous Vikings, Cold Steel, Dire Legion |
| Ertrunkenes Reich | Riptide Rivers, Pirate Crew, Blazing Beasts, Lost Kingdom |
| Glimmertiefe | Stronghold Crusaders |
| Schlackewerk | The Giants, Wrecking Legionnaires |
| Bruchwelt | Zero Heroes |

**Was im Heimspiel in der Heimwelt anders ist (nur Bild und Ton):**
- **Mehr Publikum:** Die Zuschauergruppen an Strecke und Tribüne werden dichter gesetzt (Richtwert doppelt so viele Gruppen, innerhalb der Grenzen aus 5.10) und tragen die **Teamfarbe** des Heimteams (Umfärben im Spiel wie bei den Trikots).
- **Banner und Fahnen in Teamfarbe** mit dem Teamlogo an Start, Ziel, Wahrzeichen und an jedem Hindernis; Gästefans bekommen einen kleinen Block.
- **Sprechchöre und Lautstärke:** Heimpublikum lauter, eigene Chor-Schleife je Welt; bei Aktionen des Heimteams Jubel, beim Gast Pfiffe.
- **Kommentatoren** haben eigene Zeilen dafür („Die Hell Raisers sind wieder daheim, und es riecht auch so“), mit Wiederholungssperre wie in der Bibel.
- **Jubel am Hindernis:** Schafft ein Heimläufer ein Hindernis sauber, springt die Gruppe dort auf (zweite Phase des Zuschauer-Assets).
- Spielt das Heimteam in einer fremden Welt, bleibt es beim heutigen Heimpublikum (lauter, aber ohne Farbenmeer).
- **Kein Heimbonus in der Rechnung.** Der einzige Vorteil ist der ehrliche: Die Neigung der Welt verlangt Attribute, die ihre Bewohner ohnehin mitbringen.
- **Vorschlag für die Weltwahl (Stempel, siehe Abschnitt 7):** In Einzel-Welt-Disziplinen läuft das Spiel in der Heimwelt des Heimteams. In der Zeitfahr-Rundfahrt gilt: Etappe 1 Heimwelt des Heimteams, Etappe 2 neutrale Welt, Etappe 3 Heimwelt des Gasts. Weil im Spielplan jedes Team gleich oft Heim und Gast ist, gleicht sich die Neigung über die Saison aus. Solange es erst drei Welten gibt, wird gezogen.

## 3. Welt × Disziplin

● = Freiluft, prozedural erzeugt. ◐ = Stadion bzw. Halle, das in der Welt steht (Bande, Tribüne, Boden und Horizont im Stil der Welt; Regelwerk unverändert). – = findet dort nicht statt.

| Disziplin | Hölle | Himmel | Orbital | Moor | Steppe | Wald | Neon | Frost | Ertrunken | Glimmer | Schlacke | Bruch |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Zeitfahren | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| Takeshi | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| Spurt (Bahn, Hatz) | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | – |
| Staffel | ● | ● | ● | – | ● | ● | ● | ● | ● | – | ● | – |
| Climbing | ● | ● | ● | – | ● | ● | ● | ● | ● | ● | ● | – |
| Battlefield | ● | – | ● | ● | ● | ● | ● | ● | ● | – | ● | – |
| TDM | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| Mini-DM | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● | ● |
| Fechten (Planke) | ● | ● | ● | ● | – | ● | ● | ● | ● | ● | ● | ● |
| I-Spy (Räume) | ● | ● | ● | ● | – | ● | ● | – | ● | ● | ● | – |
| Football | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | – | ◐ | – |
| Hockey | ◐ | ◐ | ◐ | – | – | – | ◐ | ● | – | ◐ | ◐ | – |
| Basketball | ◐ | ◐ | ◐ | – | ◐ | – | ◐ | – | – | ◐ | ◐ | – |
| Tennis | – | ◐ | ◐ | – | ◐ | ◐ | ◐ | – | ◐ | – | – | – |
| Gewichtheben | ◐ | ◐ | – | – | ◐ | – | – | ◐ | – | ◐ | ◐ | – |
| Eiskunstlauf | ◐ | ◐ | ◐ | – | – | – | ◐ | ● | – | ◐ | – | – |
| Breaking | ◐ | ◐ | – | ◐ | – | – | – | – | – | ◐ | ◐ | – |
| Wettessen | ◐ | – | – | ◐ | ◐ | ◐ | ◐ | – | ◐ | – | – | – |
| Showcase | ◐ | ◐ | – | – | – | ◐ | ◐ | – | ◐ | – | – | – |
| Speed-Schach | – | ◐ | ◐ | ◐ | – | ◐ | – | ◐ | – | ◐ | – | ◐ |

Regeln dazu:
- **Freiluft** heißt: Strecke bzw. Gelände entsteht je Spiel aus der Saat (Abschnitt 5). Weltgrößen wie im Iso-Konzept 1.7.
- **Stadion in der Welt** kostet nur einen Skin (Abschnitt 6) und berührt die Wertung nicht. Ein Hockeyfeld in der Hölle ist schwarzes Glas über Glut, im Frostgrab ein zugefrorener See unter freiem Himmel.
- Gestrichen ist, was nicht plausibel oder nicht lesbar wäre (Staffelrunde im Moor, Battlefield auf Himmelsstegen). Die Tabelle ist ein Startstand, keine Sperre.
- Eine Welt darf einzelne Arena-Disziplinen mit **einer Umweltgefahr** würzen (Football-Gefahrenarena aus dem Iso-Konzept): das ist dann eine Format-Variante mit Stempel, nie der Standard.

## 4. Das Hindernis-System

### 4.0 Herkunft: das I-Spy-Prinzip, verallgemeinert (Chris, 12.12.)

Das System ist keine neue Erfindung, sondern die Verallgemeinerung dessen, was I-Spy heute schon rechnet (`arena-engine/40-02-ispy-raeume-fundorte.js`, `42-01-ispy-motor.js`, Knack-Motor V2). Ein I-Spy-Fundort ist ein Hindernis, das stillsteht; ein Hindernis ist ein Fundort, an dem man vorbeimuss.

| I-Spy heute | wird im Hindernis-System zu |
|---|---|
| Fundort mit **Rätselart** (Logik, Verhör, Mechanik), jede Art hängt an einem Sub-Skill aus Attributen | Hindernis mit **Familie und Weg**; jeder Weg hängt an einem Attribut-Mix |
| **Stufe 1 bis 3** (Sterne): Aufwand 0,6 / 1,08 / 1,8, höherer Punktwert | **Stufe 1 bis 3** je Hindernis: derselbe Aufwandsgedanke; „Wert“ ist hier die Zeit, die ein Guter gegenüber einem Schlechten gewinnt |
| **Knacken als Balken:** Der Bessere füllt den Balken schneller (Tempo = Kompetenz hoch Exponent), 60 % eigene Art plus 40 % allgemeine Kompetenz | **Überwinden als Balken:** Tempo aus dem Attribut-Mix des gewählten Wegs plus einem kleinen Anteil der Matrix-Eignung der Disziplin; nichts wird je Tick gewürfelt |
| **Nebenweg** an Tresoren (anderer Sub-Skill, 65 % Punktwert) | **Zweiter Weg an jedem Hindernis** (anderes Attribut, langsamer oder mit Umweg) |
| **Ortswahl:** Der Spieler geht dorthin, wo sein Sub-Skill passt | **Wegwahl:** Die Figur nimmt den Weg, der zu ihren Werten passt (Intelligence entscheidet, wie gut sie das einschätzt) |
| **Schubsen**, Währung ist nur Zeit | **Kontakt am Hindernis**, Währung ist nur Zeit (plus Sturzfolge) |
| **Räume** (Archiv, Werkstatt, Salon): gleiche Positionen und gleiche Stufenmenge, nur die Art-Punktmasse wandert; alle Arten bleiben vertreten | **Welten und Streckentypen:** gleiche Länge und Stufenmenge, nur die Familien-Anteile wandern (Neigung); keine Familie der Matrixzeile fällt auf null |
| **Spiegelsymmetrie** der Fundorte, Layout-Varianten gewichtet gezogen | Fairness-Regeln 5.2, Strecke aus der Saat |
| **Punktmasse-Anteile gegen Zielanteil** (Budget-Methode), Pp-Abnahme je Raum | Profil-Rechnung 4.6, Abnahme über den Satz |

**Neu gegenüber I-Spy:**
1. Der Schritt **Erkennen** vor dem Überwinden (Papierwand oder feste Wand), mit Grauzone und gepaartem Glück.
2. **Folgen am Körper** statt nur Zeit im Balken: Prall, Sturz, Absturz, festgehalten; jede Folge ist eine sichtbare Pose.
3. Hindernisse sind **sichtbare Assets mit Zuständen** (heil, ausgelöst, kaputt), mit denen die Figur wirklich umgeht: Die Tür reißt, der Block rutscht, der Steg wackelt.
4. Hindernisse liegen **auf einer Strecke hintereinander** und im Gelände (Höhen), nicht in einem Raum zur freien Wahl.
5. **Gelände ist selbst Hindernis:** Beim Zeitfahren ist der Anstieg ein Hindernis der Familie Ausdauer (D1) mit Stufe und Balken wie jede Truhe; die Abfahrt eines der Familie Geschick.
6. **Abschauen** vom Vordermann.

I-Spy selbst bleibt, wie es ist; es wäre später der erste Abnehmer der gemeinsamen Datenzeile (Fundort = Hindernis ohne Strecke).

### 4.1 Eine Datenzeile je Hindernis

| Feld | Inhalt |
|---|---|
| `id`, `familie` | z. B. `trugwand`, Familie Erkennen |
| `erkennen` | Attribut-Anteile für das Lesen, `tarnung` (wie schwer zu durchschauen), Sichtweite |
| `stufe` | 1 bis 3 Sterne wie in I-Spy: bestimmt Aufwand und Tarnung |
| `wege` | mindestens zwei: je Weg Attribut-Anteile, Aufwand (Balken), Schwelle für den Hänger |
| `folge` | benommen, Sturz, Umweg, festgehalten, Verletzungsrisiko |
| `kontakt` | was andere hier tun können: schubsen, blockieren, helfen, verraten |
| `profil` | Attribut-Anteile des ganzen Hindernisses, Summe 100 (für die Budget-Rechnung) |
| `posen` | welche Bausteine aus dem Animations-Baukasten gebraucht werden |
| `skins` | je Welt ein Bildsatz (Zustände: heil, ausgelöst, kaputt) |
| `disziplinen` | wo es vorkommen darf, mit welcher Größe |

Benutzt werden nur die zwölf Attribute der Matrix. Die Größe aus `oly-player-groesse.json` wirkt nur als Ausprägung (ein Riese kommt nicht durch den Kriechgang, räumt aber den Block weg); Einzelheiten in 4.7.

### 4.2 Schritt 1: Erkennen

- Wer ein Hindernis betritt, hat es vorher **gelesen**. Die Sichtweite kommt aus Awareness (2 bis 6 Kacheln): Wer früh sieht, muss nicht bremsen.
- **Lesewert** = gewichtete Attribute des Hindernisses (meist Awareness und Intelligence, je nach Trick auch Will). Verglichen wird mit der **Tarnung**.
  - **Klar erkannt** (Lesewert mindestens 10 über der Tarnung): Die Figur wählt den richtigen Weg, ohne Tempo zu verlieren.
  - **Grauzone** (innerhalb ±10): Hier, und nur hier, wirkt Glück. Die Chance steigt linear mit dem Lesewert. Die Persönlichkeit entscheidet, wie die Figur mit der Unsicherheit umgeht: Der Draufgänger rennt los, der Vorsichtige tastet (sicher, kostet 0,3 s), der Schlaue wartet auf den Vordermann.
  - **Getäuscht** (mindestens 10 darunter): falscher Weg, Folge tritt ein.
- **Abschauen:** Wer hinter einem anderen ankommt, sieht dessen Ergebnis und bekommt einen Aufschlag auf den Lesewert. Das ist der eingebaute Comeback-Weg für Verfolger, und es macht den Dreck möglich: antäuschen, den Vordermann vorschicken, die gerissene Papierwand hinter sich zuhalten.
- **Glück ist klein und gepaart:** Der Würfel entscheidet nie außerhalb der Grauzone, und Heim-Starter Nr. n und Gast-Starter Nr. n bekommen am selben Hindernis **dieselbe Glückszahl** (aus der Spielsaat). Glück kann so kein Team bevorzugen. Planwert: Glück erklärt je Lauf unter 3 Prozent der Zeitunterschiede; geprüft wird das am rho beim End-Balancing.
- **Der Zuschauer rät mit:** Trug hat einen kleinen sichtbaren Hinweis (die Papierwand flattert, der Trugboden hat keine Fugen, das falsche Tor wirft keinen Schatten). Über der Figur erscheint ein kurzes Zeichen (Auge = erkannt, Fragezeichen = unsicher, nichts = getäuscht), keine Zahl.

### 4.3 Schritt 2: Überwinden

- Jedes Hindernis hat **mindestens zwei Wege** über verschiedene Attribute (Bibel: mehrere Wege zum Erfolg). Beispiel Sperrtor: durchbrechen (Power) oder drüberklettern (Dexterity). Welcher Weg gewählt wird, bestimmen Intelligence (kennt die eigenen Stärken) und Persönlichkeit.
- **Der Balken aus I-Spy:** Jedes Hindernis hat einen Aufwand nach Stufe (Richtwert wie dort 0,6 / 1,08 / 1,8). Die Figur füllt ihn mit einem Tempo aus dem Attribut-Mix des Wegs. Wer gut ist, ist schnell durch; es wird gerechnet, nicht gewürfelt.
- Zum Lesen im Bild gibt es drei Stufen: **sauber** (Tempo reicht für vollen Lauf), **mühsam** (sichtbar langsamer), **gescheitert** (Tempo unter der Schwelle des Hindernisses: Hänger mit Folge, danach zweiter Weg oder neuer Anlauf). Das Mockup zeigt diese drei Stufen mit einer festen Härte als Vereinfachung.
- **Folgen** sind immer sichtbar und immer dieselben Bausteine:

| Folge | Bild | Kosten (Richtwert) |
|---|---|---|
| benommen | Prall, Sterne, Kopfschütteln | 1,0 s; Health verkürzt bis 0,6 s |
| Sturz | fällt, rappelt sich auf | 1,5 s; Determination verkürzt |
| Umweg | läuft die Schleife | +6 bis +12 Kacheln |
| festgehalten | reißt sich los | 0,8 bis 2,0 s über Power oder Will |
| Absturz | fällt in Grube, Wasser, Leere; Rückkehr am letzten Tor | 2,5 s, im Kampf Respawn |
| Verletzungsrisiko | klein, nur bei gescheitert, im Verhältnis zur Sportart | nach Bibel: ein Team etwa alle 3 bis 5 Spieltage, über alle Ursachen |

### 4.4 Kontakt an Hindernissen

Hindernisse sind die Stellen, an denen Läufer zusammenkommen. Erlaubt (und vom Schiedsrichter je nach Charakter gepfiffen) sind:
- **Schubsen:** vom Steg, ins Glutbett, vor die Patrouille (Torment, Power gegen Dexterity und Awareness).
- **Blockieren:** im Nadelöhr stehen bleiben, das Seil festhalten, die Tür zuhalten, weil dahinter der schnelle Teamkollege kommt.
- **Helfen:** Räuberleiter, Gitter offen halten, den Block zu zweit schieben (Spirit).
- **Verraten:** den Hebel loslassen, wenn der Gegner im Tor steht; die Hilfe antäuschen.
- **Revanche** nach Bibel: Wer gestoßen wurde, merkt es sich bis zum nächsten Hindernis.

### 4.5 Die 37 Hindernisse

Lesart: **Erkennen** nennt die Attribute fürs Lesen, **Wege** die Attribute fürs Überwinden (erster Weg | zweiter Weg). Skins sind Beispiele; jede Welt hat ihre eigene Fassung derselben Mechanik.

**Familie A: Erkennen (Täuschung)**

| Nr. | Hindernis | Erkennen | Wege | Folge bei Fehler | Kontakt | Skins (Beispiele) |
|---|---|---|---|---|---|---|
| A1 | **Trugwand** (eine Wand ist Papier, die andere fest) | Awareness, Intelligence | durchrennen (Speed) \| tasten (sicher, langsam) | Prall, benommen | Papierloch zuhalten, Vordermann vorschicken | Rauchtor (Hölle), Hologramm (Orbital, Neon), Spinnweb (Wald), Dampf (Schlacke) |
| A2 | **Trugboden** (Platte trägt nicht) | Awareness | drüberspringen (Dexterity) \| außen herum | Absturz in die Grube | hineinschubsen | Glasplatte (Himmel), dünnes Eis (Frost), Teer (Steppe), Gruftdeckel (Moor) |
| A3 | **Drei Tore** (eines führt weiter) | Intelligence (Hinweise an den Toren) | wählen \| dem Vordermann folgen | Umweg bzw. Sackgasse mit Kreatur | falsches Tor „empfehlen“ | Pforten (Himmel), Stollen (Glimmer), Hinterhoftüren (Neon) |
| A4 | **Spiegelgang** (Trugbilder, falsche Abzweige) | Intelligence, Will | Linie halten \| an der Wand entlang | Umweg, Verwirrung | Trugbild eines Gegners | Kristalle (Glimmer), Irrlichter (Moor), Trugbilder (Wald) |
| A5 | **Lockvogel** (Truhe, Abkürzung, die zubeißt) | Awareness, Will (Gier) | ignorieren \| bewusst riskieren (Zeitgewinn) | festgehalten | Gegner hineinstoßen | Schatztruhe (Ertrunken), Blütenmaul (Wald), Knochenhände (Moor) |
| A6 | **Blindstrecke** (keine Sicht, Weg merken) | Awareness, Intelligence (Gedächtnis) | zügig \| tastend | Sturz bzw. vom Weg ab | rempeln im Blinden | Nebel (Moor), Dunkelstollen, Sporen (Wald), Blendlicht (Himmel), Stromausfall (Orbital) |

**Familie B: Kraft**

| Nr. | Hindernis | Erkennen | Wege | Folge bei Fehler | Kontakt | Skins |
|---|---|---|---|---|---|---|
| B1 | **Sperrtor** | – | durchbrechen (Power) \| drüberklettern (Dexterity) | Prall, benommen | durch das Loch des anderen schlüpfen | Schrottbarrikade, Kettentor, Eiswand, Dornenhecke |
| B2 | **Schiebeblock** | – | schieben (Power, Stamina) \| über den Block (Dexterity) | bleibt stecken | zu zweit schieben; Block dem Gegner in den Weg | Sarkophag, Container, Lore, Eisblock |
| B3 | **Fallgitter** | Awareness (Takt) | stemmen (Power, Determination) \| durchrollen im Takt (Speed) | eingeklemmt, festgehalten | offen halten oder fallen lassen | Gitter, Schrottpresse, Schleusentor |
| B4 | **Schleppe** (Last bis zur Marke ziehen) | – | ziehen (Power, Stamina) \| tragen (Power, Health) | sehr langsam | Last des Gegners festhalten | Wrackteil, Anker, Kette mit Kugel, Titanenkopf |
| B5 | **Stemmstrecke** (Gegenwind, Strömung, Druck) | – | dagegen (Power, Health) \| im Windschatten (Intelligence) | zurückgetrieben | Windschatten stehlen bzw. verweigern | Fallwind, Strömungsrinne, Dampfdruck, Seelenwind |

**Familie C: Geschick**

| Nr. | Hindernis | Erkennen | Wege | Folge bei Fehler | Kontakt | Skins |
|---|---|---|---|---|---|---|
| C1 | **Schmalsteg** | – | laufen (Dexterity) \| auf allen vieren (sicher, langsam) | Absturz | vom Steg stoßen | Goldsteg, Knochensteg, Planke, Astbalken, Rohr |
| C2 | **Trittsteine** | Awareness (welcher wackelt) | springen (Dexterity, Speed) \| waten (Stamina) | Sturz ins Nasse | Stein besetzen | Grabplatten, Turmspitzen, Gussformen, Schollen |
| C3 | **Pendelgasse** | Awareness (Takt) | durchtanzen (Dexterity) \| Treffer einstecken (Health) | Treffer, Sturz | in das Pendel schubsen | Äxte, Glocken, Kolben, Eiszapfen |
| C4 | **Schwung** (Seil, Kette, Liane) | – | schwingen (Dexterity, Power) \| unten durch (Umweg) | Absturz | Seil festhalten | Kette über Lava, Liane, Mast, Frachtgreifer |
| C5 | **Kriechgang** | – | kriechen (Dexterity; Große langsamer) \| Treffer hinnehmen (Health, Will) | Treffer | von hinten drängeln | Laserraster, Klingen, Dornen, niedriger Stollen |
| C6 | **Glattbahn** | Awareness (Kante) | Tempo halten (Dexterity gegen Speed) \| bremsen (Intelligence) | Sturz, rutscht hinaus | anrempeln in der Kurve | Blankeis, nasses Blech, Öl, Schleim, Schwarzglas |

**Familie D: Ausdauer**

| Nr. | Hindernis | Erkennen | Wege | Folge bei Fehler | Kontakt | Skins |
|---|---|---|---|---|---|---|
| D1 | **Steilrampe / Leiter zum Himmel** | Intelligence (Einteilung) | gleichmäßig (Stamina) \| Sturmlauf (Power, dann Einbruch) | Einbruch oben | Tür zumachen | Himmelsleiter, Schlotaufstieg, Tafelberg, Feuertreppe |
| D2 | **Zehrfeld** | Awareness (feste Spur) | durch (Stamina, Power) \| feste Spur suchen (Awareness) | sehr langsam | aus der Spur drängen | Moor, Asche, Sand, Tiefschnee, Schlacke |
| D3 | **Gegenband** | – | dagegen anlaufen (Speed, Stamina) \| Seitenrand (Dexterity) | zurückgetragen | anhalten und Hintermann aufstauen | Förderband, Rolltreppe, Laufband |
| D4 | **Kletternetz / Wand** | – | klettern (Stamina, Dexterity, Determination) \| Umweg | abrutschen | am Fuß ziehen, Räuberleiter | Netz, Reifenwall, Eiswand, Wurzelwand |
| D5 | **Dünnluft / Hitze** | Intelligence (Tempo drosseln) | durchhalten (Stamina, Health) \| drosseln | Schwindel, taumelt | – | Druckabfall, Hitzewelle, Grubengas, Höhenluft |

**Familie E: Mut und Aushalten**

| Nr. | Hindernis | Erkennen | Wege | Folge bei Fehler | Kontakt | Skins |
|---|---|---|---|---|---|---|
| E1 | **Schmerzgasse** | – | mitten durch (Will, Health) \| außen herum (Umweg) | bricht ab, kehrt um | hineinstoßen | Glutbett, Dornen, Stromschlag, Eiswasser |
| E2 | **Mutsprung** | – | sofort springen (Will, Determination), landen (Dexterity) \| Treppe (langsam) | Zögern, im schlimmsten Fall Absturz | von hinten „helfen“ | Wolkensprung, Spalte, Dachsprung, Schollensprung |
| E3 | **Schreckgasse** | Intelligence (ist nur Show) | durchlaufen (Will, Determination) \| Augen zu (langsam) | erstarrt, weicht zurück | erschrecken, anbrüllen | Seelenwind, Chor der Mahner, Geisterzug, Sirenen |
| E4 | **Bestienzwinger** | Awareness (Kettenlänge) | einschüchtern (Charisma, Torment) \| vorbeischleichen (Dexterity) | Biss, festgehalten | Gegner in Reichweite stoßen | Höllenhund, Yeti, Wachgolem, Krake |
| E5 | **Spießrutenlauf** | – | einstecken (Health, Determination) \| ducken (Dexterity) | Sturz | – (die Gasse schlägt selbst) | Verdammte, Trommler, Fans mit Kohle, Kolben |

**Familie F: Gruppe und Gegner**

| Nr. | Hindernis | Erkennen | Wege | Folge bei Fehler | Kontakt | Skins |
|---|---|---|---|---|---|---|
| F1 | **Räuberleiter-Mauer** | – | zu zweit (Spirit, Power) \| allein klettern (Dexterity, Stamina) | langsam | Hilfe verweigern, hochziehen | Mauer, Containerwand, Eisstufe |
| F2 | **Wippe / Gegengewicht** | Intelligence | einer steht, einer läuft (Spirit) \| Sprung (Dexterity) | kippt, Absturz | absichtlich kippen | Förderkorb, Balken, Scholle |
| F3 | **Nadelöhr** | Awareness (Lücke) | durchdrängen (Power, Torment) \| flink zuerst (Speed, Dexterity) | Stau | blockieren, Tür zumachen | Canyon, Stollen, Marktgasse, Leichenzug |
| F4 | **Hebeltor** | Intelligence | Hebel halten lassen (Charisma, Spirit) \| allein mit Sprint (Speed) | Tor fällt, Umweg | Hebel loslassen (Verrat) | Kettenhebel, Schleusenknopf, Glockenseil |
| F5 | **Fankurve** | – | Publikum gewinnen (Charisma) \| durchrennen und ducken (Determination) | wird beworfen, langsam | Fans auf den Gegner hetzen | Knochentribüne, Balkone, Engelschor |

**Familie G: Umwelt**

| Nr. | Hindernis | Erkennen | Wege | Folge bei Fehler | Kontakt | Skins |
|---|---|---|---|---|---|---|
| G1 | **Taktgefahr** | Intelligence, Awareness (Takt lesen) | im Fenster durch (Speed) \| warten | Treffer, Sturz | im falschen Moment schubsen | Flammendüsen, Stampfpresse, Lawinenstrich, Schleuse, Sturmwelle |
| G2 | **Einsturzstrecke** | Awareness | sprinten (Speed, Determination) \| Rand (Dexterity) | Absturz | – | morsche Brücke, Eisbrücke, Lichtbrücke |
| G3 | **Wetterfront** | Awareness | durch (Stamina, Health) \| im Schutz anderer (Intelligence) | langsamer, taumelt | Windschatten | Aschesturm, Sandsturm, Schneesturm, Sporenflug |
| G4 | **Patrouille** (Falle, die angreift) | Awareness | vorbei im toten Winkel (Speed, Awareness) \| umhauen (Power) | Treffer, festgehalten | hineinschubsen, als Köder benutzen | Putzroboter, Ghul, Wachdrohne, Krakenarm |
| G5 | **Sog / Schwerkraft** | Intelligence | Bahn anpassen (Dexterity, Intelligence) \| am Geländer (langsam) | abgetrieben, Absturz | vom Geländer lösen | Halbschwerkraft, Magnetfeld, Sog der Leere, Strudel |
| G6 | **Gezeitenweg** | Intelligence (reicht die Zeit?) | kurzer Weg im Fenster (Speed) \| langer sicherer Weg | watet, im schlimmsten Fall Absturz | aufhalten, bis das Fenster zu ist | Ebbe und Flut, Lavapegel, Gusskanal |
| G7 | **Kippscholle** | Awareness | Gewicht verlagern (Dexterity) \| schnell drüber (Speed) | Absturz | Scholle zum Kippen bringen | Scholle (Bruchwelt), Wrackdeck, Eisscholle |

Zusammen: A 6, B 5, C 6, D 5, E 5, F 5, G 7 = **39 Zeilen**; davon sind G6 und G7 Abwandlungen von G1 und C2 und zählen im Bau nicht als eigene Mechanik. **Eigene Mechaniken: 37.**

**Umwelt ist kein Zufall.** Takte sind sichtbar und angekündigt. Beim Zeitfahren (Einzelstart) läuft jeder Takt ab dem Moment, in dem der Läufer das Ankündigungsschild passiert; so trifft jeder dieselbe Lage an. Bei Massenstart teilen sich alle dieselbe Weltuhr.

### 4.6 Wie die Matrix ankommt

1. **Maßstab ist die gesperrte Matrixzeile der Disziplin.** Jede Strecke hat ein Ist-Profil: die Summe der Hindernis-Profile und der Laufabschnitte, gewichtet mit ihrem Anteil an der Zeit, die sie entscheiden.
2. **Laufabschnitte sind auch Bausteine** (Lauf flach, Kurve, Einteilung, Abfahrt, Überholen) mit eigenem Profil. Sonst würde jede Strecke nur aus Speed bestehen.
3. **Eine einzelne Strecke darf abweichen, der Satz nicht** (Regel „Etappen- bzw. Strecken-Profile“). Schranken als Vorschlag:
   - je Strecke: mindestens 70 Prozent des Profils aus Attributen der Matrixzeile, höchstens 30 Prozent „Weltwürze“ von außerhalb; kein Attribut der Zeile mit Gewicht ab 10 fällt auf null;
   - über den Satz (alle Strecken, die der Generator für diese Disziplin ziehen kann, gewichtet mit ihrer Häufigkeit): Pp-Abweichung höchstens 25, Ziel unter 15;
   - rho wird je Streckentyp gegen dessen eigenes Profil gemessen und zusätzlich über den Satz gegen die reine Eignung.
4. **Die Neigung der Welt verschiebt nur innerhalb dieser Schranken.** Der Generator zieht zuerst nach Neigung und füllt dann so auf, dass die Schranke hält. Reicht es nicht, wird ein Hindernis getauscht (Abschnitt 5).

**Planrechnung Takeshi** (Matrixzeile: Will 22, Determination 18, Charisma 14, Intelligence 11, Awareness 8, Torment 7, Stamina 6, Dexterity 6, Health 4, Speed 4). Takeshi ist nach der Matrix eine Mut- und Kopf-Disziplin, kein Turnen:

| Station | Anteil | trägt vor allem |
|---|---:|---|
| E3 Schreckgasse | 14 | Will, Determination |
| E2 Mutsprung | 12 | Will, Determination |
| F5 Fankurve | 12 | Charisma |
| E4 Bestienzwinger | 10 | Charisma, Torment, Will |
| A3 Drei Tore | 10 | Intelligence |
| A1 Trugwand | 10 | Awareness, Intelligence |
| E5 Spießrutenlauf | 10 | Determination, Health |
| E1 Schmerzgasse | 8 | Will, Health |
| D4 Kletternetz | 8 | Stamina, Dexterity, Determination |
| Lauf dazwischen | 6 | Speed, Stamina |

Ist-Profil: Will 23, Determination 21, Charisma 14, Intelligence 12, Awareness 7, Health 6, Speed 5, Dexterity 5, Stamina 4, Torment 3. **Abweichung 17 Punkte** (Summe der Beträge). Torment ist zu niedrig; das hebt der Kontakt an den Stationen (Schubsen, Verrat), der in der Tabelle nicht eingerechnet ist.

**Planrechnung Zeitfahr-Rundfahrt** (Matrixzeile: Dexterity 25, Speed 22, Intelligence 18, Stamina 15, Awareness 12, Power 5, Torment 3):

| Etappe | Bausteine (Anteile) | Abweichung allein |
|---|---|---:|
| 1 flach, Orbitalring | Lauf flach 40, Kurven 20, Schleusentakt 15, Holo-Trugwand 10, Trittsteine 10, Überholen 5 | 47 |
| 2 Berg, Himmelsfeste | Himmelsleiter 30, Einteilung 25, Abfahrt 20, Goldsteg 10, Blendlicht 10, Sperrtor 5 | 59 |
| 3 Spezial, Höllenschlund | Kurven 25, Schwarzglas-Glattbahn 20, Axtpendel 15, Trugboden 15, Glutbett 10, Lauf flach 10, Überholen 5 | 50 |
| **Rundfahrt (Mittel)** | Dexterity 23, Speed 23, Intelligence 14, Stamina 14, Awareness 14, Power 4, Determination 3, Torment 2, Will 2, Health 1 | **20** |

Jede Etappe hat ihren eigenen Sieger-Typ (Etappe 1 der Sprinter, 2 der Kletterer mit Kopf, 3 der Techniker mit Nerven), die Rundfahrt gewinnt, wer die Matrixzeile am besten trifft. Genau das war Chris' Wunsch aus dem Etappen-Nachtrag.

### 4.7 Figurengröße (Chris, 12.12.)

**Wo die Größe steht:** `data/generated/oly-player-groesse.json`, Skala 1 bis 10 (heute vergeben: 5 bei 1.435 Spielern, 6 bei 623, 7 bei 278, 8 bei 149, 9 bei 69, 10 bei 26; klein: 4 bei 145, 3 bei 161, 2 bei 80, 1 bei 17). Sie kommt über den Kader-Adapter als `p.groesse` in die Arena. Gezeichnet wird heute mit `groesseFaktor()` in `arena-engine/10-01-figur-baukasten.js`: linear 0,8 (Größe 1) bis 1,3 (Größe 10), mal Höhenkorrektur (gleicht unterschiedlich hoch gezeichnete Blätter aus). Das ist zu flach: Ein 10er wirkt kaum größer als ein 5er.

**Entscheidung Chris:** nur skalieren, **keine neuen Generationen in anderen Größen**. Nicht-ganzzahliges Skalieren ist für Figuren ausdrücklich erlaubt, nearest neighbour bleibt. Die Raster-Regel gilt für Welt und Requisiten weiter; Figuren weichen durch die Größenskalierung bewusst davon ab. Wie „weird“ das aussieht, wird am Bild getestet.

**Vorschlag für die Kurve** (Größe 5 = Standard, sichtbare Höhe 48 Bildpunkte nach Höhenkorrektur):

| Größe | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Faktor | 0,40 | 0,50 | 0,65 | 0,82 | 1,00 | 1,16 | 1,32 | 1,48 | 1,64 | 1,80 |
| sichtbare Höhe (Punkte) | 19 | 24 | 31 | 39 | 48 | 56 | 63 | 71 | 79 | 86 |

Formel: ab Größe 5 linear `1 + 0,16 × (g − 5)`; darunter die Tabellenwerte (steiler, damit ein 2er wirklich halb so groß ist wie ein Mensch und ein 1er noch kleiner). Die Kurve ist stetig und überall steigend. Ein 10er hat damit die 1,8-fache Höhe und gut die dreifache Fläche eines 5ers.

- **Reine Anzeige:** Der neue Faktor ersetzt nur die Zeichen-Größe; Positionen, Trefferboxen und Wertung bleiben, der Fingerabdruck bewegt sich nicht. Umgestellt wird in der einen Funktion `groesseFaktor()`.
- **Damit es weniger „weird“ wirkt:** Der Faktor wird je Figur einmal auf ganze Zielpunkte gerundet (Zielhöhe in Bildpunkten, nicht je Bild neu), die Figur wird einmal in einen Zwischenspeicher skaliert und von dort 1:1 kopiert. So flimmern die Pixel beim Laufen nicht. Zoomstufen der Kamera bleiben ganzzahlig.
- **Schatten und Fußpunkt** skalieren mit; Namensschild und Lebensbalken nicht.

**Asset-Maßstab passend zur Standardgröße 5:**

| Teil | Maß | passt für |
|---|---|---|
| Kachel | 48 × 24, 1 Meter | Standfläche eines 5ers; ein 10er steht auf rund 2 × 2 Kacheln |
| Höhenstufe | 24 Punkte | halbe Höhe eines 5ers; zwei Stufen = Kopfhöhe |
| Standardtür, Tor im Parcours | lichte Öffnung 44 breit × 68 hoch | Größe 1 bis 7 aufrecht (bis 63 Punkte) |
| Großtor (Start, Ziel, Weltentor, Stadioneingang) | 112 breit × 100 hoch | alle, auch Größe 10 (86 Punkte) |
| Kriechgang, Schranke | 30 hoch | Größe 1 bis 2 aufrecht, 3 bis 7 kriechend, ab 8 gar nicht |
| Schmalsteg | 1 Kachel breit | bis Größe 7 normal, ab 8 als „sehr schmal“ |
| Mauer, Sperrblock | 34 bis 48 hoch | ein 5er muss klettern, ein 10er steigt drüber bzw. schiebt |
| Hürde | 24 hoch | 5er springt, 9 bis 10 steigt drüber, 1 bis 2 läuft unten durch |

Jedes Hindernis bekommt in der Datenzeile die Felder `durchlassHoehe` und `durchlassBreite` in Bildpunkten. Liga-Bauten (Start, Ziel, Tore) sind immer Großtor, damit niemand an der Liga-Technik hängen bleibt.

**Hindernisse, die mit der Größe wechselwirken** (nur über den gelesenen Wert `groesse`, kein neues Attribut):

| Hindernis | groß (8 bis 10) | klein (1 bis 3) |
|---|---|---|
| A1 Trugwand, Standardtür | passt nicht durch die Tür: reißt den Rahmen ein (Power) oder nimmt den Umweg | läuft normal durch |
| B1 Sperrtor, B2 Sperrblock | Größen-Hebel: räumt weg | schlüpft durch Lücke oder unter der Schranke durch |
| C5 Kriechgang | gar nicht: zweiter Weg Pflicht (Treffer hinnehmen) | aufrecht durch |
| C1 Schmalsteg, G7 Kippscholle | Steg zählt eine Stufe härter, Scholle kippt schneller | eine Stufe leichter |
| C2 Trittsteine | steigt über zwei Steine auf einmal | muss jeden Stein springen |
| A2 Trugboden, dünnes Eis, D2 Zehrfeld | bricht eher ein, sinkt tiefer | läuft oben drüber |
| B5 Stemmstrecke, G3 Wetterfront | steht im Wind, gibt anderen Windschatten | wird leichter weggeweht, findet aber Windschatten |
| F1 Räuberleiter | ist die Leiter (hilft allein schon) | wird hinübergeworfen |
| F3 Nadelöhr | verstopft es allein: bester Blocker | schlüpft zwischen den Beinen durch |
| E4 Bestienzwinger | schüchtert leichter ein | wird leichter übersehen (schleichen) |
| D4 Kletternetz | reißt Maschen, klettert langsamer | schlüpft durch die Maschen |

- **Ausgleich:** Für jede Größe gibt es Stellen, an denen sie hilft, und Stellen, an denen sie kostet. Der Generator zählt beides je Strecke und hält die Bilanz für kleine und große Figuren innerhalb einer Schranke, damit Riesen-Teams nicht pauschal gewinnen oder verlieren.
- **Wertung:** Diese Wechselwirkungen ändern die Wertung und laufen deshalb nur unter dem Stempel `weltenRegel` (Abschnitt 7.2). Weil Größe kein Matrix-Attribut ist, prüft die Pp-Messung über den Satz, dass sie die Eignung nicht verschiebt (wie im Zeitfahr-Konzept für Leichte und Schwere festgelegt).
- **Bedrohlich groß:** Die Regie darf bei einem 9er oder 10er am Hindernis kurz näher heran; ein Riese im Nadelöhr ist ein Bild für sich.

## 5. Der prozedurale Generator

### 5.1 Eingaben und Ablauf

Eingaben: Disziplin, Format-Variante, Welt, Streckentyp (flach, Berg, Spezial, Parcours, Arena …), **Saat aus dem Spiel**. Server und Browser rechnen dieselbe Funktion; die erzeugte Strecke ist Teil der Wertung (Bild = Wertung).

1. **Skelett:** Wegführung als Kette von Segmenten auf dem Kachelraster (Gerade, Kurve, Kehre, Rampe hoch und runter, Brücke, Engstelle, Platz). Länge und Höhenmeter kommen aus dem Streckentyp. Rundkurs, Punkt-zu-Punkt oder Schlaufe je Disziplin.
2. **Spannungskurve:** Die Strecke wird in Takte geteilt: Auftakt (ruhig) → erste Prüfung → Atempause → Doppelprüfung → Atempause → Finale am Wahrzeichen. Harte Abschnitte folgen nie direkt aufeinander; nach jedem Hindernis kommen mindestens 8 Kacheln freier Lauf (Platz zum Überholen und für die Kamera).
3. **Hindernisse setzen:** Aus dem Baukasten wird nach Neigung der Welt gezogen, aber nie zweimal dieselbe Familie hintereinander und kein Hindernis doppelt je Strecke. Danach rechnet der Generator das Ist-Profil und tauscht, bis die Schranken aus 4.6 halten.
4. **Gelände und Höhen:** Stufen 0, +2, +4 (im Bau bis +8), Gräben −1/−2, nach den Regeln aus Iso-Konzept 1.9. Jede Stufe hat sichtbare Klippen; Brücken sind die einzige doppelte Lage.
5. **Kleid:** Bodenwechsel, Deko, Zuschauergruppen, Wahrzeichen, Liga-Schicht (Start- und Zielbogen, Messpunkte, Ankündigungsschilder).
6. **Prüfer:** Die Strecke wird gegen die Regeln aus 5.2 bis 5.4 geprüft. Fällt sie durch, wird mit der nächsten Unter-Saat neu gezogen (deterministisch, höchstens 20 Versuche, danach eine geprüfte Reserve-Strecke aus einer festen Liste).

### 5.2 Fairness

- **Eine Strecke für alle.** Heim und Gast laufen denselben Weg. Bei Bahnen nebeneinander (Spurt, Takeshi-Wellen) sind die Bahnen gespiegelt bzw. gleich lang, die Bahnwahl wechselt zwischen den Läufen.
- **Kampf-Arenen sind punktsymmetrisch:** Deckung, Fallen und Startpunkte liegen für beide Seiten gleich weit (TDM, Mini-DM, Battlefield). Der Prüfer misst Weglängen zu jeder Falle und jedem Punkt; mehr als eine Kachel Unterschied fällt durch.
- **Gepaartes Glück** (4.2) und **Takt ab Ankündigungsschild** beim Einzelstart (4.5).
- **Wetter** hängt an der Streckenposition und an der Laufzeit des einzelnen Läufers, nie an der Wanduhr. Wer später startet, bekommt kein anderes Wetter.

### 5.3 Lesbarkeit

- **Jedes Hindernis wird angekündigt:** drei Kacheln vorher steht ein Holo-Schild der Liga mit dem Familien-Zeichen (Auge, Faust, Feder, Lunge, Flamme, Hände, Blitz) in fester Familienfarbe. Der Zuschauer weiß in jeder Welt, was gleich geprüft wird.
- Der Weg ist immer heller als das Umland und hat eine Randlinie im Pixelraster. Gefahrenboden bewegt sich (Lava blubbert, Wasser schwappt), sicherer Boden nicht.
- Höchstens zwei Hindernisse gleichzeitig im Bild der mittleren Zoomstufe.
- Streckenleiste und Höhenprofil zeigen die Familien-Zeichen an ihrer Position.

### 5.4 Keine Kahlstrecke

- **Deko-Dichte:** im Streifen von 4 Kacheln beiderseits des Wegs mindestens ein Deko-Teil je 12 Bodenkacheln; nie mehr als 10 Kacheln Weg ohne Deko im Bild.
- **Drei Tiefen:** Vordergrund-Deko, Strecke, Horizont (Horizont-Bild oder gestaffelte Silhouetten der Welt).
- **Blickpunkt** mindestens alle 30 Kacheln: Statue, Wrack, Wasserfall aus Lava, Riese im Eis.
- **Ein Wahrzeichen je Strecke**, mindestens 4 × 4 Kacheln groß, am Finale oder an der härtesten Stelle; es gibt der Strecke ihren Namen („Etappe 3: Zum Kettenturm“).
- **Bewegung:** in jedem Bildausschnitt mindestens drei bewegte Dinge außer den Läufern (Fackel, Fahne, Dampf, Zuschauer, Tier).
- **Publikum** steht an Hindernissen und am Anstieg, nicht gleichmäßig verteilt.
- **Bodenwechsel** mindestens alle 25 Kacheln.
- Der Prüfer zählt das nach; eine Strecke unter den Schwellen wird nicht ausgeliefert.

### 5.5 Zeitfahren: die Mini-Rundfahrt durch drei Welten

- **Drei Etappen, addierte Gesamtzeit.** Immer eine flache bzw. klassische, eine Berg- bzw. Hügel-Etappe und eine Spezial-Etappe; die Reihenfolge wird gezogen. Jede Welt kann jeden Typ tragen, weil der Typ nur den Segment- und Hindernis-Mix bestimmt.

| Welt | flach bzw. klassisch | Berg bzw. Hügel | Spezial |
|---|---|---|---|
| Orbitalring | Ringgerade mit Schleusentakt | Laderampen und Hubplattformen | Außenhülle mit halber Schwerkraft |
| Himmelsfeste | Marmorallee | Himmelsleiter und Terrassen | Glasplatten und Goldstege |
| Höllenschlund | Aschenebene | Schlotaufstieg | Knochenpflaster, Kettenbrücken, Glutbett |
| Gruftmoor | Bohlenweg | Grabhügel im Wellenprofil | Moor mit Irrlichtern |

- **Beispiel:** Etappe 1 Orbitalring flach → Weltentor → Etappe 2 Aufstieg zur Himmelsfeste → Weltentor → Etappe 3 Höllen-Kopfsteinpflaster.
- **Dauer (Vorschlag, beim Balancing zu messen):** je Etappe rund 200 Kacheln Weg und 25 bis 30 s Laufzeit, Einzelstart im 4-Sekunden-Abstand (abwechselnd Heim und Gast, zwölf Läufer). Das sind rund 72 s je Etappe, mit zwei Tor-Sprüngen zu je 6 s etwa **3:50**. Je Etappe 3 bis 4 Hindernisse plus Gelände. Weil der Abstand kurz ist, wird oft eingeholt: Da entsteht Chris' Bild vom Langsamen, der die Tür zumacht.
- **Am Weltentor** zeigt die Regie die Gesamtwertung mit Abständen (Formel-1-Tafel) und den Etappensieger.
- Chris' frühere Etappen-Typen (Wüste, Kopfsteinpflaster, Küste, Stadt, Bergisches Land) gehen in den Welten auf: Wüste = Schädelsteppe, Küste = Ertrunkenes Reich, Stadt = Neon-Moloch, Hügel = Gruftmoor oder Welkwald, Pflaster = Höllenschlund.

### 5.6 Takeshi-Parcours

- Welt 150 × 14 Kacheln, **8 bis 10 Stationen**, zwei Wellen. Stationen nach Planrechnung 4.6: Schwerpunkt Mut, Kopf und Publikum, dazu je Kurs höchstens zwei reine Geschick-Stationen.
- Jede Welt hat ihre **Burg** als Wahrzeichen und Finale (Kettenturm, Urteilshalle, Reaktorkern, Mausoleum …).
- Der Papierwand-Moment ist Station A1 und kommt in jeder Welt vor, nur anders verkleidet.

### 5.7 TDM-Arenen

- 28 × 18 Kacheln, punktsymmetrisch. Der Generator legt **Deckung** aus dem Welt-Baukasten (niedrig = Schuss geht drüber, hoch = Sichtlinie zu), zwei bis drei Wege durch die Mitte, je Seite eine Flanke.
- Dazu **höchstens eine Umweltgefahr** aus Familie G in der Mitte (Flammendüsen im Takt, Putzroboter, Flutbecken), als eigene Format-Variante. Standard bleibt ohne.
- Deckung ist Requisit mit Zuständen (heil, angeschlagen, zerstört), wo die Welt es hergibt (Kristalle splittern, Container nicht).

### 5.8 Mini-DM-Fallen

- 20 × 20 Kacheln, je Spiel **drei bis vier Fallen** aus den Familien G, C und E der Welt (Lavagrube, Stampfpresse, Krakenbecken, Spalte, Blütenmaul, Säge), punktsymmetrisch gelegt.
- Fallen sind hier Waffen: Wer schubst, punktet über die Falle. Die Erkennen-Regel gilt auch (Trugboden als verdeckte Falle; Awareness sieht sie).

### 5.9 Weitere Disziplinen in Kürze

- **Spurt:** Bahn in der Welt mit drei bis vier Hindernissen der Familien C und B; die Hatz als Rundkurs mit Wetterfront.
- **Staffel:** Rundkurs der Welt, Hindernisse nur außerhalb der Wechselzonen, höchstens zwei je Runde.
- **Climbing:** Die Wand ist das Wahrzeichen der Welt (Schlot, Gletscher, Riesenbaum, Hochofen, Außenhülle); Hindernisse der Familien D, C, G auf der Wand.
- **Battlefield:** Gelände der Welt mit Gräben, Wällen und einer Umweltgefahr je Karte; Punkte liegen punktsymmetrisch.
- **Fechten:** fünf Areale der Planke, jedes mit einer Kante der Welt.
- **I-Spy:** Räume der Welt als Suchbild (hier bleibt die Einzel-Bitmap erlaubt, siehe Bibel).

### 5.10 Leistung: was gleichzeitig laufen darf

Maßstab ist der Kern B1 (`arena-engine/61-00-kern-buehne-raute.js`): eine Umrechnung Boden → Bild, Boden in einer Zwischenfläche, Tiefensortierung von Figuren und Requisiten. Die Welten bleiben in diesem Muster.

- **Boden in Zwischenflächen, in Stücken.** Eine Welt von 150 × 14 oder 64 × 44 Kacheln ist zu groß für eine einzige Fläche. Der Boden (Kacheln, Kanten, Klippen, unbewegte Deko am Boden) wird in **Stücken von 16 × 16 Kacheln** einmal gemalt und je Bild nur kopiert. Im Speicher bleiben nur die Stücke im Ausschnitt plus ein Ring darum (Richtwert höchstens 12 Stücke).
- **Nur der sichtbare Ausschnitt wird gezeichnet.** Die Kamera liefert das Kachel-Rechteck; Tiefensortierung, Deko und Figuren laufen nur darüber. Die Simulation rechnet weiter die ganze Welt, aber ohne Zeichnen.
- **Bewegter Gefahrenboden** (Lava, Wasser) ist kein Kachel-Neuzeichnen, sondern zwei bis drei vorgemalte Phasen der Zwischenfläche, die getauscht werden.
- **Ein Sprite-Atlas je Welt** (Deko, Hindernis-Zustände, Effekte) plus einer für die Liga-Schicht; Figuren behalten ihre Streifen. So bleibt es bei wenigen Bildquellen je Bild.
- **Wetter** höchstens 150 Teilchen, im Raster, ohne Transparenz-Verläufe.

| Im Bildausschnitt gleichzeitig | Richtwert | harte Grenze |
|---|---:|---:|
| Figuren (Läufer, Schiedsrichter) | 12 bis 16 | 30 |
| Hindernisse mit Bewegung | 2 | 4 |
| bewegte Deko (Fackel, Fahne, Dampf, Tier) | 12 | 24 |
| unbewegte Deko als Einzelbild (über dem Boden, tiefensortiert) | 60 | 120 |
| Zuschauergruppen (zwei Phasen) | 8 | 16 |
| Effekt-Teilchen | 150 | 300 |

- Der Generator kennt diese Grenzen: Er setzt nie mehr als zwei Hindernisse in einen Ausschnitt der mittleren Zoomstufe (das ist ohnehin die Lesbarkeits-Regel 5.3) und dünnt Deko aus, wo ein Wahrzeichen steht.
- Ziel 60 Bilder je Sekunde bei 2560 × 1440; geprüft wird das beim Bau mit einem Bildzeit-Zähler auf der längsten Welt (Takeshi 150 × 14), nicht geschätzt.
- Reine Anzeige: nichts davon berührt die Wertung; draw() läuft im Node-Motor nicht.

## 6. Asset-Plan im Chibi-Pixelraster

Es gilt Raster-Regel 3.1 des Iso-Konzepts ohne Abstriche: Kachel 48 × 24, Höhenstufe 24, dieselbe Pixelstärke wie die Figuren (80er Canvas, rund 48 Punkte sichtbare Höhe), nur ganzzahlige Skalierung, Chibi-Proportionen, Dreck im Detail. Alles aus PixelLab, lokal unter `public/sprites/welten/<welt>/`, Herkunft in `quellen.json`.

**Aus der Stilprobe (PR #2130, `docs/design/zeitfahren-assets-stilprobe-12-12.md`) übernommen:**
- Iso-Bodensatz: **ein Auftrag = 4 Bodentypen × 16 Kacheln = 10 Generationen** (gemessen).
- **Höhenstufen gibt es nicht als Kachelsatz** (`elevation` reicht nur bis 6 Punkte). Sie werden als **Block-Objekte** bestellt: Deckel 48 × 24 plus Wand 24, je Teil 1 Generation.
- Requisiten über `create-image-pixen` (`view high top-down`, `direction south`, `no_background`), 1 Generation je Teil.
- `pixen` malt gern einen Sockel unter das Objekt: **Sockel vor dem Einbau per Maske entfernen**; Prompt ohne das Wort „ground“.

### 6.1 Liga-Schicht (einmal, in jeder Welt gleich)

20 Teile: Weltentor (zu, offen), Start- und Zielbogen, Zeitmessbogen, Holo-Ankündigungsschild (Träger; die sieben Familien-Zeichen als kleine Pixel-Icons), Energiezaun (gerade, Ecke), Kameradrohne, Sanitäter-Drohne, Schiedsrichter-Podest, Startrampe, Absperrband, Tribünenmodul der Liga, Sponsorenwürfel, Lautsprechermast, Wegweiser, Messpunkt-Säule, Flutlichtmast, Respawn-Plattform. Dazu 6 Effekte (Torwirbel, Holo-Flackern, Prallsterne, Papierfetzen, Staub, Spritzer).

### 6.2 Kernsatz je Welt

| Baustein | Zeitfahr-Kern (Pilot) | Vollausbau |
|---|---|---|
| Bodensatz (`create-tiles-pro`, iso; ein Auftrag = 4 Typen) | 1 (Weg, Umland, Zehrboden, Gefahrenboden) | 2 (dazu Zweitweg, Platz, Stadionboden, Übergang) |
| Höhen-Blöcke als Objekte (Deckel, Wand links, Wand rechts, Rampe in zwei Richtungen, Treppe) | 6 Teile | 6 Teile |
| Brücke, Steg, Geländer, Treppe | 4 Teile | 4 Teile |
| Deko | 8 | 10 bis 12 |
| Publikum der Welt: 2 Zuschauergruppen (Bewohner der Welt, je sitzend und jubelnd als zwei Phasen in einem Bild), Banner und Fahne in Neutralgrau zum Umfärben in Teamfarbe | 4 Teile | 4 Teile |
| Wahrzeichen (bis 400 × 400 Punkte Fläche) | 1 | 2 |
| Hindernis-Skins (mit Zuständen) | 8 Teile | 18 Teile (12 Hindernisse, im Schnitt 1,5 Zustände) |
| Effekte der Welt | 2 | 3 |
| Stadion-Skin (Bande, Tribünenfront, Bodenmarkierung) | – | 4 Teile, nur wo ◐ in Abschnitt 3 |
| Horizont-Bild | – | Wunsch, 25 |

Geteilt wird, was geht: Der Bewegungsteil eines Hindernisses (Pendel, Presse, Block) hat je Welt ein eigenes Bild, aber dieselbe Größe und denselben Fußpunkt, damit die Mechanik nichts merkt. Die Bruchwelt braucht nur Abbruchkanten, Lichtbrücke, vier Deko-Teile und zwei Effekte.

### 6.3 Prompt-Bausteine je Welt

Jeder Auftrag = Ansicht + Raster + Stil + Technik aus Iso-Konzept 3.1, dazu der Welt-Baustein und `target_palette` der Welt.

| Welt | Baustein (englisch, für PixelLab) | Leitfarben |
|---|---|---|
| Höllenschlund | `infernal pit, cracked black basalt, glowing lava seams, rusty chains, bone piles, sulfur smoke, grim but cute chibi` | `#1b1014 #5a1a1a #d9381e #ff8a2a #f2d15c #e8dcc0` |
| Himmelsfeste | `celestial fortress above the clouds, white marble with gold trim, cold divine light, dried blood on marble, stern and merciless` | `#f4f1e6 #d8c27a #b8902a #8fc4ea #f2b8c6 #a01828` |
| Orbitalring | `derelict orbital station deck, brushed steel panels, hazard stripes, cyan status lights, sponsor decals scratched off, cold vacuum` | `#0c1220 #2b3a55 #8fa3bd #e9eef5 #ff7a1a #35e0e0` |
| Gruftmoor | `sunken graveyard swamp, mossy tombstones, rotten planks, pale will-o-wisps, thick low fog, undead audience` | `#161a14 #3a4a2a #5b4a34 #8a8f86 #9be870 #7a5a9a` |
| Schädelsteppe | `orc wasteland, rusted scrap barricades, dragon rib bones, war drums, dry cracked clay, tar pits` | `#2a1a12 #8a3b1e #c9873a #e2c79a #efe6d0 #15110f` |
| Welkwald | `decaying elven forest, giant twisted roots, glowing rotten mushrooms, thorn hedges, ruined elven statues` | `#101a14 #1f4a2c #5a2f6a #e07a2a #e6d24a #5a3a22` |
| Neon-Moloch | `rainy cyberpunk megacity rooftops and alleys, wet asphalt, magenta and cyan neon signs, vending machines, cables` | `#0b0d1e #1b2350 #ff2fa0 #25e6ff #e8f000 #3a3f4a` |
| Frostgrab | `glacier tomb, giants frozen in blue ice, rune stones, snow drifts, blood trail on snow` | `#0f1c3a #2f6aa8 #9fd6ee #f2f8fb #6fe0a8 #a01828` |
| Ertrunkenes Reich | `drowned royal city at low tide, barnacle covered sandstone, shipwreck planks, coral, kelp, tentacles` | `#081a2a #0f4a5a #2fb0a8 #c8b88a #e0604a #3a7a3a` |
| Glimmertiefe | `dwarven crystal mine, dark tunnels, glowing amethyst and cyan crystals, mine carts, timber supports, torch light` | `#0a0810 #2a1e3a #8a4ad0 #4ae0e8 #ff9a3a #d8b040` |
| Schlackewerk | `demonic titan foundry, cast iron walkways, molten metal crucibles, brass gears, steam, conveyor belts` | `#15130f #3a3a3c #ff7a1a #c89a3a #4a6a3a #e8e8e0` |
| Bruchwelt | `shattered void between worlds, floating broken tiles, violet rift glow, star shards` | `#07040f #2a124a #8a3ae0 #e8e0ff` |
| Liga-Schicht | `clean futuristic sports broadcast equipment, white and teal panels, holographic sign, slightly scuffed` | `#e9eef5 #1fb8b0 #0c1220 #ffd23a` |

### 6.4 Kostenschätzung (Generationen)

Preise nach Stilprobe und Iso-Konzept 5.1: Requisit 1, Höhen-Block-Teil 1, Bodensatz 10 (gemessen; obere Grenze rechnet eine Wiederholung ein, also 20), Effekt 1, großes Einzelbild 25. Aufschläge für Fehlgriffe: Requisiten × 1,3 bis 2,0, Effekte × 1,2 bis 2,0.

| Paket | Rechnung | unten | oben |
|---|---|---:|---:|
| Liga-Schicht | 20 Teile × 1,3 bis 2,0; 6 Effekte × 1,2 bis 2,0 | 33 | 52 |
| Stilprobe Welten | Rest nach PR #2130: ein Bodensatz und ein paar Teile einer zweiten Welt | 10 | 20 |
| Pilot-Welt, Zeitfahr-Kern | Bodensatz 10 bis 20; 6 + 4 + 8 + 4 + 1 + 8 = 31 Teile × 1,3 bis 2,0 = 40 bis 62; 2 Effekte 2 bis 4 | 52 | 86 |
| **Pilot Zeitfahren, 3 Welten** | Liga + Probe + 3 Welten | **199** | **330** |
| Pilot mit 4 Welten | + eine Welt | 251 | 416 |
| Vollausbau einer Pilot-Welt | zweiter Bodensatz 10 bis 20; 2 bis 4 Deko, 1 Wahrzeichen, 10 Skin-Teile, 4 Stadion-Teile = 17 bis 19 Teile × 1,3 bis 2,0 = 22 bis 38; 1 Effekt 1 bis 2 | 33 | 60 |
| Jede weitere Welt komplett | Kern + Vollausbau | 85 | 146 |
| Bruchwelt | 9 Teile × 1,3 bis 2,0; 2 Effekte | 14 | 22 |
| Horizont-Bild je Welt (Wunsch) | 1 × 25 | 25 | 25 |

| Ausbaustand | unten | oben |
|---|---:|---:|
| Pilot (3 Welten, Zeitfahr-Kern) | 199 | 330 |
| 3 Pilot-Welten voll ausgebaut | 298 | 510 |
| 6 Welten voll | 553 | 948 |
| 12 Welten voll (11 + Bruchwelt) | 992 | 1.700 |

**Abgleich mit dem Guthaben (rund 2.700):** Der Iso-Plan rechnet in der Pflicht mit 1.650 bis 2.365. Die Welten **ersetzen** einen Teil davon (Bodensets K1, Höhen-Baukasten K1b, Themen-Baukasten K7, Landschaft K8b und die Stations-Requisiten von Takeshi, Zeitfahren, Spurt, Mini-DM und TDM; zusammen grob 250 bis 450). Netto kommen für sechs volle Welten rund 100 bis 700 dazu. Sechs Welten sind damit bezahlbar, zwölf nur, wenn an anderer Stelle gestrichen wird. Die Stilprobe hat 28 Generationen verbraucht (Konto 2.672). Vor jeder Bestellung gelten die Regeln aus `docs/regeln/pixellab.md` (Kosten schätzen, `/balance` lesen, Stilprobe zuerst, kein POST doppelt).

## 7. Reihenfolge und was die Wertung berührt

### 7.1 Reihenfolge

1. **Stilprobe Welten** und Liga-Schicht.
2. **Pilot Zeitfahren mit drei Welten: Orbitalring, Himmelsfeste, Höllenschlund.** Warum diese drei:
   - größter Kontrast in Farbe und Stimmung (kalt-blau, weiß-gold, rot-schwarz), man sieht sofort, ob die Idee trägt;
   - Sci-Fi und beide Pole der Fantasy sind dabei, die Liga-Schicht wird in allen drei Umgebungen geprüft;
   - sie decken flach, Berg und Spezial ab, genau wie in Chris' Beispiel;
   - Hell Raisers und Golden Gladiators (Rivalität steht schon in der Matrix) bekommen als Erste ihr Zuhause.
   - Vierte Welt, falls gewünscht: **Gruftmoor** (Last Ride; bringt Zehrfeld, Nebel und die Hügel-Etappe).
   - Im Pilot aktiv: 12 Hindernisse (A1, A2, A6, B1, C1, C2, C3, C6, D1, D2, E1, G1) plus die Lauf-Bausteine.
3. **Takeshi** in denselben Welten: Vollausbau der Skins, Stationen der Familien E, F, A.
4. **Staffel und Spurt:** Rundkurs und Bahn aus demselben Generator, wenige Hindernisse.
5. **Battlefield:** Gelände-Generator (Gräben, Wälle, Umweltgefahr).
6. **TDM-Arenen:** Deckungs-Generator, punktsymmetrisch.
7. **Mini-DM-Fallen.**
8. Danach weitere Welten (Vorschlag: Gruftmoor, Neon-Moloch, Frostgrab) und die Stadion-Skins für die Arena-Disziplinen.

### 7.2 Wertung, Stempel, Rückweg

| Teil | Berührt die Wertung? | Absicherung |
|---|---|---|
| Welt als Kleid (Boden, Deko, Horizont, Stadion-Skin, Liga-Schicht) | **nein** | reine Anzeige, der Fingerabdruck darf sich nicht bewegen |
| Erzeugte Strecke (Skelett, Höhen, Hindernisse, Wetter, Neigung) | **ja** | Stempel `seasonState.weltenRegel`, Abfrage nur `weltenRegelFuer(gameState)`; Rückweg `OLY_WELTEN=aus` bzw. `aus-sofort` (dann die heutige Strecke); je Disziplin ein `FORMAT_VARIANTEN`-Eintrag mit Stempel und Schutzsumme; Soll-Datei neu schreiben, Zeilen im PR nennen |
| Hindernis-Auflösung (Erkennen, Wege, Folgen, gepaartes Glück) | **ja** | Teil derselben Regel; Zustand der Läufer in WeakMap bzw. modulweiten Arrays, nicht am Objekt |
| Weltwahl nach Heimwelt | **ja**, sobald Neigungen aktiv sind | eigener Schalter in der Regel (`weltwahl: gezogen | heimwelt`), Start mit `gezogen` |
| Mini-Rundfahrt (3 Etappen, addierte Zeit) | **ja** | Format-Variante des Zeitfahrens, wie im Iso-Konzept vorgesehen |

- Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem nächsten Saisonwechsel. Gebuchte Spieltage behalten ihre Strecke, weil Welt, Typ und Saat am Spiel gespeichert sind.
- **Abnahme über den Satz** (4.6): Pp-Abweichung über alle ziehbaren Strecken der Disziplin, rho je Streckentyp und über den Satz, Dauer je Typ. Gemessen wird einmal am Ende (Chris, 09.12.).
- Mehrspieler: Die Welt gehört zum Spiel, nicht zum Manager; nichts hängt an einem bestimmten Team oder Benutzer. Die Heimwelt steht als Feld am Team.
- Arena-Engine: neue Module unter `arena-engine/`, zusammengesetzt mit `scripts/engine-zusammensetzen.mjs`.

## 8. Mockup

`public/mockups/welten-12-12.html` (Autoplay, ohne URL-Parameter, 1920 × 1080 ohne Seitenscroll).

- **Links: zwölf Welten** als kleine bewegte Iso-Szenen im echten Raster (Kachel 48 × 24, Kulisse unskaliert, Figuren hier noch in Blattgröße). Boden, Höhen, Deko und Wetter sind **Platzhalter** in der Palette der Welt (aus Pixelblöcken gezeichnet, als Platzhalter beschriftet); die Figuren sind echte PixelLab-Figuren aus `public/sprites/figuren/`.
- **Rechts: drei Hindernis-Demos**, jeweils zwei Läufer:
  - **A1 Trugwand:** Zwei Türen, eine ist Papier. Akali liest richtig und rennt durch; der Rustfire Golem prallt gegen die feste Wand, ist eine Sekunde benommen und nimmt dann das Loch. Die Tarnung wechselt je Durchgang, manchmal landet Akali in der Grauzone.
  - **B2 Sperrblock mit Größen:** Grieving Colossus (Größe 10, Faktor 1,8) räumt den Block weg; Hellvoice (Größe 5) hat die Kraft nicht und klettert drüber (zweiter Weg); Glorpix (Größe 2, Faktor 0,5) läuft unter der Schranke durch. Die Figuren rechts sind nach der Größenkurve aus 4.7 skaliert (nearest neighbour, nicht ganzzahlig).
  - **C1 Schmalsteg:** Deadface läuft drüber; Treantos kippt, fällt und watet heraus.
- **Klick auf eine Figur** zeigt ihre echten Werte (aus `data/generated/oly-player-attributes.json`), die Rechnung des letzten Hindernisses und den Grund („Lesewert 62 gegen Tarnung 50: klar erkannt“).

## 9. Kontakt-Check (Bibel) für das System

| Frage | Antwort |
|---|---|
| Bild = Wertung | Strecke, Erkennen, Weg und Folge werden gerechnet, wie man sie sieht; keine vorab gerechnete Zeit |
| Kontakt bzw. Dreck | an jedem Hindernis: schubsen, blockieren, helfen, verraten |
| Rollen sichtbar | in den Kampf-Welten über Deckung und Fallen; auf Strecken über die Wegwahl (der Brecher bricht durch, der Flinke klettert) |
| Persönlichkeit sichtbar | Umgang mit der Grauzone (Draufgänger, Vorsichtiger, Schlauer), Hilfe oder Verrat, Revanche |
| Dreck mit Folgen | Schiedsrichter an Stationen, Verletzung bei gescheitert, auch ohne Gegner |
| Spannung | Abschauen hilft Verfolgern, Engstellen stauen, Etappen haben verschiedene Sieger |
| Dauer | Rundfahrt rund 3:50 (Vorschlag), Takeshi 8 bis 10 Stationen; beim Balancing gemessen |
| Varianten | Welt × Streckentyp × Saat; dazu die Format-Varianten je Disziplin |
| Mehrere Wege | jedes Hindernis hat mindestens zwei Wege über verschiedene Attribute |

## 10. Fragen an Chris

1. **Zwölf Welten so?** Fehlt ein Reich, ist eines zu viel, heißt eines falsch?
2. **Heimwelten:** Stimmt die Zuordnung der 32 Teams (Abschnitt 2)? Unsicher bin ich bei Dire Legion, Royal Court, Lost Kingdom, Black Panthers, Terrible Teachers und Vicious & Delicious.
3. **Neigung der Welten:** Darf die Hölle wirklich mehr Mut verlangen und der Himmel mehr Geschick (ehrlicher Vorteil für die Bewohner, über die Saison ausgeglichen), oder soll die Welt reines Kleid sein?
4. **Pilot:** Orbitalring, Himmelsfeste, Höllenschlund für das Zeitfahren im freigegebenen 300er-Rahmen (Schätzung 199 bis 330)? Soll das Gruftmoor als vierte Welt gleich mit (+52 bis 86)?
5. **Größenkurve:** Passt die Tabelle in 4.7 (10er = 1,8-fach, 2er = halb), und dürfen Riesen an der Standardtür wirklich hängen bleiben (Rahmen einreißen oder Umweg)?

Nebenfrage ohne Eile: Rundfahrt-Takt, drei kurze Etappen mit 4-Sekunden-Startabstand (rund 3:50), oder lieber längere Etappen und dafür zwei statt drei?
