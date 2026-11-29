# Arena-HUD „Spielerlebnis“ – Bau (28.11.)

Auftrag (Chris 28.11.): „bau das, alles mit deinen Empfehlungen“ zum Mockup `public/mockups/arena-hud-spielerlebnis-28-11.html`
(Erklärung `docs/design/arena-hud-spielerlebnis-28-11.md`, Aufnahmen `docs/design/mockups-28-11/hud-*`).
Bildpaare und Einzelaufnahmen: `docs/design/arena-hud-bau-28-11/`.

## 1. Was gebaut ist

| Teil | Datei |
|---|---|
| HUD über dem Motor (Stand, Wertungsmaß-Band, Wertungsbild, Spielerkarten, Einblender, Top 3, Ecken, Blatt, Knöpfe in der Bedienleiste, Tasten) | `app/foundation/battle-arena/ArenaHudErlebnis.tsx`, `arena-hud-erlebnis.css` |
| Rechnung (Hochrechnung, Erwartung, Zustand, Nebel, Wertungsmaß, Stand) | `lib/foundation/battle-arena/arena-hud-erlebnis.ts` |
| Spieltag, Tabelle, gebuchte PP aus der Spieltags-Vorschau | `lib/foundation/battle-arena/arena-hud-kontext.ts`, Aufruf in `DisciplineStageArena.tsx` (Prop `spieltag.hud`) |
| Eingehängt | `FoundationBattleArenaHost.tsx` (Spieltags-Ansicht, nur Vollfläche) |
| Lesesonde des Motors | `window.__arena.hudErlebnis()` = `hudErlebnisStand()` in `public/mockups/battle-mode.engine.js` (HUD-Abschnitt, neben `hudProbe`) |
| PP-Rechenstelle client-sicher | `lib/resolve/arena-pp-referenz.ts` (aus `battle-mode-arena-team-points.ts` verschoben, dort per `export *` weiter erreichbar); neu `ppFuerArenaBoxscoreEintrag()` und `arenaPpsQuantile()` |
| Prüfwerkzeuge | `scripts/arena-hud-nachbau-daten.ts`, `scripts/arena-hud-nachbau-seite.tsx`, `scripts/arena-hud-nachbau-foto.ts`, `scripts/screenshot-arena-hud-app.ts` |

Das HUD ist aktiv, wenn die Spieltags-Arena als Vollfläche läuft (`data-voll="1"`). Es setzt am Motor `data-hud-erlebnis="1"`;
nur darunter greifen die Umbauten (altes Kopf-HUD, Dock, Kaderleiste, Ticker/Wertung unter dem Bild aus; Leinwand zwischen Stand
und Top-3-Leiste). Mit „⤓ Seite“, im Entwurfsreiter, im Standalone-Mockup und in allen Tests ohne Host bleibt alles wie vorher.

## 2. Impact, Erwartung, Zustand (die Empfehlungen, so gebaut)

**Impact = Live-Hochrechnung der PP auf der Skala der Saison (C2: Top um 5), über dieselbe Rechenstelle wie die Buchung.**

1. Der Motor liefert je Spieler den Rohwert, den die Buchung am Ende in den Boxscore schreibt, auf dem bisher *gezeigten* Stand:
   Feldspiel `feldspielWert`, Bühne `u.summe` (Gewichtheben: nur gezeigte Versuche), Bahn die Läuferpunkte aus `bahnTeamstand()`;
   dazu den eigenen Fortschritt 0..1 (Spieluhr, eigene Durchgänge, Strecke). Kein `rr()`, keine Felder an Spielerobjekten.
2. Hochrechnung des Rohwerts: Summen bekommen den erwarteten Rest dazu (`wert + (1 − p) · (Erwartung − Sockel)`, Sockel = fester
   Anteil, der nicht mit dem Spiel wächst, z. B. Hockey-Torwart), Zwischenstände (Platzpunkte, Zweikampf-kg) werden gemischt
   (`p · wert + (1 − p) · Erwartung`). Bei `p = 1` ist es genau der Rohwert.
