# Ereignis-Briefe (Stempel `ereignisse`)

Katalog und Mockup: `docs/design/ereignis-katalog-21-12.md`, `public/mockups/ereignis-katalog-21-12.html`.

## Chris, wörtlich

- 21.12.: Welt-Ereignisse sind rot im Postfach, „Weiter“ ist gesperrt, bis sie abgehandelt sind, die Leertaste springt zuerst hin.
- 22.12.: „Bei den Ereignissen würde ich trotzdem weiterhin dabei bleiben. Dass man die abhandelt. Also weiter sperrt weiterhin alle.“
- 22.12.: „ist freigegeben bitte ereignisse so bauen“
- 22.12.: „Moral -2 wirkt so lapidar gegen den Boost an Fans? Finde es sollte auch davon abhängen was für einen charkater der spieler hat und seiner wichtigkeit. Hohe wichtigkeit kann mehr bringen aber kostet den spieler mehr moral wenner keinen bock auf so events hat“
- 23.12.: „bei den Auswahlmöglichkeiten bringt Ramona hier gerade richtigerweise an, dass es ja eigentlich viel zu einfach ist, die ich sag mal, Low-Effort-Option zu nehmen, die sich am wenigsten auswirkt. Deswegen mach mal alles, was sich wirklich auf Plus-Minus auswirkt, raus und nur diese neutralen Sachen mit rein. […] Aber nachdem du die Option gewählt hast, soll das Fenster nicht direkt weggehen, sondern dann soll man auch die Auswirkungen sehen“

## Folgen erst nach der Wahl (`lib/ereignisse/vor-der-wahl.ts`, nur Anzeige)

- **Offene Antwort:** nur Taten (Merkliste, Transferliste, Binde, Training, Absperren), Versprechen mit Frist ohne Zahlen und der eigene Preis („kostet 0,5 C“), dazu ohne Zahl „Beziehung wächst“, wenn alle Paare der Antwort gewinnen (wer sich zerstreitet, bleibt die Überraschung). Alle Schilder in einer Farbe, Reihenfolge je Brief fest gemischt.
- **Verratende Sätze** in Brief und Antwort werden beim Anzeigen ersetzt (`VERRAETER`), deshalb wirkt das auch auf schon zugestellte Briefe. Neuer Katalogtext: keine Folgen hineinschreiben.
- **Nach der Wahl:** der Brief bleibt offen und zeigt die gewählte Antwort mit den gebuchten Folgen (Zahlen und Grund), die übrigen Antworten verschwinden ohne ihre Folgen.

**Alle anderen Briefe mit Antwort** (Trainingswunsch, Angebote zwischen Teams und Vermittler, Auslandsangebot, Kreditanfrage; `lib/foundation/inbox-antwort.ts`):

- Vor der Wahl bleibt, was das Geschäft ist (Ablöse, Gehalt, Raten, Zinsen, Laufzeit, Preis). Weg sind Folgen daraus (Moral, Fans, Vorstand) samt „Keine Folgen“, „Empfohlen“, Farben und Hover.
- Nach der Wahl bleibt der Brief stehen („Deine Wahl“, „Das ist passiert“) und ist später wieder so zu öffnen. Kredit und Ausland lesen die Antwort aus dem Spielstand; Trainingswunsch und Team-Angebot legen eine Marke in der Gelesen-Liste des Managers ab (`antwort|<art>|<brief>`).
- Offen: „X hat zugestimmt“ (Abschluss-Karte), Sponsorentermin, Spielergespräch.

## Regeln

