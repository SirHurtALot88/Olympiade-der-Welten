# Karriereseite im Spielerprofil (Entwurf, 22.12.)

**Stand:** Gebaut (22.12. abends), Abschnitt 7 beschreibt den Baustand. Mockup von Chris am 22.12. gutgeheißen („das ist wirklich gut geworden“), seine Rückmeldung steht in Abschnitt 1a. Mockup `public/mockups/karriereseite-22-12.html`
(`?fall=viele|erste`, `?quelle=1` markiert die Herkunft jeder Spalte, `?grafik=pp|rang|staerke|mw|medaillen`).
Alle Zahlen im Mockup sind Beispielwerte, auch der Text der Tafel „Geschichte“. Bilder: `/mnt/project-files/karriereseite/`.

## 1. Auftrag (Chris, 22.12., wörtlich)

> „… das mit den Medaillen finde ich super wichtig, dass das in der Karriereseite getrackt wird, damit man sehen kann, wie gut war der Spieler über die Seasons. … dass die Karriereseite vom Spieler nochmal neu modelliert werden soll, beziehungsweise die Tabelle viel mehr gefüllt. … wirklich coole Stats reinbringt, die man über die Jahre sehr gut miteinander vergleichen kann, was die Performance von den Spielern hervorhebt, Verletzungen und so weiter.“

Dazu aus derselben Nachricht: Gold, Silber, Bronze und zusätzlich Top 10, Top 25, Top 50 als Zähler im Profil. Die neuen MVS-Punkte und das Speichern der Zähler baut der Thread „MVS auf zwei Ligen anpassen“; dieser Entwurf rechnet mit seinen Werten.

## 1a. Chris' Rückmeldung zum Mockup (22.12., 20:15 UTC)

Für den Bau, über das Mockup hinaus:

- **Welt ergänzen:** „Vorne fehlt mir noch, in welcher Welt das ist. Weil du hast zwar Liga drin, aber wir haben ja jetzt unterschiedliche Welten.“ Also eine Spalte Welt vor der Liga.
- **Hover mit Auflistung:** „Wäre cool, wenn man einfach immer mit dem Hovern dann so eine Auflistung bekommt, was dahinter steckt.“ Gilt für Awards, Spieler des Spieltags und die übrigen Zähler.
- **Verletzungsliste scrollbar:** „wie so eine kleine Historie, da müsste man dann auch scrollen können“. Nur die Liste scrollt, nie die Seite.
- **Verlauf:** Standard bleibt PP („ich glaube, so ist es schon gut“), Marktwert bleibt als Umschalter.
- **Beispielwerte:** 38 Einsätze in einer Saison mit 20 Spieltagen sind zu viel; das ist nur ein Fehler der Beispieldaten, kein Wunsch.
- Ausdrücklich gelobt: Unterstreichung des Bestwerts, Disziplinen der Laufbahn mit Ø Platz und bestem Platz, PP je Bereich, Verletzungsjahr im Zusammenhang mit Stärke und Marktwert, Support.

## 2. Frühere Wünsche, die eingebaut sind

| Wann | Wunsch | Wo im Entwurf |
|---|---|---|
| 16.12. (Notiz) | Die Karriere soll Verletzungen zeigen; Medaillen je Disziplin, Top 10, Top 25 fehlen | Spalten „Ausfälle“, Tafel „Verletzungen, Karten“, Tafel „Disziplinen der Laufbahn“ |
| 19.12. 15:10 | Wie beim Football Manager: Leistung und Karriere direkt sichtbar, nicht nur Attribute; Player Points aus den Bereichen | Tabelle mit PP je Bereich, Kopf „Laufbahn gesamt“ |
| 19.12. 18:15 | Stationen kurz und hübsch, Medaillen als Icons, Verletzung mit rotem Kreuz | Plaketten in „Stationen und Awards“, rotes Kreuz in Tabelle, Grafik und Verletzungsliste |
| 19.12. 18:15 | Keine Legenden und Erklärtexte fest im Bild | nur eine Zeile unter dem Titel der Tabelle; Erklärungen gehören in den Hover |
| 19.12. 23:22 | Wo Stationen und Medaillen stehen, gehören auch die Saison-Awards hin | Spalte „Awards“ mit Pokal, goldene Plaketten, Zähler im Kopf |
| 19.12. (offene Frage 4) | Reichen die Spalten der Karriere, fehlt z. B. Gehalt? | Gehalt, Marktwert und Stärke stehen jetzt je Saison in der Tabelle |
| 19.12. Farbkonzept | Kästchen FM-Art, Richtung als Pfeil, Kennfarbe nur als Streifen, Schild je Tafel | durchgehend so gebaut |

