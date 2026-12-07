# PixelLab-Kulissen 07.12., zweite Runde: I-Spy (Hallen) und Breaking (Folterkeller, Runde 2)

Freigabe Chris, 07.12.: „du bekommst hiermit schon mal die freigabe die assets hintergründe etc zu bauen die du noch offen hattest“.
Abgearbeitet sind die zwei letzten Kulissen-Posten aus `docs/design/offene-punkte-backlog.md` (I-Spy, zweite Halle; Breaking, Runde 2).
Deckel dieses Auftrags: 300 Generationen, **verbraucht 120**. Keine Figuren, keine Animationen. Reine Anzeige: die Wertung ist unberührt (Abschnitt 6).
Breaking ist Folter (Schmerz zufügen, aushalten, wechseln, bis einer aufgibt), nicht Breakdance.

## 1. Bestandsaufnahme (Stand main, 07.12.)

Aufnahmen der Motor-Seite (`scripts/screenshot-kulissen-ispy-breaking-07-12.mjs`, dieselbe Engine-Datei wie im Spiel, k = 6, Saat 1, Leinwand in der Pixeldichte der App bei 1920):
`kulissen-ispy-breaking-07-12/vorher-*.jpg`.

**I-Spy.** Seit dem 01.12. spielt jedes Match zwei Hallen zu je 22 Zügen; die zweite Halle zeigt die nächste Kulisse der Liste (`ispyHalleWechseln`).
Vorhanden waren vier PixelLab-Hallen vom 17.11. (Ruinengarten, Aztekentempel, Lost Place, Horror).

- Die Frage aus dem Backlog („reichen die vorhandenen Hallen oder braucht es eine eigene zweite Halle?“): **eine eigens gebaute zweite Halle ist nicht nötig.** Kein Match zeigt
  zweimal dieselbe Halle (`vorher-i-spy-1920-090s.jpg` Aztekentempel → `vorher-i-spy-1920-200s.jpg` Lost Place), alle vier sind PixelLab im selben Stil.
- Was fehlte, ist Abwechslung über die Saison: mit vier Hallen und der festen Folge „nächste der Liste“ gibt es nur vier Paare, und drei der vier Hallen sind
  grün-grau (Ruine, Tempel, Fabrik). Keine Halle passt zum Thema der Disziplin (Fallakte, Aktenschrank, Schreibtisch, Verhörstuhl).
- Bestellt deshalb **zwei weitere Hallen** mit eigener Farbe und Spionage-Thema: Geheimarchiv (warmes Holz, roter Läufer) und Nachtmuseum (blau-weißer Marmor, Mondlicht).
  Sechs Hallen ergeben sechs Paare; die neuen stehen am Ende der Liste (Horror → Archiv → Museum → Ruinengarten).

**Breaking.** Zwei Befunde, die über „Requisiten für Runde 2“ hinausgehen:

- Die zwei Hintergründe (`brutal.jpg`, `standard.jpg`) waren **keine PixelLab-Bilder**, sondern Zuschnitte der alten Szenen (`public/szenen/breaking/`, grobe Pixel, Publikum als Schattenriss);
  der Motor nennt sie selbst „Folterkeller-Platzhalter, die PixelLab-Arena kommt separat“. Das widerspricht „nur noch PixelLab-Assets“.
- Der Ring des Tag-Team-Formats war leer: zwei Figuren, zwei Pfosten aus dem Hintergrund, sonst nur Tafeln (`vorher-breaking-1920-080s.jpg`). Runde 2 sah genauso aus wie Runde 1
  (`vorher-breaking-1920-190s.jpg`), obwohl die Tafel „die Geräte werden härter“ ansagt.
- Die zehn Folter-Geräte lagen seit dem 24.11. als PixelLab-Bilder im Repo (`public/sprites/arena/breaking/folter-*.png`) und waren **nie verdrahtet**; Plakette und Tisch zeichneten Strichfiguren aus Code.

## 2. Vorschlag und Kostenschätzung (vor der Bestellung)

