# Transfer-Bilanz des Vorstands (Fable, 07.12.)

Entwurf: Mockup und Erklärung. `app/`, `components/`, `lib/` und der Motor sind nicht angefasst, bei PixelLab ist nichts
bestellt (das Vorstands-Porträt `public/portraits/vorstand/antreiber-orc.png` gibt es schon).

Anlass, Chris am 07.12., wörtlich: „kennst du das spiel football executive 27? Das hat ein paar coole features wie zb dass nach
der Saisonhälfte wenn ein neuer transfer im team is dieser quasi bewertet wird und gezeigt wird er hatte x einsätze hat y tore
gemacht etc, das könnten wir doch mit nem neuen Spieler und den PPs etc auch machen, ne bewertung vom vorstand vom Transfer quasi“

Übernommen ist nur die Idee „der Vorstand bewertet Neuzugänge zur Halbzeit“. Name, Aufbau, Stufen und Rechnung sind eigene.

## Ansehen

| Was | Datei |
|---|---|
| Mockup, klickbar, läuft per Doppelklick | `public/mockups/transfer-bilanz-vorstand-07-12.html` |
| Bilder, 1920×1080 und 2560×1440 (dazu 1710×1112 für Ansicht 1 und 2), einfache Dichte | `docs/design/transfer-bilanz-vorstand-07-12/` |

Zustände per Adresse: `?ansicht=bilanz|detail|meldung`, `?spieler=brutta|camille|calista|akali`, `?still=1`.

| Bild | Zustand |
|---|---|
| `01-halbzeit-bilanz` | Übersicht: Vorstand spricht, Tabelle der vier Neuzugänge mit Urteil, drei Vergleichskarten, Rechenweg und Vertrauen |
| `02-detail-brutta` | Detailkarte „Volltreffer“ |
| `03-detail-calista` | Detailkarte „Enttäuschend“ (zehn Einsätze, aber nur einer in einer Lieblings-Disziplin) |
| `04-detail-akali` | Detailkarte „Noch kein Urteil“ (zwei Einsätze) |
| `05-meldung-und-karte` | Inbox-Meldung, Karte auf „Nach dem Spieltag 10“, Ablauf und Mehrspieler |

Alle Ansichten sind bei beiden Zielgrößen ohne Seitenscroll, ohne Überlappung und ohne gekappten Text geprüft (Skript-Prüfung
plus selbst angesehen).

### Was im Mockup echt ist und was nicht

Der echte Spielstand (Abbild aus `live-save` vom 07.12., nur als Kopie gelesen) steht in **Saison 2, Spieltag 2**. Die
Halbzeit gibt es dort noch nicht. Deshalb:

* **Echt:** Death Peaches; die vier Käufe der Saison 2 (Blood Cook Brutta, Camille, Calista, Akali) mit Klasse, Rasse, OVR,
  Ablöse, Gehalt, Laufzeit; der Bestandskader; die drei Abgänge nach Saison 1 mit ihren Saison-1-Zahlen; der Spielplan der
  Spieltage 1 bis 10; die PP von Spieltag 1; Vertrauen 6,9 (Freigabe 90 %); der Vorstandscharakter „Der Antreiber“ (Sparneigung
  2,05); Kasse 18,5 C; die 91 Käufe aller Teams in Saison 2 (Punktwolke).
* **Hochrechnung:** Einsätze und PP der Spieltage 2 bis 10. Je Disziplin stellt jedes Team seine besten N nach echter Eignung
  auf, die PP folgen dem Rang beider Ligen nach der echten PP-Verteilung von Spieltag 1. Ohne Form, Moral, Karten, Zufall.
* **Erfunden:** Marktwert jetzt, Moral-Werte, Camilles Verletzung, die Sätze des Vorstands, Gewichte und Schwellen, die
  Wirkung aufs Vertrauen.

## 1. Zweck

Eine Frage, zweimal je Saison beantwortet: **Haben sich meine Käufe gelohnt, und was hält der Vorstand davon?** Bisher sieht
man einen Neuzugang nur in den allgemeinen Listen. Die Bilanz stellt ihn gegen das, was man beim Kauf erwarten durfte.

## 2. Wann und wo

| Zeitpunkt | Was passiert |
|---|---|
| Kauf | Die Erwartung wird eingefroren (Abschnitt 4). |
| Spieltag 10 gebucht (Liga-Pause, `BELASTUNG_PAUSE_NACH_SPIELTAG`) | **Halbzeit-Bilanz** für alle 32 Teams, einmal je Saison, derselbe Haken wie Saisonpause und Ruhm-Gutscheine „halbzeit“. |
| Spieltag 20 gebucht | **Schlussbilanz**: endgültiges Urteil, Vertrauen wird gebucht, Eintrag in die Historie. |