- **Nur neue Spiele**, Rückweg `OLY_EREIGNISSE=alt`. Abfrage nur `ereignisseAktivFuer(gameState)`.
- **Wertung und Spielerwerte bleiben unberührt.** Erlaubte Hebel: Kasse, Moral, Vorstandsvertrauen, Fans, Vormerken, Zusage, Beziehung, Merkliste. **Einzige Ausnahme:** die Schicksalstage (unten) wirken befristet auf Form, Erschöpfung, Erholung, Verfügbarkeit und Bauzeit.
- **Gezeigt = gebucht:** Was nach der Wahl an der Antwort steht, ist genau das Gebuchte. Texte versprechen nichts, was keine Mechanik einlöst; Zahlen kommen aus dem Spielstand.
- **Geld wird genau einmal gebucht** und steht im Ereignisbuch; Kontoauszug und GuV lesen es von dort.
- **Takt:** je Team und Halbserie ein Spieler-, ein Team- und ein Liga-Brief, höchstens ein neuer je Spieltag und zwei offene. Frist zwei Spieltage, dann gilt die Standardantwort. Mit dem Teil `kabine` kommt ein vierter Platz **Kabine** dazu (nur mit Anlass; S36, S37, `menschen.md`). Der Teil `kabine-paare` legt T32 und T33 auf denselben Platz.
- **Börsen-Briefe** (W01, W02) kommen nur zum Saisonstart mit dem echten Weltfaktor. Ein Einbruch mitten in der Saison (W05) bleibt gesperrt.
- **Grundsatz (22.12.):** Nichts tun ist nie die beste Antwort, und keine Antwort hat nur Vorteile.
- **Welt-Briefe** sind Pflicht (Chris, alle ohne Ausnahme; ohne Wahl genügt „Gelesen“): keine Frist, „Weiter“ ist gesperrt, „Alle gelesen“ lässt sie aus. KI-Teams und delegierte Bereiche (`ereignisse`) antworten sofort und halten niemanden auf.
- **Ein Welt-Brief je Spieltag** (`lib/ereignisse/takt-liga-welt.ts`): alle fälligen Meldungen stehen zusammen, mit höchstens einer Entscheidung. Höchstens drei je Saison (Start, nach der Mitte, ein Anlass), keine Meldung zweimal.
- **Liga-Lagen:** je Halbserie genau eine, für alle Klubs dieselbe, je Saison jede höchstens einmal.
- **Nachträge** (zweite Rate, Rückfluss aus dem Liga-Topf, Ausgang eines Duells) sind eigene Berichte und zählen nicht als Brief (`nachtrag`).
- **Gewöhnung statt Deckel:** dieselbe Geste wirkt beim zweiten Mal halb, ab dem dritten Mal ein Viertel.

## Endspurt (29.12., Teil `endspurt` in `menschen.md`)

Briefe vor den Spieltagen 15 bis 19, nur mit echtem Anlass, höchstens einer je Spieltag und Klub, jede Art einmal je Saison
(`lib/ereignisse/katalog-endspurt.ts`, Zahlen in `ENDSPURT`, ungemessen). Sie kommen zusätzlich zu den Halbserien-Plätzen.

| Nr. | Anlass | Entscheidung |
|---|---|---|
| E01 | Liga 1, Rang 1 bis 3, Spitze aufholbar | Titel ansagen (Versprechen), Prämie (1 C) oder leise bleiben |
| E02 | Liga 2, Aufstieg oder Playoff in Reichweite | Ziel ausrufen (Versprechen), Sonderzug (0,5 C) oder flach halten |
| E03 | Liga 1, Abstiegsbereich oder knapp davor | Klassenerhalt versprechen, Mannschaftsabend (0,4 C), Klartext oder Ruhe |
| E04 | Spieltag 19, noch offen | Kurve einladen (0,5 C), abschirmen oder nichts ändern |
| E05 | ab Spieltag 17: Vertrag eines Stars läuft aus, Gespräch erlaubt | Gespräch zusagen, warten oder Transferliste |
| S11 | angekündigtes Karriereende, noch ohne Brief | wie bisher |

Keine Folge gibt Punkte oder ändert Spielerwerte. Rückweg `OLY_MENSCHEN_AUS=endspurt`.

