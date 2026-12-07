# Sponsoren mit Sternen: Konzept (07.12.)

Stand: **Vorschlag, nichts gebaut.** Mockup `public/mockups/sponsoren-sterne-07-12.html` (Ansichten `?ansicht=angebote|vertrag|saison`), Aufnahmen
`docs/design/sponsoren-sterne-07-12/`, Rechenskript `scripts/sponsor-vertragsarten-tabelle.mjs`. Gebaut wird erst nach Chris' „bau das“.

## 1. Anlass (Chris, 07.12., wörtlich)

1. „die grafiken sehen richtig scheiße aus! und alle sponsoren bieten genau das gleiche - es ist ja gut wenn es 3 verschiedene möglichkeiten gibt aber nicht jede sollte bei jedem sponsor verfügbar sein und sponsoren sollten sich unterscheiden dass es 5 star sponsoren gibt und 1 star sponsoren dafür hatten wir ja sowas wie marketing etc mit drin!“
2. „und es wird nicht klar was die ziele genau sind, also WAS muss man genau tun wie nimmt man einfluss und wo kann man das tracken muss klar sein!“
3. „fest gibt zb fast 10 mio mehr wenn ich letzter werde im vergleich zu prämie, aber prämie nur 1 mio mehr wenn ich besser bin (von platz 2 ausgehend) da bin ich mit dem ganzen balancing noch nicht so zufrieden bitte überlegen und anpassen“
4. „und die farben der sponsoren müssen klar sein und sich auswirken und gehen auf die philosophie des teams als ratings + GM anpassung und nicht den rang in S1 - weil der ist ja ohne picks nicht vorhanden. danach müsste es ein mix aus rating und aktuellem kader sein. Genauso können sponsoren dann auch auf die marketing werte der spieler reagieren etc.“

## 2. Befund: warum es heute so aussieht (Code gelesen)

| Beschwerde | Ursache im Code |
|---|---|
| Drei Marken, identische Zahlen (66,0 C, ±1,24 C je Rang, Ziel ±4 C) | Der Grundbetrag hängt nur am Team, nicht an der Marke (`berechneTopf`). Die Marke wirkt allein über die Passung 0,95 bis 1,05, und die besteht aus der Beliebtheit des Kaders (für alle drei Angebote gleich) und der Treue zur Marke (in Saison 1 überall 0). Hebel und Zieleinsatz hängen nur an der Vertragsart (`VERTRAGSARTEN`: 0,5 / 1 / 1,5 und 0 / 4 / 8 C), und jede Marke bietet alle drei Arten. Einziger Unterschied ist die Zielachse. |
| Vor dem Draft alle gleich, „Kaderrang 8“ in allen vier Farben | `berechneErwartungsraenge` gibt ohne Kader jedem Team die Liga-Mitte (8,5), ausdrücklich „kein Zufallsgefälle“. `farbStaerkeRang` rechnet die Top-6-Eignung eines leeren Kaders, also überall 0, die Seite zeigt einen Platzhalter. Die Philosophie des Teams (`TeamIdentity.pow/spe/men/soc`, vom GM über `applyGeneralManagerIdentityEffect` verschoben) wird nur als Gleichstandsregel der KI benutzt. |
| „Solidität“, „Entwicklung“: Formel statt Aufgabe | Die Karte zeigt `Zielachse · <Label>` und die Abrechnungsformel `Einsatz × (2 × Erfüllung − 1)`. Der verständliche Satz existiert (`erklaerung` in `lib/sponsor/sponsor-v4-axes.ts`), wird auf der neuen Seite aber nicht gezeigt, ebenso wenig Stand, Ziel und Fortschritt (`evaluateSponsorV4Axis` liefert `metric`, `target`, `fraction`). |
| Fest gegen Prämie: viel Risiko, kaum Chance | Der Leistungsteil ist linear je Platz um den Erwartungsrang: `F × p_L × sigma × Hebel × (E − Rang)`. Wer auf Rang 2 erwartet wird, kann einen Platz gewinnen und vierzehn verlieren. Dazu fällt jedes Team im Mittel zur Tabellenmitte zurück (`erwarteterEndrang`, Steigung 0,7): für Favoriten ist Prämie auch im **Erwartungswert** schlechter als Fest (Liga 1, Erwartungsrang 2: 68,7 gegen 74,7 C), für Kellerteams umgekehrt (63,4 gegen 57,3 C). Es gibt also für kein Team eine echte Wahl; die KI-Regel `kiVertragsart` bildet genau das ab (oben Fest, unten Prämie). |
| Marketing soll mitspielen | Tut es heute schon, nur unsichtbar: `kaderBeliebtheit` liest das Werbegeld aller Spieler aus `marketingTeamUebersicht` und speist damit die Passung. Die Regel „Marketing wirkt nie auf den Sponsor“ ist im Code also bereits aufgeweicht. |