Drei Orte, eine Quelle:

* **Inbox:** Meldung vom Absender Vorstand mit den Neuzugängen in je einer Zeile und Knopf zur Bilanz. Keine Antwort nötig.
* **„Nach dem Spieltag“:** an Spieltag 10 und 20 eine Karte neben „Liga-Pause“ und „Ruhm-Gutscheine“.
* **Office, neuer Reiter „Transfer-Bilanz“:** die dauerhafte Ansicht (Übersicht, Detailkarte je Spieler). Zwischen den zwei
  Terminen zeigt sie den zuletzt gebuchten Stand.

**Mehrspieler:** Die Bilanz hängt am Team, die Meldung am Besitzer (`ownerId`, `inboxGelesen[ownerId]`), die Ansicht am
aktiven Team (`activeManagerTeamId`). Chris, Franky und Ramona bekommen je ihre eigene. KI-Teams rechnen dasselbe ohne
Meldung. Kein Spieltag wartet auf die Bilanz; es gibt nichts zu delegieren, weil nichts entschieden wird.

**Neuzugang** ist jeder Kadereintrag mit `joinedSeasonId` gleich der laufenden Saison: Kauf im Fenster, Kauf aus der Liga,
in Saison 1 der Draft. Leihen von Spielern gibt es im Spiel nicht. Wer nach Spieltag 10 kommt, wird erst am Saisonende
bewertet. Wer vor dem Termin wieder verkauft wurde, steht mit dem Stand bis zum Verkauf in der Liste (sonst verschwindet ein
Fehlkauf durch Verkauf aus der Bilanz).

## 3. Was je Neuzugang gezeigt wird

Übersicht (sortierbare Tabelle, eine Zeile je Spieler): Urteil, Einsätze von 20 und wie oft Teambeste, PP gesamt, PP je
Einsatz mit Soll, Abweichung vom Soll, Kaderrang nach PP mit dem Rang beim Kauf, Top-10-Plätze der Liga, Ausfall in
Spieltagen, Ablöse, Marktwert jetzt, Wertzuwachs, Gehalt (groß je Saison, klein je Spieltag), PP je C Gehalt mit Liga-Median,
Moral am Kauftag und heute. Sortierung „bester zuerst“, bei Kosten das günstigste.

Darunter drei Karten: Erwartung gegen Ergebnis (Balken mit Soll-Marke), Preis-Leistung als Punktwolke aller Liga-Neuzugänge,
und die Gegenprobe „wer ging, wer kam“ (Idee: die Abgänge der letzten Saison gegen die Neuen).

Detailkarte: Porträt und Kaufdaten, alle 20 Disziplinen der Hinrunde als Raster (PP, Rang im Team, Rang beider Ligen, „nicht
aufgestellt“, „verletzt“), beste Disziplinen, Kaderrang nach PP mit der Linie „die besten 6“, die Tabelle „Erwartung beim Kauf
gegen heute“, der Rechenweg und **„Richtig eingesetzt?“**: die drei Lieblings-Disziplinen aus dem Profil und ob er sie
gespielt hat. Das trennt „schlechter Kauf“ von „falsch eingesetzt“ (Calista im Beispiel).

## 4. Erwartung und Urteil

**Erwartung beim Kauf** (eingefroren, damit spätere Kaderänderungen sie nicht verschieben):

| Maßstab | Erwartung | Ergebnis |
|---|---|---|
| Kaderrang | OVR-Rang im eigenen Kader am Kauftag | PP-Rang im Kader |
| PP je Einsatz | Liga-Median der Spieler im gleichen Marktwert-Band (±20 %) | eigene PP je Einsatz |
| PP je C Gehalt | Liga-Median aller Neuzugänge | eigene PP je C Gehalt der gespielten Saisonhälfte |
| Marktwert | Ablöse | Marktwert jetzt |
| Einsätze | Kaderschnitt | eigene Einsätze, Verletzungstage herausgerechnet |
| Moral | am Kauftag | heute |

**Bilanzwert 0 bis 100** aus vier Teilwerten, 50 heißt „genau wie erwartet“:

| Teil | Rechnung (Startwerte zum Messen) | Antreiber | Kaufmann | Kassenwart |
|---|---|---|---|---|
| Leistung | 50 + 100 × (Ist − Soll) / Soll | 55 % | 40 % | 30 % |
| Preis-Leistung | 50 × PP je C / Liga-Median | 15 % | 25 % | 30 % |
| Wertentwicklung | 50 + 4 × Wertänderung in % | 10 % | 20 % | 30 % |
| Einsatz | 50 × Einsätze / Kaderschnitt | 20 % | 15 % | 10 % |

