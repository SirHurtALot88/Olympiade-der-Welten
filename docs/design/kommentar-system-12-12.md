# Kommentar-System: Gesamtkonzept (Fable, 12.12.)

Stand: **Konzept, kein Code, noch nicht von Chris abgenommen.** Bezug: `docs/design/spiel-bibel.md` (Kommentatoren, Arena als Sportübertragung), `docs/design/kern-konzept-12-12.md` (Ereignisstrom, Vorlauf, Regie), `docs/design/kommentar-stil-12-12.md` (Stilregeln, Branch `claude/kommentar-bausteine-12-12`), `docs/design/aussprache-regeln.md`. Mockup: `public/mockups/kommentar-12-12.html`.

## 1. Kurzfassung für Chris

- **Vier Ebenen statt nur Sprüche.** Gorrak und Vex sagen, was passiert (Play-by-Play), warum es passiert (Analyse), wer da läuft (Lore aus dem echten Spielstand) und erst danach kommt der Spruch.
- **Alles Gesagte ist wahr.** Jede Lore-Zeile hängt an einem Fakt aus dem Spielstand („Rang 6 der Speed-Wertung“). Gibt es den Fakt nicht, gibt es die Zeile nicht.
- **Immer klar, wer gemeint ist.** Bei jedem Ereignis fällt der Name des Handelnden, bei Zweierereignissen fallen beide Namen.
- **Kommentar und Kamera sind ein Paar.** Beide lesen dieselbe Ereignisliste. Die Regie schneidet, der Kommentar spricht über das Bild. Anderes läuft nur als kleines Fenster.
- **Eine Übertragung für alle.** Neutral, kein „wir“, gleicher Text für alle Zuschauer, auch im freien Kameramodus.
- **Ton aus ganzen Sätzen.** Namen bleiben eigene Rufe am Satzrand. Zahlen kommen als kurzer eigener Satz nach einem Doppelpunkt („Speed-Wertung: Rang sechs.“). Die Nähte liegen auf Pausen und Sprecherwechseln, dort hört man sie nicht.
- **Kosten:** einmal vertonen (Fish Audio), nichts zur Laufzeit. Etwa 7.000 Dateien und 90 MB für alle 20 Disziplinen, je Spiel werden nur rund 10 MB geladen.
- **Publikum als fünfte Ebene.** Zu Hause und in der eigenen Heimwelt sind die Fans deutlich lauter, mit Sprechchor und kleiner Fan-Hymne. Die Kommentatoren reagieren darauf. Kein Wertungsvorteil (Abschnitt 11).
- **Chronik als Gedächtnis.** Ein kleines Archiv aus IDs und Zahlen (rund 60 KB je Saison) macht „dreimaliger Champion“ und „Rekordhalter“ wahr (Abschnitt 12). Daraus entsteht nach dem Spieltag auch die Spieltags-Zeitung (Abschnitt 13).
- **Die Wertung wird nicht berührt.** Der Kommentar liest nur.

### Beispiel-Mitschnitt: 60 Sekunden Zeitfahren, Bergetappe

Besetzung und Zahlen sind für das Beispiel erfunden. `[vertont]` = der Satz liegt schon als Tondatei vor, die übrigen sind neue Rahmen aus diesem Konzept.

| Zeit | Bild (Regie) | Wer | Ebene | Text | Fakt dahinter |
|---|---|---|---|---|---|
| 0:00 | Startrampe, Alastor | Gorrak | Play-by-Play | „Alastor! Runter von der Rampe, und ab dafür!“ `[vertont]` | Ereignis Start |
| 0:05 | bleibt auf Alastor | Vex | Lore | „Speed-Wertung: Rang sechs.“ | Rang 6 nach PP in den Speed-Disziplinen |
| 0:08 | bleibt auf Alastor | Gorrak | Lore | „Dreimal Meister im Zeitfahren. Den Berg kennt keiner besser.“ | 3 Disziplin-Titel (fehlt heute, siehe 3.2) |
| 0:13 | Schnitt: Zwischenzeit 1, Bonethrone | Vex | Play-by-Play | „Bonethrone! Schneller als alle bisher. Verdächtig schnell.“ `[vertont]` | Führungswechsel am Messpunkt |
| 0:18 | Totale: Anstieg | Gorrak | Play-by-Play | „Jetzt geht's in den Berg. Hier wird gestorben.“ `[vertont]` | Abschnitt Anstieg beginnt |
| 0:23 | Totale | Vex | Analyse | „Am Berg zählt Ausdauer. Sprinter zahlen hier drauf.“ | Etappenprofil Berg |
| 0:27 | Schnitt: Cerberus und Black Knight | Gorrak | Play-by-Play | „Cerberus! Im Nacken von: Black Knight!“ | Abstand unter 1 s |
| 0:31 | Zweier-Ausschnitt | Vex | Lore | „Speed-Wertung: Rang fünf.“ | Cerberus Rang 5 |
| 0:34 | Zweier-Ausschnitt | Gorrak | Lore | „Gegen Rang siebzehn. Das wird kurz.“ | Black Knight Rang 17 |
| 0:38 | Zweier-Ausschnitt | Vex | Spruch | „Black Knight! Rein zufällig steht da jemand mitten in der Engstelle.“ `[vertont]` | Ereignis Tür zu |
| 0:43 | Zweier bleibt, kleines Fenster: Amber an Zwischenzeit 2 | Gorrak | Play-by-Play | „Amber! Bestzeit am Messpunkt. Jetzt bloß nicht nachdenken.“ `[vertont]` | Führungswechsel woanders |
| 0:49 | Zweier-Ausschnitt | Vex | Play-by-Play | „Cerberus! Vorbei an: Black Knight!“ | Überholung |
| 0:55 | Totale, ruhige Phase | Gorrak | Spruch | „Ich rieche Angst auf dieser Strecke.“ `[vertont]` | Wechselrede |
| 0:58 | Totale | Vex | Spruch | „Das ist dein Mittagessen, Gorrak.“ `[vertont]` | Wechselrede |

Der Mitschnitt ist zum Zeigen verdichtet. Im Spiel ist das Ziel etwa 55 bis 65 % Redeanteil, der Rest gehört dem Publikum.

