# Alle 20 Disziplinen auf Spannung geprüft (15.12.)

Auftrag von Chris (15.12.): Welche der 20 Disziplinen haben schon genug Interaktion und sind auf dem Niveau des Zeitfahrens, welche sind „vermeintlich langweilig“? Dazu die Frage, welche Disziplin je Kategorie mit vier Teams gleichzeitig läuft. Dieses Dokument ist eine **Bestandsaufnahme mit Empfehlung**, kein Bauauftrag. Es ändert keinen Code.

**Maßstab (Chris):** Wer 4 bis 6 Minuten zuschaut, will Spaß am Zuschauen haben. Eine Disziplin, die man immer nur durchspult, hat ihren Flair verloren.

**Grenze dieser Prüfung:** Die Einstufung stammt aus den Unterlagen und der Modul-Liste der Arena, nicht aus neuen Aufnahmen. Sie ist bewusst grob. Vor jedem Mockup wird die jeweilige Disziplin einmal in der App angesehen. Quellen stehen in Abschnitt 9.

## 0. Kurzfassung für Chris

1. **Vier Teams gleichzeitig, eine Disziplin je Kategorie:** Das hast du am 01.11. festgelegt und es ist gebaut.
   - Power: **Mini-DM**
   - Speed: **Staffel** (ja, das war die Staffel, nicht der Spurt)
   - Mental: **Takeshi**
   - Social: **Battlefield**
   - Fundorte in Abschnitt 1.
2. **Auf Benchmark-Niveau** ist heute nur das **Zeitfahren**. **TDM** ist nah dran (Iso-Bühne, Rollen, Regie, Respawn), es fehlen Körperkontakt und Aufstellung nach Rolle.
3. **Solide gerechnet, aber alt im Bild** (viel Geschehen, aber auf der alten flachen Bühne und ohne echten Körperkontakt): Hockey, Basketball, Football, Spurt, Takeshi, Climbing.
4. **Schwach** (jeder macht seins, kaum sichtbares Miteinander): Staffel, Fechten, Tennis, I-Spy, Mini-DM, Battlefield, Breaking.
5. **Sehr schwach** (man sieht fast nur ein Ergebnis entstehen): Gewichtheben, Wettessen, Showcase, Eiskunstlauf, Schach.
6. **Empfehlung:** Zeitfahren und den TDM-Körper fertig machen, weil alle Kontakt-Disziplinen diesen Kern erben. Parallel günstige Varianten-Mockups für die Schwachen, zuerst **Staffel, Wettessen, Breaking, Showcase** (deine vier genannten). Reihenfolge in Abschnitt 7, Zuschnitt der Mockups in Abschnitt 8.
7. **Showcase ohne neue Animationen:** Die Acts lassen sich zuerst aus Requisiten und Effekten bauen (Mikrofon mit Notenwellen, Feuer, Jonglierbälle, Drehung über die acht Standrichtungen). Echte Sing- und Tanz-Animationen wären ein späterer Schub mit deiner Freigabe. Abschnitt 6.

## 1. Die vier Vier-Team-Disziplinen

Chris' Freigabe vom **01.11.**: „eine 4er-Diszi je Bereich“. Je Kategorie läuft genau eine Disziplin als Vierergruppe, alle vier Teams gleichzeitig in derselben Arena.

| Kategorie | Disziplin | Was heute läuft |
|---|---|---|
| Power | Mini-DM | Vier-Team-Grube, jeder gegen jeden, mit Rundenshow |
| Speed | Staffel | Vier Teams auf dem Oval, jeder läuft eine ganze Runde, Puste wirkt |
| Mental | Takeshi | Vier Teams gleichzeitig im Parcours mit zehn Fallen |
| Social | Battlefield | Vier Teams, Vorherrschaft über fünf Punkte |