Chris' Zahlen nachgerechnet (`node scripts/sponsor-vertragsarten-tabelle.mjs --liga 2 --saison1`, Erwartungsrang 2): Prämie gegen Fest im besten Fall **+1,3 C**, im schlechtesten **−17,5 C**. Das ist seine Beobachtung „1 Mio mehr, fast 10 Mio weniger“.

## 3. Sterne: Sponsor-Profile 1 bis 5

### 3.1 Was ein Stern ist

Jede der 200 Dachmarken (`lib/sponsor/sponsor-brand-parents.ts`) bekommt **fest** drei Eigenschaften. Nichts davon wird gewürfelt.

- **Sterne 1 bis 5** (Größe und Anspruch der Marke).
- **Hausfarbe** POW, SPE, MEN oder SOC (aus der Branche: Stahl, Energie, Handwerk = POW; Logistik, Auto, Luftfahrt, Sportartikel = SPE; Technik, Finanzen, Pharma = MEN; Medien, Telekom, Handel, Genuss = SOC).
- **Blick**: worauf die Marke besonders achtet (Erfolg, Werbewert, Entwicklung, Solidität, Treue). Der Blick bestimmt, wem sie ein Angebot macht und welches Ziel sie stellt.

| | 1 Stern Lokal | 2 Regional | 3 National | 4 Premium | 5 Weltmarke |
|---|---|---|---|---|---|
| Grundbetrag (Sternfaktor) | −6 % | −3 % | ±0 | +3 % | +6 % |
| Fest | ja | ja | ja* | nein | nein |
| Leistung | nein | ja | ja | ja | ja |
| Prämie | nein | nein | ja* | ja | ja |
| Ziel-Bonus bis | kein Ziel | 4 C | 6 C | 8 C | 10 C |
| Laufzeit | 1 bis 3 | 1 bis 3 | 1 bis 3 | 2 bis 3 | 2 bis 3 |
| Treuebonus 2. / 3. Jahr | +1,5 / +3 C | +1 / +2 C | +1 / +2 C | +0,5 / +1 C | keiner |
| Sponsorentermine je Saison | 0 | 1 | 1 | 2 | 2 |
| Anteil der 200 Marken | 50 | 50 | 50 | 30 | 20 |

\* Nationale Marken bieten Leistung und dazu je nach Blick **entweder** Fest (Solidität, Treue) **oder** Prämie (Erfolg, Werbewert).

So sehen drei Karten sofort verschieden aus: Die kleine Marke ist ein sicherer Betrag ohne Auflagen und belohnt Treue. Die Weltmarke zahlt mehr, will aber Leistung sehen, bindet länger, stellt ein größeres Ziel und zwei Termine.

### 3.2 Woran hängt, welche Sterne anklopfen: der Sponsor-Ruf

Ein Wert 0 bis 100 je Team, gerechnet an einer Stelle, auf der Seite zerlegt gezeigt.

| Baustein | Saison 1 vor dem Draft | ab Saison 2 | Quelle |
|---|---|---|---|
| Beliebtheit (Philosophie + GM) | 70 % | 20 % | `TeamIdentity.popularity` nach GM-Wirkung |
| Ambition (Philosophie + GM) | 30 % | – | `TeamIdentity.ambition` |
| Erfolg der Vorsaison | – | 30 % | Endrang über beide Ligen, Titel, Medaillen |
| Werbewert des Kaders | – | 25 % | Werbegeld der Spieler (`marketingTeamUebersicht`), dieselbe Zahl wie die Marketing-Seite |
| Ruhm der Vorsaison | – | 15 % | `ruhmTage` |
| Verlässlichkeit | – | 10 % | erfüllte Sponsorziele, zugesagte Termine, Treue zur Marke |

- **Saison 1 hängt an nichts, was es noch nicht gibt.** Kein Erwartungsrang (der ist vor dem Draft für alle 8,5), kein Kader. Nur die Philosophie des Teams samt GM-Anpassung. Beispiel Black Panthers: Beliebtheit 8,5, Ambition 8,0 → Ruf 84.
- **Ruf-Stufe 1 bis 5 nach dem Platz in der eigenen Liga** (16 Teams: 2 / 3 / 6 / 3 / 2). Damit ist die Verteilung der Sterne über die Liga jede Saison gleich und der Topf planbar.
- **Drei Angebote je Team:** ein sicheres (höchstens Stufe − 1), eines auf der eigenen Stufe, ein Griff nach oben (Stufe + 1, höchstens 5). Das obere kommt nur von einer Marke, deren Blick zur stärksten Seite des Teams passt (Medienmarke bei hohem Werbewert, Sportmarke bei Erfolg, Bank bei hohem Finanzwert). Die drei Angebote haben nach Möglichkeit drei verschiedene Hausfarben.
- **Marketing wirkt sichtbar:** Wer Spieler mit hohem Werbewert holt und ein Aushängeschild aufbaut, steigt im Ruf (25 %) und bekommt Marken mit dem Blick „Werbewert“, die genau das auch als Ziel stellen.

