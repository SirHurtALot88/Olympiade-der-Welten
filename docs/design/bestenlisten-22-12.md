# Bestenlisten: ewige Listen, Liga-Leaders, Awards der Saison (Mockups, 22.12.)

Nur Entwurf mit Beispielwerten, **kein Einbau**. Vorbild im Stil sind die Profilseiten (`docs/design/profilseiten-22-12.md`) und die Karriereseite (`docs/design/karriereseite-22-12.md`).

## 1. Auftrag (Chris, wörtlich)

22.12., 21:00 UTC:

> Okay, das mit der Leistung sieht schon mal sehr gut aus als eigener Writer, finde ich top. Auf der Basis müssen wir zum Beispiel auch das mit den Leaders von der Liga mal aufbereiten, weil jetzt haben wir eine viel bessere, coolere Datenbasis. Dann, wenn wir das ja alles tracken, müssten wir auch tracken können, wer waren wirklich von allen Spielern dann die Top, keine Ahnung, 25 in den jeweiligen Disziplinen über die Jahre und so weiter, All-Time Player Points, All-Time Medaillen, wo zum Beispiel die Medaille Gold 5 Punkte, Silber 3 Punkte, Bronze 1 Punkt und von mir aus auch noch die Top 10, 25 und 50 mit so Kommastellen irgendwie da eingerechnet. Das finde ich halt cool, so eine All-Time Player Liste und so, und für Teams genau das Gleiche, fände ich mega.

22.12., 21:06 UTC:

> Also statmäßig muss ich wirklich sagen, gefallen mir die verschiedenen Reiter wirklich sehr gut. Wüsste ich jetzt auf Anhieb gar nichts zu verbessern. Gerade Leistung und Awards, da kann man sehr gut mitarbeiten und das auch so ein bisschen auf die Spieler und die Liga dann oder die Teams auslagern, indem man sagt, man macht da passend für die das mit den League Leaders und da auch die Awards von der Saison, dass man gucken kann, wer hat was bekommen und so. Das wäre mega.

22.12., 21:46 UTC, nach Sichtung der vier Entwürfe:

> awards sollten auch punkte geben zumindest die großen wie MVP, all star, most improved und für den sieger in POW SPE MEN SOC jeweils? sonst gefällt mir die ewige rangliste schon
>
> bei den teams müssten wir ne ewige tabelle von 1. und 2. liga separat haben - spieler gehen zusammen oder die 2. liga muss anders gewertet sein mit punkten halbiert oder so? oder geht das klar weil sich dort alle stats auf player beziehen?
>
> bei dem hover würde ich noch unsere farben ergänzen ansosnten finde ich das alles gut!

Daraus eingearbeitet: Award-Punkte (Abschnitt 4), je Liga eine eigene ewige Tabelle (3.2), Farben in den Hover-Auflistungen (3.5).

Regeln aus dem Auftrag: hinter jedem Wert steht im Hover die Auflistung; bei 1920 × 1080 kein Seitenscroll, lange Listen rollen im Kasten; erklärende Texte nur im Hover; nichts zählt doppelt.

## 2. Vorschlag: EINE Bestenliste

Heute liegen die Listen an vier Stellen (Stand der Bestandsaufnahme vom 22.12.): die Saison-Leaders (`LeadersModern.tsx`), unter Historie „Rekorde & Legenden“ (`LeagueLeadersNewLook.tsx` mit `nurMehrsaison`: Karriere-Bestenliste, Ewige Tabelle, Ewige Bestwerte nach Disziplin), die Team-Historie (`HistorieTeamHistorie.tsx`) und die Medaillen der Teams (`TeamMedaillen.tsx`).

Vorschlag: eine Seite **Bestenliste** mit dem Schalter **Saison 9 / Ewig** und den Reitern **Spieler, Teams, Awards, Rekorde**. Wer auf „Ewig“ schaltet, sieht dieselbe Aufteilung mit allen Saisons. Die vier heutigen Spieler-Ewiglisten gehen darin auf, „Rekorde“ bleibt der Platz für das Rekordbuch (nicht Teil dieses Entwurfs).

| Seite | Datei | Schalter |
|---|---|---|
| Spieler ewig | `public/mockups/bestenlisten-22-12/ewig-spieler.html` | `?wertung=pp|mp`, `?dis=`, `?dw=pp|mp|schnitt`, `?zeige=alle|aktiv|frueher|mein`, `?ber=` |
| Teams ewig | `ewig-teams.html` | `?liga=1|2` (Tabelle der Liga 1 oder 2), `?wertung=punkte|titel|pp|mp`, `?dis=`, `?dw=pp|mp` |
| Liga-Leaders der Saison | `saison-spieler.html` | `?wertung=pp|schnitt|erw|mp`, `?dis=`, `?dw=pp|mp`, `?zeige=alle|liga1|liga2|mein`, `?ber=` |
| Awards der Saison | `saison-awards.html` | `?s=1..9` (Standard 8), `?spiegel=ewig` |