## 2. Grundregeln (Chris, 12.12.)

1. **Eindeutig, wer gemeint ist.** Jedes Ereignis nennt den Handelnden mit Namen. Zweierereignisse (überholen, foulen, blocken, einholen) nennen beide. Die Auswahl nimmt nur Rahmen, deren Platzhalter alle gefüllt werden können (Namensruf vorhanden). Sonst fällt sie auf einen anderen Rahmen zurück oder schweigt.
2. **Bezug hält nur kurz.** Nach einem Namensruf dürfen höchstens zwei Folgezeilen ohne Namen kommen, und nur solange die Kamera dieselbe Figur zeigt. Danach fällt der Name neu.
3. **Kommentar folgt dem Bild.** Regie und Kommentar wählen aus derselben Ereignisliste. Die Regie entscheidet den Schnitt. Der Kommentar spricht über die Figuren im Ausschnitt oder kündigt den nächsten Schnitt an (er kennt ihn aus dem Vorlauf).
4. **Anderes nur mit Fenster.** Ein wichtiges Ereignis außerhalb des Bildes (Führungswechsel an einem anderen Messpunkt) wird nur gesprochen, wenn die Regie dazu das kleine Fenster oder eine Einblendung zeigt. Nie ein Widerspruch zum Bild.
5. **Eine Übertragung für alle.** Gleiche Saat, gleicher Text, gleiche Stimme für alle Zuschauer. Kein „wir“, kein „unser Team“, kein Bezug auf das aktive Team (`activeManagerTeamId` spielt für den Kommentar keine Rolle).
6. **Nur Öffentliches.** Der Kommentar verrät nichts, was der Scouting-Nebel verdeckt. Er nutzt PP, Ergebnisse, Ränge, Awards, Tabelle, Marktwert, Klasse, Verletzungen, Transfers. Keine exakten Attribute.
7. **Gezeigt = gesagt = gebucht.** Zahlen im Kommentar kommen aus derselben Funktion wie die Einblendung.

## 3. Ebenen des Kommentars

| Ebene | Inhalt | Auslöser | Anteil | Farbe im Mockup |
|---|---|---|---|---|
| **Play-by-Play** | Start, Zwischenzeit, Führungswechsel, Abstand, Aufholjagd, Einholen, Sturz, Pfiff, Ziel, Bestzeit | Ereignis im Strom | 40 % | Gold |
| **Analyse** | Warum: Etappenprofil, Klasse, Taktik, Hindernis, Kräfte einteilen, Eingriff des Managers | Ereignis plus Zustand, oder ruhige Phase | 20 % | Türkis |
| **Lore** | Titel, Ränge, Rekorde, Form, Rivalität, Derby, Verletzung, Transfer, Heimwelt | Fakt aus dem Spielstand, wenn die Figur im Bild ist | 20 % | Violett |
| **Spruch** | Pointe, Wechselrede, „'87“ | nach einer Sachzeile oder in ruhiger Phase | 20 % | Orange |
| **Publikum** | Atmo, Jubel, Pfiffe, Sprechchor, Fan-Hymne; die Kabine reagiert darauf | Fan-Pegel (Abschnitt 11) | läuft immer darunter | im Mockup die Atempause |

**Reihenfolge innerhalb eines Moments:** erst die Sache, dann die Einordnung, dann der Spruch. Ein Spruch ohne vorherige Sachzeile ist nur in ruhigen Phasen erlaubt.

### Wer macht was

| | Gorrak Schädelspalter | Vex Nightshade |
|---|---|---|
| Rolle | Reporter am Geschehen, Ex-Profi | Analystin mit dem Zettel |
| Play-by-Play | laute Momente: Start, Sturz, Überholung, Zielsprint | kühle Momente: Zwischenzeit, Abstand, Pfiff, Ergebnis |
| Analyse | Gefühl und Erfahrung („unten überzogen, oben bezahlt“) | Ursache und Profil („am Berg zählt Ausdauer“) |
| Lore | Titel, Geschichte, Rivalität, Verletzung („den kenn ich noch von …“) | Zahlen: Ränge, Tabelle, Marktwert, Gehalt, Transfer |
| Spruch | meint es ernst, „'87“ höchstens einmal je Spiel | trockener Nachsatz, gewinnt die Wechselrede |

### Zuspiel-Muster

- **Sache und Zahl:** Gorrak ruft das Ereignis, Vex liefert die Zahl dazu.
- **Vergleich über zwei Stimmen:** Vex: „Speed-Wertung: Rang fünf.“ Gorrak: „Gegen Rang siebzehn. Das wird kurz.“ Der Sprecherwechsel ist zugleich die Tonnaht.
- **Frage und Antwort:** Gorrak fragt („Vex, was sagst du zu dieser Zeit?“), Vex antwortet mit Fakt oder Pointe.
- **Vorlage und Konter:** Wechselreden aus der Stilprobe, nur in ruhigen Phasen, nie getrennt.
- **Widerspruch:** Gorrak urteilt aus dem Bauch, Vex widerlegt mit dem Rang. Nur wenn der Fakt es hergibt.

## 4. Fakten-Schicht

### 4.1 Was der Spielstand heute schon kennt

