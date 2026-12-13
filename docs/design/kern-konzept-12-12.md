# Ein Kern für alle 20 Disziplinen, in 2,5D (Konzept, Fable, 12.12.)

Grundlage: `docs/design/spiel-bibel.md` (Kern, Kontakt-Check, Arena als Sportübertragung, Arbeitsweise zu Konzepten) und Chris' Freigabe des Kern-Konzepts vom 12.12.

**Reines Konzept.** Kein Motorcode, keine Messläufe, keine PixelLab-Bestellung. Alle Zahlen zu Regeln und Reglern sind Startwerte für das End-Balancing. Mockup dazu: `public/mockups/kern-2-5d-12-12.html` (Schalter oben: Ansicht, Variante; Klick auf eine Figur schaltet die freie Kamera).

Was ich gelesen habe und was nicht: die Modulliste und Inhaltsangaben aller Engine-Module (`arena-engine/reihenfolge.json`), dazu im Wortlaut den Kontakt-Regler (`20-02`), die Kampf-Mechanik (`52-01`, Gliederung und Kopfkommentare), das TDM-Gefecht (`82-01`, `82-02`), die Pixel-Figuren (`11-01`), den Figuren-Index und die beiden Persönlichkeits-Konzepte. Die übrigen 17 Disziplinen kenne ich nur aus den Inhaltsangaben ihrer Module. Die Einstufung im Fahrplan (Abschnitt 7) ist deshalb eine begründete Schätzung; jede Disziplin bekommt vor ihrem Umbau ohnehin ein eigenes Konzept.

## Kurzfassung

1. **Ein Kern, sechs Schichten.** Bühne (Bodenebene), Körper (Kollision und Kontakt), Aktionen (Schlag, Schuss, Zauber, Heilung, Rempler …), Kopf (Verhalten aus Rolle, Slot, Traits, Persönlichkeit), Regelwerk der Disziplin und ein Ereignisstrom. Eine Disziplin ist danach nur noch ein Regelwerk plus Kulisse, kein eigener Motor.
2. **Bild = Wertung heißt: Der Kern rechnet auf der Bodenebene, und genau das wird gezeigt.** Heute ist das im TDM nicht so. Das Ergebnis wird vorab in abstrakten Runden entschieden (`tdmGefecht()`), die Figuren spielen es nach. Der Pilot dreht das um.
3. **Alles Sichtbare, Gewertete und Gesprochene kommt aus demselben Ereignisstrom.** Wertung, Boxscore, Kommentar, Kamera-Regie, Ton und Trefferfeedback lesen dieselbe Liste. Dadurch kann nichts auseinanderlaufen.
4. **Die Simulation läuft der Anzeige zwei Sekunden voraus** (wie die Sendeverzögerung im Fernsehen). So weiß die Regie, wohin sie schneiden muss, und der Kommentar endet auf dem Treffer statt danach.
5. **Persönlichkeit bestimmt, was jemand tut, nicht wie gut.** Diese Regel steht schon im Code (`kontaktProfil`, Schritt 0 vom 16.11.) und wird zur Grundregel des Kerns. Manager-Eingriffe verschieben dieselben Regler, nie Werte.
6. **2,5D: Empfehlung Raute (echte Isometrie)**, die Tribünensicht ist die Rückfallebene. Im Mockup sind beide umschaltbar. Die vorhandenen Figuren funktionieren in beiden. Diagonale Animationen sind nach meiner Einschätzung **nicht nötig**; eine Stilprobe für 8 Generationen würde das absichern.
7. **Pilot TDM:** 6 gegen 6, vier Minuten, Respawn nach 5 Sekunden, die letzten 30 Sekunden ohne Respawn. Zweite Variante „Last Team Standing“ als Best of 3 mit schrumpfendem Ring.
8. **Animationen:** Für den Pilot fehlen drei Posen (Rempeln, Abwehr, Niederschlag mit Aufstehen), dazu „Wirken“ für Magier und Heiler. Bei zwei Testteams mit zusammen 30 Figuren sind das etwa **300 Generationen**; der ganze Baukasten für alle Disziplinen etwa **840**.
9. **Fahrplan in sechs Wellen.** Kampf zuerst, dann Feldspiel, Bahn, Duelle. **Komplett neu** müssen Gewichtheben, Wettessen und Showcase; Eiskunstlauf, Speed-Schach und Zeitfahren brauchen ein neues Regelwerk auf dem Kern.

## 1. Wo wir heute stehen

| Thema | Stand im Code | Folge für den Kern |
|---|---|---|
| Vier Motoren | Die Engine hat vier „Chassis“: Kampf (`52-01`), Feldspiel (`34-01`, `34-03`), Bühne (`44-01`), Bahn (`64-02`). Jedes hat eigene Bewegung, eigenen Kontakt, eigene Kamera und eigenes HUD. | Das sind die „20 Einzellösungen“ in vier Familien. Der Kern ersetzt die vier Bewegungs- und Kontaktlösungen durch eine. |
| TDM | Seit 11.11. entscheidet `tdmGefecht()` das Spiel vorab in abstrakten Runden; die Figuren spielen es nach (`tdmReplayStarten`). Grund: Der echte Zweikampf (`stepSim`) ordnete die Teams zu schlecht nach Stärke. | Das verletzt Punkt 1 des Kontakt-Checks im strengen Sinn. Der Pilot muss zeigen, dass ein sichtbarer Kampf die Stärke trotzdem sauber abbildet (Abschnitt 2.8). |
| Kontakt | Vier getrennte Lösungen: Rempler auf der Bahn (`20-02`, `kontaktBahnVersuch`), Bodycheck im Hockey (`31-02`), Herunterziehen im Climbing (`64-01`), Ausboxen im Basketball. | Eine Kontakt-Schicht, die Disziplin liefert nur Parameter. |
| Persönlichkeit | `leitePers()` kennt sechs Typen. `kontaktProfil()` (`20-02`) macht daraus vier Regler (Kontaktbereitschaft, Härte, Disziplin, Ausweichneigung) plus Schalter für Revanche und Schutz. Wirkt heute nur im Spurt, in Takeshi und beim Schubsen in I-Spy. | Wird die Quelle für das Verhalten im Kern. Die Erweiterung auf neun Charakterzüge und zehn Regler ist in `persoenlichkeits-taxonomie-konzept-08-11.md` schon ausgearbeitet. |
| Rollen | Es gibt kein Feld „Rolle“ oder „Waffe“ am Spieler. Heiler werden aus Unterklassen geraten (`istHeiler` in `20-01`). | Zwei neue feste Spielerfelder, gepflegt per Bildsichtung (Bibel, Kontakt-Check 3). |
| Rivalität | `lib/rivalries/team-rivalries.ts` enthält die Matrix −5 bis +5, gerichtet. Auf dem Feld wirkt sie nicht. | Startwert für den Groll zwischen Spielern zweier Teams (Abschnitt 2.4). |
| Figuren | 388 PixelLab-Figuren, 80×80, Ansicht „low top-down“. Lokal liegen **vier** Standrichtungen (S, O, W, N). Erzeugt wurden sie bei PixelLab mit acht Richtungen; die vier diagonalen sind nie heruntergeladen worden. Animationen: Gehen, Angriff, Treffer, Tod, fast überall in S/O/N, West ist Ost gespiegelt. | Reicht für den Pilot fast. Es fehlen Kontakt-Posen (Abschnitt 6). |
| Boden | TDM-Kulisse ist ein Einzelbild (`public/sprites/kulissen/tdm/*.jpg`). Bodenkacheln 32×32 in Draufsicht gibt es (`public/sprites/arena/boden_*.png`). | Einzelbild fliegt raus, Kacheln werden neu für die gewählte Ansicht bestellt. |
| Takt | Die Simulation rechnet schon mit festem Takt 1/60 Sekunde (`anzeigeSechzigstel`). Gezeichnet wird trotzdem bei jedem Schritt alles neu. | Der feste Takt bleibt. Zeichnen wird davon getrennt (Abschnitt 3.5). |
| Server und Browser | Derselbe Motor läuft im Browser und kopflos in Node (`lib/battle/arena-node-motor.mjs`, `arena-node-runner.ts`), mit Tabellen für gleiche Rechenergebnisse (`arena-node-chromium-mathe.mjs`). | Bleibt genau so. Der Kern kommt als neue Module in dieselbe Engine. |

