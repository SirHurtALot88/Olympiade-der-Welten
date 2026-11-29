# Arena: Szene über die ganze Fläche, Spielerkarten als Overlay (29.11.)

Chris 29.11. zur Aufnahme Mockup | App (Zeitfahren, Team-Score, 1920): „rechts ist zu viel ungenutzter Platz — entweder
müssen die Spieler-Scores einblendbar sein ÜBER dem Bild, was gerendert wird, oder so sein, dass man wenigstens die ganze
Breite und Höhe ausnutzt, was du gerade nicht tust.“

Bildpaare: `docs/design/arena-vollflaeche-29-11/` (links vorher = main, rechts nachher).

## 1. Befund (vorher, gemessen im Nachbau der Spieltags-Arena)

Seit der Korrektur vom 28.11. (`arena-hud-bau-28-11.md`, Abschnitt 3 „Leinwand zwischen den Kartenspalten“) bekam `.arenaHaupt`
mit Spielerkarten links und rechts je 20,8 rem Rand. Die Leinwand (festes Seitenverhältnis 1240:470) wurde dadurch schmaler und
damit auch niedriger:

| Fenster | Leinwand vorher | Anteil der Bühne (Breite × Höhe) |
|---|---|---|
| 1920×1080 | 1182×448 ab (405, 397) | 64 % × 44 % |
| 2560×1440 | 1601×607 ab (516, 515) | 64 % × 44 % |
| 1710×1112 | 1045×396 ab (368, 433) | 64 % × 38 % |

Darüber (zwischen Stand-Band und Bild, ~150–250 px) und darunter (~150 px bis zur Top-3-Leiste) blieb leere Bühne; die
Kartenspalten standen daneben im Leeren.

## 2. Was gebaut ist

1. **Leinwand immer über die volle Breite** (Fenster minus Icon-Schiene). Die Ränder für die Kartenspalten sind weg
   (`arena-hud-erlebnis.css`, Block „SZENE UEBER DIE GANZE FLAECHE“). Die Höhe folgt weiter dem Seitenverhältnis der Motor-
   Leinwand; die Rechnung bleibt `berechneLeinwandBreite` (`ArenaVollflaecheBuehne.tsx`), sie liefert jetzt in allen drei
   Zielgrößen die volle Breite.
2. **Szene setzt sich hinter dem HUD fort** (`app/foundation/battle-arena/arena-szenen-fortsetzung.ts`, eingehängt in
   `ArenaHudErlebnis.tsx`): eine zweite, kleine Leinwand `.oly-arena-fortsetzung` liegt hinter `.arenaHaupt` über dem ganzen
   Rahmen. Etwa 15-mal je Sekunde liest sie das fertige Bild des Motors (`drawImage`, nur lesen), spiegelt seine Ränder nach oben,
   unten (und, bei sehr breiten Fenstern, links/rechts), zieht es als Grund über die Ecken und dunkelt nach außen ab; per CSS
   unscharf. Ergebnis: Himmel geht über dem Zeitfahren weiter, Tribüne/Bande über Hockey und Basketball, Halle über Tennis –
   kein leerer Rand, kein Letterbox-Schwarz, kein Verzerren, kein Beschneiden des Spielfelds. Gilt für jede Disziplin der
   Spieltags-Arena (`#cv`), Mini-DM liest ihre eigene Leinwand `#mdffaCv`.
3. **Spielerkarten als Overlay, ein-/ausblendbar**: die Kartenspalten liegen wie im Mockup halbtransparent (Glas 0,64, vorher 0,74)
   am Rand ÜBER der Leinwand. **Taste S** oder Knopf **„Spieler“** in der Bedienleiste (Gruppe „Einblenden“, neben HUD/Vollbild)
   blendet sie aus und wieder ein. Zustand je Betrachter im Browser (`oly.arena-hud.spielerkarten`, Lesen und Schreiben in
   try/catch); ohne Eintrag oder ohne Speicher: eingeblendet. Pods und Disziplinen ohne Karten zeigen den Knopf nicht.
   S war frei: HUD belegt 1–4, H, F, Esc, Leertaste, T; der Motor L, 0–9, T, F, K, Pfeile (Test prüft das).