| Fakt | Quelle im Code | Beispielzeile |
|---|---|---|
| Rang je Farbe (Power, Speed, Mental, Social) nach PP, PP-Rang gesamt, Tagesbester | `lib/foundation/leaders-modern.ts` (`baueLeadersModell`, `baueSpielerZeilen`, `vergibRaenge`, `baueSpieltagsMvps`), Buchungen aus `lib/foundation/season-points-ledger.ts` (`buildSeasonPointsLedger`) | „Speed-Wertung: Rang sechs.“ |
| Rang je Disziplin (Saison und liga-weit) | `lib/foundation/player-discipline-rank-core.ts` (`buildDisciplineGlobalRankMaps`), `player-discipline-rank-service.ts` | „Im Zeitfahren die Nummer zwei der Liga.“ |
| Saisonleistung, PP je Einsatz, Formkurve der letzten Einsätze | `lib/foundation/player-season-performance.ts`, `LeadersBuchung` je Spieltag | „Drei starke Auftritte in Folge.“ |
| Awards mit Stufe je Saison (MVP, Bester in Speed, All-Star, Rookie, Comeback, Fan-Liebling, Eisernes Herz …) | `lib/awards/awards-katalog.ts`, `lib/awards/awards-historie.ts` (`baueAchievements`), `seasonState.awardsVergabe`, Archiv `SeasonSnapshotRecord.awardsVergabe` | „Der MVP der letzten Saison.“ |
| All-Time je Disziplin und Farbe, Laufbahn, Karriere-PP, Einsätze | `lib/foundation/player-all-time-discipline-stats.ts`, `career-series.ts`, `player-league-career-stats.ts`, `awards-historie.ts` (`baueSpielerHistorie`) | „Mehr Einsätze im Zeitfahren hat keiner.“ |
| Rekordbuch (Superlative, Serien, laufende Serie) | `lib/foundation/league-record-book.ts` (`buildLeagueRecordBook`) | „Die Serie hält: fünf Spieltage Tagesbester im Team.“ |
| Meister, Podium der Vorsaison, Medaillenspiegel, Disziplin-Medaillen der Teams | `lib/foundation/league-records-hall-of-fame.ts`, `ranks-previous-season-podium.ts`, `awards-historie.ts` (`baueMedaillenSpiegel`, `baueDisziplinSpiegel`, `baueTeamMedaillen`) | „Hell Raisers! Der amtierende Meister.“ |
| Tabelle, Liga, Bilanz | `lib/standings/` (`standings-bilanz.ts`, `standings-verhaeltnis.ts`), `lib/season/league-split.ts` | „Tabellenplatz drei gegen Tabellenplatz elf.“ |
| Rivalität, Derby, Verbündete | `lib/rivalries/team-rivalries.ts` (`getTeamRelationship`, `getPrimaryTeamRivalry`), `team-relationship-dynamics.ts` | „Derby. Man hasst sich aus Tradition und mit Hingabe.“ |
| Verletzungen (aktuell, Historie je Saison) | `lib/foundation/player-injury-history.ts` (`buildPlayerInjurySummary`), `lib/fatigue/fatigue-injury-service.ts` | „Erster Einsatz nach der Verletzung.“ |
| Transfers, Rekordablöse, größter Marktwertsprung | `transferHistory` im Spielstand, `league-records-hall-of-fame.ts` (`recordTransferFee`, `biggestMwJump`) | „Der teuerste Transfer der Liga-Geschichte.“ |
| Klasse, Volk, Traits, Team-Identität, Kapitän | Spielerdaten, `teamIdentities`, `lib/morale/team-captain-service.ts` | „Der Kapitän geht selbst auf die Strecke.“ |
| Mensch gegen Mensch | `ownerId` beider Teams | Derby-Aufmachung laut Bibel |

### 4.2 Was noch fehlt

| Fehlt | Wofür | Vorschlag |
|---|---|---|
| **Disziplin-Titel je Spieler und Saison** („dreimaliger Champion im Time Trial“, „amtierender Fechtmeister“) | Chris' wichtigstes Beispiel | Aus dem Archiv ableitbar (PP-Bester je Disziplin und Saison). Sauberer: als eigener Award `disziplin` in `awards-katalog.ts` buchen, ohne Wirkung auf Moral und Werbewert. Das ist eine Chris-Frage. |
| **Bestmarken in der Arena** (Streckenrekord je Etappe, schnellste Zwischenzeit, höchster Sieg) | „Das ist Streckenrekord!“ | Rohwerte der Arena werden heute nicht je Disziplin aufbewahrt. Kleines Archiv `seasonState.arenaBestmarken` am Spieltagsende, nur Anzeige. |
| **Direkter Vergleich Spieler gegen Spieler** („die letzten drei Duelle gingen an …“) | Revanche, Angstgegner | Aus `playerDisciplinePerformances` je Spieltag ableitbar, braucht eine Lesefunktion. |
| **Revanche-Gedächtnis auf dem Feld** (wer hat wen zuletzt gefoult, verletzt, überholt) | Spezialzeile Revanche | Kommt mit dem Ereignisstrom des neuen Kerns. Bis dahin nur auf Team-Ebene. |
| **Beinamen durch Erfolge** (Bibel) | „Die Bergziege“ als Ruf | Später, braucht eigene Vertonung je Beiname. |
| **Heimwelt und Lore je Team als Sprechsatz** | Einlauf, ruhige Phasen | Daten sind da (`teamIdentities`), es fehlen 3 bis 4 geschriebene Sätze je Team (32 Teams). |
| **Heimwelt je Team und Welt je Kulisse** | „Die Hölle kocht!“ beim Heimspiel in der eigenen Welt | Heimspiele kennt der Spielstand (`lib/arena/arena-stand.ts`, `heimSpieltage`, Fanbasis, Stimmung). Die Zuordnung Team zu Heimwelt und Kulisse zu Welt fehlt als Daten: eine kleine feste Tabelle, 32 plus Kulissen. |
| **Podien je Disziplin und Spieltag, dauerhaft** | Titel, Serien, Rekorde über Saisons | Chronik, Abschnitt 12. |
| **Favoritenstatus vor dem Spiel** | „Der Favorit patzt“ | Nur aus Öffentlichem: Disziplin-Rang nach PP, nie aus verdeckten Werten. Lesefunktion fehlt. |

### 4.3 Fakten-Generator

Ein reines Lesemodul (`lib/kommentar/fakten.ts`), zwei Stufen.

**Vor dem Spiel (Zettel):** Für jede Figur und beide Teams werden alle wahren Aussagen gesammelt und bewertet. Jeder Fakt hat: `art`, `subjekt` (Spieler oder Team), optional `gegenueber`, `wert`, `quelle`, `punktzahl`, `rahmen` (welche Satzrahmen ihn sprechen können).

Punktzahl aus drei Teilen:

- **Relevanz:** Fakt passt zur laufenden Disziplin (Disziplin-Titel und Disziplin-Rang zuerst), dann zur Farbe der Disziplin, dann allgemein.
- **Seltenheit:** Rang 1 bis 3 schlägt Rang 6, Rang 6 schlägt Rang 17. Ränge über 20 werden allein nicht gesprochen, nur im Vergleich. Titel schlagen Ränge, Mehrfachtitel schlagen Einzeltitel.
- **Überraschung:** Abstand zwischen Erwartung und Lage (Rang 17 führt gegen Rang 5).

Der Zettel behält je Figur die besten drei, je Team die besten vier, je Paarung die besten zwei Vergleiche. Ergebnis: 40 bis 60 Fakten je Spiel, davon werden 8 bis 12 gesprochen.

**Während des Spiels (Anlass):** Ein Fakt wird gezogen, wenn seine Figur im Bild ist und einer dieser Anlässe eintritt: Start bzw. erster Auftritt, Führung, Zweikampf mit einer zweiten Figur (dann zuerst der Vergleich), Patzer des Favoriten, ruhige Phase. Live entstehen neue Fakten aus dem Strom („drittes Mal eingeholt“, „Bestzeit trotz Sturz“), sie haben Vorrang vor dem Zettel.

**Nicht wiederholen:** jeder Fakt höchstens einmal je Spiel, jede Faktenart höchstens zweimal in Folge, jede Figur höchstens zwei Lore-Zeilen je Spiel. Über Spieltage hinweg merkt sich ein kleiner Ringspeicher im Browser (nicht im Spielstand) die letzten gesprochenen Fakten je Figur.

**Mehrspieler:** Der Zettel ist für beide Teams gleich gebaut und wird aus der Spiel-Saat gezogen. Kein Fakt hängt davon ab, wer zuschaut.

## 5. Auswahl und Takt

### 5.1 Ablauf

1. Die Simulation läuft 2 s voraus und schreibt Ereignisse (Zeit, Ort, Beteiligte, Wichtigkeit).
2. Die **Regie** wählt daraus den Schnitt (Regeln im Kern-Konzept 3.4).
3. Der **Kommentar-Planer** sieht dieselben 2 s und den Schnittplan. Er wählt die Zeile so, dass die Pointe bzw. der Name **auf** dem Ereignis liegt: Start der Zeile = Ereigniszeit minus Dauer bis zum Kernwort. Kurze Rufe (bis 2 s) können genau treffen, längere Zeilen laufen als Nachsatz.
4. Der **Sprecher** (Tonschicht) lädt die Dateien im Vorlauf, spielt sie lückenlos ab und schreibt den Untertitel.

### 5.2 Prioritäten

| Stufe | Was | Regel |
|---|---|---|
| 1 | Entscheidung: Ziel, Bestzeit, Sturz, Verletzung, Führungswechsel im Bild | unterbricht alles außer Stufe 1, sofort |
| 2 | Zweikampf im Bild, Pfiff, Einholen, Eingriff des Managers | wartet höchstens 1,5 s, sonst verfällt es |
| 3 | Zwischenzeit, Abschnittswechsel, Ereignis im kleinen Fenster | wartet höchstens 3 s |
| 4 | Analyse, Lore | nur wenn in den nächsten 4 s nichts aus Stufe 1 bis 2 im Vorlauf steht |
| 5 | Spruch, Wechselrede, Füller | nur in ruhigen Phasen (nichts aus Stufe 1 bis 3 in den nächsten 6 s) |

Weil der Planer 2 s vorausschaut, beginnt er keine lange Zeile, wenn ein Ereignis der Stufe 1 in ihre Laufzeit fällt. Unterbrechen ist die Ausnahme, nicht der Normalfall.

### 5.3 Takt

- **Nie zwei Stimmen gleichzeitig.** Eine Warteschlange, eine Stimme.
- **Pause zwischen Zeilen:** 0,3 bis 0,6 s beim Zuspiel im Duo, mindestens 1,2 s nach einem abgeschlossenen Moment. Nach drei Zeilen in Folge mindestens 3 s Publikum.
- **Abklingzeiten:** gleiches Ereignis 20 s, gleiche Zeile nie zweimal im Spiel und nicht in den nächsten drei Spielen derselben Disziplin, „'87“ einmal je Spiel, Wechselrede höchstens zwei je Spiel, Lore frühestens 6 s nach der letzten Lore.
- **Abbruch beim Schnitt:** Schneidet die Regie von der Figur weg, wird die laufende Zeile zu Ende gesprochen, wenn sie in 1,2 s fertig ist. Sonst wird sie am nächsten Wortende ausgeblendet (150 ms) und nicht wieder aufgenommen. Geplante Folgezeilen zur alten Figur verfallen.
- **Eingriff verwirft Vorlauf:** Geplante, noch nicht begonnene Zeilen fallen weg (Kern-Konzept 9.5). Eine laufende Zeile wird zu Ende gesprochen, wenn sie nach der Neuberechnung noch stimmt, sonst ausgeblendet.
- **Vorspulen:** ab doppeltem Tempo nur noch Stufe 1 als Untertitel und Ruf, ohne Sätze. Beim Sprung schweigt der Kommentar und steigt mit einer Standzeile ein („Zwischenstand:“ als Einblendung, kein Nacherzählen).
- **Spieldauer 3 bis 5 Minuten:** ergibt 35 bis 55 Zeilen je Spiel. Der Kommentar streckt nie das Spiel, keine Zeitlupe für eine Zeile.
- **Zufall:** Die Variantenwahl nutzt einen eigenen Zufallsstrom aus der Spiel-Saat, nie den der Simulation. So bleibt der Fingerabdruck stehen und alle Zuschauer hören dasselbe.

### 5.4 Freier Kameramodus

Der Kommentar bleibt die TV-Übertragung, auch wenn ein Zuschauer selbst eine Figur verfolgt.

- Im freien Modus erscheint ein **kleines TV-Fenster** mit dem Regie-Bild. Der Kommentar gehört sichtbar zu diesem Fenster (Marke „TV-Bild“ am Untertitel).
- Ein Knopf **„Zurück zur Regie“** stellt das Vollbild wieder her. Klick auf das TV-Fenster tut dasselbe.
- Die Fakten-Einblendung nennt immer den Namen, damit die Zeile auch ohne passendes Hauptbild stimmt.
- Kein eigener Kommentar je Zuschauer. Das wäre im Mehrspieler nicht gleich und würde das Mengengerüst sprengen.