## 2. Der Kampf- und Kontakt-Kern

### 2.1 Sechs Schichten

| Schicht | Was sie tut | Beispiel TDM | Beispiel Hockey |
|---|---|---|---|
| **Bühne** | Bodenebene in Metern, Hindernisse, Zonen, Gefahren | Arena 28 × 18 m, drei Säulen, zwei Spawnzonen | Eisfläche, Bande, Tore |
| **Körper** | Jede Figur ist ein Kreis mit Gewicht, Tempo und Standfestigkeit. Kollision, Rempler, Rückstoß, Taumeln, Sturz. | Tank blockt den Weg zum Heiler | Bodycheck an der Bande |
| **Aktionen** | Baukasten aus Aktionen mit Ausholen, Wirkung, Erholung | Schlag, Schuss, Zauber, Heilung, Rempler, Abwehr | Schuss, Pass, Check, Abwehr |
| **Kopf** | Entscheidet zwei- bis viermal je Sekunde: wohin, auf wen, wie riskant, wen schützen | Assassine umläuft die Front | Verteidiger bleibt am Mann |
| **Regelwerk** | Was zählt, wann Schluss ist, was der Schiedsrichter pfeift | Ausschaltungen, vier Minuten, Respawn | Tore, Drittel, Strafbank |
| **Ereignisstrom** | Liste von allem, was passiert ist, mit Ort, Zeit, Beteiligten, Wichtigkeit | „Rempler Hulk gegen Ironhoof, Revanche“ | „Check, Foul, zwei Minuten“ |

Die vier oberen Schichten sind für alle 20 Disziplinen gleich. Eine Disziplin bringt nur ihr Regelwerk, ihre Kulisse und, wo nötig, eigene Aktionen mit (Pass, Griff, Heben).

### 2.2 Rollen aus Klasse und Waffe

Zwei neue feste Felder am Spieler: **Rolle** und **Waffe**. Sie werden einmal per Bildsichtung gepflegt (ein Agent schlägt aus Porträt, Klasse und Unterklassen vor, Chris bestätigt strittige Fälle) und ändern sich nie von selbst. Die Rolle ist Verhalten, kein Wert: Sie verändert weder die Eignung noch die Matrix.

| Rolle | Reichweite | Steht | Greift zuerst an | Kontakt |
|---|---|---|---|---|
| **Nahkampf** | 1 Schritt | vorn | wer vor ihm steht; Tanks stellen sich vor Heiler | rempelt, blockt, hält dagegen |
| **Fernkampf** | weit, braucht freie Schussbahn | zweite Reihe, sucht Deckung | Angeschlagene und Ungedeckte | meidet ihn, weicht aus |
| **Magie** | mittel, wirkt auf eine Fläche | zweite Reihe | Gruppen; Zauber kündigt sich am Boden an | meidet ihn |
| **Heiler** | mittel | hinter dem Tank | heilt zuerst den Schwächsten; ist keiner angeschlagen oder ist er allein, **greift er an** | weicht aus |
| **Assassine** | 1 Schritt, schnell | außen, umläuft die Front | hinterste Reihe: Heiler und Fernkämpfer | sticht von hinten, flieht bei Gegenwehr |

Flächenzauber und Schüsse sind sichtbar, bevor sie wirken (Kreis am Boden, Ausholen). Wer aufmerksam und schnell ist, kann herauslaufen. Das macht die Rollen lesbar und gibt dem Kommentar seine Vorlaufzeit.

### 2.3 Verhalten: woraus eine Figur entscheidet

Jede Figur bewertet mehrmals je Sekunde ihre Möglichkeiten und nimmt die mit den meisten Punkten. Die Punkte kommen aus vier Quellen, in dieser Rangfolge:

1. **Slot** (der Auftrag aus der Einsatzliste, z. B. `vanguard`, `holdline`, `breaker` aus `SLOTS_JE_DISC`): gibt den Platz in der Formation und die Hauptaufgabe vor.
2. **Rolle**: gibt Reichweite, Abstand und bevorzugte Ziele vor (Tabelle oben).
3. **Persönlichkeit und Traits**: verschieben die Regler. Quelle ist `kontaktProfil()` mit seinen vier Reglern und den Schaltern Revanche, Schutz, „haftet“; dazu die Haltung, der Zusammenhalt und die Zielneigung aus `PERSDEF` und `PERSZIEL`.
4. **Lage**: eigenes Leben, Überzahl, Spielstand, Restzeit.

Die fünf Entscheidungen, die man sehen soll:

| Entscheidung | Regler | So sieht man es |
|---|---|---|
| **Zielwahl** | Neigung (Schwache picken, den Stärksten fordern, von hinten), Groll | Der Opportunist läuft am Tank vorbei zur angeschlagenen Schützin. Der Duellant sucht den Star. |
| **Positionierung** | Slot, Rolle, Zusammenhalt | Fernkämpfer hinter Deckung, Assassine außen herum, Tank in der Lücke. |
| **Risiko** | Kontaktbereitschaft, Härte, Mindest-Aussicht (`pMin`) | Der Draufgänger rempelt auch bei schlechter Aussicht und bleibt mit wenig Leben drin. Der Vorsichtige löst sich und holt sich Heilung. |
| **Schutz** | Schalter Schutz (Loyal, Caring, Altruistic), Freundschaften im Kader | Der Tank verlässt den Platz vor dem Heiler nicht. Ein Freund wird angegriffen, der Aggro-Spieler dreht um. |
| **Revanche** | Schalter Revanche (Feisty, Vindictive), Groll-Liste | Wer gefoult oder ausgeschaltet wurde, jagt den Täter, verzeiht (Cool, Fair) oder legt nach. |

**Die Grundregel bleibt die vom 16.11.: Persönlichkeit bestimmt die Verteilung, nicht die Bilanz.** Wie gut eine Aktion gelingt, liest immer die Werte der Disziplin (die Matrix kommt über dieselbe Formel an wie heute in `tdmKaempfer`: Eignung plus ein Anteil des Einzelattributs). Die Persönlichkeit entscheidet nur, welche Aktion jemand versucht und wie oft. Damit das stimmt, kostet jeder Fehlschlag etwas (kurzes Taumeln, Puste), sonst wäre „öfter versuchen“ einfach besser.

Eine zweite Lehre aus dem Code übernehme ich wörtlich („Persönlichkeit wählt Ziel und Mut, das Handwerk ist für alle gleich“, Kommentar bei `persDefVon`): Wegfindung, Abstandhalten und das Einhalten der Formation rechnen für alle gleich gut. Sonst verliert der Draufgänger, weil er allein übers Feld läuft, und das wäre Stärke statt Stil.

### 2.4 Gedächtnis: Groll und Beziehungen

Jede Figur führt im Spiel eine kleine **Groll-Liste**: wer mich gefoult, von hinten getroffen, ausgeschaltet oder meinen Freund verletzt hat. Der Startwert kommt aus der Rivalitäten-Matrix der beiden Teams (`getTeamRelationship` in `lib/rivalries/team-rivalries.ts`): Bei −5 beginnt jeder mit Groll gegen alle Gegner, im Derby knallt es also früher. Groll verschiebt nur die Zielwahl und die Kontaktbereitschaft gegenüber dieser einen Figur.

Nach dem Spiel wandern die großen Posten in die Spielerakte (Bibel: „Spieler erinnern sich“). Das Rückspiel beginnt dann nicht bei null. Die Speicherung im Spielstand ist ein eigener kleiner Auftrag nach dem Pilot.

### 2.5 Körperkontakt und Trefferfeedback

Eine Figur ist auf dem Boden ein Kreis. Größe aus `oly-player-groesse.json`, Standfestigkeit und Wucht aus den Werten der Disziplin (heute schon so im Bahn-Rempler: WUCHT gegen ROBUST, TECHNIK zum Ausweichen).

