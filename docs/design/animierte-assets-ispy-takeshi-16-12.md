# Animierte Assets für I-Spy und Takeshi (16.12.)

Chris (16.12.): Fallen und Hindernisse sollen sich bewegen und eigene Animationen haben; bei 3000 Spielern, die langfristig animiert werden, fallen 50 Assets nicht ins Gewicht. Gleiche Kostenregel wie bei den Figuren (80 px, feste Bildzahl, damit jede Animation gleich viel kostet); Skalieren geht später immer, nur Vergrößern kostet. Das Konzept entscheidet der Koordinator, hier steht der Vorschlag.

## 1. Regel: Code oder Bildfolge

| Bewegung | Weg | Warum |
|---|---|---|
| gleiten, heben, senken, kippen (kleiner Winkel), wackeln, pendeln, Zustandswechsel per Überblendung, Leuchten per Einfärbung, in Stücke fliegen (Bild in Scherben zerlegt, Partikel) | **Code** | kostet nichts, gleich in jeder Auflösung |
| Form ändert sich (Spitzen fahren aus, Deckel klappt, Truhe wird Mimic, Hebel schwingt, Band läuft, Flamme flackert) | **Bildfolge** (PixelLab) | im Code nicht sauber machbar |
| Drehung im Raum (Fegearm, Räder, Scheiben) | **Bildfolge** | ein Iso-Bild lässt sich nicht einfach drehen, die Perspektive würde brechen |

Jedes Asset hat **Ruhe** (Standbild) und **Aktiv** (Zustand nach dem Auslösen); Bildfolgen laufen von Ruhe nach Aktiv, das Spiel hält die Endpose selbst. Immer Iso, freigestellt, passend zum gemalten Boden.

## 2. Weg bei PixelLab und Preis (gemessen 16.12.)

- Endpunkt `POST /v2/animate-pixminimax` (dasselbe Modell wie bei den Figuren) mit einem vorhandenen freigestellten Bild als Startbild. Kein Charakter und kein Objekt-Anlegen nötig (`create-1-direction-object` kostet 10 bis 25 Gen und wird nicht gebraucht).
- Pflichtfelder: `first_frame`, `description` (Bewegung beschreiben, nicht Aussehen). `view` darf nur `low top-down`, `high top-down` oder `side` sein (Iso = `high top-down`). Dazu `subject_description`, `initial_pose`, `direction`, damit der Aufruf nicht an der Bildbeschreibung scheitert.
- **Preis: Spitzenfeld 112×80, 16 Bilder = 1 Generation** (Konto 1488,03 → 1487,03, Job `usage` 1,0). Laut API-Doku 80×80 bei 8 Bildern ebenfalls 1, 64×64 bei 16 Bildern 2; Größen knapp über 64 oder 128 sind günstiger als knapp darunter. Es liefert `frame_count + 1` Bilder, Bild 0 ist das Startbild unverändert.
- Ein Schönheitsfehler: PixelLab hält Ruhe und Endpose mehrere Bilder lang (je 3 bis 6 fast gleiche Bilder). Das Bauskript wirft aufeinanderfolgende Gleiche weg, das Spiel hält die Pose selbst. So bleiben etwa 8 bis 10 Bilder je Bewegung.
- **Rückwärts-Trick:** Wo das Startbild schon der Aktiv-Zustand ist (so liegt es im Bestand vor), wird die Gegenbewegung bestellt („versinkt“) und die Folge im Skript umgedreht. Genau das ergab beim Spitzenfeld eine saubere Ruhe → Aktiv-Folge.

## 3. Die Liste

Gen = Schätzung bei 1 Gen je Folge (Kontrolle nach jeder Probe). „vorh.“ = Bild liegt schon vor (I-Spy `/mnt/project-files/ispy-assets/final/`, Takeshi `/mnt/project-files/takeshi-assets/`).

### I-Spy