**Weniger Rauschen (29.12.):** „Ausgleich Werbetopf“ steht nur im Kontoauszug. Die Quittung eines Versprechens (`ZE1`) ist keine eigene
Meldung: der ursprüngliche Brief kommt ungelesen wieder hoch und zeigt den Ausgang. Mit Teil `ansprache-takt` spricht ein KI-Klub ohne
Druck nur an einem Teil der Spieltage (`KI_ANSPRACHE_ANTEIL` je Sportchef, `OLY_MENSCHEN_AUS=ansprache-takt`).

**Sammelzeilen (29.12., `lib/foundation/inbox-info-sammel.ts`):** ab drei gleichartigen grauen Info-Meldungen eines Teams eine Zeile, auch für
Saisonrückblick, gekippte Moral, Rückkehrer, Kassenstürze und Sponsor-Auszahlungen. Nur Anzeige (wirkt in laufenden Spielen), Gelbes, Rotes
und Entscheidungen bleiben einzeln. Ausnahme: ab zwei verfehlte Vorstandsziele werden zu EINEM roten Brief (jedes Ziel mit Ergebnis, Folge und Knopf; `inbox-postfach.ts`). Verkaufs-Vermerke des Vorstands (`gameState.gameInboxItems`) und Werbetopf-Buchungen stehen nicht im Postfach.

## Charakter und Wichtigkeit

Trifft ein Brief einen bestimmten Spieler, hängen die Folgen an ihm (`lib/ereignisse/charakter.ts`).

- **Wichtigkeit:** das gegebene Rollen-Versprechen, sonst der Rang im Kader. Ergänzung (Ersatz, Reserve), Stammspieler (Stamm, Rotation), Star (Star, Schlüsselspieler).
- **Haltung:** je Anlass zählen bestimmte Wesenszüge als passend oder störend (`ANLAESSE`). Mehr passende als störende heißt „mag es“, umgekehrt „mag es nicht“, sonst neutral. Jede Vorlage nennt ihre Anlässe in `charakter` (leer, wenn sie keinen bestimmten Spieler trifft).
- **Fest im Brief:** die Zahlen und ein kurzer Grund werden beim Zustellen in den Brief geschrieben.
- **KI:** bei S16 und L18 wählt sie nach genau diesen Zahlen die beste Antwort (1 je Fan-Prozent, 0,5 je Moral-Punkt, 10 je Vertrauens-Punkt, −2 je C). Geld gibt sie nur ab 20 C Kasse aus, delegierte Manager nie.
- **Nula (Chris 22.12., wörtlich):** „P-S versucht auch immer Nula happy zu halten wenn es netscheidungen dafür gibt weil sie so wenig spielt soll sie wneigstens abseits vom platz happy sein“. Führt der Computer P-S (auch delegiert), nimmt er die Antwort mit der besten Wirkung auf Nulas Moral und verspricht keine Einsätze; delegierte Manager weiter nie mit Geld. Der Mensch entscheidet selbst. Unverkäuflichen Spielern wird bei S03 kein Wechsel angeboten (`lib/ereignisse/takt.ts`).
- Folgen für den ganzen Kader (T05 „Feiern lassen“, T06, T07, L12, W02) sind weiter für alle gleich.

### Moral und Nutzen je Spieler

Je Zelle: Ergänzung / Stammspieler / Star.