| Kontakt | Auslöser | Folge beim Getroffenen | Preis für den Täter |
|---|---|---|---|
| **Kollision** | zwei Kreise berühren sich | beide werden auseinandergeschoben, der Leichtere mehr | keiner |
| **Rempler** | Aktion, kurzer Anlauf | Rückstoß 1 bis 2 Schritte, Schleifspur | kurze Erholung |
| **Taumeln** | harter Rempler oder Treffer | etwa 1 Sekunde halbes Tempo, keine Aktion, keine Deckung | – |
| **Tackle** | Aktion, langer Anlauf | Sturz, liegt etwa 0,5 Sekunden, steht auf | Fehlschlag: selbst kurz benommen, Puste weg |
| **Block / Abwehr** | Aktion des Verteidigers | Treffer verpufft, Angreifer prallt ab | Abwehr bindet, er kann nicht selbst zuschlagen |
| **Ausweichen** | Ausweichneigung, Technik | Angriff geht ins Leere | Position aufgegeben |

Die sechs Schutzregeln aus `kontakt-persoenlichkeit-16-11.md` (Abschnitt 3.4) gelten weiter: Schonfrist nach jedem Treffer, Deckel je Opfer, keine Zielwahl nach Tabellenplatz und so weiter. Sie verhindern, dass der Beste einfach kaputtgetreten wird.

**Trefferfeedback ohne Zahlen über den Köpfen:**

- Trefferblitz am Kontaktpunkt, die beiden Figuren frieren für zwei bis vier Bilder ein. Die Spieluhr läuft dabei weiter, es ist keine Zeitlupe.
- Sichtbarer Rückstoß mit Staub und Schleifspur.
- Blut als eigener Effekt in der Farbe der Kreatur (Regel vom 07.12.; die Bilder `fx_blut_*.png` gibt es schon).
- Der Ring am Boden zeigt das Leben, das Symbol darunter die Rolle.
- Ton: Treffer, Aufprall, Publikum. Das Heimpublikum ist lauter.
- Genaue Werte stehen im Turm und in der Fokuskarte, nie über der Figur.

### 2.6 Andockpunkte: Dreck, Verletzung, Kommentar

Der Kern baut diese drei Systeme nicht selbst. Er stellt die Stellen bereit, an denen sie einhaken.

**Dreck (Fouls, Schiedsrichter).** Jede Aktion trägt eine Markierung „sauber“ oder „unsauber“ (Schlag von hinten nach Pfiff, Nachtreten am Boden, Rempler ohne Ball). Ob jemand unsauber spielt, entscheidet der Regler Disziplin (Cheater, Cruel, Renegade ziehen ihn herunter, Fair und Disciplined hinauf). Der Schiedsrichter ist eine Figur auf dem Feld mit Blickfeld und Charakter (streng, blind, bestechlich). Sieht er das Foul, entsteht ein Ereignis mit Folge: Verwarnung, Zeitstrafe, höchstens Platzverweis. Kein Punktabzug, die bisherige Leistung zählt weiter. Was er nicht sieht, bleibt ungestraft, steht aber im Groll des Opfers. Die Figur `__schiri` gibt es bereits (Stehen, Gehen, Pfiff); weitere Schiedsrichter-Charaktere brauchen Chris' Freigabe.

**Verletzung.** Jeder harte Kontakt und jede Überlastung erzeugt ein Risiko-Ereignis. Betroffen sein können:

- der Getroffene,
- **der Angreifer selbst** (verstauchtes Handgelenk beim Schlag auf einen Golem, Sturz nach verfehltem Tackle),
- eine Figur ganz ohne Gegner (Zerrung im Sprint, Fehltritt, Erschöpfung).

Die Höhe richtet sich nach der Sportart und wird im End-Balancing auf das Ziel der Bibel eingestellt (ein Team etwa alle drei bis fünf Spieltage). Der Kern liefert Ort, Ursache, Täter und Opfer; die Folgen (Ausfall, 50 % in der Verletzungs-Disziplin, +0,5 PP für den Verursacher) laufen über die bestehenden Regeln in `docs/regeln/wertung-spieler.md`. Eine Verletzung ist immer ein Regie-Ereignis höchster Stufe.

**Kommentar.** Jedes Ereignis im Strom hat Art, Beteiligte, Ort, Zeitpunkt, eine Wichtigkeit von 1 bis 10 und Etiketten (Revanche, Derby, erste Ausschaltung, Comeback, Foul, Verletzung). Weil die Simulation zwei Sekunden vorausläuft, kennt der Kommentar das Ereignis, bevor man es sieht. Er wählt einen ganzen Satz aus der Bibliothek, der genau auf dem Treffer endet. Die Sperre gegen Wiederholung und die Spezialzeilen (Bibel, Kommentatoren) setzen auf den Etiketten auf.

### 2.7 Bild = Wertung, mit Saat, auf Server und Browser

- **Eine Partie ist vollständig beschrieben durch drei Dinge:** die Saat (Startzahl für den Zufall), die beiden Aufstellungen und die Liste der Manager-Eingriffe mit ihrem Takt. Wer diese drei hat, rechnet dieselbe Partie Takt für Takt nach.
- **Fester Rechentakt** von 1/60 Sekunde, wie heute. Die Anzeige darf Bilder auslassen oder dazwischen glätten, die Rechnung nie.
- **Eigene Zufallsströme je Teilsystem** (Bewegung, Kampf, Kontakt, Verletzung, Schiedsrichter), jeweils aus der Saat abgeleitet. Das Muster gibt es schon (`kontaktRr`, `kickoffRr`). Anzeige und Kommentar ziehen aus eigenen Strömen und können die Wertung nie verschieben.
- **Feste Reihenfolge** (Figuren immer nach ihrer Nummer), Positionen auf Zehntel gerundet wie heute in der Kampf-Zielwahl, Winkelfunktionen über die vorhandenen Tabellen.
- **Der Server ist die Wahrheit.** KI-Partien rechnet er kopflos in Node. Bei einer Menschen-Partie zeigt der Browser dieselbe Rechnung; Eingriffe gehen über den normalen Schreibweg an den Server (`authorizeServerRoomWrite`), bekommen dort ihren Takt und gehen an alle, die zuschauen. Gebucht wird, was der Server nachgerechnet hat.
- **Gleichlauf-Test statt Messlauf:** dieselbe Saat einmal in Node und einmal im Browser, die Prüfsumme des Ereignisstroms muss gleich sein. Das ist ein Bau-Test, kein Balancing.

### 2.8 Das Risiko, ehrlich benannt

Der echte TDM-Zweikampf wurde am 11.11. durch die Vorab-Rechnung ersetzt, weil er die Teams zu schlecht nach Stärke ordnete (rho je Spiel 0,32 bis 0,40 laut Kopfkommentar in `82-01`, Schranke 0,75). Der Kern muss das besser machen, sonst fällt er am Ende durch die Abnahme. Vier Hebel sind im Entwurf eingebaut:

1. Viele kleine Entscheidungen statt weniger großer: vier Minuten mit Respawn ergeben mehrere hundert Schlagwechsel, Glück mittelt sich heraus.
2. Der Ausgang jeder Aktion liest die Eignung der Disziplin, die Persönlichkeit nur die Auswahl.
3. Handwerk (Wege, Formation) ist für alle gleich gut.
4. Respawn: Ein unglücklicher früher Tod entscheidet nicht das Spiel.

Ob das reicht, zeigt erst das End-Balancing. Deshalb läuft der Pilot hinter einem Stempel und die heutige TDM-Wertung bleibt bis dahin unberührt (Abschnitt 2.10).

### 2.9 Manager-Eingriffe

Zwei bis drei Eingriffe je Spiel: Zuruf, Taktikwechsel, Auswechseln, Auszeit. **Jeder Eingriff verschiebt Regler aus 2.3, nie einen Wert.** Jeder hat einen sichtbaren Preis, deshalb gibt es keinen Knopf, den man immer drückt.

| Eingriff | Verschiebt | Preis |
|---|---|---|
| Zuruf „Auf den Heiler“ | Zielwahl aller zum gegnerischen Heiler | die eigene Front öffnet sich |
| Zuruf „Schützt X“ | Schutz-Regler für einen Mitspieler | weniger Druck nach vorn |
| Taktik „Zurückfallen“ | Formation näher an die eigene Seite | der Gegner bekommt Raum |
| Taktik „Alles nach vorn“ | Mindest-Aussicht sinkt, Kontaktbereitschaft steigt | mehr Fehlschläge, mehr Fouls |
| Auswechseln | frischer Spieler kommt | er sitzt bis zum nächsten Respawn bzw. bis zur nächsten Runde |
| Auszeit | Formation wird neu gestellt, Groll kühlt ab | einmal je Spiel, der Gegner sortiert sich auch |