Gemeinsam: `basis.css`, `basis.js` (Rahmen, Hover, Disziplinen), `listen.css` (Liste mit festem Kopf), `daten.js` (erzeugte Beispielwelt mit festem Zufall: 40 Teams, 9 Saisons, laufende Saison nach 13 von 20 Spieltagen).

## 3. Die vier Seiten

### 3.1 Spieler ewig

- **Kopf:** acht Kacheln mit den Bestmarken (Player Points, Medaillenpunkte, Gold, Einsätze, beste Saison, bester Schnitt, eigenes Team). Hover: jeweils die ersten sechs.
- **Ewige Rangliste (links, die ersten 100, rollt):** Rang, Spieler, Stationen, Saisons, Einsätze, Player Points, Ø je Einsatz, beste Saison, Verlauf S1 bis S9, Medaillenpunkte, Gold, Silber, Bronze, Top 10/25/50, Spieler des Spieltags, Awards, Meisterschalen. Jede Spalte sortiert.
- **Top 25 je Disziplin (rechts):** Auswahl aller 20 Disziplinen, Wertung nach Player Points, Medaillen oder Ø je Einsatz.
- **Frühere Leben:** Nach einer Wiedergeburt beginnt die Zählung neu. Jedes Leben ist ein eigener Eintrag mit Schild („1. Leben“, „2. Leben“), ebenso „Ausland“ für Spieler, die die Liga verlassen haben.

### 3.2 Teams ewig

- **Zwei ewige Tabellen, Liga 1 und Liga 2 (Chris, 22.12.).** Jede zählt nur die Saisons, die ein Team in dieser Liga gespielt hat: Tabellenpunkte, Ø je Saison, Bilanz 3P-2P-U-N, Titel, bestes Jahr. Es wird nichts halbiert und nichts gemischt. Ein Team, das in beiden Ligen war, steht in beiden Tabellen.
- **Player Points und Disziplin-Medaillen zählen über beide Ligen**, weil an jedem Spieltag beide Ligen im selben Starterfeld antreten (`docs/regeln/wertung-spieler.md`: Player Points werden je Disziplin und Spieltag über beide Ligen verteilt). Aus demselben Grund bleiben die Spieler in EINER Liste.
- **Kopf:** Rekordmeister, meiste Tabellenpunkte und beste Saison der gewählten Liga, dazu Player Points, Medaillenpunkte und Gold über beide Ligen, eigenes Team.
- **Spalten:** Liga heute, Saisons in dieser Liga, Tabellenpunkte, Ø je Saison, Bilanz 3P-2P-U-N, Weg durch die Ligen S1 bis S9 (Säulen, die andere Liga dunkel), Titel, Aufstiege, Abstiege, bestes Jahr, Player Points, Medaillenpunkte, Gold, Silber, Bronze, Top 5, Top 10.
- **Top 25 je Disziplin (rechts):** dieselben Werte je Disziplin samt bestem Jahr.
- Hover: Saison für Saison hinter jeder Zahl, „Die Besten im Trikot“ hinter dem Teamnamen.

### 3.3 Liga-Leaders der Saison

Dieselbe Datenbasis wie die Leistungsseite im Profil, für die ganze Liga.

- **Kopf:** Stand der Saison (Hover: Spielplan), meiste Player Points, bester Schnitt, Medaillenpunkte, am weitesten über Erwartung, in Form (letzte 3 Spieltage), Spieler des letzten Spieltags, eigenes Team.
- **Liste (links, die ersten 100):** Rang, Veränderung seit dem letzten Spieltag, Spieler, Team, Liga, Einsätze, Player Points, Ø je Einsatz, gegen die Erwartung, Spieltag für Spieltag (Säulen), Player Points je Bereich (POW, SPE, MEN, SOC), Medaillenpunkte, Gold, Silber, Bronze, Top 10/25/50, Spieler des Spieltags, Hochrechnung aufs Saisonende.
- **Die Besten je Disziplin (rechts):** je Disziplin die ersten 25 der Saison mit Plätzen und dem Rang in der ewigen Wertung.
- Der Reiter „Teams“ in der Saison-Ansicht ist nicht gezeichnet. Er wäre die heutige Tabelle mit denselben Spalten wie die ewige Tabelle.

### 3.4 Awards der Saison