### 3.3 Der Liga-Topf bleibt, wie er ist

Sterne **verteilen um, sie schaffen kein Geld.**

- Der Sternfaktor tritt an die Stelle der heutigen Passung (0,95 bis 1,05) und wird genau so behandelt: `G_i = x_i × q_i × (Σ x / Σ x q)` je Liga. Die Summe der Grundbeträge einer Liga ist danach auf 0,1 C dieselbe wie heute. Der Rechenweg in `berechneTopf` ist vorhanden, es ändert sich die Eingabe.
- Der Marktgrößen-Term (`markt`, 0,8 C je Beliebtheitspunkt) entfällt: Beliebtheit steckt jetzt im Ruf. Passung plus Marktgröße machen heute an den Rändern rund ±7 C aus, der Sternfaktor ±6 % (rund ±4 C) plus das größere Ziel. Die Spreizung bleibt in derselben Größenordnung, ist aber sichtbar und verdient.
- Die Abnahme „Liga-Wert ±3 % bei Faktor 1,00“ ist davon nicht berührt (Summe gleich). **Neu zu messen** ist die Schere reich gegen arm (Abnahme vom 24.11.: reichstes Viertel höchstens +2 C vor dem ärmsten), weil der Ruf über „Erfolg“ mit der Stärke zusammenhängt; Stellschraube dafür ist die Steigung je Erwartungsrang (`steigungKaderErsatz` 1,8 / 1,6).

## 4. Balancing der drei Vertragsarten

### 4.1 Vorschlag

Bezug ist der Grundbetrag G des Teams bei dieser Marke (Sternfaktor schon drin).

| Art | Was sie zahlt | Erwartung | Schlechtester Fall | Bester Fall |
|---|---|---|---|---|
| **Fest** | 0,98 × G, egal welcher Rang (kein halber Hebel mehr) | 0,98 G | 0,98 G | 0,98 G |
| **Leistung** | Sockel + Platzgeld: 3 % von G je Platz gegen den Zielrang, **höchstens 4 Plätze** rauf oder runter | 1,00 G | rund −12 % | rund +12 % |
| **Prämie** | **Garantie 0,85 × G** plus drei Prämien-Marken (Soll, Überraschung, Sensation) | 1,02 G | −15 %, nie mehr | +35 bis +60 % |

- **Zielrang** = der Rang, den der Sponsor realistisch erwartet: der Erwartungsrang des Vorstands mit dem gemessenen Rückfall zur Mitte (`erwarteterEndrang`). Es bleibt bei **einem Anker** für Vorstand und Sponsor, der Zielrang ist daraus abgeleitet. Favorit auf Erwartungsrang 2 hat Zielrang 4 und damit wieder Platz nach oben.
- **Prämien-Marken** liegen dort, wo das Team sie mit rund 55 %, 27 % und 11 % erreicht. Jede Marke trägt einen festen Teil der Erwartung (8 %, 5 %, 4 % von G); der Betrag ist dieser Teil geteilt durch die Trefferquote. **Seltener heißt mehr Geld.** Am Tabellenrand fallen Marken zusammen: der Favorit hat „Podest“ und „Meister“, und in der Meisterprämie steckt der Anteil von zwei Marken.
- **Gleiche Erwartung, anderes Risiko.** Fest liegt 2 % unter Leistung, Prämie 2 % darüber: der Aufschlag bezahlt das Wagnis. Dazu der Vorschlag in Frage 10: Der Vorstand plant nur mit der Garantie, also gibt Fest im Transferfenster mehr frei.
- **Saison 1:** Die Erwartung trifft schlecht (heute `sigmaSaison1` = 0,5). Im Vorschlag braucht es dafür keinen eigenen Faktor: die Marken werden aus einer breiteren Verteilung gesetzt (Rückfall 0,45 statt 0,7), die Beträge passen sich von selbst an.

### 4.2 Tabelle: heute gegen Vorschlag

`node scripts/sponsor-vertragsarten-tabelle.mjs` (Liga 1, ab Saison 2, mittlerer Grundbetrag 66 C, Sternfaktor 1, Ziel und Farben außen vor). Beträge in C je Saison.

**Erwartungsrang 2** (Grundbetrag 77,7; Zielrang 4; Prämie: Garantie 66,0, Podest +11,6, Meister +32,8)

