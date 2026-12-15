# Eiskunstlauf: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/eiskunstlauf-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie das Showcase-, Wettessen- und Staffel-Mockup. Das hier ist ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert.

## Worum es geht

Eiskunstlauf ist heute Level 1 („sehr schwach“): Einer läuft sein Programm, dann kommt die Note, der Gegner ist nicht auf dem Eis, man sieht ein Ergebnis entstehen. Chris' Maßstab: 4 bis 6 Minuten zuschauen, ohne zu spulen. Seine Wünsche an Level-1-Disziplinen (15.12.): sichtbare Interaktion zwischen Figuren und mit Objekten, sichtbar gute Entscheidungen, kein Rushen mit Sofort-Punkten, Spannung mit knappen Momenten und Comebacks, Dreck passend zur Sportart (schwarzer Humor), Bild = Wertung, Kontakt nur bei echter Nähe.

Aus dem Interview (Nr. 17) und dem Iso-Konzept (Steckbrief 19): mal Duo, mal Solo; **man selbst und der Gegner sind gleichzeitig auf dem Eis**; Dreck sind Kufen-Attacken, Sabotage nach Art Tonya Harding und bestechliche Punktrichter. Vorgabe der Spannungs-Prüfung: **Stufe 1 ohne neue Figuren-Animationen.**

## Gemeinsame Grundlage

- **Eishalle** im selben Aufbau wie die Showcase-Halle (Steinwände, Wimpel, Jurytisch an der Längsseite links, Zuschauer vor der Bande). Eisfläche 18 × 8,6 m (Spielwelt später 30 × 15 m, hier nur kleiner, damit sie im Bild bleibt), Bande ringsum, Mittellinie und Kreise.
- **Kufenspuren:** Die letzten fünf Sekunden Laufweg bleiben als zwei feine Linien (weiß und Teamfarbe) auf dem Eis. Man sieht, wer wo war und wessen Weg sich kreuzt.
- **Anzeige** wie bei den anderen Varianten-Mockups: links Stand beider Teams mit Vorsprung und Balken, Rollen, Element-Leiste (E1 bis E5), live gemessener Abstand der Läufer; rechts die Jury mit Vorliebe und Tafel. Eigenes Team golden.
- **Matrix bleibt gesperrt** (`official-discipline-weights.ts` unangetastet). Charisma 28 → Ausdruck (Wertung für Schritte, Pose, Publikum). Dexterity 18 → saubere Landung. Spirit 16 → Erholung nach dem Sturz, Gleichlauf im Paar. Awareness 14 → Lücke finden, Störer und Sabotage sehen. Speed 10 → Anlauf, Sprunghöhe. Intelligence 8 → Programmaufbau, Ansage. Determination 6 → nach dem Sturz das nächste Element stehen. Gute Entscheidungen (ausweichen oder durchziehen, Ansage) wirken nur als kleiner Faktor, nie als eigener Hauptkanal. rho heute 0,88 bei zwölf kurzen Runden. Vor dem Bau rho und Pp-Abweichung messen, nur nach Chris' Ja (Mess-Regel).
- **Platzhalter, gezeichnet:** Bande, Bandentor, Tafeln am Stiel, Jurytafeln mit Durchstreichen, Rille im Eis, Umschlag, Rosen. **Vorhanden und genutzt:** Figuren (mit Lauf-, Angriffs- und Treffer-Bild), Hallenboden und Steinwand, Eis-Kachel, Zuschauer, Kiss-and-Cry, Strafbank, Eisstaub, Jurypult-Lampen. Nichts bestellt.
- **Stufe 1, wie gestellt:** Gleiten ist die Standfigur in Fahrtrichtung, die Pirouette schaltet die acht Standrichtungen durch, der Sprung ist Höhe und Schatten, der Sturz eine gekippte Standfigur mit Rutschen, die Hebung die Standfigur auf Höhe neben dem Heber. Das sieht zweckmäßig aus, nicht schön. Echte Posen (Gleiten, Pirouette, Hebung, Sturz) wären Stufe 2.

## Die drei Varianten im Überblick