Ob ein Zuruf ankommt, hängt am Charakter: Ein Egomaniac oder Renegade hört schlechter zu. Mal klappt es, mal nicht.

**(Überholt am 12.12., siehe Abschnitt 9.5: Eingriffe wirken sofort.)** ~~Ein Eingriff wirkt genau zwei Sekunden nach dem Klick.~~ Das ist die Zeit, die ein Zuruf braucht, und zugleich der Vorlauf der Simulation: Der schon gerechnete Vorlauf bleibt gültig, Regie und Kommentar stimmen weiter. Die KI nutzt dieselben Eingriffe nach denselben Regeln. Wer den Bereich delegiert hat (`isBereichDelegiert`), bekommt die KI-Eingriffe für sein Team; welches Team wem gehört, kommt wie überall aus `activeManagerTeamId` und `ownerId`.

### 2.10 Was bleibt, was ersetzt wird, in welcher Reihenfolge

**Bleibt (wird Teil des Kerns oder unverändert genutzt):**

- Figuren zeichnen: `11-01` (PixelLab-Figuren), `11-03`, `00-03` (Umfärben).
- Kontakt-Regler `20-02`: `kontaktProfil`, eigener Zufallsstrom, Zähler in WeakMaps. Er wird zur Regler-Quelle des Kopfes.
- Slots, Traits, Formkarten, Mutator: `20-01`, `20-03`. Rezepte und Eignung unverändert, die Matrix bleibt gesperrt.
- Aus `52-01` die Bausteine, die schon im Raum rechnen: `chooseTarget`, `nahschlag`, Projektile (`schrittPfeile`), Respawn (`reviveUnit`), Trade, Mehrfach-Ausschaltung, Zielansage (`71-07`), Führung (`aktualisiereFuehrung`). Sie werden die erste Fassung von Kopf und Aktionen.
- Die Abstands- und Platzlogik aus `82-01` (kein Stapeln, feste Reihenfolge, Rundung).
- HUD-System `71-01`, Wertungstabelle `52-02`, „Szene des Spiels“ und Highlights (`71-08`), Sonden (`90-*`).
- Node-Runner, Vorlauf-Dienst, Fingerabdruck, Regel-Stempel.

**Wird ersetzt (jeweils erst, wenn die Disziplin auf dem Kern abgenommen ist):**

- Vorab-Rechnungen mit Nachspielen: `tdmGefecht` und `tdmReplay*` (`82-02`), das Gegenstück im Battlefield-Pod (`81-01`, `82-03`).
- Die vier getrennten Kontaktlösungen (Bahn-Rempler, Hockey-Check, Climbing-Ziehen, Basketball-Ausboxen) durch die eine Kontakt-Schicht mit Parametern je Disziplin.
- Die getrennten Kameras (`35-05`, `62-07`, `62-09`, `65-01`, `71-06`) durch ein Kamera-Modul.
- Einzelbild-Kulissen durch gekachelte Böden (Ausnahme laut Bibel: Suchbild-Disziplinen).
- Zahlen über Köpfen durch Turm, Fokuskarte und Zeichen am Boden.

**Reihenfolge:**

| Schritt | Inhalt | Wertung berührt? |
|---|---|---|
| 0 | Bühne, Kamera und HUD als reine Anzeige für TDM: gekachelter Boden, Tiefensortierung, Regie, Turm. Der alte Rechenweg läuft darunter weiter. | Nein, Fingerabdruck bleibt gleich |
| 1 | Körper-Schicht (Kreise, Kollision, Rückstoß, Taumeln, Sturz) als neues Kern-Modul, zuerst nur mitlaufend wie Schritt 0 des Kontakt-Reglers | Nein |
| 2 | Kopf und Aktionen für TDM, Ereignisstrom, Vorlauf zwei Sekunden. TDM auf dem Kern **hinter Stempel** | Ja, aber nur mit Stempel |
| 3 | Andockpunkte: Schiedsrichter-Figur mit Blickfeld, Verletzungs-Ereignisse, Kommentar-Etiketten | Ja, hinter Stempel |
| 4 | Last Team Standing, Manager-Eingriffe | Ja, hinter Stempel |
| 5 | Chris nimmt den Pilot ab. Danach die Wellen aus Abschnitt 7. End-Balancing einmal am Schluss. | – |

**Stempel:** `seasonState.arenaKern` nach dem Regel-Stempel-Muster, Abfrage nur über `arenaKernAktivFuer(gameState, disziplinId)`, Rückweg `OLY_ARENA_KERN=alt` und `=alt-sofort`. Anlegen mit `node scripts/neue-regel.mjs`. Solange der Stempel aus ist, rechnet jede Disziplin wie heute und der Fingerabdruck steht. Die Kern-Fassung bekommt eigene Zeilen in der Soll-Datei.

## 3. 2,5D-Bühne und Kamera

### 3.1 Die Bodenebene

Alles steht auf einer Ebene mit zwei Achsen: quer und in die Tiefe. Der Kern rechnet nur in diesen Bodenkoordinaten (Metern). Erst beim Zeichnen wird daraus ein Bildpunkt, über **eine einzige Umrechnung**. Gezeichnet wird von hinten nach vorn: Wer weiter hinten steht, wird zuerst gemalt. Dadurch stehen Figuren nebeneinander und hintereinander, nie übereinander. Säulen, Tore und Banden sortieren sich genauso ein.

Der Boden besteht aus Kacheln (1 × 1 Meter). Eine Arena ist eine Kachelkarte plus Requisiten, kein Einzelbild. Das erlaubt mehrere Arenen je Disziplin aus denselben Bausteinen und eine Kamera, die fährt und zoomt.

### 3.2 Zwei Ansichten im Mockup, eine Empfehlung

| | **Raute (echte Isometrie)** | **Tribünensicht (gerade Schrägsicht)** |
|---|---|---|
| Boden | Rauten im Verhältnis 2:1, das Feld steht auf der Spitze | Rechtecke, in der Tiefe gestaucht |
| Wirkung | deutlich räumlich, klassischer Iso-Look | wie eine Fernsehkamera auf der Tribüne |
| Bildschirm | die vier Ecken sind frei, genau dort sitzt das HUD | das Feld füllt 16:9, das HUD liegt über Rand und Publikum |
| Kulissen | alles neu als Iso-Kacheln und Iso-Requisiten | vorhandene Draufsicht-Kacheln ließen sich weiterverwenden |
| Lange Bahnen (Spurt, Zeitfahren) | laufen schräg durchs Bild, Kamera folgt | laufen waagerecht |
| Figuren | vorhandene vier Richtungen genügen (siehe 3.3) | vorhandene vier Richtungen genügen |

**Empfehlung: Raute.** Sie ist das, was die Bibel mit „isometrisch“ meint, sie wirkt im Mockup klar räumlicher, und das HUD verdeckt kein Spielfeld. Der Preis: Jede Kulisse wird neu bestellt. Das verlangt die Bibel ohnehin („alles, was neu generiert wird, wird für 2,5D bzw. isometrisch bestellt“), und die Regel REMAKE statt Übertragung verlangt es auch.

Der Kern ist von der Entscheidung unabhängig. Die Ansicht steckt in einer Funktion, im Mockup ist es buchstäblich ein Schalter. Die **Kulissen** dagegen passen immer nur zu einer Ansicht. Die Entscheidung muss deshalb fallen, bevor die erste Kachel bestellt wird.

Hinweis zum Mockup: In der Ansicht „Raute“ ist die vorhandene Draufsicht-Kachel nur gedreht und sieht deshalb matschig aus. Mauer, Säulen, Publikum und alle Effekte sind Platzhalter aus Code. Echte Kacheln und Requisiten kommen von PixelLab, zuerst als Stilprobe. Den Preis je Iso-Kachel kenne ich nicht; er gehört in die Kostenschätzung der Stilprobe.

### 3.3 Brauchen wir diagonale Animationen?

**Einschätzung: nein.** Begründung:

- Die Figuren sind in „low top-down“ gezeichnet, also schräg von oben. Das passt zur Neigung beider Ansichten.
- In der Raute laufen die beiden Feldachsen im Bild flach nach rechts unten und links unten (etwa 27 Grad). Dafür passt die vorhandene Ost- bzw. West-Animation gut. Bewegungen quer dazu laufen im Bild senkrecht, dafür gibt es Süd und Nord.
- Im Kampf bewegen sich Figuren ohnehin frei in alle Richtungen und drehen sich ständig. Vier Richtungen sind der übliche Stand für Pixel-Spiele dieser Größe.