| Brief, Antwort | Moral: mag es | Moral: neutral | Moral: mag es nicht | Nutzen |
|---|---|---|---|---|
| L18 Spieler schicken (je Spieler) | +2 / +2 / +2 | −2 / −3 / −4 | −6 / −9 / −12 | Fans +1 / +2 / +2,5 % |
| S16 Öffentlich entschuldigen | +1 / +1 / +1 | −3 / −4 / −5 | −6 / −8 / −11 | Fans +2 / +3 / +4 % |
| S16 Intern rügen | −2 / −2 / −3 | −4 / −5 / −6 | −7 / −9 / −11 | Vertrauen +0,05 / +0,1 / +0,15 |
| S16 Decken (ohne Charakter) | +4 / +5 / +6 | +4 / +5 / +6 | +4 / +5 / +6 | Fans −1 / −2 / −3 % |
| S03 Vertrösten | −1 / −2 / −3 | −3 / −5 / −7 | −6 / −9 / −12 | keiner |
| S03 Wechsel anbieten | +3 / +4 / +5 | +1 / 0 / −2 | −4 / −6 / −9 | vorgemerkt, Fans −0,5 / −1 / −3 % |
| T05 Fokus halten (wer spricht) | +4 / +5 / +6 | +3 / +3 / +3 | −2 / −3 / −4 | keiner |

S03 „Einsätze zusagen“: Moral +5 sofort, gehalten +3, gebrochen −8 / −10 / −14.

Zum Vergleich L18: „Stand bezahlen“ bringt Fans +3 % für 0,5 C, „Absagen“ Fans −2 %. Zwei Stars bringen also bis zu +5 %, kosten bei zwei Unwilligen aber zusammen 24 Moral.

## Spieler-Ereignisse (S-Teil, 22.12.)

Vorlagen in `lib/ereignisse/katalog-spieler.ts` mit eigenen Charakter-Tabellen (Moral je Haltung und Wichtigkeit, wie oben), Takt, KI und Zusagen in `takt-spieler.ts`, Lesehelfer für alle Kataloge in `helfer.ts`.

- **Gleiche Zahl Briefe:** Der Spieler-Platz je Halbserie bleibt. Seltene Anlässe (Abschied, Strafe, alter Klub) gehen vor, der Rest mischt je Team.
- **KI** wählt bei den neuen Spieler-Briefen nach Harmonie, Popularität und Finanzen ihres Sportchefs, gibt nur ab 15 C Kassenpolster Geld aus und verspricht nie etwas. Delegierte Manager nie mit Geld.
- **Zusage mit Disziplin** (Wunschdisziplin) zählt nur Einsätze darin; kommt sie in der Frist nicht dran, entfällt die Zusage. **Zusage gegen den alten Klub** gilt genau für diesen Spieltag, der Brief hat dafür nur einen Spieltag Frist.
- **Versprechen „bleibt“** (Treueschwur): abgerechnet am ersten Spieltag der neuen Saison, als eigener Bericht im Postfach.
- **Transferliste statt „zum Verkauf merken“** (22.12.): die Antwort setzt wirklich auf die Liste (nur wenn sie im Spielstand gilt). Die Stimmung steht im Brief, die Liste bucht keine zweite Reaktion. Die KI listet nur nach ihrer eigenen Regel.
- **Einsatz-Zusagen:** wer im Fenster verletzt oder gesperrt ist, hat das Wort nicht gebrochen (Zusage entfällt).
- **Kapitänswechsel:** Der Preis steht als rote Folge im Brief (`art: "regel"`, nur Anzeige); gebucht wird er von der Kapitänsregel.
- **Nichts tun ist nie die beste Antwort** (22.12.): auch die passive Antwort kostet etwas.
- **Zweiter Teil** (`katalog-spieler-b.ts`): S04, S08, S10, S12, S15, S18 bis S21, S27 bis S31, S33. „Klar über Erwartung“ heißt: die letzten drei Einsätze liegen mindestens 15 % über dem Grundwert. Berichte (S08, S10, S30, S33) teilen sich den Spieler-Platz mit den Briefen.
- **Zusage „Schonen“** (S20) ist gehalten, wenn der Spieler NICHT aufgestellt war; **„Ins kalte Wasser“** bucht die Moral nach dem Ausgang der Disziplin. **Vorschuss** (S15) fließt in fünf Raten je Spieltag zurück, der Rest zum Saisonwechsel.
- Nicht gebaut: S13 (ein Beiname hat keinen Ort im Spiel), S24 (Leiden-System fehlt).
- Katalogpunkte ohne Mechanik entfallen: keine Liga-Akte, kein Gehaltsabzug beim Spieler, keine Forderung „+5 % später“.

