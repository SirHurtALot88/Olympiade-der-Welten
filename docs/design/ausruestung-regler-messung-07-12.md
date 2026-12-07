# Ausrüstung Phase 2: Regler-Messung auf dem gebauten Weg (07.12.)

Auftrag: Projektleitung der Hauptsitzung, 07.12. Grundlage sind Chris' Entscheidung 3 vom 06.12. („Katalogwerte bleiben, gedreht wird am Regler nach der Messung“), `docs/design/ausruestung-phase2-mockup-06-12.md` (Stand Schritt 1/2, Stichprobe) und die Messkorridore im Bauplan (`docs/design/ausruestung-pilot-bauplan-22-11.md`).
Werkzeug: `scripts/miss-ausruestung-regler.mts`. Alle Tabellen stehen in `docs/design/ausruestung-regler-messung-07-12-tabellen.md`.
Am Wertungscode ist nichts geändert. Der Fingerabdruck ist gleich Soll (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`, GESAMT `7149de1b9551`).

## Empfehlung

> **Stand nach der Nachmessung 07.12. (Gastkopie korrigiert, Abschnitt unten):**
> - Die erste Messung lag in 18 von 20 Disziplinen zu niedrig, weil Heim- und Gastsitz verschiedene Spieler aufstellten.
> - Korrigiert trifft **0,35** den typischen Kader am besten: 51,3 / 52,7 / 55,0 / 60,0 %, 4/4, RMS 0,4 pp.
> - 0,4 bleibt im Korridor (51,4 / 53,0 / 56,0 / 61,6 %, 4/4, RMS 1,1 pp), aber Legendär steht an der Oberkante.
> - **Neue Empfehlung: 0,35.** Damit erledigt sich auch Punkt 4 unten (Vollausrüstung Legendär).
>
> Die Tabellen und Begründungen darunter sind der Stand der ersten Messung.

**Regler 0,4** (`OLY_AUSRUESTUNG_REGLER=0.4`, geht beim nächsten Wechsel in den Stempel).

| Lesart der Korridore | bester Regler | Treffer | Abstand zur Korridormitte (Std / Sel / Epi / Leg) |
|---|---|---|---|
| **Typischer Kader** (Bauplan: 14 Teile, ein Teil je aufgestelltem Spieler) | **0,4** | **4/4** | −0,5 / −0,6 / −1,1 / −0,7 pp (RMS 0,8) |
| Vollausrüstung (zwei Teile je aufgestelltem Spieler) | unter 0,3 | 1/4 bei 0,3 | +0,9 / 0,0 / +2,1 / +3,3 pp bei 0,3 |
| Je Teil (ein einziges Teil im Team) | mit keinem Regler erreichbar | 0/2 | auch Regler 1,0 nur 52,1 % (Episch) und 53,9 % (Legendär) |

Begründung:
1. Der Bauplan misst Standard und Selten ausdrücklich „als typischer Kader, nicht je Teil“. Der typische Kader hat dort 14 Teile, also etwa eines je Spieler, gegenüber 28 bei Vollausrüstung.
2. Die Lesart „je Teil“ für Episch und Legendär ist physikalisch ausgeschlossen. Ein einzelnes Teil an einem von sechs Aufgestellten bewegt die Teamquote auch mit Regler 1,0 und Deckel +8 um höchstens 4 pp. Die Korridore beschreiben also ein ausgerüstetes Team.
3. Mit Regler 0,4 liegt der typische Kader in allen vier Stufen im Korridor. Die Vollausrüstung liegt dann bei 52,1 / 54,3 / 59,2 / 66,7 %. Ein Team mit zwölf legendären Teilen wäre damit knapp „übermächtig“ (über 65 %). Das ist hinnehmbar: Legendäre fallen in Phase 2 kaum (Holztruhe 0 %, Eisentruhe 2 %, Goldtruhe 7 %), und der Deckel +8 begrenzt den Einzelfall.
4. Soll auch die legendäre Vollausrüstung unter 65 % bleiben, wäre **0,35** der Kompromiss. Geschätzt (interpoliert, nicht gemessen) liegt der typische Kader dann bei Legendär etwa 58 %, Episch etwa 53,5 % (knapp unter dem Korridor) und die Vollausrüstung Legendär knapp unter 65 %.

**Heute (KI mit zwei Teilen je Team) ist die Wirkung vernachlässigbar:** 50,5 bis 50,8 % bei jedem Regler von 0,5 bis 1,0. Die Gier legt im Mittel nur 1,4 der 2 Teile an, und nur 17 % der Aufgestellten profitieren. Der Regler ist also kein Notfall, sondern stellt die Kurve für später ein.

## Methode

### Der gebaute Weg, bit-genau

- **Zahl je Spieler:** `ausruestungWirkung(gameState, teamId, playerId, disziplinId, matchdayId, { env })`. Der Spielstand ist klein, aber echt: Battle-Modus, ein Spieltag, Einsatzliste mit den Aufgestellten, Lager und Belegung. Der Regler kommt über `OLY_AUSRUESTUNG_REGLER` in den Stempel, der Deckel bleibt bei 8. Damit gelten Formel, Rundung, Deckel, Regler sowie eingeschränkte und zweischneidige Affixe genau wie in der Buchung.
- **Verteilung:** das echte `automatischAusruesten()`. Es ist dieselbe Gier wie beim Knopf, bei der KI und bei der Halbautomatik: gierig, höchstens ein Teil je Familie, Abbruch unter +0,05.
- **In den Motor:** über den Formkanal, wie es `buildArenaAufstellung()` tut (`form = formkanal + ausruestung`). Ein Mess-Patch auf einer **temporären Kopie** der Engine umhüllt `formEchtVon()` und addiert den Aufschlag zum Formwert des Spielers. `breitPunkteVon()` macht daraus Eignung plus Attribut-Aufschlag, wie bei jeder gespielten Formkarte. Die eingecheckte Engine bleibt unberührt.
- **Selbsttest** (`--selbsttest`): Ohne Teile ist der Lauf in allen 20 Disziplinen **bitgleich** zur eingecheckten Engine. Derselbe Zuschlag liefert über die Hülle und über den Captain-Hebel der Sonde (`kapitaenFaktor`, `FORM_MESS`, Muster von `kapitaenZuschlag()` im Adapter) in den 19 Duell-Disziplinen **bitgleiche** Spiele. Die FFA-Sonde von Mini-DM kennt den Captain-Hebel nicht.

### Spiegelkader und Szenarien

- Fünf Paarungen der Kaderfamilie aus dem Live-Spielstand (`data/generated/kaderfamilie-live-save.json`), jeweils das Heimteam gegen eine umbenannte Kopie seiner selbst. Node-Motor, gepaarte Saaten, Seitentausch (die Ausrüstung trägt einmal Heim, einmal Gast).
- 8 Spiele je Paarung und Sitz, also **80 gepaarte Spiele je Bedingung und Disziplin**, 1.600 je Bedingung gepoolt.
- Aufgestellt sind die Spieler, die in der Kontrolle tatsächlich antreten; die Auswahl hängt nicht an der Form. Die Gegenseite trägt nichts.
- **Mini-DM** misst das echte FFA-Format (`miniDmFfaSonde`): vier Kopien desselben Teams, die Ausrüstung wandert über alle vier Plätze. Gewertet wird der paarweise Vergleich des Event-Platzes gegen die drei anderen.

| Szenario | Was die ausgerüstete Seite trägt |
|---|---|
| `kader1` (typischer Kader) | Lager mit einem gewürfelten Teil der Stufe je aufgestelltem Spieler (echter Würfel `wuerfleTeil`), verteilt mit `automatischAusruesten` |
| `typisch` (Vollausrüstung) | dasselbe mit zwei Teilen je aufgestelltem Spieler |
| `einzeln` | ein Teil der Stufe im ganzen Team |
| `beste` (Obergrenze) | zwei Teile je Spieler, alle Affixe auf Höchstwert, auf die Disziplin eingeschränkt (×1,5) und auf die schwersten Matrix-Attribute; der Deckel +8 greift ab Selten |
| `ki` (heute) | zwei Teile je Team, Stufe nach den Holztruhen-Chancen (Standard 73 %, Selten 24 %, Episch 4 %), verteilt mit `automatischAusruesten` |

### Siegquote: bereinigt statt roh

> **Richtigstellung (Nachmessung 07.12.):** Das ist **kein Sitzvorteil des Motors**, sondern eine ungleiche Aufstellung der Sonde.
> - Ohne Aufstellung stellt der Motor für Heim die besten n nach Disziplinwert auf, für Gast die ersten n im Array (`arena-engine/30-08-feldspiel-laufwege-bau.js:433-445`, Bühne `40-21…:129-136`, Bahn `63-02`).
> - Die unsortierte Gastkopie trat deshalb mit schwächeren Spielern an. In Basketball lagen die Eignungssummen der Starter bei 308 zu 197.
> - Mit nach Disziplinwert sortierter Gastkopie gewinnt Heim die Basketball-Kontrolle 23 von 40, nicht mehr 40 von 40. Bereinigte und rohe Quote stimmen dann überein (Legendär bei 0,4: 61,6 zu 61,7 %).
> - Details: `docs/design/basketball-formkanal-07-12.md`. Der folgende Absatz ist der ursprüngliche Text.

Im Spiegel entscheidet in vielen Disziplinen der **Sitz**. In der Kontrolle ohne Ausrüstung gewinnt Heim 40 von 40 Spielen in Basketball, Speed-Schach, Eiskunstlauf, Tennis und Staffel, 38 bis 39 von 40 in Fechten, I-Spy, Showcase und Time-Trial. Die rohe Quote W + ½U mit Seitentausch klebt dort bei genau 50 % und misst die Ausrüstung nicht. Gepoolt zieht sie die Quoten um mehrere Punkte nach unten und würde einen **zu hohen** Regler empfehlen: roh gemessen wäre es 0,5 bei Vollausrüstung und 1,0 beim typischen Kader.

Das Hauptmaß ist deshalb die **bereinigte Siegquote**, wie in der Stichprobe vom 06.12.:
- Φ(mittlere gepaarte Randverschiebung ÷ Streuung des Kontrollrands innerhalb einer Paarung).
- Rand = Summe der Spielerwerte eigene Seite minus Gegenseite, je Spiel gegen dieselbe Saat ohne Ausrüstung.
- Das ist die Siegwahrscheinlichkeit gegen ein gleich starkes Team ohne Sitzvorteil (Normalnäherung).
- Der SE folgt nach der Delta-Methode. Mini-DM wird roh gewertet, weil die Ausrüstung dort über alle vier Sitze wandert.

Gepoolt wird als Mittel der 20 Disziplin-Quoten, jede Disziplin gleich gewichtet.

## Ergebnisse (bereinigt, 20 Disziplinen gepoolt, ± SE)

Δ ist der mittlere Eignungs-Aufschlag je aufgestelltem Spieler.

### Typischer Kader (`kader1`, ein Teil je Aufgestelltem)

| Stufe | Korridor | Regler 0,4 | Regler 0,6 | Regler 1,0 |
|---|---|---|---|---|
| Standard | 50,5–52 | **50,8 ± 0,4** (Δ 0,08) | **51,1 ± 0,5** (Δ 0,12) | 52,3 ± 0,6 (Δ 0,21) |
| Selten | 52–54 | **52,4 ± 0,5** (Δ 0,20) | **53,1 ± 0,6** (Δ 0,30) | 56,1 ± 0,6 (Δ 0,50) |
| Episch | 54–57 | **54,4 ± 0,6** (Δ 0,38) | **56,9 ± 0,6** (Δ 0,58) | 61,6 ± 0,6 (Δ 0,96) |
| Legendär | 57–62 | **58,8 ± 0,7** (Δ 0,70) | 62,1 ± 0,7 (Δ 1,05) | 70,0 ± 0,7 (Δ 1,75) |

### Vollausrüstung (`typisch`, zwei Teile je Aufgestelltem)

| Stufe | Korridor | 0,3 | 0,4 | 0,5 | 0,6 | 0,7 | 0,8 | 1,0 |
|---|---|---|---|---|---|---|---|---|
| Standard | 50,5–52 | 52,1 | 52,1 | 52,3 | 53,3 | 53,7 | 54,2 | 55,3 |
| Selten | 52–54 | **53,0** | 54,3 | 56,2 | 57,7 | 58,2 | 59,4 | 61,6 |
| Episch | 54–57 | 57,6 | 59,2 | 62,0 | 64,4 | 66,2 | 69,0 | 72,7 |
| Legendär | 57–62 | 62,8 | 66,7 | 70,7 | 74,3 | 76,8 | 80,8 | 84,8 |

SE je Zelle 0,5 bis 0,7 pp. Δ Legendär: 1,06 bei 0,3 bis 3,52 bei 1,0.

### Obergrenze, einzelnes Teil, KI heute

| Szenario | Regler 0,5 | Regler 0,7 | Regler 1,0 |
|---|---|---|---|
| `beste` Standard / Selten / Episch / Legendär | – | 70,3 / 90,6 / 93,5 / 93,5 | 77,0 / 95,0 / 96,7 / 96,7 |
| `einzeln` Episch / Legendär | 51,5 / 51,6 | – | 52,1 / 53,9 |
| `ki` (2 Teile je Team) | 50,5 | 50,8 | 50,8 |

Die Obergrenze zeigt, wie viel der Deckel trägt: Ab Selten stößt jedes perfekt passende Paar an +8 (bei Regler 0,7 also +5,6). Mit Regler 0,4 wären es höchstens +3,2 je Spieler.

### Je Disziplin, typischer Kader, Regler 0,4 (Ausreißer)

Markiert sind Disziplinen, die mehr als 2 SE außerhalb des Korridors liegen. Die volle Tabelle steht im Anhang.

| Disziplin | Std | Sel | Epi | Leg | Befund |
|---|---|---|---|---|---|
| Wettessen | 51,6 | 52,4 | 55,7 | **65,9 ▲** | reagiert stark (0,37 Streuungen je Eignungspunkt) |
| TDM | 51,8 | 55,1 | 56,2 | 64,9 | stärkste Reaktion je Eignungspunkt (0,59) |
| Tennis | **50,1 ▼** | **51,0 ▼** | **51,9 ▼** | **53,0 ▼** | schwache Reaktion (0,10) |
| Time-Trial | 50,7 | **50,5 ▼** | 52,9 | 57,4 | schwach (0,08) |
| Basketball | 51,0 | 52,1 | 54,1 | 49,9 | **keine messbare Wirkung** (Rand ≈ 0) |
| Battlefield | 50,5 | 51,9 | 49,0 | 54,7 | schwach (0,15), dazu stark verrauscht |
| Mini-DM (FFA) | 47,9 | 48,8 | 51,7 | 56,0 | roh gemessen, eher schwach |

Die Reaktion je Eignungspunkt reicht von etwa 0 (Basketball) bis 0,59 Kontroll-Streuungen (TDM). Das ist die Empfindlichkeit des **Formkanals** je Disziplin und keine Eigenschaft der Ausrüstung. Formkarten und Captain haben denselben Weg und dieselbe Streuung. Ein Ausgleich je Disziplin am Regler ist nicht vorgesehen; ein Regler gilt für alle. Basketball sollte die Hauptsitzung gesondert ansehen: Dort kommt ein Formkanal-Zuschlag nicht in der Summe der Spielerwerte an, möglicherweise wegen einer anteiligen Wertung.

> **Richtigstellung (07.12.):** Basketball verschluckt den Formkanal nicht.
> - Die schwachen Werte von Basketball, Tennis und Time-Trial waren Artefakte der ungleichen Gastkopie.
> - Korrigiert reagiert Basketball mit 0,60 Kontroll-σ je Eignungspunkt, Tennis mit 0,28 und Time-Trial mit 0,54.
> - Siehe „Nachmessung 07.12.“ unten und `docs/design/basketball-formkanal-07-12.md`.

## Nachmessung 07.12. (Gastkopie korrigiert)

### Fehler und Korrektur

Der Spiegel war in 18 von 20 Disziplinen keiner. Ohne Aufstellung (`place` leer, so laufen alle Sonden) stellt der Motor so auf:
- **Heim:** die besten n nach Disziplinwert (`[...SQUAD].sort(…).slice(0,n)`).
- **Gast:** die ersten n in Array-Reihenfolge (`OPP.slice(0,n)`).

Die Stellen: `arena-engine/30-08-feldspiel-laufwege-bau.js:433-445` (Feldspiel), `40-21-buehne-bau-startreihenfolge-fechten-format.js:129-136` (Bühne), `63-02-bahn-bau.js` (Bahn), `82-02-tdm-best-of-3-verdrahtung.js:369-372` (TDM).

Die unsortierte Gastkopie stellte deshalb andere, schwächere Spieler auf. Dazu kam ein zweiter Fehler: Das Skript legte den Gast-Zuschlag auf die Namen der **Heim**-Starter (`aufGast` aus `namen0`). Im Gastsitz landete die Ausrüstung damit zum Teil auf der Bank.

Anteil der Heim-Starter, die auch für Gast antraten, je Disziplin:

| Bereich | Disziplinen und Anteil |
|---|---|
| Feldspiel | Basketball 0,43, Hockey 0,80, Football 0,73 |
| Bühne | Tennis 0,40, Speed-Schach 0,40, Eiskunstlauf 0,40, I-Spy 0,47, Showcase 0,50, Fechten 0,53, Wettessen 0,83, Breaking 0,80, Gewichtheben 0,87 |
| Bahn | Staffel 0,50, Time-Trial 0,53, Spurt 0,63, Takeshi 0,63, Climbing 0,73 |
| Kampf | Battlefield 0,53, **TDM 1,00** |
| FFA | **Mini-DM: alle vier Kopien gleich** |

Im echten Spiel tritt der Fehler nicht auf: `buildArenaAufstellungBeide` setzt beide Seiten. Wertung und Engine bleiben deshalb unverändert.

**Korrektur in `scripts/miss-ausruestung-regler.mts`:**
- `gastKopie()` sortiert die Gastkopie nach Disziplinwert. Gast stellt damit dieselben Spieler in derselben Reihenfolge auf wie Heim.
- `aufGast` kommt jetzt aus den Gast-Teilnehmern der Kontrolle. Eine Warnung meldet, falls die Mengen trotzdem abweichen; im Lauf kam keine.
- `--gast-roh` stellt das alte Verhalten zum Vergleich her.
- Der Messcache-Schlüssel trägt den Gast-Modus.
- `--selbsttest`: 20/20 bitgleich, Formkanal gleich Captain-Hebel.

### Was neu gemessen ist

`kader1|alle|0.35/0.4/0.6` über **alle 20 Disziplinen**, 8 Spiele je Paarung und Sitz, also 80 gepaarte Spiele je Zelle wie zuvor. Wandzeit etwa 40 min mit höchstens drei parallelen Prozessen; TDM allein brauchte 31 min.

TDM und Mini-DM sind vom Rückfall nicht betroffen. Ihre Werte bei 0,4 und 0,6 sind **zahlengleich** zur ersten Messung. Das bestätigt, dass die Korrektur nur die 18 betroffenen Disziplinen bewegt.

Nicht nachgemessen sind `typisch`, `einzeln`, `beste` und `ki`. Ihre Zahlen oben liegen in den 18 Disziplinen vermutlich ebenfalls zu niedrig.

### Gepoolt, typischer Kader (bereinigt, 20 Disziplinen, ± SE)

| Stufe | Korridor | 0,35 | 0,4 neu | 0,4 alt | 0,6 neu | 0,6 alt |
|---|---|---|---|---|---|---|
| Standard | 50,5–52 | **51,3 ± 0,5** | **51,4 ± 0,5** | 50,8 | **51,8 ± 0,6** | 51,1 |
| Selten | 52–54 | **52,7 ± 0,6** | **53,0 ± 0,6** | 52,4 | 54,8 ± 0,6 | 53,1 |
| Episch | 54–57 | **55,0 ± 0,7** | **56,0 ± 0,7** | 54,4 | 58,9 ± 0,7 | 56,9 |
| Legendär | 57–62 | **60,0 ± 0,7** | **61,6 ± 0,7** | 58,8 | 65,7 ± 0,7 | 62,1 |
| Abstand zur Mitte (Std / Sel / Epi / Leg) | | +0,0 / −0,3 / −0,5 / +0,5 | +0,1 / 0,0 / +0,5 / +2,1 | | +0,6 / +1,8 / +3,4 / +6,2 | |
| Treffer, RMS | | **4/4, 0,4** | 4/4, 1,1 | 4/4, 0,8 | 1/4, 3,7 | 3/4, 1,5 |

Die rohe Quote (W + ½U mit Seitentausch) misst im echten Spiegel dasselbe: bei 0,4 50,9 / 53,1 / 57,0 / 61,7 % (± 1,2), bei 0,35 51,1 / 52,7 / 55,7 / 60,4 %.

**Empfehlung:** 0,4 bleibt im Korridor, Legendär liegt aber 2,1 pp über der Mitte und nur 0,4 pp unter der Oberkante. **0,35 trifft alle vier Stufen mittig.** Es entschärft zugleich die Vollausrüstung: Legendär lag dort schon in der ersten, zu niedrigen Messung bei 66,7 % unter 0,4. Neue Empfehlung ist deshalb **0,35** (`OLY_AUSRUESTUNG_REGLER=0.35`). Für die Vollausrüstung genügt eine Kontrolle mit `typisch|alle|0.35`, falls die Grenze 65 % wichtig bleibt.

### Basketball und Tennis neu (bereinigt, %, SE in Klammern)

| Disziplin, Regler | Standard | Selten | Episch | Legendär | je +1 Δ (σ) |
|---|---|---|---|---|---|
| Basketball, 0,4 alt | 51,0 | 52,1 | 54,1 | 49,9 | ≈ 0 |
| **Basketball, 0,4 neu** | 51,3 (4,8) | 59,3 (6,0) | 58,3 (6,8) | 63,0 (5,4) | **0,60** |
| Basketball, 0,35 neu | 47,3 (4,4) | 58,7 (5,8) | 55,4 (6,1) | 55,5 (5,7) | |
| Tennis, 0,4 alt | 50,1 ▼ | 51,0 ▼ | 51,9 ▼ | 53,0 ▼ | 0,10 |
| **Tennis, 0,4 neu** | 50,6 (0,1) | 52,5 (0,3) | 54,1 (0,3) | 56,6 (0,3) | **0,28** |
| Tennis, 0,35 neu | 50,6 (0,1) | 52,2 (0,2) | 53,7 (0,3) | 56,0 (0,3) ▼ | |

**Basketball** reagiert jetzt wie die übrigen Disziplinen. Es bleibt aber verrauscht (SE 4 bis 7 pp je Zelle). Der Live-Motor ist chaotisch, und die gepaarte Saat senkt das Rauschen dort kaum.

**Tennis** bleibt die schwächste Bühnen-Disziplin; das ist jetzt eine echte Eigenschaft des Formkanals dort, kein Artefakt mehr.

Auffällig über der Oberkante bei 0,4 (mehr als 2 SE):
- Speed-Schach: 56,0 / 62,4 / 70,1 %
- Wettessen Legendär: 69,1 %
- Time-Trial Legendär: 65,7 %
- Showcase Legendär: 64,4 %

Bei 0,35 bleiben davon Speed-Schach (Selten bis Legendär) und Wettessen Legendär markiert. Alle Tabellen: Anhang, Teil C.

### Welche anderen Sonden den ungleichen Rückfall fahren (nur Befund, eigener Auftrag)

Jede Sonde, die ohne Aufstellung baut, fährt den Rückfall: Heim die besten n, Gast die ersten n.

**`miss-alle-disziplinen.mjs` (rho, über `disziplinProbe` mit der Kaderfamilie):**
- Dort spielen echte, verschiedene Teams. Der Gast stellt aber nicht seine besten n auf.
- Auf dem Live-Abbild gehören von den Gast-Startern nur zu den besten n ihres Teams: Tennis, Eiskunstlauf 33 %; Basketball, Speed-Schach 37 %; Staffel 43 %; Time-Trial 47 %; I-Spy, Showcase 50 %; Takeshi 53 %.
- Mittlerer Eignungsverlust je Gast-Starter: 15 bis 18 Punkte in Tennis, Eiskunstlauf, Speed-Schach, Time-Trial, Staffel, Basketball; 0 bis 2 in TDM, Hockey, Gewichtheben, Football.
- rho rechnet je Spieler gegen die Eignung. Eine schwächere, breiter gestreute Gastseite kann rho in diesen Disziplinen **aufblähen**, weil die Eignungsspreizung im Spiel größer ist als bei zwei Bestbesetzungen. Sie kann auch Duell-Paarungen ungleich machen.
- Ob und wie stark das wirkt, ist nicht gemessen. Prüfweg: dieselbe Messung einmal mit nach Disziplinwert sortierten Gastkadern.

**`messe-arena-einfluss.mjs` und `einflussVon()` (Pp):**
- Sie heben jeden Teilnehmer beider Seiten einzeln an und mitteln den Gewinn.
- Der Gast spielt dabei mit den ersten n des geladenen Kaders, nicht mit den besten. Die Spiele sind deshalb unausgeglichener als im echten Spiel.
- Das kann die Attribut-Anteile (Pp) verschieben, vor allem wo Ballbesitz oder Duellchancen von der Stärke des Gegners abhängen. Nicht gemessen.

**`pruefe-wertung-fingerabdruck.mjs`:**
- Er ist ein Gleichheitswächter, keine Schätzung; seine Zahlen sind deshalb nicht „verzerrt“.
- Er fährt aber genau diesen Pfad (`spiele`, `disziplinProbe` ohne Aufstellung). Ein symmetrischer Rückfall in der Engine würde ihn bewegen.

**Weitere:** `miss-feldspiel-rangtreue.mjs`, `miss-rangtreue-nach-rolle.mjs`, `miss-spieldauer-gebucht.mjs` und alle Spiegel-Sonden mit Kaderfamilie, soweit sie ohne Aufstellung laufen. Nicht einzeln geprüft.

**Vorschlag für den eigenen Auftrag:** zuerst messen, wie viel rho und Pp sich mit sortierten Gastkadern bewegen; das braucht nur das Messskript. Erst danach entscheiden, ob der Rückfall in der Engine symmetrisch werden soll. Das wäre eine Wertungsänderung mit neuem Fingerabdruck-Soll.

## Unsicherheit

- **Statistik:** Gepoolt liegt der SE bei 0,4 bis 0,7 pp je Zelle. Das 95-%-Band beträgt etwa ±1 bis ±1,4 pp und liegt damit unter dem geforderten ±2 bis 3 pp. Je Disziplin ist der SE größer (bis ±5 pp in verrauschten Feldspielen), Einzelausreißer sind deshalb nur mit Vorsicht zu lesen.
- **Normalnäherung und σ:** Die bereinigte Quote setzt einen normalverteilten Rand voraus. σ kommt aus 35 Freiheitsgraden je Disziplin, das sind etwa ±12 % relativ, bei 60 % also etwa ±2 pp je Disziplin. Gepoolt mitteln sich diese Fehler zu etwa ±0,5 pp. Zusammen mit der Statistik bleibt die Empfehlung 0,4 stabil; ein Wert zwischen 0,35 und 0,45 ist von 0,4 nicht sicher zu unterscheiden.
- **Maß:** Die Summe der Spielerwerte ist eine Näherung der Teampunkte, die über Sieg und Niederlage entscheiden; das ist dasselbe Maß wie in der Stichprobe. Gemessen wird nur gegen die reine Eignung mit Ersatzkarte, ohne Form, Moral und echte Formkarten, mit Mutatoren je Spiel.
- **Kaderfamilie:** fünf Paarungen eines Spielstands (Live-Abbild). Eine andere Liga mit anderer Spreizung kann die Kurve verschieben.
- **Gier-Schwelle:** `automatischAusruesten` legt ein Teil nur an, wenn es mindestens +0,05 bringt. Mit kleinerem Regler fallen dadurch mehr schwache Teile heraus: Bei Vollausrüstung Standard tragen bei 0,3/0,4 nur 65 % der Aufgestellten etwas, bei 0,5 sind es 78 %. Das ist so gebaut und mitgemessen, kein Messfehler.

## Vergleich mit der Stichprobe vom 06.12.

Die Stichprobe legte die Punkte direkt auf Attribut und Eignung der Messkader und nicht über den Formkanal. Sie rüstete den ganzen Kader mit festen Punktzahlen aus (3 / 8 / 15 / 26) und maß vier schnelle Disziplinen. Ihr Befund „Standard/Selten etwa im Ziel, Episch/Legendär darüber“ bestätigt sich für die Vollausrüstung bei Regler 1,0 und fällt hier deutlicher aus: Legendär liegt bei 85 % statt 58 bis 74 %. Der Unterschied kommt aus dem gebauten Weg (Formkanal wirkt auch über `mitAufschlag` auf die Attribute), aus der bereinigten Quote und daraus, dass alle 20 Disziplinen dabei sind.

## Wiederholen

```
npx tsx scripts/miss-ausruestung-regler.mts --selbsttest
npx tsx scripts/miss-ausruestung-regler.mts --spiele=8 --disziplinen=tdm --json=/tmp/lauf-tdm.json
npx tsx scripts/miss-ausruestung-regler.mts --spiele=8 "--bedingungen=kader1|alle|0.4/0.6/1;typisch|alle|0.3/0.5" --json=/tmp/lauf2.json
npx tsx scripts/miss-ausruestung-regler.mts --auswerten /tmp/lauf-tdm.json /tmp/lauf2.json "--je-disziplin=kader1|0.4"
```

- `--roh` wertet die rohe Quote aus. Der Messcache (`scripts/lib/messcache.mjs`) legt je Disziplin unter `ausruestung-regler/<disziplin>` ab. Der Schlüssel hängt an Engine-Modulen, Rezepten, Patch, Bedingungen und dem Code von `lib/ausruestung/`.
- Laufzeit: Der volle Satz aus 33 + 24 Bedingungen über 20 Disziplinen dauerte in vier parallelen Prozessen etwa 2,5 h. Am längsten brauchte TDM mit etwa 1,9 s je Spiel.
- Nach einem Regler-Wechsel genügt ein Lauf mit `kader1|alle|<neuer Regler>` zur Kontrolle.
- Nachmessung 07.12.: `npx tsx scripts/miss-ausruestung-regler.mts --spiele=8 "--bedingungen=kader1|alle|0.35/0.4/0.6" --json=/tmp/nach.json`, dann `--auswerten /tmp/nach.json "--je-disziplin=kader1|0.35;kader1|0.4;kader1|0.6" "--wirkung=kader1|legendaer|0.4"`. `--gast-roh` misst mit der alten, unsortierten Gastkopie.
