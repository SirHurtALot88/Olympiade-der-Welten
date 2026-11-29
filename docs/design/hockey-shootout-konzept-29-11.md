# Hockey-Shootout: alternativer Hockey-Modus — Konzept und Mockup (29.11.)

**Status: Konzept. Nichts ist in die App gebaut, der Motor ist unverändert, der Wertungs-Fingerabdruck bewegt sich nicht.**
Mockup: `public/mockups/hockey-shootout-29-11.html` · Zufallsmodell: `scripts/miss-hockey-shootout-modell.mjs` ·
Bilder: `docs/design/hockey-shootout-29-11/`.

## 0. Auftrag und Empfehlung

Chris, 29.11., wörtlich: „Für Hockey fällt mir gerade noch was ein. Man könnte so eine Art Shootout machen, wo ein Spieler
Torwart ist jeweils und die Feldspieler haben dann, ich sag mal, 15-20 Sekunden jeweils Zeit. […] So oft sie können, sich einen
Puck zu nehmen und auf das Tor zu schießen. Also so, dass man kurz sich ein bisschen bewegen muss, nicht weit. Da liegen dann
die Pucks bereit. Von mir aus auch so aufgereiht und je mehr man schießt, desto weiter muss man sich quasi wegbewegen. […]
Könnte man vielleicht als alternativen Modus dann fürs Hockey nutzen. Sowas gibt es ja auch in echt, kannst du mal nachforschen.“

**Empfehlung in drei Sätzen.** Das Format gibt es fast genau so: das „One-on-One“ der NHL All-Star Skills 2024 (60 Sekunden,
Puck-Reihen, ein Torwart) — es taugt als zweiter Hockey-Modus, weil jeder Spieler ein eigenes, lesbares Fenster bekommt und
es ohne neue Animation auskommt. Empfohlen sind **20 Sekunden je Schütze**, ein fester Torwart je Team, eine Puck-Reihe mit
1,6 m Zuwachs je Puck, das Wertungsmaß **Tore** (Team-Score) und der Modus **je Saison** aus dem Spielplan. Die Abnahme
(rho ≥ 0,75) ist nach dem Zufallsmodell erreichbar, **aber nur, wenn der Spielerwert überwiegend die Schussqualität bucht und
nicht die nackten Tore** — mit reinen Toren fällt der Modus auf etwa 0,5.

## 1. Recherche: echte Vorbilder

| Vorbild | Ablauf | Wertung Schütze gegen Torwart | Was wir übernehmen |
|---|---|---|---|
| **NHL All-Star Skills 2024, „One-on-One“** [1] | Ein Schütze, ein Torwart, **60 s**. Fünf Pucks nah am Tor, dahinter beliebig viele an der blauen Linie. Der Puck muss über die Hash-Marks getragen werden, Nachschüsse zählen nicht. Läuft die Uhr ab, während der Spieler den Puck führt, darf er noch abschließen. | Nahe Pucks 1 Punkt, Pucks von der blauen Linie 2 Punkte. Der Schütze mit den meisten Punkten gewinnt (Nylander 12 Punkte); **der Torwart mit den meisten Paraden** bekommt einen eigenen Preis (Georgiew, 9 Paraden). | Das Gerüst: Zeitfenster, Puck-Reihe, Schusslinie, „letzter Puck“-Regel, Torwart mit eigener Zählung. |
| **NHL „Shootout“-Event der Skills 2015–2017** [1] | Mannschaftsweise: drei Runden à 2 Minuten, sechs Schützen je Team nacheinander. | Tor = 1 Punkt, Tor mit Sonderpuck = 2 Punkte, Summe je Team (2015: 6 : 5). | Beleg, dass das Format als **Team-Summe** funktioniert. |
| **Save Streak 2018–2022** [1] | Ein Torwart gegen alle Schützen einer gegnerischen Division, Alleingang nach Alleingang. | Längste Serie gehaltener Schüsse gewinnt, Gleichstand nach Gesamtparaden (Fleury 14). | Der Torwart als eigener Wettkämpfer: seine Zahl ist die Parade, nicht das Tor. |
| **Elimination Shootout 2008–2012** [1] | Wer trifft, bleibt; wer verschießt, scheidet aus. | K.-o. je Schütze. | Als Sudden-Death-Idee notiert, für die Liga nicht empfohlen (Abschnitt 3.6). |
| **Penalty-Shootout der regulären Saison (seit 2005)** [2] | Drei Schützen je Team abwechselnd, bei Gleichstand Runde um Runde weiter, bis nach gleich vielen Versuchen einer führt. | Ein Tor je Versuch; Teams verwandeln je nach Klub etwa 29–39 % ihrer Versuche [3]. | Das Abwechseln der Seiten und die Größenordnung „ein Drittel der Schüsse geht rein“. |
| **Accuracy Shooting** [1] | Vier Ziele in den Torecken, schnellste Zeit (Rekord 7,3 s). | Ohne Torwart. | Nicht übernommen: ohne Torwart fehlt der Gegenspieler. Die Ecken leben als sichtbare Platzierung weiter. |
| **Hardest Shot** [1] | Ein Schuss, Radar (Rekord 108,8 mph). | Reine Kraft. | Als **Nebenweg**: der Direktschuss über Kraft (Abschnitt 3.3). |
| **One Timers 2024** [1] | Neun Direktabnahmen in höchstens einer Minute. | Punkte je getroffener Zone (4 oben, 3 Seite, 2 Mitte). | Idee „Schussqualität sichtbar bewerten“ — bei uns als Balken je Schuss. |
| **Trainingsdrills „Rapid Fire“ / „Scattered Shooting“ / „Goalie Puck Battle“** [4] | Pucks liegen aufgereiht oder verstreut, ein Schütze schießt alle so schnell wie möglich, der Torwart bekommt keine Pause. | Im Training gezählt: Tore gegen Paraden aus z. B. zehn Pucks. | Genau Chris’ Bild der aufgereihten Pucks; der Torwart ermüdet unter Dauerfeuer (haben wir seit 22.11. schon). |