3. PP = `ppFuerArenaBoxscoreEintrag()` – die Funktion, die auch `computeIndividualBoxscorePpsFromFixtureResults()` (Buchung) aufruft
   (C2 und alte Saison, Torwart-Referenz, Stationsduell-Bonus, alte Regeln je Spieltag).
4. **Am Ende** steht die gebuchte Zahl: liegt sie in der Spieltags-Vorschau (`entries[].pointsAwarded`), zeigt die Karte sie mit
   Marke „PP“ (auch mit PP-Tagesanker); sonst die Kurve auf dem Rohwert – nachgewiesen gleich dem gebuchten Boxscore (Test unten).
   Unterschied Live → Ende ist nur der Tagesanker (ein Faktor je Spieltag + weiche Kappe ab 4; gemessen z. B. 2,90 → 2,88, 4,52 → 4,42).

**Erwartung = der Impact, den die reine Eignung im Mittel bringt.** Eignung = Kachelwert `player.disciplineRatings[d]` (ohne Form,
Moral, Formkarte). Ihre Lage in der Gruppe der Eingesetzten der Liga (je Team die besten *n*) → mit der gemessenen Einzelspiel-Rangtreue
der Disziplin (`rhoJeSpiel`, `disziplin-abnahme.json`) auf die gemessene Rohwert-Verteilung der PP-Referenz (Quantile p1…p99,9 derselben
Feldgröße) → durch die Buchungskurve → Mittelwert (Gauß-Hermite, 9 Knoten). Ein Spieler startet auf seiner Erwartung; Form und Moral
zeigen sich als „über/unter Erwartung“.

**Zustand** (Abstand zur EIGENEN Erwartung, auf eine Nachkommastelle wie angezeigt):

| Zustand | Regel |
|---|---|
| On Fire | ≥ +0,8, nicht fallend (Trend über 7 % des Spiels > −0,06), obere Hälfte der Spieler dieses Spiels, ab 15 % eigenem Fortschritt |
| stark | ≥ +0,35 |
| wie erwartet | dazwischen |
| unter Wert | ≤ −0,35 |
| läuft nicht | ≤ −0,8, ab 15 % eigenem Fortschritt |
| wartet | Duell noch nicht begonnen |

Die 15-%-Grenze ist neu gegenüber dem Mockup: am Anfang ist die Hochrechnung fast nur Erwartung, ein früher Treffer ließ sonst
Einblender aufblitzen und gleich wieder verschwinden.

**Scouting-Nebel:** Erwartung eines Gegners aus der Eignungsstufe (unbekannt 10er, beobachtet 5er, gescoutet exakt; `nebelStufeFuer`,
„Fog of War aus“ = exakt). Gerechnet wird mit der Stufenmitte, gezeigt eine Spanne: im Balken ein Feld statt Strich, im Blatt
„Eign. 40–50 · Erwart. 0,7–2,3“, der Abstand mit „≈“. Zwei Gegner derselben Stufe haben dieselbe Erwartung (Test). Eigenes Team exakt.

## 3. Was wohin gewandert ist

- **Stand oben, immer sichtbar:** Wappen, Namen, Tabellenplatz, Stand im Maß der Buchung (Zeitsummen bei Zeitfahren, Tore, Bretter,
  Duelle), führende Seite in Teamfarbe; Mitte Disziplin, Uhr/Duell x von n, „W-W führt · 52,9 s“.
- **Wertungsmaß-Band:** Marke „Team-Score“ / „Solo-Duelle“ und der Satz aus `wertungsModusAnzeige()` – dieselbe Quelle wie
  Einsatzliste und Spielplan; rechts „Stand als Ergebnis“ (E1 aus dem Stand jetzt, `berechneDuellErgebnisE1`; am Ende das gebuchte).