| Posten | Endpunkt | Stück | geschätzt | Reserve für Fehlgriffe |
|---|---|---:|---:|---:|
| I-Spy: Hallen Geheimarchiv, Nachtmuseum (792×300) | generate-image-v2 | 2 | 50 | 25 |
| Breaking: Folterkeller Runde 1 und Runde 2 (792×300, Seitenansicht; Runde 2 mit Runde 1 als Stilbild) | generate-image-v2 | 2 | 50 | 25 |
| Breaking: härtere Fassung der zehn Geräte für Runde 2 (64×64) | pixflux | 10 | 10 | 3 |
| Breaking: Requisiten am Ring (Runde 1: Eimer, Holzbank; Runde 2: Glutbecken, Streckbank, Eiserne Jungfrau, Stachelstuhl, Käfig, Richtblock, Blutlache, Ketten) | pixflux | 10 | 10 | 3 |
| **Summe** | | 24 | **120** | 56 (höchstens 176 von 300) |

Baukasten statt Einzelbild (gelernt aus der Climbing-Runde): der Keller trägt nur Wand, Galerie und Boden; alles, was im Ring steht, ist ein eigenes Bild, damit es zwischen den
Spielerkarten der App Platz findet, hinter den Figuren liegt und die Glut flackern kann. Für Runde 2 wird derselbe Keller eskaliert, nicht ein anderer Ort gezeigt: der Kampf zieht nicht um, er wird härter.
Ein eigenes Mockup gab es nicht: das Layout des Tag-Team-Schirms (`public/mockups/breaking-tagteam-22-11.html`) bleibt unverändert, die Requisiten füllen nur die zwei leeren Zonen neben den Aktiven.

## 3. Bestellungen und Kosten

`/balance` zu Beginn der Sitzung 4175,41; vor dem ersten Auftrag 4166,41 (ein zweiter Agent hat parallel bestellt, es zählt deshalb `usage.generations`); nach dem letzten Auftrag 4046,41.
Jeder Auftrag ging als genau ein POST hinaus, alle unter `flock /tmp/pixellab-bestell.lock`; das Skript schreibt den Protokolleintrag vor dem POST und überspringt jeden Namen, der schon im
Protokoll steht. Prompt, Saat, Job und Guthaben je Auftrag: `data/generated/pixellab-kulissen-ispy-breaking-07-12/protokoll.json`.

| Auftrag | Endpunkt | Größe | erwartet | gemessen | Ergebnis |
|---|---|---|---:|---:|---|
| `folter2_saege` | pixflux | 64×64 | 1 | 1 | Treffer (Stilprobe) |
| `ring_glutbecken` | pixflux | 64×80 | 1 | 1 | Treffer (Stilprobe); Flammen statt Glut |
| `ring_jungfrau` | pixflux | 64×104 | 1 | 1 | Treffer (Stilprobe) |
| `breaking_keller_r1` | generate-image-v2 | 792×300 | 25 | 25 | Treffer (Stilprobe): Steinwand mit Ketten, Ringen, vier Fackeln, Holzgalerie mit Publikum, Sandboden im unteren Drittel |
| `ispy_halle_archiv` | generate-image-v2 | 792×300 | 25 | 25 | Treffer (Stilprobe); 19 px Rand in Leerfarbe links und rechts, im Zuschnitt entfernt |
| `ispy_halle_museum` | generate-image-v2 | 792×300 | 25 | 25 | Treffer |
| `breaking_keller_r2` | generate-image-v2 | 792×300 | 25 | 25 | Treffer: derselbe Keller mit drei Schmiedefeuern, Blut an Wand und Boden, Käfigen, Publikum mit Fackeln |
| `folter2_strick`, `_rute`, `_peitsche`, `_daumenschraube`, `_zange`, `_brandeisen`, `_nagelkeule`, `_vorschlaghammer` | pixflux | 64×64 | 8 | 8 | Treffer |
| `folter2_keil` | pixflux | 64×64 | 1 | 1 | Treffer mit Abstrich: ein gezahntes Spaltbeil statt Keil mit Schlegel |
| `ring_eimer`, `ring_stachelstuhl`, `ring_kaefig`, `ring_ketten`, `ring_streckbank` | pixflux | 48×48 bis 128×80 | 5 | 5 | Treffer |
| `ring_bock` | pixflux | 96×64 | 1 | 1 | Treffer mit Abstrich: Moosfleck unter der Bank, im Zuschnitt auf Sandton gefärbt |
| `ring_richtblock` | pixflux | 80×64 | 1 | 1 | Treffer, aber nicht eingebaut: im Ring ist neben Jungfrau und Glutbecken kein Platz (Rohbild liegt bereit) |
| `ring_blutlache` | pixflux | 96×32 | 1 | 1 | verworfen: kam als dunkel gerahmte Grube; das Blut trägt der Keller der Runde 2 selbst |
| **Summe** | | | **120** | **120** | 24 Aufträge, 23 Treffer (2 mit Abstrich, 1 nicht eingebaut), 1 verworfen (1 Gen.); keine Nachbestellung |