Der Charakter kommt aus der bestehenden Funktion `gespraechCharakter` (Sparneigung), er bestimmt Gewichte und Ton. So zählt
für den Antreiber fast nur, was auf dem Platz passiert; der Kassenwart lobt auch einen Mitläufer, der an Wert gewinnt.

**Fünf Stufen:** Volltreffer (ab 70), Gut angelegt (58 bis 69), Solide (45 bis 57), Enttäuschend (30 bis 44), Fehlgriff
(unter 30). Unter 3 Einsätzen: **Noch kein Urteil** (dieselbe Mindestprobe wie in `player-board-trust-service.ts`); am
Saisonende wird mit dem geurteilt, was da ist. Die Stufe steht als Wort-Stempel, daneben keine zweite Notenskala; die Zahlen
stehen in ihren Spalten.

**Gesamtnote der Transferphase:** nach Ablöse gewichteter Schnitt der bewerteten Neuzugänge, dazu der Rang in der eigenen Liga
und klein gegen alle 32.

**Wirkung aufs Vertrauen (Vorschlag):** Volltreffer +0,30, Gut angelegt +0,15, Solide ±0, Enttäuschend −0,15, Fehlgriff −0,30.
Das liegt in der Größe eines einzelnen Vorstandsziels (dort ±0,2 bis ±0,6) und ist symmetrisch, damit der Liga-Schnitt nicht
kippt. Zur Halbzeit wird der Wert nur angesagt, gebucht wird einmal am Saisonende: nach zehn Spieltagen lief jede Disziplin
erst einmal, ein Spezialist hatte vielleicht drei passende Auftritte. Der Weg ist ausschließlich Vertrauen → Freigabe-Stufe.
**Keine Geldstrafe, keine Sperre, keine Kadergrößen-Bremse:** verkaufen bleibt immer erlaubt, ein Verkauf löscht das Urteil
nicht und bestraft auch nicht zusätzlich.

**Regel-Stempel:** `seasonState.transferBilanzRegel`, Abfrage nur über `transferBilanzFuer(gameState)` in
`lib/resolve/transfer-bilanz.ts`, anzulegen mit `node scripts/neue-regel.mjs transfer-bilanz --env OLY_TRANSFER_BILANZ`.
Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Rückweg `OLY_TRANSFER_BILANZ=aus` (neue Saisons),
Notbremse `=aus-sofort`, nur Server. Der Stempel schaltet die Vertrauenswirkung; die reine Anzeige kann ein zweiter Wert
(`anzeige`) schon in der laufenden Saison zeigen. Die Wertung der Disziplinen wird nicht berührt.

## 5. Gezeigt = gebucht: Datenquellen

Beim Buchen von Spieltag 10 und 20 wird je Team ein Datensatz gespeichert (`seasonState.transferBilanz[teamId][anlass]`:
Zeilen, Teilwerte, Urteil, angesagtes bzw. gebuchtes Vertrauen). Seite, Meldung und Karte lesen nur diesen Datensatz über eine
Funktion `baueTransferBilanz(gameState, teamId)`; die Buchung des Vertrauens liest dieselbe.

| Zahl | Quelle, vorhanden |
|---|---|
| Wer ist Neuzugang, Ablöse, Gehalt, Laufzeit | `rosters[].joinedSeasonId`, `purchasePrice`, `salary`, `contractLength`; `transfer_history` (`fee`, `marketValue` am Kauftag, `matchdayId`, `source`) |
| Einsätze, PP, Rang im Team, Rang der Liga, Top 10 | `seasonState.playerDisciplinePerformances[]` (`scoreContribution` ist die PP der gebuchten Skala, `rankInTeam`, `rankInDiscipline`, `isTop10`) |
| Summen je Spieler, beste Disziplin, Siege und Podien | dieselbe Verdichtung wie `seasonSnapshots[].playerPerformances` (`lib/foundation/snapshot-player-performance.ts`, `lib/season/player-discipline-laufbahn.ts`), nur für die laufende Saison |
| Marktwert jetzt | `player.marketValue` / `roster.currentValue` |
| Verletzungstage | `seasonState.injuryEvents`, `playerAvailabilityState` |
| Moral heute | `buildTeamMoraleMap` |
| Vertrauen, Stufe, Charakter | `seasonState.boardConfidence`, `stufeFuerVertrauen`, `gespraechCharakter` |
| Lieblings-Disziplinen | `player.preferredDisciplineIds` |
| Kaderrang, beste 6 | `KADER_TOP_ANZAHL`, `lib/market/transfermarkt-kaderstaerke.ts` |
| Medaillen | `medaillenRegel` (nur Schlussbilanz, die Medaillen gibt es erst am Saisonende) |