- **Wertungsbild:** Team-Score = Balken je Team, ein Abschnitt je Spieler (Anteil am Team-Impact); Duelle = ein Feld je Paarung mit
  Porträts, Stand und Zustand; Solo-Duelle ohne feste Bretter = Platz 1 gegen Platz 1 usw.
- **Spielerkarten:** Impact groß, ± Erwartung, Balken mit Erwartungsstrich, Verlaufslinie, Zustand, Zeile im Maß der Disziplin
  (Zeit/Strecke, Duellstand gegen …, Anteil). Team-Score nach Impact sortiert, Duelle mit Gegner gegenüber. Ab 5 je Seite flache Karten,
  die auffälligste (On Fire, sonst größter Abstand) bleibt groß und gold umrandet.
- **Top 3 unten links** + größter Rückstand auf die Erwartung („läuft nicht“ bzw. „Rückstand“).
- **Blatt** (Tasten 1–4, Esc): Spieltag (Paarungen der Liga dieser Disziplin, eigene live, andere zeigen ihr gebuchtes Ergebnis ab einem
  festen Punkt zwischen 55 und 95 % des eigenen Spiels; „Dein Spieltag“ mit Disziplin 1/2; „Was auf dem Spiel steht“), Tabelle (live:
  Stand vor der Disziplin + Punkte dieser Disziplin; Pfeil gegen vorher; Rang 1 der beste), Leistung (beide Teams, sortierbar: #, Eignung,
  Erwartung, Impact, ± Erwartung, Wert), **Verlauf** (das Protokoll des Motors – der Ticker lag bisher unter dem Bild).
- **Eine Bedienleiste:** die vorhandene `.ctrl` (Mini-DM `.mdffa-ctrl`) unten rechts auf Höhe der Top-3-Leiste; das HUD hängt dort
  „Einblenden: Spieltag · Tabelle · Leistung | HUD · Vollbild“ an. Tasten: Leertaste (Start/Pause), T (Tempo), 1–4, H (HUD klein), F
  (Vollbild), Esc. Im HUD-Modus fallen „Stand: Band“, Lautstärke-Schieber, Zurücksetzen und die Dock-Knöpfe Spieler/Filter weg; „Finale
  in Echtzeit“ bleibt, zweizeilig.
- **Pods (Mini-DM, Battlefield-Pod, Bahn-Pod): schlicht** – Stand der Vierergruppe (Platz/Anzeige je Team, wo der Motor ihn live hat),
  Band „Vierergruppe“, Blatt und Knöpfe; keine Spielerkarten.
- **Endstand:** nur das Sieger-Band des Motors bleibt, und zwar **über** der Leinwand (unter dem Stand-Band), nicht auf dem Bild mit den
  Figuren im Ziel; Tafeln/Höhepunkte stehen im Blatt (Leistung, Verlauf).
- **Leinwand zwischen den Kartenspalten (Korrektur 28.11., PM nach Sichtprüfung; ABGELÖST 29.11. durch volle Breite + Karten als Overlay, Taste S, s. `arena-vollflaeche-29-11.md`):** mit Spielerkarten bekommt `.arenaHaupt` links und rechts
  je 20,8 rem Rand (Spalte 19,5 + Rand 0,8 + Luft 0,5); die Leinwand (festes Seitenverhältnis 1240:470) wird dafür schmaler und steht mittig
  zwischen Stand und Top-3-Leiste. Gemessen: 1920×1080 Leinwand 1182×448 ab x 405 (Kartenspalten enden bei x 397 bzw. beginnen bei 1595),
  2560×1440 1601×607 ab x 516, MacBook 1710×1112 1045×396 ab x 368. **Keine Karte liegt mehr auf dem Bild.** HUD klein (H) blendet die
  Karten aus und gibt die volle Breite zurück (1920: 1848×700); Pods und Disziplinen ohne Karten bleiben breitenfüllend. Preis: die
  Leinwand ist mit Karten rund 36 % schmaler; oben und unten bleibt Rand (das Bild ist breit, nicht hoch).