## Liga-Lagen und Welt-Meldungen

Vorlagen in `lib/ereignisse/katalog-liga-welt.ts`.

| Nr. | Worum es geht | Antworten und Folgen |
|---|---|---|
| L08 | Ein Wunderkind (höchstens 19, ohne Vertrag bei uns) macht die Runde. In etwa jedem dritten Fall ist nichts dran, der Brief sieht gleich aus. | Merken (Merkliste) oder ignorieren |
| L11 | Bücherprüfung, höchstens jede zweite Saison | 1 C sofort, zweimal 0,55 C oder Einspruch (0,3 C Gebühr, 0,5 C, Vertrauen −0,1). Alles geht auf den Cent zu gleichen Teilen an alle zurück, sobald alle geantwortet haben. Zahlen ist Pflicht, auch bei leerer Kasse. |
| L13 | Hitzewelle, nur erste Halbserie und nur mit Fans | Freigetränke (0,3 C an die Stadt, Fans +2 %) oder nichts (Fans −2 %) |
| L19 | Kampfansage des nächsten Gegners, Frist ein Spieltag | Zurücksticheln (Moral +2, Fans +1 %; danach weniger Punkte: Moral −3, Fans −1 %), auf dem Platz antworten (mehr Punkte am Spieltag: Moral +4, Fans +2 %; weniger: Moral −2) oder schweigen (Moral −1) |
| W03 | Der Ausblick wechselt die Seite (Weltfaktor ab der übernächsten Saison), Saisonstart. Der Text nennt Prozent Einnahmen gegenüber heute, keinen Faktor. | nur Nachricht |
| W08 | Meister der Auslandsligen, Saisonstart | nur Nachricht |
| W09 | Ein Auslandsklub braucht Geld. Auswahl und Anzeige der drei Spieler nur mit dem, was der Klub sieht (Marktwert, fremd als Spanne). | „Gelesen“ genügt, „Alle drei merken“ ist freiwillig |
| W12 | Eine Größe im Ausland hört nach der Saison auf, nach der Mitte | nur Nachricht |

Weitere Welt-Meldungen und die Besten der Halbserie in `lib/ereignisse/katalog-welt-zwei.ts`, alle ohne Wahl.

| Nr. | Worum es geht | Wann und Folgen |
|---|---|---|
| L03, L24 | Ein Bericht je Halbserie: die besten sechs nach PP, Spieler der Halbserie, wer am meisten geholfen hat | nach dem letzten Spieltag der Halbserie, Moral +3 für die eigenen Geehrten |
| W07 | Einer der 60 wertvollsten Spieler wechselt zwischen unserer Liga und dem Ausland | bei Anlass |
| W10 | Heimkehr aus dem Ausland, nur beim Klub mit Freunden des Heimkehrers | Moral +2 für die Freunde |
| W11 | Auffällig viele Talente unter den Wiedergeburten, nur Gebiet, nie Namen oder Zahlen | Saisonstart |
| W13 | Nach einem Boom (Faktor ab 1,05) hat ein Gebiet viel mehr Kasse als die anderen; ersetzt W04 | Start oder Mitte |
| W14 | Ein Auslandsstar fehlt drei Spieltage oder länger | bei Anlass |
| W15 | Ein früherer Spieler ist im Ausland Meister geworden | Saisonstart |
| W16 | Die reichsten Klubs der Welt (nur Ränge und Namen) | Saisonstart ab Saison 2 |

W17, W19 und W20 sind nicht gebaut (keine Daten). L12, L18, W01, W02 und W04 stehen in `katalog.ts`.