| Endrang | heute Fest | heute Leistung | heute Prämie | neu Fest | neu Leistung | neu Prämie |
|---|---|---|---|---|---|---|
| 1 | 79,2 | 80,7 | 82,2 | 76,1 | 84,1 | **110,4** |
| 2 | 77,7 | 77,7 | 77,7 | 76,1 | 81,8 | 77,6 |
| 4 | 74,7 | 71,7 | 68,7 | 76,1 | 77,2 | 66,0 |
| 8 | 68,7 | 59,7 | 50,7 | 76,1 | 68,0 | 66,0 |
| 12 | 62,7 | 47,7 | 32,7 | 76,1 | 68,0 | 66,0 |
| 16 | 56,7 | 35,7 | **14,7** | 76,1 | 68,0 | 66,0 |
| Erwartung | 74,7 | 71,7 | 68,7 | 76,1 | 77,7 | 79,2 |
| Prämie gegen Fest | | | +3,0 / **−42,0** | | | **+34,3** / −10,1 |

**Erwartungsrang 8** (Grundbetrag 66,9; Zielrang 8; Prämie: Garantie 56,9, Rang 8 +9,9, Rang 5 +12,6, Podest +22,8)

| Endrang | heute Fest | heute Leistung | heute Prämie | neu Fest | neu Leistung | neu Prämie |
|---|---|---|---|---|---|---|
| 1 | 77,4 | 87,9 | 98,4 | 65,6 | 75,0 | 102,2 |
| 2 | 75,9 | 84,9 | 93,9 | 65,6 | 75,0 | 102,2 |
| 4 | 72,9 | 78,9 | 84,9 | 65,6 | 75,0 | 79,4 |
| 8 | 66,9 | 66,9 | 66,9 | 65,6 | 67,0 | 66,8 |
| 12 | 60,9 | 54,9 | 48,9 | 65,6 | 59,0 | 56,9 |
| 16 | 54,9 | 42,9 | 30,9 | 65,6 | 59,0 | 56,9 |
| Erwartung | 66,7 | 66,5 | 66,3 | 65,6 | 66,9 | 68,3 |
| Prämie gegen Fest | | | +21,0 / −24,0 | | | +36,6 / −8,7 |

**Erwartungsrang 15** (Grundbetrag 54,3; Zielrang 13; Prämie: Garantie 46,2, Rang 14 +7,1, Rang 11 +10,5, Rang 9 +16,6)

| Endrang | heute Fest | heute Leistung | heute Prämie | neu Fest | neu Leistung | neu Prämie |
|---|---|---|---|---|---|---|
| 1 | 75,3 | 96,3 | 117,3 | 53,2 | 61,0 | 80,4 |
| 2 | 73,8 | 93,3 | 112,8 | 53,2 | 61,0 | 80,4 |
| 4 | 70,8 | 87,3 | 103,8 | 53,2 | 61,0 | 80,4 |
| 8 | 64,8 | 75,3 | 85,8 | 53,2 | 61,0 | 80,4 |
| 12 | 58,8 | 63,3 | 67,8 | 53,2 | 56,2 | 53,3 |
| 16 | 52,8 | 51,3 | 49,8 | 53,2 | 49,8 | 46,2 |
| Erwartung | 57,3 | 60,3 | 63,4 | 53,2 | 54,3 | 55,4 |
| Prämie gegen Fest | | | +42,0 / −3,0 | | | +27,2 / −7,0 |

Lesart: Heute kippt die Wahl mit dem Tabellenplatz (oben ist Prämie ein reines Verlustgeschäft, unten ein Geschenk). Im Vorschlag hat **jeder** Erwartungsrang dieselbe Form: ein gedeckeltes Risiko von 7 bis 10 C und eine Chance von 27 bis 37 C.

Alle 16 Ränge: `--alle`; Liga 2: `--liga 2`; Saison 1: `--saison1`; als Daten: `--json`.

### 4.3 Liga-Summe

Die Marken sind so gesetzt, dass die Liga im Mittel genau den Plan auszahlt. In einer einzelnen Saison weicht die Summe ab, weil nicht jedes Team seine Trefferquote trifft. Gemessen im Skript (60.000 Saisons, 16er-Liga, Plan 1.056 C):

| Mischung der Liga | Mittel | Streuung | 5 % bis 95 % | alle genau auf Erwartungsrang |
|---|---|---|---|---|
| alle Prämie | +21,1 C (der Wagniszuschlag) | 25,0 C | −17 bis +65 C | −13,2 C |
| alle Leistung | +0,1 C | 5,7 C | −10 bis +9 C | +4,9 C |
| alle Fest | −21,1 C | 0 | | −21,1 C |
| je ein Drittel | +0,4 C | 27,3 C | −41 bis +48 C | −12,8 C |

