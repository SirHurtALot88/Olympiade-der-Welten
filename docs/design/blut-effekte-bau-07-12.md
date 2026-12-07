# Blut- und Treffer-Effekte: Bau Stufe 1 (07.12.)

Auftrag: Chris am 07.12. zum Mockup `public/mockups/blut-effekte-07-12.html` (PR #2017): „mockup ist gut! achtung golems gibts
auch als eisen lava golems etc! bitte wie im mockup umsetzen“. Bauvorlage: `docs/design/blut-effekte-konzept-07-12.md`.
Regel dazu: `docs/regeln/pixellab.md`, Abschnitt „Blut“ (PR #2015).

**Umfang Stufe 1:** TDM, Mini-DM, Battlefield. Breaking und Fechten noch nicht.

## Was gebaut ist

| Teil | Wo |
|---|---|
| Stoff je Kreatur (Rasse, Unterklasse, Überschreibung) und Ereignis -> Menge, Schalterlogik, QS-Sperre | `lib/battle/kreatur-stoff.ts` |
| Überschreibung je Figur (149 Spieler: Golems nach Material, Sonderfiguren) | `data/figuren-stoff-overrides.json` |
| Transport in die Arena (`window.__ARENA_STOFFE`, nicht im Eingabe-Hash) | `scripts/baue-arena-figuren.mjs` -> `public/mockups/battle-mode.figuren.js` |
| Effekt-Schicht: Streifen, Drei-Stufen-Tönung, fliegende Teile, Flecken, Lachen, eigener Zufall, Schalter, Sonde | `arena-engine/70-01-ui-effekte-zeit-livestand.js` (Kern) |
| Meldestellen Nahschlag, Geschoss, Ausschaltung | `arena-engine/52-01-kampf-mechanik.js` |
| Meldestellen Replay TDM (Treffer, K.o., neues Gefecht leert) | `arena-engine/82-02-tdm-best-of-3-verdrahtung.js` |
| Meldestellen Replay Battlefield (Treffer, K.o.) | `arena-engine/82-03-battlefield-replay.js` |
| Mini-DM-Bühne: eigene Schicht, Meldung je Takt, Runde leert | `arena-engine/80-01-minidm-leinwand.js` |
| Neues Spiel leert | `arena-engine/80-02-kern-reset-steuerung-serie.js` |
| Sonde `window.__arena.blutProbe` | `arena-engine/90-03-sonden-export-bootstrap.js`, `tests/fixtures/arena-sonden-schluessel.json` |
| Schalter Blutmenge in der Bedienleiste und in der Mini-DM-Leiste | `public/mockups/battle-mode.html`, `battle-mode.css`, `app/foundation/battle-arena/arena-hud-erlebnis.css` |
| 15 Effekt-Streifen (PixelLab VFX, neutral grau) | `public/sprites/arena/fx_blut_*.png`, `quellen.json`; Bau `scripts/baue-blut-streifen.py` |
| Tests | `tests/blut-effekte.test.ts` (neu) |
| Aufnahmen | `scripts/blut-effekte-app-aufnahmen-07-12.mjs`, `scripts/blut-effekte-ausschnitte.py`, Ablage `docs/design/blut-effekte-bau-07-12/` |

Engine nach `node scripts/engine-zusammensetzen.mjs` zusammengesetzt, `--pruefen` sauber.

## Stoffe

| Wer | Stoff | Farben (dunkel / mittel / hell) |
|---|---|---|
| Menschen, Elfen, Orks, Goblins, Zwerge, Gnome, Tauren, Tiere, Drachen, Unknown | rot | `#5e0b12` `#b8161f` `#ff6a58` |
| Aliens, Echsen, Mutanten | grün | `#1c4a10` `#4fae22` `#b9f45c` |
| Aqua (und Fish) | blau | `#102e6c` `#2f7fe0` `#a6dcff` |
| Unterklasse Undead, Dämonen, Voidborn | schwarz-rot (+ dunkler Rauch) | `#070304` `#2c060c` `#a3121c` |
| Konstrukte, Unterklasse Bot | Öl und Funken | Öl `#050608` `#1e1b18` `#566a80`, Funken `#ff9d1e` `#ffd75a` `#fffbe0` |
| Pflanzen | Blätter (Tod: Welken, Laubhaufen) | `#2d5a1a` `#5f9e2f` `#b8e07a`, welk `#6a3a14` `#b0702a` `#e6d36a` |
| Göttliche | gold (+ Glanzlichter) | `#7c4a06` `#f0b52c` `#fff4b4` |
| Golem Stein | Steinsplitter, Tod Trümmerhaufen | `#33261e` `#7b5f49` `#c2a686` |
| Golem Eisen/Metall | Metallsplitter und Funken, **kein Öl** | `#24282e` `#7d8794` `#e3e9f0` |
| Golem Lava | Glut und Magma (leuchtend), Tod: erkaltende Lava (glühende Lache wird in 3 s zur dunklen Kruste) | `#7a1606` `#ff5a14` `#ffe27a`, kalt `#1c1412` `#3e2a22` `#7a3a1c` |
| Golem Eis | Eissplitter | `#1c4a6e` `#7cc4ec` `#f2fbff` |
| Golem Kristall | Kristallsplitter | `#3a1a6e` `#9a62e0` `#f0d8ff` |
| Morphobrick, Brickvania, King Mondo | Bausteine in den Farben der Figur | je Figur in der Überschreibung |

Reihenfolge: Überschreibung je Figur > Unterklasse (Undead vor Bot) > Rasse > rot.

**Überschreibungen (Sichtung aller 334 Konstrukte und 32 Pflanzen an den Porträts, 07.12.):** 149 Einträge. Alle fünf Spieler
mit „Golem“ im Namen haben ein Material (Lava Golem: Lava; Iron Golem, War Golem, Rustfire Golem: Metall; Stone Golem: Stein).
Dazu 17 weitere Lava-Wesen (Pyro Guardian, Magmus, Core, Volcano, Nightrax …), 37 Stein-Wesen (Gargoyles, Felsriesen, Keksmann
Crumbsage mit Krümelfarben, Nussknacker Sir Crackemore mit Holzfarben, Schädelhaufen Morvak und Skelett Mortadello mit
Knochenfarben), 4 Metall (belebte Rüstungen), 4 Eis (Frosttitan, Enoma, Stone Cold, Absolute Zero), 7 Kristall (Krag'Zul,
Krolach und Coralville mit eigenen Korallenfarben, Glaswaechter …), 3 Bausteine, 35 Blätter (Bluschel, Baum- und Mooswesen unter
den Konstrukten, Kürbiskopf Hollow; Murkavon trotz Unterklasse Undead), 5 grün (Schleim, Insekten), 3 blau, 4 gold, 10
schwarz-rot (Geister, Geisterschiffe, Skelett Threnox) und 17 rot (Menschen aus Fleisch unter den Konstrukten, z. B. Serris,
Mindwire, Ionar). Jede Zeile trägt einen `grund`. Neu bauen nach einer Änderung: `node scripts/baue-arena-figuren.mjs`.

## Ereignis und Menge

| Menge | Auslöser (Meldestelle) | Effekt |
|---|---|---|
| nichts | unverwundbar, Schild fängt alles, „daneben“, Ausweichrolle | keine Meldung (Stufe nach dem LP-Verlust; Schild schluckt mit) |
| wenig | Treffer mit Schaden | Spritzer klein, ab 15 % der LP mittel; 1 bis 2 Tropfen bleiben als Flecken |
| viel | `grosserTreffer()` (wie Banner und Ton; Schwachstelle zählt als Krit) | Spritzer groß, Fontäne, 3 bis 4 Flecken |
| Tod | `schalteAus()`, Replay-K.o. (TDM, Battlefield), Mini-DM „K.O.“/„bleibt liegen“ | Lache, Trümmer, Laubhaufen, Bausteine, erkaltende Lava; Öl: schillernde Lache, Funken zucken nach |

- Richtung: vom Angreifer weg. Flecken blenden nach 8 s aus (bei „wenig“ 4 s), Lachen bleiben bis Rundenende (TDM: Gefecht,
  Mini-DM: Runde, sonst Spielende). Deckel: 90 fliegende Teile, 40 Flecken, 12 Lachen, 40 wartende Mini-DM-Meldungen; die
  ältesten gehen zuerst.
- Keine Zeitlupe, kein Anhalten: eigene Anzeige-Uhr in Wandzeit; sie steht nur in der Pause und läuft nach dem Abpfiff weiter,
  damit der letzte K.o. sein Ende noch zeigt.

## Schalter Blutmenge

Je Zuschauer im Browser (`localStorage` „oly-arena-blutmenge“), Standard „voll“, keine Spielregel, kein Stempel. Bedienelement
wie im Mockup (Segment „Blut · Aus · Wenig · Voll“, gewählter Knopf in Gold) in der Bedienleiste (sichtbar bei TDM, Battlefield,
Mini-DM) und in der Mini-DM-Leiste.

| Stufe | Wirkung |
|---|---|
| voll | alles |
| wenig | Volltreffer wie Treffer, keine Fontäne, Lache kleiner, Flecken 4 s |
| aus | nichts Nasses, keine Lachen. Trockenes bleibt in kleiner Menge: Funken (Öl, Metall), Splitter, Trümmer, Blätter, Bausteine, Glut |

## Eingebackenes Blut (QS-Runde)

Die QS (Branch `claude/blut-qs-07-12`, PR #2021, in diesen Branch gemergt) schreibt `data/generated/figuren-eingebackenes-blut.json`.
Beide Formen gelten: `{"eintraege":[{"slug":"kaelthra","animation":"treffer","richtung":"east","status":"erlaubt"}]}` oder eine
Liste mit `art` statt `animation`. Status:

| Status | Bedeutung | Effekt-Schicht |
|---|---|---|
| `offen` | Blut noch in der Animation | sperrt |
| `erlaubt` | eigenes Rot bewusst behalten (z. B. Tod mit viel eigenem Rot, „damit das Effektsystem dort nicht doppelt blutet“) | sperrt |
| `belassen` | Rot ist kein Blut (Funken, Lava, Blutmagie) | sperrt |
| `repariert` | Blut entfernt | sperrt nicht |

„Sperrt“ heißt: für diese Figur und dieses Ereignis (Treffer -> `treffer…`, Tod -> `tod…`, also auch `tod2`; eine gesperrte
Richtung genügt) setzt der Effekt kein NASSES Blut (Spritzer, Tropfen, Lache); Trockenes (Funken, Splitter, Glut, Blätter,
Bausteine) kommt weiter. `angriff…` spielt keine Rolle (der Effekt sitzt am Getroffenen). Stand nach dem Merge (Review 07.12.):
241 Einträge (127 erlaubt, 108 repariert, 6 belassen), Sperre für 69 Arena-Figuren (66 Tod, 3 Treffer), Tabelle `blut` in
`battle-mode.figuren.js`. Nach jeder neuen QS-Datei: `node scripts/baue-arena-figuren.mjs`; der Test
`tests/blut-effekte.test.ts` prüft, dass die eingecheckte Tabelle zur Datei passt.

## Wertung unberührt

- Eigener Zufall (`blutZufall`, xorshift aus Effekt-Nummer und Ort), nie `rr()`; kein `Math.random`.
- Keine Felder an Kämpfern: „Tod schon gezeigt“ liegt in der WeakSet `blutTotGezeigt`, alles andere in Listen der Schicht.
- Die Meldestellen lesen nur (Ziel, Angreifer, Schaden, LP vor/nach), Replay-Meldungen nur außerhalb von `still`.
- Stumm (`stumm`), Node/Headless (kein `document`) und `file://` (`PIXEL_FIGUR_AKTIV` aus) melden nichts.
- **Fingerabdruck:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` -> „Fingerabdruck
  gleich Soll (GESAMT f9631712c6ab)“, Soll-Datei unverändert (erster Lauf nach dem Einbau und Schlusslauf nach allen Korrekturen).
- Der Eingabe-Hash des Vorlaufs bewegt sich wie bei jeder Byte-Änderung an der Engine (bekannt, kein Wertungsbefund).
  `battle-mode.figuren.js` gehört nicht dazu.

## Effekt-Streifen bei PixelLab und Kostenprotokoll

Bestellt mit `scripts/pixellab-vfx.py` (jetzt mit `usage` im Auftrag), je Streifen genau ein POST unter
`flock /tmp/pixellab-bestell.lock`, nichts wiederholt. Prompts: `data/generated/pixellab-vfx/prompts-blut/`, Rohdaten
`data/generated/pixellab-vfx/roh/fx-blut-*`. Guthaben vor der ersten Bestellung 3879,41 (nach allen Bestellungen 3550,05; die
Differenz enthält parallele Besteller und taugt laut Regel nicht).

**Stilprobe zuerst:** Spritzer mittel einmal lite und einmal pro. Lite: Tropfen stehen als Reihe aufrechter Tränen, kein Fächer.
Pro: echter Fächer, fliegt und landet. Entscheidung: die vier großen Streifen (Spritzer groß, Fontäne, Lache, Splitter) pro,
der Rest lite.

| Rohname | Weg | Angebot | `usage.generations` | Größe |
|---|---|---|---|---|
| `fx-blut-spritzer-mittel-lite` (Stilprobe) | lite | 1 | 1,00 | 48x48, 12 Bilder |
| `fx-blut-spritzer-mittel-pro` (Stilprobe, genutzt) | pro | 8 | 8,00 | 58x36, 10 Bilder |
| `fx-blut-spritzer-gross-pro` | pro | 6 | 6,00 | 73x47, 12 Bilder |
| `fx-blut-fontaene-pro` | pro | 6 | 6,00 | 72x76, 16 Bilder |
| `fx-blut-lache-pro` | pro | 6 | 6,00 | 104x64, 24 Bilder |
| `fx-blut-splitter-pro` | pro | 6 | 6,00 | 59x35, 12 Bilder |
| `fx-blut-spritzer-klein-lite` | lite | 1 | 1,00 | 32x32, 6 Bilder |
| `fx-blut-tropfen-lite` | lite | 1 | 1,00 | 32x32, 8 Bilder |
| `fx-blut-funken-lite` | lite | 1 | 1,34 | 48x48, 6 Bilder |
| `fx-blut-glanz-lite` | lite | 1 | 1,00 | 48x48, 15 Bilder |
| `fx-blut-blaetter-lite` | lite | 1 | 1,00 | 56x40, 12 Bilder |
| `fx-blut-bausteine-lite` | lite | 1 | 1,00 | 53x29, 12 Bilder |
| `fx-blut-truemmer-lite` | lite | 1 | 1,03 | 64x44, 10 Bilder |
| `fx-blut-glut-lite` (Zusatz Glut/Magma) | lite | 1 | 1,00 | 76x42, 8 Bilder |
| `fx-blut-eissplitter-lite` (Zusatz) | lite | 1 | 1,00 | 48x40, 8 Bilder |
| `fx-blut-metallsplitter-lite` (Zusatz) | lite | 1 | 1,00 | 48x48, 9 Bilder |
| **Summe** | | **43** | **43,36** | Deckel 90 |

Der pro-Spritzer der Stilprobe kostete 8 statt 6, weil sein Prompt über 400 Zeichen lag (Aufschlag 1,25); die übrigen
pro-Prompts sind darunter gehalten. Rauch und Staub: vorhandener `fx_bodenstaub`, dunkel getönt, keine Bestellung. Keine neuen
Figuren, keine Figuren-Animationen.

**Nachbearbeitung** (`scripts/baue-blut-streifen.py`): Grauwert je Streifen über Rang-Abbildung normiert, damit der Körper eines
Spritzers die mittlere Farbstufe bekommt (erste Fassung mit Perzentil-Gamma ließ die Lache in der hellen Stufe); die von zwei
lite-Bestellungen mitgezeichnete Bodenlinie (Bausteine, Eissplitter) entfernt; die Spritzer enden vor ihrem letzten Bild, das als
durchgehender Strich auf dem Boden wie ein Kratzer aussah (liegen bleiben die Tropfen).

## Prüfung

- `tests/blut-effekte.test.ts` (neu, 24 Fälle): Rasse -> Stoff, Unterklasse vor Rasse, Überschreibung vor allem, Golems nach
  Material, Sonderfiguren, Überschreibungsdatei gültig und an echten Spielern, Ereignis -> Menge, Schalter (Bibliothek und Motor
  für jede Kombination gleich, Speicher je Browser, Bedienelement in beiden Leisten), QS-Sperre (beide Formate, leer = keine
  Sperre, Motor fragt je Ereignis), reine Anzeige (kein `rr()`, kein `Math.random`, keine Zuweisung an Kämpfer, stumm/Headless/
  file://, Deckel, Leeren), Streifen vorhanden und in `quellen.json`, Stoffe nicht im Eingabe-Hash.
- Arena-Tests gezielt (`--pool=forks --maxWorkers=2`): `arena-kulisse*` (4), `arena-pixel-figuren`, `arena-hud-erlebnis*` (2),
  TDM (`dauer-tdm-01-12`, `kampf-tdm-minidm-28-11`, `tdm-team-text-dauer-regel`), Mini-DM (`mini-dm-*`, `minidm-token-size`,
  `dauer-minidm-01-12`, `arena-vorlauf-mini-dm-ffa`), Battlefield (`battlefield-*`, `vierer-pod-battlefield`), dazu
  `arena-sonden-schluessel`, `engine-module-konsistent`, `blut-effekte`: 37 Dateien, 342 bestanden, 49 übersprungen (Chromium-
  Schalter der Dateien). Vier Fälle in drei Dateien fielen zuerst, weil diese Umgebung Playwright-Browser 1243 statt der erwarteten
  1223 hat („Executable doesn't exist“); mit `PLAYWRIGHT_BROWSERS_PATH` auf Verweise 1223 -> 1243 laufen alle drei grün
  (`arena-kulisse-motor`, `mini-dm-ffa-e2e-real-chromium`, `mini-dm-ffa-render-formkarten-isolation`: 6 von 6).
- `npx tsc -p tsconfig.next.json --noEmit` ohne Fehler; ESLint auf den geänderten TS/JS-Dateien ohne Befund.

## Abgleich mit dem Mockup (echte App, aktueller Spielstand)

Abbild aus `live-save` (frisch, 14:10), Kopie, `OLY_APP_SQLITE_PATH` auf die Kopie. Chris' aktiver Spielstand
(`new-game-1795114260527-nzr0z9`), Team Death Peaches, aktueller Spieltag 2 der Saison 2 mit TDM als Disziplin 1 (auf der Kopie
gesetzt und per Quick-Sim gebucht, `scripts/arena-alle-disziplinen-vorbereiten.ts`), Gegner Terrible Teachers. Produktions-Build,
Aufnahmen unter `flock -w 1800 /tmp/oly-aufnahme.lock timeout …`, 1920×1080 und 2560×1440.

Aufnahmen in `docs/design/blut-effekte-bau-07-12/` (Auswahl, auf 256 Farben verdichtet; der volle Satz von 127 Bildern
lag 313 MB schwer und ist nicht eingecheckt, `aufnahmen.jsonl` führt alle):
- `blut-echt-*`: echte Treffer mitten im Gefecht (keine Sonde).
- `blut-sonde-<stoff>-<stufe>-*`: Treffer, Volltreffer, Tod an den Kämpfern des Spiels (Stoffe der Partie: rot, gold, Öl).
- `blut-stoff-<stoff>-<stufe>-*`: die übrigen zehn Stoffe per Sonde mit `wie` (Stoff und Farben einer Vorbild-Figur, z. B.
  Lava Golem, Iron Golem, Bluschel, Morphobrick) an einem Kämpfer dieser Partie, damit die ganze Matrix des Mockups in der
  echten Arena zu sehen ist. Im Spiel bestimmt die Figur selbst den Stoff.
- `blut-aus-*`: Schalter „aus“ (Klick auf den Knopf in der Bedienleiste) mit rot, gold, Öl, Lava, Stein, Blätter.
- `matrix-sonde-*`, `matrix-stoff-*`, `matrix-aus-*`: Ausschnitte um den Kämpfer, Zeilen Treffer/Volltreffer/Tod, wie die
  Matrix im Mockup.

| Mockup | Stand | |
|---|---|---|
| Spritzer in Kreaturfarbe, fliegt vom Angreifer weg | drin | |
| Flecken bleiben etwa 8 Sekunden | drin | „wenig“ 4 s |
| Volltreffer: großer Spritzer, Fontäne, Flecken | drin | |
| Tod Roboter: Öllache, Funken, Rauch | drin | Schiller als kurze Glanzlichter statt Regenbogenpixeln |
| Sieben Stoffe der Matrix | drin, erweitert | 13 Stoffe: dazu Metall, Lava, Eis, Kristall (Chris: Golems nach Material), Blätter, Bausteine |
| Block/Ausweichen: kein Stoff | drin | „daneben“, „ausgewichen“, Schild, unverwundbar melden nichts |
| Welken (Bluschel) | angepasst | Blüten, gelbes Laub, brauner Laubhaufen als drei getönte Blätter-Streifen; die Bewegung des Körpers bleibt in der Tod-Animation |
| Zerfall in Bausteine (Morphobrick) | drin | Bausteine in den Figurfarben, bleiben liegen |
| Steinsplitter, im Tod Trümmer | drin | Trümmerhaufen aus PixelLab, getönt je Material |
| Gold: Glanzlichter, Lache leuchtet | angepasst | Glanzlichter steigen auf; die Lache selbst ohne Leuchthof (kein Canvas-Verlauf, Regel „nur PixelLab“) |
| Schwarz-Rot: dunkler Rauch | drin | `fx_bodenstaub` dunkel getönt |
| Schalter Aus / Wenig / Voll | drin | in der Bedienleiste statt eigener Tafel; Seite Einstellungen nicht gebaut (siehe offen) |
| Größe Spritzer zu Figur | angepasst | Kampf-Arena 1,25-fach, Mini-DM 1,35-fach; die Arena zeigt mehr Fläche als der Mockup-Ausschnitt, die Effekte wirken deshalb kleiner als im Mockup |
| Figuren mit eingebackenem Blut | drin | QS-Datei gemergt, Sperre bei offen/erlaubt/belassen (Review 07.12.) |
| Mini-DM | gebaut, nicht aufgenommen | Schicht, Meldung je Takt und Tod sind drin; der aktuelle Spielstand hat keine Mini-DM-Runde auf dem Spieltag, Aufnahme fehlt |
| Battlefield | gebaut, nicht aufgenommen | Meldestellen im Replay; Aufnahme fehlt |

Kein Seitenscroll, keine Überlappung mit dem HUD in den Aufnahmen; der Schalter sitzt in der Bedienleiste neben „Ton“.

## Review

Ein Opus-Subagent stand in dieser Sitzung nicht zur Verfügung (kein Agenten-Werkzeug im Unterauftrag); der Diff wurde lesend
selbst geprüft, Schwerpunkte wie bestellt. Befunde und Behebung:

| Befund | Behebung |
|---|---|
| Die Effekt-Uhr stand nach dem Abpfiff (`running` aus): der letzte K.o. fror mit dem ersten Bild seiner Lache ein (in den ersten Aufnahmen sichtbar) | Uhr läuft bei `running` oder `done`, steht nur in der Pause |
| Battlefield (Fünf Punkte, Respawn): „Tod schon gezeigt“ wurde nur bei einem Treffer mit LP-Verlust zurückgesetzt; ein Treffer bei 1 LP (Replay klemmt auf 1) hätte den nächsten Tod verschluckt | zurückgesetzt bei jedem Treffer auf einen stehenden Kämpfer |
| Wertung: `rr()`, `Math.random`, Felder an Kämpfern | keine; Test hält es fest. `grosserTreffer()` ist rein und wird nur gelesen; `kampfGrossDrosseln()` (mit Zustand) wird nicht zusätzlich aufgerufen |
| Stummer Lauf / Replay `still` | Treffer und Tod melden nur außerhalb von `stumm` und `still`; Headless und `file://` haben `BLUT_AKTIV` aus |
| Speicher | alle Listen gedeckelt; Tönungs-Speicher bei 240 Einträgen geleert; Bilder faul und einmal geladen; WeakSet hält keine Kämpfer fest |
| Kosten je Bild | Zeichnen nur bei vorhandenen Teilen; je Teil ein `drawImage`; die Tönung (getImageData) einmal je Streifen und Farbreihe |
| Spritzer-Endbild als Strich, Lache in heller Stufe, Bodenlinie in zwei lite-Streifen | siehe „Nachbearbeitung“ |

Fingerabdruck nach allen Korrekturen erneut: gleich Soll (GESAMT f9631712c6ab).

## Offen

- Seite Einstellungen: Schalter dort zusätzlich (Konzept) ist nicht gebaut; der Wert liegt je Browser. Je Manager über Geräte
  hinweg bräuchte eine Speicherstelle am Benutzer.
- Mini-DM und Battlefield in der echten App ansehen, sobald ein Spieltag sie enthält.
- Stufe 2 (Breaking, Fechten) nicht begonnen.
- Lava-Treffer bleiben auf der Lava-Kulisse klein (der Glut-Streifen endet in wenigen Strichen); Vorschlag: Glut-Streifen
  größer skalieren oder einen leuchtenden Magma-Spritzer (Spritzer-Streifen in Lavafarben, `glueh`) dazunehmen; Designfrage.

## Unabhängiges Review (07.12., Opus)

| Befund | Behebung |
|---|---|
| Sichtbefund `matrix-stoff-1920x1080.png`: Spalte „blau“, Zeile „Tod“ zeigt eine rote Lache | Keine Tönungs-Ursache. Die Aufnahme lief in einem laufenden Gefecht; der Träger Blood Cook Brutta (rot) fiel genau während der Wartezeit dieser Aufnahme wirklich (ab „schwarzrot“ fehlt die Figur in allen Zellen, Listenstand der Aufnahme: 1 Lache, 8 Flecken statt 2). Seine echte rote Lache lag noch in der fliegenden Liste und damit ÜBER der gelandeten blauen. In der 2560er-Matrix (Träger Calista) ist dieselbe Zelle blau. Gegenprobe mit dem echten Effekt-Block in Chromium: alle 13 Stoffe in allen drei Stufen und allen drei Schalterstellungen in ihrer Farbe. Die Ausschnitte sind zudem auf 256 Farben verdichtet, Grün und Blau wirken dort entsättigt (Grün-Lache in der 2560er-Matrix grau). Die Aufnahme-Datei vermerkt jetzt `traegerGefallen`. |
| Splitter (Stein, Metall, Eis, Kristall) und Glut auf Lava- und Steinkulissen kaum zu sehen | Dunkle 1-Punkt-Kontur (`rand` in `BLUT_FX`, `blutRand()`): je Streifen einmal aus der Deckkraft berechnet (höchstens 4 Einträge), ein `drawImage` mehr je Splitter-Teil, Deckel unverändert |
| Quick-Sim (`schnelldurchAktiv`): Effekt-Uhr steht, aber Treffer meldeten weiter; danach hätten bis zu 90 veraltete Teile und 12 Lachen an alten Orten auf einmal abgespielt | `blutTreffer`/`blutTod` melden im Quick-Sim nichts (wie der Ton in `61-01`) |
| Sperre nur bei `offen`, die QS-Datei kennt `erlaubt`/`belassen` | siehe „Eingebackenes Blut“; Test ergänzt |
| Wertung | kein `rr()`, kein `Math.random`, keine Felder an Kämpfern, Meldestellen lesen nur; Fingerabdruck gleich Soll (GESAMT f9631712c6ab) vor und nach den Korrekturen |