- **Saison-Wahl (oben):** neun Kacheln, jede zeigt Meister und MVP. Die laufende Saison zeigt den Zwischenstand („Im Rennen“).
- **Awards der Spieler:** je Award eine Karte mit den ersten drei und ihrem Wert. Hover auf dem Titel: alle Sieger der früheren Saisons. Hover auf der Karte: Messgröße und Vorsprung.
- **All-Star-Team:** die besten drei je Bereich.
- **Awards der Teams:** je Award die ersten drei mit Wert.
- **Wer hat wie viele geholt:** je Team die Awards seiner Spieler, All-Star-Plätze, Team-Awards, Summe und zweite/dritte Plätze. Umschaltbar auf „Alle Saisons“.

Die Award-Namen im Mockup sind Beispiele (MVP, Bester je Bereich, Spieler des Spieltags, Disziplin-Monster, Allrounder, Aufsteiger, Rookie, Neuzugang; Meisterschale, Meister der Liga 2, Medaillenspiegel, Team-Punkte-Krone, Farbmeister je Bereich, Aufsteiger des Jahres). Beim Einbau gilt der Katalog des Spiels.

### 3.5 Farben in den Hover-Auflistungen

Chris, 22.12.: „bei dem hover würde ich noch unsere farben ergänzen“. In allen Auflistungen gilt jetzt:

- **Wertestufen** (blau, grün, gelb, orange, rot) für Player Points je Einsatz, Player Points je Saison (laufende Saison hochgerechnet), Ø je Einsatz und Plätze von Teams (Platz unter 20 in der Liga, unter 40 in der Disziplin).
- **Bereichsfarben** POW, SPE, MEN, SOC als Strich vor jeder Disziplin.
- **Medaillenfarben** als Punkt vor Platz 1 bis 3.
- **Grün und Rot** für besser oder schlechter als erwartet, Auf- und Abstieg.

## 4. Medaillen-Wertung (Vorschlag)

### Spieler

Gezählt wird der Platz im ganzen Starterfeld eines Spieltags, beide Ligen zusammen.

| Platz | Punkte |
|---|---|
| 1 (Gold) | 5 |
| 2 (Silber) | 3 |
| 3 (Bronze) | 1 |
| 4 bis 10 | 0,5 |
| 11 bis 25 | 0,2 |
| 26 bis 50 | 0,1 |

**Nichts zählt doppelt:** Jeder Einsatz zählt einmal, in seiner besten Stufe. Die Zähler im Spiel (`top10`, `top25`, `top50`, seit PR 3054) enthalten die besseren Plätze, deshalb die Formel:

`5·Gold + 3·Silber + 1·Bronze + 0,5·(top10 − Medaillen) + 0,2·(top25 − top10) + 0,1·(top50 − top25)`

### Award-Punkte (Chris, 22.12.)

Awards geben Punkte in derselben Wertung. Nur der Sieger bekommt sie, beim All-Star-Team alle drei je Bereich.

| Award | Punkte |
|---|---|
| MVP der Saison | 10 |
| Bester in Power, Speed, Mental, Social | je 5 |
| Aufsteiger (most improved) | 5 |
| All-Star-Team | 3 |

Die Spalte „Punkte“ der ewigen Rangliste ist die Summe aus Plätzen und Awards; der Hover zeigt beide Teile getrennt. Die übrigen Awards (Rookie, Neuzugang, Disziplin-Monster, Allrounder, Spieler des Spieltags) geben im Entwurf keine Punkte. Die Liga-Leaders der laufenden Saison zeigen nur die Punkte aus den Plätzen, die Award-Punkte kommen am Saisonende dazu. Je Disziplin (Top 25) zählen nur die Plätze.

### Teams

Je Saison gibt es in jeder der 20 Disziplinen eine Wertung über alle 40 Teams (Player Points des Teams in dieser Disziplin). Platz 1 bis 3 sind Gold, Silber, Bronze mit 5 / 3 / 1. Dahinter, weil es nur 40 Teams sind, engere Stufen: Platz 4 und 5 = 0,5, Platz 6 bis 10 = 0,2, Platz 11 bis 20 = 0,1. Die laufende Saison wird am Saisonende gewertet.

Abgrenzung zum Bestand: Heute haben Team-Medaillen zwei Bedeutungen (Saison-Endplätze 1 bis 3 und Disziplin-Medaillen), und `MEDAILLEN_GEWICHT` in `lib/awards/awards-historie.ts` wertet Liga 1 mit 10/6/2 und Liga 2 mit 5/3/1. Der Vorschlag hier wertet nur die Disziplin-Wertungen und beide Ligen in einem Feld. Die Saison-Endplätze stehen als Titel, Auf- und Abstiege daneben.