**Was als kurzer, lesbarer Wettkampf je Spieler taugt:** ein festes Zeitfenster mit Uhr, eine sichtbare Reihe, ein Zähler.
Das One-on-One zeigt, dass 8 bis 12 Schüsse in 60 s realistisch sind — bei 20 s und kürzeren Wegen landen wir bei 6 bis 7.
**Wie Torwart und Schütze gewertet werden:** überall getrennt. Der Schütze zählt Tore (teils gestaffelt nach Entfernung),
der Torwart Paraden oder Serien. Diese Trennung übernehmen wir: Stand = Tore, Torwart-Kennzahl = Paraden und Fangquote.

Quellen: [1] Wikipedia, „NHL All-Star Skills Competition“ (Abruf 29.11.), https://en.wikipedia.org/wiki/NHL_All-Star_Skills_Competition;
NHL.com, „2024 NHL All-Star Skills“, https://www.nhl.com/events/all-star/2024-nhl-skills-competition ·
[2] ESPN, „What are NHL overtime rules?“, https://www.espn.ph/nhl/story/_/id/39345002/what-nhl-rules; NHL.com,
https://www.nhl.com/kraken/news/nhl-overtime-shootouts-row/c-310366008 ·
[3] The Hockey Writers, Shootout-Verwandlungsquoten je Klub, https://thehockeywriters.com/los-anageles-kings-shootout-success/
(eine ligaweite Quote habe ich nicht belegt gefunden; die Spanne 29–39 % stammt aus dieser Klub-Auswertung) ·
[4] HockeyShare, „Top Shelf Shooting“ https://www.hockeyshare.com/drills/print/247 und „10 Shot Goalie Puck Battle“
https://www.hockeyshare.com/drills/print/101430; Physical Education Update, „Scattered Shooting Drill“,
https://www.physicaleducationupdate.com/public/804.cfm.

## 2. Der Modus in einem Absatz

Je Team steht **ein Torwart** im Tor, alle anderen sind **Schützen**. Geschossen wird abwechselnd (Heim 1, Gast 1, Heim 2 …),
immer auf den Torwart des Gegners. Jeder Schütze hat **20 Sekunden**: Puck aus der Reihe holen, zur Schusslinie fahren,
abziehen, umdrehen, nächster Puck — so oft er kann. Der erste Puck liegt 2 m hinter der Schusslinie, **jeder weitere 1,6 m
weiter weg**. Es zählt jedes Tor. Bei 6 gegen 6 sind das zehn Fenster, rund vier Minuten — so lang wie ein Hockey-Spiel heute.

## 3. Mechanik im Einzelnen

### 3.1 Zeitfenster: 20 Sekunden

| Fenster | Schüsse je Schütze | Schüsse je Seite (6 gegen 6) | Tore je Seite | Dauer des Spiels | rho je Spiel (Modell, Buchung ¼ Tore) |
|---:|---:|---:|---:|---:|---:|
| 15 s | 5,6 | 28 | 9,8 | 3:10 | 0,79 |
| **20 s** | **6,7** | **34** | **11,8** | **4:00** | **0,83** |
| 30 s | 8,6 | 43 | 15,1 | 5:40 | 0,81 |

**Empfehlung 20 s.** Die Rangtreue ist zwischen 20 und 30 s flach (der bekannte Befund aus CLAUDE.md: mehr Ereignisse
helfen fast nie). 30 s kosten dafür 40 % mehr Spielzeit, und die letzten Pucks liegen über 14 m weg — das ist nicht mehr
„kurz bewegen, nicht weit“. 15 s sind messbar schwächer und zeigen die Puste kaum. Bei 20 s bleibt das Spiel bei vier
Minuten, also bei der Länge des heutigen Hockey-Spiels (240 s).

### 3.2 Die Puck-Reihe

Zehn Pucks in einer Reihe, jeder an einem Hütchen: 2,0 m · 3,6 m · 5,2 m · 6,8 m · 8,4 m · 10,0 m … hinter der Schusslinie.
Der Weg wächst also mit jedem Schuss (hin und zurück: 4 m, 7 m, 10 m, 14 m …). Ein mittlerer Schütze schafft sechs bis sieben
Pucks, ein schneller mit Puste acht, ein langsamer fünf. Regel wie in der NHL: **wer den Puck vor Ablauf der Uhr aufgenommen
hat, darf noch abschließen** („letzter Puck“). Nachschüsse gibt es nicht, jeder Puck ist ein Schuss.

### 3.3 Zwei Wege zum Tor (Primär- und Nebenweg)

| Weg | Ablauf | lebt von | Preis |
|---|---|---|---|
| **Platzierter Schuss** (Primärweg) | Puck holen, zurück zur Schusslinie, platziert abziehen | Genauigkeit, dazu Härte | kostet den Rückweg |
| **Direktschuss** (Nebenweg) | Schlagschuss direkt vom Puck weg, ohne Rückweg | Härte (Kraft) | trifft seltener, je weiter weg desto seltener |