- **Eine Meldung zur Zeit (Korrektur 28.11.):** das Banner des Motors („ENTSCHIEDEN“, „MATCHBALL“, „BREAK!“ …) stand auf der Leinwand und
  kollidierte bei Tennis mit deren Kopfzeile („Platz 5 von 6 · Ballwechsel 4/10 · …“). Im HUD-Modus steht es jetzt **über** der Leinwand,
  einzeilig breit wie das Band; solange der eigene Einblender (On Fire / Läuft nicht) läuft, schweigt es (`data-hud-einb`).
- **Tennis-Texte (Korrektur 28.11.):** „Brightpaw: Platz 4 verloren (Punkt -32)“ nannte den unsichtbaren Vorsprung `verlauf`. Jetzt aus
  derselben Quelle wie die Duell-Kachel im Stand (`tennisRubberPunkte`): Ende eines Platzes „Platz 4 verloren (Ballwechsel 4:6)“,
  laufende Ballwechsel „Stand 5:4“, unter den Figuren „6 Punkte“ statt „+38 Punkt“. Nach der alten Regel (EIN MASS „alt“, dort entscheidet
  der Gesamtvorsprung) sagt die Meldung „…, nach Gesamtvorsprung entschieden“, wenn Vorsprung und Ballwechsel-Stand auseinanderlaufen.
  Reine Anzeige: Fingerabdruck unverändert.
- **Mini-DM:** die Bedienleiste liegt nicht mehr auf der Vier-Ecken-Bühne, sondern direkt darunter im Fluss (rechtsbündig).

## 4. Prüfweg: Nachbau statt echter App (ehrlich)

Die echte App ließ sich in dieser Umgebung nicht aufnehmen:

1. Der Dev-Server wurde beim Übersetzen von `/api/matchday/arena-base` vom Speicher-Limit abgeschossen (wie schon am 28.11. in
   `arena-bildausschnitt-28-11.md`), ein zweiter Anlauf füllte mit dem Webpack-Cache (~10 GB) die Platte.
2. Der Live-Spieltag (Saison 2, Spieltag 2) ist nicht startklar (0/32 Taktiken), die Arena zeigt dort nur „Vor dem Anpfiff“.

Deshalb der **Nachbau der Spieltags-Arena** (`scripts/arena-hud-nachbau-*.ts`): echte Hülle `battle-mode.html` + Motor + CSS, die
Messfunktion des Hosts (`berechneLeinwandBreite`), darüber **dieselbe React-Komponente** `ArenaHudErlebnis` mit derselben CSS, gebündelt
mit esbuild. Daten aus der Live-Kopie vom 24.11. (`/tmp/abb/hud.sqlite`): Spielstand Death Peaches, Spieltag 1 der Saison 2
(Wicked Wizards gegen Death Peaches), Kader/Aufstellung/Saat/Kulisse/Format über `bereiteFixturesVor()` wie im zählenden Lauf,
Spieltag/Tabelle aus der gespeicherten Spieltags-Vorschau. Abweichungen vom App-Bild: die 56-px-Leiste ist ein Platzhalter
(„Battle Arena · …“, Quick-Sim, Seite) statt der Regieleiste; die Disziplinen sind auf denselben Kader gelegt (Tennis/Fechten/Hockey/Mini-DM
waren an diesem Spieltag nicht dran; Mini-DM zeigt die Beispielteams des Motors); der Spielstand steht NACH dem Spieltag (Form/Moral bewegt),
der gezeigte Lauf ist also nicht der gebuchte – deshalb blendet der Nachbau die gebuchten PP und das gebuchte eigene Ergebnis aus (in der
App ist der gezeigte Lauf der gebuchte; die Gleichheit von Rohwert und Boxscore ist im Test unten nachgewiesen).
`scripts/screenshot-arena-hud-app.ts` ist das Aufnahme-Skript für die echte App, sobald ein Server mit startklarem Spieltag läuft.