Wo es knapp wird: lange, gerade Läufe auf einer schrägen Bahn (Spurt, Staffel, Zeitfahren). Dort könnte die reine Seitenansicht leicht „rutschend“ wirken.

**Vorschlag:** eine Stilprobe mit zwei Figuren (Gehen und Angriff in Südost und Nordost, zusammen 8 Generationen), nebeneinander mit und ohne Diagonalen auf einer schrägen Bahn. Das ist eine neue Animation und braucht Chris' ausdrückliche Freigabe. Ohne Freigabe bauen wir ohne Diagonalen.

Was Diagonalen kosten würden (1 Generation je Richtung, zwei neue Richtungen je Animation, Südwest und Nordwest gespiegelt):

| Umfang | Rechnung | Generationen |
|---|---|---|
| Stilprobe | 2 Figuren × 2 Animationen × 2 Richtungen | 8 |
| Zwei Testteams, vier Grundanimationen | 30 × 4 × 2 | 240 |
| Zwei Testteams, kompletter Baukasten (Abschnitt 6) | 30 × 13 × 2, dazu „Wirken“ für 10 Figuren | etwa 800 |
| Alle 388 Figuren, vier Grundanimationen | 388 × 4 × 2 | etwa 3.100 |

**Diagonale Standfiguren** kosten vermutlich nichts: Die Figuren wurden mit acht Richtungen erzeugt (`/create-character-with-8-directions` in `scripts/figuren-erzeuge-basis-charakter.py`), lokal liegen aber nur vier. Die fehlenden vier müsste das Export-Skript nur zusätzlich herunterladen. Das ist zu prüfen, bevor man sich darauf verlässt. Sie wären nützlich, damit eine stehende Figur ihr Ziel genauer anschaut.

### 3.4 Kamera

**Regie-Modus (Standard).** Die Regie liest den Ereignisstrom zwei Sekunden im Voraus und folgt festen, erklärbaren Regeln:

1. Grundeinstellung ist die Totale: Man sieht das ganze Geschehen.
2. Das Ereignis mit der höchsten Wichtigkeit im Vorlauf gewinnt. Die Kamera ist eine halbe Sekunde vorher dort.
3. Ein Schnitt frühestens alle drei Sekunden. Liegt das Ziel nah, fährt die Kamera, statt zu schneiden.
4. **Nahaufnahme nur bei drei Anlässen:** Verletzung, krasses Play (Mehrfach-Ausschaltung, Revanche, Rettung in letzter Sekunde), knappes Ende.
5. Passiert gleichzeitig etwas Zweites, erscheint es als kleines Fenster. Die Hauptkamera bleibt.
6. In den letzten 20 Sekunden bei knappem Stand bleibt die Totale stehen, der Stand wird groß.
7. Die Regie sagt, warum sie schneidet. Im Mockup steht der Grund im Kamera-Feld.

**Freier Modus.** Ein Klick auf eine Figur oder auf ihre Zeile im Turm, und die Kamera folgt diesem Spieler. Die Regie meldet sich dann nur noch mit dem kleinen Fenster. Ein Klick auf „Regie“ gibt die Kamera zurück.

**Streckenleiste.** Bei Renndisziplinen die Strecke von oben mit allen Positionen (Vorbild Pro Cycling Manager), anklickbar: Die Kamera springt dorthin. Beim TDM ist das Gegenstück der **Spielverlauf** unten im Mockup: Vorsprung über die Zeit, Ausschaltungen, Pfiffe, Verletzungen. Ein Klick springt zur Szene.

**Zoom in festen Stufen** (1-, 1,5-, 2-, 3-fach), damit die Pixelfiguren scharf bleiben. Kamerafahrt und Zoom sind echte Geschwindigkeit, nie Zeitlupe. Zum Vorspulen läuft die Rechnung einfach schneller.

### 3.5 HUD wie eine Formel-1-Übertragung

Im Mockup zu sehen:

- **Spielstand** oben in der Mitte mit Wappen, Uhr, Format und wie viele gerade im Feld sind.
- **Abstandszeile** darunter: Vorsprung, wer aufholt, wann die Schlussphase beginnt.
- **Turm** links: Einzelwertung aller zwölf wie der Zeitenturm in der Formel 1. Platz, Teamfarbe, Kürzel aus drei Buchstaben, Rollensymbol, was die Figur gerade tut, Ausschaltungen und Vorlagen, Abstand zum Besten in PP. Umschaltbar auf Schaden oder Heilung. Eine Zeile ist anklickbar (freie Kamera).
- **Kamera-Feld** rechts: Modus, Vorschau des nächsten Schnitts, Grund, Vorausschau.
- **Fokuskarte** rechts unten: Rolle, Waffe, Auftrag, Persönlichkeit, Tendenzen in Worten und ein Satz dazu, was die Figur gerade warum tut. Hier wird die Persönlichkeit laut.
- **Eingriffe** unten mit Wirkung und Preis.
- **Kommentarzeile** mit Sprecher.
- **Spielverlauf** ganz unten.

Auf dem Feld steht keine Zahl. Ring, Rollensymbol und Kürzel liegen am Boden unter der Figur. Das heutige HUD mit Bandbreite, Über- und Unterperformance und PP (Bibel: „ist gut“) bleibt in der Aufstellung und im Endstand erhalten; der Turm ersetzt es nur während des Spiels.

### 3.6 Leistung: 24 Figuren flüssig

Die Ursachen des Ruckelns bei Takeshi sind am 22.11. gemessen und teilweise behoben worden (`takeshi-lesbarkeit-22-11.md`): Karte bei jedem Bild neu gemalt, Pixel zurückgelesen zum Graufärben, HUD zehnmal je Sekunde neu gebaut. Der Kern macht daraus Regeln für alle Disziplinen:

1. **Rechnen und Zeichnen getrennt.** Die Rechnung läuft im festen Takt, im Browser zwei Sekunden voraus in einen Puffer. Gezeichnet wird, so oft der Bildschirm es schafft, mit geglätteten Positionen. Fällt ein Bild aus, verschiebt sich die Wertung um nichts.
2. **Der Boden wird einmal gemalt**, in eine unsichtbare Zwischenfläche. Je Bild wird nur der sichtbare Ausschnitt kopiert.
3. **Figurenbilder werden einmal vorbereitet** (Teamfarbe, Graustufe für Ausgeschiedene, Spiegelung) und danach nur noch kopiert. Kein Zurücklesen von Pixeln im laufenden Spiel.
4. **Nur zeichnen, was im Bild ist.**
5. **Das HUD ändert nur, was sich geändert hat**, höchstens viermal je Sekunde. Die Uhr ist die Ausnahme.
6. **Budget:** 24 Figuren, 40 Effekte, 60 Bilder je Sekunde bei 2560×1440 auf Chris' Rechner. Wird es überschritten, fallen zuerst Effekte weg, nie Figuren oder Rechentakte.
7. Der erste Bauschritt enthält einen Bildzähler in der Entwickleransicht, damit man Ruckeln sieht, bevor Chris es meldet.

KI-Partien in Node zeichnen gar nicht und rechnen so schnell wie möglich. Die Zwei-Minuten-Grenze der Bibel hängt deshalb nur an der Rechenlast des Kerns. Sie wird im End-Balancing mit geprüft, nicht jetzt.

## 4. Pilot: TDM

### 4.1 Regeln (Variante 1: TDM mit Respawn)