- **Punkte:** Platz 1 bis 4 bekommen 2, 1, 0, 0. Seit der Drei-Punkte-Regel bringt Platz 1 bei 5 oder 6 Slots 3 Punkte.
- **Gruppen:** je Disziplin frisch gelost. Zwei Vierer-Disziplinen am selben Spieltag sind erlaubt.
- **Slots:** Die Zahl der Spieler je Team (2 bis 6) wird je Saison für jede Disziplin gezogen. Das gilt für alle 20, auch für die Vierer. Vier Teams mit je 6 Spielern heißt 24 Figuren gleichzeitig.

**Fundorte:**

- `lib/season/season-discipline-schedule.ts`, Kommentar ab Zeile 167 und die Menge `VIERER_POD_DISCIPLINE_IDS` (Mini-DM, Battlefield, Takeshi, Staffel). Dort steht Chris' Freigabe mit Datum und den drei Entscheidungen (Punkte, Gruppen, Kollisionen).
- `docs/design/bahn-pod-vier-teams-01-11.md`, erster Absatz: „je Kernbereich eine 4-Team-Disziplin wie Mini-DM (pow Mini-DM, spe Staffel, men Takeshi, soc Battlefield)“.
- `docs/design/vier-teams-staffel-battlefield-17-11.md`: Chris am 17.11. wörtlich, dass Takeshi, Staffel und Battlefield auch in der Arena vier Teams zeigen müssen.
- Kategorie je Disziplin: `lib/data/foundationSeedDisciplines.ts`.
- Interview Nr. 13 (Takeshi): „Vierergruppen gegeneinander“.

**Folge für die Mockups:** Diese vier brauchen eine Regie, die vier Farben lesbar hält. Bei vier Teams entstehen Dinge, die es im Duell nicht gibt (zwei gegen den Führenden, der lachende Dritte). Das ist eine Stärke und gehört in jede Variante.

## 2. Der Maßstab: Interaktions-Level 1 bis 5

| Level | Bedeutung | Beispiel heute |
|---|---|---|
| 5 | Benchmark. Iso-Welt, Regie-Kamera, Übertragungs-Anzeige mit Rang und Abstand, Kontakt nur bei echter Nähe und im Bild sichtbar, dazu kleine Nuancen (Abschnitte, Spezialisten, Massenstart, Etappen) | Zeitfahren |
| 4 | Iso-Bühne, Rollen und Regie da, es fehlt noch der Körper (Rempler, Aufstellung, Schiedsrichter) | TDM |
| 3 | Viel echtes Geschehen in der Rechnung (Spielzüge, Checks, Fallen), aber alte flache Bühne, Kontakt ist ein Wurf und kein Körper | Hockey |
| 2 | Die Teilnehmer beeinflussen sich über Regeln, im Bild läuft aber jeder für sich | Staffel |
| 1 | Jeder macht seins, man sieht eine Zahl oder Note entstehen | Gewichtheben |

