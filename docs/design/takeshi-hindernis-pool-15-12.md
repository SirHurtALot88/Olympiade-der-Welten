# Takeshi: der Hindernis-Pool (15.12.)

Mockup: `public/mockups/takeshi-hindernis-pool-15-12.html` (Karten-Galerie mit zwölf Hindernissen, zwei Beispielstrecken, Regeln). Baut auf `takeshi-varianten-15-12.md` (PR #2311) auf. Es ändert nichts an Wertung oder Spiel; alles ist Entwurf. Die Rechnung im Mockup (Strecken-Profil, Beispiel-Läufer) ist eine gestellte Beispielrechnung, **keine Messung und keine Wertung**.

## 0. Entscheidungen von Chris (15.12., 12:59)

1. **Die Zusammenstellung muss in Summe die Matrix treffen, inklusive Laufanteil.** Die Hindernisse zusammen mit dem normalen Laufen dazwischen (Speed, etwas Stamina) sollen je Wert ungefähr die gesperrte Matrix ergeben, damit die Eignung passt. Umgesetzt in Abschnitt 5, Regel 6 und im neuen Abschnitt 5.1.
2. **Wellen sind in Ordnung** (vier Teams mal zwei Läufer, bei k = 6 drei Wellen).
3. **Die Arena muss groß genug für mehrere Hindernisse sein.** Abschnitt 6.1.
4. **Alles kostet nur Zeit und Nerven, nichts nimmt einen Läufer aus der Welle.** Bei der Brücke gilt: Sturz heißt **von vorne, bis es geschafft ist**, und der Weg darf **nicht mehr gewechselt** werden. Das ersetzt die Aus-Bank (Abschnitt 4, O03; Frage 2 ist damit erledigt).
5. **Starker Asset-Pool, wenige Animationen.** Interaktiv wirken soll es über Requisiten, nicht über neue Figurenbilder. Abschnitt 8.1.

Offen bleibt nur die Streckenvorschau vor der Aufstellung (Abschnitt 9). **Stand des Mockups:** Es zeigt noch den Stand vor diesen Entscheidungen (bei der Gabelung steht „Aus-Bank“, das Budget zählt noch keinen Laufanteil). Es wird mit dem Bau nachgezogen, die Doku gilt.

## 1. Worum es geht

Chris (15.12.): A, B und C aus den Takeshi-Varianten sind alle gut, alles soll als Station auf einem Kurs laufen. Dazu will er **einen Pool aus Hindernissen in derselben Qualität**, aus dem mehrere Strecken zusammengestellt werden. Jedes Hindernis verlangt **andere Werte**, damit jemand, der an Hindernis 1 schnell ist, am letzten wieder Zeit verliert. Das macht den Kurs spannend und gibt dem Manager Entscheidungen.

Der Pool hat zwölf Hindernisse: die drei bestehenden Ideen (A in zwei Teile geteilt, B, C) und acht neue. Eine Strecke zieht daraus **sieben (6 bis 8)** nach festen Regeln aus dem Seed.

## 2. Leitplanken (gelten für jedes Hindernis)

- **Laufanteil zählt mit (Chris 15.12.).** Zwischen den Hindernissen läuft man; dieses normale Laufen trägt Speed (60 %), Stamina (30 %) und Dexterity (10 %) und zählt im Budget mit (Abschnitt 5.1).
- **Matrix gesperrt.** Takeshi zählt: Will 22, Determination 18, Charisma 14, Intelligence 11, Awareness 8, Torment 7, Stamina 6, Dexterity 6, Health 4, Speed 4. **Power und Spirit sind 0, kein Hindernis darf sie verlangen** (daher sind Kraftakte wie Stemmen über Health und Will gelöst, nicht über Power). Die Gewichte kommen über den Pool in der Mechanik an (Abschnitt 5, Budget-Regel). Gemessen wird erst nach Chris' Ja.
- **Mental, Köpfchen statt Rushen:** Lesen, Warten, Tüfteln darf mehrere Sekunden dauern und lohnt sich.
- **Bild = Wertung.** Jede gerechnete Aktion (Fegen, Einschlag, Leiter, Kurbel, Rempler) hat Akteur und Ziel zusammen im Bild, die Kamera hält kurz drauf. Kontakt nur bei echter Nähe (höchstens 2 m, Messhebel erzwingen keine Nähe).
- **Fallen sind Takt, kein Würfel:** sichtbare Vorwarnung, fester Schaden. Wer trotz Warnung hineinläuft, hat es gewählt.
- **Nur Zeit und Nerven (Chris 15.12.).** Kein Hindernis nimmt einen Läufer aus der Welle; Fehler kosten Zeit und Nerven, die Brücke zwingt zum Wiederholen (O03).
- **Nie ein Muss zu zweit.** Jedes Hindernis ist auch allein lösbar, nur langsamer (Rückfall). So funktioniert der Pool mit 2 bis 6 Spielern je Team (Abschnitt 6).
- **Stufe 1: keine neuen Figuren-Animationen.** Gehen, Angriff, Treffer, Tod aus dem Bestand; Klettern, Kurbeln, Balancieren sind Gehen mit Höhe, Bewegung am Objekt und Effekt. Requisiten sind PixelLab-Iso-Bilder (frei bestellbar, später, **keine Bestellung in diesem Auftrag**), im Mockup sind sie gezeichnete Platzhalter.
- **KI dynamisch.** Neigung statt Festanteil, jede Figur wählt neu nach `Nutzen = Lage × Neigung + Beziehung − Risiko` (Muster `kampfsystem-leicht`). Ein Hasardeur nimmt die Dornen auch vorn liegend, eine Vorsichtige umgeht sie auch hinten.

## 3. Die vier Familien

Jedes Hindernis gehört zu einer Familie. Die Familie steuert die Mischung (Abschnitt 5) und sagt, welche Art Entscheidung der Manager sieht.

| Familie | Frage an die Figur | Hindernisse |
|---|---|---|
| **Takt** | Wann gehe ich? | O01 Fegearm, O02 Kanone, O10 Balken-Wippe |
| **Kopf** | Welchen Weg, welche Lösung? | O03 Gabelung, O06 Rätseltor, O08 Leuchtpfad |
| **Wille** | Halte ich durch, wähle ich den harten Weg? | O05 Schlammgrube, O09 Dornenhecke, O11 Gegenlauf-Band |
| **Leute** | Wer hilft, wer sabotiert, wer wird überzeugt? | O04 Mauer, O07 Torwächter, O12 Fallgitter-Kurbel |

## 4. Die zwölf Hindernisse

Schreibweise: **Werte** in Prozent des Hindernisses (Summe 100, nur Werte, die Takeshi in der Matrix zählt). **Spanne** = Zeit zwischen bestem und schlechtestem fairem Durchgang in Sekunden (das ist der Hebel, den die Werte bewegen). Alle Zahlen sind Entwurf und werden erst in der Messung festgezogen.

### O01 Fegearm (A, Takt)
- **Bild:** schwerer Balken auf Nabe über einem Staubkreis, ein roter Keil leuchtet vor dem Arm, Zifferblatt am Rand. Umlauf 3,6 s.
- **Werte:** Awareness 25, Determination 25 (Warten können), Intelligence 20, Dexterity 15, Will 15.
- **Interaktion/Dreck:** Wer rennt, wird gefegt (Treffer-Bild, Staub). Einen Zögerer in den Takt **schubsen** ist erlaubt (Nähe unter 1,4 m), der Schubser kann dafür Gelb bekommen.
- **Risiko:** gefegt = +8 s und −12 Nerven. Kein Würfel, der Keil warnt.
- **Zeitspanne:** 2 bis 10 s (8).

### O02 Kanone (A, Takt)
- **Bild:** Plattform mit Kanone, ein Zielring wandert auf den Führenden und rastet nach 1,5 s ein, Einschlagkrater.
- **Werte:** Will 35 (Nerven), Awareness 25, Determination 15, Speed 15, Dexterity 10.
- **Interaktion/Dreck:** Zielt auf den **Führenden** der Welle; er sieht den Ring und weicht aus oder bekommt den Einschlag (Treffer-Bild, Rückwurf). Hintermänner können sich hinter ihn stellen (Deckung), aber nur in 2 m Nähe.
- **Risiko:** Einschlag +7 s, −15 Nerven. Zielt nie zweimal in Folge auf dieselbe Figur (Fairness), nur in der zweiten Streckenhälfte (Comeback-Treiber, Abschnitt 5).
- **Zeitspanne:** 1 bis 8 s (7).

### O03 Gabelung (B, Kopf)
- **Bild:** Wegweiser, dahinter drei gleich lange Wege: wackelnde Brücke über Wasser, Türenwand (eine echte Tür, eine Pappe, eine Wand), Schlammpfad.
- **Werte (Mischprofil):** Intelligence 30, Will 20, Determination 20, Dexterity 10, Awareness 10, Stamina 5, Health 5. Je Weg verschieden: Brücke = Dexterity und Will, Türen = Intelligence und Awareness (3 s Lesen von Staub und Lichtspalt), Schlamm = Determination, Stamina, Health.
- **Interaktion/Dreck:** Wissen aus den Fehlern der Vorgänger fließt in die Wahl ein. Wer die Brücke hinter sich hat, kann das **Halteseil kappen** und einen Verfolger ins Wasser schicken (Gelb möglich).
- **Risiko (Chris 15.12.):** Wer von der Brücke fällt, **fängt am Brückenanfang von vorne an, bis er hinüber ist**, und darf den Weg **nicht mehr wechseln**. Jeder Fehlversuch kostet etwa 4 s und Nerven, kein Raus. Die Wahl des Weges ist also eine echte Entscheidung: wer die Brücke nimmt, bleibt dabei.
- **Zeitspanne:** 4 bis 14 s (10).

### O04 Mauer mit Räuberleiter (C, Leute)
- **Bild:** Burgmauer 2,6 m mit Zinnen, Kletterseil, ein Helfer macht die Leiter.
- **Werte:** Charisma 30 (Helfer gewinnen), Will 20, Dexterity 15, Determination 15, Stamina 10, Health 10.
- **Interaktion/Dreck:** Allein 9 s (drei Anläufe), mit **Räuberleiter** 3 s (Helfer steht still, bekommt einen **Helferpunkt**), am **Seil** 4 s, aber immer nur einer. Wer eine Leiter umstößt, bekommt Gelb. Helfer darf auch ein Läufer eines anderen Teams sein (Gunst, Beziehung in der KI).
- **Risiko:** Warten am Seil kostet Zeit, gibt aber Anschluss ans Feld.
- **Zeitspanne:** 3 bis 15 s (12). Größte Spanne, deshalb als Finale geeignet.

### O05 Schlammgrube (Wille)
- **Bild:** Knietiefer Schlamm über 12 m, Zugseile am Rand, tiefe Spuren der Vorläufer.
- **Werte:** Determination 40, Will 25, Stamina 20, Health 15.
- **Interaktion/Dreck:** Wer stehen bleibt, versinkt. **Spuren:** wer in der Spur eines Vorläufers läuft, spart 1 s, der Vorläufer spritzt Dreck (nur Optik). Kein Raus.
- **Risiko:** nur Zeit und Ausdauer; die ruhige Strecke für Starke im Aushalten.
- **Zeitspanne:** 4 bis 13 s (9).

### O06 Rätseltor (Kopf)
- **Bild:** Steintor mit vier drehbaren Symbolscheiben, daneben eine Hinweistafel („Sonne vor Mond“). Die Figur dreht die Scheiben, Funken bei Fehler.
- **Werte:** Intelligence 45, Will 25, Awareness 15, Charisma 15 (Teamkollege ruft die Lösung).
- **Interaktion/Dreck:** Das Tüfteln darf mehrere Sekunden dauern, das ist der Punkt. Ein Mitläufer in Hörweite kann die **Lösung zuflüstern** (Helferpunkt). Ein Gegner kann eine Scheibe **zurückdrehen** (nur in 2 m Nähe, Gelb möglich).
- **Risiko:** falsche Kombination = Funken, 2 s Sperre. Kein Raus.
- **Zeitspanne:** 3 bis 13 s (10).

### O07 Torwächter (Leute)
- **Bild:** Ein Wächter (Troll oder Rüstung) am Tor mit Sanduhr; die Zuschauer jubeln oder buhen.
- **Werte:** Charisma 55, Awareness 15, Intelligence 15, Will 15.
- **Interaktion/Dreck:** Wer überzeugt (Gunst), geht sofort durch. Ein **Bluff** lenkt den Wächter ab, der Hintermann schlüpft durch (Teamhilfe, Helferpunkt). Wer frech ist, bekommt einen Hieb (Treffer-Bild, 3 s zurück). Keine Geldbestechung, nur Gunst.
- **Risiko:** ein misslungener Bluff kostet den Hintermann mit.
- **Zeitspanne:** 2 bis 10 s (8).

### O08 Leuchtpfad (Kopf)
- **Bild:** Nebelfeld mit Steinplatten. Eine Reihe leuchtet nacheinander auf, danach muss man in derselben Reihenfolge darüber, falsche Platte = Funkenfeuer.
- **Werte:** Awareness 30, Intelligence 30, Will 25, Determination 10, Dexterity 5.
- **Interaktion/Dreck:** Wer weiter hinten steht, sieht die Fehler der Vorderen (**Wissen**, wie bei der Gabelung). Eine Figur kann eine Platte „stehlen“ (draufstellen) und blockt den Weg (Nähe 1,4 m).
- **Risiko:** Fehltritt +5 s, −10 Nerven.
- **Zeitspanne:** 3 bis 10 s (7).

### O09 Dornenhecke (Wille)
- **Bild:** Dichte Dornenhecke quer, ein langer Umweg am Seitenpfad.
- **Werte:** Torment 55 (Schmerz aushalten), Will 25, Health 10, Determination 10.
- **Interaktion/Dreck:** Durchbrechen dauert 4 s, tut weh (Blut, brutal, passend zum Ton), hinterlässt eine **Lücke**, durch die Verfolger schneller kommen. Umgehen über den Seitenpfad dauert 11 s und tut nicht weh. Bei Torment als „Schmerz aushalten“ bleibt die Annahme zu prüfen (siehe Offen).
- **Risiko:** −10 Nerven, kein Raus.
- **Zeitspanne:** 3 bis 11 s (8).

### O10 Balken-Wippe (Takt)
- **Bild:** Ein Balken über der Grube auf einem Gegengewicht, kippt, wenn zwei gleichzeitig drauf stehen.
- **Werte:** Dexterity 30, Will 25, Determination 20, Speed 15, Awareness 10.
- **Interaktion/Dreck:** Wer als Zweiter aufsteigt, kippt den Balken und wirft den anderen in die Grube (Rempler in 1,4 m, Treffer-Bild). Warten, bis der Balken frei ist, ist erlaubt.
- **Risiko:** Sturz kostet 5 s Klettern, kein Raus.
- **Zeitspanne:** 2 bis 8 s (6). Kleine Spanne, daher als erstes Hindernis geeignet.

### O11 Gegenlauf-Band (Wille)
- **Bild:** Ein breites Förderband läuft gegen die Laufrichtung, 14 m, Zahnräder am Rand.
- **Werte:** Determination 30, Stamina 30, Speed 20, Will 20.
- **Interaktion/Dreck:** Auf dem Band kann man sich gegenseitig rempeln (Nähe); ein Helfer am Rand kann **ziehen** (Seil, Helferpunkt, 1 s weniger).
- **Risiko:** Ermüdung kostet bis zu 3 s, kein Raus.
- **Zeitspanne:** 3 bis 10 s (7).

### O12 Fallgitter-Kurbel (Leute)
- **Bild:** Ein Fallgitter, das nur offen bleibt, solange jemand an der Kurbel daneben dreht. Der Kurbler steht auf einer Plattform.
- **Werte:** Charisma 30, Determination 25, Will 15, Torment 15, Health 10, Stamina 5.
- **Interaktion/Dreck:** Der Kurbler verliert Zeit, bekommt aber einen **Helferpunkt**. Ein Gegner kann den Kurbler vom Hebel treten (Nähe, Gelb), dann fällt das Gitter auf den Vordermann (Treffer-Bild). Allein: Handhebel hält das Gitter nur 3 s offen, man muss ducken (langsamer).
- **Risiko:** Gitter-Treffer +6 s.
- **Zeitspanne:** 2 bis 11 s (9).

## 5. Regeln für die Streckenzusammenstellung

Eine Strecke wird **deterministisch aus dem Seed** des Spiels gebaut (gleicher Seed gleiche Strecke, wie bei den Zeitfahr-Strecken). Der Seed zieht aus dem Pool, verwirft und zieht neu, bis alle Regeln stimmen.

1. **Länge:** 6 bis 8 Hindernisse, Standard 7. Die Summe der Spannen liegt bei 55 bis 65 s, kein einzelnes Hindernis über 25 % davon.
2. **Familien:** aus jeder der vier Familien mindestens eins, höchstens drei. **Nie zwei gleiche Familien nebeneinander.** Mindestens ein Kopf-Hindernis (Entscheidung) und mindestens ein Leute-Hindernis (Teamhilfe).
3. **Start:** Tor „START“ mit vier Wellenboxen. Das **erste Hindernis hat Spanne 8 s oder weniger** (Aufwärmen, die Reihenfolge bildet sich, nichts ist entschieden).
4. **Ziel:** Torbogen „ZIEL“ mit Zielband und Fotofinish. Das **letzte Hindernis hat Spanne 9 s oder mehr** (Mauer, Kurbel, Gabelung, Rätseltor oder Schlamm), damit das Ende offen bleibt.
5. **Comeback:** Die Kanone kommt nur in der zweiten Streckenhälfte. Wer vorn liegt, wird gebremst; wer hinten liegt, holt auf.
6. **Budget (Matrix kommt an), mit Laufanteil:** Das spannengewichtete Mittel der Werte aller gezogenen Hindernisse **plus dem Laufanteil** (Abschnitt 5.1) darf je Wert höchstens **3,5 Prozentpunkte** von der Matrix abweichen, Ziel unter 2,5. Power und Spirit sind immer 0. Der ganze Pool liegt bei 2,3 Pp Abweichung (mit Laufanteil; ohne 2,1, das Mockup zeigt noch die Fassung ohne). Das ist die Budget-Methode aus der Abnahme: die Pp-Abweichung über die Strecke wird später gemessen (Pflicht ≤ 25, Optimum < 15), erst nach Chris' Ja.
7. **Vorschau:** Der Manager sieht die Strecke vor der Aufstellung mit Profil-Balken (offene Frage, Abschnitt 9). So entscheidet er zwischen Köpfen, Kämpfern und Charmeuren und stellt nicht „blind“ auf.
8. **Pool wächst:** Neue Hindernisse folgen demselben Karteiblatt (Bild, Werte, Interaktion, Risiko, Spanne, Rückfall) und müssen die Budget-Regel nicht allein, aber im Pool erfüllen.

### 5.1 Der Laufanteil

Zwischen den Hindernissen läuft jede Figur die Wege des Kurses. Das ist ein eigener, in jeder Strecke vorhandener Posten, der nicht gezogen wird: **Spanne 3 s** (schnellster gegen langsamsten Läufer über alle Wege), **Werte Speed 60, Stamina 30, Dexterity 10.** Er füllt die Matrix-Lücke bei Speed (Matrix 4) und Stamina (6), die die Hindernisse allein zu wenig tragen, und ist bewusst klein, weil Takeshi kein Laufwettbewerb ist. Eine größere Spanne (4 s) würde Speed zu stark über die Matrix heben.

**Folge fürs Ziehen:** Mit Laufanteil und der Grenze 3,5 Pp passen von 792 möglichen Siebener-Kombinationen aus dem 12er-Pool nur 53 (6,7 %), bei Ziel 2,5 Pp nur 9. Das reicht für den Anfang, ist aber eng. Zwei Hebel dafür: der Pool wächst (Abschnitt 8: weitere Hindernisse sind billig, wenn die Bausteine stehen), und die Profile der Hindernisse werden in der Messung feinjustiert (Zahlen sind Entwurf).

### Beispielstrecken

- **Burggraben** (Seed 1, 7 Hindernisse, Spannen 60 s, größte Abweichung 1,9 Pp ohne und **2,75 Pp mit Laufanteil**, Speed +2,7 und Determination −2,5): O11 Band, O01 Fegearm, O09 Dornen, O03 Gabelung, O07 Torwächter, O02 Kanone, O04 Mauer. Beginnt mit Aushalten, endet an der Mauer.
- **Nebelmoor** (Seed 2, 7 Hindernisse, Spannen 57 s, größte Abweichung 3,1 Pp ohne und **3,75 Pp mit Laufanteil**, also knapp über der Grenze 3,5: der Generator würde sie verwerfen; zeigt, dass die Regel greift. Als Beispiel für den Bau durch eine passende Kombination ersetzen oder Profile feinjustieren): O10 Balken, O05 Schlamm, O07 Torwächter, O08 Leuchtpfad, O09 Dornen, O06 Rätseltor, O12 Kurbel. Mehr Kopf, kein Takt-Treiber, dafür ein Teamfinale.

Das Mockup zeigt beide mit einer **Beispielrechnung** für vier erfundene Läufer-Typen (Kopf, Kämpfer, Charmeur, Allrounder): je Hindernis wird die Zeit aus Werte-Anteil und Spanne gerechnet, die Linie zeigt den Abstand zum Feld. Die vier Typen sind nach Matrix gleich stark (Stärke 57 bis 59), nur anders verteilt. Auf Burggraben führt die Reihe Kämpfer (Band), Kopf (Fegearm), Kämpfer (Dornen), Kopf (Torwächter) und endet mit dem Charmeur an der Mauer; auf Nebelmoor führen Kämpfer, Charmeur, Kopf, Kämpfer und am Ende der Kopf. Wer an Hindernis 1 schnell ist, verliert also später wieder, genau wie Chris es will. Der Abstand ist klein (Sekunden), weil die Typen gleich stark sind; ein einseitiger Spezialist würde stärker ausschlagen. Das ist **gestellt, nicht gemessen**.

## 6. Spielerzahl: 2 bis 6 je Team

- **Welle = vier Teams mit je zwei Läufern, höchstens acht** gleichzeitig am Kurs (so zeigt es das Varianten-Mockup). Bei k = 2 gibt es eine Welle, bei k = 6 drei (Slots 1 bis 2, 3 bis 4, 5 bis 6). Die Wellen laufen nacheinander. Bei ungeradem k hat die letzte Welle nur einen Läufer je Team, vier gesamt.
- **Dauer (Vorschlag, nicht gemessen):** ein Läufer braucht etwa 70 bis 80 s auf der Strecke (Wege plus Spannen). k = 6 gibt drei Wellen, also grob 3:30 bis 4:00 bei natürlichem Tempo, im Ziel 3 bis 5 Minuten. Zu kurz heißt mehr Hindernisse, zu lang kürzere Wege, nie Zeitlupe.
- **Kein Muss zu zweit:** Räuberleiter, Torwächter-Bluff, Rätsel-Zuflüstern, Kurbel und Band-Ziehen brauchen einen Helfer **in Nähe**, der auch ein Läufer eines anderen Teams sein darf (Gunst und Beziehung entscheiden die KI). Ist keiner da (letzte Welle, ungerades k), gilt der **Rückfall**: allein lösen, langsamer. Der Rückfall ist für alle vier Teams gleich, die Wellen sind für alle gleich groß, also fair.
- **Ergebnis:** Rang je Welle (Punkte 2-1-0-0, bei 5 oder 6 Slots 3 für Rang 1, wie heute), Zielband misst die Zeit, Fotofinish entscheidet knappe Plätze. Wie die Teamwertung aus den Läuferplätzen kommt, bleibt wie im Takeshi-Stand und wird im Bau nachgeführt.

### 6.1 Arena: groß genug für mehrere Hindernisse (Chris 15.12.)

Die Welt trägt die ganze Strecke als **zusammenhängende Iso-Welt, größer als der Schirm**, Regie-Kamera folgt der Führung (wie die großen Zeitfahr-Strecken und `strecken-abschnitte`). Vorschlag, ungemessen:
- **Hindernisfeld** je Station etwa 18 × 14 m, damit acht Läufer, ein Helfer und die Gegenspieler nebeneinander Platz haben (Rempler brauchen echte Nähe, kein Gedränge ohne Platz).
- **Wege** dazwischen 8 bis 12 m (der Laufanteil, Abschnitt 5.1), gemalt, kein Gitter-Look.
- Bei 7 Stationen ergibt das etwa 200 bis 250 m Kurs, als Zickzack oder Bogen in die Welt gelegt, nicht als gerade Linie.
- **Totale zeigt mindestens zwei bis drei Stationen** gleichzeitig (Fotofinish und Führungswechsel sichtbar), Naheinstellung hält auf der gerechneten Aktion.
- Start- und Zielbereich eigene Felder (Wellenboxen, Tribüne, Zielband).
- Die Bauweise folgt dem Streckenbaukasten: eine Station ist ein Zonen-Baustein, die Strecke setzt sie aus dem Seed zusammen.

## 7. Kontakt-Check (Spiel-Bibel, neun Fragen)

| # | Frage | Pool |
|---|---|---|
| 1 | Bild = Wertung | ja: jede gerechnete Aktion hat Akteur und Ziel im Bild |
| 2 | Kontakt/Dreck passend zur Sportart | ja: Schubsen, Leiter umstoßen, Seil kappen, Kurbler treten, Scheibe zurückdrehen |
| 3 | Rollen sichtbar | nicht anwendbar (kein Teamkampf), Helfer und Kurbler sind sichtbare Rollen |
| 4 | Persönlichkeit sichtbar | ja: Dornen oder Umweg, Bluff oder Warten, Brücke oder Türen |
| 5 | Dreck mit Folgen | ja: Gelb für Leiter umstoßen, Seil kappen, Kurbler treten |
| 6 | Spannung | ja: Kanone auf den Ersten, Mauer als Finale, Fotofinish |
| 7 | Dauer 3 bis 5 Minuten, keine Zeitlupe | Vorschlag Abschnitt 6, noch ungemessen; größere Arena (6.1) verlängert die Wege, im Bau gegen die Dauer prüfen |
| 8 | Mindestens zwei Varianten, Team und Solo | Streckenwahl durch Seed, Wellen je Team, Solo über Läufer-Platz |
| 9 | Mehrere Wege zum Erfolg | ja: jede Station hat Haupt- und Nebenweg (Brücke, Türen, Schlamm; Leiter, Seil, allein) |

## 8. Was es bräuchte (Preisschild, grob)

- **Stufe 1 ohne neue Animation.** Requisiten (PixelLab-Iso, freigestellt): Fegearm, Kanone, Brücke, Türenwand, Wegweiser, Mauer, Seil, Schlammgrube, Rätseltor mit Scheiben, Wächter (vorhandene Figur), Leuchtplatten, Dornenhecke, Balken mit Gegengewicht, Förderband, Fallgitter mit Kurbel, Start- und Zielbogen. Viele lassen sich aus Bausteinen kombinieren, **eine Probe zuerst** (Probe-vor-Masse-Regel), jetzt keine Bestellung.
- **Wertungsregel braucht Stempel** (z. B. `takeshiPool`), Rückweg `OLY_TAKESHI_POOL=alt`, Fingerabdruck neu schreiben, Messung rho (hart 0,75, Ziel über 0,80), Pp ≤ 25, Spieldauer, nur nach Chris' Ja.
- **Bauvorschlag in Scheiben:** (1) Strecken-Generator und Karteiblatt (Daten, ohne Bild), (2) die drei Bestands-Stationen Mauer, Gabelung, Takt (aus #2311), (3) die Wille-Familie (Schlamm, Dornen, Band, nur Zeit und Nähe), (4) Rätseltor und Leuchtpfad, (5) Torwächter, Balken, Kurbel, (6) Vorschau vor der Aufstellung.

### 8.1 Starker Asset-Pool, wenige Animationen (Chris 15.12.)

Ziel: der Pool lässt sich mit **wenigen wiederverwendbaren Bausteinen** ausbauen, und die Interaktion wirkt über **Requisiten-Bewegung statt neuer Figurenbilder**.

- **Gemeinsame Bausteine (Vorschlag, etwa 14):** Pfosten, Torbalken, Balken (lang), Steinwand und Zinne, Plattenfeld (aus Einzelplatten, Zustand aus/leuchtet), Gitter (Stäbe), Seil, Kurbel mit Plattform, Band mit Rollen, Hecke, Schlammfeld, Wasserfläche, Banner und Tafel, Zielband. Aus diesen setzen sich alle zwölf Hindernisse und künftige zusammen.
- **Bewegung gehört dem Requisit:** Fegearm dreht sich, Gitter fährt hoch und fällt, Platte leuchtet, Balken kippt, Band läuft, Tür klappt, Seil wird gekappt (zwei Zustandsbilder), Scheibe dreht sich. Das sind Drehungen, Verschiebungen und zwei bis drei Zustandsbilder, keine neuen Figuren-Animationen.
- **Figuren nur aus dem Bestand:** Gehen, Angriff (für Schubsen, Treten, Hieb), Treffer (gefegt, Einschlag, Sturz), Tod nicht gebraucht. Klettern, Kurbeln, Balancieren, Räuberleiter sind Gehen mit Höhe und Ort, die Wirkung trägt das Requisit und der Effekt (Staub, Funken, Spritzer).
- **Wirkung im Bild:** jede gerechnete Aktion hat Akteur, Ziel und Effekt zusammen im Bild (Chris-Regel 13.12.), auch ohne neue Pose: Effekt und Kamera tragen sie.
- **Probe vor Masse:** zuerst ein Hindernis (empfohlen: Mauer, aus #2311) als Probe in PixelLab bestellen, Sichtung, dann die übrigen. Bestellregeln aus `docs/regeln/pixellab.md`, hier **keine Bestellung**.

## 9. Offene Frage an Chris

Wellen, Fehlerregel und Asset-Richtung sind entschieden (Abschnitt 0). Offen ist nur noch:

1. **Vorschau:** Soll der Manager die Strecke mit Profil-Balken vor der Aufstellung sehen (damit er nach Köpfen, Kämpfern oder Charmeuren aufstellt), oder bleibt sie bis zum Start verborgen? Empfehlung: sehen, das gibt der Aufstellung eine Entscheidung (Mehrere Wege zum Erfolg).

Offen am Rand, ohne Frage: Torment als „Schmerz aushalten“ (Dornen, Kurbel) ist meine Lesart des Werts, bitte beim Bau gegen die Attributbeschreibung im Code prüfen.

## 10. Verbrauch

Grobe Selbstschätzung (App-Zahlen liegen erfahrungsgemäß höher): etwa 100 % Sonnet 5.5, keine Subagenten, rund 15 bis 25 Mio. Tokens inklusive Grundlast. Kein Opus, kein Fable.