- Der Zuschlag der Mischung (Fest 0,98 / Leistung 1,00 / Prämie 1,02) ist am Stichtag bekannt und wird dort wie die Passung auf die Liga-Summe normiert: **Mittel 0**.
- Die Streuung (rund 27 C je Liga, also 2,6 % des Liga-Topfs und unter 1 % des Liga-Werts) läuft in den **Übertrag** des nächsten Topfs, den es schon gibt (`uebertragDeckel` 3 % des Topfs). So bleibt „gezeigt = gebucht“ ohne Ausgleichsterm, und über zwei Saisons ist die Liga neutral. Am Rand der Verteilung (5 % bis 95 %: bis rund ±45 C je Liga) wird der Deckel von 3 % knapp; Vorschlag: Deckel auf 4 % (Frage 5).
- Chris' Abnahme „alle Teams auf Erwartungsrang, Faktor 1,00 → Liga-Wert ±3 %“: die Abweichung liegt bei −13 bis +5 C je Liga, das sind höchstens 0,3 % des Liga-Werts.

### 4.4 Annahmen, die vor dem Bau am echten Spiel zu messen sind

- Verteilung der Endränge um den Erwartungsrang (im Skript: Rauschen 4,85 Plätze, so gewählt, dass der Rückfall zur Mitte die im Code genannte Steigung 0,7 trifft). Messung: zwei Saatstämme, 32 KI-Teams, je Saison Erwartungsrang gegen Endrang.
- Die Quantile springen an einzelnen Rängen (Erwartungsrang 5: Meister mit 8 % und +35,9 C). Für den Bau: Marken aus einer festen, geglätteten Tabelle je Zielrang statt aus dem rohen Quantil, Beträge auf ganze 0,5 C.

## 5. Farben

### 5.1 Was eine Farbe ist und wie sie Geld bringt (Text für die Seite)

| Farbe | Disziplinen |
|---|---|
| POW Power | Mini DM, Breaking, Gewichtheben, Hockey, TDM |
| SPE Speed | Time Trial, Climbing, Fechten, Spurt, Staffel |
| MEN Mental | I Spy, Schach, Takeshi, Tennis, Wettessen |
| SOC Social | Basketball, Battlefield, Eiskunst, Football, Showcase |

Je Liga und Farbe liegen 12 C (Liga 2: 9 C) im Topf. Die Teams, die diese Farbe im Vertrag haben, teilen ihn am Saisonende nach ihren **Farbpunkten** (Punkte aus den fünf Disziplinen der Farbe): 40 / 25 / 15 / 10 / 5 / 5 %. Das ist die heutige Regel (`verteileFarbTopf`), sie wird nur endlich erklärt und mit Betrag gezeigt („Platz 2 von 7: 3,0 C, 12 Punkte bis Platz 1“).

### 5.2 Farb-Stärke: Philosophie zuerst, dann Mischung

`Farb-Stärke = w × Philosophie + (1 − w) × Kader`, beide als Platz in der eigenen Liga.

- **Philosophie:** die vier Achsen der Team-Identität (`pow`, `spe`, `men`, `soc`, Summe 20) **nach der GM-Anpassung** (`applyGeneralManagerIdentityEffect`, Einfluss `influencePct`). Black Panthers: POW 6, SPE 4, MEN 7, SOC 3.
- **Kader:** wie heute `farbStaerkeRang` (Mittel der Top-6-Eignung in den fünf Disziplinen der Farbe).
- **Gewicht:** ohne Kader (Saison 1 vor dem Draft) **w = 100 %**. Sobald der Pflichtkader steht (Stichtag nach dem Draft und jede spätere Saison) **w = 40 %, Kader 60 %**. Die Philosophie bleibt drin, weil sie sagt, wohin das Team einkauft und trainiert.
- Dieselbe Zahl benutzen: die Anzeige der vier Farben, die Farbwahl der KI (`kiFarben`), der Blick der Marken (Hausfarbe passt oder nicht) und die Latte von Farb-Zielen.

### 5.3 Die Farbe des Sponsors wirkt

- **Hausfarbe = erster Farb-Partner.** Wer ProAcht Media (SOC) unterschreibt, hat SOC als Farbe; die zweite wählt er frei. Damit ist die Farbe der Marke eine echte Eigenschaft des Angebots: dieselbe Weltmarke ist für ein SOC-Team mehr wert als für ein POW-Team.
- **Die zweite Farbe ist bis zum Stichtag nach dem Draft änderbar.** In Saison 1 wählt man sie nach der Philosophie und darf nach dem Draft einmal nachziehen.
- **Marken suchen ihre Farbe:** unter den möglichen Marken einer Stufe kommt bevorzugt die, deren Hausfarbe zu den zwei stärksten Farben des Teams gehört (zwei der drei Angebote). Das dritte darf bewusst danebenliegen, wenn der Blick passt (Mockup: Medienmarke wegen Beliebtheit, obwohl SOC die schwächste Farbe ist).
- Die Farb-Töpfe selbst bleiben je Liga und Farbe fest, egal wer was wählt: keine Wirkung auf den Topf.