| | A · Eis-Duell | B · Paarlauf | C · Tafel-Duell |
|---|---|---|---|
| Idee in einem Satz | Solo, beide gleichzeitig auf dem Eis, die Anläufe kreuzen sich: ausweichen, durchziehen oder die Kufe in den Anlauf stellen | Team, zwei Paare gleichzeitig mit Hebung und Gleichlauf, der Dritte ist Trainer oder Saboteur an der Bande | Solo, der Trainer sagt die Schwierigkeit an (2×, 3×), der Manager kann einen Richter kaufen |
| Warum man zuschaut | Wer weicht aus, wer zieht durch, wer stellt dem anderen die Kufe? | Wer nimmt die Mitte, und was tut der Dritte am Eis? | Überbiete ich, oder bleibe ich sicher, und wage ich den Umschlag? |
| Moment 1 | Die Kreuzung (Camille weicht aus, Suzuna springt hoch) | Gleichlauf und Hebung (Ithuriel nimmt die Mitte) | Die Ansage (2× gegen 3×) |
| Moment 2 | Die Kufe im Anlauf (Treffer, Sturz, Pfiff) | Die Rille am Tor (Drop-Dead ritzt, Rahel sieht ihn) | Der Umschlag (drei Sekunden Tüftelei hinter den Richtern) |
| Moment 3 | Risiko am Schluss (Dreifacher, Rosen) | Gelb, dann Wiederholung (Strafbank, Hebung in der freien Mitte) | Gestrichen, dann Risiko (Einspruch, Gelb, Dreifacher) |
| Entscheidung des Managers | Ausweichen oder durchziehen, Kufen-Attacke ja oder nein, Risiko-Element wann | Wer nimmt die Mitte, wo hebt das Paar, Saboteur ja oder nein | Welche Ansage, überbieten ja oder nein, Richter kaufen ja oder nein |
| Neu im Kern | Kollisionsregel mit Schwung-Kosten, Behinderung (Pfiff, Abzug, Gelb), Sturz mit Aufstehen | Gleichlauf, Hebung, Platzkonkurrenz, Bande-Saboteur nur über ein Objekt, Wiederholung bei bewiesener Sabotage | Ansage-Stufe mit Risikozahl, Bestechung mit Entdeckung, Zahl streichen |
| Aufwand im Bau | mittel (Rechenkern ist die Kür-Maschine plus Kollision) | hoch (neue Paar-Logik) | mittel, aber zwei neue Wertungsregeln mit Stempel |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Im Mockup steht je Minute eine kleine **Spannungskurve** (Heim oben, Gast unten, goldene Punkte = Führungswechsel). Die Kurven sind gestellt, keine Messung.

| Kriterium | A · Eis-Duell | B · Paarlauf | C · Tafel-Duell |
|---|---|---|---|
| **Lesbar, wer führt** | Stand mit Vorsprung, Element-Leiste, Abstand der Läufer live, Tafeln der Jury | Stand, Gleichlauf in Prozent je Paar, Tafeln | Stand, Element-Tabelle Heim und Gast, Ansage und Verdacht, Tafeln |
| **Knappe Momente** | 6,3 gegen 7,5, am Ende 34,5 zu 35,0 | Heim 14,7 gegen Gast 15,0 nach der Wiederholung | 0,8 vorn, 0,6, dann 0,4 hinten, am Ende 1,7 |
| **Wendungen und Comeback** | Gast vorn, dann Foul und Sturz, Heim vorn, dann der Dreifache | Heim vorn, Rille, dann die Wiederholung dreht es | Bestochene Zahl gibt Heim Vorsprung, Einspruch dreht es, Dreifacher entscheidet |
| **Höhepunkt am Ende** | Dreifacher mit langem Anlauf, Landungsstern, Rosen | Wiederholte Hebung in der freien Mitte | Risiko-Sprung gegen die Ansage |
| **Vier Minuten ohne Spulen** | Jeder Durchgang eine andere Frage (Kreuzung, Attacke, Risiko) | Spirale, Hebung, Saboteur, Schlusspose | Ansage, Umschlag, Einspruch, Risiko |
| **Sichtbar gute Entscheidung** | Camille weicht aus (Pill „weicht aus: Schwung weg“), Suzuna sagt den Dreifachen an | Gast-Paar weicht an den Rand aus, Rahel warnt | Ronin überbietet, Trainer hebt die Tafel, Ronin schaut sich um |
| **Nicht gerusht** | Anlauf vier bis fünf Sekunden, Sturz bleibt zwei Sekunden liegen | Rille dauert drei Sekunden, Hebung drei Sekunden | Umschlag: gehen, umsehen, drei Sekunden warten |
| **Nähe-Regel** | Kontakt nur beim Treffer, 0,8 m (Kreuzung nie unter 2,4 m) | Kontakt nur beim Heben (0,3 m), Saboteur über das Objekt | Umschlag auf 1,2 m, Läufer nie unter 1,7 m |
| **Rollen nur als Tendenz** | Vorlieben der Juroren sind kleine Zuschläge | Heber, Läuferin, Saboteur nach Attributen, keine feste Quote | Wer überbietet, hängt an Intelligenz und Determination |
| **Bleibt der Ausgang rangtreu?** (Einschätzung, nicht gemessen) | gut: Kern bleibt Ausdruck und Landung, die Kollision darf stören, nicht entscheiden | offen: Paar-Logik ist neu, Gleichlauf braucht eigene Messung | Risiko: Ansage und Bestechung sind neue harte Regeln, rho muss gemessen werden |