Nicht gefunden wurden Wünsche zur Karriereseite zwischen 19.12. abends und 22.12. nachmittags (die Chat-Suche des Koordinators deckt diesen Zeitraum nicht ab).

## 3. Aufbau der Seite

1. **Kopf „Laufbahn gesamt“:** Bild, Name, Klasse, Team, Alter. Daneben neun Kacheln: Saisons, Einsätze, Player Points, Ø PP je Einsatz, Medaillen (Gold, Silber, Bronze), Unter den Besten (Top 10, Top 25, Top 50), Awards, Verletzungen mit verpassten Spieltagen, Spieler des Spieltags.
2. **Tabelle „Saison für Saison“** (Herzstück, volle Breite, neueste Saison oben, jede Spalte sortierbar): 30 Spalten in sechs Gruppen, siehe Abschnitt 5. Die laufende Saison ist golden markiert. Unterstrichen ist je Spalte der Bestwert der Laufbahn. Zwei Fußzeilen: „Laufbahn“ (Summen) und „Ø je Saison“ (nur abgeschlossene Saisons).
3. **Verlauf:** Säulen je Saison, umschaltbar PP, PP-Rang, Stärke, Marktwert, Medaillen. Unter jeder Säule das Wappen des Teams, und ein rotes Kreuz mit den verpassten Spieltagen. So sieht man Leistungsknick und Verletzung im selben Bild. Darüber drei Bestmarken.
4. **Disziplinen der Laufbahn:** je Disziplin Starts, Gold, Silber, Bronze, Top 10, Ø Platz, bester Platz, PP. Sortierbar.
5. **Verletzungen, Karten:** jede Verletzung mit Saison und Spieltag, Diagnose, Schwere, Disziplin, Ausfall und bleibender Folge. Darunter Karten der Laufbahn und Support.
6. **Stationen und Awards:** Plaketten, neueste oben: Awards (gold), Wechsel mit Ablöse, Verlängerung, Verpflichtung.

**Erste Saison:** Die Tabelle hat eine Zeile. Den freien Platz nimmt „Saison 1, Spieltag für Spieltag“: 20 Felder, je gespieltem Spieltag PP als Säule, Disziplin, Platz im Kästchen und Medaille. Die Tafel „Verlauf“ entfällt (ein Vergleich über Jahre ergibt mit einer Saison keinen Sinn), dafür steht die „Geschichte“ des Spielers (hinterlegter Text) auf der Seite.

**Viele Saisons:** Die Tabelle wächst, ab neun Zeilen ist die Seite bei 1920 × 1080 voll. Ab der zehnten Saison scrollt nur die Tabelle (Kopfzeile und Fußzeilen bleiben stehen), nie die Seite.

## 4. Regeln im Entwurf