## 6. Ziele: Aufgabe statt Formel

### 6.1 Form jedes Ziels

Jedes Ziel hat fünf Teile, überall dieselben:

1. **Aufgabe** in einem Satz („Mach einen Spieler zum Aushängeschild mit Werbewert 70.“).
2. **Was zählt** (Messgröße, Start, Zielwert, Zeitpunkt).
3. **So nimmst du Einfluss** (Seiten und Handlungen, als Links).
4. **Fortschritt:** Balken mit Start, Stand heute, Prognose zum Saisonende, Zielwert; dazu „bei Abrechnung heute: +6,1 C von 10 C“.
5. **Bonus, kein Abzug.** Verfehlen kostet nichts.

Zu Punkt 5: Heute ist das Ziel `Einsatz × (2 × Erfüllung − 1)`, also bei Verfehlen ein Abzug. Rechnerisch ist das derselbe Betrag wie „Sockel um den Einsatz kleiner, Bonus = 2 × Einsatz × Erfüllung“. Vorschlag: genau so zeigen und buchen, die Boni kommen aus einem Ziel-Topf, der wie die Treueboni **vorab** aus dem Liga-Topf genommen wird (Plan: 50 % Erfüllung, der Rest läuft in den Übertrag). Chris' eigene Linie aus `lib/sponsor/sponsor-leih-ziele.ts`: „Eine Zeile, die praktisch immer nur kostet, ist kein Ziel, sondern eine Steuer.“

### 6.2 Was die heutigen Achsen messen, und die Übersetzung

| Achse heute | Misst wirklich (Code) | Problem | Aufgabe neu |
|---|---|---|---|
| Solidität | Kasse minus offene Kredite, Veränderung seit der Unterschrift; 0 % bei −10 C, 100 % bei +110 C | „Solidität“ sagt nichts, +110 C ist für kleine Teams unerreichbar, und das Sponsorgeld selbst zählt mit | **„Beende die Saison mit mindestens 0 C Saisonergebnis.“** Voll bei +25 C Gewinn, null bei −25 C. Messgröße ist die Zeile „Ergebnis der Saison“ der Finanzseite, dort steht auch der Balken. Latte je Team aus der Hochrechnung bei Unterschrift. |
| Entwicklung | Zahl der Spieler, die über die Saison mindestens 2 Attributpunkte zulegen (`zaehleEntwickelteSpieler`), voll bei 8 | gute Messung, nur nicht gezeigt | **„8 deiner Spieler sollen sich um je 2 Attributpunkte verbessern.“** Einfluss: Training (Ziel-Disziplin, Vorlieben), Einsätze. Verfolgen: Trainingsseite, Spalte „Zuwachs“ mit Haken. |
| Frische (kaderpflege) | Anteil des Kaders mit Belastung höchstens 45 **am Saisonende**; 0 % bei 40 %, voll bei 90 % | ein einziger Messzeitpunkt, bis dahin nicht verfolgbar, am letzten Spieltag austricksbar | **„Halte an 15 von 20 Spieltagen mindestens 70 % deines Kaders frisch.“** Jeder Spieltag zählt einzeln, der Balken wächst sichtbar. Einfluss: Rotation in der Einsatzliste, Erholung. |
| Ausbau | Summe der Gebäudestufen seit Unterschrift, voll bei +2 | klar, wurde nie gewählt | **„Baue zwei Gebäudestufen.“** unverändert, Einfluss: Gebäudeseite. |
| Kaderwert (wachstum) | Kaderwert in Prozent seit Unterschrift, voll bei +12 %, in Saison 1 gesperrt | hängt an der Marktwert-Umstellung am Saisonende | bleibt ab Saison 2: **„Steigere den Wert deines Kaders um 12 %.“** |

### 6.3 Neue Zieltypen (je Blick der Marke)

| Blick | Aufgabe | Was zählt | Einfluss | Messung |
|---|---|---|---|---|
| Werbewert | „Mach einen Spieler zum Aushängeschild mit Werbewert 70.“ | Marketability des Aushängeschilds am Saisonende (`marketabilityFuer`), Start = Wert bei Unterschrift | Marketing › Aushängeschild, Einsätze, Awards | vorhanden |
| Werbewert | „Bring das Werbegeld deines Kaders auf 30 C.“ | Summe Werbegeld (`marketingTeamUebersicht`) | Transfers, Werbeklausel, Leistung | vorhanden |
| Hausfarbe | „Werde in SOC unter die besten 3 deiner Liga.“ | Platz nach Farbpunkten, Latte nach der eigenen Farb-Stärke (Spitze: Platz halten; Mitte: 2 Plätze gutmachen) | Einsatzliste, Training, Transfers | vorhanden (`topfFarbVerteilung`) |
| Erfolg | „Hol eine Medaille in Fechten.“ | Disziplin-Medaille am Saisonende, Disziplin aus der Hausfarbe | Aufstellung in dieser Disziplin | vorhanden (Medaillen) |
| Solidität | „Höchstens 3 verletzte Spieler über die Saison.“ | Zahl der Verletzungen | Belastung steuern, rotieren | Zähler neu |
| Treue | „Sag beide Sponsorentermine zu.“ | zugesagte Termine | Termin-Entscheidung | vorhanden |
| Erfolg | „Schlage zweimal einen Favoriten.“ | Siege gegen Teams mit mindestens 4 Plätzen besserem Erwartungsrang | Aufstellung an diesen Spieltagen | vorhanden (Ruhm-Regel) |