## 5. Werteliste

**A. Vorhanden (laut Bestandsaufnahme):** je Saison `seasonSnapshots[].playerPerformances[]` mit `disciplineBreakdown[].totalContribution` (Player Points je Disziplin), `teamBreakdown[]`, `laufbahn` (Gold, Podien, seit PR 3054 auch Silber, Bronze, Top 10/25/50). Awards der Saison über `berechneAwards` (liefert die ersten drei). Tabellenplätze und Meister je Saison.

**B. Aus Vorhandenem zu rechnen:** Player Points gesamt, je Saison, je Disziplin, je Bereich; Ø je Einsatz; beste Saison; Medaillenpunkte nach der Formel oben; Top 25 je Disziplin; Player Points der Teams; Team-Wertung je Disziplin und Saison (Summe der Spieler je Klub).

**C. Neu mitzuschreiben (Einbau):**

- **Leben je Saison.** Frühere Leben verschmelzen heute unter der `playerId` und sind nur über `lebenslauf.fruehere` trennbar. Für eigene Einträge je Leben braucht die Saisonzeile das Leben.
- **Bilanz 3P-2P-U-N je Team und Saison** und die **Player Points je Klub und Disziplin** fest im Archiv, statt sie bei jedem Aufruf aus den Spielern zu summieren (nach einem Wechsel in der Saison stimmt die Summe sonst nicht).
- **Auf- und Abstieg je Saison** als Feld an der Team-Saisonzeile.
- **Erwartete Player Points je Einsatz** (kommt mit dem Einbau der Leistungsseite; alte Einsätze zeigen „–“).
- **Spieltag-Verlauf der laufenden Saison** je Spieler (Platz, Player Points, Spieler des Spieltags je Spieltag), auch für die Veränderung seit dem letzten Spieltag.
- **Ganze Award-Ranglisten** statt nur der ersten drei, wenn „Rang 11“ gezeigt werden soll, und die Award-Ergebnisse je Saison fest gespeichert.

**D. Alte Saisons:** Silber, Bronze und Top 10/25/50 gibt es erst ab PR 3054. Für ältere Saisons zeigen die Listen in diesen Spalten „–“ und keine 0; die Medaillenpunkte solcher Saisons rechnen nur mit Gold. Die Player-Points-Skala hat zwischen Saisons gewechselt (alt und C2); ewige Summen über den Wechsel hinweg brauchen einen Hinweis im Hover oder eine Umrechnung.

**E. Gibt es nicht:** Zeit im Ausland (nur die laufende Saison ist bekannt, Ligaplatz höchstens fünf Jahre). Die ewige Liste wertet deshalb nur die Einsätze in der Olympiade.

Technik-Hinweis: Die Kurzfassung des Spielstands im Browser enthält kein `disciplineBreakdown`; das volle Archiv wird je Ansicht nachgeladen. Die ewigen Listen sollten am Saisonwechsel einmal gerechnet und gespeichert werden.

## 6. Entschieden und offen

Entschieden mit Chris' Rückmeldung vom 22.12., 21:46 UTC („ansonsten finde ich das alles gut“):

1. Stufen der Spieler-Wertung 5 / 3 / 1 / 0,5 / 0,2 / 0,1 bleiben, dazu die Award-Punkte.
2. Teams: je Liga eine eigene ewige Tabelle. Spieler bleiben zusammen.
3. Frühere Leben bleiben eigene Einträge.
4. Farben in den Hover-Auflistungen.

Noch nicht ausdrücklich bestätigt, im Entwurf so gezeigt:

- Die Höhe der Award-Punkte (10 / 5 / 5 / 3) ist ein Vorschlag.
- Disziplin-Medaillen der Teams: Saisonwertung je Disziplin über alle 40 Teams (5 / 3 / 1, dahinter 0,5 / 0,2 / 0,1).

Für den Einbau zusätzlich mitzuschreiben: Award-Punkte je Spieler und Saison, Tabellenpunkte und Bilanz je Team, Saison UND Liga.

## 7. Bilder und Rezept

Bilder: `/mnt/project-files/bestenlisten/` (1- Spieler ewig, 2- Teams ewig, 3- Liga-Leaders, 4- Awards; je 1920 × 1080, 2560 × 1440, MacBook 1710 × 1112 und Hover-Aufnahmen).

Geprüft je Seite und Schalter bei allen drei Größen: kein Seitenscroll, kein Überlauf, kein gekürzter Text, keine Skriptfehler (Playwright gegen einen kleinen Datei-Server auf `public/`).
