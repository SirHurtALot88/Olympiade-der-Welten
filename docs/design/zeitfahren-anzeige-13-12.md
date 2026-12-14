# Zeitfahren: Anzeige mit Zeiten, Rangband und Tabelle (Konzept 13.12.)

Nur Entwurf, kein Spielcode. Von Chris am 13.12. freigegeben (Abschnitt 7). Mockup: `public/mockups/zeitfahren-anzeige-13-12.html` (acht Szenen, `?szene=live|zz|best|duell|knapp|tabelle|letzter|ende`, `?still=1` ohne graue Leiste). Bilder in 1920 unter `docs/design/zeitfahren-anzeige-13-12/`, alle 16 Bilder (1920 und 2560) unter `/mnt/project-files/zeitfahren-anzeige/`.

Baut auf dem Arena-HUD „Spielerlebnis“ auf (`ArenaHudErlebnis.tsx`, #1779). Kopf, Team-Spalten, Karten, Einblender, Regie-Feld, Karte, Streckenleiste und Impact-Leiste bleiben, wo sie sind. Im Zeitfahren zeigen sie nur etwas anderes.

## 1. Was Chris bemängelt (13.12.)

„Oben sieht man, wer in Prozent wie gut performt. Aber wer welche Zeit hatte und wie die sich gegen andere rankt, daraus werde ich nicht schlau. […] Ich weiß gar nicht, wo die Punkte herkommen. […] Da müsste stehen: der Abstand zum Nächsten. Ich vermisse so richtig mal eine Tabelle.“ Dazu die Kamera: Sie soll zeigen, wer gerade gewinnt, statt nur auf Impact-Momente zu springen.

## 2. Wie heute wirklich gerechnet wird

Gelesen in `arena-engine/60-01-bahn-zeit-hud.js` (`bahnRangliste`, `bahnTeamstand`), `62-03-zeitfahren-art.js`, `64-06-zeitfahren-schritt.js`, `lib/resolve/ergebnis-skala.ts`, `lib/resolve/drei-punkte.ts`.

1. **Zeit.** Jeder fährt für sich, gestaffelter Start im Wechsel der Teams. Gezählt wird die eigene Fahrzeit (`bahnZeit`), nicht die Rennuhr.
2. **Platz.** Alle zwölf Fahrer beider Teams in einer Reihe nach Zeit.
3. **Punkte je Fahrer.** Platz 1 bekommt 12, Platz 12 bekommt 1. Vier Fünftel der Punkte kommen stur aus dem Platz, ein Fünftel aus dem Zeitabstand im Feld (`marginAnteil: 0,20`). Wer dicht am Vordermann bleibt, verliert deshalb weniger als einen ganzen Punkt, wer weit zurückliegt, mehr. Daher die krummen Zahlen wie 10,3. Mit der Regel „Bahn-Kontakt“ kommt beim Helfer ein kleiner Support-Zuschlag dazu.
4. **Team-Score.** Summe der Punkte der sechs Fahrer, auf eine Nachkommastelle. Gleiche Zahl heißt Unentschieden. (Im Wertungsmodus „Solo-Duelle“ zählen stattdessen die gewonnenen Paarungen Bester gegen Bester usw.)
5. **Ergebnis.** Die Ergebnisskala macht aus dem Team-Score ein Ergebnis von 0 bis 10 je Seite, zum Beispiel 5 : 6.
6. **Liga.** Sieg in einer Disziplin mit sechs Plätzen: 3 Punkte (Regel `dreiPunkte`, im laufenden Spielstand ab der nächsten Saison).

Die Wertung ist also in Ordnung und abgenommen. Sie wird nur nicht gezeigt. Vier Fundstellen:

| Was heute steht | Warum man es nicht versteht |
|---|---|
| Balken unter dem Stand mit „Runo 26 %“ | Das ist der Anteil am Impact des Teams, nicht an den Punkten, die oben stehen. |
| Karte „3. · 1:19,4 · trägt 26 %“ | Zeit ohne Abstand zum Vordermann, dazu wieder der Impact-Anteil. Karten sind nach Impact sortiert, nicht nach Platz. |
| Fahrender steht auf „7.“ mit „+0,0 s Hot Seat“ | Solange jemand fährt, sortiert `bahnRangliste` ihn hinter alle, die schon im Ziel sind. Der Zwischenstand zeigt deshalb vor allem die Startreihenfolge. |
| Kamera und Einblender | Die Auto-Regie folgt der Startnummer oder einem Fahrer bis 3 % am Hot Seat. Der einzige Einblender ist „On Fire“ (Impact gegen Erwartung). |

## 3. Der Entwurf

### 3.1 Rangband unter dem Stand (ersetzt im Zeitfahren die Impact-Balken)

![Rennen läuft](zeitfahren-anzeige-13-12/1-live-1920.jpg)

Zwölf Felder von Platz 1 (links) bis Platz 12 (rechts), jedes in der Farbe seines Teams. Im Feld: Platz, Name, Zeit, Rückstand auf den Ersten, Punkte. Auf der Naht zwischen zwei Feldern steht der **Abstand zum Vordermann**. Unter einer halben Sekunde wird die Marke gelb.

- Volles Feld: im Ziel, die Zeit steht.
- Gestreiftes Feld mit „~“: fährt noch, die Zeit ist hochgerechnet. Der Strich unten zeigt, wie weit er ist.
- Gestricheltes Feld: wartet auf der Rampe oder ist gerade gestartet.

Darüber ein Satz: „Jeder Platz bringt Punkte: Platz 1 = 12 … Platz 12 = 1. Die Summe der sechs Fahrer ist der Team-Score.“ Die Punkte in den orangen Feldern ergeben zusammen die orange Zahl oben, die in den blauen die blaue. Damit sieht man ohne Erklärung, woher der Stand kommt.

**Live-Platz ehrlich:** Ein Fahrender steht dort, wo er nach jetzigem Tempo landet, also zwischen denen, die schon im Ziel sind. Die Hochrechnung zählt erst ab Messpunkt 1 (40 % der Strecke), vorher gibt es nichts Belastbares. Wer noch keine Zeit hat, teilt sich die übrigen Plätze, damit kein Team nur deshalb vorn liegt, weil mehr seiner Fahrer schon unterwegs sind.

### 3.2 Team-Spalten: Karten nach Platz

Die Karten bleiben, die Reihenfolge wechselt im Zeitfahren von „nach Impact“ auf **„nach Platz“** (Schalter im Spaltenkopf, Impact bleibt wählbar). Groß steht die Zeit, darunter klein der Impact (grün über, rot unter Erwartung, wie bisher). Die Zeile unter dem Namen sagt den Abstand zum Vordermann mit Namen: „+0,6 s auf Johanna“. „On Fire“ und „Läuft nicht“ bleiben als Marke.

Die Karte des Fahrers, dem die Kamera folgt, ist groß und zeigt seine drei Messungen: Messpunkt 1, Messpunkt 2, Ziel, jeweils mit Abstand zur besten Zeit an dieser Stelle (grün vorn, rot hinten).

### 3.3 Messpunkte auf der Streckenleiste

Die Leiste unten trägt an Messpunkt 1 (40 %), Messpunkt 2 (76 %) und im Ziel die beste Zeit und wer sie hält. Die Fahrer wandern als Punkte in Teamfarbe darüber. Rechts unten stehen Bestzeit, nächster Start und das **engste Duell** („Rahel +0,6 s auf Johanna“).

### 3.4 Einblender für Rennmomente

Rennmomente gehen im Zeitfahren vor „On Fire“. „On Fire“ bleibt als Marke an der Karte und kommt als Einblender nur noch, wenn gerade kein Rennmoment ansteht.

| Moment | Auslöser | Bild |
|---|---|---|
| Zwischenzeit | Fahrer überquert einen Messpunkt und liegt dort höchstens 3 % von der besten Zeit weg | `2-zz-1920.jpg`: Zeit, Abstand, Platz an diesem Messpunkt, die ersten drei dort |
| Neue Bestzeit | Zieleinlauf auf Platz 1 | `3-best-1920.jpg`: Zeit, Vorsprung, Punkte fürs Team, das Feld im Rangband pulsiert |
| Knapp | Zieleinlauf weniger als 0,5 s hinter dem Vordermann | `5-knapp-1920.jpg`: Abstand, Platz, wie es am Messpunkt 2 stand |
| Entscheidung | nur noch ein Fahrer offen | `7-letzter-1920.jpg`: „Camille braucht 1:10,8 oder schneller, dann gewinnt Stronghold“ |
| Sieg steht fest | der Rückstand ist rechnerisch nicht mehr aufzuholen | gleicher Einblender, Text „… ist nicht mehr einzuholen“ |

![Neue Bestzeit](zeitfahren-anzeige-13-12/3-best-1920.jpg)

### 3.5 Duell gegen die Uhr

![Duell gegen die Uhr](zeitfahren-anzeige-13-12/4-duell-1920.jpg)

Im Zeitfahren ist der Gegner oft nicht im Bild. Wenn es im Zieleinlauf um etwas geht, zeigt ein Balken unten in der Mitte, ob der Fahrende vor oder hinter der Zeit liegt, um die es geht (Bestzeit oder „Zeit für den Teamsieg“). Auf der Streckenleiste fährt diese Zeit als gestrichelter Ring mit („Geist“).

### 3.6 Gesamttabelle und Endstand

![Gesamttabelle](zeitfahren-anzeige-13-12/6-tabelle-1920.jpg)

Mit **Tab** jederzeit über dem Bild (der Platz, den die Leistungstafel heute schon nutzt): Platz, Fahrer, Team, Startnummer, Messpunkt 1, Messpunkt 2, Zeit, Abstand zum Ersten, Abstand zum Vordermann, Punkte, Impact. Darunter je Team die Rechnung: „Death Peaches 40,6 = 12,0 + 10,3 + 8,0 + 6,2 + 3,1 + 1,0“. Die Regie blendet dieselbe Tabelle in ruhigen Phasen von selbst kurz ein (Regel 7 unten).

![Endstand](zeitfahren-anzeige-13-12/8-ende-1920.jpg)

Am Ende steht über der Tabelle die Kette in sechs Feldern: Zeit, Platz, Punkte, Team-Score, Ergebnis, Liga-Punkte. Die Tabelle gehört als Disziplin-Teil in den freigegebenen Spielende-Bildschirm.

## 4. Regeln für die Regie-Kamera

Die Regie fragt in jedem Moment von oben nach unten und nimmt die erste Regel, die zutrifft. Das Regie-Feld nennt Einstellung und Grund („Zieleinlauf · es geht um Platz 1“).

1. **Sichtbare Aktion** (Tackle, Sturz, Hilfe): sofort schneiden, beide im Bild, 2,6 bis 3,2 Sekunden halten. Bleibt wie gebaut (#2207).
2. **Entscheidung:** Ist nur noch ein Fahrer offen oder kann der Fahrer im Ziel die Führung der Teams drehen, bleibt die Kamera ab 85 % der Strecke bei ihm bis ins Ziel.
3. **Zieleinlauf um einen Platz:** Liegt die Hochrechnung eines Fahrers höchstens 1,0 s von Platz 1 bis 3 weg, ist die Kamera ab 85 % bei ihm. Dazu der Balken „gegen die Uhr“.
4. **Messpunkt-Moment:** Zwei Sekunden vor Messpunkt 1 oder 2, wenn der Fahrer am letzten Messpunkt höchstens 3 % von der besten Zeit weg war.
5. **Enges Duell auf der Strecke:** Zwei Fahrer sind in Rechnung und Bild direkt beieinander (Einholen, Überholen). Zweier-Einstellung, beide im Bild.
6. **Bester auf der Strecke:** Sonst folgt die Kamera dem Fahrenden mit dem besten Live-Platz, nicht mehr der Startnummer.
7. **Ruhige Phase:** Trifft 20 Sekunden lang nur Regel 6 zu, zeigt die Regie die Gesamttabelle für etwa 6 Sekunden (höchstens dreimal je Rennen) oder die Totale mit dem nächsten Start.

Dazu drei feste Grenzen: mindestens 4 Sekunden auf einer Einstellung (außer Regel 1), kein Schnitt weg von einem laufenden Halt oder Zieleinlauf, keine Zeitlupe. „On Fire“ löst keinen Kameraschnitt mehr aus. Ein Klick auf einen Fahrer oder die Karte übernimmt wie heute, ein Klick ins Leere gibt an die Regie zurück.

## 5. Gezeigt = gebucht

- Am Ende liest alles dieselbe Funktion wie die Buchung: Zeiten aus `bahnZeit`, Plätze und Punkte aus `bahnRangliste`, Team-Score aus `bahnTeamstand`, Ergebnis aus `berechneDuellErgebnisE1`, Liga-Punkte aus `siegPunkteFuer`. Rangband, Tabelle und Kette zeigen genau diese Zahlen.
- Unterwegs ist der Stand eine Hochrechnung und so beschriftet („Zwischenstand“, „~“, kursiv). Der Live-Platz der Fahrenden wird in der Anzeige gerechnet (Lesesonde `hudErlebnis()`), **nicht** in `bahnRangliste`. Die Wertungsfunktion bleibt unangetastet, der Fingerabdruck bewegt sich nicht.
- Wächter für den Bau: Sind alle im Ziel, müssen Reihenfolge und Punkte des Rangbands mit `bahnRangliste` übereinstimmen und die Summe je Farbe mit dem Stand oben.
- Im Wertungsmodus „Solo-Duelle“ bleibt das Rangband, der Erklärsatz wechselt („Bester gegen Besten, Zweiter gegen Zweiten …“) und die Paarungen werden im Band verbunden. Im Pod-Format (vier Teams) bleibt die bestehende Pod-Anzeige, das Rangband bekommt vier Farben.

## 6. Bau in drei kleinen Scheiben (je ein Sonnet-Thread, nur Anzeige)

1. Sonde um Live-Platz, Abstände und Messpunkt-Bestzeiten erweitern, Rangband und Karten „nach Platz“, Streckenleiste. Fingerabdruck prüfen, Abgleich gegen `1-live`.
2. Einblender (Zwischenzeit, Bestzeit, Knapp, Entscheidung), Balken „gegen die Uhr“, Gesamttabelle auf Tab, Endstand mit Kette. Kommentar-Abspieler (70-02) an dieselben Ereignisse hängen.
3. Regie-Regeln 2 bis 7 in `61-09` und `60-01` (J2-Regie ersetzen), mit Aufnahme je Regel. Abstände prüfen, nicht nur, ob etwas im Bild ist.

Was für das Zeitfahren gilt, gilt danach für Spurt, Climbing und Takeshi (gleiche Rangpunkte, dort ohne Messpunkte). Die Staffel hat eine andere Wertung und braucht einen eigenen Blick.

### Stand Scheibe 1 (14.12., gebaut)

Rangband (12 Felder, Zeit, Rückstand, Punkte, Abstand auf der Naht), Karten nach Platz (Schalter „nach Platz / Impact“, Zeit groß, Impact klein, „+0,6 s auf Johanna“), drei Messungen auf der Fokuskarte und die Bestzeit je Messpunkt und im Ziel auf der Streckenleiste. Gerechnet in `zfAnzeigeStand` und `zfMessBeste` (`arena-engine/64-06`), gelesen über `hudErlebnis().zf`, gezeichnet in `ArenaHudErlebnis.tsx` (`ZfRangband`, `ZfMessungen`). `bahnRangliste` und die Wertung sind unberührt, Fingerabdruck 651201f3ecfb gleich. Wächter: `tests/zeitfahren-rangband.test.ts` (mitten im Rennen stimmig, am Ende Band = bahnRangliste).

Abweichungen vom Mockup: Die Hochrechnung der Fahrenden nimmt den Zeitverlauf der schon Fertigen (stille Messpunkte alle 10 %) statt des Mitteltempos, weil Anstiege sonst 0:48 statt 1:05 ergaben. Der Stand oben (Ein-Mass-Modus) zeigt während des Rennens die Summe der Bandfelder statt der Startreihenfolge. Der alte „On Fire“-Einblender sitzt im Zeitfahren tiefer unter dem Band. „Engstes Duell“ unten rechts, Einblender, Tabelle und Kamera folgen in den Scheiben 2 und 3.

## 7. Entschieden (Chris, 13.12., über den Koordinator weitergegeben)

Chris übernimmt alle drei Empfehlungen. Der Bau ist damit freigegeben und läuft in frischen Threads (Abschnitt 6).

1. **Die Wertung bleibt, wie sie ist** (Punkte nach Platz, ein Fünftel nach Zeitabstand). Sie wird nur endlich verständlich gezeigt. Keine reine Zeit-Summe, kein Umbau der Wertung.
2. **Die Bestzeit läuft im Zieleinlauf als durchscheinende Figur („Geist“) auf der Strecke mit**, nur auf dem letzten Viertel und nur, wenn es um einen Platz oder den Teamsieg geht. Es ist dieselbe Figur durchscheinend gezeichnet, keine neue PixelLab-Bestellung. Der Geist ist reine Anzeige: Er löst keine Begegnung, kein Tackle und keinen Windschatten aus. Im Mockup ist er nur auf der Streckenleiste zu sehen.
3. **Die Regie blendet die Gesamttabelle in ruhigen Phasen von selbst kurz ein** (Regel 7: höchstens dreimal je Rennen, nie über einem Zieleinlauf oder Halt), zusätzlich bleibt sie jederzeit auf Tab.

## 8. Nicht in diesem Entwurf

Die falschen Blickrichtungen der Figuren (läuft nach oben, schaut nach rechts) aus derselben Nachricht sind ein Zeichenfehler der Iso-Welt und gehören in einen eigenen Thread. Das Hintergrundbild des Mockups stammt aus `hoellenschlund-iso-13-12.html` (Fassung D) und dient nur als Kulisse. Die sechs Figuren dort laufen ihr eigenes Rennen und passen nicht zum Beispielrennen der Anzeige.

ECHT im Mockup: die Punkte-Formel, die Messpunkte bei 40 % und 76 %, Namen, Portraits, Wappen. BEISPIEL: alle Zeiten, der Rennverlauf, Impact, das Ergebnis 5 : 6. Keine PixelLab-Generation.

## 9. Gebaut (14.12., Scheiben 2 und 3 in einem PR)

Nur Anzeige, Fingerabdruck der Wertung unverändert. Der PR enthält auch Scheibe 1 (Rangband, vorher PR #2233).

- **Regie** `zfRegieWahl` in `arena-engine/64-06` (Zustand in modulweitem `zfRegZ`, nicht an den Läufern). Regeln: 1 Kontakt-Halt (wie bisher), 2 Entscheidung (ein Fahrer offen ab 85 % oder höchstens zwei offene bei höchstens 3 Punkten Teamabstand), 3 Zieleinlauf um einen Platz (Hochrechnung höchstens 1,0 s zu Platz 1 bis 3, genug Fertige), 4 Messpunkt-Moment, 5 enges Duell (höchstens 8 m in der Rechnung und höchstens 4 Bild-Einheiten, Zweier-Einstellung), 6 bester Live-Platz. Mindestens 4 Zuschauersekunden je Einstellung; Regel 2 und 3 halten den Fahrer bis ins Ziel. Die Kamera liest den Grund aus `zfRegZ.grund` (`61-09`).
- **Einblender** Zwischenzeit (nur die ersten drei am Messpunkt, höchstens 3 % hinter der Bestzeit), Bestzeit, Knapp (unter 0,5 s hinter dem Vordermann), Entscheidung („Sieg steht fest“ / letzter offener Fahrer). Einer zugleich, eine Warteschlange von eins mit Verfallszeit. Die Entscheidungsrechnung (`zfEntscheidungsRechnung`, 300 Zeitpunkte) nimmt Platzpunkte und Zeitabstand, ohne Teamhilfe-Zuschlag.
- **Gesamttabelle** auf Tab (Blatt „Leistung“) und von selbst in ruhigen Phasen: aufsummierte ruhige Zeit (mindestens 20 Zuschauersekunden, pausiert bei Duell, Halt und Zieleinlauf), 6 s sichtbar, höchstens dreimal, nie zusammen mit einem Einblender. In der Praxis kommt sie etwa einmal je Rennen. Sortierbar, Teamformel „Name 40,6 = 12,0 + …“, Erklärsatz.
- **Geist** `zfIsoGeistFigur` (`61-09`): dieselbe Figur mit 46 % Deckkraft an `bahnGeistPosition`, nur im letzten Viertel, nur wenn der Ausgang offen ist, ohne Begegnung, keine PixelLab-Bestellung. Dazu der Balken „Gegen die Uhr“.
- **Endstand** im Spielende-Fenster als Reiter „Zeiten“ mit der Kette Zeit → Platz → Punkte → Team-Score → Ergebnis → Liga.
- UI: `ArenaHudZeitfahren.tsx` (neu), Anbindung in `ArenaHudErlebnis.tsx` und `ArenaSpielende.tsx`, CSS am Ende von `arena-hud-erlebnis.css`. Wächter `tests/zeitfahren-regie.test.ts` (Chromium, ein Rennen mit 4×).
- **Nicht gebaut:** Anschluss der Einblender an den Kommentar-Abspieler (`70-02`); Kameraschnitte laufen weiter über `zfIsoKameraUpdate`. Bilder: `/mnt/project-files/zeitfahren-anzeige-2/`.