Der Spieler nimmt je Puck den Weg mit dem höheren Ertrag je Sekunde. Ein kräftiger, langsamer Spieler kommt so über den
Direktschuss auf seine Schusszahl, ein genauer, schneller über den platzierten Schuss — das ist Chris’ Leitlinie „mehrere
Wege zum Erfolg“ vom 21.09. Die Einsatzliste kann später eine Vorgabe je Schütze anbieten (platziert / direkt / automatisch);
für die erste Fassung entscheidet die Figur selbst.

### 3.4 Wer ist Torwart?

**Empfehlung: je Team ein fester Torwart — der Torwart-Slot der Einsatzliste, wie im normalen Hockey.** Er hält gegen alle
Schützen des Gegners (rund 34 Schüsse) und schießt selbst nicht.

| Variante | dafür | dagegen |
|---|---|---|
| **Fester Torwart je Team (empfohlen)** | Chris’ Bild („wo ein Spieler Torwart ist jeweils“); der Torwart-Slot und die Torwart-Regel vom 22.11. bleiben gültig; 34 Schüsse sind für den Torwart die verlässlichste Stichprobe des ganzen Spiels | der Torwart schießt nicht — die Wahl „bester Mann ins Tor oder an die Pucks“ wird zur echten Entscheidung |
| Rotierender Feldspieler | jeder macht beides | Paraden hingen an Spielern ohne Torwart-Werte; unlesbar, wer wofür gewertet wird |
| Neutraler Torwart (keiner aus den Teams) | Schützen sauber vergleichbar | ein Platz weniger je Team, der Torwart-Slot wäre im Modus sinnlos |

Ausnahme **2 gegen 2**: dort gibt es im normalen Hockey keinen Torwart (Pflicht erst ab 3). Im Shootout steht bei 2 gegen 2
**jeder einmal im Tor**: A1 schießt auf B2, A2 auf B1 und umgekehrt.

### 3.5 Wertung und Feldgrößen

**Ein Maß: Tore.** Jeder Puck ist ein Tor wert, egal aus welcher Entfernung — die Entfernung kostet schon Zeit, eine zweite
Belohnung (NHL: 2 Punkte von der blauen Linie) würde den Stand unlesbar machen. Der Stand zeigt „11 : 10“, darunter als
Ergebnis E1 „6 : 5“.

| je Seite | Torwart | Schützen | Durchgänge | Fenster je Seite | Schüsse je Seite | Tore je Seite | Dauer |
|---:|---|---:|---:|---:|---:|---:|---:|
| 2 | jeder einmal | 2 | 2 | 4 | 28 | 13 | 3:10 |
| 3 | fest | 2 | 2 | 4 | 27 | 11 | 3:10 |
| 4 | fest | 3 | 2 | 6 | 41 | 16 | 4:50 |
| 5 | fest | 4 | 1 | 4 | 27 | 10 | 3:10 |
| 6 | fest | 5 | 1 | 5 | 34 | 12 | 4:00 |

Regel dahinter: **mindestens vier Fenster je Seite.** Bei 2, 3 und 4 je Seite schießt deshalb jeder Schütze zweimal (zweiter
Durchgang in umgekehrter Reihenfolge). 4 je Seite gerät mit zwei Durchgängen etwas lang; Alternative dort: ein Durchgang mit
30 s (Frage 4 an Chris).

**Der Spielerwert (PP/Impact) ist nicht der Stand.** Bei sechs bis sieben Schüssen je Schütze entscheidet sonst der Zufall,
wer als Bester gilt (Abschnitt 4.3). Vorschlag, in der Linie der Hockey-Rollen vom 28.11. (dort werden Vorlagen, Steals, Blocks
und Gegentore schon als Erwartung gebucht):

- **Schütze:** ¼ Tore + ¾ Schussqualität. Die Schussqualität ist die Torchance des einzelnen Schusses gegen einen mittleren
  Torwart (xG) — sie hängt an Platzierung und Härte und ist **je Schuss sichtbar** (Balken in der Schussreihe).
- **Torwart:** verhinderte Tore (erwartete minus tatsächliche Gegentore), zu ¾ als Erwartung aus seiner Güte, dazu eine
  Basis je Feldgröße, damit er auf derselben Skala wie die Schützen steht (Muster `twBasisJe` der Hockey-Rollen).

Gezeigt = gebucht bleibt gewahrt: der Stand zählt nur Tore, die Spielerkarten zeigen Tore, Schüsse, xG und den Impact, und der
Endstand sagt in einem Satz, wie der Impact gerechnet ist.

### 3.6 Gleichstand und Sudden Death

**Gleichstand ist Remis** — das ist die Projektregel „ein Maß“ vom 28.11. („unentschieden ist unentschieden“, „wir brauchen
nicht immer ne Entscheidung“). Im Modell enden 4–6 % der Spiele remis. Ein Sudden Death (je Seite ein Schütze, ein Puck, bis
einer führt — das echte Penalty-Shootout) wäre nur für ein künftiges K.-o.-Format nötig und ist hier ausdrücklich nicht
vorgesehen; er wäre außerdem ein verdeckter Tiebreak.

### 3.7 Team-Score oder Solo-Duelle?

Hockey ist heute fest „nur Team“, weil Paarungen nach Boxscore dem Spielstand widersprechen könnten
(`wertungsmodus-team-solo-28-11.md` Abschnitt 1). **Im Shootout fällt dieser Grund weg**, denn jeder Schütze hat sein eigenes
Fenster mit eigener Torzahl. Beide Modi sind sauber:

| Modus | Was zählt | Remis |
|---|---|---|
| **Team-Score** (empfohlen als Standard) | Summe aller Tore | gleiche Summe |
| **Solo-Duelle** | sechs Duelle: Schütze i gegen Schütze i nach Toren im eigenen Fenster, Torwart gegen Torwart nach Gegentoren; 1 / ½ / 0 | gleich viele gewonnene Duelle |

Der Shootout würde Hockey also zur elften Disziplin mit beiden Modi machen. Im Mockup lässt sich der Modus oben umschalten;
Marken wie überall: „Team-Score“ / „Solo-Duelle“. Achtung bei Solo: mit sechs Duellen sind Remis (3 : 3) häufiger als im
Team-Score, und ein Schützen-Duell hängt an sechs bis sieben Schüssen je Seite — das ist gewollt Zufalls-lastiger. Die Paarung
„Schütze gegen den Torwart“ als Duell geht nicht auf, weil ein Torwart gegen fünf Schützen steht; das Duell Schütze–Torwart
bleibt die sichtbare Szene, nicht die Wertungseinheit.

## 4. Eignung

### 4.1 Die Matrix (nur gelesen)

Hockey laut `official-discipline-weights.ts`: Power 18, Health 18, Speed 12, Spirit 12, Stamina 10, Torment 10, Awareness 8,
Determination 4, Dexterity 4, Will 4 (Intelligence 0, Charisma 0). Die Matrix bleibt unangetastet. Auch ein Override nach dem
Muster `spiel-eignung-overrides.ts` ist **nicht nötig**: der Modus braucht keine anderen Gewichte, nur ein eigenes Rezept, das
dieselben Gewichte auf seine vier Kanäle verteilt.

### 4.2 Vorschlag: Budget-Rezept für den Shootout

Jede Attribut-Zeile verteilt genau ihr Matrixgewicht (Zeilensumme = Matrix, Budget-Methode aus dem Disziplin-Handbuch):

| Attribut | Tempo | Puste | Genauigkeit | Härte | Summe = Matrix |
|---|---:|---:|---:|---:|---:|
| Power | – | – | – | 18 | 18 |
| Health | – | 8 | 10 | – | 18 |
| Speed | 12 | – | – | – | 12 |
| Spirit | – | 4 | 4 | 4 | 12 |
| Stamina | 4 | 6 | – | – | 10 |
| Torment | – | – | 10 | – | 10 |
| Awareness | – | – | 8 | – | 8 |
| Determination | – | 2 | 2 | – | 4 |
| Dexterity | 4 | – | – | – | 4 |
| Will | – | 4 | – | – | 4 |
| **Kanalsumme** | **20** | **24** | **34** | **22** | **100** |

| Kanal | wirkt in der Mechanik auf | warum diese Attribute |
|---|---|---|
| **Tempo** (20) | Laufgeschwindigkeit, also die Zahl der Schüsse | Speed trägt, Dexterity ist die Puck-Aufnahme, Stamina der Antritt |
| **Puste** (24) | wie stark das Tempo über die 20 s abfällt (bestehende Puste-Leiste) | Stamina, Health, Will wie im heutigen AUSDAUER-Rezept, dazu Spirit |
| **Genauigkeit** (34) | Torchance des platzierten Schusses | Health und Torment führen heute schon SCHUSS_NAH; Awareness liest die Lücke |
| **Härte** (22) | Torchance, vor allem beim Direktschuss (weniger Reaktionszeit für den Torwart) | Power, wie im heutigen ABSCHLUSS-Rezept |
| **Parade** (Torwart) | Fangquote | unverändert die Torwart-Regel vom 22.11.: 40 % PARADE + 60 % Eignung, Ermüdung unter Dauerfeuer |

Die Kanalsummen sagen zugleich, wie stark jeder Kanal in der Mechanik ziehen muss (Steilheiten im Modell im Verhältnis
20 : 24 : 34 : 22). Das ist die Vorgabe für die spätere Pp-Abnahme (≤ 25, Ziel < 15) — gemessen wird sie erst am Motor mit
`messe-arena-einfluss.mjs`, das Zufallsmodell kann sie nicht belegen.

Mit den **vorhandenen** Hockey-Sub-Skills (LAUFTEMPO, AUSDAUER, SCHUSS_NAH, ABSCHLUSS) statt des Budget-Rezepts liegt die
Validität im Modell deutlich tiefer (Saison 0,79 statt 0,90; je Spiel 0,76 statt 0,83) — das Budget-Rezept ist also nicht
Kosmetik, sondern der Hebel.

### 4.3 Reicht die Ereigniszahl? Abschätzung und Zufallsmodell

**Überschlag von Hand.** Ein Schütze schießt in 20 s etwa **N ≈ 6,7** Mal, bei 6 gegen 6 also **M ≈ 34 Schüsse je Seite**;
rund 35 % gehen rein (11,8 Tore je Seite). Für den einzelnen Schützen heißt das 2,4 Tore mit einer Zufallsstreuung von etwa
±1,2 — die echten Unterschiede zwischen den Schützen eines Spiels sind kleiner als das. Mit „Wert = Tore“ wäre die
Verlässlichkeit eines Spiels also gering, und nach

    rho(ein Spiel) = rho(Saison) × Wurzel(Verlässlichkeit)