4. Mini-DM: `.arenaHaupt` und `.minidmffa` im HUD-Modus durchsichtig, damit die Fortsetzung auch dort hinter Stand und Leiste
   liegt (die Vier-Ecken-Bühne war schon breitenfüllend).

**Reine Anzeige.** Der Motor wird nicht angefasst (keine Zeile in `battle-mode.engine.js`/`.css`/`.html`), keine Felder an
Läufer-/Spielerobjekten. Fingerabdruck `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`:
**GESAMT `e27ce647f22b` vorher und nachher**, alle Schutzsummen unverändert (CLIMBING-STANDARD `164b3d846334`, BATTLEFIELD-ORTE3
`6413fbdc4641`, BATTLEFIELD-D5 `67f50700444b`, HOCKEY-TORWART-ALT `cdc62aeea8e4`, BASKETBALL-PUSTE-ALT `77aa7158ff0d`,
BASKETBALL-DEFENSE-ALT `b10903296381`, BREAKING-GAUNTLET `031655024229`, EIN-MASS-ALT `452d4b4e64e0`, WERTUNGSMODUS-ANDERS
`0682b9ff9172`, WERTUNGSMODUS-HEUTE `0d7c32589c92`, TDM-GEFECHT `ef62259074e6`, TDM-GEFECHT-ALT `b24619940356`, MINI-DM-FFA
`a05faa31770d`, MINI-DM-FFA-ALT `52822fb92c43`, ZEITFAHREN-STRECKE-ALT `0fd5c9948bfe`).

## 3. Messung (nachher)

| Fenster | Leinwand | Anteil Breite | Fortsetzung | Kartenspalten (links) |
|---|---|---|---|---|
| 1920×1080 | 1848×700 ab (72, 271) | 100 % der Bühne | ganze Bühne | x 85–397, y 112–479 |
| 2560×1440 | 2488×943 ab (72, 347) | 100 % | ganze Bühne | x 89–505, y 131–616 |
| 1710×1112 | 1638×621 ab (72, 321) | 100 % | ganze Bühne | x 83–361, y 106–434 |

Die Leinwand ist damit **1,56-mal so breit und 1,56-mal so hoch** wie vorher (Fläche × 2,4). Je Aufnahme geprüft: kein
Seitenscroll (Seite = Fenster), kein HUD-Teil außerhalb des Fensters, genau eine Bedienleiste, Top-3-Leiste endet vor der
Bedienleiste (Feldspiel mit „Finale in Echtzeit“: 1920 Top 3 bis x 966 / Leiste ab 979; 2560 bis 1323 / ab 1451; 1710 bis 811 /
ab 823. Bahn/Bühne: 1920 bis 1011 / ab 1086).

## 4. Sichtprüfung (selbst angesehen) und Korrekturschleife

Aufnahmen im Nachbau der Spieltags-Arena (`scripts/arena-hud-nachbau-foto.ts`, neu: Schritt `karten` = Taste S, Maße der
Kartenspalten und der Fortsetzung im Log), Live-Kopie 24.11., W-W gegen D-P, Spieltag 1 der Saison 2. Die echte App ließ sich wie
am 28.11. nicht aufnehmen (Dev-Server braucht zum Übersetzen der Arena-Routen mehr Speicher, als neben den anderen Agenten frei
ist); der Nachbau nimmt dieselbe Hülle, denselben Motor, dieselbe CSS und dieselbe React-Komponente.

Runde 1 (gefunden, behoben):
- Mini-DM: die Fortsetzung war unsichtbar – `.minidmffa` hat einen eigenen deckenden Hintergrund, `.arenaHaupt` im Mini-DM-Fall
  auch. Beide im HUD-Modus durchsichtig.
- Hockey/Spurt mit Karten: Figuren in der oberen Ecke des Feldes lagen hinter einer fast deckenden Karte. Karten auf Glas 0,64
  (Linien und Figuren scheinen durch), ganz weg mit S.
- Feldspiel bei 1920 und 1710: der neue Knopf „Spieler“ machte die Bedienleiste breiter; sie stieß an die Top-3-Leiste (Hockey 1920:
  Top 3 bis x 1011, Leiste ab 979). Das HUD misst die Breite der Leiste (`--hud-leiste-px`), die Top-3-Leiste endet davor, ihre
  Kacheln geben nach und kürzen Namen.

