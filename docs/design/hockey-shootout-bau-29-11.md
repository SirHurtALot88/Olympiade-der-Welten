# Hockey-Shootout: zweites Hockey-Format — Bau und Messung (29.11.)

Konzept: `hockey-shootout-konzept-29-11.md` (Chris, 29.11.: „bau das, alles mit deinen Empfehlungen“), Mockup
`public/mockups/hockey-shootout-29-11.html`, Zufallsmodell `scripts/miss-hockey-shootout-modell.mjs`. Gebaut auf dem Stand der
Hockey-Rollen (#1805, auf main gemergt), Branch `claude/hockey-shootout-bau-29-11`.

## 1. Was gebaut ist

| Baustein | Umsetzung |
|---|---|
| **Motor, eigener Baupfad** | `public/mockups/battle-mode.engine.js`, Block „HOCKEY-SHOOTOUT“ vor `hkWertTeile`. `bauFeldspiel` baut die Spieler wie immer (Slot, Form, Eignung, Rezept) und legt im Shootout die vier Kanaele des Budget-Rezepts in eine WeakMap (`HS_SKILL`); danach rechnet `hsBauen()` den ganzen Ablauf vorab (wie die Buehne), `stepFeldspiel` spielt ihn ab (`stepHockeyShootout`). Kein `fsLive`, keine Rollen (alle Feldspieler sind Schuetzen). Der Feldspiel-Pfad ist unveraendert (GESAMT gleich). |
| Ablauf | Je Team ein Torwart (gesetzter Torwart-Slot; ohne Slot der beste PARADE-Teilwert des Shootouts), alle anderen schiessen, abwechselnd Heim 1, Gast 1, Heim 2 …; **20 s je Schuetze**; Pucks bei 2,0 m hinter der Schusslinie, jeder weitere +1,6 m (zehn Pucks); wer den Puck vor Ablauf aufgenommen hat, darf noch schiessen. **2 bis 4 je Seite zwei Durchgaenge** (zweiter in umgekehrter Reihenfolge), 5 und 6 einer. **2 je Seite**: kein fester Torwart, jeder steht einmal im Tor (Schuetze 1 gegen den Zweiten des Gegners). Vorlauf 3 s, Pause 3,2 s je Fenster (Ansage, Wechsel), Nachlauf 2 s. |
| **Zwei Wege** | Platzierter Schuss (Primaerweg: zurueck zur Linie, lebt von GENAU, dazu HAERTE) und Direktschuss (Nebenweg: Schlagschuss vom Puck weg, nur bis 6 m hinter der Linie, lebt von HAERTE, Malus je Meter). Die Figur waehlt je Puck den Weg mit dem hoeheren Ertrag je Sekunde. Gemessen (6 je Seite, 240 Spiele): **19,1 % Direktschuesse**, kraeftige, langsame Spieler schiessen die ersten drei Pucks direkt. |
| Mechanik (Konstanten `HS_KONSTANTE`) | Tempo 7 m/s bei TEMPO 50, Puste-Abfall bis Fensterende 0,6 × exp(−PUSTE-Abstand), Aufnahme+Abzug 0,75 s ±30 %, **Anlauf** (`tempoSchuss` 1,4: wer mit Tempo kommt, schiesst schwerer zu halten — TEMPO und PUSTE wirken so stetig, nicht nur als Stufe in der Puckzahl), Torchance 0,30 gegen einen mittleren Torwart, Streuung 0,55 Logit. Torwart: die Torwart-Regel vom 22.11. (40 % PARADE + 60 % Eignung, Puste unter Dauerfeuer 4 je Schuss, Erholung 1/s ohne Schuss). |
| **Rezept** (Budget-Methode, Matrix nur gelesen) | TEMPO {speed 12, stamina 4, dexterity 4}, PUSTE {health 8, stamina 6, will 4, spirit 4, determination 2}, GENAU {health 10, torment 10, awareness 8, spirit 4, determination 2}, HAERTE {power 18, spirit 4} — jede Attribut-Zeile = Matrixgewicht. PARADE im Shootout = die Hockey-Matrix selbst (ein Kanal); die Torwart-Formel bleibt die vom 22.11. Kein Override, Matrix unangetastet. |
| **Spielerwert** | Schuetze ¼ Tore + ¾ Schussqualitaet (xG gegen einen mittleren Torwart); Torwart Basis + c × verhinderte Tore (¼ xG−Gegentore, ¾ Erwartung aus seiner Guete); bei 2 je Seite zaehlt der Torwartteil zum Schuetzen (nur c). **Torwart-Anker je Feldgroesse** (`twAnker`, Regression Schuetzenwert gegen Eignung, eigener Saatstrom 500000): 2: c 2,88 · 3: Basis 7,77 / c 1,76 · 4: 7,88 / 1,29 · 5: 3,96 / 0,99 · 6: 3,99 / 0,82. |
| **Wertung, ein Mass** | Team-Score = Tore (jedes Tor 1, keine Distanzpunkte), gleiche Summe = Remis. Solo-Duelle = Schuetze i gegen Schuetze i nach Toren (beide Durchgaenge), Torwart gegen Torwart nach Gegentoren (weniger gewinnt), je Duell 1 / ½ / 0; gleich viele = Remis. Seitenstand `hsSeiten()` = Kopf (#score), Endstand-Banner und Buchung (`spieleFeldspiel().seiten`, dazu `tore`, `hockeyModus`, `wertungsModus`). |
| Stempel | `lib/resolve/hockey-modus.ts`: `seasonState.hockeyModus = {seasonId, wechsel:[{ab, modus:"feld"\|"shootout"}], wertung}`. Spielplan: **Saison 1 Feldspiel, Shootout in den Saisons N ≥ 2 mit N mod 5 ∈ {2, 4}** (2, 4, 7, 9, 12, 14 …, Abstand abwechselnd 2 und 3); jede dritte Shootout-Saison (7, 14, …) Solo-Duelle, sonst Team-Score. Neues Spiel ab Saison 1, laufender Spielstand ab dem naechsten Saisonwechsel; Abfrage nur `hockeyModusFuer` / `hockeyWertungFuer` / `hockeyRegelFuer`. In beiden Stempelketten (`save-repository.ts`, `legacy-matchday-result-apply-service.ts`). |
| Rueckweg | `OLY_HOCKEY_MODUS=feld` (neue Saisons nie Shootout), Notbremse `aus-sofort` (ab dem naechsten gewerteten Spieltag); `shootout` = Testhebel (jede neue Saison). compose (Container + Build-Arg `NEXT_PUBLIC_OLY_HOCKEY_MODUS`), Dockerfile, `.github/workflows/oly-image.yml`, `.env.example` — neu BAUEN. |
| Umschlag, Hash | `formatByDisciplineId.hockeyModus = "shootout"` nur im Shootout (Feldspiel-Umschlag byte-gleich), Solo ueber `wertungsModus.hockey = "solo"` (`wertungsModusFuer` kennt Hockey im Shootout). Eingabe-Hash `hockeyModus: "shootout"` nur im Shootout. Messhebel `window.__arena.hockeyModus("shootout"\|"feld"\|{…, wertung, jeSeite}\|null)`, Lesesonden `hockeyShootoutStand()`, `hockeyShootoutBewegung()`, `disziplinProbe(..., {hockeyShootoutDiag})`. |
| PP, E1 | PPS-Referenz `hockey-pps-referenz.json` → `feldgroessenShootout` (eine Referenz fuer alle, der Torwart liegt ueber die Basis auf der Skala, `arenaPpsRolle` → feld); C2-Anker `hockeyShootout` (Variante `shootout`); E1-Anker `duellShootout` (Tor-Marge) und `duellShootoutSolo` (Duell-Marge), Leistungs-Anker aus `duell`. Gewaehlt ueber `hockeyRegelFuer` (Buchung, HUD) bzw. `hockeyModusFuer`/`hockeyWertungFuer` (E1 in `legacy-matchday-resolve-engine.ts`). |
| Anzeige | Feste Halbfeld-Ansicht, Tor rechts, Puck-Reihe links, beide Baenke oben, zwischen den Spielerkarten des Arena-HUD; Uhr ueber dem Schuetzen (letzte 5 s rot, danach „letzter Puck“), Ruf am Tor (TOR! / Parade / vorbei), Torlicht; HUD-Leiste in der Leinwand (Uhr-Ring, Treffer-Zaehler, Schussreihe mit TOR / P / × und Qualitaetsbalken, D = direkt, Torwart-Quote mit Puste). Figuren nur mit vorhandenen Animationen: walk (Ost, gespiegelt), angriff (Schuss), treffer (Parade). Motor-Seite: Kopf (#score/#clock), Kaderkacheln (Impact, Tore/Schuesse bzw. Paraden), Wertungstabelle und Endstand mit Spalten Rolle/Tore/Sch/xG/Dir/Par/GT/Fg%/Imp/Eig. Arena-HUD (`ArenaHudErlebnis.tsx`): Wertungsmass-Band mit dem Satz des Shootouts (Team-Score / Solo-Duelle), Duell-Leiste (Schuetze i, „Torwart · Gegentore“), Spielerkarten „3 Tore · 7 Schuesse · xG 2,4“ bzw. „11 Paraden · 6 Gegentore · 65 %“, Impact mit Shootout-Referenz, E1 mit den Shootout-Ankern, Taste S unveraendert. |

## 2. Abnahme: Rangtreue je Feldgroesse

`OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node --hockey-modus=shootout --je-seite=k 48 hockey` (48 Spiele × 5 Kader,
Saatstrom 1337; die Anker sind auf 500000 kalibriert):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| **rho je Spiel** | **0,813** | **0,809** | **0,896** | **0,846** | **0,863** |
| Spannweite | 0,344 | 0,312 | 0,190 | 0,124 | 0,127 |
| rho Saison | 1,000 | 0,943 | 0,976 | 0,927 | 0,958 |
| nur Feldspieler je Spiel | – | 0,778 | 0,882 | 0,790 | 0,824 |

Jede Feldgroesse ueber der Mindestschranke 0,75 **und ueber dem Ziel 0,80**. Der Wertungsmodus aendert die Spielerwerte nicht
(Solo-Duelle = dieselbe Rangtreue). Verlauf der Kalibrierung: erste Fassung (Modell-Konstanten, Anker geschaetzt) 6 je Seite 0,774;
mit Torwart-Ankern 0,82–0,89; nach der Pp-Runde (unten) die Tabelle.

## 3. Abnahme: Pp-Abweichung

`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs hockey 48 public/mockups/battle-mode.html --node --hockey-modus=shootout --saat-versatz=0|10000000`:

| | Strom 0 | Strom 1e7 |
|---|---:|---:|
| **Pp-Abweichung** | **12,0** | **12,3** |
| power / health / speed / spirit | −0,3 / −2,7 / +2,2 / −0,6 | 0,0 / −3,1 / +2,6 / −0,5 |
| torment / awareness / stamina | +1,3 / +1,7 / −0,4 | +1,1 / +1,2 / −0,4 |
| dexterity / determination / will | +0,8 / −0,5 / −1,5 | +1,4 / −0,3 / −1,7 |

Pflicht ≤ 25 und Ziel < 15 beide erreicht. Weg dorthin (n=24, Strom 0): Modell-Konstanten 40,5 (health +5,9, awareness +8,9, speed
−7,7, stamina −6,1: die Puckzahl ist eine Stufe — TEMPO/PUSTE wirkten lokal gar nicht, der Torwart las das PARADE-Rezept der Rollen mit
health/awareness) → Anlauf, Streuung der Aufnahme, Direktschuss bis 6 m, PARADE = Matrix, Torwartwahl nach dem Shootout-PARADE 17,0
→ Anlauf 1,4, Puste-Steilheit 0,07, Genau 0,031: 12,8. Kanal-Empfindlichkeit vorher mit einem Nachbau des Fensters geprueft (Gewinn je
Kanalpunkt ∝ Kanalsumme 20 : 24 : 34 : 22).

## 4. Torzahl, Remis, Spieldauer

`OLY_FORM_MODUS=echt node scripts/miss-hockey-shootout-anker.mjs 48` (Saatstrom 500000, 240 Spiele je Feldgroesse):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| Tore je Spiel | 32,4 | 24,9 | 34,3 | 21,5 | 26,0 |
| Remis Team-Score | 5,0 % | 4,2 % | 2,5 % | 5,0 % | 1,7 % |
| Remis Solo-Duelle | 17,9 % | 4,2 % | 4,6 % | 5,4 % | 4,2 % |
| PPS-Referenz p50 / p99,5 | 7,17 / 21,69 | 6,95 / 15,48 | 6,37 / 15,44 | 2,95 / 7,74 | 2,78 / 7,57 |
| C2 rTop / rMed | 4,95 / 1,38 | 5,30 / 1,38 | 5,37 / 1,38 | 5,50 / 1,38 | 5,59 / 1,37 |

Schuesse je Fenster (6 je Seite): 5: 2 %, 6: 25 %, 7: 59 %, 8: 13 %, 9: 0,4 % — kein Schuetze kam ueber den neunten Puck.
**Spieldauer bei 1×** (`node scripts/miss-spieldauer.mjs hockey --hockey-modus=… --saaten=1,7,42`; der Shootout laeuft ohne die
Hockey-Dehnung 2, 20 s je Schuetze sind 20 s Sendezeit): 6 je Seite **252 s** (250–256), 2 je Seite **202 s**, 4 je Seite **308 s**
(304–310); Bewegungs-Sonde 3 und 5 je Seite ~197 s. Alle zwischen 3 und 6 Minuten.

## 5. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node` auf main mit den Hockey-Rollen: **GESAMT `14f05085891d` (93)
unveraendert**, alle Schutzsummen unveraendert (HOCKEY-ROLLEN-ALT `9d5f54e16910`, HOCKEY-TORWART-ALT `cdc62aeea8e4`, …). Neu, AUSSERHALB
von GESAMT: **`HOCKEY-SHOOTOUT 11d1c2281f61`** (6 Zeilen `spieleFeldspiel hockey/shootout <saat>` und `…/shootout-solo <saat>`, je
Seitenstand, Boxscore und Tore).

## 6. Sichtpruefung (Motor-Seite)

**Ehrlich:** ein Shootout-Spieltag ist in der App noch nicht startklar (Saison 2 eines Battle-Spiels; der Live-Spielstand steht in einer
laufenden Saison ohne Stempel = Feldspiel), und ein Dev-Server parallel zu den Messungen war wegen der Speicher-Regel ausgeschlossen. Die
Bilder kommen deshalb aus der **Motor-Seite** `public/mockups/battle-mode.html` (eigener kleiner Dateiserver, Live-Kader der ersten Paarung
der Kader-Familie, Messhebel `hockeyModus`), aufgenommen mit `flock /tmp/oly-aufnahme.lock node scripts/screenshot-hockey-shootout.mjs`;
die Bildpaare baut `scripts/hockey-shootout-bildpaare.mjs`. Die Motor-Seite hat eine feste Breite: bei 2560 und 1710 ist die Leinwand
dieselbe wie bei 1920 (Stichprobe ohne Unterschied); das Arena-HUD des Hosts (Spielerkarten, Band, Duell-Leiste) ist dort nicht zu sehen,
es ist in `ArenaHudErlebnis.tsx` verdrahtet und per Typen/Tests geprueft, aber nicht im Bild.

Bilder in `docs/design/hockey-shootout-bau-29-11/`: Bildpaare Mockup | Motor `paar-lauf-1920`, `paar-tor-1920`, `paar-parade-1920`,
`paar-ansage-1920`, `paar-endstand-1920`, `paar-solo-1920`, `paar-solo-endstand-1920`, `paar-lauf-2560`, `paar-lauf-1710`; Bewegungsfolge
`team-6v6-1920-folge-01/04/07/10` (aus zehn Bildern im Abstand 0,45 s, Fenster 3); Feldgroessen `team-2v2-1920-lauf-cv`,
`team-3v3-1920-lauf-cv`; Endstaende `team-6v6-1920-ende`, `solo-6v6-1920-ende`; `bewegungs-sonde.json`.

**Bewegungs-Sonde** (`hockeyShootoutBewegung`, je Feldgroesse drei Saaten): **0 Spruenge** (kein Schritt ueber 12 px je Tick), groesster
Schritt 5,0–5,5 px; Richtungswechsel 74–144 je Spiel = das Umdrehen am Puck und an der Linie (zwei je Schuss, kein Zittern); zwei Figuren
naeher als 10 px in 0,4–0,5 % der Ticks (Wege kreuzen sich beim Wechsel Bank ↔ Linie ↔ Tor, kurz). Wechsel zwischen Bank, Schusslinie und
Tor laufen immer als Weg in der Pause, nie als Sprung.

**Korrekturschleife (selbst angesehen):**

| Befund | Korrektur |
|---|---|
| Szene lag links (Puck-Reihe bis an den Rand), rechts ein Drittel leer — unter den Spielerkarten des HUD | Welt −17,5 … +9,5 m auf 19–85 % der Breite, Baenke mittig oben |
| Torwart stand auf der Torlinie im Netz | Torwart 1,5 m vor der Torlinie im Torraum |
| Bankname oben wurde vom Live-Stand-Band („Siegchance … Prognose“) der Motor-Seite verdeckt | Bankname unter die Bank |
| Kopfband der Leinwand zeigte nach einem Neuaufbau den alten Endstand, „6 im Kampf“ unter den Teamnamen | Bug, Kaderkacheln und Teamzeile werden im Shootout-HUD-Takt mitgefuehrt, „im Kampf“ entfernt, Zusatz „Tore“/„Duelle“ |
| Kaderkacheln unter dem Feld zeigten 0 (Feldspiel-Zaehler) | Kachel = Impact der Buchung, Zeile „4 T · 7 S“ bzw. „16 P · 12 GT“ |
| Endstand-Banner | „Unentschieden — 12 : 12 Tore · Team-Score“ bzw. „3 : 3 Duelle · Solo-Duelle“ (gezeigt = gebucht) |

**Mockup-Abgleich (drin / angepasst / fehlt):**

| Mockup-Feature | Stand |
|---|---|
| Stand oben, Fenster „5 von 10“, Wertungsmodus-Marke, E1 | **drin** (Motor-Kopf; im Arena-HUD Band + E1 mit Shootout-Ankern) |
| Duell-Leiste (Schuetze i, Torwart · Paraden) | **angepasst**: im Arena-HUD als Duell-Leiste; Torwart-Duell nach **Gegentoren** (das gebuchte Mass), nicht Paraden |
| Uhr je Schuetze als Ring + klein ueber der Figur, rot ab 5 s, „letzter Puck“ | **drin** |
| Treffer-Zaehler (Tore, Schuesse, xG) | **drin** (HUD-Leiste: Fenster und Spiel) |
| Schussreihe (Entfernung, TOR/P/×, Qualitaetsbalken, DIREKT) | **drin** (D = direkt) |
| Torwart-Quote (Fangquote, Paraden, Puste) | **drin** |
| Spielerkarten mit Tore/Schuesse/xG und Impact gegen Erwartung | **drin** im Arena-HUD (nicht auf der Motor-Seite) |
| Ablauf-Leiste (zehn Fenster anklickbar), Tasten N (naechster), R (Regeln), E (Endstand) | **fehlt**: keine Sprungsteuerung im Motor (gezeigt = gebucht; Springen braeuchte eine eigene Wiedergabe-Steuerung) |
| Ansage-Tafel mit Countdown vor jedem Fenster | **angepasst**: Uhr-Zeile „Ansage“, Schuetze laeuft an die Linie; keine eigene Tafel |
| Regel-Blatt | **fehlt** (Regeln stehen im Band, in der Tabellen-Fusszeile und hier) |
| Requisiten Huetchen, Torlicht, Puck-Eimer, Bank, Halbfeld-Kulisse, Zeitnehmer-Tafel | **fehlt als PixelLab-Requisit** (nicht bestellt, Guthaben abgelaufen): Canvas-Platzhalter (Huetchen, Torlicht, Brett-Bank) auf der vorhandenen Eis-Kulisse `hockey/eis`; Tor aus `zeichneTor` |
| Puck im Netz hinter dem Tor-Sprite | **angepasst**: Puck auf der Netzflaeche (das Tor ist Canvas, keine vordere Ebene noetig) |
| Einsatzliste-Hinweis „Shootout: ein Torwart, alle anderen schiessen; Rollen ruhen“ | **fehlt** (Einsatzliste nicht angefasst; der Wertungsmodus erscheint dort ueber `wertungsModusFuer`) |

## 7. Tests

`tests/hockey-shootout-29-11.test.ts` (Stempel, Spielplan, Rueckweg, Notbremse, Umschlag, Solo, Anker/Referenz, Motor: Umschlag =
Messhebel, Stand = Tore bzw. Duelle, Torwart schiesst nicht, Durchgaenge, keine Spruenge); `tests/hockey-rollen-format.test.ts` liest seit
dem Shootout `hockeyRegelFuer` im HUD und in der Team-Punkte-Buchung. Gruen: die betroffenen Format-/Stempel-/Anker-/HUD-Suiten (≈ 600
Tests), `npx tsc --noEmit -p tsconfig.next.json`, `scripts/fahre-quelltext-waechter.ts` bis auf `arena-kulisse-motor` (Playwright-Browser
`chromium_headless_shell-1223` fehlt in dieser Umgebung) und `battle-mode-arena-ausfall-sichtbar` (Chromium-Start in dieser Umgebung).

## 8. Offen

1. Sichtpruefung in der echten App (Arena-HUD ueber der Leinwand) bei 2560/1920/1710 an einem Shootout-Spieltag — die Motor-Seite deckt
   Szene, Bewegung und Leinwand-HUD ab, nicht die Host-Ueberlagerung.
2. Chromium-Paritaet (`tests/arena-node-runner-paritaet.test.ts`) hier nicht pruefbar (Browser-Version); Fingerabdruck ueber den Node-Motor.
3. Anker aus dem Motor gemessen (keine frischen Battle-Saves mit Shootout); Leistungs-Anker der E1 aus dem Feldspiel uebernommen.
4. Requisiten (Huetchen, Torlicht, Puck-Eimer, Bank, Halbfeld-Kulisse; Konzept 9–11 Generationen) sobald wieder PixelLab-Guthaben da ist.
5. KI-Aufstellung nach Shootout-Wert (Konzept 6.4: Torwart = bester Torhueter, dessen Schuetzenwert am wenigsten fehlt) ist **nicht**
   gebaut — die KI setzt den Torwart wie im Feldspiel.

## Sichtprüfung in der App (29.11., echte Arena)

Aufnahmen aus der laufenden App (Dev-Server auf einer Kopie des Live-Abbilds, Shootout per `OLY_HOCKEY_MODUS=shootout`, Hockey auf Spieltag 1 gelegt, Vorlauf per Node-Quick-Sim), 1920×1080, 2560×1440, 1710×1112; Bildpaare Mockup | App unter `docs/design/hockey-shootout-bau-29-11/app-paar-*.jpg` (Skript `scripts/hockey-shootout-bildpaare-app.mjs`). Der Hockey-Spieltag im Spielstand hat 2 Schützen je Seite (Schedule `playerCount` 2), also ein 2-gegen-2 mit zwei Durchgängen.

**Befund vor der Korrektur:** Eis und Figuren nutzten nur etwa 70 % der Leinwandbreite (links und rechts leere Kulisse), Bank-Bretter liefen quer durch die Oberkörper, die Namensschilder der Bank überlappten sich im Endstand, „TOR!“ verdeckte die Torwart-Marke.

**Korrekturen (nur Zeichnung in `zeichneHockeyShootout`, Welt und Ablauf unberührt):**
- Weltachse auf 5 % bis 98 % der Leinwandbreite gespreizt (`HS_PX` 30,3 auf 40,5); die Spielerkarten decken nur die obere Bildhälfte, die Szene liegt darunter.
- Figuren, Schatten, Ring und Namensschild um Faktor 1,2 (`HS_K`) vergrößert.
- Bank-Brett unter die Füße, Namensschilder der Bank gestaffelt, Bank-Beschriftung tiefer, „TOR!/Parade“-Ruf höher.
- Fingerabdruck unverändert: GESAMT `14f05085891d`, `HOCKEY-SHOOTOUT 11d1c2281f61`.

**Liste:** drin: Ansage, laufendes Fenster, Tor, Parade, Endstand, Team-Score und Solo-Duelle, Spielerkarten per Taste S ein-/ausblendbar (geprüft bei 1710), kein Seitenscroll, keine doppelten Knöpfe, Rolle (Schütze/TW) am Schild, Duell-Leiste und Schussreihe. Angepasst: Szene als Halbfeld auf der PixelLab-Eiskulisse statt Vollbild-Eis des Mockups; Cones/Tor/Torlicht sind Canvas-Platzhalter. Fehlt: PixelLab-Requisiten (nicht bestellt), Ablauf-Leiste und Regeln-Knopf des Mockups.
**Offen:** die rote Markierung zeigt den als Nächstes aufzunehmenden Puck, nicht den gerade geschossenen (Semantik, kein Fehler); der Toast „Spieltag wird gewertet“ überdeckt kurz die Bedienleiste (allgemeines Arena-Verhalten, nicht Hockey).