bliebe von einer guten Validität wenig übrig. Das Zufallsmodell bestätigt es:

`node scripts/miss-hockey-shootout-modell.mjs 300` — 6 gegen 6, 20 s, Kader-Familie live-save (5 Paarungen × 300 Spiele),
Eignung = `p.d.hockey` (reine Eignung), Budget-Rezept:

| Buchung des Spielerwerts | rho Saison (Validität) | Verlässlichkeit | **rho je Spiel** | nur Feldspieler | Abnahme |
|---|---:|---:|---:|---:|---|
| nur Tore | 0,92 | 0,33 | **0,53** | 0,52 | durchgefallen |
| halb Tore / halb Schussqualität | 0,93 | 0,61 | **0,73** | 0,70 | knapp darunter |
| **¼ Tore, ¾ Schussqualität (Vorschlag)** | 0,91 | 0,83 | **0,83** | 0,79 | bestanden, über dem Ziel 0,80 |
| nur Schussqualität | 0,90 | 0,93 | **0,87** | 0,84 | bestanden |

Die Formel trägt: 0,91 × √0,83 = 0,83. Die Ereigniszahl **reicht** — aber nicht für die Tore, sondern für die 34 Schüsse je
Seite als stetig bewertete Ereignisse. Feldgrößen (20 s, Vorschlags-Buchung / nur Schussqualität):

| je Seite | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| rho je Spiel, ¼ Tore | 0,80 | 0,77 | 0,74 | 0,73 | 0,83 |
| rho je Spiel, nur Schussqualität | 1,00 | 0,83 | 0,74 | 0,80 | 0,87 |
| Remis (Team-Score) | 6 % | 6 % | 4 % | 6 % | 4 % |

**Ehrliche Einordnung.** (1) Das ist ein Zufallsmodell mit gesetzten Annahmen (Tempo, Torchancen, Streuung der
Schussqualität 0,55 Logit — alle oben im Skript), kein Motor; die Zahlen sagen „erreichbar“, nicht „erreicht“. (2) Bei 4 und 5
je Seite liegt die Vorschlags-Buchung im Modell knapp unter 0,75; mit vier bzw. acht Köpfen ist eine Rangkorrelation ohnehin
grob (bei 2 je Seite kennt sie nur wenige Stufen). Stellschrauben dort: Tor-Anteil auf 0 bis ⅛ senken oder bei 5 je Seite
zwei Durchgänge. (3) Der Torwart braucht wie bei den Hockey-Rollen einen Anker je Feldgröße (Basis und Gewicht der
verhinderten Tore); ohne ihn fiel das Modell bei 6 je Seite auf 0,61. (4) Die Schranke gilt gegen die reine Eignung — Form,
Moral und Formkarten kommen obendrauf und zählen nicht dagegen.

## 5. Darstellung mit den vorhandenen Animationen

Keine neue Figur, keine neue Animation. Der Modus braucht genau drei der vier Basis-Animationen, alle in Ost-Richtung
(gespiegelt für West):

| Moment | Animation | Hinweis |
|---|---|---|
| zum Puck fahren, zurück zur Schusslinie | `walk-east` (hin gespiegelt) | Puck läuft vor der Figur mit |
| Schuss | `angriff-east`, 0,75 s | Puck verlässt die Figur bei 60 % der Animation |
| Parade | `treffer-east` am Torwart (gespiegelt), 0,6 s | der Puck prallt sichtbar ab |
| Torwart wartet, Schützen auf der Bank | Standbilder `west` / `south` | – |
| Tor | keine Figur-Animation: Torlicht, Ruf „Tor!“, Puck im Netz | `tod` wird nicht gebraucht |

Spieler ohne Figur (fremde Teams) laufen wie überall als Portrait-Marke. Die Hockey-Schläger-Überlagerung des Motors
(`zeichneHockeyschlaeger`) kann weiterverwendet werden.

**Kamera:** eine feste Halbfeld-Ansicht von der Seite, Tor rechts, Puck-Reihe nach links — die ganze Reihe und das Tor sind
immer zugleich im Bild, die Kamera fährt nicht. Bei Tor und Parade ein kurzer Ruf am Tor, kein Schnitt.

