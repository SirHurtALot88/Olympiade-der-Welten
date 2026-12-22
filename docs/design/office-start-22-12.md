# Office, Startseite und der gemeinsame Kopf (Entwurf 22.12.)

Nur Mockup, kein Spielcode. Gebaut wird erst nach Chris' „bau das“.

## 1. Auftrag

Chris, 22.12.: „kannst du mit unseren neuen konzepten die wir haben mal agenten los senden die die seiten sichten und berichten
welche noch platz haben oder leer aussehen oder veraltet, damit diese noch weiter in unser cooles neues format mit den neuen
features gebracht werden?“ Dazu sein Bild vom Office: riesiger leerer Kopf, halb leere Zielkarten, unten abgeschnittene Texte,
schmale Textspalte.

Der Sichtungsbericht (`/mnt/project-files/abnahme/seiten-check-22-12/team-markt/BERICHT.md`, Abschnitte Start und Office) nennt
dieselben Punkte. Daraus wurden drei Aufgaben: ein gemeinsamer Kopf für alle Seiten, das Office mit allen sechs Kacheln, die
Startseite.

## 2. Wo es liegt

`public/mockups/office-neu-22-12/`

| Datei | Inhalt |
|---|---|
| `office.html` | Office, Schalter `?kachel=vorstand\|gespraech\|budget\|praemien\|bilanz\|kabine` |
| `start.html` | Startseite, Schalter `?verletzt=1` zeigt einen Verletzten |
| `kopf-beispiele.html` | Der Kopf in vier Formen: Office, Transfermarkt, Spielerprofil, Start |
| `rahmen.js`, `rahmen.css` | Der gemeinsame Kopf und die Leiste links |
| `office-ansichten.js`, `office.css`, `start.css` | Inhalt und Stil der Seiten |
| `basis.css`, `basis.js`, `listen.css` | Unverändert aus dem Saisonstand-Mockup (PR 3073) |

Bilder: `/mnt/project-files/office-neu/`. Beispielwerte: Well Done, Saison 1, nach Spieltag 4. Kader, Gehälter, Marktwerte und
Tabellenstand sind vom Spielstand abgelesen, einzelne Werte (Moral je Spieler, Ergebnisse der ersten drei Spieltage, Belastung)
sind ausgedacht.

## 3. Der gemeinsame Kopf

Eine flache Zeile, darunter die Kachelreihe der Seite. Kein grauer Kasten mehr um die Seite.

- **Links:** Bereich (klein, gold) und Titel der Seite, daneben die Reiter.
- **Rechts:** die vier Teamwerte schmal in einer Reihe (Kaderstärke, Kaderwert, Gehälter, Cash), dann Spieltag, Suche, Weiter.
- **Teamwerte:** jeder Wert hat seine heutige Auflistung im Hover. Cash zeigt die kleine Gewinn- und Verlustrechnung.
  Gehälter stehen groß je Saison und klein je Spieltag.
- **Weiter:** zwei Zeilen. Oben, was als Nächstes kommt, darunter, ob etwas aufhält.
- **Kachelreihe:** sechs Kacheln mit Titel, Wert und einem Satz. Im Office sind sie zugleich die Reiter.

### So übernimmt eine Seite den Kopf

Jede Seite ruft `rahmenSpiel({ gruppe, titel, … })` auf und füllt danach nur noch ihre Fläche. Im Spiel wird daraus eine
Komponente mit denselben Angaben. Es gibt vier Fälle, alle zu sehen in `kopf-beispiele.html`:

1. **Ohne Reiter** (Office, Start): nur `gruppe` und `titel`. Die Kacheln tragen den Inhalt. Wählt man mit ihnen die Ansicht,
   ist die gewählte Kachel gold umrandet und es gibt keine Reiterzeile.
