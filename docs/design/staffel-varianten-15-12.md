# Staffel: Große Staffel (D) und drei Reserve-Varianten (15.12.)

Mockup: `public/mockups/staffel-varianten-15-12.html` (Reiter D, A, B, C; D öffnet zuerst). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8. Das hier ist ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet.

## Worum es geht

Chris (15.12.): Die Staffel war langweilig, weil jeder in seiner Bahn läuft. Maßstab ist, dass man vier bis sechs Minuten gern zuschaut, ohne zu spulen. Die Staffel ist die Vier-Team-Disziplin der Kategorie Speed (vier Teams gleichzeitig, Punkte 2-1-0-0). Vorgaben: nicht nur Oval (Chris, 14.12.), keine Hindernisse (die hat der Spurt), jede gerechnete Aktion ist sichtbar, Kontakt nur bei echter Nähe.

## Variante D · Große Staffel (Chris' Hauptrichtung, 15.12.)

Chris (15.12.): „Früher war die Staffel immer unser krasses Highlight. Das war die eine Diszi, in der alle 16 Teams gegeneinander angetreten sind, ein Rundkurs mit Überrundungen, eine riesige Strecke, die dann aber zum Beispiel 6 Minuten dauert.“ Und: „THE ONE Variante, da sind einfach immer ALLE Teams der Liga beteiligt, die 2. Diszi läuft normal, aber bei Staffel sind alle am Start.“ A, B und C sind damit pausiert und bleiben als Reserve im Mockup.

**Die Regel im Mockup:** Alle 16 Teams der Liga laufen ein gemeinsames Rennen auf einem großen Rundkurs. Zwölf Runden, nach jeder Runde wird in der Wechselgasse gewechselt, die Läufer kommen reihum dran (bei zwei Slots läuft jeder sechs Runden, bei sechs Slots jeder zwei). Rund sechs Minuten.

| Moment | Was man sieht |
|---|---|
| 1 Ellbogen im Pulk | Acht Läufer dicht an dicht in der Kurve, einer sticht innen rein, bekommt den Ellbogen und wird durchgereicht |
| 2 Wechselgasse mit acht Teams | Erst die drei Führenden, zwei Sekunden später die Verfolger. Ein Stab fällt, von Platz 5 auf 8 |
| 3 Überrundung mit Folgen | Die Spitze läuft auf den Letzten auf, der macht sich breit, der Zweite geht außen vorbei: Führungswechsel |

Der Sechs-Minuten-Streifen steht im Mockup unter der Szene.

**Wie man bei 16 Teams sieht, wer führt:**
- **Rangturm** links: alle 16 Plätze mit Abstand zur Spitze, das eigene Team golden umrandet, Überrundete rot mit „+1 Runde“. Rechts daneben stehen die Punkte, die dieser Platz bringt, und der Eintrag für die Bilanz (3P, 2P, U, N).
- **Schilder nur für Stabträger.** Wartende Läufer in der Wechselgasse bleiben ohne Schild, sonst liest man nichts mehr.
- **Überrundete tragen ein Schild „1 Runde zurück“**, damit klar ist, dass sie nicht um die Spitze laufen.
- **Kleine Karte** oben rechts mit allen 16 Punkten, das eigene Team größer.
- Die Regie bleibt bei einer Gruppe (Spitze, Wechselgasse, Überrundung) und springt nicht zwischen 16 Figuren.

### Wertung: Punkte und Bilanz (entschieden, Chris 15.12.)

Chris (15.12., 07:13): „Die Punkte sollen so verteilt werden, wie ich gesagt habe, aber du verteilst es in die S/U/N bei uns dann wie in V1.“ Also zwei getrennte Dinge:

**1. Punkte für die Tabelle** nach Chris' Leiter, der Sieger bekommt einen halben Punkt extra:

| Platz | 1 | 2 | 3–4 | 5–6 | 7–8 | 9–10 | 11–12 | 13–14 | 15–16 |
|---|---|---|---|---|---|---|---|---|---|
| Punkte | 4,5 | 4 | 3,5 | 3 | 2,5 | 2 | 1,5 | 1 | 0,5 |

**2. Bilanzspalte 3P-2P-U-N** nach Vierteln: Platz 1–4 zählt als 3P, 5–8 als 2P, 9–12 als U, 13–16 als N.

So steht es im Rangturm des Mockups (Punkte und daneben der Bilanz-Eintrag).

Einordnung gegen die normale Punktewelt:

| | Schnitt je Team | Bester bis Schlechtester | Wirkung auf die Tabelle |
|---|---|---|---|
| Duell, Sieg 2 Punkte | 1,0 | 2 | 1,0 |
| Duell, Sieg 3 Punkte (5 oder 6 Slots) | 1,5 | 3 | 1,5 |
| Vierergruppe heute (2-1-0-0) | 0,75 | 2 | 0,8 |
| **Große Staffel** | **2,28** | **4** | **1,2** |

