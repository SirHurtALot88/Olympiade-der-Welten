# Persönlichkeitswerte: wo sie im Spielerprofil stehen und worauf sie wirken (16.12.)

Chris, 16.12.: „Als Konzeptionierungsauftrag müssen wir noch machen, die neuen Stats […] von den Spielern. Erstens ein Mockup, wo im Spielerprofil tauchen die auf. Und zweitens auf welche Punkte wirken die sich jeweils aus?“

**Stand 16.12., 07:35: Chris hat die drei Fragen entschieden (Abschnitt 5). Das Mockup zeigt noch den Stand davor; was sich dadurch ändert, steht in Abschnitt 5.**

**Nur Konzept.** Kein Spielcode, keine Messläufe, keine Bestellung. Grundlage ist `docs/design/persoenlichkeitswerte-16-12.md` (neun Werte, Begriff, Beiwort, Chris' Entscheidungen vom 16.12.). Dieses Papier ändert daran nichts, es beantwortet nur die zwei Fragen.

- Mockup: `public/mockups/persoenlichkeit-profil-16-12.html`
  (`?reiter=ueberblick|charakter`, `?spieler=0..3`, `?stufe=0..3`, `?marken=0`, `?still=1`)
- Aufnahmen bei 1920 und 2560: `/mnt/project-files/persoenlichkeit-profil/`

## 0. Kurzfassung

- **Drei Stellen im Spielerprofil.** Der Begriff steht im Kopf neben dem Namen (auf jedem Reiter). Im Überblick steht unter dem Namen eine Charakter-Zeile. Die neun Werte selbst stehen im Reiter „Charakter“, der den heutigen Reiter „Beziehungen“ aufnimmt.
- **Eigener Spieler:** Begriff, Beiwort, alle neun Zahlen, dazu in Worten, wie sich das zeigt, und was sich in dieser Saison verändert hat.
- **Fremder Spieler:** nie eine Zahl. Je nach Scouting „unbekannt“, nur der Begriff, oder Begriff mit Beiwort und zwei Auffälligkeiten in Worten.
- **Wirkung:** Jeder Wert verschiebt nur, **was** ein Spieler tut und wie oft. Wie gut es gelingt, bleibt allein bei der Eignung. Die Tabelle in Abschnitt 3 nennt je Wert jede Wirkung mit Stärke und Bauschritt.
- **Wichtigste Regel für den Bau der Anzeige:** Der Block „So zeigt sich das“ zeigt nur Zeilen, deren Wirkung schon im Spiel ist. Sonst verspricht das Profil etwas, das nicht passiert.

## 1. Wo es im Spielerprofil steht

Die echte Spielerakte (`app/foundation/spielerprofil/`) hat heute acht Reiter: Überblick, Disziplinen, Leistung, Entwicklung, Vertrag, Karriere, Awards, Beziehungen. Im Mockup sind die Tafeln von heute abgedunkelt, alles Neue ist hell und trägt eine goldene Marke.

| Nr. | Stelle | Was dort steht | Warum dort |
|---|---|---|---|
| 1 | **Kopf**, neben dem Namen | Begriff und Beiwort als kleines Schild („Hitzkopf, laut“) | Der Kopf bleibt auf jedem Reiter stehen. Wer ein Profil öffnet, weiß sofort, mit wem er es zu tun hat. |
| 2 | **Überblick**, linke Spalte unter Name und Klasse, über den Traits | Charakter-Zeile: Begriff, Beiwort und die zwei auffälligsten Werte als Zahl. Ein Klick führt in den Reiter „Charakter“. | Dort steht schon, wer der Spieler ist (Klasse, Volk, Unterklassen, Traits). Die Traits sind die Hauptquelle der Werte, also gehört der Charakter direkt darüber. |
| 3 | **Reiter „Charakter“**, linke Tafel | Begriff groß mit einem Satz, darunter alle neun Werte: Balken von 1 bis 100, Mitte 50 markiert, Zahl, Veränderung dieser Saison | Der Überblick ist voll. Neun Zeilen brauchen eine eigene Tafel. |
| 4 | Reiter „Charakter“, Mitte oben | „So zeigt sich das“: je Bereich ein Satz in Worten (Dreck, Revanche, Schutz, Risiko, Druck, Kapitän, Freunde, Groll, später Training, Vertrag, Fans), rechts klein, aus welchen Werten das kommt | Die Zahl allein sagt einem Manager wenig. Der Satz sagt, was er auf dem Feld sehen wird. |
| 5 | Reiter „Charakter“, Mitte unten | „Veränderung“: welcher Wert sich diese Saison bewegt hat, der Anlass, und wie viel vom Spielraum (30 je Wert) schon verbraucht ist | Chris' Regel „höchstens 10 je Saison, 30 insgesamt“ wird sichtbar und nachvollziehbar. |
| – | Reiter „Charakter“, rechte Tafel | Freunde und Rivalen, so wie sie heute im Reiter „Beziehungen“ stehen | Charakter und Beziehungen gehören zusammen: Der Charakter bestimmt, wie schnell aus einem Foul eine Rivalität wird. |

**Vorschlag zum Reiter:** Der Reiter „Beziehungen“ wird zu „Charakter“ und zeigt beides nebeneinander. Das spart einen neunten Reiter im Kopf, und der heutige Beziehungs-Bildschirm ist bei den meisten Spielern ohnehin halb leer. Die Alternative (zwei getrennte Reiter) ist Frage 1 an Chris.

Im Mockup nicht gezeigt, aber im Konzept schon festgelegt: Spalte „Begriff“ in Kaderliste und Transfermarkt, der Begriff am Spieler in der Einsatzliste, die Zahl „Führung“ in der Kapitänswahl (nur eigene Spieler), Begriff und Beiwort auf der Fokuskarte der Arena.

## 2. Eigener und fremder Spieler

Chris' Regel: Zahlen nur bei eigenen Spielern, Scouting zeigt nie Zahlen. Das Wissen ist je Team getrennt (Chris, Franky und Ramona sehen jeweils nur die Zahlen ihrer eigenen Spieler und nur, was ihr eigenes Scouting weiß).

| Stufe | Wann | Kopf | Überblick, Charakter-Zeile | Reiter „Charakter“ |
|---|---|---|---|---|
| 0 | fremd, nie gesichtet | „Charakter unbekannt“ | „unbekannt“ | neun verdeckte Zeilen, Hinweis „Ein Scout findet zuerst den Begriff heraus“ |
| 1 | fremd, gesichtet | Begriff | Begriff | Begriff, neun verdeckte Zeilen |
| 2 | fremd, Scout-Auftrag fertig | Begriff und Beiwort | Begriff, Beiwort, zwei Auffälligkeiten in Worten | wie Stufe 1, dazu stehen bei zwei Zeilen Worte statt „verdeckt“ („schnell gereizt, nachtragend“) und je ein Satz, was das auf dem Feld heißt |
| 3 | eigener Spieler, ab dem ersten Tag | Begriff und Beiwort | Begriff, Beiwort, zwei auffälligste Werte als Zahl | alles: neun Zahlen, Wirkung in Worten, Veränderung |

Regeln dazu:

- **Nie eine Schätzzahl.** Bei fremden Spielern steht ein schraffierter Balken ohne Länge, kein „etwa 80“. Neben einer echten Zahl steht umgekehrt kein Wort wie „hoch“.
- **Die Veränderung** eines fremden Spielers ist nie sichtbar.
- **Freunde und Rivalen** eines fremden Spielers bleiben wie heute verdeckt, bis der Scout-Auftrag fertig ist.
- **Transfer:** Das neue Team sieht alle neun Zahlen ab dem ersten Tag. Das alte Team behält nur Begriff und Beiwort.
- **Traits verraten viel.** Zwei Drittel der Werte kommen aus den Traits. Solange die Traits eines fremden Spielers verdeckt sind, passt das zusammen. Sind sie aufgedeckt, kann ein geübter Manager den Charakter grob erraten. Das ist gewollt (Wissen in Worten), die Zahl selbst bleibt trotzdem beim eigenen Team.

## 3. Worauf jeder Wert wirkt

Grundregel aus dem Konzept: **Persönlichkeit bestimmt, was jemand tut und wie oft, nie wie gut es gelingt.** Ob ein Tackle sitzt, ein Wurf trifft oder ein Lauf schnell ist, liest weiter nur die Eignung. Jede Wirkung auf dem Feld passiert nur bei echter Nähe und bekommt ihr Wort im Einblender.

So lese ich die Stärke:

- **Schalter:** Der Spieler tut etwas grundsätzlich oder grundsätzlich nicht.
- **groß / mittel / klein:** Der Wert verschiebt eine Neigung. Die Zahl dahinter ist der größte mögliche Ausschlag zwischen Wert 1 und Wert 100.

Bauschritte (aus dem Konzept): P2 Anzeige und Kapitän · P3 Schiri und Dreck · P4 Kontakt · P5 Beziehungen · P6 Veränderung über die Saisons · P7 außerhalb des Feldes · P8 Risiko und Nerven je Disziplin.

### 3.1 Übersicht

●● = Hauptwirkung · ● = Nebenwirkung · leer = keine Wirkung

| Wert | Dreck, Schiri | Kontakt | Revanche | Schutz | Risiko | Druck | Freunde, Rivalen | Kapitän | Stimmung | Training | Vertrag, Transfer | Fans, Inbox |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Aggressivität | ● | ●● | ●● | | ● | | ●● | | ● | | | |
| Professionalität | | ● | | | | | | | | ●● | | |
| Ehrgeiz | | | | | ●● | | | | | ● | ● | |
| Nervenstärke | ● | ●● | ● | | | ●● | | | | | | |
| Fairness | ●● | ● | ● | | | | ● | | | | | |
| Loyalität | | | | ● | | | ●● | | ● | | ●● | |
| Teamgeist | | | | ●● | | | ●● | ● | ● | | | |
| Rampenlicht | | | | | ● | | | | ● | | | ●● |
| Führung | | | | | | | ● | ●● | | | | ● |

### 3.2 Aggressivität

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Dreck, Schiri | Hebt oder senkt die Neigung zu Fouls und Dreck | klein: ±0,05 von zusammen ±0,13 (der größere Teil kommt aus Fairness) | P3 |
| Kontakt | Sucht den Zweikampf oder geht ihm aus dem Weg | groß: ±20 von höchstens ±30 am Regler „Kontaktbereitschaft“ | P4 |
| Kontakt | Wie hart er hinlangt | klein: ±10 am Regler „Härte“ | P4 |
| Revanche | Schlägt nach einem Foul zurück und sucht den Täter | Schalter: an ab 65, wenn Fairness unter 50 liegt | P4 |
| Risiko | Nimmt eher die riskante Wahl | klein: knapp ein Drittel des Wagnis, allein höchstens ±4,5 % | P8 |
| Freunde, Rivalen | Wie persönlich er ein Foul, Tackle oder K. o. nimmt | groß: die Buchung zählt ×0,5 bis ×1,5 | P5 |
| Freunde, Rivalen | Trägt lange nach | mittel: ab 75 verblasst Groll nur ×0,92 je Saison statt ×0,85 | P5 |
| Freunde, Rivalen | Nimmt einen Rivalen früher aufs Korn | klein: ab 65 schon bei Rivalität −45 statt −60, der Posten selbst bleibt bei höchstens 0,3 | P5 |
| Stimmung | Zwei Hitzige (ab 70) mit Teamgeist bis 40 im selben Kader: eine Reiberei je Saison | klein, über die Team-Stimmung | P5, später |
| Stimmung | Wer meckert, wenn es schlecht läuft | wie heute über Traits | P7 |

### 3.3 Professionalität

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Kontakt | Hält sich an den Plan, statt sich hinreißen zu lassen | mittel: ±15 am Regler „Disziplin“ | P4 |
| Training | Welche Trainings-Intensität er sich wünscht (löst zwei Trait-Listen ab) | so stark wie heute | P7 |
| Veränderung | Ein Kapitän mit Professionalität ab 70 zieht die Mitspieler mit, einer bis 35 zieht sie herunter | ±3 je Saison | P6 |
| Veränderung | Wer eine Sperre absitzt und ab 50 liegt, zieht die Lehre: Fairness steigt | +3 | P6 |

Auf dem Feld hat Professionalität sonst keine Wirkung. Sie ist vor allem ein Wert für den Alltag.

### 3.4 Ehrgeiz

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Risiko | Nimmt die große Chance: Angriff am Berg, schwerer Versuch, langer Pass, schwieriger Sprung | mittel: größter Anteil am Wagnis, allein höchstens ±6 %, alle drei Werte zusammen höchstens ±15 % | P8 |
| Training | Wünscht sich mehr Intensität (zusammen mit Professionalität) | so stark wie heute | P7 |
| Vertrag, Transfer | Will nach oben: fordert mehr und geht eher (zusammen mit Loyalität) | so stark wie heute | P7 |

### 3.5 Nervenstärke (nur Verhalten, Chris 16.12.)

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Kontakt | Der Nervöse weicht Zweikämpfen aus, der Nervenstarke nicht | groß: ±20 am Regler „Ausweichen“ | P4 |
| Dreck, Schiri | Macht aus einem Unfairen ein Schlitzohr: wartet, bis der Schiri wegschaut | Schalter: Fairness bis 30 und Nervenstärke ab 65 | P3 |
| Revanche | Lässt sich nicht provozieren | Schalter: keine Revanche ab 70, wenn Aggressivität unter 60 liegt | P4 |
| Druck | Letzter Versuch, knapper Stand am Schluss, Kopf an Kopf vor dem Ziel: bis 30 nimmt er die sichere Wahl, ab 70 zieht er durch | Schalter an beiden Enden | P8 |

Nervenstärke macht niemanden besser oder schlechter. Ein Nervöser trifft unter Druck genauso gut, er entscheidet sich nur anders.

### 3.6 Fairness

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Dreck, Schiri | Wie oft er foult und Dreck macht | groß: ±0,08, der größte Posten der Foul-Neigung | P3 |
| Dreck, Schiri | Sportsmann: macht nie absichtlich Dreck, auch nicht bei Rückstand | Schalter: ab 75 | P3 |
| Dreck, Schiri | Schlitzohr (siehe Nervenstärke) | Schalter: bis 30 | P3 |
| Kontakt | Wie hart und wie beherrscht er in den Zweikampf geht | mittel: je ±15 an „Härte“ und „Disziplin“ | P4 |
| Revanche | Nur wer unter 50 liegt, schlägt gezielt zurück | Bedingung für den Revanche-Schalter | P4 |
| Freunde, Rivalen | Verzeiht schnell | mittel: ab 70 verblasst Groll ×0,75 je Saison statt ×0,85 | P5 |
| Freunde, Rivalen | Bricht ein Bündnis, wenn es sich lohnt (nur Disziplinen mit Bündnissen, etwa Battlefield) | Schalter: möglich unter 35 | P5 |

### 3.7 Loyalität

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Schutz | Stellt sich vor einen angegriffenen Mitspieler | Schalter: an ab 65 (oder Teamgeist ab 65) | P4 |
| Freunde, Rivalen | Wie lange Freundschaften halten | groß: verblassen ×0,75 bis ×0,95 je Saison, ein Treuer hält Freunde gut doppelt so lange wie ein Wechselwilliger | P5 |
| Freunde, Rivalen | Verrat an Verbündeten | Schalter: möglich unter 40 | P5 |
| Vertrag, Transfer | Bleibt gern und fordert weniger, oder geht, wo es mehr gibt (zusammen mit Ehrgeiz) | so stark wie heute | P7 |
| Stimmung | Hält still, wenn es schlecht läuft | wie heute über Traits | P7 |
| Veränderung | Gegen den eigenen Willen verkauft: startet beim neuen Team mit −8 | einmalig | P6 |

### 3.8 Teamgeist

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Schutz | Springt für Mitspieler ein | Schalter: an ab 65, ganz aus bis 30 („hilft niemandem“) | P4 |
| Freunde, Rivalen | Wie viel ihm Hilfe, Heilung oder Anschieben bedeutet | groß: die Buchung zählt ×0,5 bis ×1,5 | P5 |
| Stimmung | Streit im eigenen Kader (zusammen mit Aggressivität, siehe dort) | klein | P5, später |
| Kapitän | Zweites Kriterium der Kapitänswahl nach Führung | klein | P2 |

### 3.9 Rampenlicht

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Risiko | Sucht den großen Auftritt | klein: knapp ein Drittel des Wagnis, allein höchstens ±4,5 % | P8 |
| Fans, Inbox | Zieht Fans und Sponsoren an (Marketing-Posten „Persönlichkeit“, zusammen mit Führung) | so stark wie heute | P7 |
| Stimmung | Meckert laut und öffentlich, wenn er unzufrieden ist | wie heute über Traits | P7 |
| Fans, Inbox | Eigene Sätze im Kommentar und in Nachrichten | nur Text | später |

### 3.10 Führung

| Bereich | Wirkung | Stärke | Schritt |
|---|---|---|---|
| Kapitän | Erstes Kriterium der Kapitäns-Empfehlung und der Wahl der KI-Teams (Chris, 16.12.) | groß | P2, läuft schon im Kern-Thread |
| Freunde, Rivalen | Als Kapitän ab 70 dämpft er Streit unter Mitspielern | mittel: negative Buchungen im Team zählen ×0,7 | P5 |
| Veränderung | Als ruhiger Kapitän ab 70 macht er hitzige Mitspieler über die Saisons ruhiger | −3 Aggressivität je Saison | P6 |
| Fans, Inbox | Marketing, zusammen mit Rampenlicht | so stark wie heute | P7 |

Auf dem Feld selbst tut Führung nichts. Sie wirkt über das Amt.

### 3.11 Was kein Wert je tut

- Kein Wert ändert Trefferchance, Tempo, Kraft, Wertung oder Player Points.
- Kein Wert erzwingt Nähe: Revanche, Schutz und Dreck gibt es nur, wenn beide Figuren in Rechnung und Bild beieinander sind.
- Die Jury wird nie vom Charakter beeinflusst.
- Die Grenzen des Beziehungs-Systems bleiben (Zielwahl höchstens 0,3, Stimmung ±1 je Beziehung und ±3 gesamt).

## 4. Was das für den Bau heißt

Die Anzeige gehört zum Schritt P2. Sie lässt sich in drei kleine Scheiben teilen:

| Scheibe | Inhalt | Braucht |
|---|---|---|
| A | Schild im Kopf, Charakter-Zeile im Überblick, Tafel „Charakter“ mit den neun Zahlen für eigene Spieler | den Kern (P1) |
| B | Wissensstufen für fremde Spieler, Anschluss an Scouting-Kurzbericht und Scout-Auftrag, Wissen je Team | Scheibe A |
| C | Veränderung als Zahl mit Vorzeichen am Wert, Hover mit Aufteilung und Anlass, Traits im Reiter (nach Chris' Entscheidung, Abschnitt 5) | Scheibe A, die Veränderung selbst kommt mit P6 |

Regeln für alle drei:

- **Gezeigt = gebucht.** Die Sätze in „So zeigt sich das“ lesen dieselben Funktionen wie die Arena. Eine Zeile ohne gebaute Wirkung wird nicht angezeigt.
- **Ohne Stempel nichts.** Ist die Persönlichkeits-Regel im Spielstand aus, sieht das Profil aus wie heute, der Reiter heißt dann weiter „Beziehungen“.
- **Mehrspieler:** „Eigener Spieler“ heißt immer: Spieler des gerade aktiven Manager-Teams, nie ein fester Benutzer.
- **Texte ohne Fürwörter** (Name statt er oder sie), wie schon bei den Beziehungen.
- **Abgleich** am Ende gegen dieses Mockup bei 1920 und 2560, am aktuellen echten Spielstand.

## 5. Chris' Entscheidungen (16.12.)

| Frage | Entscheidung |
|---|---|
| 1. Ein Reiter oder zwei? | **Ein gemeinsamer Reiter.** Dort steht alles, was sich um den Spieler selbst dreht und sein Verhalten beeinflusst: Charakter, Beziehungen und **auch die Traits** noch einmal. |
| 2. Sätze im Profil? | **Nein.** „Das erklärt sich ja dann eigentlich von selbst. Man muss nur erkennen, wie bei den Attributen, was ist die Skala und wo steht da mein Spieler.“ |
| 3. Veränderung mit Anlass? | **Ja.** Wie bei den Attributen steht die Veränderung als +1, +2, +5, −5 direkt am Wert. Woraus sich der Wert zusammensetzt und wodurch er sich bewegt hat, zeigt ein **Hover** (Maus über dem Wert). |

Was sich dadurch gegenüber dem Mockup ändert (gilt für den Bau):

- **Die Tafel „So zeigt sich das“ (Neu 4) entfällt** bei eigenen Spielern. Die neun Werte stehen wie die Attribute: Name, Balken mit Skala 1 bis 100 und Mitte, Zahl, Veränderung.
- **Die Tafel „Veränderung“ (Neu 5) entfällt als eigene Tafel.** Die Veränderung steht als Zahl mit Vorzeichen am Wert. Anlass und verbrauchter Spielraum (von 30) stehen im Hover.
- **Hover je Wert** (nur eigene Spieler): oben die Aufteilung, woher der Wert kommt (Traits, Attribute, Unterklassen, Gesinnung, Klasse, wie im ersten Mockup `persoenlichkeitswerte-16-12.html`), darunter die Veränderungen mit Anlass. Das ersetzt die Regel „die Herleitung sieht niemand“ aus dem ersten Konzept: Beim eigenen Spieler sieht man sie per Hover. Bei fremden Spielern gibt es keinen Hover mit Zahlen.
- **Der frei gewordene Platz in der Mitte** nimmt die Traits des Spielers auf (gute und schlechte, wie im Überblick), damit alles, was das Verhalten prägt, auf einem Reiter steht.
- **Fremde Spieler:** bleibt wie im Mockup (Stufe 0 bis 2, nie eine Zahl). Der eine Satz je Auffälligkeit bei Stufe 2 entfällt ebenfalls, es bleiben die Worte.
- Die Regel „eine Zeile erst zeigen, wenn die Wirkung gebaut ist“ ist damit gegenstandslos. Scheibe C in Abschnitt 4 schrumpft auf: Veränderung am Wert und Hover.

Chris' weiterer Wunsch aus derselben Nachricht (der Spieler-Drawer am Spieltag und auf dem Spielende-Bildschirm soll mehr über Spieltag und Saison-Leistung zeigen) ist ein eigenes Konzept und nicht Teil dieses Papiers.

## 6. Echt und gestellt im Mockup

Echt aus dem Bestand: Spieler, Porträts, Figuren, Klassen, Unterklassen, Traits, Attribute, beste Disziplinen, Marktwert, Gehalt. Die neun Werte, Begriff und Beiwort sind mit der Matrix des Konzepts gerechnet. Gestellt: Teamzugehörigkeit, Form, Moral, Player Points, die Beziehungen, die Veränderungen der Werte und der Platz in der Kapitänswahl.
