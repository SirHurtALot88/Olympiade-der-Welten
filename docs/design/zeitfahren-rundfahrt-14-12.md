# Zeitfahren wird Rundfahrt: drei Etappen, eine Gesamtwertung (Konzept, 14.12.)

**Stand:** Konzept und Mockup; **R1 (Gerüst, Stempel, drei Etappen nacheinander, Gesamtzeit) und R2 (Anzeige) gebaut am 14.12., dunkel (Stempel aus), nichts gemessen.** Chris' Entscheidungen vom 14.12. stehen in Abschnitt 2a und gehen allem anderen in diesem Papier vor.
**Mockup:** `public/mockups/zeitfahren-rundfahrt-14-12.html` (interaktiv, Bedienung in Abschnitt 12).
**Bilder:** `docs/design/zeitfahren-rundfahrt-14-12/` (vier Aufnahmen bei 1920×1080: Zeitfahren, Attacke mit Windschatten, Berg, Etappentafel).
**Baut auf:** Höllenschlund-Zeitfahren (Benchmark Bahn), Gebiete (#2222), Streckentypen (#2235), Höhenrelief (#2227), Zeitfahr-Anzeige (#2224, #2233), Konzept H4a (Branch `claude/zeitfahren-h4-konzept`, von dort stammt der reservierte Stempelname).

## 1. Kurzfassung

Die Disziplin Zeitfahren besteht künftig aus **drei Etappen nacheinander** in drei verschiedenen Gebieten. Oben steht immer „Etappe 1 von 3“, „2 von 3“, „3 von 3“. Zwischen den Etappen kommt eine kurze Etappentafel, es wird nicht zur nächsten Disziplin gesprungen. Am Ende zählt die **Gesamtzeit über alle drei Etappen**.

Feste Regel von Chris (14.12.): **genau eine Etappe ist ein Zeitfahren, zwei Etappen sind keins.** Die beiden anderen wechseln von Spiel zu Spiel (Kopfstein, Dirt, flach, Berg).

In den zwei Feld-Etappen starten alle zwölf zusammen. Wer im Feld läuft, spart Kraft (Windschatten, flach viel, bergauf wenig). Wer vorn im Wind läuft oder allein ausreißt, verbraucht mehr. Daraus entsteht das Rennen: ablösen, angreifen, mitgehen, nachjagen, abreißen lassen, Sprint. **Kontakte werden nicht erzwungen, Hindernisse und Fallen gibt es nicht.**

## 2. Was Chris gesagt hat (14.12.)

- Drei verschiedene Gebiete, die man nacheinander abfährt. Beispiel: ein Zeitfahren, eine Kopfstein-Etappe, eine normale Etappe flach oder Berg. Ausdrücklich nicht 1:1 nehmen, **das Ziel ist Abwechslung**.
- Gesamtwertung. Das Zeitfahren ist eher kurz, die beiden anderen Etappen länger.
- Hauptfeld wie im Radsport: im Feld spart man Ausdauer, der Ausreißer verbraucht mehr, der Vorderste im Feld auch. Flach wirkt der Windschatten stärker als bergauf.
- Taktik: „Da kommt ein Berg, ich bin gut am Berg, ich greife an.“ Die anderen versuchen in den Windschatten zu kommen.
- Angriffe nicht nur am Berg. Fahrertypen wie im Pro Cycling Manager: Ausreißer mit mehr Ausdauer, robuste Typen fürs Kopfsteinpflaster.
- Keine erzwungenen Kontakte (Zeitfahren ist ein Solo-Rennen), keine Hindernisse und Fallen.
- Feste Regel: ein Zeitfahren ist fix, zwei Etappen sind keins, die anderen können variieren.

## 2a. Entscheidungen (Chris, 14.12. 14:46 und 14:57, gelten vor dem Rest des Papiers)

| Frage | Entscheidung | Folge im Papier |
|---|---|---|
| 1. Reihenfolge | **Das Zeitfahren kann die erste, zweite oder dritte Etappe sein.** Immer genau ein Zeitfahren, zwei Etappen sind keins. | Der Satz zieht den Platz des Zeitfahrens (1 bis 3) aus dem Seed; die Tabelle in 3.1 zeigt nur die Arten, nicht die Reihenfolge. Die Empfehlung „Zeitfahren zuerst“ entfällt. |
| 2. Start im Zeitfahren | **Einzelstart, nicht paarweise.** | Abschnitt 4 „Start paarweise“ entfällt; R4 heißt jetzt „Zeitfahr-Etappe kurz mit Einzelstart“. Der Einzelstart ist der heutige Intervallstart (Abstand wie im Stempel `zeitfahrenStrecke`). |
| 3. Immer Rundfahrt? | Die Disziplin hat **immer drei Etappen**. Das Zeitfahren selbst muss keine Rundfahrt sein, es hat einen Start und ein Ziel. **Rundkurse sind möglich, aber nicht Pflicht** (14:57). | Jede Etappe darf Start und Ziel an verschiedenen Orten haben; ein Rundkurs ist ein späterer Streckentyp, kein Muss. Das einzelne Zeitfahren bleibt als Rückweg (`aus`). |
| 4. Kapitän | **Das Spiel bestimmt den Kapitän selbst:** das Team wählt den Fahrer mit den besten Tageschancen. Der Manager legt ihn nicht fest. | Kein Auswahlfeld. Die Tageschance wird in R6 aus Eignung, Form und Etappenprofil gerechnet und gut durchdacht dokumentiert. |
| 5. Bonus | **Keine Bonussekunden.** Die Etappen sind viel kürzer als im Radsport (etwa eine Minute zwanzig); echte Sekunden-Boni wären dort übermächtig. | Es zählt die reine Zeit. Falls später etwas Bonusartiges gewünscht wird, dann in Bonus-Zehnteln im Verhältnis zur Etappenlänge, nur nach Messung und nur mit Chris' Ja. |

Chris, 14.12.: Messen erst nach dem Anlegen, das Konzept zuerst sauber durchziehen und alles anlegen.

## 3. Aufbau einer Rundfahrt

### 3.1 Etappen-Sätze

Je Spiel wird aus dem Seed ein Satz gezogen. Jeder Satz hat genau ein Zeitfahren und zwei Feld-Etappen, jede Etappe liegt in einem anderen Gebiet.

| Satz | Etappe 1 | Etappe 2 | Etappe 3 |
|---|---|---|---|
| Klassiker | Prolog (Zeitfahren, flach) | Kopfstein-Etappe | Flach-Etappe mit Massensprint |
| Bergtour (im Mockup) | Prolog (Zeitfahren, flach) | Kopfstein-Etappe | Bergankunft |
| Dreckstour | Prolog (Zeitfahren, hügelig) | Dirt-Etappe | Berg mit Abfahrt ins Ziel |
| Später möglich | Feld-Etappe | Feld-Etappe | Abschluss-Zeitfahren, der Führende startet zuletzt |

Die Gebiete (Höllenschlund, Frostpass, Wüstenpfad, Moorwald) werden dazu gelost, keins doppelt. Die Beläge kommen aus den Streckentypen (#2235), die Berge aus dem Höhenrelief (#2227).

**Entschieden (Chris, 14.12.):** Das Zeitfahren kann an Stelle 1, 2 oder 3 liegen; der Seed zieht den Platz. Liegt es vorn, gibt es ab Etappe 2 einen Führenden mit Abzeichen; liegt es hinten, ist es das Abschluss-Zeitfahren (der Führende startet zuletzt, Jagdstart-Gefühl).

### 3.2 Zeit

Die ganze Rundfahrt bleibt im Rahmen einer Disziplin: 3 bis 5 Minuten, Ziel etwa 4, ohne Zeitlupe.

| Teil | Planwert |
|---|---|
| Etappe 1, Zeitfahren | etwa 80 s |
| Etappentafel | 6 s |
| Etappe 2, Feld | etwa 65 s |
| Etappentafel | 6 s |
| Etappe 3, Feld (Königsetappe) | etwa 80 s |
| Summe | etwa 4:00 |

Das sind Planwerte, keine Messwerte. Eine Feld-Etappe ist kurz, weil alle zugleich laufen. Das Zeitfahren ist der Zeitfresser, deshalb Abschnitt 4.

## 4. Die Zeitfahr-Etappe

- Kurze Strecke, etwa ein Drittel der heutigen Länge.
- **Einzelstart (Chris, 14.12.; ersetzt den Vorschlag „paarweise“):** Jeder startet einzeln im festen Abstand (wie heute, Stempel `zeitfahrenStrecke`), die Schwächsten zuerst, die Besten zuletzt. Heim und Gast wechseln sich in der Startfolge ab.
- Kein Windschatten, kein Kontakt, keine Hilfe. Jeder läuft gegen die Uhr.
- Gezeigt wird: wer läuft, wer im Ziel ist, Zielzeit mit Platz unter den bisher Angekommenen. Wer noch nicht gestartet ist, steht in der Wertung als „offen“ (im Mockup so gebaut, keine vorweggenommenen Plätze).

Zur Dauer: Zwölf Einzelstarts brauchen bei 2 s Abstand schon über 20 Sekunden Wartebild. Das ist der Preis der Entscheidung; die Stellschrauben sind Streckenlänge und Startabstand (Abschnitt 10), nie Zeitlupe.

## 5. Die Feld-Etappen

### 5.1 Grundregeln

1. **Massenstart.** Alle zwölf stehen hinter der Startlinie und laufen zusammen los.
2. **Gruppen.** Wer näher als etwa 3,5 Kacheln am Vordermann ist, gehört zu dessen Gruppe. Die Anzeige nennt sie Spitzengruppe, Ausreißer, Verfolger, Feld, Abgehängt, mit Abstand in Sekunden.
3. **Kraft.** Jeder hat eine Kraftanzeige (die vorhandene Puste). Tempo kostet Kraft, ruhiges Mitlaufen füllt sie langsam auf. Ist sie leer, fällt der Läufer zurück („Kraft leer“).
4. **Windschatten spart Kraft, schenkt kein Tempo.** Der Verbrauch sinkt nur, wenn der Läufer in Rechnung und Bild direkt hinter einem anderen ist.
5. **Kein Gummiband.** Niemand wird künstlich herangezogen. Wer weg ist, ist weg, bis jemand die Lücke mit eigener Kraft schließt.

### 5.2 Windschatten in Zahlen (Vorschlag)

Verbrauch im Vergleich zu „allein im Wind“:

| Lage | flach | bergab | Kopfstein | Dirt | bergauf |
|---|---|---|---|---|---|
| Allein, oder vorn im Feld | 100 % | 100 % | 100 % | 100 % | 100 % |
| Am Hinterrad (einer direkt davor) | 72 % | 83 % | 80 % | 78 % | 92 % |
| Mitten im Feld (drei oder mehr davor) | 62 % | 77 % | 73 % | 70 % | 89 % |

Dahinter steht: Ersparnis am Hinterrad 28 %, im Feld 38 %, davon wirken bergab 60 %, auf Kopfstein 70 %, auf Dirt 80 %, bergauf 30 %. So gilt Chris' Satz „flach wirkt es mehr als nach oben“. Auf Kopfstein und Dirt zieht sich das Feld von selbst in die Länge, weil dort jeder mehr für sich kämpft.

Nähe-Regel: Windschatten gibt es nur bis etwa 2,7 Kacheln hinter dem Vordermann und höchstens 1,75 Kacheln seitlich versetzt. Der Bauer rechnet das auf Meter um und hält sich an die Regel „Kontakte nur bei echter Nähe“.

Das Bahn-Fahrgestell kennt Windschatten schon (`arena-engine/63-02-bahn-bau.js`: `vordermann(u)`, `SCHATTEN_ABSTAND`, `SCHATTEN_TEMPO`, `SCHATTEN_SPAREN`), im Zeitfahren ist er abgeschaltet (`schatten:false`). Der Bau nimmt diesen Baustein und stellt ihn für die Feld-Etappe auf „spart Kraft“ um, statt etwas Zweites daneben zu bauen.

### 5.3 Führungsarbeit

- Der Vorderste einer Gruppe läuft voll im Wind und zahlt 100 %.
- Nach etwa 4 Sekunden lässt er sich ablösen und geht nach hinten. Ein Helfer bleibt etwa 7 Sekunden vorn.
- Wessen Kraft unter gut ein Viertel sinkt, führt nicht mehr.
- Wessen Team vorn schon besser vertreten ist als der Gegner, führt nicht mit (er bremst die Jagd, wie im Radsport).

### 5.4 Angriff

Ein Angriff ist ein Antritt mit etwa 17 % mehr Tempo, bis die Lücke steht (etwa 5,5 Kacheln) oder die Kraft nicht mehr reicht. Er kostet deutlich Kraft. Danach läuft der Angreifer als Ausreißer allein im Wind.

Wer angreift, entscheidet der Läufer selbst aus drei Dingen:

1. **Was kommt.** Jede Etappe hat Schlüsselstellen (Kopfstein-Sektor, Anstieg, Bergwertung, letzter Kilometer). Der passende Typ greift kurz davor an. Kletterer vor dem Berg, Pflaster-Spezialist am Sektor-Eingang, Ausreißer früh auf dem Flachen.
2. **Wie er ist.** Risikofreude und Persönlichkeit (vorhandene Regler `kontaktProfil`, Sub-Skill „Risiko“) bestimmen, wie früh und wie oft.
3. **Wie es steht.** Wer in der Gesamtwertung zurückliegt, muss etwas versuchen. Der Führende greift nicht an, er lässt arbeiten.

**Mitgehen:** Wer direkt am Angreifer dran ist und genug Kraft hat, kann mitgehen und sitzt dann an dessen Hinterrad. Mitgehen ist nur möglich, wenn die beiden im Bild nebeneinander sind.

**Nachjagen:** Das Feld jagt nur, wenn ein Team vorn nicht vertreten ist. Ab einer Schlüsselstelle je Etappe (im Mockup 60 % auf dem Kopfstein, 34 % am Berg) jagen alle.

### 5.5 Abreißen und Sprint

- Am Berg, auf Kopfstein und auf Dirt verlieren die Ungeeigneten den Anschluss. Sie bilden die Gruppe „Abgehängt“ und helfen sich dort gegenseitig (kleines Grupetto).
- Kommt eine Gruppe zusammen an, entscheidet der Sprint auf den letzten Metern: Antritt zählt, aber nur mit Restkraft. Wer vorher viel im Wind war, hat weniger.

### 5.6 Positionskampf ohne erzwungene Kontakte

Im Feld will jeder ein gutes Hinterrad. Das Bild dazu: Läufer wechseln die Reihe, schieben sich in eine Lücke, einer muss in den Wind. **Mehr nicht.** Ein Rempler kann entstehen, wenn zwei dieselbe Lücke wollen und wirklich Schulter an Schulter sind, über die vorhandenen Regler und nur bei echter Nähe. Es gibt kein Ziel „x Kontakte je Spiel“ und keinen Hebel, der Nähe erzeugt. In der Zeitfahr-Etappe gibt es gar keinen Kontakt.

## 6. Fahrertypen aus den vorhandenen Werten

Kein neuer Wert, keine Änderung an der Eignungsmatrix. Der Typ ist ein **Etikett für die Anzeige**, abgeleitet aus den Sub-Skills, die das Zeitfahren schon hat (`arena-engine/62-03-zeitfahren-art.js`). Der stärkste Bereich eines Läufers gibt ihm den Namen.

| Typ | kommt aus (vorhandene Sub-Skills) | stark bei |
|---|---|---|
| Zeitfahrer | Renntempo, Linie | Prolog, lange Führungen, Solo ins Ziel |
| Sprinter | Antritt | flache Ankunft, kurze Rampen |
| Kletterer | Durchhalten, Renntempo | lange Anstiege, Bergankunft |
| Ausreißer | Durchhalten, Risiko (viel Stamina) | früh weg, lange allein, auch flach |
| Pflaster-Spezialist | Fahrsicherheit, Gespür | Kopfstein, Dirt, schlechte Wege |
| Helfer | Persönlichkeit (Support) | Führungsarbeit, Kapitän zurückbringen |

Zu Chris' Gedanke „über Health“: Health hat im Zeitfahren in der gesperrten Matrix das Gewicht 0, ebenso Determination und Will. Der Ausreißer kommt deshalb über Stamina und Torment (Durchhalten, Risiko), die Robustheit auf Kopfstein über Awareness und Dexterity (Fahrsicherheit, Gespür). Wer es anders will, braucht eine eigene Freigabe mit Ausgleich in der Matrix, das ist nicht Teil dieses Konzepts.

Jede Etappe hat ein eigenes Profil, also eine eigene Mischung dieser Sub-Skills (Muster `lib/player-generator/spiel-eignung-overrides.ts`). **Über alle drei Etappen zusammen muss die Mischung wieder die Matrix des Zeitfahrens ergeben** (Dexterity 25, Speed 22, Intelligence 18, Stamina 15, Awareness 12, Power 5, Torment 3). Das ist die Budget-Rechnung für den Bau und der Grund, warum nicht jeder Satz erlaubt ist.

## 7. Wertung

1. Jeder Läufer bekommt in jeder Etappe seine echte Zeit. Wer in derselben Gruppe ankommt, hat die Zeit, die er wirklich gelaufen ist (keine Radsport-Regel „gleiche Zeit für die Gruppe“).
2. **Gesamtzeit = Summe der drei Etappen.**
3. Auf die Gesamtzeit kommt die vorhandene Wertung des Zeitfahrens, unverändert: je Läufer 80 % Platz-Punkte und 20 % Zeitabstand (`bahnRangliste`), Team-Summe, Ergebnisskala, Liga-Punkte. Zeitfahren hat sechs Plätze, der Sieg bringt also 3 Punkte (Drei-Punkte-Regel).
4. **Keine Extrapunkte** für Etappensiege, keine Bonussekunden (Frage 5). Die Rundfahrt ist ein Rennen mit einer Wertung, das hält sie verständlich.
5. **Ehrungen nur für Akte und Rekordbuch:** Etappensieger, Führender der Gesamtwertung, Kämpferischster (am längsten im Wind), Bergwertung. Dazu passt die schon beschlossene Support-Spalte: Führungsarbeit für den Kapitän ist Support.

Die Anzeige rechnet während der Etappe hoch (bisherige Gesamtzeit plus Lage im Rennen) und sagt das auch. Gebucht wird erst im Ziel.

### Stempel und Rückweg

- Stempel `seasonState.zeitfahrenRundfahrt`, Abfrage nur über `zeitfahrenRundfahrtFuer(gameState)`, Werte `aus` und `rundfahrt`. Anlegen mit `node scripts/neue-regel.mjs zeitfahrenRundfahrt --env OLY_ZEITFAHREN_RUNDFAHRT --umschlag`.
- Rückweg `OLY_ZEITFAHREN_RUNDFAHRT=aus`, Notbremse `=aus-sofort`. Dann läuft wieder das einzelne Zeitfahren mit den Streckentypen wie heute.
- Der Etappen-Satz wird je Spiel gezogen und im Umschlag des Spiels gestempelt (wie die Format-Ziehung in `lib/resolve/format-varianten.ts`), damit ein gebuchtes Spiel seinen Satz behält.
- Neues Spiel: ab Saison 1. Laufender Spielstand: ab der nächsten Saison.
- Fingerabdruck: neue Schutzsumme `ZEITFAHREN-RUNDFAHRT`, die bestehenden Zeilen bleiben gleich, solange der Stempel aus ist.
- **Der Stempel bleibt aus, bis die Abnahme steht.** Die Bau-Scheiben werden dunkel gemergt und über einen QA-Schalter angesehen.

## 8. Anzeige und Regie (alles im Mockup zu sehen)

| Baustein | Was er zeigt |
|---|---|
| Etappen-Leiste unter dem Stand | „Etappe 2 von 3“, die drei Etappen mit Gebiet, Art und Belag, gelaufene mit Sieger, laufende mit Restmetern |
| Gruppenleiste | Spitzengruppe, Verfolger, Feld, Abgehängt als Kästen mit Punkten in Teamfarbe und den Abständen in Sekunden dazwischen; im Zeitfahren die sechs Paare |
| Fahrerkarten links und rechts | Platz in der Gesamtwertung, Fahrertyp, Abstand, Kraft-Balken, Lage in Worten („im Feld“, „am Hinterrad“, „führt, voll im Wind“, „Attacke!“, „Kraft leer“) |
| Abzeichen ◆ | Der Führende der Gesamtwertung trägt es an Karte, Figur und Gruppenleiste |
| Etappenprofil unten | Höhenprofil mit Belag-Band, Schlüsselstellen, alle Läufer als Punkte |
| Einblender | Attacke (wer, welcher Typ, wo, wer geht mit), gestellt, abgehängt, Sektor, Bergwertung, Etappensieg, Zielzeit |
| Leiste „Gesamtwertung live“ | Die ersten drei mit Zeit und Abstand, dazu ein Satz, wie gewertet wird |
| Gesamtwertung auf Tab | Alle zwölf mit den drei Etappenzeiten, Gesamt, Abstand, Punkten |
| Etappentafel | Die ersten sechs der Etappe, Gesamtwertung mit Auf und Ab, Ehrungen, Vorschau auf die nächste Etappe mit Profil. Nach Etappe 3 der Endstand mit den Liga-Punkten |

**Regie:** Start in der Totale. Danach wechselt die Kamera zwischen Spitze und Feld. Bei einer Attacke springt sie auf den Angreifer und hält, bis die Lücke steht. Am Berg steht sie so, dass man den Hang sieht. Zieleinlauf immer auf die Gruppe, die um den Sieg läuft. Die Kamera folgt dem Rennen, nicht dem Impact-Wert.

### Jede gerechnete Aktion ist sichtbar

| Gerechnet | Im Bild |
|---|---|
| Windschatten spart Kraft | Dezent (Chris, 14.12.): feine Luftstriche zwischen Vordermann und Nutzer und ein Hauch am Boden, kein Leuchten. Dazu Karte „am Hinterrad“ oder „im Feld“, Kraft-Balken bleibt voll |
| Im Wind laufen | Windstriche von vorn, Karte „führt, voll im Wind“, Kraft-Balken sinkt |
| Ablösung | Der Vorderste schert aus und lässt sich zurückfallen, Karte sagt es |
| Attacke | Figur tritt an, Staub, pulsierender Ring, Einblender, Kamera auf Angreifer und Feld zusammen |
| Mitgehen | Der zweite Läufer hängt sichtbar am Hinterrad des Angreifers, Einblender nennt ihn |
| Gestellt | Gruppen laufen im Bild zusammen, Einblender, Gruppenleiste schrumpft auf einen Kasten |
| Abgehängt, Kraft leer | Läufer fällt aus der Gruppe, eigener Kasten „Abgehängt“, Balken rot |
| Belag wirkt | Belag ist im Boden gemalt und im Profil markiert, Einblender am Sektor |
| Berg wirkt | Der Berg ist ein Berg (Hang, Felswand, Tal). Auf dem Weg liegen die Steigungs-Pfeile wie im Spiel (orange bergauf, blau bergab, `arena-engine/61-10`), im Profil unten dieselben Farben mit Prozent. Feld zieht sich auseinander |

## 9. Kontakt-Check der Bibel

| Frage | Antwort |
|---|---|
| 1. Bild = Wertung | Ja. Zeit entsteht aus Tempo, Kraft und Lage im Feld, nichts wird vorab gewürfelt. Windschatten nur bei echter Nähe. |
| 2. Kontakt passend zur Sportart | Ja. Der Kontakt des Radsports ist der Kampf ums Hinterrad, nicht der Tackle. Nichts erzwungen (Chris, 14.12.). |
| 3. Rollen sichtbar | Ja, als Fahrertypen an Karte und Verhalten. |
| 4. Persönlichkeit sichtbar | Ja. Wer angreift, wer mitgeht, wer für den Kapitän führt, kommt aus Risiko und Persönlichkeit. |
| 5. Dreck mit Folgen | Nur über die vorhandenen Regler. Schiri und Verletzung kommen mit dem gemeinsamen Baustein, nicht hier. |
| 6. Spannung | Ja. Hält die Flucht, wer führt gesamt, Sprint, knappe Gesamtwertung über drei Etappen. |
| 7. Dauer 3 bis 5 Minuten | Geplant 4:00, offen bis zur Messung. |
| 8. Zwei Varianten, Team und Solo | Ja. Mehrere Etappen-Sätze, Team-Summe und Gesamtsieger. |
| 9. Mehrere Wege, Matrix unangetastet | Ja. Sechs Typen mit je eigener Etappe, Matrix nur gelesen. |

## 10. Abnahme und Risiken

Die Zahlen in diesem Papier sind Vorschläge. **Gemessen wird erst nach Chris' Ja** (Mess-Regel vom 14.12.).

- **Rangtreue.** Eine Feld-Etappe drückt die Abstände zusammen, das ist gewollt, kann rho aber senken. Dagegen stehen das Zeitfahren und die Königsetappe, die das Feld auseinanderziehen. Prüfung an der Gesamtzeit eines Spiels gegen die reine Eignung, Schranke 0,75, Ziel über 0,80.
- **Matrix kommt an.** Pp-Abweichung höchstens 25 über den ganzen Satz, nicht je Etappe. Jeder Satz wird einzeln geprüft, ein Satz, der die Matrix verfehlt, fliegt raus.
- **Dauer.** Drei Etappen plus zwei Tafeln in 3 bis 5 Minuten. Stellschrauben: Streckenlänge je Etappe, Paar-Abstand im Zeitfahren. Keine Zeitlupe.
- **Sicht.** Zwölf Figuren im Feld verdecken sich. Im Mockup helfen versetzte Zweierreihen, Namensschilder nur für wichtige Läufer und die Gruppenleiste. Der Sicht-Wächter (Nähe, Blick, Kamera, Weg) muss auf den Massenstart erweitert werden.
- **Berg im Bild.** Lehre aus dem Mockup: Der Anstieg muss von der Kamera weg nach hinten führen. Steigt die Strecke auf die Kamera zu, zeigen alle Hänge nach hinten und der Berg sieht aus wie eine Platte.
- **Zufall.** Angriffe dürfen nicht würfeln, wer gewinnt. Ein Angriff ist eine Entscheidung mit Preis (Kraft), der Ausgang kommt aus den Werten.

## 11. Bau in kleinen Scheiben (je ein frischer Sonnet-Thread, ein PR)

| Nr. | Scheibe | Art | Prüfung |
|---|---|---|---|
| R1 | Etappen-Gerüst: Stempel, Satz-Ziehung, drei Etappen nacheinander in einem Spiel, Zeiten summieren, Wertung auf die Gesamtzeit. Alle drei Etappen laufen noch im heutigen Intervall-Start. **Gebaut 14.12.**, Abschnitt 14. | Wertung, dunkel | Fingerabdruck alt gleich, neue Schutzsumme, Opus-Review |
| R2 | Anzeige Rundfahrt: „Etappe x von 3“, Etappen-Leiste, Etappentafel, Gesamtwertung auf Tab, Endstand. **Gebaut 14.12.**, Abschnitt 16. | nur Anzeige | Abgleich mit dem Mockup |
| R3 | Welt je Etappe: Gebiet, Belag, Start und Ziel mit Assets, Berg mit Höhenrelief (Anstieg nach hinten) | nur Anzeige, PixelLab für fehlende Beläge je Gebiet | eigene Aufnahme je Gebiet |
| R4 | Zeitfahr-Etappe kurz mit Einzelstart (kein Paar-Start, Chris 14.12.). **Schon mit R3 und S1 gebaut, am 19.12. abgenommen**, Abschnitt 21. | Wertung | Dauer, Opus-Review |
| R5 | Massenstart, Gruppen, Windschatten spart Kraft, Führungsarbeit | Wertung | Nähe-Wächter, Opus-Review |
| R6 | Angriff, Mitgehen, Nachjagen, Abreißen, Sprint, Fahrertypen als Etikett | Wertung | Opus-Review |
| R7 | Anzeige Feld: Gruppenleiste, Windschatten im Bild, Einblender, Regie, Kommentar-Anschluss | nur Anzeige | Sicht-Wächter, Aufnahme jeder Aktion mit Abstand |
| R8 | Abnahme: rho, Pp, Dauer, zwei Saatstämme, jeder Satz. Danach Stempel an. | Messung | nur nach Chris' Ja |

R1 bis R3 können sofort starten und liefern schon „drei Gebiete, Etappe x von 3, Gesamtwertung“. Die feste Regel „zwei Etappen sind kein Zeitfahren“ ist erst mit R5 erfüllt, deshalb bleibt der Stempel bis R8 aus. Es arbeitet immer nur ein Thread an der Disziplin.

## 12. Das Mockup

`public/mockups/zeitfahren-rundfahrt-14-12.html`, isometrisch, drei Welten aus den echten Assets (Höllenschlund, Moorwald, Frostpass), echte Figuren, HUD im Stil „Spielerlebnis“.

- Oben: Etappe wählen und zu Szenen springen (Start, Feld und Windschatten, Attacke, Zieleinlauf, Etappentafel).
- Leertaste Pause, Tab Gesamtwertung, K Regie, N nächste Etappe. Klick auf einen Läufer: Kamera folgt. Ziehen und Mausrad: frei umsehen.
- Adresse: `?etappe=1|2|3`, dazu `&szene=start|feld|attacke|finale|tafel`, `&t=Sekunden`, `&pause=1`, `&blatt=1`.

**Ehrlich dazu:** Das Mockup hat eine eigene kleine Schaurechnung, nicht die Engine. Sie rechnet Kraft, Windschatten nach Nähe, Ablösung, Angriff, Jagd und Sprint wirklich durch, aber mit gesetzten Werten für zwölf Läufer und mit festgelegten Angriffspunkten. Die Etappen laufen gekürzt (40, 58 und 66 Sekunden). Zeiten und Punkte daraus sind keine Abnahmewerte.

Was im Mockup noch nicht stimmt und in den Bau gehört: Kopfstein-Belag gibt es als Bild bisher nur im Höllenschlund-Stil, je Gebiet fehlt er (R3). Tribünen stehen teils dicht am Weg. Der Paar-Start im Prolog ist stark gerafft.

## 13. Fragen an Chris (am 14.12. alle fünf beantwortet, siehe Abschnitt 2a)

1. **Reihenfolge.** Zeitfahren immer als erste Etappe (Empfehlung, dann hat Etappe 2 schon einen Führenden), oder soll es auch Sätze mit Zeitfahren am Schluss geben, bei denen der Führende zuletzt startet?
2. **Start im Zeitfahren.** Paarweise Heim gegen Gast (Empfehlung, kürzer und immer ein Duell) oder jeder einzeln wie heute (dann dauert die Rundfahrt eher 4:30)?
3. **Immer Rundfahrt?** Ist jedes Zeitfahren künftig eine Rundfahrt (Empfehlung), oder wird sie nur manchmal gezogen und das einzelne Zeitfahren bleibt daneben bestehen?
4. **Kapitän.** Bestimmt das Spiel den Kapitän von selbst (bester der Gesamtwertung im Team, Empfehlung für den Start), oder soll der Manager ihn vor dem Spiel festlegen können?
5. **Bonus.** Bekommt ein Etappensieger Bonussekunden wie im echten Radsport, oder bleibt es bei der reinen Zeit (Empfehlung: reine Zeit, Etappensieg ist eine Ehrung)?

## 14. R1 gebaut (14.12.): was im Code steht

- **Stempel** `seasonState.zeitfahrenRundfahrt` (Werte `aus` | `rundfahrt`, Standard `aus`), `lib/resolve/zeitfahren-rundfahrt.ts`, Abfrage nur über `zeitfahrenRundfahrtFuer(gameState, matchdayId)`. Rückweg `OLY_ZEITFAHREN_RUNDFAHRT=aus`, Notbremse `=aus-sofort` (jeder Rechenweg sofort wieder das einzelne Zeitfahren). Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Der Stempel bleibt aus, bis die Abnahme (R8) steht; Einschalten nur mit `OLY_ZEITFAHREN_RUNDFAHRT=rundfahrt` für Tests.
- **Satz** aus Saison und Spieltag gezogen (`zieheRundfahrtSatz`, deterministisch): drei Satz-Arten (Klassiker: flach + Kopfstein + flach; Bergtour: flach + Kopfstein + bergig; Dreckstour: klassisch + Dirt + bergig), der Platz des Zeitfahrens (1 bis 3) und drei verschiedene der vier Gebiete. Reist im Kader-Umschlag `formatByDisciplineId.zeitfahrenRundfahrt` (drei Einträge `{art, typ, gebiet}`) und im Eingabe-Hash; ohne Rundfahrt fehlt das Feld, der Umschlag bleibt byte-gleich.
- **Motor** `arena-engine/61-12-zeitfahren-rundfahrt.js`: Nach dem Ziel der Etappe (Rennende in `stepSpurt`) baut `zfRfEtappenEnde()` das nächste Rennen mit demselben Kader, einem abgeleiteten Saatwert und dem Streckentyp der nächsten Etappe, ohne das Spielende zu melden. `bahnZeit()` addiert die Zeiten der abgeschlossenen Etappen; `bahnRangliste` (80 % Rang, 20 % Abstand), Team-Summe und Punkte laufen damit auf der **Gesamtzeit**. Keine Bonussekunden. Der Zustand liegt in modulweiten Maps, nie am Läufer. Sichern/Zurück (Endstand-Läufe, Messungen) retten den Stand; `bahnMaxT()` und die Schrittgrenzen der Läufe wachsen mit der Etappenzahl.
- **Messhebel** `window.__arena.zeitfahrenRundfahrt([{art,typ,gebiet}×3]|null)` vor dem Bau, `zeitfahrenRundfahrtStand()`; `bahnLauf` meldet bei einer Rundfahrt den Block `rundfahrt` (Satz, Etappenzeiten, Summe).
- **Noch nicht** (spätere Scheiben): Gebiet und Welt je Etappe (R3, die Gebietsangabe ist schon im Satz), Massenstart, Windschatten, Angriffe (R5/R6). Die Dauer ist mit drei heutigen Zeitfahren (gemessen etwa 17 Sim-Sekunden je Etappe, in der App je rund 2:30) noch weit über dem Ziel von 3 bis 5 Minuten; die kürzeren Etappen kommen mit R3/R4, bis dahin bleibt der Stempel aus.
- **Fingerabdruck:** bei Stempel `aus` unverändert (GESAMT 651201f3ecfb). Tests: `tests/zeitfahren-rundfahrt-stempel.test.ts` (Stempel, Schalter, Satz-Ziehung, Umschlag), `tests/zeitfahren-rundfahrt-motor.test.ts` (drei Etappen, Summe, Wertung auf Gesamtzeit, ungültiger Satz wird ignoriert).

## 15. Verbrauch

Konzept-Thread, 100 % Fable, keine Subagenten. Selbstschätzung grob 12 bis 18 Mio. Tokens (viel Bildsichtung). Die echte Zahl steht in der App, die Schätzungen der Threads liegen erfahrungsgemäß zu tief.

## 16. R2 gebaut (14.12.): Anzeige der Rundfahrt

Nur Anzeige, Fingerabdruck bei Stempel `aus` unverändert (GESAMT 651201f3ecfb). Die Anzeige arbeitet nur mit eingeschalteter Rundfahrt (`OLY_ZEITFAHREN_RUNDFAHRT=rundfahrt` oder Messhebel `zeitfahrenRundfahrt([...])`), sonst fehlt der Block `zf.rundfahrt` und alles sieht aus wie vorher.

- **Engine** (`arena-engine/61-12`, Abschnitt „R2“): `zfRfAnzeige()` liefert den Block `rundfahrt` im Anzeige-Stand (`zfAnzeigeStand` in 64-06, Feld `hudErlebnis().zf.rundfahrt`): Etappe x von 3, die drei Etappen (Art, Typ, Gebiet, bei Berg-Etappen Berge/Hügel/Bergankunft und Höhenlinie in Metern), `offen`, Etappensieger, die laufende Tafel. Je Fahrer steht `etappen` (Zeit je Etappe) im Eintrag.
- **Gesamtzeit im Rangband und in der Tabelle:** In der Rundfahrt rechnet die Anzeige die Hochrechnung der Fahrenden als *Zeiten der gelaufenen Etappen plus Hochrechnung dieser Etappe* (vorher nur die laufende Etappe, das hätte Fahrende vor Fertige gesetzt); der Verlauf der Fertigen (`profil`) nimmt nur deren laufende Etappe. Ohne Rundfahrt ist der Zuschlag 0, die Rechnung bleibt gleich. Die Tabelle zeigt statt Start-Nr. und Messpunkten die Spalten Etappe 1, 2, 3 und „Gesamtzeit“.
- **„offen“:** Solange noch kein Fahrer einen Platz hat (vor den ersten Zeiten der ersten Etappe, und zu Beginn jeder Etappe, bis der erste Messpunkt da ist), schreiben Rangband und Tabelle „offen“ statt hochgerechneter Plätze und Punkte. Die Tafel zeigt in dieser Zeit den bestätigten Stand nach der letzten Etappe.
- **Etappentafel** (Mockup Szene „tafel“): nach Etappe 1 und 2, nicht nach der letzten. Die Tafel hält das nächste Rennen an (`zfRfTafelHalt` am Anfang von `stepSpurt`, `rennT` läuft nicht), **6 Sekunden nach der Wanduhr** (nicht nach dem Spieltempo, damit sie bei 4× und 8× lesbar bleibt); „Weiter“ beendet sie sofort (`__arena.zeitfahrenRundfahrtWeiter()`). Sie zeigt: die ersten sechs der Etappe, die Gesamtwertung mit Veränderung (▲ ▼), die Ehrungen (Etappensieg, führt die Gesamtwertung, keine Extrapunkte) und die nächste Etappe mit Typ, Gebiet, Profiltext und Mini-Höhenprofil. Mess- und Endstand-Läufe (`stumm`) kennen keine Tafel und rechnen wie ohne R2.
- **„Etappe x von 3“:** Leiste im Wertungsband des Standes (`ZfEtappenLeiste`): „Etappe 2 von 3“, die drei Etappen als Marken (gelaufen grün, laufende gold, offene grau), „Es zählt die Gesamtzeit aller Etappen.“
- **Endstand:** Reiter „Zeiten“ im Spielende-Fenster mit Gesamtsieger (Gesamtzeit, Vorsprung), dem Etappensieger je Etappe (nur Ehrung) und der Tabelle mit Etappenzeiten und Gesamtzeit; die Kette zeigt wie bisher Zeit, Platz, Punkte, Team-Score, Ergebnis, Liga.
- **Nebenbefund behoben:** `zeitText` zeigte bei Zeiten wie 119,97 s „1:60,0“; gerundet wird jetzt vor dem Trennen in Minuten und Sekunden (HUD und Tabelle).
- **Code:** `ArenaHudZeitfahren.tsx` (`ZfEtappenLeiste`, `ZfEtappenTafel`, `ZfRundfahrtEnde`), Anbindung in `ArenaHudErlebnis.tsx`, CSS am Ende von `arena-hud-erlebnis.css`, Typen `HudZfRundfahrt`, `HudZfTafel`, `HudZfEtappe` in `lib/foundation/battle-arena/arena-hud-erlebnis.ts`. Wächter `tests/zeitfahren-rundfahrt-anzeige.test.ts` (Chromium, ein Live-Rennen mit drei Etappen im Tempo 8×, etwa 2,5 Minuten).
- **Nicht gebaut:** Gruppenleiste und Windschatten im Bild (R7), Etappen-Welten je Etappe (R3), Kommentar-Anschluss der Tafel. Bilder: `/mnt/project-files/rundfahrt-anzeige/`.

## 17. R3 gebaut (14.12.): Gebiet und Dauer je Etappe

Nur hinter dem Stempel `zeitfahrenRundfahrt` (bleibt aus); ohne Satz liefern die neuen Funktionen `null`, GESAMT 651201f3ecfb bleibt gleich (nur die Schutzsumme `ZEITFAHREN-RUNDFAHRT` ist neu, sie läuft nicht in GESAMT).

- **Gebiet je Etappe:** `zfRfGebiet()` (Modul 61-12) liefert das Gebiet der laufenden Etappe aus dem Satz; `zfIsoWeltId()` (61-09) fragt es vor der Kulisse. Jede Etappe fährt also in Frostpass, Wüstenpfad, Moorwald oder Höllenschlund, im Satz keins doppelt. Der Strecken-Seed (`zfIsoStreckeSetzen`) bekommt die Etappe dazu, damit jede Etappe einen eigenen Weg hat.
- **Dauer je Etappe:** `zfRfStrecke()` wählt Streckenfaktor und Startabstand je Etappenart statt der Vorgabe „lang“ (Tabelle `ZF_RF_STRECKE` in 61-12, Einhängen in `bauSpurt`, 63-02; ein Messhebel `zeitfahrenStrecke` aus 62-09 gewinnt weiter). **Chris 14.12. 19:18: „beim Zeitfahren gibts Abstand, bei allen anderen Modi starten ALLE gleichzeitig im Peloton“.**

| Art | Faktor | Startabstand (Sim-s) | Anzeige-Dauer (Sim-s mal 4,38) |
|---|---|---|---|
| Zeitfahren, Einzelstart (nach Slot-Reihenfolge) | 0,32 | 2,0 | etwa 113 s |
| Feld-Etappe, Massenstart (alle gleichzeitig, ohne Abstand, 1,0 Sim-s Aufstellung vor dem Start) | 0,9 | 0 | etwa 78 bis 89 s (Dirt am oberen Rand) |

  Gemessen im Node-Motor (Saat 7 und 11, drei Sätze): Feld 78 bis 89 s je nach Belag (Flach 78, Kopfstein 84, Dirt 89), Zeitfahren 113 s. **Warum das Zeitfahren nicht auf 80 bis 90 s kommt:** zwölf Einzelstarts im Abstand 2,0 Sim-s brauchen allein 22 Sim-s = 96 Zuschauersekunden, bis der Letzte losfährt; selbst mit sehr kurzer Strecke (Faktor 0,3) bleibt es bei 108 s. Gemessen ist **die Dauer bis der Letzte im Ziel ist**. Die Rundfahrt mit zwei Tafeln dauert damit etwa 4:50 bis 4:55 (113 + 84 + 80 + 12), innerhalb der 5 Minuten, ohne Zeitlupe: kürzere Strecke statt langsamerer Abspielung, die Figuren laufen in der Welt schneller.
- **Sonde:** `zeitfahrenRundfahrtStand()` liefert `dauer` (Rennuhr je Etappe in Sim-s) und `strecke` (die Regel der laufenden Etappe); `__arena.zeitfahrenRundfahrtStrecke({zeitfahren:{faktor,startAbstand},feld:{…}}|null)` überschreibt die Tabelle nur zum Kalibrieren.
- **Massenstart nach Slots (Chris 14.12. 19:47, „beide Teams 3 Leute in der ersten Reihe und 3 in der zweiten, je nachdem wie man seine Aufstellung markiert“):** In Feld-Etappen stehen die zwölf in zwei Reihen zu sechs Spuren (je Team drei nebeneinander, Heim links, Gast rechts, Spuren 1,25 m). Der Slot-Rang kommt aus der Aufstellung (63-02 meldet ihn mit `zfRfSlotMerken`, nicht aus der Eignung): Slot 1 bis 3 stehen vorn (Slot 1 in der Mitte und ganz vorn, Slot 2 und 3 nach außen und je 0,7 m weiter hinten, damit sich Körper und Namen im Bild nicht decken), Slot 4 bis 6 dahinter (Reihe 2,6 m). Rollen wie Kapitän oder Helfer sind nicht gebaut. Alle blicken in Laufrichtung und starten zur selben Zeit nach 1,0 Sim-s Aufstellung im Bild (`ZF_RF_AUFSTELLUNG_S`, die Wertung zählt ab dort, `startT` ist für alle gleich); die hintere Reihe steht hinter der Linie (`pos` beginnt unter 0, bei etwa 126 m Strecke), Rechnung und Bild haben dieselbe Aufstellung. Zustand in WeakMaps (`zfRfRaster`, `zfRfSlot`, 61-12), Bild in `zfIsoFuss` (61-09, die Spur gleitet bis 12 % Strecke in die gewohnte Lage). Die Kamera zeigt die Aufstellung vor dem Start groß (Stufe „mittel“). Kontakte beginnen im Raster erst ab 10 % statt 3 % der Strecke.
- **Zeitfahren nach Slots:** In der Rundfahrt startet das Zeitfahren im Einzelstart (2,0 Sim-s) in Slot-Reihenfolge, Teams im Wechsel (Slot 1 Heim, Slot 1 Gast, Slot 2 Heim ...). Gilt nur in der Rundfahrt; das einzelne Zeitfahren behält „Favorit zuletzt“ (sonst würde der Fingerabdruck wandern).
- **Tor, Tafel, Zentrum (PR #2263) und karierte Linie:** In allen vier Gebieten stehen die freigestellten Bilder von `public/sprites/welten/zf-tor/<gebiet>/` (mit Schatten, Schlüssel `r_tor`, `r_tafel`, `r_zentrum`, über `zfHReq` mit dem Ordner `zf-tor`); die alten Bilder mit Kachel-Sockel werden nicht mehr geladen, im Höllenschlund ersetzen sie auch Startbogen, Zielbogen und Startblöcke (Start- und Zieltor stehen wie in den anderen Gebieten). Am Start und am Ziel liegt eine karierte Linie (zwei Reihen weiß/schwarz) quer auf der Straße, in den Atlas gemalt (`zfHZielLinien`, 61-09), nur in der Rundfahrt.
- **Zielbild im Feld:** In Feld-Etappen der Rundfahrt filmt die Regie ab 85 % Strecke die Spitze bis sie im Ziel ist (Regel 3 „Zieleinlauf“ in 64-06, nur Kamera); die Kamera rückt ab 88 % bis zu 60 % Richtung Zielbogen und geht ab 90 % nicht mehr auf die Nahaufnahme, damit Ziellinie und Bogen im Bild liegen (nur Anzeige).
- **Offener Punkt „Startknäuel, wartet auf breiten Start“ (Koordinator 14.12.):** Der Weg ist am Start zu schmal für sechs nebeneinander; die zwölf stapeln sich im Bild und Namen liegen übereinander. Gelöst wird das mit dem breiten Start aus dem Konzept „Größere Strecken mit Abschnitten“ (#2266), nicht in R3.
- **Noch nicht:** Windschatten, Angriffe, Fahrertypen (R5 bis R7). Im Abnahme-Skript melden die Sicht-Wächter „Blick“ (einzelne Figuren zeigen bei Bewegung nach rechts 90 Grad statt Osten, Startbilder) und „Kamera“ (3 Kontakte, Akteur und Ziel nicht beide im Bild) Fehler, die im einzelnen Zeitfahren nicht auftreten; die CI-Wächter laufen nur für das einzelne Zeitfahren. Das ist Regie im Feld (R6/R7). Bei einzelnen Kontakten steht der Gestoßene im Moment der Messung schon seitlich (Boden bis 4 m bei Rechnung unter 1 m, Bild unter 1 Figur): die Messung liest den Gestoßenen nach dem Stoß. Keine Messläufe (Rangtreue, Pp) gemacht, das ist R8.
- Bilder aus der echten App bei 1920×1080: `/mnt/project-files/rundfahrt-r3/` (je Etappe eines).

## 18. R5 gebaut (15.12.): Hauptfeld-Etappe, Windschatten, Zeitgleichheit, Solo-Punkte

Nur Feld-Etappen (`zfRfGridAn()`), Abschnitt R5 am Ende von `arena-engine/61-12-zeitfahren-rundfahrt.js`. Bilder in `/mnt/project-files/rundfahrt-r5/`, Aufnahmeskript `scripts/aufnahme-zeitfahren-feld-r5.mjs` (Motor-Seite, 1920×1080; Flags `--saat --typ --gebiet --modus --abschnitte --ziel-n=<Name>`).

**Chris' Zahlen (15.12.):** Windschatten ist dezent (zu Fuß, nicht Rad). Kraftverbrauch am Hinterrad −15 %, im Pulk (mindestens drei davor) −22,5 %. Gelände und Belag wirken so: bergauf 0,3, bergab 0,6, Kopfstein 0,7, Dirt 0,8, Schnee 0,8, flach 1,0. Nähe: 0,6 bis 1,5 m direkt hinter dem Vordermann (entlang des Wegs), seitlich höchstens 0,5 m, unter 0,3 m ist es Kontakt und gibt keinen Windschatten. Der Abstand kommt aus den Fußpunkten im Bild (Bild = Wertung). Das Tempo selbst ändert sich nicht, nur der Verbrauch.

**Zeitgleichheit (nur Team-Modus, nur Feld-Etappe):** Wer höchstens 1,0 Anzeige-Sekunden (PM-Entscheid 15.12., wie im Radsport) hinter dem Vordermann ins Ziel kommt, bekommt dessen Zeit (Kette). Schalter `ZF_RF_GLEICH_S`, Messhebel `__arena.zeitfahrenRundfahrtGleich(s)`.

**Solo-Punkte:** Platz 1 = 12 Punkte bis Platz 12 = 1 Punkt, Summe über die Etappen, Gleichstand nach Platz der letzten Etappe. Modus (Solo oder Team) wird je Spiel aus dem Seed gezogen (50:50), steht im Satz (`modus`) und als Badge im Etappenkopf. Windschatten wirkt in beiden Modi.

**Ehrliche Grenzen:**
- Es entsteht noch kein Hauptfeld. Die Etappe streckt sich auf 38 bis 47 s zwischen Erstem und Letztem. Zeitgleichheit (damals mit 0,5 s Lücke gemessen) griff nur etwa zweimal je Etappe bei 2 bis 3 Läufern; mit 1,0 s greift sie häufiger, ein echtes Feld entsteht trotzdem erst mit R6. Ein echter Pulk braucht Tempo-Angleichung und Kraft-Abstimmung (R6, Wertung).
- Führungsarbeit und Ablösung sind nicht gebaut (kommen mit den Angriffen in R6).
- Ausdauer und Regeneration zwischen den Etappen (Chris 15.12.) sind nicht Teil von R5; heute starten alle wieder mit voller Kraft.
- Das Live-Rangband sortiert im Solo-Modus noch nach geschätzter Gesamtzeit; Etappentafel und Endstand nutzen die Punkte (Rangband Solo = R7).
- Bilder stammen aus der Motor-Seite; Etappenkopf und Tafel in der React-Anzeige sind nur syntaxgeprüft.

**Wertung:** Fingerabdruck GESAMT 651201f3ecfb unverändert. Nur die Gruppe ZEITFAHREN-RUNDFAHRT hat sich geändert (Schutzsumme f3170dfd1834 → 9b930b8b367f; `spieleBahn time-trial/rundfahrt` 1/7/42: c70d06885075→fca66547953e, 12672b3cd8a2→b07ed0fdfd80, a58195546f9a→24fb2b48a40c). Keine Messläufe.

**Nachbesserung nach PM-Sichtung (15.12.):** „Hinter“ heißt jetzt 0,6 bis 1,5 m vor dem Läufer entlang des Wegs und höchstens 0,5 m seitlich (vorher 0,8 m, dadurch standen Paare im Bild oft nebeneinander). Luftstriche (nach zweiter PM-Sichtung): drei dünne, halbtransparente, leicht bläuliche Wind-Linien (2 px, höchstens halb so lang wie die Figur, kein dunkler Rand), die vom Vordermann am Läufer vorbei nach hinten fließen; zuletzt gezeichnet, sonst deckt das Gelände sie zu. Lücke für gleiche Zeit 1,0 s. Neue Sonde: `seitM` in `__arena.zfWindschatten()`.

## 19. R6 gebaut (15.12.): Angriffe, Mitgehen, Nachjagen, Schlusssprint, Fahrertypen

Nur Feld-Etappen der Rundfahrt (`zfRfR6An()` = `zfRfGridAn()`), Abschnitt R6 am Ende von `arena-engine/61-12-zeitfahren-rundfahrt.js`. Haken: `tempoVon` (63-07, `*zfRfR6Tempo(u)`), `stepSpurt` (64-02, `zfRfR6Schritt(dt)` und `zehr*=zfRfR6Zehr(u)`), Regie und Einblender (64-06), Zeichnen (`zfRfR6Zeichnen` aus `zfRfSchattenZeichnen`). Ausserhalb einer Feld-Etappe liefern alle Funktionen 1/null, die Stellen bleiben bit-gleich. Zustaende nur in WeakMaps, kein `Math.random()` (fester Hash `kernHash(Saat, Laeufer, Lage)`). Bilder `/mnt/project-files/rundfahrt-r6/`, Aufnahme `scripts/aufnahme-zeitfahren-feld-r6.mjs`.

**Entscheidung je Lage, keine festen Quoten.** Eine Lage ist ein Fenster auf der Strecke: kurz vor einem Anstieg (Bergfahrer), vor einem Pflaster- oder Dirt-Abschnitt (Spezialist), frueh auf dem Flachen 14 bis 36 % (Ausreisser); nie vor 12 % (dort steht noch das Startgedraenge). Wer ins Fenster laeuft, entscheidet EINMAL: Angriff, wenn der Hash kleiner ist als `Neigung × Passung × Kraft × Klassement × Fuehrung`.
- **Neigung** = Regler `kb` der Kontakt-Schicht (Persoenlichkeit samt Traits), 0,1 bis 0,95. Draufgaenger hoch, Bollwerk niedrig.
- **Passung** = wie gut er fuer diese Lage ist: 0,3 bei Durchschnitt, +0,3 je Standardabweichung (ENDTEMPO fuer Berg, ROBUST fuer Belag, STEHEN fuer frueh), 0,04 bis 1.
- **Kraft** = Reserve geteilt durch 70 % (bei unter 35 % Reserve kein Angriff). **Klassement** (ab Etappe 2): 0,8 (vorn) bis 1,2 (hinten), wer zurueckliegt probiert mehr. **Fuehrung**: der klar Fuehrende (ueber 1,5 m Vorsprung) laesst arbeiten, halbe Chance.
- Hoechstens zwei Angriffe gleichzeitig, hoechstens zwei je Laeufer und Etappe, dann 12 Anzeige-Sekunden Pause. Das sind Lesbarkeits-Grenzen, keine Soll-Zahl; im Probelauf entstanden 2 bis 4 Angriffe je Feld-Etappe.

**Angriff:** 6 Anzeige-s lang 14 % mehr Tempo, kostet die dritte Potenz davon an Kraft (1,48-fach), endet bei Zeit oder unter 20 % Reserve. **Mitgehen:** wer beim Antritt 0,3 bis 2,5 m (entlang des Wegs, aus den Fuessen im Bild) hinter dem Angreifer und hoechstens 1,2 m seitlich steht, entscheidet mit `Neigung × (0,5 + 0,5 × Passung) × Kraft` (hoechstens zwei), gleiches Tempo, gleiche Dauer. **Nachjagen:** 1,5 s nach dem Antritt prueft die Gegenseite (Team-Modus nur ein Team ohne Mann in der Spitzengruppe, Solo: jeder bis 8 m, nach Neigung): bis 14 m dahinter, mindestens 45 % Reserve, hoechstens zwei, 7 % mehr Tempo bis gestellt (unter 1,2 m) oder 8 s. **Schlusssprint:** ab 88 % einmal je Laeufer, bis +10 % Tempo (0,035 + 0,03 × ANTRITT-z), mal Kraft (0,35 bei leerem Tank bis 1,0 ab 30 % Reserve; die Reserve ist am Ende meist fast leer, ohne diesen Boden blieb der Sprint bei 1 bis 2 %), Kosten dritte Potenz, ein zu frueh Gesprinteter bricht ein. **Fahrertypen:** Etikett aus dem Feld-Vergleich (z ≥ 0,6): Bergfahrer (ENDTEMPO), Sprinter (ANTRITT), Spezialist (ROBUST), Ausreisser (STEHEN), sonst keiner; kein neuer Wert, Eignungsmatrix unangetastet.

**Im Bild (Chris-Regel: jede gerechnete Aktion ist sichtbar):** Ring am Boden und kleines Etikett ueber dem Kopf (ANGRIFF orange mit Staub, MIT gelb, JAGD hellblau, SPRINT gruen). Die Regie schneidet auf einen Angriff sofort (`w.angriff`, Regel 5, Zweier-Einstellung Angreifer und Begleiter bzw. naechster Laeufer; steht der Partner nicht im Bild, bleibt es die Einzelaufnahme). Einblender (Art `angriff`) fuer Angriff, Mitgegangen, Nachjagen, Schlusssprint mit Typ, Lage, Kraft und Abstand. Die React-Anzeige (Einblender, CSS) ist nur syntaxgeprueft, nicht in der App gesehen.

**Sonden und Hebel:** `__arena.zfTaktik()` (Typ, Neigung, laufender Angriff, Abstand zum Partner in Metern, Zaehler; nur im laufenden Rennen, nach `bahnLauf` ist sie leer), `__arena.zeitfahrenRundfahrtTaktik({aus:true})` schaltet nur R6 ab (Vergleich mit R5), `{boost:1.2}` aendert die Angriffsstaerke.

**Wertung:** Wirkt nur in Feld-Etappen (Stempel `zeitfahrenRundfahrt` bleibt aus). Zeitfahr-Etappe und einzelnes Zeitfahren bleiben Zeichen fuer Zeichen gleich (Test `tests/zeitfahren-rundfahrt-motor.test.ts`, Abschnitt R6). Keine Messlaeufe (Chris: nur nach seinem Ja); die Verteilung der Etappenzeiten und rho der Rundfahrt sind unabgenommen (R8).

**Ehrliche Grenzen:** Es entsteht noch kein Hauptfeld; Angriffe und Jagden wirken im bisher gestreckten Feld (Spreizung 38 bis 47 s) vor allem als sichtbare Szenen, nicht als Rennentscheider. Fuehrungsarbeit und Ablösung sind nicht gebaut. „Gestellt“ ist nur ein Wort am Jaeger, kein eigener Einblender. Der Sicht-Wächter deckt die Rundfahrt noch nicht ab (nur Hoellenschlund-Zeitfahren).

## 20. R7 gebaut (15.12.): Hauptfeld, Führungsarbeit, Gruppenleiste, Feld-Regie, Kamera-Wächter

Nur Feld-Etappen der Rundfahrt (`zfRfR7An()` = `zfRfGridAn()`), Abschnitt R7 am Ende von `arena-engine/61-12-zeitfahren-rundfahrt.js`. Haken: `tempoVon` (63-07, `*zfRfR7Tempo(u)`), `stepSpurt` (64-02, `zfRfR7Schritt(dt)`, `zehr*=zfRfR7Zehr(u)`), Füße im Bild (61-09 `zfIsoFuss`, Querversatz der Ablösung), Regie und Anzeige-Stand (64-06), Kamera (61-09). Alle neuen Zustände liegen in WeakMaps, nichts an Läufer-Objekten.

**Hauptfeld (Tempo-Angleichung).** Wer höchstens 3,5 m (entlang des Wegs) hinter dem Vordermann läuft, gehört zu dessen Gruppe (Kette hält bis 5,0 m). In einer Gruppe läuft jeder zu 90 % auf das mittlere Tempo der Gruppe zu, geklemmt auf 0,90 bis 1,08 des eigenen Tempos. Der Schnellere hält sich zurück und spart Kraft, der Langsamere wird mitgezogen und zahlt Kraft (jeweils dritte Potenz des Tempos). Nicht betroffen: Angreifer, Jäger, Leere (unter 30 % Reserve werden Langsamere nicht mehr mitgezogen) und alle ab 88 % der Strecke (Schlusssprint). Wer eine Lücke aufreißt, ist weg: kein Gummiband.

**Führungsarbeit und Ablösung.** Der Vorderste einer Gruppe von mindestens drei läuft voll im Wind (kein Windschatten, R5). Nach 4 Anzeige-s oder unter 27 % Reserve will er abgeben, aber nur, wenn der Nächste höchstens 2,0 m hinter ihm läuft (sonst gäbe es nichts zu sehen). Dann schert er in 0,8 s bis zu 0,9 m seitlich aus (auf dem Weg gehalten, nur wo der Weg mindestens 1,7 m halbbreit ist), nimmt Tempo raus (0,82), bis der Nächste vorbei ist (höchstens 6,5 Anzeige-s), und schert in 1,2 s wieder ein. Danach 12 Anzeige-s Sperre. Im Probelauf (Frostpass und Höllenschlund, Saat 7/11/23): 2 bis 9 Ablösungen je Etappe, davon fast alle mit echtem Überholen. Einblender „Ablösung · Hauptfeld“, höchstens alle 15 Anzeige-s. Nur Bild und Tempo, keine Quote.

**Anzeige.** Gruppenleiste über dem Rangband (`ZfGruppenLeiste` in `ArenaHudZeitfahren.tsx`, Daten `hudErlebnis().zf.feld`): von vorn nach hinten Spitze, Spitzengruppe, Hauptfeld oder Feld, Verfolger, Nachzügler (hinter dem Feld, unter 14 m Lücke), Abgehängt, mit Abstand in Sekunden dazwischen (Tooltip in Metern), Punkten je Läufer in Teamfarbe (weißer Ring = Angriff, kleiner Ring = führt, blauer pulsierender Ring = löst ab) und dem Namen des Vordersten. Ab fünf Gruppen kurze Namen und keine Pfeile, damit nichts überläuft. Das Rangband zeigt im Solo-Modus die Etappenzeit und die Punkte (Platz 1 = 12 … Platz 12 = 1, live aus dem Stand dieser Etappe plus gelaufene Etappen; Gleichstand entscheidet der Platz dieser Etappe). Das Etikett über dem Kopf: ABLÖSUNG (blau) beim Ausscherenden, FÜHRT (weiß) beim Vordersten eines Hauptfelds von mindestens vier.

**Regie im Feld.** Eine laufende Ablösung ist die sichtbare Aktion: Zweier-Einstellung auf den Ausscherenden und den, der übernimmt (nach dem Überholen der, der gerade vorbeigezogen ist). Sonst wechselt die Kamera alle 7 Anzeige-s zwischen Spitze, Hauptfeld (Läufer aus der Mitte der größten Gruppe) und Verfolgern. Die Gruppen-Einstellung („Gruppenbild“) zentriert auf die Mitte der Gruppe und wählt die Stufe so, dass die ganze Gruppe ins Bild passt. Im Feld liegt der Mindestabstand zwischen Schnitten bei 1,0 s (sonst 3 s), die Kamera hält bis zum nächsten Schnitt beim bisherigen Ziel statt weit zu fahren (Schnittsperre), „Abprall“ und die Kontakt-Stufe bleiben im Feld nicht hängen.

**Kamera-Wächter Feld** (`lib/battle/feld-kamera-waechter.ts`, `tests/zeitfahren-feld-waechter.test.ts`). Misst je Messbild (jeder 6. Schritt) die Position des Gefilmten und der Gruppe im Bild des 1920×1080-Canvas: Gefilmter mindestens 95 % der Zeit im Bild (3 % Seitenrand, Kopf unter 1,1 Figurhöhen vom oberen Rand, über den Spielerkarten bei 80 % der Höhe), an der Brücke (nur Höllenschlund) und im Trichter am Start 98 %, in Gruppen-Einstellungen in mindestens 90 % der Bilder mindestens 80 % der Gruppe im Bild. Ausgenommen sind die Schonfrist von 0,35 s nach einem Schnitt, die Schnittankündigung, Regie-Halt, freie Kamera und die Totale. Selbsttest: gute Spur grün, absichtlich kaputte Spur rot. Echte Läufe: Frostpass (Abschnitte, Trichter, Saat 7/11/23) und Höllenschlund (Brücke, Saat 7/11). Dritter Test: mit R7 ist die größte Gruppe im Mittel mindestens 0,8 Läufer größer als nur mit R6. `ERWARTET_ROT_FELD` ist leer.

**Mindest-Seitenabstand (Nachbesserung nach PM-Sichtung).** Stehen zwei Läufer längs fast übereinander (unter 0,7 m) und seitlich unter 0,6 m, weicht der hintere (bei gleicher Spur der mit der höheren Nummer) in 0,5 s seitlich aus (höchstens 0,9 m) und kommt danach zurück. Er wirkt nur bei Überdeckung; die Windschatten-Lage (0,6 bis 1,5 m dahinter, höchstens 0,5 m seitlich) bleibt erlaubt. Probelauf (Frostpass und Höllenschlund, Saat 7/11, nur Momente mit Paaren unter 0,7 m längs): Anteil der Momente mit unter 0,48 m seitlich von 5 bis 10 % (Frostpass) bzw. 43 bis 47 % (Höllenschlund) auf 2 bis 9 % gesenkt. Die Wächter-Prüfung verlangt höchstens 12 %.

**Kamera-Notiz.** Die Notiz „GRUPPENBILD · mittel …“ (`zfIsoRegieFeld`, 61-09) sitzt jetzt in der unteren linken Ecke der Mini-Karte statt darüber, wo die linken Spielerkarten sie verdeckten.

**Sonden und Hebel:** `__arena.zfFeld()` (Gruppen, Abstände, wer führt, wer ablöst, Tempofaktoren), `__arena.zfFeldLauf(saat,{welt,schritt})` (ganze Etappe mit Kamera-Spur, für den Wächter), `__arena.zeitfahrenRundfahrtFeld({aus:true})` schaltet nur R7 ab (Vergleich mit R6), `null` = an. Aufnahme in der echten App: `scripts/aufnahme-zeitfahren-feld-r7-app.mjs <ordner> --saat=7 --abschnitte` (Produktions-Build, Spielstand-Kopie, ca. 5 Minuten Echtzeit).

**Wertung:** Wirkt nur in Feld-Etappen (Stempel `zeitfahrenRundfahrt` bleibt aus). Fingerabdruck GESAMT c955c324e0e6 unverändert; geändert nur die Gruppe ZEITFAHREN-RUNDFAHRT (39690ec79c1a → ef91638c954a) und `spieleBahn time-trial/rundfahrt` 1/7/42 (477b2db90e75→315a58feadb1, dbadd2ea1e9f→1697f8a299c6, 82637c1cd4a8→544a528a74fa). Zeitfahr-Etappe und einzelnes Zeitfahren bleiben Zeichen für Zeichen gleich (Test `zeitfahren-rundfahrt-motor`). **Keine Messläufe** (nur nach Chris' Ja).

**Ehrliche Grenzen:** (1) Der Hauptfeld-Effekt ist spürbar, aber mäßig: größte Gruppe im Probelauf (Frostpass mit Abschnitten, 268 m) im Mittel 7,5 bis 8,5 Läufer statt 5,7 bis 5,9 nur mit R6 (gemessen vor dem Umbau der Ablösung, der Wächter-Test sichert weiterhin mindestens +0,8), Gruppenzahl 5,1 bis 5,9 → 4,2 bis 4,3; die Spreizung zwischen Erstem und Letztem im Ziel blieb etwa gleich. Ob rho und Dauer dadurch besser oder schlechter werden, ist ungemessen (R8, nur mit Chris' Ja). (2) „Gleiche Zeit im Feld“ bleibt aus (Abschnitt 18: 1,0-s-Kette gilt weiter). (3) Die Kamera-Notiz wurde nach der PM-Sichtung in die Karte verlegt (siehe oben). (4) Der Einblender zeigt bei Angriffen „Ausreißer · Ausreißer“ (Kopf und erste Zeile gleich); aus R6, nicht geändert.

**Bilder aus der echten App** (1920×1080, Frostpass, Saat 7, mit Abschnitten, Produktions-Build): `/mnt/project-files/rundfahrt-r7/` (Feld mit Gruppenleiste, Ablösung, Regie Spitze/Hauptfeld/Verfolger, beide Einblender). Gesichtet gegen die PM-Checkliste: Gruppenleiste passt bei bis zu 8 Gruppen ins Band, Ablösung zeigt den Ausscherenden mit blauem Etikett neben dem, der vorbeizieht, Einblender in beiden Fällen ohne abgeschnittenen Text. Eine Nebenbeobachtung: bei einer Ablösung, die mit einem Kontakt-Nahbild zusammenfällt, steht der Einblender über den Köpfen (er liegt fest unter der Gruppenleiste); das ist die Lage des Einblenders seit R6.

## 22. Etappen-Profil (19.12.)

Jede Etappe liest ein eigenes Rezept je Streckentyp und Art (Stempel `zeitfahrenEtappenProfil`, Standard alt, Rückweg `OLY_ZEITFAHREN_ETAPPEN_PROFIL=alt`), damit die drei Etappen nicht mehr mit denselben Plätzen enden. Zahlen, Tabelle und Rangvergleich: `docs/design/zeitfahren-etappen-profil-19-12.md`.

## 21. R4 abgenommen (19.12.): Zeitfahr-Etappe kurz mit Einzelstart

R4 verlangte eine kurze Zeitfahr-Etappe mit Einzelstart statt Paarstart. Das steht seit R3 (Strecke und Startabstand, Abschnitt 17) und S1 (Startfolge nach Slots) im Code; ein eigener Bau war nicht mehr nötig. Am 19.12. wurde nur noch festgehalten und gezeigt, dass es stimmt. **Keine Änderung an Motor oder Wertung** (Fingerabdruck unberührt, kein neuer Stempel).

- **Was gilt:** Zwölf Einzelstarts im festen Abstand (2,0 Sim-s, mit Strecken-Abschnitten 2,0 Anzeige-s), die beiden Teams im Wechsel; mit Abschnitten startet Slot 6 zuerst und Slot 1 zuletzt. Kein Paarstart, kein Massenstart. Windschatten, Angriffe und Hauptfeld (R5 bis R7) wirken nur in Feld-Etappen.
- **Dauer gemessen (Node-Motor, Saat 7):** Zeitfahr-Etappe mit Abschnitten rund 14 Sim-s, also etwa 61 Zuschauersekunden (Chris' Wahl B: etwa eine Minute); ohne Abschnitte 25,9 Sim-s, etwa 113 s (zwölf Starts im Abstand 2,0 Sim-s brauchen allein 96 s). Keine Zeitlupe.
- **Wächter:** `tests/zeitfahren-rundfahrt-r4.test.ts` (Zeitfahren als letzte Etappe, damit der Lauf deren Startzeiten meldet): Abstand der Starts gleich dem Strecken-Abstand, kein gleichzeitiger Start, Teams im Wechsel, Dauer beider Fassungen.
- **Bilder:** `scripts/aufnahme-zeitfahren-etappe-r4.mjs <ordner> --saat=7 --abschnitte` (Motor-Seite, 1920×1080, etwa 65 s, unter `flock /tmp/oly-aufnahme.lock`): `einzelstart.jpg` (3 von 12 gestartet, 9 warten am Start) und `nach-dem-ersten-ziel.jpg` (3 im Ziel, Hot Seat mit Bestzeit), Ablage `/mnt/project-files/abnahme/r4-zeitfahr-etappe-19-12/`, dazu die Startfolge im Bericht.
- **Fallstrick:** `scripts/abnahme-zeitfahren.mjs --rundfahrt` ist auf eine Feld-Etappe als Etappe 1 gebaut; setzt man das Zeitfahren an den Anfang, läuft die Spur über alle drei Etappen und die Sicht-Wächter-Zahlen gehören dann zu den späteren Feld-Etappen. Für die Zeitfahr-Etappe das neue Aufnahme-Skript nehmen.
- **Sichtung:** Im Bild `einzelstart` stehen die Wartenden am Start dicht beieinander (bekannter Punkt „Startknäuel“, Abschnitt 17), und in der Zielphase überholen sich ähnlich schnelle Fahrer auf engem Raum. Beides ist kein R4-Thema. Nicht gemessen: rho und Pp der Rundfahrt (R8, nur mit Chris' Ja).

## 22. Endstand und Rollen im Feld (20.12., nur Anzeige)

- **Gleichstand auf die Zehntel:** Endstand-Karten (Gesamtsieg, Etappensieger) nennen „zeitgleich mit …“, in der Tabelle steht ein „=“ hinter gleichen Etappenzeiten (Hover nennt den Namen), die Etappentafel schreibt „zeitgleich“ statt „+0,0“, der Verlauf sagt beim Hot-Seat-Wechsel „zeitgleich auf die Zehntel, die genauere Zeit entscheidet“ (Text in `60-01`). Die Wertung rechnet unverändert mit der genauen Zeit.
- **Teamgröße:** „N gegen M Fahrer“, bei ungleicher Besetzung mit dem Zusatz „(ungleich besetzt)“. In der Testansicht stehen 6 gegen 6; „3 gegen 2“ aus der Sichtung vom 20.12. war eine ungleich besetzte Prüfansicht (zählt die Starter wirklich).
- **Rollen im Feld:** die Gruppenleiste zeigt im Punkt jedes Fahrers einen Buchstaben (K Kapitän, B Berg, S Sprint, U Untergrund) in der Rollenfarbe, rechts eine Legende (bei fünf und mehr Gruppen nur als Hover). Quelle ist `reihe[].rolle` (Stempel `streckenAbschnitte`), nichts Neues in der Engine.
- **Etappenwechsel:** solange die Etappentafel steht, zeigt die Etappenleiste „Etappe n von 3 · gelaufen“ (die Engine ist schon bei n+1, die Tafel spricht von n), Chips bis n grün.
- Bilder: `/mnt/project-files/abnahme/rundfahrt-endstand-20-12/`. Fingerabdruck gleich Soll.

## Gruppenleiste: Typ und Beziehung je Fahrer (20.12., nur Anzeige)

Vision-Folgepunkt „Persönlichkeit und Beziehungen im Rennen sichtbar“. Die Engine liefert je Fahrer in `stand.zf.feld[].mitglieder[]` das Persönlichkeitswort (`pers`) und die Freunde/Rivalen aus derselben Gruppe (`bz`, aus `zfBzInGruppe` in 61-12; gleiche Schwelle und Lesart wie die Fäden). `stand.zf.reihe[].pers` trägt das Wort für die Tabelle. Die einzeilige Gruppenleiste bleibt einzeilig: ein Strich unter dem Punkt (blau Freund/Bund, rot Rivale/Erzfeind, violett beides), dahinter höchstens ein Paar („Camille + Orinex“, „×“ bei Rivalen); Typ, Rolle und Beziehungen stehen im Hover am Punkt, der Typ auch im Hover des Namens in Tabelle und Rangband. Ohne Beziehungen im Spielstand (Testansicht) erscheint nur der Typ im Hover. Wertung und Fingerabdruck unverändert.