„Wirkung auf die Tabelle“ ist die Streuung der Punkte, also wie stark ein Termin die Teams auseinanderzieht. Der Schnitt ist hoch, weil jeder mindestens einen halben Punkt bekommt. Die Abstände liegen zwischen einem Zwei-Punkte- und einem Drei-Punkte-Duell, die Staffel entscheidet die Meisterschaft also nicht allein.

Was das für den Bau heißt:
- **Halbe Punkte müssen überall angezeigt werden**, wo Punkte stehen (Tabellen, Saisonstand, Spieltagsbericht), zum Beispiel 23,5. Bisher gibt es nur ganze Punkte. Jede Stelle, die Punkte rechnet, sortiert oder vergleicht, muss mit Kommazahlen umgehen können.
- **Bilanz und Punkte passen bei der Staffel nicht mehr rechnerisch zusammen:** Ein „3P“ aus der Staffel ist 3,5 bis 4,5 Punkte wert, ein „N“ bringt 0,5 oder 1. Die Bilanzspalte zeigt dann nur noch, wie gut es lief, die Punktzahl steht daneben.

Verworfen (Chris, 15.12.): die doppelt gezählte Leiter 9 bis 1 („zu mächtig, würde die Meisterschaft fast allein entscheiden“). Nicht gewählt: Punkte direkt aus den Vierteln (3/2/1/0), Pyramide, „nur der Sieger bekommt 3“.

Ebenfalls entschieden (Chris, 15.12.): Sechs Minuten sind in Ordnung. Die Staffel ist die Highlight-Disziplin der Kategorie Speed, Speed hat dann keine Vierer-Disziplin mehr.

### Spielplan und Wertung: was sich ändern müsste

**Heute** (`lib/season/season-discipline-schedule.ts`, `VIERER_POD_DISCIPLINE_IDS`): Die Staffel ist eine der vier Vierer-Disziplinen. An einem Staffel-Termin werden je Liga vier Vierergruppen frisch gelost (`lib/season/mini-dm-pod-schedule.ts`), jede läuft ein eigenes Vier-Team-Rennen, Punkte 2-1-0-0. Die Paarung des Spieltags gilt nur für die andere Disziplin.

**Mit der Großen Staffel:**
1. **Spielplan: kleiner Umbau.** Statt vier Gruppen eine Gruppe mit allen 16 Teams der Liga. Wann die Staffel dran ist und wer im Duell gegen wen spielt, bleibt unverändert. Bei zwei Ligen gibt es zwei Rennen, jeder sieht das seiner Liga.
2. **Rennen: großer Umbau.** Das Bahnrennen der Arena ist für vier Teams gebaut (`spieleBahnPod`). Es muss auf 16 Teams, Rundkurs mit Runden, Überrundung und Wechselgasse erweitert werden. Das ist der eigentliche Aufwand, mehrere Bau-Scheiben.
3. **Buchung:** Punkte nach der Leiter oben statt 2-1-0-0, Bilanz nach Vierteln, Spieler-PP wie bisher aus dem Rennen.
4. **Dauer:** Sechs Minuten liegen über der Regel „3 bis 5 Minuten“. Chris hat die Ausnahme am 15.12. gegeben (wie bei der Rundfahrt).
5. **Neue Regel mit Stempel und Rückweg** (Vorschlag `staffelFormat`, Rückweg `OLY_STAFFEL_FORMAT=alt`): neues Spiel ab Saison 1, laufender Spielstand ab der nächsten Saison.
6. **Abnahme neu:** rho und Pp-Abweichung müssen für das 16er-Rennen neu gemessen werden. Erst am Ende des Baus und nur nach Chris' Ja (Mess-Regel).
7. **Mehrspieler:** ein Plus. Alle Menschen einer Liga sehen dasselbe Rennen.

Entschieden (Chris, 15.12.): Speed bleibt ohne Vierer-Disziplin, die Große Staffel ist dort die Highlight-Disziplin.

## Die drei Reserve-Varianten (pausiert)