- **6 gegen 6**, Arena 28 × 18 Meter, drei Säulen als Deckung, je eine Spawnzone.
- **Dauer 4:00.** Wer mehr Ausschaltungen hat, gewinnt. Kein Limit nach oben.
- **Respawn nach 5 Sekunden** in der eigenen Zone, 1,5 Sekunden Schutz (beides gibt es als `TDM_RESPAWN_SEK`, `TDM_SPAWN_SCHUTZ_SEK`). Der Tod ist sichtbar und zum Charakter passend, die Leiche bleibt bis zum Respawn liegen.
- **Letztes Gefecht:** In den letzten 30 Sekunden gibt es keinen Respawn mehr. Jede Ausschaltung zählt doppelt, weil sie zusätzlich eine Lücke reißt. Das gibt einen Schluss mit Entscheidung, ohne dem Schwächeren etwas zu schenken (kein Gummiband).
- **Gleichstand:** Es läuft weiter, die nächste Ausschaltung entscheidet.
- **Einzelwertung (PP)** aus dem Ereignisstrom: Schaden, Ausschaltungen, Vorlagen, Heilung, abgefangener Schaden (Schutz). So kommen Tank und Heiler in den Turm, nicht nur die Vollstrecker.
- **Schiedsrichter** auf dem Feld: pfeift Nachtreten auf Liegende und Angriffe im Spawnschutz. Strafe: Verwarnung, dann 10 Sekunden Bank.
- **Verletzung** möglich bei sehr harten Treffern (beide Seiten) und selten ohne Einwirkung.

### 4.2 Was man in den ersten 30 Sekunden sehen muss

1. Beide Teams stellen sich nach Slots auf: Vanguard und Hold Line vorn, Shotcaller und Rally Point dahinter, Skirmisher außen.
2. Nahkämpfer treffen sich in der Mitte, es wird gerempelt und geblockt. Wer zurückgestoßen wird, hinterlässt eine Schleifspur.
3. Fernkämpfer und Magier bleiben dahinter. Zauberkreise kündigen sich am Boden an, wer schnell ist, läuft heraus.
4. Heiler stehen hinter ihrem Tank. Der Tank bleibt in der Linie zwischen Heiler und Gegner.
5. Assassinen laufen außen herum und tauchen hinter der gegnerischen Reihe auf.
6. Die erste Ausschaltung: Die Regie ist rechtzeitig da, der Kommentar auch. Fünf Sekunden später kommt die Figur an ihrer Seite zurück.
7. Jemand wird von hinten umgerissen. Ab jetzt sieht man die Revanche (roter Ring um das Ziel, Zeile im Turm).

Das Mockup zeigt genau so einen Moment: Hulk rempelt Ironhoof (Revanche), Varric deckt Faith, Faith heilt Hulk, Moonveil hat Zeynorr im Bannkreis erwischt, Jolia sticht die ungedeckte Jenny von hinten, Umbra steht hinter dem gegnerischen Heiler, der Schiedsrichter sieht hin.

### 4.3 Persönlichkeiten im Pilot

| Typ (aus `leitePers`) | Im TDM sichtbar |
|---|---|
| Draufgänger | geht als Erster rein, rempelt oft, bleibt mit wenig Leben im Kampf, stirbt öfter und schaltet öfter aus |
| Bollwerk | hält die Linie, weicht nicht, rempelt selten und dann wirksam |
| Beschützer | bleibt bei Heiler oder Freund, dreht um, wenn der angegriffen wird |
| Duellant | sucht den stärksten Gegner und bleibt an ihm |
| Opportunist | wechselt das Ziel auf Angeschlagene, holt sich die Abstauber |
| Schleicher | umgeht die Front, greift von hinten an, flieht bei Gegenwehr |

Traits färben das: Vindictive und Feisty führen zu Revanche, Fair und Disciplined halten sauber, Cheater und Cruel treten nach, Timid und FaintHearted lösen sich früh, Loyal und Caring schützen, Egomaniac hört nicht auf Zurufe. Die vollständige Zuordnung steht in `KONTAKT_TRAIT` (`20-02`) und in der Taxonomie vom 08.11.

### 4.4 Variante 2: Last Team Standing

- **Best of 3**, kein Respawn. Eine Runde endet, wenn ein Team ausgeschaltet ist. Die Grundlage gibt es schon („Kampf bis zum Ende“, Best of 3 in `82-02`).
- **Der Ring zieht sich zu:** Nach 40 Sekunden schrumpft die sichere Fläche in Stufen, außerhalb brennt der Boden. Das ersetzt die heutige unsichtbare Verstärkung im Sudden Death (`suddenAb`) durch etwas, das man sieht, und drückt die Runde sicher unter 90 Sekunden.
- **Wer raus ist, bleibt in dieser Runde draußen** und steht am Rand. Seine Einzelwertung bleibt.
- **Zwischen den Runden** 10 Sekunden: Eingriff möglich (Auswechseln, Taktik), Regie zeigt die Szene der Runde.
- Der Charakter ist anders als mit Respawn. Vorsicht lohnt sich, Heiler sind mehr wert, Überzahl kippt schnell. Das Mockup zeigt eine Runde bei vier gegen drei.
- Dauer: drei Runden zu 60 bis 90 Sekunden plus Pausen, also 3 bis 5 Minuten.

**Dritte Variante für die Solo-Wertung (Vorschlag, nicht im Pilot):** „Champion-Duell“: Je Team treten die Sechs nacheinander eins gegen eins an, der Sieger bleibt stehen und behält sein Rest-Leben. Das ist der Platz für Stars und Zero to Hero. Sie braucht ein eigenes kleines Konzept.

### 4.5 Kontakt-Check für den Pilot

| Frage | Antwort |
|---|---|
| 1 Bild = Wertung | Ja. Der Kern rechnet auf dem Boden, die Vorab-Rechnung entfällt. |
| 2 Kontakt und Dreck | Ja: Rempler, Rückstoß, Taumeln, Tackle, Block. |
| 3 Rollen sichtbar | Ja: fünf Rollen an Waffe, Abstand und Zielwahl, dazu das Symbol am Boden. |
| 4 Persönlichkeit sichtbar | Ja: Zielwahl, Risiko, Schutz, Revanche, in Worten in der Fokuskarte. |
| 5 Dreck mit Folgen | Ja: Schiedsrichter mit Blickfeld, Zeitstrafe, Verletzung auf beiden Seiten und ohne Einwirkung. |
| 6 Spannung | Ja: Respawn hält das Spiel offen, das letzte Gefecht entscheidet. Kein Gummiband. |
| 7 Dauer | Ja: 4:00 bzw. Best of 3 in 3 bis 5 Minuten. |
| 8 Varianten | Ja: Respawn und Last Team Standing. Solo über die dritte Variante. |
| 9 Mehrere Wege | Ja: Wucht und Leben (Hauptweg), Führung und Zusammenhalt über Charisma und Spirit (Nebenweg), wie im heutigen Rezept. Matrix unberührt. |

### 4.6 Bauabschnitte für Sonnet

Jeder Abschnitt ist ein kleiner PR. Neue Engine-Module tragen das Etikett `kern` bzw. `tdm` in `reihenfolge.json`, danach `node scripts/engine-zusammensetzen.mjs`. Keine neuen Felder an Spielerobjekten (WeakMap bzw. modulweite Listen).

| Nr. | Bau | Fertig, wenn |
|---|---|---|
| B1 | Bühnen-Modul: Kachelkarte, eine Umrechnung Boden → Bild (Ansicht als Parameter), Tiefensortierung, Boden in Zwischenfläche. TDM zeichnet damit, der Rechenweg bleibt der alte. | Aufnahmen bei 1920×1080 und 2560×1440 neben dem Mockup, Fingerabdruck gleich Soll |
| B2 | Kamera-Modul: Totale, Fahrt, feste Zoomstufen, freier Modus per Klick, kleines Fenster | Klick auf Figur und Turmzeile folgt; kein Seitenscroll, nichts überlappt |
| B3 | HUD: Turm, Spielstand, Abstandszeile, Fokuskarte, Spielverlauf nach Mockup, gespeist aus den Ereignissen, die `52-01` heute schon meldet | Abgleich Mockup gegen App, Liste drin / angepasst / fehlt |
| B4 | Körper-Schicht mitlaufend: Kreise, Kollision, Rückstoß, Taumeln, Sturz, eigener Zufallsstrom | Fingerabdruck gleich Soll; Zähler zeigen, dass sie mitläuft |
| B5 | Stempel `arenaKern` mit `node scripts/neue-regel.mjs`; hinter dem Stempel TDM auf dem Kern: Kopf (Zielwahl, Position, Risiko, Schutz, Revanche), Aktionen je Rolle, Ereignisstrom, Vorlauf zwei Sekunden | Gleichlauf-Test Node gegen Browser; Stempel aus = Fingerabdruck gleich Soll; eine Partie läuft kopflos in Node durch |
| B6 | Felder Rolle und Waffe am Spieler, Vorschlagsliste aus der Bildsichtung für die zwei Testteams | Liste liegt Chris vor, strittige Fälle markiert |
| B7 | Regie-Regeln aus 3.4, Kommentar-Etiketten, Schiedsrichter mit Blickfeld, Verletzungs-Ereignisse | Regie nennt zu jedem Schnitt den Grund; Pfiff und Verletzung im Log |
| B8 | Last Team Standing mit Ring, Manager-Eingriffe mit zwei Sekunden Laufzeit, KI nutzt sie | beide Varianten spielbar, Mensch gegen Mensch und Mensch gegen KI |
| B9 | Abgleich gegen das Mockup am aktuellen echten Spielstand, Kontaktbogen | Chris nimmt ab |