Kontaktbögen der Rohbilder: `kulissen-ispy-breaking-07-12/kontaktbogen-hallen-keller.png` (1-fach), `kontaktbogen-breaking-geraete-r2.png` (3-fach), `kontaktbogen-breaking-ring.png` (2-fach).

Gelernt: (1) Ein Stilbild mit Aufbau zieht den Aufbau mit; für „derselbe Raum, eskaliert“ ist genau das der Weg (Runde 2 liegt Stein auf Stein über Runde 1).
(2) `generate-image-v2` lässt bei manchen Breitformaten weiter einen Rand in der Leerfarbe (176,175,177) stehen. (3) pixflux liefert Requisiten in Seitenansicht verlässlich, flache Bodenflecken nicht.

## 4. Einbau

**I-Spy (nur Daten, kein Motor-Modul angefasst).** `public/sprites/kulissen/i-spy/archiv.jpg`, `museum.jpg` (1240×470, wie die vier alten: ganzzahlig hoch, dann weich auf die Leinwand),
eingetragen in `public/mockups/battle-mode.kulissen.js`, `data/generated/arena-kulissen-namen.json`, `lib/foundation/discipline-scenes.ts` und der alten Bau-Kette
(`scripts/baue-kulisse-buehnen.py`, Rohbilder unter `data/generated/pixellab-requisiten/roh/ispy_halle_*.png`). Die Wahl je Spiel bleibt `kulisseWaehlen` (Hash über Disziplin, Saat, Teams, Spieltag),
die zweite Halle bleibt „die nächste der Liste“. I-Spy hat kein Kulissen-Profil (nur Tennis hat eines): die Halle ist reine Anzeige.
PR #2004 (I-Spy-Motor, `42-01`, `40-10`) wurde während dieser Runde gemergt; main ist hineingemergt, der Hallenwechsel auf dem neuen Motor nachgesehen (Aztekentempel → Lost Place, Saat 3). Diese Runde berührt keines der I-Spy-Module.

**Breaking (Module `40-01`, `43-01`, `44-03`, alle EIGEN).**

| Teil | Einbau |
|---|---|
| Folterkeller | eine Kulissen-Variante `keller` ersetzt `brutal` und `standard` (Dateien entfernt, alte Herkunft steht in `quellen.json` unter `vorher`). |
| Keller Runde 2 | `breakingKulisseNachRunde()` schaltet das Kulissenbild auf `keller-runde2.jpg`, sobald der gezeigte Kampf Runde 2 ist (`gauntletAnzeigeRunde`), in beiden Formaten (Tag-Team Runde 2, Gauntlet Kette 2). Abgeleitet je Bild, kein eigener Zustand: Neustart und Wiederholung stimmen von selbst. |
| Geräte | Plakette über dem Ring (Tag-Team) und Tisch der Folterbank (Gauntlet) zeigen die PixelLab-Geräte statt der Strichfassung; in Runde 2 die härtere Fassung (`folter2-*.png`: Stacheldraht, Blut, Glut, Totenkopf-Brandeisen). Das Gerät in der Faust des Peinigers (Gauntlet) bleibt die Strichfassung, weil es im Griff mitdreht. |
| Ring, Runde 1 | Holzbank mit Stricken und Wassereimer links und rechts der Aktiven. |
| Ring, Runde 2 | links Ketten mit Fleischerhaken, Eiserne Jungfrau, Glutbecken mit flackerndem Lichtschein; rechts Streckbank, Stachelstuhl, hängender Käfig mit Skelett. |