### Nähe-Regel: gemessene Abstände im Mockup

Abstände aus den Drehbüchern (Positionen in Meter, alle 0,1 s abgetastet). Kontakt entsteht nur bei echter Nähe, der Saboteur berührt niemanden, er wirkt über ein Objekt, an dem er steht.

| Szene | Wer mit wem | Abstand |
|---|---|---|
| A1 Kreuzung | Camille und Suzuna im engsten Punkt | 2,4 m, kein Kontakt |
| A2 Kufe im Anlauf | Camille trifft Suzuna | 0,8 m beim Treffer |
| B1 Hebung | Ithuriel hebt Camille | 0,3 m |
| B2 Rille | Drop-Dead ritzt, Rille liegt etwa 1,2 m von ihm | Wirkung nur über das Objekt |
| B3 Wackler | Devastator an der Rille, Drop-Dead dahinter | 1,3 m am engsten |
| B3 Wiederholung | Devastator hebt Suzuna | 0,3 bis 0,4 m |
| C1 Ansage | Yukine und Enforcer auf zwei Bahnen | nie unter 1,7 m |
| C2 Umschlag | Ronin zu Juror 2 | 1,2 m |

## Variante A · Eis-Duell (Solo, gleichzeitig)

Das ist die Linie des Iso-Konzepts (Steckbrief 19) mit Objekten und Lesbarkeit durchgespielt. Beide Läufer sind gleichzeitig auf dem Eis, jeder mit fünf Elementen (Schritte, Spirale, Sprung, Pirouette, Risiko-Sprung zum Schluss), sechs Durchgänge zu 40 Sekunden. Die Anläufe kreuzen sich, und dort entsteht alles: Ausweichen kostet Schwung und Höhe, Durchziehen riskiert die Kollision, und wer hinten liegt, kann dem anderen absichtlich in den Anlauf fahren. Das ist die Kufen-Attacke: Pfiff, Gelb und ein Abzug für den Verursacher, der Gefoulte stürzt, bleibt zwei Sekunden liegen und steht dank Determination wieder auf. Am Ende darf, wer hinten liegt, einen schwereren Sprung ansagen (Risiko-Element). Der Trainer an der Bande zeigt die Ansage. Ziel laut Konzept: eine bis zwei Kollisionen je Spiel, Awareness entscheidet, wer sie kommen sieht.

## Variante B · Paarlauf (Team)

Die Team-Form („mal Duo“). Zwei Paare laufen gleichzeitig: einer führt, eine wird gehoben. Gewertet werden Gleichlauf (Spirit) und Hebung (Dexterity, Power des Hebers nur als kleine Hilfe). Der Platz ist knapp: Wer die Mitte zuerst nimmt, drängt das andere Paar an den Rand. Der dritte aus dem Team ist Trainer oder Saboteur an der Bande. Als Saboteur wirkt er **nur über ein Objekt, an dem er steht**: Er ritzt am Bandentor mit einer Kufe eine Rille ins Eis, genau dort, wo das Gast-Paar seine Hebung ansetzt. Ein Spotter des Gegners (Awareness) kann ihn sehen und rufen. Die Jury sieht ihn, wenn sie hinschaut (Juror mit Blick für Sabotage): **Gelb für den Saboteur und Strafbank**, nie Abzug für die Läufer; bei bewiesener Sabotage darf das Paar die Hebung wiederholen. Das ist dieselbe Linie wie bei Showcase („Gelb statt Abzug“).

## Variante C · Tafel-Duell (Ansage und Bestechung)

Beide laufen gleichzeitig, aber der Reiz liegt in den Entscheidungen am Rand. Vor jedem Sprung sagt der Trainer die Schwierigkeit an (2×, 3×), die Tafel am Stiel ist im Bild. Wer die Ansage des anderen gesehen hat, kann überbieten (mehr Punkte, mehr Risiko, die Zahl steht im Bild). Dazu der bestechliche Punktrichter aus dem Interview: Der Manager geht hinter den Richtern entlang, schaut sich um, steckt Juror 2 einen Umschlag zu, und der zeigt für eine mittlere Pirouette 9,0 statt 6,0. Ein anderer Richter (Awareness) kann es sehen: Einspruch, die gekaufte Zahl wird durchgestrichen, der Manager bekommt Gelb. Ein Richter ist nur bestechlich, wenn man es versucht, nie von sich aus. Ansage-Stufe und Bestechung wären zwei neue harte Regeln, jede mit Stempel, Rückweg und Messung.

## Was sich gut mischen lässt (Empfehlung)