- **Farben:** PP-Rang, MVS-Rang und Ø Platz im Kästchen nach Stufe, verglichen mit allen Spielern beider Ligen (Schild „Alle Spieler · beide Ligen“). Stärke im Kästchen nach der Skala „Absolut“. Veränderung zur Vorsaison als Pfeil mit Vorzeichen, nur Grün und Rot. Bereiche tragen ihre Kennfarbe nur als Streifen im Spaltenkopf. Gold nur für die laufende Saison und die gewählte Sortierung. Der Bestwert der Laufbahn ist unterstrichen, nicht gefärbt.
- **Keine Note neben der Zahl,** keine fest eingeblendeten Erklärtexte. Jede Spalte bekommt im Bau einen Hover (z. B. „Top 25: so oft unter den besten 25 einer Disziplin, einschließlich Medaillen“).
- **Zählweise Top 10, 25, 50:** einschließlich der Medaillenplätze (entschieden vom Koordinator, 22.12.; wie der heutige Top-10-Zähler). Muss zum MVS-Thread passen.
- **Frühere Leben** (Wiedergeburt): je früherem Leben eine graue Zeile unter der Tabelle mit Saison, Alter am Ende, Team und Stärke (entschieden vom Koordinator, 22.12.; Quelle `lebenslauf.fruehere`). Im Mockup nicht gezeigt, weil der Beispielspieler im ersten Leben ist.
- **Beispielwerte Stärke:** 62 bis 72, weil der Schnitt der zwölf Attribute bei etwa 78 an seine Grenze stößt.
- **Fremde Spieler:** Marktwert als Spanne über `marktwertGeld` und `marktwertSpanneSaison`, Stärke und Alter nach den Scouting-Regeln, Gehalt nur wenn bekannt. Die Seite verrät nichts, was das Profil sonst verbirgt.
- **Mehrspieler:** reine Anzeige, liest das gezeigte Profil, nichts hängt an einem festen Team.
- **Schrift:** RaniraSeason für Titel und Namen, Barlow Condensed für alles andere.

## 5. Werteliste

**A. Gibt es schon je Saison** (Archiv `seasonHistory` / `historyRows` in `lib/foundation/player-detail-drawer.ts`, Schnappschuss `SeasonSnapshotPlayerPerformanceRecord`)

| Wert | Quelle |
|---|---|
| Saison, Team, Liga | `seasonName`, `teamName`, `leagueTier` |
| Platz des Teams | `buildTeamCareerSeries` (`rank`, liga-lokal) |
| Einsätze, PP, PP-Rang | `appearances`, `pps`, `ppsRank` |
| Ø PP je Einsatz | `averageContribution` bzw. PP durch Einsätze |
| MVS, MVS-Rang | `mvs`, `mvsRank` (Werte ändern sich mit dem MVS-Thread) |
| Gold | Laufbahn-Zähler `rang1` je Disziplin (`player-discipline-laufbahn.ts`) |
| Top 10 | `top10Count` |
| Spieler des Spiels | meiste PP im Duell: laufende Saison aus dem Ledger, frühere aus `karriereArchiv.spielBeste` |
| Awards | `seasonAwards` (`player-season-awards.ts`) |
| Stärke, Veränderung | `ovr`, Differenz zur Vorsaison; auf Liga-Skala `ovrLiga` erst seit 20.12. |
| Marktwert, Gehalt, Vertragslänge | `marketValue`, `salary`, `contractLength` |
| Verletzungen, verpasste Spieltage | `injuriesCount`, `matchdaysMissed`; einzeln mit Diagnose, Schwere, Disziplin in `injuryHistoryRows` |
| Beste Disziplin | `bestDisciplineLabel`, `bestDisciplineScore` |
| Je Disziplin: Starts, Ø Platz, bester Platz, bester Wert, PP | Laufbahn-Zähler `starts`, `rangSumme`, `bestRang`, `bestWertung`; PP aus `disciplineBreakdown` |
| Wechsel mit Ablöse, Verpflichtung | `transferHistory` |
| Karten und Support der Laufbahn | `karten.karriere`, `support.karriere` |
| Laufende Saison je Spieltag (PP, Disziplin, Platz) | Punkte-Ledger `pointEntries` (`rankInDiscipline`, `matchdayId`) |
| Geschichte | `flavorDe` |

**B. Wird aus Vorhandenem gerechnet**

| Wert | Wie |
|---|---|
| Alter je Saison | heutiges Alter aus dem Lebenslauf (`lib/alter/lebenslauf.ts`) minus Saisonabstand |
| Bestwert der Laufbahn je Spalte, Summen, Ø je Saison, Bestmarken | aus den Zeilen |
| Veränderung von Stärke und Marktwert | Differenz zur Vorsaison |