2. **Reiter in der Kopfzeile** (Transfermarkt): `reiter` und `aktiv` dazu. Das geht bis etwa sechs kurze Reiter. Faustregel:
   Titel und Reiter zusammen dürfen die linke Hälfte der Zeile nicht verlassen. Lange Namen kürzen („Wechsel zur Mitte“).
3. **Zweite Reiterzeile** (Spielerprofil): `zeile2: { links, reiter, aktiv, rechts }`. Eine schmale Zeile unter dem Kopf für
   mehr als sechs Reiter. Links steht das Blättern („6 von 13“), rechts stehen die Schalter und Knöpfe der Seite
   (Liga 1 oder Absolut, Vergleichen, Auf die Transferliste). Die Zeile kostet 2,5 Einheiten Höhe, die Seite muss sie abziehen.
4. **Zurück** (Spielerprofil, Teamprofil, alles, was man von woanders öffnet): `zurueck: "Team"`. Der Knopf steht links vom Titel
   und führt dorthin zurück, wo man herkam. Der Titel ist dann der Name des Spielers oder Teams.

Regeln für alle Fälle:

- Schalter und Filter der Seite gehören nicht in die Kopfzeile. Sie stehen in der zweiten Zeile oder in der Tafel, die sie steuern.
- Die Kachelreihe zeigt höchstens sechs Kacheln. Jede hat einen Hover mit der Aufschlüsselung.
- Die vier Teamwerte, Spieltag und Weiter sehen auf jeder Seite gleich aus und stehen an derselben Stelle.
- In der Leiste links leuchtet die Seite, von der man kommt (`nav`), wenn die Seite selbst dort keinen Eintrag hat.
- Baustein im Spiel bleibt `components/foundation/broadcast/Kennzahl.tsx`, damit es bei einem Kachel-Layout bleibt.

## 4. Office

Die sechs Kacheln oben sind die Reiter: Vorstand, Gespräch, Budget, Prämien, Bilanz, Kabine. Jede zeigt schon ihren wichtigsten
Wert, bevor man sie öffnet.

- **Vorstand.** Links das Vertrauen mit Zeiger, was bis zur nächsten Stufe fehlt und was das Vertrauen freigibt. In der Mitte
  alle fünf Ziele als Liste ohne Rollen: Ziel, was noch fehlt (Rangleiste 1 bis 20 mit Zielbereich), Stand, und was es bei erfüllt
  und verfehlt fürs Vertrauen bringt. Darunter die Abrechnung am Saisonende in drei Fällen. Rechts Freigabe und Budgets, die
  Erklärung, warum 0,0 C für Ablösen frei sind, und fünf Wege zu mehr Spielraum.
- **Gespräch.** Die sechs Bitten als Zeilen mit Preis und einem Balken, der zeigt, ob das eigene Gewicht reicht. Links, was man
  dem Vorstand anbieten kann, rechts seine Einschätzung und was sich ändert, wenn er zustimmt.
- **Budget.** Die beiden Töpfe als Rechnung von oben nach unten, daneben, was vereinbart ist. Darunter die vier Hebel des
  Gesprächs mit der gewählten Stufe in Gold, der Zeitplan und wer am Tisch saß. Die rote „Ablehnung“ von heute ist ein ruhiger
  Hinweis geworden, wann man neu verhandeln kann.
- **Prämien.** Links die beiden Schalter mit Kosten und Wirkung je Stufe, in der Mitte der ganze Kader mit dem, was jeder bekäme,
  rechts der Gehaltstopf und die Antwort auf „Passt es in den Topf?“.
- **Bilanz.** Zeigt ab Spieltag 1 etwas: alle Neuzugänge mit Ablöse, Einsätzen, Punkten je Einsatz gegen das Soll und dem
  Marktwert. Rechts, wie weit es bis zum ersten Urteil ist und wie es heute ausfiele.
- **Kabine.** Übernimmt die Kapitän-Ansicht der Team-Seite, damit es sie nur einmal gibt: Kapitän, Vize und was die Binde kann,
  die Stimmung aller Spieler mit dem Grund, und was die Binde Spieltag für Spieltag bewirkt hat. Die alten „Front Office Notizen“
  wandern auf die Startseite unter „Was zu tun ist“.