Bildpaare 1920 je Disziplin:
- Zeitfahren (Bahn): `paar-01-zeitfahren-1920.jpg`
- Hockey (Feldspiel): `paar-02-hockey-1920.jpg`
- Basketball (Feldspiel): `paar-03-basketball-1920.jpg`
- Tennis (Bühne/Duell): `paar-04-tennis-1920.jpg`
- Spurt: `paar-05-spurt-1920.jpg`
- Mini-DM (Pod): `paar-06-minidm-1920.jpg`
- Karten an | aus (Taste S): `paar-07-zeitfahren-karten-an-aus-1920.jpg`, `paar-08-hockey-karten-an-aus-1920.jpg`
- HUD klein (H): `paar-09-basketball-hud-klein-1920.jpg`

Dazu jeweils `-2560.jpg` und `-1710.jpg` (MacBook).

Kamera/Bewegung: die Leinwand ändert ihre Größe im Spiel nicht (gleiche Maße in allen Aufnahmen einer Fenstergröße), die
Fortsetzung folgt dem Bild mit 15 Bildern je Sekunde und ist unscharf – kein sichtbares Nachziehen, keine Sprünge.

## 5. Mockup-Abgleich (drin / angepasst / fehlt)

| Feature des Mockups (`arena-hud-spielerlebnis-28-11.html`) | Stand |
|---|---|
| Szene vollflächig hinter dem HUD | **angepasst**: volle Breite; über/unter der Leinwand die gespiegelte, unscharfe Fortsetzung der Szene (die Motor-Leinwand hat ein festes Seitenverhältnis 1240:470, das Mockup ein freies Bild) |
| Spielerkarten als Overlay am Rand | **drin** (vorher daneben) |
| Karten ein-/ausblendbar | **drin** (neu, nicht im Mockup): Taste S, Knopf „Spieler“, je Betrachter gemerkt |
| Stand oben, Wertungsband, Top-3-Leiste, Bedienleiste über der Szene | **drin** (unverändert, liegen jetzt über der Fortsetzung bzw. der Leinwand) |
| Halbtransparente Tafeln | **drin** (Karten 0,64 statt 0,74) |

## 6. Runde 2 (29.11.): echte App und Mängel aus dem unabhängigen HUD-Abgleich

### 6.1 Aufnahmen aus der echten App

Dev-Server (`OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0`) gegen eine **Kopie** des Live-Abbilds vom 29.11. (`live-save`), Browser
unter `flock /tmp/oly-aufnahme.lock`, `scripts/screenshot-arena-hud-app.ts` (neu: Schritt `karten` = Taste S, Neuladen nach einem
Absturz beim ersten Übersetzen). Nach den Aufnahmen beendet.

- **Speicher:** Turbopack-Dev-Server wuchs beim Übersetzen der Arena auf 9,7–11 GB und wurde vom Speicher-Limit beendet. Mit
  `IS_WEBPACK_TEST=1` (Webpack statt Turbopack, Next 16 wählt das ohne Codeänderung) und `--max-old-space-size=6144` blieb er bei
  ~7 GB; ein Wächter hätte ihn bei 9 GB beendet.
- **Welcher Spieltag:** Die App zeigt das HUD nur in Battle-Spielständen (`isBattleModeSave`). Im Abbild sind das zwei, beide mit
  0/32 Taktiken am aktuellen Spieltag. In der KOPIE wurde deshalb der aktuelle Spieltag des Spielstands `…nzr0z9` auf den gebuchten
  Spieltag 1 der Saison 2 zurückgestellt (Wicked Wizards gegen Death Peaches, Basketball + Zeitfahren, 32/32 bereit) – die Arena
  spielt dort den gebuchten Lauf ab. **Echte App also für Basketball (Feldspiel) und Zeitfahren (Bahn)**; Tennis (Bühne), Spurt,
  Hockey und Mini-DM (Pod) kommen an keinem startklaren Spieltag eines Battle-Spielstands vor und stammen weiter aus dem Nachbau
  (gleiche Hülle, Motor, CSS und React-Komponente).
