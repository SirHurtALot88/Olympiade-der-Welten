# Rollen, die wirken: Hockey (und die gemeinsame Rollenlogik der Feldspiele) (Konzept, 28.11.)

**Status: Konzept zur Abnahme durch Chris. Nichts davon ist gebaut.** Schwesterkonzept: `basketball-konzept-28-11.md` (dieselbe
Rollenlogik, dort mit Help Defense). Vorgeschichte: `hockey-torwart-22-11.md`, `hockey-opus-review-nhl.md`; der Befund zum 2-gegen-2
stammt aus `duelle-nacheinander-hockey2v2-28-11.md` Abschnitt 3 (anderer Branch, hier nur aus der Zusammenfassung des Projektmanagers
übernommen, nicht selbst nachgemessen).

Chris am 28.11., wörtlich: „Hockey ja konzept machen! und ab 3 spielern pro team soll es ja eh einen torwart geben dann müsste es
besser sein, aber bei 2 spielern müsste es ja einen offensiven und einen defensiven geben und spieler sollen sich immer ihrer rollen
entsprechend verhalten – wie beim basketball mit help defense etc -> heißt nicht dass derjenige nie scored oder so aber der fokus
liegt halt auf defense was derjenige priorisiert und ggf auch sehr gut kann. weil das würde dann deutlich mehr tiefe geben wenn ich
nen >80er spieler habe ob ich den als scorer playmaker oder defensive menace einsetze muss sich ja auswirken oder nicht?“

## 1. Befund

| | |
|---|---|
| Slots heute | Power Forward, Defensive Wall, Goaltender, Playmaker, Transition Runner, Slot Finisher. Jeder Slot gibt Attribut-Aufschläge (`slotAufschlag`), sonst nichts. Nur der Goaltender verhält sich anders (steht im Tor, eigene Wertformel) |
| Verhalten | „Defensive Wall“ läuft wie jeder Feldspieler. Ob der Manager einen Spieler als Scorer oder als Mauer aufstellt, sieht man im Spiel nicht |
| Wertformel Feldspieler | `Tore×g + xG×g + Vorlage 2 + zweite Vorlage 1,5 + Schüsse 0,3 + eroberter Puck 0,5 + Block 0,5 + Abpraller 0,2 − Verlust 0,2 − Strafminuten 0,2`. **Abwehr zählt fast nichts:** ein geblockter Schuss ist ein Sechstel eines Schussversuchs mit Tor wert |
| Prototyp (28.11.) | „bleibt hinten / geht auf den Puckführer“ im 2-gegen-2: rho je Spiel **0,779 auf 0,706**. Ursache: der defensive Spieler kommt seltener zum Schuss, sein Wert fällt, seine Eignung bleibt. Die Rolle nimmt ihm Wert, ohne ihm einen anderen Kanal zu geben |
| Torwart | nur, wenn der Slot Goaltender besetzt ist (`bestimmeTorwaerter`), nicht automatisch nach Feldgröße |

Matrix Hockey: Power 18, Health 18, Speed 12, Spirit 12, Stamina 10, Torment 10, Awareness 8, Determination 4, Dexterity 4, Will 4.

## 2. Grundsatz: Rollen-Parität

**Die Rolle verschiebt, WO der Wert eines Spielers entsteht, nicht WIE VIEL.** Daraus folgt eine Reihenfolge, die der Prototyp
umgedreht hatte:

1. **Erst die Wertung** (Abwehr-Ereignisse zählen, leise und über Erwartungswerte), **dann das Verhalten.** Ohne Abwehr-Kanal
   senkt jedes defensive Verhalten die Rangtreue zwangsläufig.
2. **Parität als Messgröße:** derselbe Spieler, nacheinander in jede Rolle gestellt, erzielt im Mittel über viele Spiele denselben
   Wert (Ziel ±10 %). Dann ist die Rollenwahl eine echte Entscheidung (was braucht mein Team?) und kein versteckter Malus.
3. **Fokus, kein Verbot:** die Rolle gewichtet Entscheidungen (Position, Laufweg, Abschluss oder Pass, vor oder zurück). Ein
   defensiver Spieler schießt, wenn er frei steht; er sucht den Schuss nur nicht.