## 6. Audio-Bau aus Bausteinen

### 6.1 Vier Bauarten

| Bauart | Aufbau | Beispiel | Naht |
|---|---|---|---|
| **A Ganzer Satz** | eine Datei | „Jetzt geht's in den Berg. Hier wird gestorben.“ | keine |
| **B Ruf plus Satz** | Namensruf, 150 ms, ganzer Satz. Geht mit jedem Satz der Bauart A. | „Alastor! Runter von der Rampe, und ab dafür!“ | Ausruf, natürliche Pause |
| **C Rahmen plus Wert** | Rahmen mit offenem Ende, 200 ms, Wert als kurzer eigener Satz | „Speed-Wertung: Rang sechs.“ | Doppelpunkt |
| **D Zwei Namen** | Ruf, kurzer Rahmen, zweiter Name in der ruhigen Fassung | „Cerberus! Vorbei an: Black Knight!“ | zwei Ausrufe |

Die Bibel-Regel bleibt: **Namen nie mitten im Satz, nie gebeugt.** Bauart D nutzt die beiden vorhandenen Fassungen jedes Namens (`ruf` vorn, `ruhig` hinten). Der Mittelteil ist ein Rahmen, der grammatisch ohne Beugung auskommt („Vorbei an:“, „Im Nacken von:“, „Foul an:“, „Gestoppt von:“, „Abgedrängt von:“).

**Vergleiche laufen über beide Stimmen** (Abschnitt 3, Zuspiel). So muss nie eine Zahl mitten in einen Satz geschnitten werden.

### 6.2 Was vertont wird

| Gruppe | Inhalt | Dateien (beide Stimmen) |
|---|---|---|
| Namen (vorhanden) | 439 Spieler, 32 Teams, je Stimme `ruf` und `ruhig` | 1.884 |
| Werte | „Rang eins.“ bis „Rang vierzig.“, „Tabellenplatz eins.“ bis „sechzehn.“, „Der zweite Titel.“ bis „Der neunte Titel.“, Abstände („Unter einer Sekunde.“ bis „Über zehn Sekunden.“, 12 Stufen), Serien (2 bis 10) | 170 |
| Lore-Rahmen allgemein | Wertungen der vier Farben, PP-Rang, MVP, Awards, Meister, Vorsaison, Rekord, Verletzung, Transfer, Kapitän, Derby, Mensch gegen Mensch, je 2 bis 3 Varianten | 200 |
| Disziplin-Titel | je Disziplin „Amtierender Meister im Zeitfahren.“, „Meister im Zeitfahren.“ (für „Dreimal“ kommt ein Wert davor) als ganze Sätze | 80 |
| Zwei-Namen-Rahmen | 10 allgemein, 4 bis 6 je Disziplin | 220 |
| Team-Lore | 3 Sätze je Team, auf beide Stimmen verteilt | 96 |
| Je Disziplin | 30 Ereignisse × 5 Varianten Play-by-Play und Spruch (150), 40 Analyse, 20 Wechselreden-Zeilen, 10 Etappen- bzw. Format-Ansagen = 220 | 4.400 |
| Allgemein (vorhanden und Rest) | Begrüßung, Ergebnis, Foul, Pfiff, Verletzung, Füller | 120 |
| **Summe** | | **rund 7.200** |

Zeiten („4:12,3“) werden **nicht** gesprochen. Sie stehen in der Einblendung. Gesprochen wird der Abstand in Stufen.

### 6.3 Größe

- Gemessen am Bestand: 1.884 Namen = 9,9 MB (5 KB je Datei), 217 Sätze = 3,3 MB (15 KB je Datei), Format mono Opus 32 kbit/s.
- Hochrechnung: 4.900 Sätze × 15 KB = 74 MB, 400 kurze Werte und Rahmen × 6 KB = 2,4 MB, Namen 9,9 MB. **Zusammen rund 90 MB.**
- **Je Spiel geladen:** die Disziplin (3,3 MB), Allgemeines und Lore (5 MB), nur die 12 bis 24 Namen der Teilnehmer (0,2 MB). Rund 10 MB, im Hintergrund während des Einlaufs.
- **Klein halten:** nur laden, was die Disziplin braucht. Sätze bei 24 kbit/s prüfen (spart ein Viertel). Stille vorn und hinten beim Bau abschneiden. Varianten je Ereignis nach Häufigkeit staffeln (häufige 6, seltene 3). Keine Zeile, die in keinem Rahmen landet.

### 6.4 Damit es nicht abgehackt klingt

- Nähte nur an Stellen, an denen ein Sprecher ohnehin absetzt: nach einem Ausruf, an einem Doppelpunkt, beim Sprecherwechsel.
- Alle Dateien beim Bau auf gleiche Lautheit bringen, Stille abschneiden, 10 ms Ein- und Ausblendung.
- Abspielen über Web Audio mit festem Zeitplan (`start(zeit)`), nicht über lose `<audio>`-Elemente. Die Dateien sind dank Vorlauf schon dekodiert.
- Publikum als durchgehendes Bett unter dem Kommentar, bei Sprache 4 dB leiser. Das deckt die Nähte.
- Werte in **einer** Betonung (Satzende), Rahmen in offener Betonung. Der Prüfsatz beim Vertonen: Rahmen plus drei verschiedene Werte anhören.
- Gleiche Stimmeinstellung je Figur für die ganze Bibliothek, Emotionsmarke nur aus dem Feld `emotion`.

### 6.5 Fish Audio und Untertitel

- Vertont wird vorab per Skript, in Tranchen je Disziplin, unter Sperre, ohne Wiederholung eines Auftrags. Nichts zur Laufzeit. Textmenge: rund 5.300 neue Texte, im Mittel 45 Zeichen, zusammen etwa 240.000 Zeichen. Das Freikontingent ist vor jeder Tranche zu prüfen.
- Jede Datei steht mit Text, Sprecher, Ebene, Bauart, Dauer und Platzhaltern in `index.json`. **Der Untertitel kommt immer aus demselben Eintrag**, auch bei Ton aus. Fehlt eine Tondatei, läuft der Untertitel mit geschätzter Dauer (Zeichen × 65 ms).

