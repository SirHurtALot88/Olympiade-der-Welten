# Basketball Dreier-Shootout 1 gegen 1: zweites Basketball-Format — Bau und Messung (29.11.)

Konzept: `format-varianten-katalog-29-11.md` Abschnitt 4 (Branch `claude/format-varianten-katalog-29-11`), Zufallsmodell
`scripts/miss-basketball-dreier-modell.mjs` (ebenda). Chris, 29.11.: „für Basketball z. B. ein 3-Point-Shootout als 1v1“; der PM soll
die besprochenen Varianten bauen. Baumuster: der Hockey-Shootout (`hockey-shootout-bau-29-11.md`). Branch
`claude/basketball-dreier-shootout-29-11`, gebaut auf main nach #1809 (Arena-HUD).

**Reichweite dieses Branches:** Motor, Wertung, Anker, Anzeige, Messhebel und Umschlag-Feld. **Nicht gebaut:** der App-Anschluss
(Stempel `seasonState.formatVarianten` → Umschlag), das macht der Branch `claude/format-varianten-fundament-29-11` bzw. die
anschließende Verdrahtung (Abschnitt 7 sagt genau, was der Motor erwartet).

## 1. Was gebaut ist

| Baustein | Umsetzung |
|---|---|
| **Motor, eigener Baupfad** | `public/mockups/battle-mode.engine.js`, Block „BASKETBALL-DREIER-SHOOTOUT“ vor `hkWertTeile`. `bauFeldspiel` baut die Spieler wie immer (Slot, Form, Eignung, Rezept) und legt die vier Kanäle des Budget-Rezepts in eine WeakMap (`BD_SKILL`); danach rechnet `bdBauen()` den ganzen Ablauf vorab (wie der Hockey-Shootout, wie die Bühne), `stepFeldspiel` spielt ihn ab (`stepDreier`). Kein `fsLive`. Ohne Umschlag-Feld rechnet der Motor das Feldspiel Zeichen für Zeichen wie vorher (Fingerabdruck GESAMT). |
| **Ablauf** | Slot gegen Slot (Spieler i der Heimseite gegen Spieler i der Gastseite), beide werfen **gleichzeitig** an ihrem eigenen Korb (Heim links, Gast rechts). Fünf Ständer auf dem Dreierbogen (Ecke, Flügel, Mitte, Flügel, Ecke, 7,0 m vom Ring), je vier Bälle (drei zu 1 Punkt, der Moneyball zu 2), dazu zwei tiefe Bälle (3 Punkte, 8,7 m) auf dem Weg zwischen Ständer 2/3 und 4/5; Höchstwert 31 je Durchgang. **30 Sekunden** je Duell. Durchgänge je Feldgröße: 2 je Seite → 3, 3 und 4 → 2, 5 und 6 → 1 (der zweite Durchgang in umgekehrter Reihenfolge). Vorlauf 3 s, Pause vor jedem weiteren Duell 4,5 s, Nachlauf 2 s. Ungleiche Kader: wer keinen Gegenüber hat, wirft trotzdem (zählt für den Team-Score, nicht für ein Duell). |
| **Zwei Wege** | *Sauber werfen* (Primärweg: Füße setzen, volle Chance, 1,22 s je Ball) oder *Schnellfeuer* (Nebenweg: 0,78 s, Logit −0,45). Die Figur wählt je Ständer den Weg, der Punkte verspricht: reicht die Zeit im sauberen Takt für den Rest? Ein schneller Spieler bleibt lange sauber, ein langsamer mit gutem Wurf rettet sich über Schnellfeuer. **Heißlaufen:** nach zwei Treffern in Folge steigt die Chance, bei hohen Nerven stärker. Muede Beine (Chance fällt je Ständer), von WEITE gedämpft. |
| **Rezept** (Budget-Methode, Matrix nur gelesen, kein Override) | WURF {intelligence 12, awareness 10, spirit 10, dexterity 6}, NERVEN {charisma 11, spirit 8, torment 3}, TEMPO {speed 10, stamina 4, awareness 4, dexterity 2}, WEITE {power 7, intelligence 4, spirit 4, torment 3, stamina 2}. Jede Attribut-Zeile verteilt genau ihr Matrixgewicht (spirit 22, intelligence 16, awareness 14, charisma 11, speed 10, dexterity 8, power 7, stamina 6, torment 6); health, will, determination wiegen 0 und kommen nicht vor. |
| **Wertung, ein Maß** | **Team-Score** = Summe der Treffer-Punkte (Ballwert 1 / 2 / 3; die Wurfgüte zählt **nie** gegen das Ergebnis). **Solo-Duelle** = Slot i gegen Slot i nach Punkten über alle Durchgänge, je Duell 1 / ½ / 0, gleich viele = Remis. Seitenstand `bdSeiten()` = Kopf (#score), Endstand-Banner und Buchung (`spieleFeldspiel().seiten`, dazu `punkte`, `basketballFormat`, `wertungsModus`). Wer „Treffer“ strenger liest als „Treffer-Punkte“ (jeder Treffer 1), stellt `wertMoney`/`wertTief` in `BD_KONSTANTE` auf 1 — eine Zeile, die Anker wären danach neu zu ziehen. |
| **Spielerwert** | ¼ Treffer-Punkte + ¾ **Wurfgüte** (Summe aus Trefferchance jedes Wurfs mal Ballwert, `bdWertTeile`), `punkteAnteil` 0,25. Der Torwart-Teil des Hockey-Shootouts entfällt (kein Torwart). |
| **Rangtreue-Kern** | Katalog 4.4: mit reinen Punkten bleibt das Spiel bei 0,78, erst die Wurfgüte hebt es. Im Motor gemessen: Abschnitt 2. |
| Umschlag, Messhebel | `formatByDisciplineId.basketballFormat = "dreier"` (nur im Dreier-Shootout gesetzt), Solo über `formatByDisciplineId.wertungsModus.basketball = "solo"`. Messhebel `window.__arena.basketballFormat("dreier" \| "standard" \| {…, wertung: "team"\|"solo", jeSeite} \| null)`, Lesesonden `basketballDreierStand()`, `basketballDreierBewegung(saat, jeSeite)`, `disziplinProbe(…, {dreierDiag: true})`. |
| PP, E1 | PPS-Referenz `basketball-pps-referenz.json` → `feldgroessenDreier` (+ `dreierHinweis`); C2-Anker `basketballDreier` (`pp-skala-kalibrierung.json`, Variante `dreier`); E1-Anker `duellDreier` (Punkte-Marge) und `duellDreierSolo` (Duell-Marge) in `ergebnis-skala-kalibrierung.json` (Leistungs-Anker lP5/lP50/lP95 aus `duell`, Regel defense). Gewählt über die Regel `"dreier"` (`ppFuerArenaBoxscoreEintrag`, `resolveArenaPpsReferenz`, `arenaPpsQuantile`) bzw. die Varianten `"dreier"`/`"dreierSolo"` (`ergebnisSkalaAnker`, `ppSkalaAnker`). Einträge erzeugt von `scripts/miss-basketball-dreier-anker.mjs` + `scripts/basketball-dreier-anker-eintragen.py`. |
| Anzeige | Die Halle der Basketball-Arena (Parkett, Linien, Körbe samt Netz), Heim links, Gast rechts; Ballständer (drei Bälle + Moneyball in Gold) und tiefe Bälle als Canvas-Zeichnung, Baelle im Flug mit Bogen, Netz und Ring, Ruf „+2 / +3 / Ring / daneben“ am Korb, Uhr über jedem Schützen (letzte 5 s rot, danach „letzter Ball“). HUD in der Leinwand: je Halbfeld ein Streifen mit den 22 Bällen des Duells (Treffer grün, Moneyball gold umrandet, tiefer Ball blau, Wurfgüte als Balken, gelbes Eck = Schnellfeuer), in der Mitte Uhr-Ring und „Duell i von n“. Figuren nur mit vorhandenen Animationen: walk, angriff (Wurf). Motor-Seite: Kopf (#score/#clock), Kaderkacheln (Impact, Punkte, Treffer/Würfe), Wertungstabelle und Endstand mit Spalten Pkt / Wü / Tr / Tr% / Güte / MB / 3er / SF / Imp / Eig. Arena-HUD des Hosts (`ArenaHudErlebnis.tsx`): Wertungsmaß-Band mit dem Satz des Dreier-Shootouts, Duell-Leiste („Duell i“), Spielerkarten „14 Punkte · 8/17 Treffer · Güte 12,3“, E1 mit den Dreier-Ankern, Impact mit der Dreier-Referenz. Tab-Tafel, Vollbild und Tastenhilfe laufen über dieselbe Lesesonde `hudErlebnis` wie im Hockey-Shootout. |

## 2. Abnahme: Rangtreue je Feldgröße

`OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node --basketball-format=dreier --je-seite=k 48 basketball`
(48 Spiele × 5 Kader, Saatstrom 1337; die Anker sind auf 500000 kalibriert):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| **rho je Spiel (Median)** | **0,942** | **0,945** | **0,923** | **0,919** | **0,921** |
| Spannweite über die Kader | 0,088 | 0,064 | 0,060 | 0,095 | 0,123 |
| rho Saison | 1,000 | 1,000 | 0,976 | 0,976 | 0,972 |

Jede Feldgröße über der Mindestschranke 0,75, über dem Ziel 0,80 und über dem angestrebten 0,85. Das liegt über der Modellerwartung
(0,80–0,88): die Validität ist hoch (die Rezepte sind die Matrix selbst), und die Wurfgüte nimmt dem Spielerwert fast alles Rauschen;
Slot-, Trait- und Formkanäle sind hier mitgerechnet (Kader der Live-Familie, `OLY_FORM_MODUS=echt`). Eine harte Grenze dazu: der
Spielerwert ist *nur* mit der Wurfgüte so treu — wer ihn auf reine Punkte stellt (`punkteAnteil` 1), landet nach dem Katalogmodell bei
rund 0,78.

## 3. Abnahme: Pp-Abweichung

`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs basketball 48 public/mockups/battle-mode.html --node --basketball-format=dreier --saat-versatz=0|10000000`:

| | Strom 0 | Strom 1e7 |
|---|---:|---:|
| **Pp-Abweichung** | **5,3** | **10,4** |
| spirit / intelligence / awareness | −0,9 / +0,3 / +0,7 | −1,5 / 0,0 / +1,3 |
| charisma / speed / dexterity | −0,5 / +0,5 / +0,5 | −1,2 / +1,9 / +1,0 |
| stamina / torment / power | +0,5 / +0,1 / −1,3 | +1,0 / −0,5 / −2,0 |
| health / will / determination | 0 | 0 |

Pflicht ≤ 25 und Ziel < 15 beide erreicht. Weg dorthin (n=48/32): Katalog-Konstanten **19,5 / 21,7** (speed +4,8/+5,7, power −2,7/−3,1,
spirit −3,1/−3,4: Tempo wirkte zu steil, Weite zu flach) → Tempo-Steilheit 0,024 → 0,016 und Weite 0,06 → 0,085: 6,4 → dazu Wurf 0,024 →
0,026 und Nerven 0,08 → 0,09: 5,8 (n=32) bzw. 5,3 / 10,4 (n=48). Der zweite Saatstrom liegt höher, weil jeder Strom nur 48 Spiele
trägt; beide unter 15.

## 4. Punkte, Remis, Spieldauer

`OLY_FORM_MODUS=echt node scripts/miss-basketball-dreier-anker.mjs 48` (Saatstrom 500000, 240 Spiele je Feldgröße):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| Durchgänge | 3 | 2 | 2 | 1 | 1 |
| Würfe je Spieler und Durchgang | 19,3 | 19,8 | 20,0 | 20,1 | 19,9 |
| Treffer-Punkte je Spieler und Durchgang | 13,6 | 13,7 | 13,6 | 15,0 | 14,2 |
| Remis Team-Score | 0,0 % | 0,4 % | 0,0 % | 0,0 % | 0,4 % |
| Remis Solo-Duelle | 4,2 % | 0,4 % | 6,7 % | 0,8 % | 11,3 % |
| PPS-Referenz p50 / p99,5 | 46,1 / 88,2 | 27,0 / 58,4 | 26,3 / 58,3 | 13,4 / 29,2 | 12,9 / 29,1 |
| C2 rTop / rMed | 5,40 / 1,38 | 5,44 / 1,38 | 5,49 / 1,38 | 5,55 / 1,38 | 5,54 / 1,38 |

**Spieldauer bei 1×** (kein `ZEIT_DEHNUNG` im Dreier-Shootout, 30 s sind 30 s Sendezeit; Messung `BD.dauer`): 2 je Seite 216 s, 3 je Seite
216 s, 4 je Seite 288 s, 5 je Seite 180 s, 6 je Seite 216 s — alle im Band 3 bis 5 Minuten (Spieldauer-Zielband, Chris 29.11.: mindestens 3,
etwa 3 bis 5, höchstens 6). Das Basketball-Feldspiel dauert zum Vergleich 5:56 (`ZEIT_DEHNUNG` 0,93).

## 5. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`: **GESAMT `14f05085891d` (93) unverändert**, alle Schutzsummen
unverändert (HOCKEY-SHOOTOUT `11d1c2281f61`, BASKETBALL-DEFENSE-ALT `b10903296381`, …). Neu, AUSSERHALB von GESAMT:
**`BASKETBALL-DREIER bb0e7dace388`** (6 Zeilen `spieleFeldspiel basketball/dreier <saat>` und `…/dreier-solo <saat>` für 1/7/42: Seitenstand,
Boxscore (Spielerwerte), Treffer-Punkte). Die Zeilen entstehen in `scripts/pruefe-wertung-fingerabdruck.mjs` über den Messhebel
`basketballFormat`.

## 6. Sichtprüfung (Motor-Seite)

**Ehrlich:** ein Dreier-Shootout-Spieltag ist in der App noch nicht startklar (der Stempel fehlt, Abschnitt 7), ein Dev-Server mit Live-Abbild wurde nicht aufgesetzt. Die Bilder kommen deshalb aus der **Motor-Seite** `public/mockups/battle-mode.html` (Live-Kader der ersten Paarung der Kader-Familie, Messhebel `basketballFormat`), aufgenommen mit `flock /tmp/oly-aufnahme.lock node scripts/screenshot-basketball-dreier.mjs` (dsf 2 am 1920er Viewport). Die Motor-Seite hat feste Breite (bei 2560 und 1710 dieselbe Leinwand wie bei 1920, Stichprobe `team-6v6-2560-lauf`, `team-6v6-1710-lauf`); das Arena-HUD des Hosts (Tab-Tafel, Vollbild, Tastenhilfe) ist dort nicht zu sehen. Belegt ist es über die Lesesonde `hudErlebnis` (`*-hud-sonde.json`: Duelle, Stand im Maß der Buchung, `basketballFormat: "dreier"`) und die Typen/Tests; **nicht im Bild geprüft**.

Bilder in `docs/design/basketball-dreier-bau-29-11/`: `team-6v6-1920-ansage|start|lauf|moneyball|tief|spaet|ende` (+ `-cv` nur Leinwand), Bewegungsfolge `team-6v6-1920-folge-01..10` (Abstand 0,45 s), `solo-4v4-1920-ende`, `team-2v2-1920-lauf`, `team-6v6-2560-lauf`, `team-6v6-1710-lauf`, `bewegungs-sonde.json`.

**Bewegungs-Sonde** (`basketballDreierBewegung`, je Feldgröße drei Saaten): **0 Sprünge**, größter Schritt 3,2–3,9 px je Tick, Zittern 0–2 je Spiel (Umdrehen am Ständer), **0 Stapel-Ticks** (nie zwei Figuren näher als 10 px). Wechsel zwischen Bank und Ständer laufen als Weg in der Pause.

**Korrekturschleife (selbst angesehen):**

| Befund | Korrektur |
|---|---|
| Eckständer bei ±72°: Schütze verschwand unter dem Mannschaftsschild der Leinwand, Uhr darüber unlesbar | Winkel ±60°, Uhr unter der Figur, wenn sie oben am Rand steht |
| Bank lief unter Mannschaftsschild und Spielstand-Band der Motor-Seite (Figuren verdeckt) | Bank bei Abstand 4,6 m + 0,85 m je Platz (zwischen Schild und Band) |
| Ständer als kleine Kisten kaum lesbar; Schnellfeuer-Marke überlagerte die Titelzeile des Streifens | Bälle und Ständer größer; Schnellfeuer als gelbes Eck im Feld |
| Seitenscroll „true“ im Bericht | Motor-Seite hat ihr eigenes Layout (Hockey-Shootout identisch); bei 2560 false |

**Mockup-Abgleich:** es gibt kein Mockup zum Dreier-Shootout (Konzept nur als Text). Drin: Halle, zwei Halbfelder, Ständer, Moneyball in Gold, tiefe Bälle, Uhr, Ruf am Korb, Ballstreifen je Schütze, Tabelle/Endstand mit Güte. Fehlt: PixelLab-Requisiten (Guthaben abgelaufen, Canvas-Platzhalter), Regel-Blatt, Einsatzliste-Hinweis.

## 7. Anschluss an die Formatwahl (für den App-Anschluss)

Der Motor erwartet für einen Dreier-Shootout-Spieltag im Kader-Umschlag (`formatByDisciplineId`, Typen in `arena-headless-runner.ts`,
`arena-node-runner.ts`, `arena-node-motor.mjs` ergänzt):

| Feld | Wert | Bedeutung |
|---|---|---|
| `basketballFormat` | `"dreier"` | nur gesetzt, wenn der Spieltag ein Dreier-Shootout ist; im Standard fehlt das Feld (Umschlag und Eingabe-Hash bleiben byte-gleich) |
| `wertungsModus.basketball` | `"solo"` | nur für Solo-Duelle; sonst fehlt es und der Motor wertet Team-Score |

Dazu muss die Verdrahtung (andere Baustelle):

1. `arena-eingabe-hash.ts`: `basketballFormat: "dreier"` in den Hash nehmen, wenn gesetzt (wie `hockeyModus`).
2. `lib/resolve/wertungs-modus.ts`: Basketball lässt Solo-Duelle nur im Dreier-Shootout zu (heute `zulaessig: ["team"]`), wie `hockeyWertungFuer`.
3. PP und E1: die Regel `"dreier"` an `ppFuerArenaBoxscoreEintrag` / `runBattleModeArenaMatchday` (`regel`), die E1-Variante `"dreier"` bzw.
   `"dreierSolo"` an `berechneDuellErgebnisE1` (`legacy-matchday-resolve-engine.ts`), `ArenaHudErlebnis.tsx` liest sie bereits aus der
   Motor-Lesesonde (`stand.basketballFormat`) und, sobald `regel` aus dem Stempel kommt, daraus.
4. Gebuchte Spieltage behalten ihr Format (gezeigt = gebucht) — das regelt der Stempel.

## 8. Tests

`tests/basketball-dreier-29-11.test.ts`: Anker/Referenz je Feldgröße, Wertungsmaß-Satz, Umschlag = Messhebel = Buchung, Team-/Solo-Stand,
jeder Spieler wirft in jedem Durchgang (kein Nicht-Teilnehmer), nie mehr als 31 Punkte je Durchgang, keine Sprünge.

## 9. Offen

1. Sichtprüfung in der echten App (Arena-HUD über der Leinwand) bei 2560/1920/1710 an einem Dreier-Spieltag, sobald der Stempel den Umschlag setzt.
2. App-Anschluss (Abschnitt 7): Stempel → `basketballFormat`, Solo-Zulassung, Regel `"dreier"`/E1-Variante in der Buchung, Eingabe-Hash.
3. Chromium-Parität (`tests/arena-node-runner-paritaet.test.ts`) hier nicht geprüft; Fingerabdruck und Messungen laufen über den Node-Motor.
4. Anker aus dem Motor gemessen (keine Battle-Saves mit Dreier-Shootout); Leistungs-Anker der E1 aus dem Feldspiel (defense) übernommen.
5. „Treffer“ = Treffer-Punkte (Ballwert 1/2/3) ist eine Lesart des Auftrags; strenge Lesart (jeder Treffer 1) = Konstante, danach Anker neu ziehen (Abschnitt 1).
6. KI-Aufstellung nach Dreier-Wert (wer an welchen Slot) ist nicht gebaut.
7. Requisiten (Ständer, Bälle, Halbfeld-Kulisse) per PixelLab, sobald wieder Guthaben da ist.