4. **Primär- und Nebenweg je Rolle:** der Primärweg liest die Attribute, die die Matrix schwer gewichtet; der Nebenweg löst
   dieselbe Aufgabe über andere Attribute, aber schlechter. Die Matrix bleibt unangetastet.

## 3. Rollen im Hockey

| Rolle | Slots | Verhalten (Fokus) | Primärweg | Nebenweg | Wert entsteht über |
|---|---|---|---|---|---|
| **Scorer** | Slot Finisher, Power Forward | sucht den Slot vor dem Tor, schießt früh, geht auf Abpraller; Rückweg spät | Power, Torment, Health (`ABSCHLUSS`, `SCHUSS_NAH`) | Speed (Konter, `SCHUSS_FERN`) | Tore, erwartete Tore, Abpraller |
| **Playmaker** | Playmaker, Transition Runner | trägt den Puck durch die neutrale Zone, sucht den Pass in den Slot, hält die Scheibe | Spirit, Speed, Stamina (`AUFBAU`) | Awareness, Determination (`TECHNIK`) | Vorlagen, **erwartete Vorlagen** (xG des Schusses nach seinem Pass, auch wenn er nicht fällt), Zoneneintritte |
| **Defensive** | Defensive Wall | bleibt zwischen Puck und eigenem Tor, steht in der Schusslinie, checkt den Puckführer, klärt; geht nur mit vor, wenn die Scheibe sicher ist | Health, Power (Körper: Check, Schussblock, `ZWEITCHANCE`) | Speed, Will (`ABWEHR`: Stockarbeit, Passweg) | **verhinderte erwartete Tore**, Blocks, Checks mit Puckgewinn, Befreiungen, abgefangene Pässe |
| **Torwart** | Goaltender | wie heute (Regel vom 22.11.) | `PARADE` + Eignung | | Paraden gegen erwartete Gegentore |

**Verhinderte erwartete Tore (xGV)** sind das Gegenstück zum erwarteten Stop im Basketball: jeder Schuss hat im Motor schon eine
Torchance (`pTor`, daraus `xg`). Steht ein Verteidiger in der Schusslinie oder stört er den Schützen, sinkt sie; die Differenz wird
dem Verteidiger gutgeschrieben, **egal ob der Schuss reingeht**. Viele kleine, leise Gutschriften statt eines seltenen lauten
Ereignisses: das ist die Bauform, die schon Tore (K3) und Torwart-Gegentore tragen und die die Rangtreue hebt statt drückt.

Health und Power sind die schwersten Matrix-Attribute (je 18). Dass die Abwehr-Rolle sie als Primärweg liest, hilft der
Pp-Abweichung: wer mit Health 80 antritt, ist dann als Mauer nachweisbar einer der Besten.

### 3.1 Feldgrößen

| Je Seite | Aufteilung | Regel |
|---|---|---|
| **2** | **ein Offensiver, ein Defensiver**, kein Torwart | Die Rollen kommen aus den gewählten Slots. Haben beide denselben Fokus, übernimmt der mit der höheren Abwehr-Güte den defensiven Part (deterministisch, in der Einsatzliste vorher angezeigt). Der Defensive ist letzter Mann vor dem leeren Tor: seine verhinderten Tore sind hier besonders viel wert, sein Fehler besonders teuer |
| **3** | Torwart + Offensiver + Defensiver | Torwart Pflicht (siehe offene Frage 1) |
| **4 bis 6** | Torwart + mindestens ein Defensiver + Scorer/Playmaker nach Slots | freie Wahl des Managers; die Einsatzliste warnt, wenn kein Defensiver gesetzt ist |

### 3.2 Was der Manager davon hat

Ein Spieler über 80 kann als Scorer Tore machen, als Playmaker zwei Mitspieler besser machen oder als Mauer die Gegentore drücken.
Sichtbar wird das an drei Stellen: (a) **Einsatzliste**: je Slot „bringt / kostet“ und eine Vorschau „beste Rolle für diesen
Spieler“ aus Primär- und Nebenweg; (b) **Arena**: Rollen-Icon an der Spielerkarte, Schwebetexte „BLOCK!“, „GEKLÄRT!“, „CHECK!“ (alles
vorhandene Effekte und Posen, keine neue Animation); (c) **Boxscore**: neue Spalten Blocks, Checks, Puckgewinne, xGV und erwartete
Vorlagen, dazu in der Spielerkarte zwei Balken „Offense / Defense“.