## 7. Schreib-Pipeline

1. **Fable:** Stilregeln (vorhanden), Ebenen und Bauarten (dieses Papier), je Disziplin die Ereignisliste mit Auslöser, Beteiligten und Pflichtplatzhaltern, dazu 2 Musterzeilen je Ebene. Etwa 15.000 Tokens Ausgabe je Disziplin.
2. **Sonnet 1 (Schreiber):** schreibt die Masse je Disziplin nach Liste und Stilseite, rund 220 Zeilen als JSON. Etwa 40.000 Tokens Eingabe, 25.000 Ausgabe.
3. **Skript-Prüfung (kostenlos):** Wortzahl, Platzhalter nur am Rand, keine Dopplung in der ganzen Bibliothek, kein „er/sie“, Verbotsliste (Denglisch, Breakdance, Zeitlupe), jede Zweier-Zeile hat zwei Platzhalter.
4. **Sonnet 2 (Sprachprüfer):** liest laut im Kopf nach der „einen Prüfung“, streicht und schreibt um, markiert Zweifelsfälle. Etwa 45.000 Tokens Eingabe, 12.000 Ausgabe.
5. **Chris:** Hörprobe. Je Disziplin 20 vertonte Zeilen (5 je Ebene) plus ein zusammengesetzter 60-Sekunden-Mitschnitt. Erst nach seinem Ja wird der Rest vertont.

**Je Disziplin grob 150.000 bis 200.000 Tokens** über alle Schritte, mit Einlesen der Agenten. Für 20 Disziplinen 3 bis 4 Millionen Tokens, fast alles Sonnet.

## 8. Bau-Reihenfolge (Sonnet, kleine PRs)

| PR | Inhalt | Wertung |
|---|---|---|
| K1 | Datenformat: `ebene`, `bauart`, `akteur`/`ziel`-Platzhalter, `prioritaet` in den Bausteinen. Prüfskript aus 7.3 als Test. | nein |
| K2 | `lib/kommentar/fakten.ts`: Zettel aus den Quellen in 4.1, nur lesen, Test am Abbild des echten Spielstands, Nebel-Test (kein verdeckter Wert im Ergebnis). | nein |
| K3 | Sprecher: Web-Audio-Warteschlange, Bauarten A bis D, Untertitel-Band, Lautstärke und Stumm. Hörbar auf einer Testseite. | nein |
| K4 | Zeitfahren-Pilot: Ereignis-Abgriff aus der heutigen Engine als reine Anzeige (WeakMap bzw. modulweite Liste, eigener Zufallsstrom), Planer mit Prioritäten und Abklingzeiten. Fingerabdruck muss gleich Soll bleiben. | nein, mit Nachweis |
| K5 | Kopplung an die Regie: Kommentar folgt dem Schnitt, kleines Fenster, freier Modus mit TV-Fenster und „Zurück zur Regie“. | nein |
| K6 | Texte Zeitfahren vollständig (Analyse, Lore-Rahmen, Zwei-Namen-Rahmen, Werte), Vertonung der Tranche, Hörprobe für Chris. | nein |
| K7 | **Chronik** (Abschnitt 12): Stempel `chronikRegel` über `node scripts/neue-regel.mjs chronik --env OLY_CHRONIK`, Schreiben bei der Spieltagsbuchung und am Saisonende, Nachtrag für die laufende Saison aus den vorhandenen Buchungen, Lesefunktionen für Titel, Serien, Rekorde. Erweitert den Spielstand, deshalb eigener Schritt mit Stempel und Rückweg. | nein: liest nur gebuchte PP, bucht keine Punkte, keine Moral, kein Geld. Fingerabdruck als Nachweis. |
| K7b | Publikum (Abschnitt 11): Fan-Pegel als Lesefunktion, Tabelle Heimwelt, Atmo-Stufen, Sprechchor und Hymne für ein Pilot-Team, Reaktionszeilen der Kabine. | nein |
| K7c | Spieltags-Zeitung (Abschnitt 13) aus Chronik und Höhepunkten. | nein |
| K8 | Ausrollen auf die übrigen 19 Disziplinen, je Disziplin ein PR mit Text, Ton und Ereignis-Abgriff. Mit dem neuen Kern kommt der Abgriff aus dem Ereignisstrom. | nein |

K1 bis K6 brauchen keinen Regel-Stempel, sie lesen und zeigen nur. K7 schreibt in den Spielstand und bekommt deshalb den Stempel `chronikRegel` nach dem Regel-Stempel-Muster.

## 9. Mockup

`public/mockups/kommentar-12-12.html`: Zeitfahren in Draufsicht (Platzhalter), 60 Sekunden als Schleife.

- Untertitel-Band mit Sprecher, Text und Ebene in Farbe.
- Rechts die genutzten Fakten mit Quelle im Code und der Marke „fehlt noch“.
- Regie-Feld mit Grund des Schnitts. Bei 0:27 schneidet die Regie auf Cerberus und Black Knight, der Kommentar nennt beide.
- Bei 0:43 kleines Fenster für den Führungswechsel an Zwischenzeit 2.
- Knopf „Freier Modus“: Hauptbild folgt einer Figur, TV-Fenster zeigt das Regie-Bild, Knopf „Zurück zur Regie“.
- Die Publikums-Ebene ist im Mockup nur als Atempause angedeutet, ohne Atmo-Ton.
- Echte Tondateien für Namen und die vertonten Sätze. Neue Rahmen laufen als Untertitel mit der Marke „noch nicht vertont“.
- Schalter: `?t=<sekunde>&halt=1` für ein Standbild, `?frei=1` für den freien Modus.

## 10. Fragen an Chris