Bis B9 gibt es keine rho-, Pp- oder Dauer-Messung. Das End-Balancing kommt danach einmal.

## 5. Mehrspieler

- Eingriffe und freie Kamera sind je Manager getrennt. Zwei Menschen in derselben Partie sehen dieselbe Rechnung, aber jeder seine Kamera.
- Mitschauen: Wer zuschaut, bekommt Saat, Aufstellungen und die Eingriffe mit Takt und rechnet dieselbe Partie. Es wird kein Video übertragen.
- Konferenz: Weil jede Partie aus Saat und Eingriffen entsteht, kann der Browser an jeder Stelle einsteigen (bis dorthin schnell rechnen, dann zeigen).
- Mensch gegen Mensch: Eingriffe beider Seiten wirken zwei Sekunden nach dem Klick. Niemand hat einen Vorteil aus der Verbindung.
- Nichts im Kern nimmt ein bestimmtes Team oder einen Benutzer an. Die Seiten heißen Heim und Gast; wem sie gehören, entscheidet `ownerId`.

## 6. Animations-Baukasten

Preisregel: 1 Generation je Richtung und Animation, drei Richtungen (Süd, Ost, Nord; West gespiegelt). Das gilt, solange die Bildfläche der Animation klein bleibt (`figuren-kader-dp-21-11.md`). Eine neue Figur kostet etwa 22 bis 25 Generationen: Standfigur 10, zwölf Animationsrichtungen, kleine Reparaturen (gemessen am 21.11.: 147 für sechs Figuren).

**Annahme für die Schätzung:** zwei Testteams mit zusammen 30 Figuren (15 je Kader, die Zahl aus dem PM-Plan vom 08.12.). Welche zwei Teams es sind, ist offen. Davon hängen auch die fehlenden Standfiguren ab.

| Pose | Wofür | Gibt es? | Je Figur | 30 Figuren |
|---|---|---|---|---|
| Stehen | alles | ja, 4 Richtungen lokal (8 bei PixelLab) | 0 | 0 |
| Gehen / Laufen | alles | ja (S/O/N) | 0 | 0 |
| Angriff (Schlag oder Schuss, je nach Figur) | Kampf | ja (S/O/N) | 0 | 0 |
| Treffer | Kampf, Kontakt | ja (S/O/N) | 0 | 0 |
| Tod | Kampf | ja (S/O/N) | 0 | 0 |
| Taumeln | Kontakt | **aus Vorhandenem:** Treffer-Bild plus Schräglage und Wanken im Code | 0 | 0 |
| **Rempeln / Schubsen** | Kontakt, alle Kontaktsportarten | fehlt | 3 | 90 |
| **Abwehr / Block** | Kampf, Feldspiel | fehlt | 3 | 90 |
| **Niederschlag mit Aufstehen** | Tackle, Sturz, Check | fehlt (der Tod taugt nicht: er ist endgültig und oft blutig) | 3 | 90 |
| **Wirken** (Zauber, Heilung) | Magier und Heiler | fehlt als eigene Pose; nur für etwa 10 der 30 | 3 | 30 |
| **Paket A: Pilot TDM** | | | | **300** |
| Wurf / Schuss mit Ball oder Puck | Basketball, Football, Hockey | fehlt | 3 | 90 |
| Greifen (Steal, Rebound, Fangen) | Feldspiel | fehlt | 3 | 90 |
| Klettern | Climbing, Takeshi | fehlt (eine Figur hat `hyroxKletter`) | 3 | 90 |
| Tragen / Heben / Ziehen | Gewichtheben neu, HYROX, Tauziehen | fehlt | 3 | 90 |
| Ausweichen / Sprung | Takeshi, Fechten, Tennis | fehlt | 3 | 90 |
| Jubel | Einlauf, Ende, Star-Auftritt | fehlt | 3 | 90 |
| **Paket B: Rest für alle Disziplinen** | | | | **540** |
| **Kompletter Baukasten** | | | | **etwa 840** |

Einordnung:

- Paket A ist das, was der Pilot wirklich braucht. Ohne Paket A läuft der Pilot trotzdem: Rempeln als verkürzter Angriff mit Ruck nach vorn, Abwehr als Standbild mit Aufblitzen, Sturz als gekippte Figur. Das ist die „günstige Kombination vorhandener Animationen“, sieht aber deutlich schwächer aus als das Mockup verspricht. Der Tod-Ersatz für den Sturz ist die schwächste Stelle.
- Paket B wird erst mit den Wellen 3 bis 6 gebraucht und sollte je Welle einzeln freigegeben werden. Nicht jede Figur braucht jede Pose: Klettern nur, wer in Climbing oder Takeshi aufgestellt wird.
- Bei 5.000 Generationen im Monat passt Paket A für zwei Teams bequem neben die laufenden Kulissen. Der komplette Baukasten für alle 388 Figuren wären rund 11.000 Generationen. Deshalb gilt die Bibel-Regel: nur aktive Charaktere, in Monatsschüben.
- Diagonale Richtungen kämen obendrauf (Abschnitt 3.3). Ich rate ab.
- Jede Pose greift die Eigenheit der Figur auf (Regel vom 07.12.): Jolia rempelt nicht wie Hulk. Die Beschreibung je Figur gehört vor die Bestellung.
- Ablauf wie immer: erst eine Stilprobe mit zwei Figuren, dann QS, dann der Rest. **Bestellt ist nichts.**

## 7. Umbau-Fahrplan für alle 20 Disziplinen

Drei Stufen:

- **Portieren:** Die Disziplin rechnet schon im Raum. Bühne, Kamera, HUD und Kontakt kommen vom Kern, das Regelwerk bleibt.
- **Umbauen:** Der Sport bleibt, aber die Rechnung muss vom Zahlenstrahl oder von der Vorab-Rechnung auf die Bodenebene.
- **Neu:** Es gibt heute kein Raumgeschehen, das den Kontakt-Check bestehen könnte. Die Disziplin wird neu entworfen.