## 5. Mockup-Abgleich (drin / angepasst / fehlt)

| Feature des Mockups | Stand |
|---|---|
| Stand oben, immer sichtbar, führende Seite in Teamfarbe | drin |
| Ecken „‹ Spieltag“, „Disziplin x von 2 · danach …“, „Live-Tabelle Platz ▲ · Pkt“ | drin |
| Wertungsmaß-Band mit Marke, Satz, „Stand als Ergebnis“ | drin; Marken heißen wie in Einsatzliste/Spielplan „Team-Score“ / „Solo-Duelle“ (Mockup: „Team-Summe“ / „Duell für Duell“) |
| Wertungsbild Team-Summe (Abschnitt je Spieler mit %) | drin |
| Wertungsbild Duell (Feld je Matchup, Porträts, Stand, gewonnen/läuft/kommt) | drin |
| Gemischtes Format „1v1 Σ“ (Fechten) | angepasst: seit #1773 gibt es je Saison genau ein Maß (Team-Score oder Solo-Duelle); Fechten zeigt Duell für Duell mit Treffern je Bahn |
| Spielerkarten: Porträt, Rang, Name, Live-Zeile, Impact groß, ± Erwartung, Balken mit Strich, Verlaufslinie, Zustand | drin |
| Karten bei Duellen: „Einzel 2 · läuft“, wer wartet abgedimmt | drin („Duell n · läuft/gewonnen/verloren“, „wartet“) |
| 6 je Seite | angepasst: flache, durchscheinende Karten (eine Zeile), die auffälligste groß und gold umrandet (Empfehlung zu Frage 5); Korrektur nach Sichtprüfung: kompakter, damit weniger vom Feldrand verdeckt ist |
| On Fire (Flamme, Glühen), läuft nicht (kalt, entsättigt), stark/unter Wert | drin; dazu ab 15 % eigenem Fortschritt (s. Abschnitt 2) |
| Einblender „On Fire!“ / „Läuft nicht“ | drin (Werte des Moments, 2,8 s) |
| Top-3-Leiste + größter Rückstand | drin; Karten schmaler (die Leiste teilt die Zeile mit der Bedienleiste des Motors) |
| Blatt Spieltag / Tabelle / Leistung, Stand und Karten bleiben sichtbar | drin; vierter Reiter „Verlauf“ (der Ticker unter dem Bild ist weg) |
| Live-Tabelle mit anderen Spielen | drin, mit echten gebuchten Ergebnissen, die ab einem festen Punkt des eigenen Spiels erscheinen (Mockup: Beispielwerte) |
| Leistung sortierbar | drin (Klick auf Spalte) |
| Erwartung des Gegners im Nebel | drin (Spanne, ≈) |
| EINE Bedienleiste unten rechts mit Start, Tempo, Kamera, Ton · Spieltag, Tabelle, Leistung · HUD, Vollbild | drin als die Leiste des Motors; Knöpfe des Motors behalten ihre Beschriftung („Pause“, „Tempo 4×“), „Kamera“ nur wo der Motor eine hat |
| Tasten Leertaste, T, 1/2/3, H, F, Esc | drin (+ 4 für Verlauf) |
| HUD klein (nur Stand, Band mit Satz, Leiste) | drin (Korrektur: Satz blieb zuerst nicht stehen) |
| Arena füllt das Fenster | angepasst: die Leinwand hat ein festes Seitenverhältnis (1240:470). Korrektur nach PM-Sichtprüfung: sie steht ZWISCHEN den Kartenspalten (keine Karte auf dem Bild), dadurch schmaler; HUD klein (H) gibt die volle Breite zurück |
| Meldungen auf dem Bild (Mockup: ein Einblender zur Zeit) | angepasst: Banner des Motors über der Leinwand statt darauf, schweigt während des eigenen Einblenders; Tennis-Texte mit Ballwechsel-Stand statt „Punkt -32“ |
| Vierer-Pods | schlicht (Mockup hatte keine) |
| Figuren-Beschriftung „Name · Impact“ auf dem Feld | fehlt: das zeichnet der Motor; neue Beschriftungen auf der Leinwand wären ein Eingriff in die Zeichenschleife |
| Kampf-Disziplinen (TDM, Battlefield-Duell) | fehlt: Stand, Band und Blatt sind da, aber keine Karten – der gebuchte Wert entsteht dort im Gefecht (`tdmGefecht`), nicht laufend |