**C. Muss neu gespeichert werden** (im Mockup mit `?quelle=1` pink markiert). Nachtrag 22.12. abends: Die Medaillen- und Top-Zähler baut PR 3054 („MVS auf zwei Ligen anpassen“): je Saison und Disziplin in `disciplineBreakdown[].laufbahn` als `siege`, `silber`, `bronze`, `top10`, `top25`, `top50` (Stufen enthalten die besseren Plätze); `baueKarriereStart` liefert je Saison `plaetze` und `medaillen`, Hover-Text `PLATZ_ERKLAERUNG`. Fehlt `top50`, ist die Saison älter, dann gibt es nur `siege`, `podien` und Top 10. Karten und Verlängerungen je Saison fehlen weiter.

| Wert | Stand heute |
|---|---|
| Silber und Bronze getrennt je Saison und je Disziplin | das Archiv kennt nur Siege und Podien (Platz 2 und 3 zusammen); nur die laufende Saison ist exakt. Kommt mit dem MVS-Thread |
| Top 25, Top 50 je Saison; Top 10 je Disziplin | gibt es nicht. Kommt mit dem MVS-Thread (je Disziplin bitte mitzählen) |
| Karten je Saison | `kartenKonto` führt nur Laufbahn und laufende Saison; am Saisonende die Saisonzahl ins Archiv schreiben |
| Vertragsverlängerung als Station | keine Liste vorhanden (`transferHistory` kennt nur Kauf, Verkauf, Vertragsende) |

**D. Quelle vor dem Bau prüfen** (weiß gepunktet markiert)

| Wert | Warum |
|---|---|
| PP je Bereich (POW, SPE, MEN, SOC) je Saison | die Felder `pow` bis `soc` im Archiv sind laut Fix-Paket 22.12. teils Tabellenpunkte statt PP; echte PP je Bereich aus `disciplineBreakdown` summieren |
| MVS und MVS-Rang über beide Ligen | abhängig vom MVS-Thread |
| Bleibende Folge einer Verletzung (z. B. Speed −2,0) | Konzept Verletzungs-Folgeschäden; je Verletzung ist noch kein Abzug gespeichert |

**E. Gibt es nicht und steht deshalb nicht im Entwurf**

Kapitänsamt, Draft-Runde und Draft-Nummer, Form und Moral im Saisonschnitt, Potenzial am Ende früherer Saisons, PP je Spieltag früherer Saisons, Siege des Teams mit und ohne den Spieler. Alte Saisons vor dem 20.12. haben keine Stärke auf Liga-Skala und teils keine Laufbahn-Zähler; solche Zellen bleiben leer („–“), nichts wird erfunden.

## 6. Abweichungen von der heutigen Seite

- Die Tafel „Geschichte“ steht nur in der ersten Saison auf der Seite. Ab der zweiten Saison steht dort „Verlauf“, und die Geschichte wandert in den Reiter Charakter (entschieden vom Koordinator, 22.12.).
- Die Tafeln „Karten“ und „Support“ sind zu zwei Kacheln geschrumpft; die Karten stehen dafür je Saison in der Tabelle.
- Der Reiter „Awards“ bleibt, die Karriereseite zeigt nur Saison-Awards als Plaketten und Zähler.

## 7. Baustand (22.12.)

**Code:** Reiter `app/foundation/spielerprofil/TabKarriere.tsx` mit `karriere/*`; Rechnung `lib/foundation/spielerprofil-karriere-{typen,modell,anzeige}.ts`; Server `app/api/player/karriere` (dem Browser fehlen die Schnappschüsse; geht der Aufruf nicht, rechnet der Browser mit dem, was er hat); Archiv `lib/season/karriere-archiv.ts`. Reine Anzeige plus Archivfeld, der Wertungs-Fingerabdruck ist unverändert. Tests `tests/spielerprofil-karriere.test.ts`.