| Asset | Ruhe → Aktiv | Weg | Gen |
|---|---|---|---|
| **Spitzenfeld** (Fallenflur) | Platte flach → Spitzen schnappen hoch | Bildfolge, **Probe fertig** | 1 |
| Truhe (3 Stile) | zu → Deckel auf (`fund_truhe_auf` vorh.) | Code: Deckel per Überblendung und Schlag, Staub aus Effekt-Paket | 0 |
| Truhe **Niete** (selten leer) | zu → auf, innen leer, Staubwölkchen, Spinnweben | Code (zwei Zustandsbilder, ein leeres Innenbild per Skript) | 0 bis 1 |
| Truhe **Mimic** (schlimmster Fall, Chris 16.12.) | Truhe ruht → wird lebendig: Deckel klappt als Maul, Zähne, Zunge, hüpft, beißt | Bildfolge, zwei Teile (Verwandlung 16 Bilder, Beißen als Schleife 8 Bilder); gilt für alle 3 Stile durch eine Folge auf Stil 2 | 2 bis 3 |
| Aktenschrank | zu → Schublade auf (vorh.) | Code (Gleiten) | 0 |
| Schreibtisch | normal → durchsucht (vorh.) | Code (Überblendung) | 0 |
| Tor / Gittertor | zu → Riss → offen (vorh., drei Bilder) | Code (Überblendung, Gleiten des Gitters nur mit eigenem Gitterbild) | 0 |
| Gitter als eigene Ebene (Fallgitter, Druckplatten-Pforte) | oben → unten | Code (Gleiten), nur ein getrenntes Gitterbild nötig | 1 |
| Rammbock | ruht → Ausholen und Stoß | Bildfolge | 1 |
| Hebelpult | Hebel aus → an | Bildfolge (Hebel schwingt) | 1 |
| Sternenuhr | ungelöst → Räder drehen → gelöst leuchtet | Räder: Bildfolge; Leuchten: Code (Einfärbung, gelöstes Bild vorh.) | 1 |
| Waage | ruhig → pendelt aus | Bildfolge (beide Schalen) | 1 |
| Bücherwand | Buch steckt → Buch rausgezogen | Code (Zustandsbild) | 0 bis 1 |
| Spiegel | Strahl aus → an | Code (Strahl als Effekt, Spiegelbild wechselt) | 0 |
| Zeugenstuhl | ruhig → wackelt | Code (Zittern) | 0 |
| Hinweiswand, Tresor | geschlossen → Tür auf (vorh.) | Code | 0 |
| Fackel (Deko) | Flamme flackert (Dauerschleife) | Bildfolge, 8 Bilder; ersetzt Einfärb-Flackern | 1 |
| Siegel | drei Takte (Teile glühen auf) | Code (Einfärbung je Takt) | 0 |

### Takeshi (Pool O01 bis O12)

| Asset | Ruhe → Aktiv | Weg | Gen |
|---|---|---|---|
| Fegearm (O01) | steht → voller Umlauf | Bildfolge (Drehung im Raum), eine Schleife | 1 bis 2 |
| Kanone (O02) | zielt → Schuss mit Rückstoß | Bildfolge Rückstoß; Rauch und Einschlag aus dem Effekt-Paket | 1 |
| Pappwand | heil → Riss (`t_pappwand2_riss` vorh.) → in Stücke | Code: Bild in Scherben zerlegt, fliegt auseinander | 0 |
| Mauer, Kletterseil | hängt → pendelt, gekappt (`t_seil` / `t_seil2` vorh.) | Code | 0 |
| Fallgitter und Kurbel (O12) | Gitter unten → Kurbel dreht, Gitter hoch | Kurbel: Bildfolge, Gitter: Code | 1 |
| Balken-Wippe (O10) | waagerecht → kippt | Code (Drehung um die Achse, kleiner Winkel, Schatten gleich) | 0 |
| Gegenlauf-Band (O11) | steht → läuft (Rollen drehen) | Bildfolge als Schleife (Band und Zahnräder) | 1 |
| Dornenhecke (O09) | dicht → durchbrochen, Lücke | Bildfolge kurz oder Code (zwei Zustandsbilder) | 0 bis 1 |
| Rätseltor (O06) | zu → Scheiben drehen, Funken, offen | Scheiben: Bildfolge, Funken: Effekt | 1 |
| Plattenfeld (O08) | aus → leuchtet / Funkenfeuer | Code (Einfärbung) | 0 |
| Schlammgrube (O05) | ruhig → Blasen, versinkt | Code (Partikel, Spuren als Zustandsbild) | 0 |
| Torwächter (O07), Gabelung (O03), Startgatter | Figuren bzw. Zustände | Gatter: Code (Gleiten) | 0 |
| Spitzenfeld (Stachelplatte, auch TDM P9) | Probe oben, hier mitnutzen | Bildfolge | 0 (schon da) |

**Summe: etwa 14 Bildfolgen, 14 bis 20 Generationen, mit Nachbestellungen (Faktor 1,5) 20 bis 30.** Deutlich unter dem früheren Ansatz, weil Code die einfachen Bewegungen übernimmt.

## 4. Probe: Spitzenfeld (1 Generation)