**HUD** (Stil des Arena-HUD #1779, alles liegt über dem Bild):

| Element | wo | zeigt |
|---|---|---|
| Stand | oben Mitte | Tore, „Fenster 5 von 10“, Wertungsmodus-Marke, Ergebnis E1 |
| Duell-Leiste | unter dem Stand | je Schützen-Paar die Tore, dazu Torwart gegen Torwart (Paraden) |
| **Uhr je Schütze** | unten links groß als Ring, zusätzlich klein über der Figur | Restzeit, die letzten 5 s rot, danach „letzter Puck“ |
| **Treffer-Zähler** | neben der Uhr | Tore, Schüsse, Schussqualität (xG), Puste |
| **Schussreihe** | unten Mitte | zehn Felder: Entfernung, Ergebnis (TOR / P / ×), Qualitätsbalken, Marke „DIREKT“ |
| **Torwart-Quote** | unten rechts | Fangquote, Paraden bei Schüssen aufs Tor, Puste |
| Spielerkarten | links und rechts | Reihenfolge, Tore/Schüsse/xG, Impact gegen die Erwartung aus der Eignung |
| Ablauf | rechts unten | zehn Fenster abwechselnd, anklickbar |
| Ansage | vor jedem Fenster | „Schütze 3 von 5 · 20 Sekunden gegen Torwart …“ mit Countdown |

**Requisiten** (frei bestellbar, hier **nicht bestellt** — im Mockup als CSS-Platzhalter gekennzeichnet):

| Requisit | Größe | Zweck | Generationen (geschätzt) |
|---|---|---|---:|
| Hütchen (orange, 3/4 von oben) | 32×32 | markiert jeden Puck-Platz | 1 |
| Puck-Stapel / Puck-Eimer | 48×48 | Vorrat am Ende der Reihe | 1 |
| Torlicht (aus / an, zwei Bilder) | 32×48 | leuchtet bei Tor | 2 |
| Zeitnehmer-Tafel an der Bande | 96×64 | Uhr in der Kulisse (HUD bleibt führend) | 1 |
| Bande mit Plexiglas, Halbfeld-Stück | 256×96 | Tiefenstaffelung hinter dem Tor | 1–2 |
| Halbfeld-Kulisse „Shootout“ (Eis, Torraum, Schusslinie, Publikum) | 640×360 | eigene Ansicht statt des ganzen Felds | 2–3 |
| Auswechselbank | 128×64 | wartende Schützen | 1 |

Zusammen etwa 9–11 Generationen, zuerst Stilprobe gegen `hockey-tor.jpg` und `hockey-puck.jpg` (beide schon im Repo). Der
vorhandene Puck ist für die Reihe zu hochkant gezeichnet; ein flacher Puck (16×16) wäre die elfte Generation.

## 6. Einbindung

### 6.1 Stempel und Reiseweg

Muster `lib/resolve/hockey-torwart.ts` / `breaking-format.ts` / `climbing-format.ts`:

- Neuer Stempel `seasonState.hockeyModus = { seasonId, wechsel: [{ ab, format: "spiel" | "shootout" }] }`, Abfrage nur über
  `hockeyModusFuer(gameState, matchdayId)`. Gebuchte Spieltage behalten ihren Modus (gezeigt = gebucht in der Wiedergabe).
- Im Kader-Umschlag reist der Modus zusammen mit der Hockey-Regel: `formatByDisciplineId.hockey` kennt heute
  `alt | neu | rollen` (Branch Hockey-Rollen: `hockeyFormatFuer`). Vorschlag: ein eigenes Feld
  `formatByDisciplineId.hockeyModus = "shootout"`, das nur bei Shootout gesetzt wird — bestehende Eingabe-Hashes bleiben gleich.
- Motor: eigener Baupfad `baueHockeyShootout()` neben `bauFeldspiel`, kein Umbau des Feldspiels. Fingerabdruck: neue Zeilen
  `spieleHockeyShootout 1|7|42` als eigene Summe **außerhalb von GESAMT** (Muster TDM-GEFECHT), GESAMT bleibt unverändert.
- Rückweg `OLY_HOCKEY_MODUS=spiel` (neue Saisons) / `=spiel-sofort` (Notbremse), nur Server.
- E1-Anker und C2-Anker für den Modus getrennt kalibrieren (`duellShootout`, Muster `duellPusteAlt`); PP-Tagesanker gilt
  unverändert.

### 6.2 Wer wählt den Modus?

**Empfehlung: der Spielplan, je Saison, für beide Hockey-Spieltage und für die ganze Liga.** Der Modus wird beim
Saisonwechsel zusammen mit den Wertungsmodi (8 Solo / 8 Team) festgelegt und steht in Spielplan, Einsatzliste und Arena.

| Wer wählt | dafür | dagegen |
|---|---|---|
| **Spielplan je Saison (empfohlen)** | alle Teams gleich („ligaweite Ereignisse treffen alle Teams gleich“); Kader- und Trainingsplanung möglich; passt zum Stempel-Muster | – |
| Zufall je Spieltag | mehr Abwechslung | bei nur zwei Hockey-Spieltagen je Saison nicht planbar |
| Manager des Heimteams | taktische Tiefe | Heimvorteil per Regelwahl; im Mehrspieler Streitpunkt; widerspricht „alle gleich“ |
| Abstimmung der Teams | passt zu „Ligaregeln per Abstimmung, befristet“ (22.11.) | braucht das Abstimmungssystem, das es noch nicht gibt — später der natürliche Ort |

Einstieg ohne Risiko: Saison 1 eines neuen Spiels bleibt „Spiel“, der Shootout kommt frühestens in Saison 2 dazu (z. B. jede
zweite Saison oder mit 1/3 Wahrscheinlichkeit) — Frage 2 an Chris.

### 6.3 Was passiert mit den Hockey-Rollen?

Stand des Branches `origin/claude/hockey-rollen-28-11` (`hockey-rollen-bau-28-11.md`): Rollen Scorer (O), Playmaker (P),
Defensive (D), Torwart (T) über die Slots; Abwehr-Kanal xGV; Torwart Pflicht ab 3 je Seite; Torwart-Basis je Feldgröße.

| Rolle im Spiel | im Shootout | Begründung |
|---|---|---|
| **Torwart** (Goaltender-Slot) | bleibt Torwart, unverändert | dieselbe Güte-Formel, dieselbe Ermüdung |
| **Scorer** (Finisher, Power Forward) | Schütze | sein Fokus „Abschluss“ passt; kein Sonderbonus |
| **Playmaker** (Playmaker, Transition) | Schütze | ohne Pass kein Playmaker-Verhalten |
| **Defensive** (Defensive Wall) | Schütze | ohne Gegenspieler keine Abwehr; sein KÖRPER-Rezept (Health/Power/Torment) trägt über Härte und Genauigkeit trotzdem |

**Die Rollen ruhen im Shootout, sie werden nicht umgedeutet.** Slot-Aufschläge der Eignung bleiben, wie sie sind (die
Einsatzliste verspricht sonst etwas anderes, als gebucht wird); Rollen-Marke an der Figur und die Boxscore-Spalten xGV/O/D
entfallen, dafür Tore/Schüsse/xG/Paraden. Die **Reihenfolge der Schützen** ist die Slot-Reihenfolge der Einsatzliste. Die
Einsatzliste zeigt im Shootout-Modus den Hinweis „Shootout: ein Torwart, alle anderen schießen; Rollen ruhen“ und die Marke
des Wertungsmodus. Neu zu entscheiden hat der Manager nur eines: **wer ins Tor geht** — im Shootout wiegt das schwerer als im
Spiel, weil der Torwart nicht schießt.

Die beiden Arbeiten stören sich nicht: der Shootout ist ein eigener Baupfad und liest vom Rollen-Paket nur die Torwart-Güte.
Er sollte **nach** dem Merge der Hockey-Rollen gebaut werden, damit `hockeyFormatFuer` als gemeinsamer Reiseweg schon steht.

### 6.4 Mehrspieler, KI, Delegation

Keine neuen Entscheidungen außer der Torwart-Wahl, die schon heute über die Einsatzliste läuft (delegierbar wie bisher). Die
KI stellt für den Shootout nach Shootout-Wert auf: Torwart = höchste Güte unter denen, deren Schützenwert am wenigsten fehlt
(Kosten-Nutzen statt „bester PARADE-Wert“). Kein Zustand je Manager, kein neuer Schreibweg.

## 7. Mockup

`public/mockups/hockey-shootout-29-11.html`, klickbar, im Stil des Arena-HUD (#1779) mit dem Rahmen der Mockups vom 24.11.
(`modern-24-11/rahmen.css`, lokale Schriften).

- **Echt:** Teams und Kader aus dem Live-Abbild 24.11. (Death Peaches gegen Stronghold Crusaders, Spieltag 12), Hockey-Eignung
  und Attribute, Portraits, die PixelLab-Figuren mit `walk` / `angriff` / `treffer`, Kulisse `hockey/eis`, Tor und Puck.
- **Beispiel:** der Spielverlauf — aus demselben Zufallsmodell wie das Mess-Skript (Budget-Rezept, 20 s), nicht aus dem Motor.
  Impact- und E1-Zahlen sind Beispielrechnungen.
- **Platzhalter (CSS):** Hütchen, Torlicht, Schusslinie, Torraum, Bank — im Bau PixelLab-Requisiten (Abschnitt 5).
- Bedienung: Leertaste Start/Pause · T Tempo · N nächster Schütze · R Regeln · E Endstand · H HUD klein; die zehn Felder
  „Ablauf“ springen zum jeweiligen Fenster; oben Umschalter Team-Score / Solo-Duelle.
- URL: `?t=0..1` hält an, `?wm=solo`, `?blatt=regeln|end`, `?still=1` ohne graue Leiste.

Bilder und Sichtprüfung: Abschnitt 10.

## 8. Offene Fragen an Chris

1. **Zeitfenster 20 s** — einverstanden, oder lieber 30 s (längeres Spiel, 5:40 statt 4:00, keine bessere Rangtreue)?
2. **Wer wählt:** Spielplan je Saison für die ganze Liga (Empfehlung) — und wie oft? Vorschlag: frühestens ab Saison 2, etwa
   jede zweite oder dritte Saison Shootout statt Spiel.
3. **Spielerwert:** ¼ Tore + ¾ Schussqualität (xG) — in Ordnung, dass der Impact nicht 1:1 den Toren folgt? Mit reinen Toren
   erreicht der Modus die Mindestschranke 0,75 nicht (Modell 0,53).
4. **Feldgrößen 2 bis 4:** zwei Durchgänge (jeder schießt zweimal) — oder ein Durchgang mit 30 s?
5. **Torwart:** fester Torwart, der nicht selbst schießt (Empfehlung) — oder soll der Torwart am Ende auch ein Fenster bekommen
   (dann müsste ein Feldspieler kurz ins Tor)?
6. **Solo-Duelle** für den Shootout zulassen (Schütze gegen Schütze, Torwart gegen Torwart)? Hockey wäre dann die elfte
   Disziplin mit beiden Wertungsmodi.
7. **Entfernung belohnen?** Empfehlung: nein, jedes Tor zählt 1 (ein Maß). Die NHL gibt 2 Punkte von der blauen Linie.
8. **Requisiten** (Hütchen, Torlicht, Halbfeld-Kulisse, Bank; etwa 9–11 Generationen) bestellen, sobald „bau das“ kommt?

## 9. Aufwand (Schätzung, falls „bau das“)

| Paket | Inhalt | Umfang |
|---|---|---|
| A · Motor | `baueHockeyShootout()` (Fenster, Puck-Reihe, zwei Wege, Torwart-Güte/Ermüdung wiederverwendet), Spielerwert, Torwart-Anker je Feldgröße, Node-Motor und Chromium-Runner | groß (Opus-Review, weil Wertung) |
| B · Abnahme | rho je Spiel und je Feldgröße (`miss-alle-disziplinen.mjs`), Pp-Abweichung gegen das Budget-Rezept (`messe-arena-einfluss.mjs`), Fingerabdruck-Zeilen außerhalb von GESAMT, E1-/C2-Anker | mittel |
| C · Stempel | `lib/resolve/hockey-modus.ts`, Kader-Umschlag, Eingabe-Hash, Saisonwechsel, Schalter, Tests | klein bis mittel |
| D · Anzeige | Arena-Szene (Halbfeld, Bank, Reihe), HUD-Profil Shootout, Endstand/Boxscore, Einsatzliste- und Spielplan-Marke | mittel bis groß |
| E · Requisiten | 9–11 PixelLab-Generationen, Stilprobe, `quellen.json` | klein |
| F · Sichtprüfung | Bildfolgen 2560×1440 / 1920×1080 / 1710×1112, Bewegung (kein Springen beim Umdrehen, Puck am Schläger), Mockup-Abgleich drin / angepasst / fehlt | mittel |

Reihenfolge: A + B zuerst (wenn rho am Motor nicht hält, wird am Rezept gedreht, bevor Anzeige entsteht), dann C, D, E, F.
Voraussetzung: Hockey-Rollen (#Branch `claude/hockey-rollen-28-11`) sind gemergt.

## 10. Bilder und Sichtprüfung

Aufgenommen aus dem Mockup (Datei direkt, kein Dev-Server) mit Playwright-Chromium unter `flock /tmp/oly-aufnahme.lock`,
`?still=1` (ohne graue Demo-Leiste). In allen elf Aufnahmen ist `scrollWidth`/`scrollHeight` gleich dem Fenster — kein Scroll.

| Bild | Ansicht | Fenster |
|---|---|---|
| `01-runde-1920.jpg` | laufende Runde: Fenster 5 von 10, Schütze holt Puck 7, Uhr 5,9 s | 1920×1080 |
| `02-runde-2560.jpg` | dieselbe Szene | 2560×1440 |
| `03-runde-1710.jpg` | dieselbe Szene (MacBook, 16:10) | 1710×1112 |
| `04-tor-1920.jpg` | Tor: Torlicht an, Ruf „Tor!“, Schussreihe zeigt den Treffer | 1920×1080 |
| `05-parade-1920.jpg` | Parade: `treffer`-Animation am Torwart, Ruf „Parade“ | 1920×1080 |
| `06-ansage-1920.jpg` | Ansage vor dem Fenster mit Countdown | 1920×1080 |
| `07-endstand-1920.jpg`, `08-endstand-2560.jpg` | Endstand-Blatt mit beiden Tabellen | 1920×1080, 2560×1440 |
| `09-regeln-1920.jpg` | Regel-Blatt (Ablauf, Feldgrößen, Kanäle) | 1920×1080 |
| `10-solo-1920.jpg`, `11-solo-endstand-1920.jpg` | Wertungsmodus Solo-Duelle, laufend und Endstand | 1920×1080 |

**Korrekturschleife (selbst angesehen):**

| Befund in der ersten Aufnahme | Korrektur |
|---|---|
| Erstes Feld der Schussreihe sprang aus der Leiste (Klassenname `.tor` kollidierte mit dem Tor-Sprite) | Tor-Sprite heißt `.gtor` |
| Figuren zu klein, die Mitte des Bilds leer | Schütze/Torwart 10 rem, Bank 6,6 rem, Tor 16 rem; Bank und Laufbahn neu verteilt |
| Schusslinie als schräger, breiter Balken; Blätter (Endstand, Regeln) mit goldenen, verzerrten Zeilen | Klassen `.sl` und `.tb` gab es schon im Rahmen-CSS — umbenannt in `.sli` und `.stab` |
| Torwart-Feld: Paraden-Zahl lief riesig aus dem Feld | verschachtelte Hervorhebung getrennt gestaltet |
| Impact-Balken der Spielerkarten nur ein Punkt | Balken als Block gesetzt |
| Portrait fehlt (King Leoric hat im Repo keins) → weißer Kreis | Rückfall auf den Anfangsbuchstaben |
| Torlicht schwebte frei über der Torlinie | mit Stiel an den Torpfosten gesetzt |
| Regel-Blatt: Text lief in die Tabellen, Attribut-Spalte abgeschnitten | Umbruch erlaubt, Spalten neu verteilt |
| Fangquote wirkte mit 35 % wie ein Sieb | Grund-Torchance im Modell 0,36 → 0,30 (Skript und Mockup gleich) |

**Bewegung** (Bildfolge `12-bewegung-folge.jpg`: zehn Standbilder im Abstand von 0,45 s aus Fenster 3, selbst angesehen; aufgenommen vor der letzten Korrektur der Schusslinie, die dort noch breit und schräg ist):
der Schütze läuft stetig zwischen Schusslinie und Puck (kein Sprung beim Umdrehen, nur die Blickrichtung kippt), der Puck
läuft vor der Figur mit, verlässt sie in der `angriff`-Animation und landet im Tor, am Torwart oder daneben; der nächste Puck
der Reihe ist rot markiert, genommene Pucks verschwinden. Uhr und Name stehen über der Figur und verdecken die Reihe nicht.
**Offen für den Bau:** dieselbe Prüfung am Motor (das Mockup ist kein Motor); der Puck im Netz liegt vor dem Tor-Sprite statt
darin — im Bau braucht das Tor eine vordere Ebene; und Figuren mit großem Bild (Terratron) wirken in der `treffer`-Animation
kleiner als im Stand, weil die Bilder verschieden zugeschnitten sind (im Motor über die vorhandene Figuren-Skalierung gelöst).