1. **Disziplin-Titel:** Wer ist „Meister im Zeitfahren“ einer Saison: der Spieler mit den meisten Podiumspunkten (3-2-1 je Spieltag) oder der mit der höchsten PP-Summe in der Disziplin? Der Titel bleibt ohne Wirkung auf Moral und Geld.
2. **Zahlen-Bau:** Ist „Speed-Wertung: Rang sechs.“ (Rahmen plus Wert) für dich in Ordnung, oder sollen Ränge nur als ganze Sätze vertont werden (klingt runder, kostet rund 600 Dateien mehr)?
3. **Zwei Namen:** Reicht die Form „Cerberus! Vorbei an: Black Knight!“ (zweiter Name unbetont am Ende), oder willst du dafür erst eine Hörprobe?
4. **Fan-Hymne und Sprechchor:** Fish Audio spricht, singt aber keine Chöre. Darf dafür ein zweites Werkzeug geprüft werden (Stilprobe an einem Team, vorab erzeugt, nichts zur Laufzeit), oder zuerst nur gesprochene Sprechchöre aus übereinandergelegten Stimmen?
5. **Freier Modus:** kleines TV-Fenster mit dem Regie-Bild als Standard, oder lieber nur die Marke „TV-Bild“ am Untertitel?

## 11. Publikum und Heimspiel (Chris, 12.12.)

**Grundsatz:** Die Fans sind Ton und Stimmung, nie Wertung. Der Fan-Pegel ist eine reine Lesefunktion, er verändert keinen Wurf und keinen Wert.

### 11.1 Fan-Pegel

Eine Zahl von 0 bis 5 je Seite, laufend neu berechnet, für alle Zuschauer gleich.

| Signal | Quelle | Wirkung |
|---|---|---|
| Heimspiel | `lib/arena/arena-stand.ts` (`heimSpieltage`), Heimteam aus der Spieltags-Übersicht (`homeTeamId`) | +1 für das Heimteam, dauerhaft |
| Disziplin in der Heimwelt | neue Tabelle Team zu Heimwelt, Kulisse zu Welt (fehlt, Abschnitt 4.2) | +1 dauerhaft, schaltet Heimwelt-Zeilen frei |
| Fanbasis und Stimmung der Arena | `holeArenaStand` | 0 bis +1 dauerhaft |
| Derby, Mensch gegen Mensch | `lib/rivalries/team-rivalries.ts`, `ownerId` | +1 für beide Seiten |
| Spielstand | Ereignisstrom: Führung, Aufholjagd, knappes Ende | +1 für kurze Zeit (8 bis 15 s) |
| Höhepunkt | Ereignis der Stufe 1 | Spitze für 3 bis 5 s |

Die Gästefans gibt es auch, sie starten bei 0 und kommen nur über Spielstand, Derby und Höhepunkte hoch.

### 11.2 Was man hört

| Pegel | Ton |
|---|---|
| 0 bis 1 | Grundrauschen, einzelne Rufe |
| 2 bis 3 | volle Tribüne, Klatschen im Takt, Sprechchor mit dem Teamnamen bei Führung |
| 4 | Sprechchor in Wellen, Pfiffe gegen den Gast, Trommeln |
| 5 | die Fan-Hymne setzt ein (10 bis 15 s), nur bei Heimspiel in der Heimwelt oder im Derby, höchstens zweimal je Spiel |

**Material:** 4 Atmo-Schleifen (gemeinsam für alle), je Team 2 Sprechchöre und 1 Hymne (32 Teams: 96 Dateien, rund 6 MB), je Heimwelt eine Klangfarbe über der Atmo (Hölle: Grollen und Feuer). Geladen werden nur die zwei Teams des Spiels. Bibel: „Team-Hymnen später“, deshalb Pilot mit einem Team.

**Mischung:** Das Publikum liegt unter dem Kommentar und wird bei Sprache 4 dB leiser. Bei Pegel 5 dreht es sich um: Die Kabine schweigt 3 s oder ruft gegen den Lärm an (eigene, lautere Zeilen).

### 11.3 Die Kabine reagiert

- Der Fan-Pegel schreibt eigene Ereignisse in denselben Strom (`publikum_laut`, `publikum_pfeift`, `hymne`). Der Planer behandelt sie wie Stufe 4 bis 5.
- Je Heimwelt 4 bis 6 Zeilen als ganze Sätze: „Die Hölle kocht!“, „Hell Raisers! Zu Hause sind die doppelt so laut.“ Dazu 20 allgemeine Reaktionen („Hören Sie das? Ich auch. Leider.“).
- Gorrak liebt den Lärm, Vex erträgt ihn. Das Muster bleibt Vorlage und Konter.
- Keine Zeile behauptet einen Vorteil durch die Fans.

## 12. Chronik: Historie als Faktenquelle (Chris, 12.12.)

### 12.1 Was es schon gibt

- **Awards:** `lib/awards/` (Katalog mit 16 Spieler- und 3 Team-Awards, Vergabe am Saisonende, Stempel `seasonState.awardsRegel`), gebucht in `seasonState.awardsVergabe`, archiviert in `SeasonSnapshotRecord.awardsVergabe`. Darin auch die Tagesbesten je Spieltag (`tage`).
- **Einzelauftritte:** `playerDisciplinePerformances` der laufenden Saison, im Saison-Archiv nur als optionales Feld. Das ist die Rohquelle, aber groß und nicht für die Ewigkeit gedacht.
- **Rekordbuch und Ruhmeshalle** rechnen bei jedem Aufruf neu aus Archiv und Buchungen (`league-record-book.ts`, `league-records-hall-of-fame.ts`).

Es fehlt ein kleines, dauerhaftes Gedächtnis, das auch dann noch stimmt, wenn alte Rohdaten ausgedünnt werden.

### 12.2 Speicherformat

Ein Feld `chronik` im Spielstand, nur Zahlen. Spieler, Teams und Disziplinen stehen als Index in drei Nachschlagelisten am Anfang, nie als Text.

```
chronik: {
  v: 1,
  spieler: ["player-0001-umbros", ...],     // Index = Spielernummer der Chronik
  teams: ["team-id", ...],
  disziplinen: ["time-trial", ...],
  saisons: [{
    s: 3,                                      // Saisonnummer
    podien: [[tag, liga, dis, p1, p2, p3, pp1, pp2, pp3], ...],   // PP mal 10 als ganze Zahl
    titel:  [[dis, liga, p1, p2, p3], ...],   // am Saisonende, je Disziplin und Liga
    hoehe:  [[tag, partie, dis, art, akteur, ziel, wichtigkeit], ...]   // 3 Höhepunkte je Partie
  }],
  rekorde: [[art, dis, halter, wert, s, tag], ...]   // nur der aktuelle Halter je Rekordart
}
```

