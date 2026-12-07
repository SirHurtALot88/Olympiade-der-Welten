# Blut und Treffer als eigener Effekt: Konzept (07.12.)

Auftrag Chris, 07.12.: Blut steckt nicht mehr in den Angriffs- und Treffer-Animationen der Figuren, sondern kommt als eigener
Effekt aus dem Spiel, eingefärbt je Kreatur, in der Menge abhängig vom Ereignis. Regel dazu: `docs/regeln/pixellab.md`,
Abschnitt „Blut“ (PR #2015).

**Stand: Mockup und Erklärung. Gebaut und bestellt ist nichts.** Gebaut wird erst nach Chris' „bau das“.

- Mockup: `public/mockups/blut-effekte-07-12.html` (direkt öffnen; `?still=1` friert das Bild ein, `&menge=aus|wenig|voll`)
- Aufnahmen: `docs/design/blut-effekte-07-12/` (1920×1080, 2560×1440, dazu Schalter „wenig“ und „aus“ bei 1920×1080)

Im Mockup sind echt: alle Figuren (`public/sprites/figuren/`), der Hieb-Bogen `fx_hieb.png`, der Klingenfunke
`fx_klingen.png`, der Sandboden. **Entwurf** sind alle Spritzer, Tropfen, Fontänen, Lachen, Funken, Splitter, Blätter und
Bausteine: mit Rechtecken gezeichnete Platzhalter. Die echten Effekte kommen von PixelLab.

## 1. Was die Arena heute zeigt

Nachgelesen in `arena-engine/` (nichts geändert):

| Heute vorhanden | Stelle |
|---|---|
| Schadenszahl über dem Ziel („−38“, bei Krit größer und rot) | `schwebe()`, gezeichnet in `70-01` |
| Hieb-Bogen in Teamfarbe, schwerer Schlag größer | `effekt({typ:"hieb"})` in `70-01`, Asset `fx_hieb.png` |
| Spur, Kuppel, Druckwelle, Strahl je Skill-Wirkung | `effektFuer()` in `70-01` |
| Treffer- und Tod-Animation der Figur | Sprite-Streifen `treffer-*`, `tod-*` |
| Ton und Banner nur beim großen Treffer | `nahschlag()` in `52-01` |
| Neutrale, zur Laufzeit getönte Effekt-Streifen (Funken, Spritzer, Konfetti) | `FX_BILD`, `fxQuelle()`, `zeichneFxBild()` in `70-01` |

Einen Trefferblitz an der Figur gibt es nicht. Einen Blut-Effekt gibt es nicht; die festen Blutflecken im TDM-Boden sind
Kulisse.

Ereignisse, die der Kampf-Motor kennt (`52-01-kampf-mechanik.js`, `51-01`):

| Ereignis im Motor | Heute |
|---|---|
| Treffer mit Schaden | `nahschlag()` und der Geschoss-Treffer, beide über `treffer()` |
| Großer Treffer | `grosserTreffer()`: Krit, oder mindestens 35 % der Lebenspunkte auf einen Schlag, oder der Schlag drückt das Ziel unter 15 % |
| Kritischer Treffer | **zurzeit fest aus** (`const crit=false`, „Krits kommen künftig aus dem Skill“) |
| Parade | **abgeschafft** (kein Parier-Wurf mehr, ein Nahschlag in Reichweite trifft immer) |
| Unverwundbar | `tg.invuln>0`, Schwebetext „unverwundbar“ |
| Schild | `z.schild` schluckt Schaden ganz oder teilweise, Schwebetext „Schild −n“ |
| Ausweichen | Ausweichrolle `u.dodge`; ein Geschoss, das nichts trifft, meldet „daneben“ |
| Tod | `schalteAus()` |

Folge für das Konzept: „Volltreffer“ ist heute der große Treffer. Kommen Krits später aus Skills zurück, fallen sie
automatisch in dieselbe Stufe, weil `grosserTreffer()` Krits schon mitzählt.

## 2. Welches Ereignis löst welchen Effekt aus

| Menge | Auslöser | Effekt |
|---|---|---|
| **nichts** | unverwundbar; Schild fängt den ganzen Schlag; Geschoss „daneben“; Ausweichrolle | kein Stoff. Bei Block der vorhandene Klingenfunke, beim Ausweichen nur der Hieb ins Leere |
| **wenig** | Treffer mit Schaden | Spritzer klein und 1 bis 2 Tropfen am Boden; ab 15 % der Lebenspunkte Spritzer mittel |
| **viel** | großer Treffer | Spritzer groß, Fontäne, mehrere Flecken am Boden |
| **Tod** | Ausschaltung | Lache unter der Figur, oder das eigene Ende der Figur (Abschnitt 4) |

Einzelheiten:

- **Richtung:** der Stoff fliegt vom Angreifer weg (Vektor Angreifer → Ziel), nicht zufällig.
- **Schild fängt nur einen Teil:** Stufe nach dem Schaden, der wirklich an den Lebenspunkten ankommt.
- **Flecken am Boden** bleiben etwa 8 Sekunden und blenden dann aus; die Lache bleibt bis zum Rundenende. Deckel: höchstens
  40 Flecken und 12 Lachen zugleich, die ältesten gehen zuerst (Mini-DM mit vielen Kämpfern).
- **Keine Zeitlupe, kein Anhalten** beim Volltreffer. Der Effekt läuft neben dem Spiel her.
- **Was zur Figur gehört, bleibt an der Figur** (blutiges Beil, Kaelthras Kadaver): das ist Aussehen, kein Effekt.

## 3. Woher die Farbe kommt

Der Effekt hat einen **Stoff**. Der Stoff bestimmt Farbe und Form.

| Stoff | Kreaturen (Chris) | Form | Farben im Mockup (dunkel / mittel / hell) |
|---|---|---|---|
| rot | Menschen, Elfen | Tropfen | `#5e0b12` `#b8161f` `#ff6a58` |
| grün | Aliens, Echsen | Tropfen | `#1c4a10` `#4fae22` `#b9f45c` |
| blau | Aqua | Tropfen | `#102e6c` `#2f7fe0` `#a6dcff` |
| schwarz-rot | Untote, Dämonen | Tropfen mit rotem Kern, dunkler Rauch | `#070304` `#2c060c` `#a3121c` |
| Öl und Funken | Konstrukte, Roboter | wenige Öltropfen, viele Funken, Rauch; Lache schillert | Öl `#050608` `#1e1b18` `#566a80`, Funken `#ff9d1e` `#ffd75a` `#fffbe0` |
| Steinsplitter | Golems | Splitter und Staub, keine Flüssigkeit; im Tod Trümmer statt Lache | `#33261e` `#7b5f49` `#c2a686` |
| gold | Göttliche | Tropfen mit Glanzlichtern; Lache leuchtet, Licht steigt auf | `#7c4a06` `#f0b52c` `#fff4b4` |

Die Farbwerte sind ein Vorschlag und werden mit den echten Streifen an der Arena abgestimmt.

### Reihenfolge der Zuordnung

1. **Überschreibung je Figur** (höchste Stufe)
2. **Unterklasse:** `Undead` → schwarz-rot, `Bot` → Öl und Funken
3. **Rasse** → Standard laut Tabelle unten
4. sonst rot

### Wo die Zuordnung liegt (Vorschlag)

- **Tabelle Rasse/Unterklasse → Stoff:** neue Datei `lib/battle/kreatur-stoff.ts`, reine Funktion `stoffFuer(spieler)`, mit Test.
- **Überschreibung je Figur:** neue Datei `data/figuren-stoff-overrides.json`, Schlüssel Spieler-ID, Wert Stoff (und bei
  Bedarf eigene Farben, z. B. die vier Bausteinfarben von Morphobrick).
- **Weg in die Arena:** `scripts/baue-arena-figuren.mjs` schreibt den Stoff je Spieler in die generierte Datei
  `public/mockups/battle-mode.figuren.js`. Diese Datei trägt heute schon reine Anzeige-Daten und gehört nicht zum
  Eingabe-Hash des Vorlaufs (der hasht nur `battle-mode.engine.js` und `battle-mode.rezepte.js`). Weil sie heute nur Spieler
  mit PixelLab-Figur kennt, bekommt sie eine zweite Tabelle für alle Spieler (Name → Stoff, ein Kürzel je Spieler).

### Standard je Rasse

Die Daten kennen zwanzig Rassen (`data/generated/oly-player-stats.json`, 2984 Spieler). Chris hat sieben Gruppen genannt; der
Rest ist mein Vorschlag und eine offene Frage.

| Rasse (Anzahl) | Stoff | Quelle |
|---|---|---|
| Human (995), Elf (213) | rot | Chris |
| Alien (132), Lizard (94) | grün | Chris |
| Aqua (104), Fish (1) | blau | Chris, Fish Vorschlag |
| Demon (343); Unterklasse Undead (162 Spieler, quer über alle Rassen) | schwarz-rot | Chris |
| Construct (334); Unterklasse Bot (169) | Öl und Funken | Chris |
| Divine (162) | gold | Chris |
| Golems | Steinsplitter | Chris. **Golem ist in den Daten weder Rasse noch Unterklasse**; fünf Spieler tragen „Golem“ im Namen (Rasse Construct). Zuordnung nur über die Überschreibung je Figur |
| Dwarf (101), Gnom (5), Tauren (47), Animal (204), Orc (109), Goblin (17), Dragon (48), Unknown (1) | rot | Vorschlag |
| Mutant (23) | grün | Vorschlag |
| Voidborn (19) | schwarz-rot | Vorschlag |
| Plant (32) | neuer Stoff „Blätter“ (Abschnitt 4) | Vorschlag |

## 4. Tod mit Charakter

Chris: „so kreatives gefällt mir sehr gut und gibt denen richtig charakter“. Das Mockup zeigt drei Enden, jeweils vier
Schritte aus der vorhandenen Tod-Animation der Figur:

| Ende | Figur | Was der Effekt dazulegt |
|---|---|---|
| **Welken** | Bluschel (Walddrache) | Blüten fliegen, Blätter werden gelb, dann braun, am Ende ein Laubhaufen. Kein Tropfen Blut; schon der Treffer wirft Blüten statt Spritzer |
| **Zerfällt in Bausteine** | Morphobrick | Steine platzen ab, bröckeln, liegen am Ende verstreut. Splitter in den vier Farben der Figur |
| **Funken und Öl** | Brobot (Roboter) | Funken sprühen, Öl tropft, Rauch, am Ende eine schillernde Öllache und ein letzter Funke |

Arbeitsteilung: **die Bewegung steckt in der Tod-Animation der Figur** (bestellt nach der Regel in `pixellab.md`), **der Effekt
legt die losen Teile dazu** (Blätter, Steine, Funken, Lache). So braucht ein kreatives Ende keine eigene Technik: es ist ein
Stoff wie jeder andere, per Überschreibung an der Figur.

Zwei zusätzliche Stoffe dafür: **Blätter** (Standard für Rasse Plant, per Überschreibung für Bluschel) und **Bausteine**
(nur per Überschreibung). Weitere Enden sind später ohne neuen Code möglich, solange sie aus den vorhandenen Streifen
bestehen (z. B. Mortadello: Knochen als Splitter in Beinweiß).

## 5. Effekt-Satz bei PixelLab

Bestellt wird jeder Effekt **einmal neutral in Graustufen** und im Spiel eingefärbt, wie heute schon `fx_funken`,
`fx_spritzer` und `fx_hieb`.

**Einfärben über drei Stufen statt Multiplizieren.** Das heutige `fxQuelle()` multipliziert eine Farbe auf das Grau. Für
schwarz-rot (dunkler Tropfen, roter Kern), Öl (schwarz mit bläulichem Glanz) und Gold (Bernstein bis fast weiß) reicht das
nicht. Vorschlag: der Grauwert wird auf die drei Farben des Stoffs abgebildet (dunkel / mittel / hell), einmal je Streifen
und Stoff auf einer Offscreen-Leinwand gerechnet und zwischengespeichert, genau wie der bestehende Tönungs-Cache.

| Nr. | Streifen | Inhalt | Weg | Gen. |
|---|---|---|---|---|
| 1 | Spritzer klein | kurzer Fächer, 6 bis 8 Tropfen, etwa 32 px | VFX lite | 1 |
| 2 | Spritzer mittel | Fächer, etwa 48 px | VFX lite | 1 |
| 3 | Spritzer groß | breiter Fächer mit Nachzug, etwa 64 px | VFX pro | 6 |
| 4 | Fontäne | Strahl im Bogen, pulsiert zweimal, etwa 64 px | VFX pro | 6 |
| 5 | Tropfen | einzelne Tropfen fallen und landen als Fleck | VFX lite | 1 |
| 6 | Lache | breitet sich von oben gesehen aus, letztes Bild bleibt liegen, etwa 96 px | VFX pro | 6 |
| 7 | Funken | kurzer Funkenstoß in alle Richtungen (der vorhandene `fx_funken` ist ein 1,2-s-Feuerwerk für Feiern und passt nicht) | VFX lite | 1 |
| 8 | Splitter | kantige Brocken fliegen und bleiben liegen | VFX pro | 6 |
| 9 | Glanzlichter | kleine Sterne blitzen auf (Gold) | VFX lite | 1 |
| 10 | Blätter | Blätter trudeln und landen | VFX lite | 1 |
| 11 | Bausteine | kleine Quader springen und bleiben liegen | VFX lite | 1 |
| 12 | Trümmerhaufen | Standbild, Geröll von oben | Bild | 1 |
| | **Summe im besten Fall** | | | **32** |

Rauch und Staub: vorhandener `fx_bodenstaub`, dunkel getönt, keine Bestellung.

Kosten nach `docs/design/pixellab-neuerungen-07-12.md`: VFX lite 1 Generation (bis 128 px), VFX pro 6, Änderung lite 1 / pro 4,
Abrechnung nach Angebot, bei Überschreitung höchstens das Doppelte.

**Schätzung: 32 Generationen im besten Fall, Rahmen 60, Obergrenze 80.** Der Rahmen enthält die Stilprobe (Spritzer mittel
einmal lite und einmal pro im Vergleich, wie beim Hieb-Bogen) und Nachbesserungen für etwa jeden zweiten Streifen. Das sind
höchstens 1,6 % der 5000 Generationen im Dezember. Effekte sind laut `pixellab.md` frei bestellbar; Bestellregeln wie
immer (Kosten schätzen, `/balance`, ein POST je Bild, `flock`, Stilprobe zuerst, `quellen.json`).

Nicht in dieser Schätzung: die Nachbestellung von Figuren-Animationen mit eingebackenem Blut (Abschnitt 9).

## 6. Wertung unberührt

Der Effekt ist reine Anzeige. Zusagen für den Bau:

- **Eigener Zufall.** Streuung, Winkel und Größe kommen aus einem eigenen Generator im Effekt-Modul, gespeist aus
  Effekt-Nummer und Position. `rr()` (der Zufall der Wertung, `51-01`) wird nie aufgerufen; die Zahl der `rr()`-Aufrufe je
  Spiel bleibt gleich (Zählprüfung laut `arena-engine/CLAUDE.md`).
- **Nur melden, nichts zurückgeben.** Die Mechanik ruft an drei Stellen eine Meldefunktion auf (Treffer, Geschoss-Treffer,
  Ausschaltung). Sie liest Angreifer, Ziel, Schaden und schreibt in eine eigene Liste, wie heute `effekt()`. Im stummen Lauf
  (`stumm`, Vorlauf und Messung) tut sie nichts.
- **Keine neuen Felder an Kämpfer- oder Läuferobjekten.** Was sich der Effekt je Figur merken muss (Stoff, letzte
  Trefferrichtung, Lache), liegt in einer `WeakMap`; Flecken und fliegende Teile in modulweiten Arrays.
- **Fingerabdruck:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` muss ohne
  Änderung der Soll-Datei grün sein; rho ohne Cache bytegleich.
- Der Eingabe-Hash des Vorlaufs bewegt sich wie bei jeder Byte-Änderung an der Engine. Das ist bekannt und kein
  Wertungsbefund.

## 7. Schalter für die Blutmenge

Vorschlag: drei Stufen, **je Zuschauer**, Standard „voll“.

| Stufe | Wirkung |
|---|---|
| voll | alles wie im Mockup |
| wenig | Volltreffer sieht aus wie ein Treffer, keine Fontäne, Lache halb so groß, Flecken verschwinden schneller |
| aus | nichts Nasses, keine Lache. Trockenes (Funken, Splitter, Blätter, Bausteine) bleibt in kleiner Menge; Hieb und Schadenszahl wie heute |

- Das ist **keine Spielregel**, sondern eine Anzeige-Einstellung. Sie gehört deshalb nicht als Stempel in den Spielstand,
  sondern zum Manager (Mehrspieler: Chris, Franky und Ramona stellen jeder für sich ein), Platz auf der Seite
  Einstellungen und als Knopf im Arena-HUD.
- Tod-Animationen, die noch eingebackenes Blut haben, kann der Schalter nicht abstellen. „Aus“ wird erst nach der
  QS-Runde wirklich blutfrei.

## 8. Grober Bauplan

Stufe 1: Kampf-Chassis (TDM, Mini-DM, Battlefield).

| Schritt | Wo | Aufwand |
|---|---|---|
| Effekt-Satz bestellen, Stilprobe, Streifen bauen | PixelLab, `scripts/baue-fx-streifen.py`, `public/sprites/arena/`, `quellen.json` | 0,5 Tage (Fable) |
| Stoff-Tabelle, Überschreibungen, Generator | `lib/battle/kreatur-stoff.ts`, `data/figuren-stoff-overrides.json`, `scripts/baue-arena-figuren.mjs`, Test | 0,5 Tage (Sonnet) |
| Effekt-Schicht: Streifen-Einträge, Drei-Stufen-Tönung, fliegende Teile, Flecken, Lache, eigener Zufall, Schalter | `arena-engine/70-01-ui-effekte-zeit-livestand.js` (Kern) | 1 Tag (Sonnet) |
| Asset-Liste und Bodenschicht (Flecken über dem Boden, unter den Figuren) | `arena-engine/61-01-kern-boden-kulisse-ton.js` (Kern) | in Schritt 3 |
| Drei Meldestellen: `nahschlag()`, Geschoss-Treffer, `schalteAus()` | `arena-engine/52-01-kampf-mechanik.js` (Kampf) | 0,25 Tage (Sonnet) |
| Einstellung je Manager, Knopf im HUD | Seite Einstellungen, Arena-HUD | 0,5 Tage (Sonnet) |
| Abnahme: Fingerabdruck, `rr()`-Zählung, Bildfolgen aus der echten App bei 1920×1080 und 2560×1440 am echten Spielstand, Abgleich mit dem Mockup, unabhängiges Review (Kern-Module treffen alle Disziplinen) | | 0,75 Tage (Opus) |
| **Stufe 1 gesamt** | | **etwa 3,5 Agententage** |

Danach `node scripts/engine-zusammensetzen.mjs`, Modul und Gesamtdatei committen.

Stufe 2, nur wenn gewünscht: **Breaking** (Folter; `43-01`, `44-03`) und **Fechten** (Treffer-Treppe; `44-06`), etwa
1,5 Agententage. Die übrigen Disziplinen (Feldspiele, Bahn, übrige Bühne) bekommen nach diesem Vorschlag kein Blut.

## 9. Figuren mit eingebackenem Blut

Darum kümmert sich parallel die QS-Runde (`docs/design/blut-qs-07-12.md`). Was dieses Konzept dafür festhält:

- Beim Zusammenstellen des Mockups habe ich 14 Figuren angesehen. Vier davon haben Blut in der Treffer-Animation (Tremble,
  Faith, Waechterbot, Kaelthra), zwei davon zusätzlich im Tod (Waechterbot: rotes Blut an einem Roboter; Kaelthra). Das ist
  eine Stichprobe, keine Zählung.
- Das Mockup zeigt deshalb nur blutfreie Bilder (Stand, frühe Treffer-Bilder, letztes Tod-Bild) und lässt Waechterbot und
  Kaelthra weg.
- **Reihenfolge:** der Effekt kann vor der QS live gehen. Figuren mit eingebackenem Blut bluten dann vorübergehend doppelt
  (rot aus der Animation, Kreaturfarbe aus dem Effekt). Wer das nicht will, wartet mit dem Einschalten auf die QS.
- **Tod-Animationen:** Blut im Tod bleibt laut Regel erlaubt, in der Farbe der Kreatur. Mit dem Effekt gibt es dann zwei
  Quellen. Vorschlag: neue Tod-Animationen ohne Lache bestellen und die Lache dem Effekt überlassen (einfärbbar,
  abschaltbar); bestehende richtige Tode bleiben.

## 10. Offene Fragen an Chris

1. **Rassen ohne Vorgabe:** Orc, Goblin, Dwarf, Gnom, Tauren, Animal, Dragon rot; Mutant grün; Voidborn schwarz-rot;
   Plant „Blätter“. Passt das, oder sollen z. B. Orks grün bluten?
2. **Golems** gibt es in den Daten nicht als Rasse oder Unterklasse. Reicht die Zuordnung je Figur (fünf Spieler mit
   „Golem“ im Namen), oder sollen weitere Konstrukte Splitter bekommen?
3. **Schalter:** gewünscht? Wenn ja: je Zuschauer mit Standard „voll“, und bleibt bei „aus“ das Trockene (Funken, Splitter,
   Blätter) sichtbar?
4. **Wo überall:** nur die drei Kampf-Disziplinen, oder auch Breaking und Fechten?
5. **Tod-Animationen:** Lache künftig nur noch aus dem Effekt, oder weiter in die Animation?
6. **Reihenfolge:** Effekt sofort einschalten oder erst nach der QS-Runde?