**Neu zu rechnen oder zu speichern:**

1. **Erwartung am Kauftag einfrieren** (OVR-Rang im Kader, Marktwert-Band, Moral): kleiner Zusatz am Kadereintrag oder am
   Transfereintrag. Für Käufe vor dem Bau wird sie einmalig nachgerechnet (OVR und Ablöse sind gespeichert, Moral fehlt dann).
2. **Soll-PP je Einsatz** (Liga-Median im Marktwert-Band) und **Liga-Median PP je C Gehalt**: reine Auswertung der
   vorhandenen Leistungszeilen, zum Termin gerechnet und mitgespeichert.
3. **Teilwerte, Bilanzwert, Stufe, Gesamtnote, Rang der Transferphase.**
4. **Texte des Vorstands:** je Charakter und Stufe ein paar Satzbausteine mit Zahlen, fest ohne Würfel.
5. **Vertrauensbuchung** am Saisonende über den bestehenden Weg der Vorstandsziele.

Form- und Moral-**Verlauf** je Spieltag wird nicht gespeichert (es gibt nur den Vorwert); gezeigt wird deshalb „Kauf gegen
heute“, kein Verlauf. Scouting-Nebel: fremde Teams sehen von einer Bilanz nur den Rang der Transferphase.

## 6. Offene Entscheidungen für Chris

1. **Wirkt die Bilanz aufs Vertrauen?** Empfehlung: **ja, klein** (±0,30 je Saison, Stufen wie oben), gebucht nur am
   Saisonende, mit Stempel und Rückweg. Ohne Wirkung bleibt es eine hübsche Statistik.
2. **Halbzeit nur ansagen oder schon buchen?** Empfehlung: **nur ansagen.** Nach zehn Spieltagen lief jede Disziplin einmal,
   das Urteil ist noch zu wacklig für eine Buchung.
3. **Gewichte je Vorstandscharakter?** Empfehlung: **ja** (Tabelle in Abschnitt 4). Das gibt dem Charakter eine zweite
   Aufgabe neben dem Gespräch und macht denselben Kauf je Team verschieden gut.
4. **Saison 1: zählt der Draft als Transferphase?** Empfehlung: **anzeigen ja, Vertrauen nein.** In Saison 1 ist der ganze
   Kader neu; die Bilanz zeigt dann die drei besten und drei schwächsten Picks, bucht aber nichts.
5. **Sehen andere den Rang meiner Transferphase?** Empfehlung: **ja, nur den Rang** (Liga-Vergleich, wie die Kaderstärke als
   grobe Stufe), keine Einzelurteile fremder Spieler.

Selbst entschieden und hier nur vermerkt: Mindestprobe 3 Einsätze; verkaufte Neuzugänge bleiben in der Bilanz; die KI ändert
ihr Verkaufsverhalten nicht wegen des Urteils (die Verkaufsabwägung kennt Leistung und Wert schon, sonst zählte beides doppelt).

## 7. Aufwand

| Paket | Inhalt | Schätzung |
|---|---|---|
| A | Modell `baueTransferBilanz`, Erwartung einfrieren, Liga-Mediane, Teilwerte, Stufen, Tests | 1 Tag Sonnet |
| B | Buchung an Spieltag 10 und 20 für 32 Teams, Regel-Stempel mit Rückweg, Vertrauensbuchung, Tests, Messlauf 32 KI-Teams (Verteilung der Stufen, Liga-Schnitt der Wirkung nahe 0) | 1 Tag Sonnet, Review Opus |
| C | Office-Reiter mit Übersicht und Detailkarte nach Mockup, Abgleich 1920 und 2560 am echten Spielstand | 1,5 Tage Sonnet |
| D | Inbox-Meldung, Karte auf „Nach dem Spieltag“, Vorstandstexte je Charakter, Historie-Eintrag | 0,5 bis 1 Tag Sonnet |

Zusammen rund vier Arbeitstage. A und C allein (nur Anzeige, ohne Vertrauen) wären in gut zwei Tagen im Spiel. Die Gewichte
und Schwellen sind Startwerte: nach dem Messlauf in B sollte etwa jede zehnte Bilanz ein Volltreffer und jede zehnte ein
Fehlgriff sein.