Ein voller Kader hat 18 Plätze: 16 und zwei für Spieler bis 23. Zwölf ist das Minimum.

Anrede und Fürwörter kommen immer vom Spieler. Dorga ist eine Frau: „Der Vorstand hängt an Dorga. Sie soll bis zum Saisonende im
Kader bleiben.“

## 5. Startseite

Sechs Kacheln (Tabelle, nächstes Spiel, zu tun, Sponsorziel, Form, Verletzte), darunter drei Spalten und eine Leiste.

- **Nächstes Spiel:** beide Teams mit Platz und Bilanz, je Disziplin die Kaderstärke beider Seiten, der erwartete Anteil, die
  eigene Aufstellung und was auf dem Spiel steht.
- **Was zu tun ist:** eine Liste nach Dringlichkeit. Oben steht, was den Spieltag aufhält. Jede Zeile sagt, wohin sie führt.
- **Kasse:** der Stand nach jedem Spieltag als Linie. Durchgezogen ist, was war, gestrichelt die Hochrechnung bis zum Saisonende,
  dazu die Linie der Notrücklage. Der Hover zeigt je Spieltag Einnahmen und Gehälter.
- **Sponsorziel:** das Ziel als Satz, eine Rangleiste mit Zielbereich und die Prämien nach Tabellenplatz.
- **Tabelle:** der Ausschnitt rund um das eigene Team, mit Tabellenführer, Ziel des Vorstands, nächstem Gegner, Relegation
  (Platz 17 und 18 gegen Platz 4 und 3 der Liga 2) und Abstieg (Platz 19 und 20), nach `lib/season/aufstieg-playoff.ts`.
- **Form:** die letzten vier Spieltage, der letzte im Einzelnen, und wer im Kader im Aufwind oder im Tief ist.
- **Verletzte und Belastung:** wer fehlt und bis wann, darunter die am meisten belasteten Spieler.
- **Leiste unten:** der Rang der eigenen Kaderstärke in allen 20 Disziplinen. Die Disziplinen des nächsten Spieltags sind markiert.

## 6. Woher die Werte im Spiel kommen

| Was | Quelle |
|---|---|
| Office gesamt | `lib/finance/office-modell.ts` (`buildOfficeModell`) |
| Vorstandsziele | `seasonState.teamSeasonObjectives`, `lib/board/team-season-objectives-service.ts` |
| Gespräch, Bitten | `lib/finance/vorstand-gespraech.ts` |
| Budget, Hebel | `lib/finance/vorstand-budget-gespraech.ts`, `budget-hebel-tabellen.ts` |
| Prämien | `lib/finance/vorstand-praemien.ts` |
| Bilanz | `lib/board/transfer-bilanz.ts` |
| Kabine, Kapitän | `app/foundation/team-modern/TeamKapitaen.tsx`, `KapitaenWahl.tsx` |
| Startseite | `lib/foundation/startseite-modern*.ts` (`baueStartseiteModern`) |
| Kasse je Spieltag | kein gespeichertes Feld, gerechnet über `buildFinanzSeiteModell(...).verlauf` |
| Sponsorziele | `seasonState.sponsorContractsByTeamId[teamId].components[]`, `sterneZielStand()` |
| Verletzte, Belastung | `seasonState.playerAvailabilityState[]` |
| Zu tun | `seasonState.gameInboxItems`, `lib/foundation/game-flow-controller.ts` |
| Teamwerte im Kopf | `lib/foundation/kennzahl-karte.ts`, `kopf-cash-guv.ts` |

Mehrspieler: Alle Werte gehören zum aktiven Team des Betrachters (`activeManagerTeamId`). Im Mockup steht fest „Well Done“, im
Spiel nie ein fester Name.