Was das Zeitfahren heute hat und die anderen nicht: gemalte Iso-Welt mit vier Gebieten und Höhen, Strecken aus Abschnitten (Schnee, Eis, Engstellen, eigene Beläge), Rundfahrt mit drei Etappen, Massenstart, Tackle nur bis 2 m mit sichtbarem Abprall, Rangband mit Live-Platz und Abständen, Regie, Spezialisten-Rahmen (Kapitän, Bergfahrer, Sprinter), Start- und Zieltor, Kommentar. Hauptfeld und Windschatten liegen als Entwurf vor (Rundfahrt-Schritt R5, PR #2288), Angriffe am Berg und Ausdauer-Einteilung sind geplant (R6, R7).

## 3. Bestandsaufnahme aller 20

„Iso“ heißt: läuft heute in der App in der schrägen Draufsicht. „Alt“ heißt: alte flache Bühne, an der laut Regel nichts mehr verschönert wird. Varianten sind die heute spielbaren Formate. Je Spiel gezogene Formate gibt es heute nur bei acht Disziplinen (TDM, Gewichtheben, Hockey, Breaking, Time Trial, Spurt, Basketball, Football). Die anderen zwölf haben eine Fassung.

### Power

| Disziplin | Teams | Varianten heute | Was man heute sieht | Bild | Level |
|---|---|---|---|---|---|
| TDM | 2 | Respawn (4:00), Best of 3 | Gemalte Arena (Sand, Frost), Rollen, Zielansage, Geschosse, Regie-Kamera, Rückkehr nach 5 s. Figuren klumpen noch, wer wen trifft ist schwer lesbar | Iso | 4 |
| Mini-DM | **4** | Eine Fassung (Vier-Team-Grube) | Eigene Leinwand, Kampfrunden mit Offenbarung und Pausen. Keine Fallen, keine Grube, die angreift | Alt | 2 |
| Gewichtheben | 2 | Hantel-Duell, Die Schicht (Sandsäcke) | Zwei stehen an der Hantel, eine Zahl erscheint. Bei der Schicht werden Lasten getragen, jeder in seiner Spur | Alt | 1 |
| Hockey | 2 | Spiel, Shootout | Echtes Spiel mit Torwart, Checks, Strafen, Überzahl, Schlussphase. Checks sind gerechnet, nicht als Körper zu sehen, keine Schlägerei | Alt | 3 |
| Breaking | 2 | Tag-Team, Gauntlet | Folterbank mit zehn Geräten in Seitenansicht, Willensbalken, Wechsel. Das Werkzeug wirkt nicht im Bild, kein Publikum, keine Reaktion | Alt | 2 |

### Speed

| Disziplin | Teams | Varianten heute | Was man heute sieht | Bild | Level |
|---|---|---|---|---|---|
| Staffel | **4** | Eine Fassung (Oval) | Jeder läuft seine Runde in seiner Bahn, Übergabe mit Marke und Zug, Puste. Kein Kontakt, kein Positionskampf | Alt | 2 |
| Time Trial | 2 | Klassik, Flach, Bergig, Kopfstein, Dirt, Rundfahrt mit drei Etappen | Siehe Abschnitt 2 | Iso | 5 |
| Spurt | 2 | Hürdenlauf, Hatz, HYROX | Bahn von der Seite, Hürden, Windschatten und Rempler sind gerechnet, Fotofinish. Läufer haben nur eine Position auf der Linie und sind keine Körper | Alt | 3 |
| Climbing | 2 | Eine Fassung (Canyon-Wand mit Zeitlimit) | Wand mit Griffarten, Rangeln an Kreuzungsgriffen, Abblocken, Seilschaft (hochziehen, anschieben), Rast, Sturz. Kein Dreck (Finger treten, Seil kappen), alte Ansicht | Alt | 3 |
| Fechten | 2 | Eine Fassung (Gefechte nacheinander) | Duell in Nahansicht, Treffer-Treppe. Kein sichtbares Vor und Zurück auf der Planche, kein Dreck | Alt | 2 |

### Mental

| Disziplin | Teams | Varianten heute | Was man heute sieht | Bild | Level |
|---|---|---|---|---|---|
| Schach | 2 | Eine Fassung (Match über drei Partien) | Brett, Uhr, Bewertungsbalken. Es wird keine echte Partie gespielt, das Ergebnis steht vorher fest | Alt | 1 |
| Takeshi | **4** | Eine Fassung, drei Kurse je Saison | Parcours mit zehn Fallen, Gedränge, Ausscheiden, Burgpunkte. Stoßen vom Hindernis fehlt, alle starten als ein Klumpen | Alt | 3 |
| Tennis | 2 | Eine Fassung (Duelle je Slot) | Platz, Aufschlag, Druck-Runde, Verlaufskurve. Der Ball ist kein Geschoss, kein Dreck | Alt | 2 |
| I-Spy | 2 | Eine Fassung (Durchsuchung in drei Räumen) | Räume mit Fundorten, Knacken, Schubsen am Fundort. Kaum Bewegung, schwer zu lesen, wer vorn liegt | Alt | 2 |
| Wettessen | 2 | Eine Fassung (Menü mit vier Gängen) | Esser sitzen an Einzelplätzen, Balken füllen sich, „die Mauer“. Kein gemeinsamer Tisch, das Essen ist kaum zu sehen | Alt | 1 |

### Social

| Disziplin | Teams | Varianten heute | Was man heute sieht | Bild | Level |
|---|---|---|---|---|---|
| Basketball | 2 | Spiel, Dreier-Shootout | Echtes Spiel mit Spielzügen, Steals, Fouls, Fastbreak, Wurfuhr. Ausboxen und Blöcke sind gerechnet, nicht als Körper zu sehen | Alt | 3 |
| Football | 2 | Spiel, Goal-Line-Stand | Downs, Formationen, Snap, fünf Spielzüge, Kicker. Tackles ohne Wucht, keine Gefahren-Arena | Alt | 3 |
| Battlefield | **4** | Eine Fassung (Vorherrschaft über fünf Punkte) | Das Gefecht wird vorab gerechnet und dann abgespielt. Punkte wechseln die Farbe, aber wenig Bewegung zwischen den Punkten | Alt | 2 |
| Eiskunstlauf | 2 | Eine Fassung (Kür, auch als Duett) | Einer läuft sein Programm, dann kommt die Note. Der Gegner ist nicht auf dem Eis | Alt | 1 |
| Showcase | 2 | Eine Fassung (Talentshow mit sechs Act-Arten) | Acts nacheinander, Jury, Buzzer, Top 3. Die Acts unterscheiden sich im Bild kaum, weil Animationen fehlen | Alt | 1 |

**Zählung:** Level 5: 1. Level 4: 1. Level 3: 6. Level 2: 7. Level 1: 5.

## 4. Kontakt-Check der Bibel, grob für den heutigen Stand

✓ erfüllt, ~ teilweise, ✗ nicht erfüllt, – nicht gefordert. Die neun Fragen: 1 Bild = Wertung, 2 Kontakt bzw. Dreck, 3 Rollen sichtbar, 4 Persönlichkeit sichtbar, 5 Dreck mit Folgen, 6 Spannung, 7 Dauer, 8 Varianten, 9 mehrere Wege.

Frage 5 ist überall höchstens „teilweise“, weil es Schiedsrichter als Figuren noch nirgends gibt. Frage 7 (Dauer) wurde nicht neu gemessen und steht laut letzter Abnahme. Frage 3 ist nur bei Teamkampf Pflicht. Frage 8 ist nur erfüllt, wo heute schon mindestens zwei Formate gezogen werden.

| Disziplin | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | Größte Lücke |
|---|---|---|---|---|---|---|---|---|---|---|
| Time Trial | ✓ | ✓ | ~ | ~ | ✗ | ✓ | ~ | ✓ | ✓ | Rundfahrt liegt über 5 Minuten, Schiedsrichter |
| TDM | ✓ | ~ | ✓ | ~ | ✗ | ✓ | ✓ | ✓ | ✓ | Körper, Aufstellung nach Rolle |
| Hockey | ✓ | ~ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ✓ | Check als Körper, Schlägerei |
| Basketball | ✓ | ~ | ~ | ~ | ~ | ✓ | ✓ | ✓ | ✓ | Ausboxen als Körper, Streetball als dritte Variante |
| Football | ✓ | ~ | ~ | ~ | ✗ | ~ | ✓ | ✓ | ~ | Wucht der Tackles, Gefahren-Arena |
| Spurt | ~ | ~ | – | ~ | ✗ | ✓ | ✓ | ✓ | ✓ | Läufer als Körper auf der Fläche |
| Takeshi | ✓ | ~ | – | ~ | ✗ | ~ | ✓ | ✗ | ✓ | Stoßen vom Hindernis, Wellen statt Klumpen |
| Staffel | ✓ | ✗ | – | ✗ | ✗ | ~ | ✓ | ✗ | ~ | Kein Kontakt, nur eine Variante |
| Climbing | ✓ | ~ | – | ~ | ✗ | ~ | ✓ | ✗ | ✓ | Dreck an der Wand, Kopf-an-Kopf als zweite Variante |
| Fechten | ✓ | ~ | – | ~ | ✗ | ~ | ✓ | ✗ | ✓ | Raumgewinn auf der Planche, Dreck |
| Tennis | ~ | ✗ | – | ~ | ✗ | ~ | ✓ | ✗ | ✓ | Ball als Geschoss, Doppel fehlt |
| I-Spy | ✓ | ~ | – | ~ | ✗ | ~ | ✓ | ✗ | ~ | Lesbarkeit, Hindernis-Wahl |
| Mini-DM | ✓ | ~ | ~ | ~ | ✗ | ~ | ✓ | ✗ | ✓ | Fallen, zweite Variante |
| Battlefield | ~ | ~ | ~ | ✗ | ✗ | ~ | ✓ | ✗ | ~ | Vorab gerechnet, wenig Bewegung |
| Breaking | ✓ | ~ | – | ✗ | ✗ | ~ | ✓ | ~ | ✓ | Werkzeug und Reaktion im Bild, Publikum |
| Gewichtheben | ~ | ✗ | – | ✗ | ✗ | ~ | ✓ | ✓ | ~ | Es passiert nichts gleichzeitig |
| Wettessen | ~ | ✗ | – | ✗ | ✗ | ~ | ✓ | ✗ | ✓ | Kein Tisch, kein sichtbares Essen |
| Showcase | ~ | ✗ | – | ~ | ✗ | ~ | ✓ | ✗ | ~ | Acts sehen gleich aus, kein Gegner |
| Eiskunstlauf | ✓ | ✗ | – | ~ | ✗ | ~ | ✓ | ✗ | ✓ | Gegner nicht auf dem Eis |
| Schach | ✗ | ✗ | – | ~ | ✗ | ~ | ✓ | ✗ | ~ | Keine echte Partie |

Keine Disziplin besteht heute alle neun Fragen. Das Zeitfahren ist am nächsten dran.

## 5. Ideen je Disziplin (Interaktion und Nuancen)

Die Ideen bauen auf dem Interview und dem Iso-Konzept vom 12.12. auf. Neu sind vor allem die Nuancen im Stil von Windschatten: kleine Regeln, die Momente erzeugen. Alles sind Vorschläge für Mockups, nichts ist entschieden.

| Disziplin | Ideen |
|---|---|
| TDM | Aufstellung nach Rolle (Fernkämpfer hinten, Heiler bei ihren Leuten). Deckung, die kaputtgeht (Pappwand zum Durchbrechen). Groll-Duell: Wer gefoult wurde, sucht seinen Täter, die Kamera bleibt drauf |
| Mini-DM | Die Grube greift selbst an, mit sichtbarer Vorwarnung (Robot Wars). Schubser in die Falle. Vier Teams: der lachende Dritte schlägt den Angeschlagenen, zwei gehen gemeinsam auf den Führenden |
| Gewichtheben | Strongman-Halle, beide Teams gleichzeitig: Steine aus der Mitte holen und sich dabei wegrempeln. Direktes Tauziehen am Schlitten. Hantel-Finale als Poker: Wer eine höhere Last ansagt, setzt den Gegner unter Druck |
| Hockey | Check an die Bande als echter Aufprall. Schlägerei, wenn der Groll hoch genug ist, mit Strafbank. Überzahl, in der man den Druck sieht |
| Breaking | Zwei Folterplätze gleichzeitig. Das Werkzeug wird sichtbar gewählt und passt zur Schwäche des Opfers. Das Opfer kann zurückschlagen (auslachen, anspucken), dann wackelt der Folterer. Publikum johlt oder leidet |
| Staffel | Nach der ersten Kurve gibt es keine Bahnen mehr: Positionskampf, Innenbahn zumachen, Windschatten. Wechselzone als Kontaktzone, Stab aus der Hand schlagen. Geländestaffel: jedes Bein ein anderer Abschnitt (Berg, Sprint, Schlamm), der Spezialist zählt |
| Time Trial | Windschatten und Hauptfeld (im Entwurf). Angriff am Berg mit Ausdauer-Einteilung: Wer zu früh geht, bricht ein. Gleiche Zeit für alle, die zusammen ins Ziel kommen |
| Spurt | Läufer als Körper mit Spurwechsel. Hürde fällt dem Hintermann vor die Füße. Windschatten bis zum Ausscheren, Hechtsprung ins Fotofinish |
| Climbing | Kopf-an-Kopf an zwei Routen, die sich kreuzen: Griff wegnehmen, am Bein ziehen. Wer oben ist, tritt Steine los oder kappt das Seil. Rast als sichtbare Wahl: Kraft holen oder Vorsprung halten |
| Fechten | Raumgewinn auf der Planche wie bei Nidhogg, der Getroffene kommt zurück. Finte, Parade und Gegenstoß sichtbar. Sand in die Augen mit Verwarnung |
| Schach | Lebendschach: Steinfiguren ziehen auf dem Boden und zertrümmern sich. Zeitnot macht den Spieler hektisch. Ablenken, damit der Gegner die Uhr vergisst |
| Takeshi | Stoßen vom Hindernis. Fallen im festen Takt, den man lesen kann. Stau vor der Engstelle, Teamkollege zieht einen hoch. Vier Teams in Wellen, K.-o.-Runden |
| Tennis | Ball als Geschoss mit Schatten, Schuss auf den Körper. Schläger werfen, Wutausbruch kostet oder hilft je nach Charakter. Zeitspiel beim Aufschlag |
| I-Spy | Beide Teams im selben Raum. Hindernis-Wahl nach Charakter (Tür eintreten oder Rätsel lösen). Fund aus der Hand reißen, falsche Fährte legen |
| Wettessen | Ein gemeinsamer Tisch, die Schüssel steht in der Mitte: greifen, klauen, treten. Das Essen lebt und wehrt sich (flieht vom Teller, beißt). Würgen steckt die Nachbarn an. Gänge als Abschnitte mit Spezialisten (Menge, Ekel, Schärfe, Zähes) |
| Basketball | Ausboxen und Blöcke als Körper. On-Fire-Zeichen. Trash-Talk und Groll-Duell. Streetball 1 gegen 1 als dritte Variante |
| Football | Schieben an der Linie, Tackle mit Anlauf. Gefahren-Arena (Kreatur im Wasser vor der Endzone). Stimmung aus der Besprechung trägt in den nächsten Spielzug |
| Battlefield | Trupps teilen sich sichtbar auf, Ring am Punkt füllt sich. Hinterhalt an Engstellen zwischen den Punkten. Vier Teams: Dreikampf um die Mitte, während der Vierte hinten Punkte holt |
| Eiskunstlauf | Beide gleichzeitig auf dem Eis, Anläufe kreuzen sich. Kufen-Attacke im Anlauf. Risiko-Ansage: Legt der Gegner vor, kann man den schwereren Sprung wählen. Bestechlicher Punktrichter |
| Showcase | Zwei Acts gleichzeitig, das Publikum als Tauziehen. Mitspieler als Ensemble oder Saboteure (Falltür, Sandsack, Nebel). Tomaten bei schlecht, Unterhosen bei sehr gut |

## 6. Chris' vier Sorgen im Einzelnen

**Wettessen (sitzen nebeneinander).** Das Problem ist nicht das Essen, sondern dass jeder seinen eigenen Platz und Balken hat. Die Lösung ist der gemeinsame Tisch mit Essen in der Mitte. Dann entsteht von selbst Streit um die Schüssel. Dazu das lebende Essen als eigener Gegner und die Mauer (Würgen, Eimer) als sichtbarer Einbruch. Braucht eine neue Pose (Sitzen und Essen) und Speisen als Bilder.

**Breaking (Folterwerkzeuge müssen wirken).** Die Regeln sind da, das Bild trägt sie nicht. Drei Dinge machen den Unterschied: das Werkzeug in Bewegung (Kurbel dreht, Wasser kippt, Glut zischt), die Reaktion des Opfers (Zucken, Blut, Schrei als Einblendung) und ein Publikum, das reagiert. Werkzeuge und Effekte sind Requisiten und frei bestellbar. Die Opfer-Reaktion geht zuerst mit der vorhandenen Treffer-Animation.

**Showcase (keine Animationen für Singen, Tanzen usw.).** Vorschlag in zwei Stufen:

- Stufe 1 ohne neue Figuren-Animationen: Jede Act-Art bekommt ein Requisit und einen Effekt. Singen ist Mikrofon mit Notenwellen, Tanzen die Drehung über die acht Standrichtungen mit Bodenlichtern, Feuernummer ein Flammeneffekt, Zaubern Rauch und Kaninchen, Kraftakt eine Hantel, Rede ein Pult mit Sprechblasen. Requisiten und Effekte sind frei bestellbar.
- Stufe 2 mit Freigabe: zwei bis drei echte Grund-Animationen (Singen, Tanzen, Verbeugen) für aktive Charaktere als Schub mit Kostenschätzung.
- Die Spannung kommt ohnehin nicht aus der Animation, sondern aus dem Gegner auf der Bühne, dem Gunst-Balken und der Sabotage.

**Staffel (jeder läuft in seiner Bahn).** Die Staffel ist die Vier-Team-Disziplin der Kategorie Speed und kann fast alles vom Zeitfahren erben (Welt, Abschnitte, Rangband, Regie, Tackle bei Nähe). Was sie eigen macht: der Stab, die Übergabe als Kontaktmoment und vier Teams Kopf an Kopf. Laut Interview keine Hindernisse (die hat der Spurt), und laut Chris am 14.12. „nicht nur Oval“.

## 7. Empfehlung zur Reihenfolge

**Zur Grundsatzfrage (Bühne fertig machen oder Disziplinen):** Beides nacheinander wäre zu langsam, alles gleichzeitig zu teuer. Vorschlag:

1. **Bauen:** Zeitfahren abschließen, danach den TDM-Körper (Rempler, Aufstellung nach Rolle). Dieser Kern wird von Hockey, Basketball, Football, Spurt, Takeshi, Climbing und Mini-DM geerbt. Die Level-3-Disziplinen brauchen deshalb kein Varianten-Mockup, sie werden später mit dem Kern umgezogen.
2. **Entwerfen, parallel und billig:** Varianten-Mockups für die Schwachen, in dieser Reihenfolge.

| Rang | Disziplin | Warum jetzt |
|---|---|---|
| 1 | Staffel | Vier-Team-Disziplin, erbt fast alles vom Zeitfahren, deshalb am schnellsten baubar nach dem Mockup. Zweite Variante ist seit dem Interview offen |
| 2 | Wettessen | Von dir zuerst genannt, Level 1, die Idee (Tafel) ist klar und braucht nur die Bestätigung im Bild |
| 3 | Breaking | Starke Marke des Spiels, Regeln stehen, es fehlt nur das Bild |
| 4 | Showcase | Klärt die Animationsfrage, bevor Geld in Posen fließt |
| 5 | Gewichtheben | Level 1, Strongman ist gewollt, großer Sprung |
| 6 | Eiskunstlauf | Level 1, braucht keine neuen Animationen |
| 7 | Schach | Level 1, hier ist die Richtung am offensten (Lebendschach oder Brett in Nahaufnahme) |
| 8 | Mini-DM | Vier Teams, Fallen. Kommt nach dem TDM-Körper |
| 9 | Battlefield | Vier Teams, größter Umbau, zuletzt |

Danach nach Bedarf: Fechten, Tennis, I-Spy. Takeshi und Climbing ziehen mit dem Kern um.

## 8. Wie ein günstiges Varianten-Mockup aussieht

Ziel: Chris sieht je Disziplin drei grobe Richtungen, sagt „das von A, das von C“, und erst die Mischung wird ausgearbeitet.

- **Eine Seite je Disziplin, drei Reiter (A, B, C).** Jede Variante ist eine Szene von 20 bis 30 Sekunden in Schleife, in der schrägen Draufsicht, mit echten Figuren und ihren vorhandenen Bewegungen.
- **Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert.** Requisiten sind beschriftete Platzhalter. Die Szene ist gestellt wie im Mockup „Alle 20 in der Iso-Sicht“.
- **Je Variante drei nummerierte Momente** („1 Griff in die Schüssel, 2 Tritt unter dem Tisch, 3 Würgen steckt an“) und ein Satz, warum man zuschaut.
- **Der Vier-Minuten-Streifen.** Unter jeder Szene steht ein Zeitstrahl über die ganze Disziplin: Was passiert in Minute 1, 2, 3, 4 Neues, und wo kann es kippen? Das ist der eigentliche Test gegen das Durchspulen. Eine Schleife von 20 Sekunden sieht fast immer gut aus, vier Minuten davon nicht.
- **Auswahl durch Chris:** je Moment ein Häkchen „nehme ich mit“. Die Häkchen ergeben die Mischung für den Bau-Entwurf.
- **Was nötig ist (Preisschild):** je Variante eine Zeile, welche Posen oder Requisiten sie bräuchte. So fällt früh auf, wenn eine Richtung an fehlenden Animationen hängt.

**So bleibt es billig:**

- Einmal vorab die Grundlage aus dem Mockup vom 12.12. (Raute, Figuren, Kamera, Abspielknopf) in eine gemeinsame kleine Datei legen. Danach ist jede Variante nur noch ein Drehbuch aus Daten (wer steht wo, was passiert wann).
- Ein Thread je Disziplin, ein PR, nur die eine Seite. Gelesen werden nur dieses Dokument (die Zeile der Disziplin), der Steckbrief im Iso-Konzept und die gemeinsame Mockup-Datei.
- Sichtprüfung mit drei Standbildern je Variante, keine Videos.
- Erst nach Chris' Auswahl folgt ein ausgearbeitetes Mockup der Mischung, dann der Bau.

## 9. Quellen

- `docs/design/spiel-bibel.md` (Kontakt-Check, Arena) und `docs/design/spiel-bibel-interview.md`, Block 7 „Die 20 Disziplinen“.
- `docs/design/iso-alle-20-konzept-12-12.md`: Abschnitt 2.1 (Bestand je Disziplin), Steckbriefe, Kontakt-Check auf einen Blick. Mockup `public/mockups/iso-alle-20-12-12.html`.
- `lib/resolve/format-varianten.ts` (heutige Varianten), `lib/lineups/matchday-slot-roles.ts` (Slot-Rollen), `lib/data/foundationSeedDisciplines.ts` (Kategorien), `arena-engine/reihenfolge.json` (welche Module es je Disziplin gibt).
- Vier Teams: siehe Abschnitt 1.
- Stand Zeitfahren und TDM: Commits bis #2287 und die Bau-Dokus `strecken-abschnitte-14-12.md`, `zeitfahren-rundfahrt-14-12.md`, `tdm-benchmark-bau-13-12.md`.

Nicht gelesen wurden die Engine-Module selbst und `stand-aller-disziplinen.md` im Ganzen. Es gab keine neuen Aufnahmen und keine Messläufe.