Jede Latte kommt aus der eigenen Ausgangslage (Chris: „passend zu dem was das team ggf. auch leisten kann! nicht wieder utopisch“), Ziel-Trefferquote 35 bis 65 % wie bisher.

### 6.4 Wo man es verfolgt

| Stelle | Was dort steht |
|---|---|
| Sponsorenseite, Reiter „Ziele und Prämien“ | volle Kachel je Ziel (Aufgabe, Was zählt, Einfluss, Balken, Verlauf je Spieltag), Prämien-Marken mit „Tabelle um dich herum“, Farbpunkte je Farbe, Hochrechnung |
| Office-Startseite | Kachel „Sponsorziel“: Balken, Stand / Ziel, heute verdient, nächste Prämien-Marke |
| Spieltag-Abschluss | eine Zeile: gebuchte Garantie, Veränderung am Ziel, Rang und Marke, Farbpunkte |
| Postfach | Meldung bei 50 %, bei Erfüllung, bei Gefahr (Prognose fällt unter das Ziel) und wenn eine Prämien-Marke gewonnen oder verloren wird |
| Seite der Messgröße | derselbe Balken dort, wo man handelt (Marketing, Training, Finanzen, Einsatzliste) |

Alle Stellen lesen eine Funktion (gezeigt = gebucht). Mehrspieler: je Team getrennt, aktives Team aus `activeManagerTeamId`; ist der Bereich Sponsor delegiert, entscheidet die KI Termine und Farbe, die Anzeige bleibt.

## 7. Grafik

- **Keine Diagonale mehr.** Je Angebot sechs Balken „Wenn du Rang 1 / 2 / 4 / 8 / 12 / 16 wirst“, Zielrang hell markiert, Wert über dem Balken. Alle Karten auf derselben Skala ab 0 C (keine abgeschnittene Achse).
- **Spanne** unter dem großen Betrag: Garantie bis Maximum auf gemeinsamer Skala, Erwartung als Strich. Die 1-Stern-Karte ist ein Punkt, die 5-Sterne-Karte ein langes Band.
- **Sterne, Wappen, Hausfarbe** im Kopf (Wappen liegen vor: `public/sprites/sponsoren/<marke>.png`, 201 Stück, 96 px; keine Bestellung nötig). Die Karte trägt die Hausfarbe als Kante und in den Balken.
- **Vertragsarten als drei Felder**, nicht angebotene gestrichelt und durchgestrichen („nicht im Angebot“).
- **Vertrag im Detail:** 16 Balken, die andere angebotene Art als gestrichelte Linie zum Vergleich, darunter die Marken mit Trefferquote; rechts die Sterne-Tabelle, „Warum dieses Angebot“ und „Was der Vorstand einplant“.

Aufnahmen (1920×1080 und 2560×1440): `docs/design/sponsoren-sterne-07-12/01-angebote-*.png`, `02-vertrag-*.png`, `03-saison-*.png`.

## 8. Umsetzung in Stichworten (falls „bau das“)

- Neue Fassung der Sponsor-Regel im Spielstand (`seasonState.sponsorRegel.version: "sterne"`, Abfrage weiter nur über `sponsorRegelFuer`): neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, laufende Mehrjahresverträge rechnen bis zum Ende nach „topf“. Rückweg `OLY_SPONSOR_REGEL=topf` (neue Saisons), Notbremse wie bisher.
- Reine Rechenschicht bleibt `lib/sponsors/sponsor-topf-modell.ts`; neu: Sternfaktor statt Passung, `vertragsZahlung(art, G, zielrang, rang)`, Prämien-Marken, Ruf, Farb-Stärke. Das Skript aus diesem Konzept wird zur Messsonde gegen dieselben Funktionen.
- KI: Vertragsart nach Risikobereitschaft und Finanzwert statt nach Tabellenplatz (vorsichtig = Fest, mutig = Prämie); Marke nach Ruf-Passung und Hausfarbe; zweite Farbe nach Farb-Stärke.
- Marken-Katalog: Sterne, Hausfarbe, Blick für 200 Marken als Datentabelle (liefere ich nach Freigabe).
- Abnahme: Liga-Wert ±3 % (zwei Saatstämme), Schere reich/arm, Trefferquoten der Marken und Ziele, Mockup-Abgleich bei 1920 und 2560 am aktuellen Spielstand.

