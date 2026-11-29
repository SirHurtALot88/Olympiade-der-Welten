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

## 6. Offen

- **Verdeckung mit Karten.** Mit eingeblendeten Karten liegt die obere linke und rechte Ecke der Leinwand unter den Spalten (1920:
  je ~312×210 px des Bildes). Dort laufen in Hockey/Basketball Spieler an der Bande, im Spurt der Start, im Zeitfahren steht die
  Motor-Tafel „NÄCHSTER …“ (auf die Leinwand gezeichnet, `battle-mode.engine.js` ~49711). Chris' Vorgabe deckt das (Option 1:
  „einblendbar ÜBER dem Bild“), S räumt sofort frei. Wenn das stört: Kartenspalten bei 5–6 je Seite auf die drei auffälligsten
  kürzen (schon am 28.11. als Variante notiert) oder die „NÄCHSTER“-Tafel des Zeitfahrens in die Mitte legen (Zeichencode, reine
  Anzeige).
- Bei 16:9 bleibt das Bild breitenbegrenzt: über und unter der Leinwand steht die Fortsetzung, nicht mehr Spielwelt. Mehr echte
  Welt hieße, die Zeichenfunktionen je Chassis auf ein höheres Bild umzustellen – die Motor-Koordinaten (1240×470) sind Teil der
  Wertung und bleiben deshalb, wie sie sind.
- Aufnahme aus der echten App (`scripts/screenshot-arena-hud-app.ts`), sobald ein Server mit genug Speicher und startklarem Spieltag
  läuft.

## 7. Tests

- `tests/arena-hud-erlebnis.test.ts`: der Vertrag „Leinwand zwischen den Kartenspalten“ (28.11.) ist ersetzt durch „volle Breite,
  Karten als Overlay, Fortsetzung hinter der Leinwand“; neu „Taste S + Knopf + Speicher in try/catch, S frei in HUD und Motor“ und
  die Geometrie der Fortsetzung (`planeFortsetzung`: Streifen + Bild füllen den Puffer genau). 33 grün.
- `tests/arena-vollflaeche.test.ts`, `tests/basketball-regel-format.test.ts` grün; `npx tsc --noEmit -p tsconfig.next.json` sauber.
