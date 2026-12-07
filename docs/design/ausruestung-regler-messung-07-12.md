# Ausrüstung Phase 2: Regler-Messung auf dem gebauten Weg (07.12.)

Auftrag: Projektleitung der Hauptsitzung, 07.12. Grundlage sind Chris' Entscheidung 3 vom 06.12. („Katalogwerte bleiben, gedreht wird am Regler nach der Messung“), `docs/design/ausruestung-phase2-mockup-06-12.md` (Stand Schritt 1/2, Stichprobe) und die Messkorridore im Bauplan (`docs/design/ausruestung-pilot-bauplan-22-11.md`).
Werkzeug: `scripts/miss-ausruestung-regler.mts`. Alle Tabellen stehen in `docs/design/ausruestung-regler-messung-07-12-tabellen.md`.
Am Wertungscode ist nichts geändert. Der Fingerabdruck ist gleich Soll (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`, GESAMT `7149de1b9551`).

## Empfehlung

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