## 6. Bilder (selbst angesehen)

`docs/design/arena-hud-bau-28-11/paar-<nr>-<name>-<breite>.jpg` (links Mockup, rechts App-Nachbau), je 1920 und 2560:
01 Zeitfahren Team-Score, 02 Tennis Duell für Duell, 03 Fechten, 04 Blatt Leistung, 05 Blatt Tabelle, 06 Blatt Spieltag, 07 HUD klein.
Dazu `app-<nr>-<name>-<breite>.jpg` (volle Größe) und ohne Mockup-Gegenstück: 08 Hockey (Feldspiel, 6 je Seite), 09 Mini-DM (Pod),
10 Zeitfahren Ende, 12 Basketball (Feldspiel, 5 je Seite), 13 Hockey mit HUD klein (volle Breite), 14 Tennis mit Banner über dem Bild
(„MATCHBALL“/„ENTSCHIEDEN“), 15 Tennis spät im Spiel; 11 MacBook 1710×1112 (Hockey).

Korrekturschleife (an den Aufnahmen gefunden und behoben): Stand ohne Zahlen bei Zeitfahren (jetzt Zeitsummen aus dem Motor);
Bedienleiste überlappte die Top-3-Leiste (versteckte Knöpfe wurden sichtbar, Spieler/Filter/Lautstärke raus, Finale zweizeilig, Top-3 schmaler);
„Plan der KI“-Zeile lief quer über die Karten (aus); Einblender des Motors und unseres doppelt (Motor-Einblender aus); Hockey-Torwart
startete bei 5,5 (Sockel doppelt hochgerechnet); Endstand-Tafeln des Motors über den Karten (nur Sieger-Band bleibt); frühe On-Fire-Blitzer.
Zweite Runde nach der Sichtprüfung aller Ansichten bei 1920 und 2560 (Chris' Erinnerung: das HUD darf keine Spieler verdecken):
flache Karten bei 5–6 je Seite kompakter (Porträt 2,1 statt 3,5 rem, eine Zeile, ca. 45 % der Höhe einer vollen Karte) und alle Karten
leicht durchscheinend; „HUD klein“ behält wie im Mockup den Satz im Band; Leistungs-/Tabellenspalten verbreitert (Kopf war abgeschnitten);
Spalte „Zeit“ im Leistungsblatt hieß falsch, zeigt jetzt „Punkte“ (Bahn) bzw. „Wert“.
Geprüft je Aufnahme: kein Seitenscroll (Seite = Fenster), kein HUD-Teil außerhalb des Fensters, genau eine sichtbare Bedienleiste,
Top-3-Leiste und Bedienleiste überlappen nicht (Hockey 1920: Top 3 bis x 1011, Leiste ab x 1072; 2560: bis 1323 / ab 1551).

Dritte Runde (PM-Sichtprüfung von `app-08-hockey` und `app-02-tennis`, drei Befunde, alle behoben und neu aufgenommen):
(1) in Hockey lagen die Kartenspalten über dem Feld (rechts die große Camille-Karte über Spielern und Namen in der oberen rechten Zone,
links die Kartenliste über der oberen Bande) – jetzt steht die Leinwand zwischen den Spalten; (2) Tennis: die Kopfzeile der Leinwand lief
quer durch das „ENTSCHIEDEN“-Banner – das Banner steht jetzt über dem Bild, eine Meldung zur Zeit; (3) „Platz 4 verloren (Punkt -32)“ –
jetzt „(Ballwechsel 4:6)“ aus derselben Zählung wie der Stand, ebenso die Beschriftung unter den Figuren. Dabei mitgezogen: Sieger-Band
am Ende über dem Bild statt auf den Figuren im Ziel; Mini-DM-Leiste unter statt auf der Bühne; die Bedienleiste sitzt wieder bündig am
rechten Rand (sonst berührte sie auf dem MacBook die Top-3-Leiste).

**Verdeckung (selbst angesehen, nach der dritten Runde):** Stand, Band, Banner und Einblender liegen über der Leinwand, Top-3- und
Bedienleiste darunter, die Kartenspalten links und rechts daneben – **kein HUD-Teil liegt auf dem Bild**, in keiner Aufnahme (Hockey,
Basketball, Zeitfahren laufend und Ende, Tennis, Fechten, Mini-DM, je 1920 und 2560, MacBook 1710). Ausnahme mit Absicht: das offene Blatt
deckt die untere Mitte (wie im Mockup; Esc/Taste schließt). Was auf dem Bild steht (Kopfzeile, Namen, Zwischenstand der Bahn, Mini-DM-
Rundenbanner), zeichnet der Motor selbst.
MacBook-Probe 1710×1112 (16:10, Hockey): passt ohne Scroll; Top 3 bis x 908, Bedienleiste ab x 914 (`app-11-macbook-hockey-1710.jpg`).

## 7. Tests und Prüfungen

- `tests/arena-hud-erlebnis.test.ts` (28): Impact-Endwert = gebuchte PP für Hockey (Feld/Torwart), Tennis, Zeitfahren, Spurt (mit
  Stationsduellen), Fechten, je C2 und alte Saison; Hochrechnung; Erwartung (Quantile, monoton, Rangtreue = Abnahme-Datei); On-Fire-Regel;
  Nebel (Stufen, keine Durchsickerung); Wertungsmaß aus derselben Quelle; eine Bedienleiste (Quelltext- und CSS-Vertrag).
- `tests/arena-hud-erlebnis-motor.test.ts` (Chromium): gezeigtes Spielende (`hudErlebnis()`) und gebuchter Lauf (`spieleFeldspiel` /
  `spieleBuehneDuell` / `spieleBahn`, gleiche Saat) haben je Spieler denselben Rohwert und damit dieselben PP – Hockey, Tennis, Zeitfahren.
- Bestehende Suiten der PP-Buchung (Extraktion der Rechenstelle) grün, `tsc --noEmit -p tsconfig.next.json` sauber.
- Wertungs-Fingerabdruck `node scripts/pruefe-wertung-fingerabdruck.mjs --node`: GESAMT `bcabd8088b9d` unverändert, alle Schutzsummen
  unverändert (CLIMBING-STANDARD, BATTLEFIELD-ORTE3, HOCKEY-TORWART-ALT, BASKETBALL-PUSTE-ALT, BREAKING-GAUNTLET, EIN-MASS-ALT,
  WERTUNGSMODUS-ANDERS/-HEUTE, TDM-GEFECHT).
- `tests/arena-node-runner-paritaet.test.ts` lief hier nicht: die erwartete Chromium-Version `chromium-1223` fehlt in der Umgebung
  (alle 23 Fälle scheitern beim Browserstart, unabhängig von diesem Bau).

## 8. Offen

- Aufnahme aus der echten App, sobald ein startklarer Spieltag auf einem Server mit genug Speicher läuft (`scripts/screenshot-arena-hud-app.ts`).
- Kampf-Disziplinen mit Live-Impact (TDM): braucht eine Zwischenwertung aus dem Gefecht.
- Die Leinwand ist mit Karten rund 36 % schmaler als ohne. Wenn das Bild zu klein wirkt: Kartenspalten schmaler (z. B. 16 rem) oder bei
  5–6 je Seite nur die drei auffälligsten als Karten (Chris' Frage 5, zweite Variante); H gibt schon jetzt die volle Breite.