Die Requisiten liegen unter Kopf und Bank und hinter den Figuren, in der Pixelgröße der Figuren (1,55-fach), und rücken mit dem Seitenrand der Spielerkarten der App (`SEITEN_RAND_L/R`) nach innen.
Fehlt ein Bild, bleibt je Teil die alte Zeichnung. Geladen werden die Bilder beim ersten Breaking-Bild (`breakingBilderLaden`), nichts kommt zur Laufzeit von PixelLab.

## 5. Sichtprüfung

Motor-Seite, Leinwand in der Pixeldichte der App bei 1920 und 2560, k = 6, Saat 1 (`kulissen-ispy-breaking-07-12/<name>-<breite>-<s>s.jpg`, jede Aufnahme selbst angesehen):

| Bild | zeigt | vorher |
|---|---|---|
| `breaking-*-040s` | Tag-Team Runde 1: Keller, Holzbank, Eimer, Plakette mit PixelLab-Gerät | `vorher-breaking-1920-080s.jpg` |
| `breaking-*-190s` | Tag-Team Runde 2: Keller eskaliert, Jungfrau, Glutbecken, Streckbank, Stachelstuhl, Käfig, härteres Gerät | `vorher-breaking-1920-190s.jpg` |
| `gauntlet-*-150s` | Gauntlet Kette 2: Keller Runde 2, Geräte als Bilder auf dem Tisch | `vorher-gauntlet-1920-150s.jpg` |
| `i-spy-archiv-*`, `i-spy-museum-*` | die zwei neuen Hallen im Spiel (Kulisse angeheftet) | `vorher-i-spy-1920-090s.jpg`, `-200s.jpg` |

Korrekturschleife: (1) Ketten und Käfig lagen über den Bank-Karten; die Requisiten werden jetzt vor Kopf und Bank gezeichnet. (2) Das Glutbecken ragte in die linke Figur, der Richtblock stand
eingeklemmt zwischen Jungfrau und Glutbecken: Zonen enger (bis 344 bzw. ab 892 von 1240), Richtblock herausgenommen. (3) Moosfleck der Holzbank gefärbt.