## Team-Ereignisse (`katalog-team.ts`, `takt-team.ts`)

Gebaut: T01, T02, T03, T05 bis T12, T15, T17 bis T20, T22, T23, T25 bis T30 (zweiter Teil in `katalog-team2.ts`, Abweichungen vom Katalog im Dateikopf). Nicht gebaut: T24 (hängt an S01) und die gelben T04, T13, T14, T16, T21, T31. Die Zahl der Briefe bleibt gleich, nur die Auswahl wird breiter. T11, T20 und T30 sind Berichte und ersetzen nur die ruhige Woche.

- **Vorrang:** dringende Anlässe (Kapitän fällt aus, Liebling verkauft, Vorstand, Kapitän in der Kritik, Stimmung im Keller) gehen vor, der Rest wechselt je Klub. „Eine ruhige Woche“ wartet bis zu zwei Spieltage auf einen echten Anlass.
- **Versprechen ohne Einsätze** (`wette`): Rang bis Spieltag 15 (gehalten Vertrauen +0,2, gebrochen −0,5) oder ein Neuzugang bis Spieltag X (gebrochen Fans −4 %).
- **KI:** wählt nach dem Charakter ihres Sportchefs (`gmGewichte`), zahlt erst ab 20 C Kasse. Delegierte Manager nie mit Geld, Versprechen oder Kapitänswechsel.
- **Ohne Antwort ist nie die beste Wahl** (22.12., Test in `tests/ereignisse-team.test.ts`): die Standardantwort hat immer eine bessere Antwort ohne Geld neben sich.
- **Ersatz versprochen (T18):** zählt nur ein Neuzugang, dessen „Stärke heute“ höchstens 5 Punkte unter dem Verkauften liegt.
- **Kapitänswechsel** aus einem Brief ist der echte Wechsel mit seinem Moralpreis, höchstens einer je Saison.

## Schicksalstage (`lib/schicksal/`, Teil `schicksal`, 29.12.)

Große Weltereignisse mit spürbaren Folgen, null bis zweimal je Saison. Aus: `OLY_MENSCHEN_AUS=schicksal`. Neue Spiele ab Start, laufende nur mit `nachruesten`-Marke ab dem Saisonwechsel.

- **Takt:** Zufall aus Spielstand, Saison und Spieltag (nur Server). Spieltag 3 bis 18, Chance 1/24 je Spieltag, höchstens 2 je Saison, 3 Spieltage Abstand, dieselbe Art erst nach 3 Saisons. Kein Ausgleich. Ersetzt den Welt-Brief dieses Spieltags. Erwartung: rund 51 % der Saisons ohne, 35 % mit einem, 14 % mit zwei Ereignissen.
- **Finsternis** (ein angekündigter Spieltag): Göttliche Form −30, Dämonen und Voidborn +30. Lichtwache bzw. ruhige Nacht halbiert, kostet Erschöpfung.
- **Missernte** (4 Spieltage): Erholung −30 %, Konstrukte essen nicht. Vorräte (0,3 C je essendem Spieler) befreien; lohnt für hart, nicht für leicht Getroffene.
- **Drokon** (4 Spieltage): Dämonen Form +30 und Erschöpfung +5. Zügeln halbiert. Ein Kämpfer aus der Mitte des Kaders ans Tor: fehlt die ganze Zeit, Fans +4 %.
- **Bergrutsch:** laufende Bauten +3 Spieltage, ein Räumtrupp (10 % der Baukosten, mindestens 0,5 C) hebt es auf.
- **Verschieden hart** (Härte 0,5 / 1 / 1,5 je Klub, 25/50/25 %): ein Schalter, `SCHICKSAL_VERSCHIEDEN_HART` in `lib/schicksal/schicksal-kern.ts`.
- **Brief:** Pflicht; vor der Wahl nur die Richtung, die Zahlen erst danach. Keine Antwort, delegiert oder KI: die vorsichtige Antwort, nichts bleibt hängen.
- **Gezeigt = gebucht:** Hebel und Anzeige lesen dieselben Funktionen aus `schicksal-kern.ts`. An der Spieltagsstärke gerechnet (29.12., Stand Saison 2): Form +30 bzw. +45 bringen je betroffenem Einsatz rund 4 bzw. 5 %, höchstens 5,5 %; die Zusatz-Erschöpfung kostet bei Stammspielern etwa die Hälfte davon wieder. Saisonläufe sind nicht gemessen.