| | A · Offene Bahn | B · Geländestaffel | C · Jagdstaffel |
|---|---|---|---|
| Idee in einem Satz | Rundkurs mit Schikane, Bahnen nur am Start, alle wechseln in derselben Zone | Strecke von A nach B in vier Abschnitten, jeder Läufer bekommt einen Abschnitt | Vier Teams starten an vier Ecken und jagen einander, wer eingeholt wird, ist raus |
| Warum man zuschaut | Jede Kurve und jeder Wechsel kann die Reihenfolge drehen | Man sieht sofort, wer richtig aufgestellt hat | Jeder ist Jäger und Beute zugleich, die Abstände schmelzen sichtbar |
| Moment 1 | Tür zu in der Haarnadel | Aus dem Windschatten vorbei | Wechsel-Poker (wechseln kostet Zeit, bringt frische Beine) |
| Moment 2 | Gedränge in der Wechselzone, Platz 3 und 4 tauschen | Wechsel am Bergfuß, Spezialist gegen falsch besetzt | Durchlaufen und einbrechen |
| Moment 3 | Stab aus der Hand geschlagen, Schiri pfeift | Engstelle, Rammstoß auf einem Meter | Eingeholt, ein Team ist raus |
| Entscheidung des Managers | Reihenfolge der Läufer, wer den Stab-Angriff riskiert | Wer läuft welchen Abschnitt | Wer läuft wie lange, wann wird gewechselt |
| Erbt vom Zeitfahren | Welt, Nähe-Regel, Windschatten | fast alles: Abschnitte, Beläge, Engstellen, Windschatten, Spezialisten-Rahmen | Welt, Nähe-Regel, Puste |
| Neu zu bauen | Wechselzone mit Aufstellung nach Zwischenstand, Stab-Angriff mit Schiri | Wechselposten an den Abschnittsgrenzen | Versetzter Start, Ausscheiden, freie Wechsel am eigenen Posten |
| Bilder nötig | Stab, Zonenmarkierung (Requisiten, frei bestellbar). Greif-Bild für die Übergabe wäre schöner, braucht Chris' Freigabe | Stab, Wechselposten (Requisiten) | Stab, vier Team-Posten (Requisiten) |
| Aufwand im Bau | mittel | am kleinsten | am größten (neue Regel mit Stempel und eigener Abnahme) |

Der Vier-Minuten-Streifen je Variante (was passiert in Minute 1 bis 4 Neues, wo kann es kippen) steht im Mockup unter der Szene.

## Was sich gut mischen lässt

- **B als Grundlage, A als Würze:** Geländestaffel mit Abschnitten, dazu die gemeinsame Wechselzone mit Gedränge (A2) und der Griff zum Stab (A3). Das ist die günstigste Mischung, weil fast alles aus dem Zeitfahren kommt.
- **C als zweites Format:** Die Jagdstaffel ist so anders, dass sie sich als gezogene Format-Variante eignet (wie bei den acht Disziplinen mit `FORMAT_VARIANTEN`). Der Wechsel-Poker (C1, C2) passt aber auch ohne das Ausscheiden in A oder B, wenn dort Puste sichtbar wird.
- **Slots 2 bis 6:** In A und B ist die Zahl der Beine die Zahl der Slots (bei sechs Slots kürzere Runden bzw. sechs Abschnitte). In C entscheidet das Team selbst, wie oft gewechselt wird.

## Offene Fragen an Chris

Zur Großen Staffel: Welche Momente aus D nimmst du mit? Entschieden am 15.12.: Punkte und Bilanz (siehe oben), sechs Minuten ja, Speed ohne Vierer ja, aus der alten Staffel fehlt gerade nichts.

Zu A bis C (nur falls sie wieder aufleben):

1. Welche Momente nimmst du mit (Häkchen im Mockup, die Zeile oben rechts lässt sich kopieren)?
2. Jagdstaffel: Ist „eingeholt heißt raus“ in Ordnung, obwohl das Team dann nur noch zuschaut? Mildere Fassung: Zeitstrafe und Neustart am eigenen Posten.
3. Stab-Angriff: Soll der Schiri ihn mit einer Chance sehen (Strafe beim nächsten Wechsel) oder ist er immer erlaubt?
4. Eigenes Greif-Bild für die Übergabe (neue Animation, braucht deine Freigabe) oder reicht das Laufbild?

## Zum Mockup selbst

- Gestellte Szenen von 21 bis 26 Sekunden in Schleife, **nichts ist gerechnet**. Jede Figur folgt einem Drehbuch aus Zeitmarken (Sekunde, Streckenmeter, seitlicher Versatz). Zwischenstand und Abstände im HUD werden aus diesen Positionen abgelesen.
- Schräge Draufsicht mit gemalten Böden und Wegen der Zeitfahr-Gebiete (Wüstenpfad, Frostpass, Moorwald), vorhandene Figuren mit Lauf-, Angriffs-, Treffer- und Sturzbild, vorhandene Requisiten. Nichts bestellt. Stab, Wechselzone, Team-Posten und Eisfläche sind gezeichnete Platzhalter.
- Der Berg in B ist nur angedeutet (einfacher Höhenhügel). Im Bau käme der Berg-Baukasten des Zeitfahrens.
- Bedienung: Reiter oder Tasten A, B, C, D. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C|D`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Welt mit Streckenmetern).
- Die Datei ist in Kern (Strecke, Welt, Figuren, Effekte, Anzeigen) und Drehbücher (`VAR.A` bis `VAR.D`) getrennt. Für das nächste Varianten-Mockup einer Strecken-Disziplin reicht es, die Drehbücher zu tauschen.

Sichtprüfung: je Variante drei bis fünf Standbilder bei 1920×1080, dazu A und C bei 2560×1440. Kein Seitenscroll, kein abgeschnittener Text, keine JS-Fehler, 60 Bilder je Sekunde. Variante D: sieben Standbilder bei 1920×1080, dazu Prüfung auf Überlauf bei 1920×1080, 2560×1440 und 1710×1112. Bilder: `/mnt/project-files/staffel-varianten/`.