- **Podien:** je Spieltag, Liga und Disziplin die Plätze 1 bis 3 nach Player Points. Quelle ist die gebuchte PP-Zahl (gezeigt = gebucht).
- **Titel:** am Saisonende aus den Podien der Saison. Awards werden **nicht** kopiert, sie stehen schon in `awardsVergabe`.
- **Rekorde:** höchste PP in einem Auftritt je Disziplin, längste Podiumsserie, meiste Titel, Bestmarke der Arena je Etappe bzw. Format. Ein neuer Halter ersetzt den alten, der alte Wert geht in die Zeile `hoehe` des Tages („Rekord gebrochen“).
- **Höhepunkte:** drei Ereignisse je Partie mit der höchsten Wichtigkeit, als Art-Nummer mit Beteiligten. Sie tragen die Zeitung.

### 12.3 Größe je Saison

| Teil | Menge (20 Spieltage, 2 Ligen, im Höchstfall alle 20 Disziplinen je Spieltag) | roh |
|---|---|---|
| Podien | 800 Zeilen × 9 Zahlen | 30 KB |
| Titel | 40 Zeilen × 5 Zahlen | 1 KB |
| Höhepunkte | 320 Partien × 3 Zeilen × 7 Zahlen | 25 KB |
| Rekorde | etwa 80 Zeilen, wächst nicht je Saison | 2 KB |
| Nachschlagelisten | 439 Spieler, 32 Teams, 20 Disziplinen, einmalig | 12 KB |

**Rund 55 bis 60 KB je Saison roh, gepackt etwa 15 KB.** Zehn Saisons bleiben unter 1 MB. Spielt ein Spieltag weniger Disziplinen, ist es entsprechend weniger. Wird es je zu viel, fallen zuerst die Höhepunkte alter Saisons weg, Podien und Titel bleiben.

### 12.4 Regel-Stempel

- Stempel `seasonState.chronikRegel`, Abfrage nur über `chronikRegelFuer(gameState)`, Rückweg `OLY_CHRONIK=aus` bzw. `aus-sofort`, nur Server.
- Neues Spiel: ab Saison 1. Laufender Spielstand: ab dem nächsten gebuchten Spieltag, die laufende Saison wird einmal aus den vorhandenen Buchungen nachgetragen. Archivierte Saisons werden nachgetragen, soweit ihre Einzelauftritte noch vorliegen, sonst bleiben sie leer und werden nie geraten.
- Geschrieben wird nur vom Server bei der Spieltagsbuchung und beim Saisonabschluss. Ein nachgebuchter älterer Spieltag ersetzt seine Zeilen (Schlüssel Tag, Liga, Disziplin), nichts wird hochgezählt.
- Mehrspieler: die Chronik gehört der Liga, nicht einem Manager.

### 12.5 Was der Fakten-Generator daraus liest

| Aussage | Ableitung |
|---|---|
| „Amtierender Meister im Zeitfahren.“ | `titel` der Vorsaison, Platz 1 |
| „Dreimal Meister im Zeitfahren.“ | Zahl der `titel`-Zeilen mit Platz 1 je Spieler und Disziplin |
| „Rekordhalter.“ | `rekorde`, Halter gleich Spieler |
| „Vier Spieltage in Folge auf dem Podium.“ | `podien` der laufenden Saison, Folge je Spieler und Disziplin |
| „Letzte Woche noch Tagessieger.“ | `podien` des letzten Spieltags |
| „Noch nie auf dem Podium.“ | kein Eintrag, nur wenn die Chronik seit Saison 1 lückenlos ist |
| „Der MVP der letzten Saison.“ | weiter aus `awardsVergabe` |
| „Den Rekord jagt heute …“ | `rekorde` plus Zwischenstand aus dem Ereignisstrom |

## 13. Spieltags-Zeitung (Skizze)

**Wann:** nach dem gebuchten Spieltag, nie davor. Eine Seite, für alle Manager gleich, nur die Reihenfolge stellt das eigene Team nach oben (`activeManagerTeamId` sortiert, es ändert keinen Inhalt).

**Woraus:** nichts wird eigens gespeichert außer den Höhepunkten der Chronik. Die Zeitung wird beim Öffnen gebaut.

| Teil | Quelle | Regel |
|---|---|---|
| **Schlagzeile** | Höhepunkte aller Partien, Tabelle vor und nach dem Spieltag | höchste Punktzahl aus Wichtigkeit, Überraschung (Außenseiter schlägt Favorit) und Tragweite (Tabellenführung, Derby) |
| **Drei Kurzmeldungen** | nächste drei, je Liga mindestens eine | nie zweimal dasselbe Team |
| **Szene des Tages** | Höhepunkt mit der höchsten Wichtigkeit, mit Partie und Zeitpunkt | Knopf „Ansehen“ springt in die Begegnung (Bibel: in jede Begegnung hineinspringen) |
| **Zitat aus der Kabine** | die Zeile, die Gorrak oder Vex zu dieser Art Ereignis sagen (gleiche Bibliothek, gleiche Saat) | für KI-Partien, die niemand gesehen hat, wird sie aus Ereignisart und Saat bestimmt, nicht erfunden |
| **Rekorde und Serien** | `rekorde` und `podien` der Chronik | nur neue oder gebrochene Marken |
| **Podien des Tages** | `podien` des Spieltags | je Disziplin Platz 1 bis 3 mit PP |
| **Von den Rängen** | Fan-Pegel der Heimspiele | lauteste Arena des Tages |

**Text:** feste Schlagzeilen-Rahmen je Ereignisart (4 bis 6 Varianten), mit Namen und Zahlen gefüllt. Hier dürfen Namen mitten im Satz stehen, es ist Text und kein Ton. Kein KI-Aufruf zur Laufzeit. Ton gibt es nur für das Zitat (die vorhandene Datei).

**Mehrspieler:** neutraler Ton wie in der Übertragung, Mensch gegen Mensch bekommt die Derby-Aufmachung.