## 9. Offene Fragen an Chris

1. **Sterne trotz „keine Seltenheitsstufen mehr“ (22.11.)?** Damals flog die gewürfelte Seltenheit raus, weil sie Geld nach Glück verteilte. Empfehlung: **ja zu Sternen**, aber als feste Eigenschaft der Marke und verdient über den Ruf, nicht gewürfelt. Sie ersetzen Passung und Marktgrößen-Term.
2. **Marketing darf auf den Sponsor wirken?** Die Regel sagt „wirkt nie auf Wertung, Marktwert oder Sponsor“; im Code speist das Werbegeld schon heute die Passung. Empfehlung: **ja, offen über den Ruf (25 %) und als Zieltyp.** Regeltext neu: „Marketing wirkt nie auf Wertung und Marktwert; auf den Sponsor nur über Ruf und Sponsorziel.“ Die Marketing-Kasse selbst bleibt unberührt.
3. **Spanne der Sterne ±6 % am Grundbetrag** (bei 66 C: 62 bis 70 C), dazu größere Ziele und Prämien oben. Empfehlung: so starten, nach der Scheren-Messung nachstellen. Mehr Spanne (±10 %) fühlt sich stärker an, öffnet aber die Schere.
4. **Fest wirklich fest?** Heute hat auch der Festvertrag einen halben Leistungshebel. Empfehlung: **ja, 0,98 × G ohne Rangwirkung.** Das ist die eine Zahl, mit der man planen kann.
5. **Prämien-Marken statt Geld je Platz, Rest in den Übertrag** (Deckel 3 % → 4 %)? Alternative: Liga-Ausgleich wie heute (Summe exakt 0, dafür weicht der gebuchte Betrag um bis zu rund 2 C vom gezeigten ab). Empfehlung: **Marken und Übertrag**, weil gezeigt = gebucht bleibt.
6. **Wagniszuschlag 0,98 / 1,00 / 1,02?** Empfehlung: ja. Ohne ihn wäre Fest für jeden die vernünftige Wahl.
7. **Ziel als reiner Bonus aus einem Ziel-Topf, kein Abzug bei Verfehlen?** Empfehlung: ja (rechnerisch dasselbe wie heute, nur ehrlich benannt).
8. **Hausfarbe des Sponsors ist der erste Farb-Partner, nur die zweite Farbe ist frei?** Empfehlung: ja, das macht die Farbe der Marke zur Entscheidung. Alternative: beide frei, die Hausfarbe bestimmt nur Ziel und Passung.
9. **Farb-Stärke: 100 % Philosophie ohne Kader, danach 40 % Philosophie / 60 % Kader; zweite Farbe bis zum Stichtag nach dem Draft änderbar?** Empfehlung: ja. Alternative 50 / 50.
10. **Vorstand plant nur mit der Garantie** (heute: mit der Sponsor-Erwartung)? Das macht Fest im Transferfenster wertvoll und Prämie zum echten Wagnis. Empfehlung: ja, aber das greift in Vorstands-Freigabe und Kreditprüfung ein; wenn dir das zu viel ist, bleibt es bei der Erwartung.
11. **Ruf-Gewichte** (Saison 1: Beliebtheit 70 / Ambition 30; danach Erfolg 30, Werbewert 25, Beliebtheit 20, Ruhm 15, Verlässlichkeit 10). Empfehlung: so starten. Soll der **Finanzwert** des Teams mit hinein (Banken mögen solide Teams)? Empfehlung: nur als Blick einzelner Marken, nicht im allgemeinen Ruf.
12. **Saison 1: Zielrang und Marken erst am Stichtag nach dem Draft.** Vor dem Draft zeigt die Karte Garantie, Erwartung und die Marken für die Tabellenmitte als „vorläufig“; fest zugesagt sind Garantie und Erwartung. Einverstanden?
13. **Abschlag je Spieltag:** Vorschlag ist, nur die Garantie je Spieltag zu buchen und Prämien, Ziel und Farben am Saisonende (heute 80 % des Leistungsteils laufend). Einfacher zu lesen, aber die Kasse kommt später. Empfehlung: ja.
14. **Solidität und Frische neu messen** (Saisonergebnis statt Kasse minus Kredite; 15 von 20 Spieltagen statt nur Saisonende)? Empfehlung: ja, beide sind heute für Spieler nicht nachvollziehbar.
15. **Weltmarken ohne Treuebonus und nur 2 bis 3 Saisons Laufzeit:** gewollt als Preis für das große Geld, oder zu hart?