## 4. Gemeinsame Rollenlogik der Feldspiele

Eine Tabelle im Motor statt verstreuter Sonderfälle: `FELDSPIEL_ROLLEN[disziplin][slot] = { fokus, verhalten, wertKanaele, primaer,
neben }`. Die drei Fokus-Arten sind in allen Feldspielen dieselben.

| Fokus | Basketball | Hockey | Football (nur Prüfauftrag) |
|---|---|---|---|
| Abschluss | Perimeter, Clutch Shot, Fast Break | Slot Finisher, Power Forward | Läufer, Fänger |
| Aufbau | Floor General | Playmaker, Transition Runner | Quarterback |
| Abwehr | Help Defense, Rim Pressure | Defensive Wall | Verteidigung (zählt dort schon: Sacks, Interceptions, eroberte Bälle) |
| Tor | – | Goaltender | – |

| Gemeinsam | Basketball | Hockey |
|---|---|---|
| leiser Abwehr-Wert | erwarteter Stop (xStop) | verhinderte erwartete Tore (xGV) |
| leiser Aufbau-Wert | Gravity-Assist (vorhanden) | erwartete Vorlage |
| Messung | Rangtreue je Rollen-Gruppe, Rollen-Parität ±10 % | dieselbe |

**Football** hat Angriff und Verteidigung schon getrennt, eine eigene Wertformel und einen eigenen Eignungs-Override. Dort ist
zuerst nur zu **prüfen**, ob die Parität hält (derselbe Spieler in Angriffs- und Abwehrrolle), bevor etwas geändert wird. Dieses
Konzept schlägt für Football nichts vor.

## 5. Wirkung auf rho und Pp, Abnahme

| Abnahme | heute | Pflicht | Ziel |
|---|---:|---:|---:|
| rho je Spiel, 6 je Seite (`miss-alle-disziplinen.mjs --node 24 hockey`) | Stand der Abnahme-Datei | 0,75 | über 0,80 |
| rho je Spiel, **2 je Seite** | 0,779 (Befund 28.11.) | 0,75 | nicht unter dem Vorstand |
| rho je Spiel, 3 bis 5 je Seite | messen | je 0,75 | je über 0,80 |
| Rangtreue je Rollen-Gruppe (`miss-rangtreue-nach-rolle.mjs hockey 48`) | nur Torwart/Feld getrennt | | keine Gruppe unter 0,70 |
| **Rollen-Parität** (neu: derselbe Spieler in jeder Rolle, je 48 Spiele, Mittel des Werts) | nicht gemessen | | ±10 % |
| Pp-Abweichung, zwei Saatströme | Stand der Abnahme-Datei | 25 | unter 15 |
| Verhalten: Aufenthalt des Defensiven im eigenen Drittel | wie alle | | deutlich über dem Team-Schnitt |
| Abwehr-Anteil am Feldspieler-Wert | wenige Prozent | | 20 bis 30 % |
| Star-Abnahme: der Eignungsbeste ist unter den ersten zwei seines Teams, **in jeder Rolle** | 78 % (ohne Rollen) | | mindestens 75 % |

Erwartung: Der Abwehr-Kanal allein (Stufe 1, ohne neues Verhalten) hebt rho leicht, weil er ein zusätzliches, leises Signal der
Eignung ist. Das Verhalten (Stufe 2) senkt dann die Schusszahl des Defensiven; mit Parität bleibt rho. Fällt rho je Spiel in einer
Feldgröße um mehr als 0,02 unter den Vorstand, wird die Fassung verworfen. Gemessen wird wie immer gegen die reine Eignung.

## 6. Stempel, Rückweg, Fingerabdruck

- Stempel `seasonState.hockeyRollen` als Wechselliste (Muster `lib/resolve/hockey-torwart.ts`), Umstellung ab dem nächsten
  gewerteten Spieltag, gebuchte Spieltage behalten ihre Regel; der Wert reist im Kader-Umschlag und steht im Eingabe-Hash.