## 7. Wo der Entwurf vom Spiel abweicht

1. **Abrechnung der Ziele.** Der Entwurf zählt in „Bleibt es wie heute“ jedes Ziel, das auf Kurs ist, als erfüllt, und das
   Saisonziel mit dem heutigen Platz (5,5 wird 6,2).
   Das Spiel zählt heute nur entschiedene Ziele und solche, die als gefährdet gespeichert sind (`office-modell.ts` ab Zeile 255,
   im Spielstand +0,2). Entscheidung des Koordinators: Der Entwurf bleibt so, das Spiel wird beim Einbau angepasst.
2. **Bilanz ab Spieltag 1.** Das Spiel zeigt die Bilanz erst nach dem ersten Urteil. Der Entwurf zeigt den laufenden Stand mit
   einem Soll je Spieler (Ablöse geteilt durch 20 als Punkte je Einsatz). Das Soll ist ein Vorschlag und braucht eine Regel.
3. **Kabine.** Die alte Kabine entfällt, die Kapitän-Ansicht zieht aus der Team-Seite hierher. Auf der Team-Seite bleibt ein
   Verweis.
4. **Kasse als Verlauf mit Hochrechnung.** Der Verlauf wird schon gerechnet, die gestrichelte Hochrechnung nimmt die Prognose
   aus dem Cash-Hover.
5. **Aufstellung auf der Startseite.** Neu ist die Reihe „Deine Aufstellung“ je Disziplin.

## 8. Offene Punkte

- **Vertrauen fürs Saisonziel, geklärt am 23.12.** Gebucht wird nach dem Platz am Saisonende: 0,1 plus 0,12 je Platz, den das
  Team besser steht als die Erwartung nach Kaderstärke (`getExpectationRankObjective`,
  `lib/board/team-season-objectives-service.ts` ab Zeile 680). Für Well Done (Erwartung Platz 13): Platz 8 bringt +0,7, Platz 13
  +0,1, Platz 20 kostet 0,7. Vorstand und Budget zeigen jetzt diese Werte. Zwei Fehler im Spiel, beim Einbau zu beheben:
  Das Office zeigt für dieses Ziel ±0 (`lib/finance/office-modell.ts`, Zeilen 196 und 197). Das Budget-Gespräch zeigt für die
  Stufe „Ziel des Vorstands“ +0,50 und −0,40 (`AMBITION_FOLGE`), dafür gibt es keine Buchung, es ist nur Anzeige. Die anderen
  Stufen (höher, tiefer, alles) buchen eigene Ziele zusätzlich.
- **Nebenbefund, ungeprüft:** `calculateBoardConfidence` rechnet die Ziel-Wirkungen schon laufend ein, die Abrechnung am
  Saisonende addiert sie erneut auf den gespeicherten Wert. Das könnte doppelt buchen und gehört vor dem Einbau geprüft.
- **„Punkte heute“ auf der Startseite.** Climbing hat 6 Plätze und Showcase 5, nach der Drei-Punkte-Regel wären 6 Punkte zu holen.
  Die Startseite im Spielstand nennt 5. Laut Koordinator sind 6 richtig, das Spiel wird beim Bau korrigiert.
- **MacBook (1710 × 1112).** Der Schirm ist höher als 16:9. Tabellen und Listen wachsen mit, in einigen Seitenspalten bleibt
  trotzdem Luft. Beim Einbau die Zeilenhöhe dort mitwachsen lassen.
- **Kacheln der anderen Seiten.** Für Transfermarkt und Spielerprofil sind nur Kopf und Kachelreihe gezeigt, nicht die Seiten.

## 9. Geprüft

Alle Ansichten in 1920 × 1080 und 1710 × 1112, Start und Budget zusätzlich in 2560 × 1440. Geprüft mit einem Skript auf Rollen
der Seite, abgeschnittenen Text, Überlauf und Überlappung, alle ohne Fund, und jede Aufnahme selbst angesehen.