| Welle | Disziplin | Heute | Stufe | Was der Kern übernimmt, was neu muss |
|---|---|---|---|---|
| 1 | **TDM** | Vorab-Rechnung, nachgespielt | Umbauen (Pilot) | alles aus Abschnitt 4 |
| 2 | **Mini-DM** | jeder gegen jeden, ein Leben (`83-01`) | Umbauen | Kern wie TDM, eigenes Regelwerk; die natürliche Solo-Disziplin |
| 2 | **Battlefield** | Pod mit Kontrollpunkten, Vorab-Gefecht je Ort (`81-01`) | Umbauen | Kontrollpunkte als Zonen der Bühne, sonst Kern |
| 3 | **Hockey** | rechnet im Raum, hat Bodycheck, Strafen, Rollen | Portieren | Check, Taumeln und Sturz gehen in die Kontakt-Schicht; Eisfläche gekachelt |
| 3 | **Football** | rechnet im Raum (Downs, Snap) | Portieren | Tackle ist Kern-Kontakt; Feld gekachelt |
| 3 | **Basketball** | rechnet im Raum, Ausboxen als fester Faktor | Portieren | Ausboxen und Screens als echter Körperkontakt; dritte Variante Streetball 1 gegen 1 |
| 4 | **Spurt** (Hatz, HYROX) | Position auf einer Linie, Rempler vorhanden | Umbauen | von der Linie auf die Bodenebene: Bahnen nebeneinander, Rempeln seitlich |
| 4 | **Takeshi's Castle** | Linie mit Fallen, 24 Läufer | Umbauen | Gedränge als echte Kollision; Fallen als Gefahren der Bühne; Leistungsbudget hier zuerst prüfen |
| 4 | **Staffel** | Oval, Übergabe | Umbauen | Wechselzone als Kontaktzone (Gedränge, Stab weg) |
| 4 | **Climbing** | Wand, Herunterziehen an Kreuzungsgriffen | Umbauen | die Wand ist die „Bodenebene“, nur senkrecht; Ziehen wird Kern-Kontakt |
| 4 | **Zeitfahren** | Einzelstart, kein Gegner im Bild | Umbauen, Regelwerk neu | Kontakt fehlt heute ganz. Vorschlag: Paarstart bzw. Verfolgung, damit man sich einholen und abdrängen kann. Eigenes Konzept. |
| 5 | **Fechten** | Duell auf der Bühne | Umbauen | Duell auf einer schmalen Bahn mit Vor und Zurück (Vorbild Nidhogg); Kern-Aktionen Schlag, Abwehr, Ausweichen |
| 5 | **Tennis** | Duell, Aufschlag und Druck | Umbauen | Platz als Bodenebene, Ball als Geschoss des Kerns; Dreck über Schiedsrichter und Psychospiel |
| 5 | **Breaking** (Folter) | Folterbank, Runden | Umbauen | wenig Bewegung, aber Trefferfeedback, Verletzung, Aufgeben und Schiedsrichter kommen vom Kern |
| 6 | **Gewichtheben** | Rundenrechner mit Lasten, kein Raumgeschehen | **Neu** | Strongman-Stationen nach Physical 100: Tragen, Schieben, Ziehen auf der Bodenebene, zwei Teams gleichzeitig, Gedränge an den Stationen. Der Tauziehen-Prototyp (`public/mockups/tauziehen-prototyp.html`) ist ein Anfang. |
| 6 | **Wettessen** | Esser an festen Plätzen, Zonen | **Neu** | Tafel als Kampfzone: Essen sichern, Teller wegstoßen, dem Nachbarn den Bissen klauen, Schiedsrichter am Tisch |
| 6 | **Showcase** | Talentshow mit Acts und Jury | **Neu** | Auftritt auf der Bühne mit Sabotage aus den Kulissen; ohne Kontakt-Idee fällt sie durch Frage 2 |
| 6 | **Eiskunstlauf** | Kür mit Sturz, Duett | Umbauen, Regelwerk neu | Eisfläche ist eine Bodenebene, Laufwege vom Kern; Kontakt nur, wenn zwei Paare gleichzeitig laufen. Eigenes Konzept. |
| 6 | **Speed-Schach** | Brett und Uhr | Umbauen, Regelwerk neu | kein Körperkontakt nötig (Bibel). Der Kern liefert Bühne, Schiedsrichter, Dreck ohne Körper (Uhr, Ablenken) und Persönlichkeit. |
| 6 | **I-Spy** | Suchräume, Schubsen am Fundort | Portieren | Ausnahme der Bibel: Einzelbild als Feld bleibt erlaubt. Schubsen und Festhalten gehen in die Kontakt-Schicht. |

Hinweise zum Fahrplan:

- **Jede Disziplin bekommt vor ihrem Umbau ein eigenes Konzept mit Mockup und Kontakt-Check.** Dieser Fahrplan ersetzt das nicht.
- Welle 3 ist bewusst die Feldspiel-Familie: Sie rechnet schon im Raum und zeigt am schnellsten, dass der Kern mehr kann als Kampf.
- Welle 4 ist der größte Brocken, weil die Bahn-Familie heute auf einer Linie rechnet.
- Welle 6 ist am unsichersten. Dort ist „neu“ wörtlich gemeint: neues Spielprinzip, neue Abnahme, neue Animationen.
- Solange eine Disziplin nicht umgestellt ist, läuft sie wie heute. Der Stempel gilt je Disziplin, die Liga spielt also die ganze Zeit mit allen 20.
- Kulissen werden je Welle bestellt, immer für die gewählte Ansicht, immer zuerst als Stilprobe.

## 8. Offene Fragen an Chris

1. **Raute oder Tribünensicht?** Bitte im Mockup umschalten. Empfehlung Raute. Die Entscheidung bestimmt, wie alle Kulissen bestellt werden.
2. **Welche zwei Testteams?** Davon hängen die Kosten ab (Kadergröße, fehlende Figuren).
3. **Animationen:** Paket A (etwa 300 Generationen für zwei Teams) freigeben, oder den Pilot zuerst mit Kombinationen aus Vorhandenem bauen? Und: Stilprobe Diagonalen (8 Generationen) ja oder nein?
4. **TDM-Regeln:** vier Minuten, Respawn 5 Sekunden, letzte 30 Sekunden ohne Respawn. Passt das? Soll es die dritte Variante „Champion-Duell“ für die Solo-Wertung geben?
5. **Eingriffe wirken zwei Sekunden nach dem Klick.** In Ordnung, oder fühlt sich das zu träge an?
6. **Rolle und Waffe:** Ein Agent schlägt aus Bild und Klasse vor, du bestätigst nur strittige Fälle. Einverstanden?
7. **Schiedsrichter:** Eine Figur gibt es. Sollen für „streng, blind, bestechlich“ weitere Schiedsrichter-Figuren entstehen (Freigabe nötig)?
8. **Fahrplan:** Reihenfolge der Wellen in Ordnung? Und darf die heutige TDM-Vorab-Rechnung nach dem End-Balancing ganz weg, oder soll sie als Rückweg bleiben?

## 9. Entscheidungen (Chris und PM, 12.12.)

Chris: „Für erste Entwürfe bist du der PM und entscheidest; nur Gravierendes entscheide ich.“ Diese Antworten auf Abschnitt 8 gelten ab jetzt:

1. **Iso-Sicht (Raute) ist gesetzt.** Alle Kulissen, Böden und Requisiten werden für die Raute bestellt. Die Tribünensicht ist keine Ansicht im Spiel.
2. **Testteams:** zwei Teams, deren Spieler bereits vollständige PixelLab-Figuren haben (bevorzugt menschliche Teams, die laut Regel vollständig sind). Der Bau-Agent wählt sie nach diesem Kriterium und nennt sie im PR.
3. **Animationen:** Der Pilot baut zuerst mit vorhandenen Animationen und Kombinationen daraus, ohne neues Animationspaket. **Diagonalen kommen auf jeden Fall:** Zuerst prüfen, ob die acht Richtungen der vorhandenen Figuren ohne neue Generation abrufbar sind. Sonst folgt eine Stilprobe mit 8 Generationen und danach die Bestellung für die Testteams mit Kostenschätzung.
4. **TDM-Regeln wie vorgeschlagen:** 4:00, Respawn nach 5 s, die letzten 30 s ohne Respawn. Last Team Standing bleibt Variante 2. Ein Champion-Duell gibt es vorerst nicht (PM).
5. **Eingriffe wirken sofort, nicht nach zwei Sekunden.** Folgen für den Bau:
   - Der Eingriff gilt ab dem angezeigten Zeitpunkt.
   - Der schon gerechnete Vorlauf ab dort wird verworfen und mit gleichem Zustand und gleichem Zufallsstrom neu gerechnet (Schnappschuss je Tick). Vorbereitete Kommentar- und Regie-Einträge aus dem verworfenen Vorlauf fallen weg.
   - Der Eingriff wird mit Tick gespeichert, damit die Nachrechnung auf dem Server gleich bleibt (Gleichlauf Node gegen Browser).
   - Sichtbar wird er sofort: Über den betroffenen Figuren erscheint eine Sprechblase oder ein Zeichen, zum Beispiel das Zuruf-Symbol. Wer nicht zuhört (Egomaniac, Renegade), zeigt ein Abwinken oder ein Fragezeichen.
6. **Rolle und Waffe:** Ein Agent schlägt sie vor, Chris bestätigt nur strittige Fälle.
7. **Schiedsrichter:** Neue Figuren „streng“, „blind“ und „bestechlich“ sind freigegeben, jeweils mit Namen und Porträt aus PixelLab. Vor der Bestellung kommt eine Kostenschätzung.
8. **Fahrplan:** Die Reihenfolge der Wellen bleibt. Die TDM-Vorab-Rechnung fällt nach dem End-Balancing ganz weg, bis dahin bleibt sie der Rückweg hinter dem Stempel `arenaKern`.