- Zeitfahren in diesem Spielstand ist noch nach der **alten** Regel gebucht (Spieltag 1 vor „Ein Maß“: Zeitsumme entscheidet). Die
  App zeigt deshalb richtig Zeitsummen; der Ein-Maß-Fall (Punkte) ist im Nachbau mit `einMass:"neu"` aufgenommen.
- Befund nur in der App: die Zeitfahr-Bauchbinde („BESTZEIT … an ZZ2“) stand rechts/links außen ÜBER den Kartenspalten
  (`zfrechts`/`zflinks`). Behoben: im HUD-Modus mittig am oberen Rand der Leinwand, wie alle Banner; dorthin auch das Sieger-Band
  am Ende (über der Leinwand lag es jetzt auf dem höher gewordenen Wertungsband). Das kleine „N“ unten links ist der Dev-Indikator
  von Next.js, nur im Dev-Server.
- Die Seite hinter der festen Bühne ist länger als das Fenster (Dokumenthöhe 1947 bei 1080); die Bühne selbst bewegt sich nicht.
  Unverändert gegenüber main, nicht Teil dieses Baus.

### 6.2 Die neun Punkte

| # | Mangel | Stand |
|---|---|---|
| 1 | Zeitfahren-Stand in Zeitsummen, gebucht wird nach Punktesumme | **erledigt.** Der Motor meldet dem HUD das Maß (`hudErlebnis().einMass`/`zeitMass`, nur gelesen aus `bahnTeamstand()`, also dieselben `seiten`, die `spieleBahn` bucht). Ein Maß: große Zahlen = Punktesumme, „W-W führt · 8,0 Pkt“, Zeitsummen nur als „Zeiten … : …“ im Band. Alte Regel: Zeitsummen, bis sie feststehen „–“ (kein „0 : 0“ früh und „min“ später). Nachbau mit Ein Maß: 0 : 0 → 40 : 26 → 37 : 29, Kachel bleibt in Punkten. |
| 2 | Team-Score-Balken zeigen Impact-Summen gegen das Ergebnis | **erledigt.** Balkenlänge = Stand im Maß der Buchung (Tore, Punkte, Punktesumme), rechts die Zahl des Stands; Abschnitte bleiben der Anteil am Impact, Legende „Balken = Stand der Wertung · Abschnitte = Anteil am Impact des Teams“. Ohne Stand im Maß (alte Zeitfahr-Regel) steht „Imp. 4,8“ und „Balken und Abschnitte = Impact“. |
| 3 | Tennis: Paare auf gleicher Höhe, Doppel, „Platz x von 6“ gegen „Duell x von 5“ | **erledigt.** Beide Seiten zeigen dasselbe Duell groß (gemeinsames Fokus-Duell), Doppel-Karten heißen „Doppel“, die Leinwand zählt nach Duellen („Duell 2 von 5 · Ballwechsel …“, im Doppel „Doppel · Duell 5 von 5“). |
| 4 | Wertungsband-Satz abgeschnitten | **erledigt.** Zwei Zeilen (Zeilenumbruch, höchstens 2, voller Satz im Tooltip); Leinwand dafür 1,6 rem tiefer (passt weiter in voller Breite). |
| 5 | Spieler ohne Porträt | **erledigt.** Initialen (wie im Vorraum) statt leerem Feld, auch wenn die Datei 404 liefert (Lakshmi Ekelmann → „LE“). |
| 6 | Leistungsblatt: Kopf „IMPACT…“ und Namen abgeschnitten | **erledigt.** Ursache: Spaltenbreiten in em, die Kopfzeile hat eine kleinere Schrift → Kopf und Zeilen liefen auseinander. Jetzt in `--r`; das Leistungsblatt nutzt die volle Breite (die Karten stehen dort als Zeilen), Zustands-Chips (stark, unter Wert, wartet) neben On Fire/läuft nicht. |
| 7 | „läuft nicht“ bei gewonnenem Duell | **erledigt.** Wer sein Duell gewonnen hat oder vorn liegt, steht höchstens auf „unter Wert“ (`duellVorn`, Test). Nachbau: Crumbsage 5 : 1 jetzt „unter Wert“. |
| 8 | Bis zu acht „eingebrochen“/„fängt sich“ | **erledigt (Anzeige im Motor).** Beim Zeichnen höchstens 4 Schwebetexte, je gleichem Text höchstens 2 (Ansagen und kritische zuerst, dann die frischesten); `floats` und Ticker unverändert. |
| 9 | „NÄCHSTER …“ unter der linken Kartenspalte | **erledigt.** Rampenuhr und Hot Seat stehen zusammen mittig oben auf der Leinwand. |