Startbild `fund_spitzen.png` (112×80, im Bestand schon im Aktiv-Zustand). Bestellt: „alle Spitzen sinken gleichmäßig in die Steinplatte, bis sie fast eben ist“, 16 Bilder, danach umgedreht. Ergebnis: 17 Bilder, Ruhe = ebene Platte mit kleinen Löchern, dann wachsen die Spitzen von den Rändern her aus den Löchern, Endpose = das Ausgangsbild. Nach der Bereinigung 10 Bilder (Ruhe, 8 Zwischenbilder, Aktiv). Für „schnappt hoch“ spielt das Spiel die Zwischenbilder in 0,25 bis 0,4 s ab.

Bilder: `/mnt/project-files/anim-assets/spitzenfeld/` (Einzelbilder `spitzenfeld-00..09.png`, `spitzenfeld-streifen.png`, `spitzenfeld.gif`).

Offene Beobachtung: Die Platte hat einen Steinrand, der Teil der Falle ist (Spitzen fahren aus ihr hoch). Als reines Bodenmuster-Asset ohne Platte wäre die Falle nicht lesbar.

## 5. Nicht in diesem Auftrag

Wahrscheinlichkeit von Niete und Mimic, ihre Wertung und der Einbau ins Spiel. Skripte: `scripts/pixellab-anim-assets-16-12.py` (ein POST je Name, Limit 5 für die Probe, Protokoll `data/generated/anim-assets-bestellung.json`).

## 6. Ergebnis Welle 1 (16.12., freigegeben „Rest der Liste“, Grenze 30 Gen)

Je Aufruf ein POST, jede Folge einzeln gesichtet. Verbrauch **19 Generationen** (14 Bestellungen, davon 5 Zweitversuche), alle Folgen 1 Gen außer dem Fegearm (224×176, 2 Gen). Bilder: `/mnt/project-files/anim-assets/<name>/` (Einzelbilder, Streifen, GIF), Gesamtbogen `kontaktbogen-pr1.png`, Verworfenes unter `verworfen/`.

| Asset | Ergebnis | Urteil |
|---|---|---|
| Spitzenfeld | Platte flach → Spitzen wachsen (Probe) | gut |
| Mimic (Verwandlung) | Truhe zittert, Deckel klappt als Maul, Zähne, Zunge | sehr gut |
| Mimic beißen (Schleife) | Maul schnappt, Zunge peitscht, Truhe wippt | gut |
| Fackel (Schleife) | Flamme tanzt, Pfosten ruhig | gut |
| Waage (Schleife) | Balken kippt, Schalen schwingen, pendelt aus | brauchbar (leise) |
| Sternenuhr (Schleife) | Lichtstrahl pulsiert, Ring wackelt leicht, Rad dreht kaum | brauchbar |
| Fegearm (Schleife, 2 Gen) | Balken fegt einen vollen Kreis um die Säule | gut (Balken beim Blick „auf die Kamera“ etwas steil) |
| Kanone (2. Versuch) | Mündungsfeuer und Rauch am richtigen Ende, Rauch driftet ab | gut; Rückstoß kaum sichtbar, den macht das Spiel per Code |
| Hebel (2. Versuch) | Hebel schwingt im großen Bogen herunter | gut |
| Rätseltor (2. Versuch) | Scheiben blitzen nacheinander auf, die Blitze wirken wie Explosionen | **nicht verwenden** (PM-Sichtung 16.12.), Ersatz kommt später |
| **Rammbock** | zweimal kaum Bewegung | **verworfen**, Stoß macht das Spiel per Code (Bild entlang der Achse schieben) |
| **Band** (Gegenlauf) | Gummiband ohne Muster, Bewegung unsichtbar | **verworfen**, neues Startbild mit Latten in Welle 2 |

Lehren: (1) Ein Leerrand (`pad`) um das Startbild gibt Effekten Platz (Mündungsfeuer); gemessen blieb die Kanone mit Rand (240×208, 12 Bilder) bei 1 Gen, der Fegearm (224×176, 16 Bilder) kostete 2 Gen. (2) „Bewegung beschreiben, nicht Aussehen“ stimmt: wo die Beschreibung Aussehen enthielt (Rätseltor), kamen Blitze statt Drehung. (3) Die Richtung des Effekts muss im Prompt stehen („am oberen rechten Ende des Rohrs“), sonst kommt er am falschen Ende heraus. (4) Ein Bild ohne Struktur (glattes Band) lässt sich nicht animieren, die Bewegung wäre nicht zu sehen. (5) Bereinigen über geänderte Pixel, nicht über Abstand der Bytes, sonst verschwinden dünne Teile wie der Hebel.