## Wo was liegt

`lib/ereignisse/` (Katalog, Takt, Anwenden, Ereignisbuch, Lesehelfer in `helfer.ts`), `lib/resolve/ereignisse.ts` (Stempel), `app/foundation/inbox-v2/EreignisBrief.tsx`, `app/api/ereignisse/antwort/route.ts`, Tests `tests/ereignisse*.test.ts`.

Neues Ereignis: eine Vorlage in `lib/ereignisse/katalog.ts`, dann in `takt.ts` in den Platz eintragen.

## Backstage-Vorfälle (01.01., Teil `backstage`, Chris' Ja zu fünf Ideen)

Chris, 31.12.: „können wir nicht noch ein paar Sachen für Backstage schreiben, was passieren könnte“. Code `lib/ereignisse/katalog-backstage.ts`, Abrechnung `takt-backstage.ts`. Sie füllen den Spieler-Platz (nicht mehr Post), jeder höchstens einmal je Saison und Klub, nur mit Anlass. Zahlen in `BACKSTAGE`, ungemessen. Neue Spiele ab Start, laufende ab dem nächsten Saisonwechsel, Rückweg `OLY_MENSCHEN_AUS=backstage`.

| Nr. | Anlass | Entscheidung |
|---|---|---|
| S94 Wette | zwei Rivalen (Beziehung ab −30), beide zuletzt aufgestellt | laufen lassen, 0,5 C drauflegen, verbieten, nichts sagen; es zählen die gebuchten PP |
| S95 Gegner | guter Freund beim nächsten Gegner | vertrauen, Kontaktverbot, umhören lassen (wahrer Hinweis, nie bei menschlichem Gegner), nichts sagen |
| S96 Formkarte | 3+ Karten anderer gespielt, keine eigene (ehrgeizig, Diva u. ä.) | Karte bis 3. Spieltag zusagen, begründen, abwinken |
| S97 Preisschild | teuerster Kauf der Saison, erste zwei Einsätze unter Grundwert | dahinter stellen, Kapitän, Druck, nichts sagen |
| S98 Kurve | Fanliebling dreimal nicht aufgestellt | Einsatz zusagen, Fans erklären, überhören |

## Rote Briefe und „Was ansteht“ (Chris, 02.01.)
- „hier wrude ich gar nicht benachrichtigt bzw das müssten rote briefe sein die ein voranschreiten blockieren“, „anfragen von anderen teams wärean auch WICHTIG und rot“.
- Was unter „Das braucht dich“ als Karte steht und Anfragen anderer Klubs für eigene Spieler ist im Postfach rot (`lib/foundation/inbox-rot.ts`). Endet die Frist mit diesem Spieltag, hält es „Weiter“ auf; sonst nur rot. Delegierte Bereiche entscheidet der GM, nichts blockiert.
- Nach Ergebnis und Podium führt „Weiter“ auf Home; oben steht „Was ansteht“ (`lib/foundation/was-ansteht.ts`), danach führt „Weiter“ zur Taktik.
- Eine Verletzung wird einmal gemeldet (Kennung je Verletzung), dann erst bei Änderung oder Rückkehr. Was an einer Stelle erledigt ist, ist überall erledigt.
- Karten mit zwei Spielern zeigen beide Porträts mit Namen. Die Postfach-Kacheln filtern per Klick.