- **A als Grundlage.** Sie erfüllt Chris' wichtigste Vorgabe (beide gleichzeitig auf dem Eis), hat Kontakt, Objekt (Jurytafeln, Bande) und Comebacks, und der Rechenkern bleibt die Kür-Maschine mit Kollision.
- **B als zweites, gezogenes Format** („mal Duo, mal Solo“, wie die Format-Varianten bei Gewichtheben oder Breaking). Aus B in A übernehmen: den **Spotter**, der den Dreck des Gegners sieht, und die Regel „Gelb für den Saboteur, Wiederholung statt Abzug“.
- **Aus C nur die Ansage des Risiko-Elements (C1)** in A übernehmen (der Trainer hebt die Tafel, der zweite sieht sie). Die **Bestechung (C2 und C3) als seltene Würze**, nur wenn Chris sie will: Sie ist die schärfste Regel, weil sie die Wertung direkt anfasst.
- **Slots 2 bis 6:** Bei zwei Slots läuft Solo (A), ab vier Slots kann Paarlauf (B) gezogen werden, der fünfte und sechste Slot sind Trainer, Spotter und Saboteur.

## Was es bräuchte (Preisschild, gemeinsam)

- **Keine neue Pose in Stufe 1.** Mit Freigabe (Stufe 2) und Kostenschätzung vor der Bestellung: Gleiten, Pirouette, Sprung mit Landung, Sturz und Hebung für aktive Charaktere. Das Iso-Konzept rechnet Eiskunstlauf mit „Animationen: nichts Neues nötig“, das Mockup zeigt aber, dass der gekippte Sturz und die Hebung als Höhe nur Platzhalter sind.
- **Requisiten (frei bestellbar, Iso und freigestellt):** Bande mit Tor, Jurytafeln mit Zahlen, Ansage-Tafel am Stiel, Umschlag, Rosen und Plüschtiere. Jurytisch, Kiss-and-Cry, Strafbank, Kufe und Eisstaub liegen vor.
- **Effekte:** Kufenspur, Eissplitter, Landungsstern, Rille im Eis, Rosenregen.

## Entscheidung von Chris (15.12., 12:21)

- **A (Eis-Duell) und B (Paarlauf) gelten.** C (Tafel-Duell) entfällt; nur die Ansage aus C bleibt als Idee im Hinterkopf.
- **Fünf Juroren statt drei.** Von den fünf Noten fallen die beste und die schlechteste weg, es zählen die drei mittleren. Begründung von Chris: Bei drei Juroren bleibt nach dem Streichen fast nichts übrig.
- Das Mockup selbst ist noch auf drei Juroren gezeichnet und wird bis zu einem Bauauftrag nicht angepasst. Die Regel gilt für den Bau.
- Die Frage nach Bestechung (Variante C) erledigt sich damit; die Fragen nach Momenten und nach Stufe 1 oder 2 bleiben offen.

## Offene Fragen an Chris

1. Welche Momente nimmst du mit (Häkchen im Mockup, die Zeile oben rechts lässt sich kopieren)? Mein Vorschlag: A als Grundlage, B als zweites gezogenes Format, aus C die Ansage.
2. Bestechung: Soll der Umschlag ins Spiel (nur als seltene Würze, mit Einspruch, gestrichener Zahl und Gelb), oder ist das zu nah an der Wertung?
3. Stufe 1 (Standfigur gleitet, kippt beim Sturz, hebt auf Höhe, jetzt baubar) oder gleich Stufe 2 mit echten Eislauf-Posen? Bei Stufe 2 schätze ich Umfang und Kosten, bevor etwas bestellt wird.

## Zum Mockup selbst

- Gestellte Szenen von 26 Sekunden in Schleife, **nichts ist gerechnet**. Jede Figur folgt einem Drehbuch aus Zeitmarken, Läufer laufen auf glatten Wegen. Punkte, Tafeln und Prozente im HUD sind frei gesetzt. Die Szenen sind Ausschnitte (A Durchgang 3, B Durchgang 2, C Durchgang 5), der Vier-Minuten-Streifen unter der Szene zeigt die ganze Disziplin.
- Schräge Draufsicht, Regie-Kamera mit Nahaufnahmen auf die Momente, Figuren schauen in Laufrichtung, goldener Ring um das Objekt, um das es gerade geht.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Halle).
- Aufbau der Datei wie beim Showcase-Mockup (Kern und Drehbücher `VAR.A` bis `VAR.C` getrennt). Neu im Kern: Läufer auf glatten Wegen (`glatt`), Kufenspuren, Bande vor und hinter den Läufern, Tafeln der Jury und der Trainer, Rille, Sturz und Hebung als Standfigur.

Sichtprüfung: Standbilder bei 1920×1080 (Kreuzung, Kufe im Anlauf, Rille am Tor, Zahl gestrichen, Halle von oben); Prüfung auf Überlauf (linke Spalte, Anzeigen, Momente, Streifen) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112, jeweils alle drei Varianten zu fünf Zeitpunkten: keine Meldung. Bilder: `/mnt/project-files/eiskunstlauf-varianten/`.