Fingerabdruck nach Runde 2 und Merge von main: **GESAMT `eef83f8b7a61`** = main, alle Schutzsummen wie auf main (darunter
WERTUNGSMODUS-ANDERS `75a7e829778f` aus #1799). Die Motor-Änderungen (Schwebetexte, Tennis-Kopfzeile, Zeitfahr-Kopf, HUD-Sonde)
sind reine Anzeige.

### 6.3 Bilder Runde 2 (selbst angesehen)

`docs/design/arena-vollflaeche-29-11/`:
- **Echte App** (je 1920, 2560, 1710): `app-01-zeitfahren-*` (vorher main im Nachbau | nachher App), `app-02-zeitfahren-karten-an-aus-*`,
  `app-03-basketball-*` (vorher | nachher), `app-04-basketball-karten-aus-hud-klein-*`; `app-05-leistungsblatt-1920.jpg` (28.11. | jetzt).
- **Nachbau Runde 1 | Runde 2** (1920): `r2-01-tennis` (Doppel, Duell x von 5, „unter Wert“ statt „läuft nicht“, Band zweizeilig),
  `r2-02-zeitfahren-ein-mass` (Punkte statt Zeiten, Balken nach Stand), `r2-03-zeitfahren-ein-mass-frueh` (0 : 0 → Punkte, gleiches
  Maß), `r2-04-hockey`, `r2-05-spurt`.

Geprüft: Szene füllt die Bühne (App 1920: Leinwand 1899×720 ab y 274, 2560: 2560×970, 1710: 1710×648), keine HUD-Tafel überlappt
eine andere, Bauchbinde und Rampenuhr nicht mehr unter den Kartenspalten, Top-3-Leiste endet vor der Bedienleiste, Leinwandgröße
im Spiel konstant.

## 7. Offen

- **Verdeckung mit Karten.** Mit eingeblendeten Karten liegt die obere linke und rechte Ecke der Leinwand unter den Spalten (1920:
  je ~312×210 px des Bildes). Dort laufen in Hockey/Basketball Spieler an der Bande, im Spurt der Start. Chris' Vorgabe deckt das
  (Option 1: „einblendbar ÜBER dem Bild“), S räumt sofort frei. Wenn das stört: Kartenspalten bei 5–6 je Seite auf die drei
  auffälligsten kürzen (schon am 28.11. als Variante notiert).
- Bei 16:9 bleibt das Bild breitenbegrenzt: über und unter der Leinwand steht die Fortsetzung, nicht mehr Spielwelt. Mehr echte
  Welt hieße, die Zeichenfunktionen je Chassis auf ein höheres Bild umzustellen – die Motor-Koordinaten (1240×470) sind Teil der
  Wertung und bleiben deshalb, wie sie sind.
- Echte App für Tennis, Spurt, Hockey und Mini-DM: braucht einen Battle-Spielstand mit startklarem Spieltag dieser Disziplinen
  (heute keiner im Abbild). Dann `scripts/screenshot-arena-hud-app.ts` mit Webpack (`IS_WEBPACK_TEST=1`) und begrenztem Heap.

## 8. Tests

- `tests/arena-hud-erlebnis.test.ts`: der Vertrag „Leinwand zwischen den Kartenspalten“ (28.11.) ist ersetzt durch „volle Breite,
  Karten als Overlay, Fortsetzung hinter der Leinwand“; neu „Taste S + Knopf + Speicher in try/catch, S frei in HUD und Motor“ und
  die Geometrie der Fortsetzung (`planeFortsetzung`: Streifen + Bild füllen den Puffer genau); Runde 2 je Punkt 1–9 ein Fall
  (`duellVorn` als Einheitstest, Rest als Quelltext-Vertrag). 42 grün.
- `tests/arena-vollflaeche.test.ts`, `tests/basketball-regel-format.test.ts` grün; `npx tsc --noEmit -p tsconfig.next.json` sauber.
