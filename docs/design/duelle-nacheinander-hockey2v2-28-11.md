# Duelle nacheinander (s) und Hockey 2 gegen 2: gezeigt = gebucht am Tor (x), 28.11.

Branch `claude/duelle-hockey-28-11`, aufgebaut auf `claude/0bh-remis-timetrial` (#1756, „Ein Maß“).
Wertungs-Fingerabdruck: **GESAMT `bcabd8088b9d` (93 Einträge), vorher wie nachher identisch** (`node
scripts/pruefe-wertung-fingerabdruck.mjs --node`, vollständiger `diff` leer, alle sieben Schutzsummen gleich).
Beide Aufträge sind reine Anzeige. Die einzige Mechanik-Frage (Defensive Wall, Abschnitt 3) bleibt ein abgeschalteter
Prototyp: gemessen fällt Hockey damit unter die Mindestschranke.

## 1. Auftrag s: Duell für Duell statt Ping-Pong

Chris (27.11.): „du musst aufhören wenn spieler nacheinander dran sind immer hin und her zu springen wie bei tennis dass
mal ein duell erst zu ende gespielt wird, bei breaking machst du das auch oft ich weiß nicht wo noch aber es soll duell
für duell gespielt werden! sonst verliert man den überblick“.

### 1.1 Durchsicht aller Paarungs-Disziplinen

| Disziplin | Heute | Wo liegt die Verschachtelung | Ergebnis |
|---|---|---|---|
| Tennis | Runde 1 auf Platz 1–6, dann Runde 2 auf Platz 1–6 … | nur Anzeige (Warteschlange, `bauBuehne()` :23301 auf dem Ausgangsstand) | **umgestellt** |
| Speed-Schach | Zug 1 an Brett 1–6, dann Zug 2 … | Anzeige, aber eine Buchung hängt an der Reihenfolge (S-F1, :30040, s. 1.3) | **umgestellt**, Buchung vorab |
| Fechten | schon Staffel seit F-F1 (Gefecht für Gefecht) | – | Kamera/Ticker an dieselbe Regel gehängt |
| Gewichtheben | schon Duell für Duell (`baueHebenDuelle`) | – | unverändert |
| Breaking (Tag-Team) | Gang A peinigt / B hält aus, danach verdeckter Wechsel, jeder kommt mehrmals dran | **im Motor** (Wechsel und Eskalation je Umlauf sind die Regel) | nicht angefasst, s. 1.5 |
| Wettessen | alle gleichzeitig (Coney-Island-Tafel) | Format | unverändert |
| I-Spy, Eiskunstlauf, Showcase | keine Paarungen bzw. schon Startreihenfolge | – | unverändert |

### 1.2 Was gebaut ist (`public/mockups/battle-mode.engine.js`)

- **Warteschlange je Duell.** `bauBuehne()` baut für Tennis und Speed-Schach dieselbe Warteschlange wie bisher und sortiert
  sie danach stabil nach Duell (`duellQueueSortieren()`: Rubber, sonst Brett; das Davis-Cup-Doppel ist ein Duell). Gleiche
  Einträge, gleiche Länge, gleiche Gesamtdauer, kein `rr()`. Innerhalb eines Duells bleibt die Folge a-Runde-r, b-Runde-r,
  … – die Gegen-Gates in `stepBuehne()` (`gegner.aktuell>=u.aktuell`) sehen dieselben Zustände.
- **Kamera.** `duellLaufendesBrett()` (Schlüssel des zuletzt enthüllten Eintrags) bestimmt den Fokus in
  `duellFokusWaehlen()` (Tennis, Fechten; vorher :34948 alle drei Sekunden das knappste Brett) und `zeichneSchach()`
  (:39161); der Klick-Pin in Schach gewinnt weiter.
- **Ticker.** Bei der ersten Enthüllung eines Duells: „Duell 2 von 6: A gegen B (Platz 2).“ Am Ende jedes Duells hängt an
  die bestehende Ergebniszeile „Zwischenstand nach Duell 2 von 6: 1 : 1 Plätze.“ (`buehneStand()`, dieselbe Zählung wie
  Kopfzeile und Endstand). Die Mannschafts-Leiste (Häkchen je fertigem Platz) bleibt die Liste der abgeschlossenen Duelle.
- **Messhebel** `window.__arena.duellReihenfolge("parallel"|"nacheinander")` und `duellEnthuellungsFolge(d, saat)`.

### 1.3 Speed-Schach: das Remis als Mannschaftstaktik bleibt bit-gleich

S-F1 bietet ein Remis an, wenn das Brett ausgeglichen ist **und** die bereits entschiedenen übrigen Bretter gleichauf
liegen. Das hängt an der Reihenfolge: Brett für Brett sind beim vierten Brett schon drei Bretter fertig, parallel kaum
eins. Damit die Buchung gleich bleibt, rechnet `schachRemisVorab()` die parallele Folge vorab trocken durch (nur
`aktuell`, `vizSchachAufgegeben`, `schachRemis`, dieselben drei Prüfungen, kein `feed()`, kein `rr()`, danach jeder
Teilnehmer exakt wie vorher) und merkt sich je Brett den Zug, an dem das Remis fiel (`schachRemisPlan`). Die Prüfungen
stehen dafür als geteilte Funktionen `schachVorzeitigFuehrend()`, `schachRemisLokal()`, `schachRemisTeamGleichauf()`.
Der Ticker sagt bei Brett-für-Brett nur noch „ausgeglichenes Endspiel: beide Seiten sichern den halben Punkt“ (der
Mannschaftsstand, auf den sich der alte Satz bezog, ist dann nicht der gezeigte).

### 1.4 Abnahme

- Fingerabdruck GESAMT `bcabd8088b9d` unverändert (auch `spieleBuehneDuell tennis|speed-schach` und `spiele …` je Saat).
- Gegenprobe parallel gegen nacheinander: 1680 Spiele (Tennis und Speed-Schach, Einzelkader plus 4 Varianten × Feld
  6/5/4/3/2 × 40 Saaten), `spieleBuehneDuell` und `spiele` byte-gleich, 0 Abweichungen; darunter 386 Spiele mit halben
  Punkten (Remis kommt also vor).
- Wächter `tests/duelle-nacheinander-hockey-puck.test.ts` (s): Folge je Duell zusammenhängend und aufsteigend, Kamera folgt
  ihr, alte Folge wechselt > 20-mal; Wertung in beiden Reihenfolgen gleich über 3 Kader × 3 Feldgrößen × 12 Saaten.

### 1.5 Breaking: offen für Chris

Beim Tag-Team liegt der Wechsel im Motor: nach jedem Gang dürfen beide Teams verdeckt wechseln, jeder kommt mehrmals
dran, die Geräte eskalieren je Umlauf (`baueTagTeam()`). Die Warteschlange ist dort schon chronologisch – was „hin und
her“ wirkt, ist die Regel selbst. Ein „Duell bis zur Aufgabe, dann das nächste Paar“ wäre das alte Gauntlet-Format
(Rückweg `OLY_BREAKING_FORMAT=alt`) oder eine neue Regel; beides verändert die Wertung und braucht Chris' Entscheidung.
Vorschlag für die Frage: Tag-Team behalten, aber ein Paar bleibt im Ring, bis einer aufgibt oder beide ihre Standzeit
voll haben (Wechsel nur danach) – Konzept, Messung, Stempel.

## 2. Auftrag x, Teil 1: Puck optisch im Tor, zählt nicht, teleportiert

Chris (27.11.): „im 2v2 ist der puck gerade 2x quasi ins tor geflogen optisch aber es hat nicht gezählt und er ist
daneben teleportiert“.

### 2.1 Ursache

- `wirf()` (`battle-mode.engine.js:16123` auf dem Ausgangsstand): jeder Hockeyschuss, der nicht an einem Feldspieler hängen
  bleibt, fliegt mit `flugNach={x:korbXVon(seite),y:H/2}` – **die Tormitte auf der Torlinie** –, gleich ob `hockeySchussAusgang()`
  „tor“, „fest“/„abpraller“ (Parade) oder „vorbei“ entschieden hat. Die Anzeige (`fsBall` in `stepFeldspielLive()`,
  :17995) interpoliert linear dorthin: jeder Schuss sah aus wie ein Tor.
- `loeseHockeySchuss()` setzt den Puck danach an seinen Ruheort (`ball.frei`): „vorbei“ hinter das Tor (±46 px), Abpraller
  vor den Torraum oder an die Seite, Block 20–60 px neben den Blocker (:17080–17130). Die Anzeige sprang in einem Tick
  dorthin (`fsBall={…x:f.x,y:f.y}`, :18010): der Teleport.
- **Warum vor allem im 2 gegen 2:** `bestimmeTorwaerter()` setzt erst ab drei Spielern einen Torwart (:13673). Ohne Torwart ist jeder
  nicht verwandelte, nicht geblockte Schuss „vorbei“ – also flog jeder Fehlschuss sichtbar ins leere Tor.
- Nebenbefund: Feldspieler laufen im Motor bis an und über die Torlinie; ein geführter Puck oder ein Pass konnte so
  zwischen den Pfosten im Netz gezeichnet werden.

### 2.2 Fix (reine Anzeige)

- `hockeySchussAnzeigeZiel(flug)`: „tor“ über die Linie zwischen den Pfosten ins Netz, „fest“/„abpraller“ in den Torwart
  (nie hinter die Linie), „vorbei“ neben den Pfosten auf die Torlinie (der Weg kreuzt sie nie zwischen den Pfosten),
  „geblockt“ wie bisher zum Blocker. Der Zielpunkt hängt in einer `WeakMap` am Flug, `flug.nach`/`flug.dauer` bleiben
  unberührt (der Motor liest sie für Torwart-Stellung und Abpraller-Ort).
- `hockeyPuckGleiten()`: ein neu freier Puck gleitet in 0,12–0,35 s Spielzeit vom zuletzt gezeigten Ort an seinen Ruheort.
- `hkAusDemNetz()`: ein geführter Puck, ein Pass oder ein Fehlschuss liegt in der Anzeige nie im Netz (wird vor die Linie
  bzw. hinter die Rückwand geschoben); nur ein Tor-Schuss darf hinein.
- Messhebel `window.__arena.hockeyPuckBild("alt"|"neu")` (nur für den Vorher-Nachweis), Sonde `hockeyTorSonde(saat)`.

### 2.3 Abnahme

`hockeyTorSonde` zählt, wie oft der **gezeigte** Puck im Netz liegt (zusammenhängende Ticks einmal) und wie oft ein neu
freier Puck mehr als 40 px auf einmal springt; Kader-Familie Varianten 0–1, je 6 Saaten:

| Feld | Anzeige | im Netz gezeigt | Tore gebucht | gezeigt, nicht gezählt | gezählt, nicht gezeigt | Sprünge > 40 px |
|---|---|---:|---:|---:|---:|---:|
| 2 gegen 2 | alt | 343 | 211 | 138 | 6 | 772 |
| 2 gegen 2 | neu | 211 | 211 | 0 | 0 | 0 |
| 3 gegen 3 | alt | 10 | 121 | 0 | 111 | 679 |
| 3 gegen 3 | neu | 121 | 121 | 0 | 0 | 0 |
| 6 gegen 6 | alt | 30 | 94 | 1 | 65 | 664 |
| 6 gegen 6 | neu | 94 | 94 | 0 | 0 | 0 |

(Alt mit Torwart: die Tormitte liegt genau auf der Linie, ein Tor war deshalb oft gar nicht als „im Netz“ zu sehen.)
Fingerabdruck unverändert. Wächter im selben Testfile: gezeigt = gebucht und 0 Sprünge für 2/3/6 je Seite, dazu die
Gegenprobe mit der alten Anzeige.

Bewusst nicht geändert: nach einer gehaltenen Scheibe („fest“) und nach einem Tor folgt ein Bully – Spieler und Puck
werden dort wie bisher an den Bullypunkt gesetzt (Spielunterbrechung, kein Flug).

## 3. Auftrag x, Teil 2: Defensive Wall bleibt hinten – Prototyp, aus

Chris (27.11.): „wenn man eine defensive wall als slot hat sollte der spieler dann nicht eher hinten bleiben decken und
versuchen zu tacklen und an den ball zu kommen?“

**Prüfung:** Der Slot wirkt heute nur über Attribut-Aufschläge (`slotAufschlag`). Gelaufen wird wie jeder Feldspieler:
mit eigener Scheibe auf einen Formationsplatz vor dem **gegnerischen** Tor (`SLOTS_HOCKEY`), ohne Scheibe Manndeckung.
Im 2 gegen 2 ohne Torwart bleibt dadurch niemand hinten. Die Rolle tut also nicht, was ihr Name verspricht.

**Prototyp** (`hkWallZiel()`, Messhebel `window.__arena.hockeyWall(true)`, im Standard **aus**): mit eigener Scheibe hält
die Defensive Wall die eigene Hälfte (40 % der Eislänge vor dem eigenen Tor, seitlich zum Puck versetzt); hat der Gegner
die Scheibe in der eigenen Hälfte, geht sie auf den Träger (Check/Stockcheck über die vorhandene Steal-Logik), sonst steht
sie im Slot vor dem eigenen Tor; eine freie Scheibe jagt sie nur in der eigenen Hälfte.

**Messung** (Node-Motor, Kader-Familie, je Slot im Rundlauf eine Defensive Wall je Team):

| | aus (heute) | Prototyp an |
|---|---:|---:|
| rho je Spiel (Median, 48 Spiele × 5 Varianten) | 0,779 | **0,706 – unter der Schranke 0,75** |
| davon nur Feldspieler | 0,761 | 0,681 |
| rho Saison | 0,888 | 0,853 |
| Tore je Spiel 2 gegen 2 / 4 gegen 4 / 6 gegen 6 | 17,9 / 7,1 / 9,3 | 15,3 / 6,4 / 6,7 |
| Pp-Abweichung (einflussVon, Node, n = 6, Saatstämme 0 / 7919) | 46,1 / 29,5 | 164 / 34,6 |

**Folgerung:** Die Verhaltensänderung allein kostet über 0,07 rho je Spiel: eine Defensive Wall, die hinten bleibt, sammelt
weniger Punkte, Vorlagen und Schüsse, und der Boxscore-Wert misst Abwehrarbeit kaum. Live gehen kann das erst mit einem
Abwehr-Kanal im Spielerwert (z. B. verhinderte Schüsse/Checks im Raum vor dem eigenen Tor) – also Konzept → Chris → Bau,
wie in seinem Auftrag vorgesehen. Deshalb **kein Stempel, kein Rückweg-Schalter, Fingerabdruck nicht bewegt**; der
Prototyp bleibt als Messhebel für diese Runde im Motor. Offene Fragen an Chris:

1. Soll die Defensive Wall mit eigener Scheibe an der eigenen blauen Linie bleiben (sicher, wenig Angriff) oder an der
   gegnerischen blauen Linie (realistischer „Point“)?
2. Darf der Spielerwert in Hockey einen Abwehr-Kanal bekommen (verhinderte Schüsse, Checks in der eigenen Zone), damit die
   Rolle nicht in der Rangtreue verschwindet? Ohne den bleibt rho unter 0,75.
3. Power Forward („geht vors Tor“) und die Slots in Football/Basketball/Fußball gleich mit prüfen (Laufweg-Modul von
   Basketball als Vorlage)?

### 3.1 Zur Pp-Zeile

Kleine Stichprobe (n = 6 je Saatstamm, ohne `OLY_FORM_MODUS=echt`, Node-Motor statt `messe-arena-einfluss.mjs`, das nur
Chromium kennt) – schon die heutige Regel streut dort 29,5 bis 46,1, die Zahlen taugen nur als Richtungsvergleich. Der
Prototyp verschlechtert beide Stämme, einen davon drastisch (164): das Hinten-Bleiben koppelt den Wert einer Rolle von
ihren Attributen ab. Für eine echte Abnahme gehört die Messung mit größerem n und `OLY_FORM_MODUS=echt` in die Bau-Runde.

## 4. Dateien

- `public/mockups/battle-mode.engine.js` – Warteschlange/Kamera/Ticker der Duelle, `schachRemisVorab()`, Hockey-Schuss-
  Anzeige, Gleitweg, `hkAusDemNetz()`, Sonden und Messhebel, Prototyp `hkWallZiel()` (aus).
- `tests/duelle-nacheinander-hockey-puck.test.ts` – Wächter für beide Aufträge.

Offen: Aufnahmen aus der echten App (Tennis, Speed-Schach, Hockey 2 gegen 2) bei 1920×1080 und 2560×1440 – in dieser
Sitzung bewusst kein Dev-Server (Speicher); alle Nachweise laufen über den Node-Motor.