**Dazugekommen gegenüber dem Mockup:** Spalte **Welt** vor der Liga; Hover mit Einzelheiten an jeder Zahl (Kacheln, Zellen, Fußzeilen), Erklärung an jedem Spaltenkopf; Geschichte kommt vom Server (der kompakte Browser-Stand führt `flavorDe` nicht) und steht ab der zweiten Saison im Reiter Charakter. Bisher haben nur 32 Spieler eine Geschichte.

**Was neu gespeichert wird** (`seasonSnapshots[].karriereArchiv`, ab dem nächsten Saisonende): Auslandsspieler (Klub, Klubplatz, PP, Einsätze, Gehalt, Marktwert), Ausfälle im Ausland, Kaderspieler ohne Einsatz (Team, Gehalt, Marktwert), Podestplätze mit Spieltag und Disziplin. Rund 240 KB je Saison (gepackt 70 KB); übersteht das Verdichten. Karten je Saison (`kartenKonto.spieler[].saisons`) und Verlängerungen (`contractEvents`) gab es schon, dafür wird nichts Neues gespeichert (die Tabelle in Abschnitt 5 C war hier überholt).

**Wo „–“ steht** (nie 0 für Unbekanntes; eine Summe mit Lücken trägt „+“, eine bekannte 0 neben Lücken bleibt „–“):

| Spalte | Wann |
|---|---|
| Team, Welt, Liga, Platz | frühere Saison ohne Archiv, die sich auch aus den Transfers nicht sicher ableiten lässt; Platz außerdem vor dem ersten gewerteten Spieltag |
| Einsätze, PP, Ø PP | Auslandssaison vor dem Archiv; laufende Auslandssaison vor der ersten Auslandswertung |
| PP-Rang, MVS, Rang | im Ausland (keine Wertung über unsere Ligen), ohne Einsatz, vor dem ersten Ergebnis |
| Gold, Top 10 | im Ausland |
| Silber, Bronze | im Ausland; alte Schnappschüsse kennen nur „Podest“ (Platz 2 oder 3), das steht dann als eigene Medaille im Kopf |
| Top 25, Top 50 | im Ausland; Saisons vor PR #3054 |
| PP je Bereich | im Ausland (keine Aufteilung); Saisons ohne `disciplineBreakdown` |
| Stärke, Alter, Gehalt | fremder Spieler nach Scouting-Regeln (Marktwert als Spanne); Saisons ohne gespeicherten Wert |
| Karten | ohne Schiedsrichter-Regel, im Ausland |
| Verletzungen, verpasst | Saisons ohne gespeicherte Verletzungen |
| Diagnose, Disziplin einer Verletzung | alte, verdichtete Einträge („Disziplin nicht gespeichert“) |

Die **bleibende Folge** einer Verletzung aus dem Mockup fehlt: je Verletzung ist kein Abzug gespeichert.

**Spieler des Spiels** (Spalte SdS, Kachel) zählt die Duelle, in denen er die meisten PP beider Teams holte (beim Mini-DM der Vierergruppe), wie der Stern am Spielende; Gleichstand zählt für alle. Gespeichert je Saison in `karriereArchiv.spielBeste`; Saisons davor zeigen „–“. Die Auszeichnung „Spieler des Spieltags“ im Reiter Awards ist etwas anderes (Tagesbester beider Ligen).

Ab der zehnten Saison (frühere Leben mitgezählt) scrollt nur die Tabelle (`TABELLE_VOLL_AB`).

## Nachbesserung nach der Abnahme (22.12.)

- **Stärke** je Saison ist dieselbe Zahl wie oben im Profil (Mittel der zwölf Attribute, am Anker der Welt gestreckt), nicht der OVR Liga; der echte Schnitt steht im Hover. Abgeschlossene Saisons rechnen mit den Attributen am Saisonende (`playerProgressionEvents`), Ausland und Bank mit dem neuen Feld im `karriereArchiv`; sonst „–“. Frühere Leben zeigen keine Stärke, weil dort nur ein gewichteter Gesamtwert gespeichert ist.
- **Wechsel aus dem Ausland** zählen mit, auch wenn der Kauf keinen Abgeber nennt oder zwischen zwei Auslandsklubs kein Transfer gebucht wurde (abgeleitet aus den Saisonzeilen).