**Abgleich in der echten App.** Prod-Build (`env -u NODE_OPTIONS OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run build`) und Prod-Server auf einer Kopie des Live-Abbilds vom
07.12. 11:50 (`live-save`, Spiegel frisch), Build und Aufnahmen unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout …`, kein Dev-Server, kein Escape.
`scripts/kulissen-ispy-breaking-app-aufnahmen-07-12.mjs` legt die Disziplin auf den anstehenden Spieltag der Kopie, öffnet die Arena und nimmt bei Tempo 2× alle 12 s die ganze Seite auf, bis zum Endstand.

| Lauf | Spielstand | Bilder | Leinwand | im Fenster | Seitenscroll | Karten über der Leinwand | Seitenfehler |
|---|---|---:|---|---|---|---:|---:|
| Breaking 1920×1080 | Testspiel, Nunchuck Ninjas, k = 5, zwei Runden | 8 | 1899×720 | ja | nein | 7,1 % | 0 |
| Breaking 2560×1440 | Testspiel | 8 | 2560×970 | ja | nein | 6,8 % | 0 |
| I-Spy 1920×1080 | Testspiel, k = 3, zwei Hallen | 7 | 1899×720 | ja | nein | 8,0 % | 0 |
| I-Spy 2560×1440 | Testspiel | 7 | 2560×970 | ja | nein | 7,6 % | 0 |
| Breaking 1920×1080 | **Chris' laufende Saison** (`new-game-1795114260527-nzr0z9`, Death Peaches, Saison 2 Spieltag 2), k = 6 | 7 | 1899×720 | ja | nein | 9,4 % | 0 |
| I-Spy 1920×1080 | Chris' laufende Saison, k = 3 | 5 | 1899×720 | ja | nein | 8,0 % | 0 |

Gesehen (Bilder `app/app-<disziplin>-<breite>-<s>s.jpg`, Maße `app/messung.jsonl`):

- **Breaking, Runde 1** (`app-breaking-*-016s`, `app-chris-breaking-1920-028s`): Keller, Holzbänke und Eimer links und rechts, Plakette mit dem PixelLab-Gerät. Kopf und Bank liegen wie bisher zwischen den Spielerkarten.
- **Breaking, Runde 2** (`app-breaking-*-064s`): eskalierter Keller, Ketten und Jungfrau links, Glutbecken neben dem linken Aktiven, Streckbank, Stachelstuhl und Käfig rechts; die hängenden Teile beginnen unter dem Kartenstapel,
  nichts liegt über einer Tafel, das WECHSEL-Fenster steht frei in der Mitte.
- **I-Spy** (`app-i-spy-*-028s` Halle 1 Horror → `-052s` Halle 2 Geheimarchiv; `app-chris-i-spy-1920-028s` Geheimarchiv als Death Peaches): die neuen Hallen kommen über die bestehende Wahl ins Spiel,
  Fundort-Schilder, Namen und Zug-Uhr sind lesbar, der Zug-Streifen unten liegt frei.
- **Korrektur aus der App:** die Spielerkarten decken die Leinwand nur oben. Zuerst blieben die Requisiten zwischen den Karten (wie Kopf und Bank) und standen übereinander; jetzt nutzen sie die volle Breite,
  wenn der Kartenstapel über dem Ring endet (`SEITEN_UNTEN_L/R` bis 170), sonst bleiben sie zwischen den Karten.
- **Chris' laufende Saison zeigt Runde 2 und die zweite Halle noch nicht:** sie trägt die Dauer-Regel von vor dem 01.12. (ein Kampf, eine Halle mit 32 Zügen; `neu2` greift ab dem nächsten Saisonwechsel). Keller, Geräte,
  Runde-1-Requisiten und die neuen Hallen sind dort sofort zu sehen, die Eskalation erst ab Saison 3. Breaking und I-Spy stehen in seiner Saison auf Spieltag 4 bzw. 6; für die Aufnahme lag die Disziplin auf der Kopie auf Spieltag 2.
- **Vorher in der App:** I-Spy `app/vorher-app-i-spy-*.jpg` (derselbe Build, `public/` auf dem Stand von main: Halle 2 war Lost Place). Für Breaking gibt es auf diesem Weg kein gültiges Vorher-Bild (der Build kennt nur noch die
  Variante `keller`, deren Bild im alten `public/` fehlt, die App fällt dann auf die Bühne ohne Kulisse zurück); Vorher-Stand in der App: `docs/design/dauer-breaking-ispy-01-12/app-breaking-*.jpg` (05.12.), auf der Motor-Seite `vorher-breaking-*.jpg`.
- **Endstand vorher = nachher** (`app/endstand-nachher-vorher.png`, dieselbe Begegnung, derselbe Vorlauf): I-Spy 2495 : 2469, Breaking 0 : 10 in beiden Ständen.

Bekannt und nicht geändert: das Schachbrett des Nachtmuseums bleibt unruhiger als die anderen Böden (Abdunklung 0,26 statt 0,10); in der App hat es in diesen Läufen keine Begegnung gezogen, belegt ist es auf der Motor-Seite.
Das Glutbecken steht dicht am linken Aktiven; große Figuren überdecken seinen Rand.

## 6. Wertung, Tests

- `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: **Fingerabdruck gleich Soll**, vor dem Merge von main (GESAMT `4d715e0e0437`) und danach (GESAMT `12e97513cf76`, Soll aus PR #2004).
- Geändert sind nur `40-01`, `43-01`, `44-03` (Breaking, EIGEN); `node scripts/engine-zusammensetzen.mjs --pruefen` sauber. Kein `rr()`, neue Daten in modulweiten Tabellen, nichts an Spieler- oder Zugobjekten.
- Vitest (`--pool=forks --maxWorkers=2`): `engine-module-konsistent`, `arena-kulissen`, `arena-kulisse`, `arena-kulisse-bit-identisch`, `discipline-scenes`,
  `discipline-scenes-schauplaetze-staffel2`, `einsatzliste-kulisse-bild`, `dauer-breaking-ispy-01-12`, `ispy-rho-sym-07-12`, `arena-sonden-schluessel`, `breaking-anker-je-format`, `breaking-format`,
  `breaking-tagteam-regel`, `breaking-waffen-aufstellung`, `claude-md-groesse` grün (195 Tests). `tests/arena-kulissen.test.ts` ist nachgezogen (Breaking: genau die Variante `keller` plus Bild der Runde 2; I-Spy: sechs Hallen).
  `arena-kulisse-motor` ist hier nicht gelaufen (braucht Chromium unter `/opt/pw-browsers/chromium-1194`, das es auf dieser Maschine nicht gibt; wie in der Runde davor).
- Endstand in der App vorher = nachher (Abschnitt 5).

## 7. Dateien

- Bestellen: `scripts/pixellab-kulissen-ispy-breaking-07-12.py` (ein POST je Auftrag, Protokoll vor dem POST). Zuschnitt, Ablage, Herkunft: `scripts/baue-kulissen-ispy-breaking-07-12.py` (ohne Netz).
- Aufnahmen: `scripts/screenshot-kulissen-ispy-breaking-07-12.mjs` (Motor-Seite), `scripts/kulissen-ispy-breaking-app-aufnahmen-07-12.mjs` (echte App).
- Rohbilder und Protokoll: `data/generated/pixellab-kulissen-ispy-breaking-07-12/`.
- Kulissen: `public/sprites/kulissen/i-spy/archiv.jpg`, `museum.jpg`; `public/sprites/kulissen/breaking/keller.jpg`, `keller-runde2.jpg`.
- Requisiten: `public/sprites/arena/breaking/folter2-*.png` (10), `ring-*.png` (8).
- Herkunft: `public/sprites/kulissen/quellen.json`, `public/sprites/arena/breaking/quellen.json`.

## 8. Offen

- **Runde 2 in Chris' laufender Saison:** greift erst mit der Dauer-Regel `neu2` ab dem nächsten Saisonwechsel (Abschnitt 5); bis dahin sieht er Keller, Geräte und Runde-1-Requisiten.
- **Zweite Halle fest „die nächste der Liste“:** mit sechs Hallen sechs feste Paare. Eine freie Wahl der zweiten Halle (jede andere, aus der Saat) wäre eine kleine Änderung in `42-01` (`ispyHalleWechseln`), reine Anzeige; nicht gemacht.
- **Nachtmuseum:** Lesbarkeit auf dem Schachbrett im Spiel beobachten; wenn es stört, Abdunklung weiter anheben oder die Halle neu bestellen (25 Gen.) mit ruhigerem Boden.
- **Gerät in der Faust (Gauntlet)** bleibt die Strichfassung; ein mitdrehendes Bild bräuchte je Gerät eine Fassung in Griffrichtung (10 Gen.), nur für das Rückweg-Format.
- **Richtblock** liegt als Rohbild bereit (`roh/ring_richtblock.png`), nicht eingebaut.
- `public/szenen/breaking/` (alte Szenen) bleibt als Quelle der Werkzeug-Tests liegen; im Spiel wird nichts mehr daraus gezeigt.