- Rückweg `OLY_HOCKEY_ROLLEN=alt` (nur Server). Die Torwart-Regel vom 22.11. behält ihren eigenen Schalter.
- Fingerabdruck: GESAMT bewegt sich absichtlich, nur in `spiele hockey 1|7|42`; der heutige Stand wird als `HOCKEY-ROLLEN-ALT`
  außerhalb von GESAMT geschützt (neben `HOCKEY-TORWART-ALT`).
- C2-PP-Anker, E1-Anker und PP-Referenz je Regel neu ziehen (der Feldspieler-Wert wächst um den Abwehr-Teil).
- Basketball bekommt seinen eigenen Stempel (`basketballRegel`, siehe dort); gemeinsam ist der Code, nicht der Schalter, damit
  jede Disziplin einzeln zurückgedreht werden kann.

## 7. Bauplan in Stufen

| Stufe | Inhalt | Wertung berührt |
|---|---|---|
| **0** | Zählen und zeigen: Blocks, Checks, Puckgewinne, Befreiungen, xGV und erwartete Vorlage im Boxscore, Schwebetexte. Dazu die Paritäts-Sonde (`scripts/miss-rollen-paritaet.mjs`, für Hockey und Basketball) | nein |
| **M** | Mockup Einsatzliste („bringt / kostet“, beste Rolle), Spielerkarte, Boxscore im Stil vom 17.11.; Chris sieht es vor dem Bau | nein |
| **1** | Abwehr- und Aufbau-Kanäle in die Wertformel (xGV, erwartete Vorlage, Block/Check höher gewichtet), noch ohne neues Verhalten; Abnahme rho/Pp | ja |
| **2** | Rollen-Verhalten über die gemeinsame Tabelle: Defensive, Scorer, Playmaker; 2 je Seite = offensiv + defensiv; Parität einstellen | ja |
| **3** | Torwart ab 3 je Seite als Regel (Einsatzliste, KI-Aufstellung, Delegation), Feldgrößen 2 bis 6 abnehmen | ja |
| **4** | Anker je Regel, Stempel, Fingerabdruck, Aufnahmen aus der App (1920×1080, 2560×1440) gegen das Mockup | ja |

Stufen 1 bis 3 laufen hinter einem Messhebel und gehen gemeinsam mit Stufe 4 scharf. Basketball und Hockey teilen sich Stufe 0
(Sonde) und die Rollentabelle; sinnvoll ist, Basketball zuerst zu bauen (dort ist die Rangtreue höher und der Spielraum größer) und
Hockey mit der fertigen Tabelle nachzuziehen.

## 8. Offene Fragen an Chris

1. **Torwart ab 3 je Seite: Pflicht oder Standard?** Heute steht nur im Tor, wer im Slot Goaltender aufgestellt ist. **Empfehlung:
   Pflicht ab 3**, die Einsatzliste verlangt den Slot, KI und Auto-Auffüllen besetzen ihn; bei 2 je Seite gibt es keinen Torwart.
2. **2 je Seite, beide offensiv aufgestellt:** soll das Spiel einen der beiden automatisch zum Defensiven machen? **Empfehlung:
   ja, den mit der höheren Abwehr-Güte, vorher in der Einsatzliste angezeigt**; sonst steht das Tor leer und das Spiel wird ein
   Schützenfest.
3. **Rollen-Parität ±10 %:** einverstanden, dass ein Spieler in jeder Rolle im Mittel gleich viel Wert (und damit PP) holt und die
   Rolle nur die Art ändert? **Empfehlung: ja**; die Alternative (Abwehr bringt weniger PP) macht die Mauer für den Manager zum
   Verlustgeschäft und drückt die Rangtreue.
4. **Team-Vorgabe „eher offensiv / eher defensiv“** als Manager-Hebel zusätzlich zu den Slots? **Empfehlung: später**, erst
   müssen die Slots selbst wirken.
5. **Football:** nur prüfen (Parität messen) oder gleich mit umbauen? **Empfehlung: nur prüfen.**
