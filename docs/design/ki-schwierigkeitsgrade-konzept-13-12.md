# KI-Schwierigkeitsgrade (Konzept, Fable, 13.12.)

**Überholt seit 31.12.:** Stufentabelle und Baupakete ersetzt die neue Fassung; Stand des Baus in `docs/regeln/ki-stufen.md`.

**Stand 13.12.: von Chris freigegeben (alle fünf Entscheidungen „ja erstmal“, Abschnitt 9). Noch nicht gebaut.**

Grundlage: `docs/design/spiel-bibel.md` („Manager, Eingriffe, KI“, „Teams, Welt, Rivalität“, „Dreck-System“), Steckbrief `docs/bereiche/ki-gm.md`, Chris 12.12.: Schwierigkeitsgrade „cool“, höhere Stufe trifft **bessere Entscheidungen**, bekommt **nie bessere Zahlen**, schummelt nie.

**Reines Konzept.** Kein Code, keine Messläufe. Alle Zahlen sind Startwerte fürs End-Balancing. Die Namen des Stempels, der Sonde und des Profils sind **Vorschläge für Neues**; alle anderen genannten Dateien und Funktionen habe ich im Repo nachgesehen. Was ich gelesen habe und was nicht, steht am Ende.

## Kurzfassung

1. **Eine Stufe ist „Können des GM“, nichts anderes.** Alle Stufen sehen dasselbe, dürfen dasselbe und rechnen mit denselben Zahlen. Sie unterscheiden sich nur darin, wie gut sie daraus eine Entscheidung machen.
2. **Können hat drei Zutaten:** **Weitblick** (wie weit voraus geplant wird), **Sorgfalt** (wie viele Alternativen geprüft werden und ob nachgebessert wird) und **Gewohnheiten** (benannte menschliche Denkfehler, die niedrige Stufen haben und hohe nicht).
3. **Kein Rauschen als Schwierigkeit.** Der Vorschlag „Unschärfe in der Bewertung“ fällt bei mir durch. Erstens zeigt die Messung zum KI-Nebel, dass selbst dreifaches Rauschen die Kaderstärke nicht messbar ändert (`docs/design/ki-nebel-21-11.md`), der Hebel ist also schwach. Zweitens hat ein verrauschter Fehler keinen Grund, den man in die Liga-News schreiben könnte; er wäre ein zufälliger Transfer mit Umweg. Eine Gewohnheit wie „Was man hat, haut man raus“ ist dagegen erklärbar, prüfbar und komisch.
4. **Vier Stufen:** Leichenschmaus, Blutzoll, Fegefeuer, Höllenschlund. **Blutzoll ist Standard und exakt die KI von heute**, auf den Punkt gleich. Damit ändert der Einbau am laufenden Spiel nichts.
5. **Die Stufe gilt je Spielstand für alle KI-Teams beider Ligen.** Geändert wird nur zum Saisonwechsel und nur, wenn alle menschlichen Manager zustimmen. Technisch liegt sie je Team im Spielstand, damit Messläufe Stufen mischen können.
6. **Identität bleibt, Stufe ist nur die Umsetzung.** Spielstil, Vorlieben des GM und Risikofreude sind auf jeder Stufe gleich. Die Giants kaufen immer Brutale; auf Leichenschmaus zahlen sie zu viel dafür.
7. **Die leichte Stufe ist fehlbar, nicht kaputt.** Keine Stufe stellt Verletzte auf, reißt den Pflichtkader, bricht die Vorstands-Freigabe oder geht sehenden Auges pleite.
8. **Abgesichert wird das mit drei Prüfungen:** Schummeltest (Stufe ändert keine Zahl und keine Sicht), Gleichheitstest (Blutzoll überall = heute, bitgleich) und einer Sonde mit gemischten Stufen über drei Saisons.

## 1. Wo wir heute stehen

**Gute Nachricht:** Die Geschichte der KI ist bereits eine Liste abgestellter Denkfehler. Jeder davon ist ein fertiger Kandidat für eine „Gewohnheit“ der unteren Stufe.

| Bereich | Stand heute | Schon vorhandene Stellschraube |
|---|---|---|
| Scouting-Sicht | KI sieht nur Bereiche wie der Mensch, je Saison feste Unschärfe (`lib/ai/ki-nebel.ts`) | `OLY_KI_NEBEL`, `OLY_KI_NEBEL_STAERKE`. **Bleibt für alle Stufen gleich.** |
| Aufstellung, Schonen | Schonen ab Erschöpfung 40, Push-Deckel 30, Tausch bei 10 Punkten Frische-Vorteil und höchstens 8 % Eignungsverlust (`lib/ai/ki-schonung-reha-regeln.ts`); kleines festes Wackeln ±5 bei knappen Kandidaten (`ai-legacy-lineup-engine.ts`) | die Konstanten dieser Datei, `OLY_AI_PUSH_FATIGUE_CEILING` |
| Formkarten | Saisonplan über alle Restspieltage, Zukunftsabschlag 0,93, Tauschdurchlauf, knappe Duelle und Rivalen zählen mehr (`ai-form-card-season-plan.ts`) | `FORM_CARD_PLAN_FUTURE_DISCOUNT`, `duellGewicht` |
| Kauf, Verkauf, Verträge | Kaufnutzen, Verkaufsnutzen, „lieber nichts tun“ (`organic-squad/utility.ts`), Vertragswert W, GM-Typ verschiebt Verkaufsneigung (`gm-sell-archetype-modifier.ts`), Gründe als Codes (`ai-transfer-reason-codes.ts`) | `OLY_KI_VERTRAGSPLAN`, `OLY_KI_KERNSCHUTZ`, `OLY_KI_VERKAUF_SCHWELLEN`, `OLY_KI_RUECKLAGE_V2`, `OLY_KI_RESTGEHALT`, `OLY_KI_FORECAST_SPONSOR`, `OLY_KI_KADERPLAN…`, dazu `OLY_ORGANIC_…_JITTER` und `OLY_DRAFT_…` |
| Merkliste | KI führt eine, scoutet über dieselbe Warteschlange wie der Mensch; **auf Käufe wirkt sie bewusst nicht** (`ki-merkliste.ts`) | `OLY_KI_MERKLISTE`, `KI_MERKLISTE_STUFEN_AB` |
| Budget-Gespräch | KI wählt die vier Hebel mit derselben Urteilsfunktion wie der Mensch, nach Risikofreude, Ambition, Finanzwert (`kiHebelWahl`, `kiCharakter` in `lib/finance/`) | Schwellen in `kiHebelWahl` |
| Training | Modus je Spieler wird jeden Spieltag an die Erschöpfung angepasst (`ai-training-mode-reevaluation-service.ts`) | Schwellen im Trainingslast-Dienst |
| Reha, Gebäude | Reha nach festen Auslösern (`entscheideKiReha`), GM-Typ „Baumeister“ baut lieber, Bauzeit wie beim Menschen | `KI_REHA_…`-Konstanten |
| Kisten | KI spart: ab 45 Ruhm Gold, Mutige sparen auf Gold (`lib/ausruestung/ausruestung-ki.ts`) | Schwellen dort |

**Wo die KI heute nicht dasselbe tut wie der Mensch:**

- **Vorstandsgespräch (neu seit 13.12.):** Die KI führt keines; sie ruft nur die Budget-Maßnahmen direkt. Ziel-Tausch der KI ist ausdrücklich „nicht gebaut“ (`docs/design/vorstand-gespraech-bau-13-12.md`).
- **Eingriffe im Spiel:** Das Feld für einen Zuruf-Plan gibt es an der Aufstellung, es wird laut Kommentar noch nirgends gelesen. Beim Zusammenführen delegierter Aufstellungen gelten Strategie, Mutator-Traits, Zuruf-Plan und Breaking-Waffen als Menschen-Eingaben (`ai-legacy-lineup-batch-apply-service.ts`). Ob die KI davon selbst etwas setzt, habe ich nicht geprüft.
- **Liga-News mit Gründen:** nicht gebaut (Steckbrief). Die Gründe selbst liegen als Codes und als Entscheidungsjournal vor.
- **Doping, Bestechung:** gibt es noch für niemanden.

**Zwei Befunde, die den Bau prägen:**

- Fast alle KI-Regler sind heute **Prozessvariablen, die beim Laden einmal gelesen werden**. Für eine Stufe ist das verboten (Regel-Stempel-Muster). Die Stufe muss als Wert aus dem Spielstand in die Funktionen hineingereicht werden.
- Nebenfund, nicht Teil dieses Konzepts: Der GM-Typ „Talentförderer“ hebt in `lib/training/organic-season-progression.ts` die Entwicklung begabter Spieler. Das ist eine Zahl, keine Entscheidung. Für Identität mag das gewollt sein; **eine Stufe darf so einen Haken nie bekommen.**

## 2. Die Stufen

| Nr. | Name | Persönlichkeit |
|---|---|---|
| 1 | **Leichenschmaus** | Der GM führt aus dem Bauch. Er plant bis übermorgen, nimmt die erste brauchbare Lösung und hat drei liebe Gewohnheiten, die ihn Punkte kosten. Er ist ein Mensch mit Macken, kein Trottel. |
| 2 | **Blutzoll** (Standard) | Solides Handwerk, genau die KI von heute. Plant die Saison, schont, spart auf die gute Truhe. Eine Macke bleibt: Er denkt selten über die Saison hinaus. |
| 3 | **Fegefeuer** | Der GM plant bis in die nächste Saison, rechnet gegen und kauft nichts Teures, das er nicht fertig gescoutet hat. Keine Macken mehr. |
| 4 | **Höllenschlund** | Der GM plant zwei Saisons, hält Ersatz bereit, bevor er verkauft, und richtet Karten und Kräfte auf die Spiele, an denen ein Tabellenplatz hängt. Er spielt wie ein sehr guter Mensch mit denselben Bildschirmen. Mehr nicht. |

**Ebene: je Spielstand.** Begründung:

- **Fair für drei Menschen:** Chris, Franky und Ramona spielen gegen dieselben 29 bis 31 KI-Teams. Eine Einstellung je Mensch wäre gegen dieselben Gegner sinnlos.
- **Nicht je Liga:** Sonst bekäme ein KI-Team beim Aufstieg ein anderes Hirn. Das wäre ein verstecktes Gummiband.
- **Nicht je GM (vorerst):** „Kluge und dumme GMs“ klingt nach Identität, macht aber die Tabelle davon abhängig, welches reiche Team zufällig den klugen GM hat. Als spätere Würze denkbar (Frage 2).

**Wechsel:** Wahl beim neuen Spiel. Später nur zum Saisonwechsel und nur mit Zustimmung aller menschlichen Besitzer im Spielstand (aus `ownerId`, nie hart ein Name). Der Wechsel steht als Meldung in den Liga-News. Gebuchte Spieltage behalten ihre Stufe.

**Delegierte Menschenteams:** Sie nutzen dieselbe KI und lesen denselben Stempel. Meine Empfehlung: **Stufe des Spielstands, aber nie unter Blutzoll**, und das steht offen auf der Delegations-Seite („Dein Assistent spielt auf Blutzoll“). Grund: Ein Assistent, der für Ramona absichtlich Karten verheizt, ist Frust; ein heimlich besserer wäre Schummeln. Offen und mit Absicht ist beides nicht.

## 3. Was jede Stufe konkret anders macht

Stufe 2 ist immer „wie heute“. Spalte „Stand“: **R** = im Code vorhanden, braucht nur einen Regler; **N** = neu zu bauen. Alle Schwellen sind Startwerte.

| Bereich | 1 Leichenschmaus | 3 Fegefeuer | 4 Höllenschlund | Stand |
|---|---|---|---|---|
| **Aufstellung, Einsatz** | Schont erst ab Erschöpfung 55 statt 40. Gewohnheit „Der Kapitän muss ran“: Seiten mit Kapitän werden bis zum Deckel immer gepusht. Tauscht Müde nur bei 20 statt 10 Punkten Frische-Vorteil. | Wie heute, dazu Blick auf die nächsten 3 Spieltage: schont vor Derby und knappem Duell, pusht nur, wo das Duell knapp ist. | Dazu Gegenprobe über den ganzen Spieltag: prüft, ob ein Spieler auf der anderen Disziplin des Tages mehr bringt, und tauscht nur bei echtem Gewinn. | 1: R. 3 und 4: N |
| **Formkarten** | Plant nur die nächsten 3 Spieltage. Gewohnheit „Was man hat, haut man raus“: hohe Pluskarten früh, Minuskarten dorthin, wo gerade Platz ist. Minuskarten werden trotzdem alle gespielt. | Wie heute, dazu hält er 1 bis 2 hohe Karten für die letzten 3 Spieltage zurück, wenn das Vorstandsziel noch kippen kann. | Karten gehen dorthin, wo ein Tabellenplatz oder eine Medaille kippen kann, nicht nur dorthin, wo sie die meisten Punkte bringen. | 1: R (Horizont als Eingabe des Plans). 3 und 4: N |
| **Kauf** | Prüft je Lücke nur die 5 nach Marktwert besten Kandidaten. Gewohnheit „Namen kaufen“: große Achsen-Summe schlägt Bedarf. Rechnet den Vertrag nur für diese Saison. | Merkliste wirkt: kein Kauf über 15 C mit Wissensstufe unter 2, außer der Pflichtkader ist in Gefahr. Vertragsenden gestaffelt, höchstens 3 in derselben Saison. | Scoutet Ersatz ein Fenster im Voraus für jeden Vertrag, der in 2 Saisons endet. Kauft erst, wenn der Ersatz für einen geplanten Verkauf fertig gescoutet ist. | 1: R. 3: N (kleine Kopplung Merkliste an Kauf). 4: N |
| **Verkauf** | Gewohnheit „Treue bis in den Tod“: verkauft nur unter Druck (Kasse, Kader zu groß, Vorstand). Kein Verkauf im Gewinnfenster. | Verkauft eine Saison vor Vertragsende, wenn der Vertragswert fällt. | Verkauft nur, wenn der Ersatz bereitsteht oder die Kasse es verlangt; verschenkt keine Ablöse durch Auslaufenlassen. | 1: R (Gründe-Liste einschränken). 3 und 4: N |
| **Budget-Gespräch** | Nimmt den Vorschlag des Vorstands, bewegt höchstens einen Hebel nach Charakter, nimmt jedes Gegenangebot an. | Prüft vor der Wahl den eigenen Kaderplan: Investitionsanteil nur, wenn ein Bau in dieser Saison fertig wird. Vergleicht alle erlaubten Hebel-Kombinationen mit derselben Urteilsfunktion. | Sagt dem Vorstand nichts zu, was der eigene Plan voraussichtlich bricht. | 1 und 3: R (`kiHebelWahl`). 4: N |
| **Vorstand-Gespräch** | Führt es; ist das Ziel zur Halbzeit außer Reichweite, nimmt er das erste der drei Ersatzangebote. | Nimmt das Ersatzangebot, das er nach eigener Schätzung am sichersten erreicht. | Tauscht früh, bevor Vertrauen verloren ist, und nimmt nur Gegenleistungen, die er halten kann. | alle: **N** (KI-Tausch fehlt heute ganz, auch für Stufe 2) |
| **Training** | Gewohnheit „Plan ist Plan“: Modus wird nur jeden 3. Spieltag an die Erschöpfung angepasst. | Wie heute, Ziel-Disziplin richtet sich nach der Lücke im Kader der nächsten Saison. | Dazu: hartes Training gezielt vor leichten Spieltagen, leichtes vor Spitzenspieltagen. | 1: R. 3 und 4: N |
| **Reha, Gebäude** | Baut nur in der Saisonpause und nur das oberste Gebäude der GM-Vorliebe. Reha erst beim zweiten Auslöser (5 Verletzungen). | Rechnet Bau gegen Kauf: gebaut wird, wenn es sich in 2 Saisons trägt. | Bau-Reihenfolge über 2 Saisons, Baubeginn so, dass die Fertigstellung vor der Schlussphase liegt. | 1: R. 3 und 4: N |
| **Kisten, Ruhm** | Öffnet, sobald es für Eisen reicht (20). Spart nie auf Gold. | Wie heute, Wunschliste nach den wirklichen Lücken der Aufstellung. | Rechnet mit dem Spielplan aus, ob Gold vor Saisonende sicher erreichbar ist. | 1: R. 3 und 4: N (klein) |
| **Eingriffe im Spiel** | Immer derselbe Zuruf-Plan aus dem Spielstil des Teams. | Plan je Gegner: bei erwartetem Rückstand anders als bei Führung. | Dazu je Disziplin abgestimmt. | alle: **N**, erst mit dem neuen Kern (Frage 5) |
| **Doping, Bestechung** | später | später | später | Grundsatz steht in Abschnitt 5 |

Sponsorwahl, Kapitän und Ausrüsten bleiben vorerst auf allen Stufen wie heute.

**Die feste Unschärfe von heute bleibt für alle Stufen gleich** (Wackeln ±5 in der Aufstellung, Jitter im Draft und Verkauf). Sie sorgt für Abwechslung, nicht für Schwierigkeit.

## 4. Was sich nie unterscheidet

| Gleich für alle Stufen | Absicherung |
|---|---|
| **Sicht:** Scouting-Nebel, Wissensstufe, was vom Gegner bekannt ist | Test: Die Sicht aus `ki-nebel.ts` ist für jede Stufe bitgleich (Ergänzung in `tests/ki-nebel.test.ts`). |
| **Zahlen:** Spielerwerte, Entwicklung, Form, Moral, Verletzungsrisiko, Würfel, Einnahmen, Preise, Gehälter, Vertrauen | **Schummeltest:** Ein gebuchter Spieltag wird mit denselben Entscheidungen (Aufstellung, Karten, Training) unter jeder Stufe neu gerechnet. Ergebnis, PP, Geld, Verletzungen müssen bitgleich sein. Wertungs-Fingerabdruck bleibt unbewegt. |
| **Regeln und Sperren:** Vorstands-Freigabe, Pflichtkader 8, Verletzte nie aufstellen, Minuskarten-Pflicht, Bauzeit, ein Bau je Gebäude | Vorhandene Wächter laufen für jede Stufe mit. „Fehler“ einer Stufe sind nie Regelbrüche. |
| **Identität:** Spielstil, Themen-Passung, GM-Typ, Risikofreude, Ambition | Gleichheitstest in Abschnitt 7. |
| **Kein Gummiband:** Die Stufe hängt nie am Tabellenplatz, an der Liga oder am Rückstand | Der Stempel kennt nur Team und Saison, keinen Tabellenstand. |

**Das gemeinsame Kernstück:** Jede KI-Entscheidung besteht aus zwei Teilen. „Sicht und Regeln“ (was sehe ich, was darf ich) ist ein Teil für alle. „Können“ ist eine kleine Tabelle je Stufe mit Horizonten, Prüftiefe und Gewohnheiten (Vorschlag: Können-Profil). **Nur Entscheidungsmodule dürfen das Können-Profil lesen.** Eine Lint-Regel im Stil der vorhandenen `oly/*`-Regeln verbietet den Import in Wertung, Arena, Wirtschaftsrechnung, Spieler-Erzeugung und Scouting-Sicht.

**Untergrenze für Leichenschmaus:** kein Team unter Pflichtkader, nicht mehr Teams mit Kasse unter 0 als heute, jeder Platz der Einsatzliste besetzt, alle Minuskarten gespielt.

## 5. Identität und Stufe, und wie es in den News steht

- **Identität sagt, was ein Team will.** Stufe sagt, wie gut es das hinbekommt. Die Peaches spielen auf jeder Stufe mit miesen Tricks; auf Höllenschlund im richtigen Moment.
- **GM-Vorlieben bleiben Vorlieben.** Der Baumeister baut auf jeder Stufe gern. Auf Leichenschmaus das Lieblingsgebäude zuerst, auf Fegefeuer das, das sich trägt.
- **Doping und Bestechung (später):** Ob ein Team es tut, entscheiden Manieren und Spielstil. Wie klug es das Risiko abwägt, entscheidet die Stufe. Saubere Teams bleiben auf jeder Stufe sauber.
- **Jede Gewohnheit und jeder Plan trägt einen Grund-Code.** Die Liga-News nennen den Grund, nie die Stufe.

Beispielmeldungen:

- Leichenschmaus: „Die Giants verheizen ihre Rot +8 im Wettessen zu zweit. Aus der Kabine: ‚Karten sind zum Spielen da.‘“
- Blutzoll: „Last Ride schont die halbe Gruft vor dem Derby. Grund: Erschöpfung über 40. Tote brauchen auch Schlaf.“
- Fegefeuer: „Die Peaches verkaufen ihren Liebling ein Jahr vor Vertragsende. Grund: Sein Wert fällt, die Kasse nicht.“
- Höllenschlund: „Die Hell Raisers lassen ihren teuersten Dämon ziehen. Der Ersatz war seit drei Spieltagen fertig gescoutet. Zufall war das keiner.“

## 6. Einbau

- **Stempel (neu):** `seasonState.kiStufen`, Modul `lib/resolve/ki-stufen.ts`, Abfrage `kiStufeFuer(gameState, teamId)`. Angelegt mit `node scripts/neue-regel.mjs`; weil es vier Werte je Team sind, braucht er einen eigenen Resolver (so sieht es `docs/regeln/regel-stempel-vorlage.md` für Mehr-Werte-Regeln vor).
- **Gültigkeit:** neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, Altstände ohne Feld = Blutzoll.
- **Rückweg:** `OLY_KI_STUFEN=aus` (alle Teams Blutzoll, also heute), Notbremse `=aus-sofort`. Nur Server.
- **Wer liest:** die Entscheidungsmodule aus Abschnitt 1, und nur über das Können-Profil als Eingabe. Die modulweiten Prozess-Schalter (`OLY_ORGANIC_…`, `OLY_DRAFT_…`) bleiben unangetastet.
- **Delegation:** Dieselbe Abfrage, für Menschenteams mit der Untergrenze aus Abschnitt 2.

| Paket | Inhalt | Umfang |
|---|---|---|
| 1 | Stempel, Können-Profil als reine Tabelle, Auswahl beim neuen Spiel, Anzeige im Spielstand, Schummeltest, Gleichheitstest „Blutzoll = heute“. Noch keine Wirkung. | M |
| 2 | Sonde mit gemischten Stufen (Abschnitt 7), aufgesetzt auf `scripts/miss-teamfinanzen-saison.ts` | M |
| 3 | Einsatz, Schonen, Training: Stufe 1 und 3 | M |
| 4 | Formkarten: Horizont und Reserve, Stufe 1 und 3 | S |
| 5 | Budget-Gespräch, Kisten, Reha und Gebäude: Stufe 1 und 3 | S |
| 6 | Transfers: Kauf, Verkauf, Merkliste, Vertragsstaffel, Stufe 1 und 3 | L |
| 7 | Höllenschlund für die Pakete 3 bis 6 | L |
| 8 | Liga-News-Gründe je Gewohnheit (hängt an den Liga-News, die es noch nicht gibt) | M |
| 9 | Später: KI im Vorstandsgespräch, Zuruf-Plan der KI, Doping und Bestechung | L |

Nach jedem Paket wird gemessen. Pakete 3 bis 6 sind einzeln abschaltbar, solange eine Stufe im Profil „wie heute“ einträgt.

## 7. Messung

- **Sonde (neu, Vorschlag `scripts/miss-ki-stufen.ts`):** 32 KI-Teams von Anfang an, 3 Saisons, je Lauf 8 Teams pro Stufe. Vier Läufe im Wechsel, sodass jedes Team jede Stufe einmal hat, mal zwei Saatstämme.
- **Maß:** Rang des Teams minus sein Rang im Lauf „alle Blutzoll“. So wird das Budget des Teams herausgerechnet.

| Prüfung | Zielkorridor (Startwert) |
|---|---|
| Stufenabstand in der 16er-Liga | je Stufe etwa 2 Plätze in Saison 1 (Korridor 1 bis 3), etwa 3 in Saison 3 (2 bis 5) |
| Reihenfolge | In jedem Lauf gilt im Mittel 1 schlechter als 2 schlechter als 3 schlechter als 4; Rangkorrelation Stufe zu Rangverschiebung mindestens 0,5 |
| Obergrenze | Leichenschmaus gegen Höllenschlund höchstens 8 Plätze. Budget und Identität sollen weiter zählen. |
| Gleichheitstest hart | alle Blutzoll = heute, bitgleich (läuft in der CI) |
| Gleichheitstest weich | alle Teams auf Stufe 1 bzw. 4: Rangfolge korreliert mit dem Blutzoll-Lauf mindestens 0,8; Themen-Passung der Kader je Team innerhalb ±5 % |
| Schummeltest | siehe Abschnitt 4, bitgleich |
| Untergrenze | siehe Abschnitt 4, auf jeder Stufe 0 Verletzte im Einsatz |
| Rechenzeit | Höllenschlund höchstens +25 % auf den Aufstellungslauf; „Vor zu meinem Pick“ im Draft bleibt unter 2 Sekunden; KI-Partien im Hintergrund unter 2 Minuten (Bibel) |

**Kennzahlen je Bereich** (müssen von Stufe 1 nach 4 besser werden):

- Einsatz: Anteil der Einsätze mit Erschöpfung ab 65, Verletzungen je Team (`scripts/miss-ki-belastungsverhalten.ts`).
- Formkarten: Kartenwert in Disziplinen mit höchstens 3 Spielern ohne Farbtreffer; Pluskarten, die am Saisonende übrig sind.
- Transfers: wahre Kaderstärke (beste 6) je ausgegebenem C, Fehlkäufe (`scripts/miss-ki-nebel.ts` misst beides schon für den Draft), Ablöse, die durch auslaufende Verträge verloren geht.
- Geld und Vorstand: Kasse am Saisonende, Teams unter 0, Vertrauen (`scripts/miss-teamfinanzen-saison.ts --seasons 3`, `scripts/auswerte-arena-ki-saisons.ts`, `scripts/messe-ki-gehaltsdecke.ts`).
- Merkliste und Scouting: Anteil der Käufe mit Wissensstufe ab 2 (`scripts/miss-ki-merkliste.ts`).
- Tempo: `scripts/messe-ki-batch-profil.ts`, `scripts/miss-draft-ki-tempo.ts`.

Hinweis: `scripts/miss-ki-schonung-lauf.ts` stellt auf einer Kopie alle Teams auf KI um. Für eine Diagnose ist das in Ordnung, für die Abnahme nicht (Regel „32 KI-Teams von Anfang an“).

## 8. Risiken und Lehren

- **„Leicht“ darf nicht „dumm“ heißen.** Darum Gewohnheiten mit Namen und Grund, höchstens drei, und eine harte Untergrenze. Kommt Leichenschmaus in der Sonde nicht mehr auf Rang 1 bis 4 vor, ist er zu schwach.
- **Frust oben.** Höllenschlund darf nichts tun, was ein Mensch auf seinen Bildschirmen nicht auch könnte. Sonst fühlt sich Verlieren wie Betrug an, auch wenn es keiner ist. Die News mit Grund sind hier der wichtigste Schutz.
- **Stufe frisst Identität.** Wenn alle Höllenschlund-Teams gleich aussehen, hat die Planung die Vorlieben überstimmt. Dagegen steht der weiche Gleichheitstest.
- **Schneeball.** Gute Transfers wirken über Saisons. Darum ist der Korridor für Saison 3 enger gefasst als das, was drei gute Jahre rechnerisch hergäben; läuft er davon, wird zuerst an Paket 6 gedreht.
- **Rechenzeit.** Gegenproben und längere Horizonte kosten Zeit auf einem kleinen Server. Deshalb feste Obergrenzen je Schritt (Tauschrunden, Kandidatenzahl), keine offene Suche.
- **Schwacher Hebel.** Es kann sein, dass einzelne Bereiche (Kisten, Budget-Gespräch) kaum Tabellenplätze bewegen. Das ist in Ordnung, solange die Kennzahl des Bereichs sich bewegt und die Summe den Korridor trifft.
- **Zwei Wahrheiten.** Die alten Prozess-Schalter und der neue Stempel dürfen nicht dasselbe steuern. Regel: Der Stempel reicht Werte hinein, die Schalter bleiben reine Rückwege.

## 9. Entscheidungen von Chris (13.12., „Ki alle ja erstmal“)

**Alle fünf Fragen sind mit „ja“ beantwortet, jeweils wie empfohlen, „erstmal“ also als Startstand.** Gebaut wird noch nichts; der Bau kommt später nach den Paketen aus Abschnitt 6. Unten stehen die Fragen samt Empfehlung, die Chris bestätigt hat.

1. **Vier Stufen mit diesen Namen, Blutzoll (= heute) als Standard?** Empfehlung: ja. Folge: Der Einbau ändert am laufenden Spielstand nichts, und es gibt eine leichte und zwei schwere Stufen.
2. **Stufe je Spielstand, Wechsel nur zum Saisonwechsel mit Zustimmung aller Menschen?** Empfehlung: ja. Folge: Alle drei haben dieselben Gegner; „kluge und dumme GMs“ je Team bleibt eine spätere Zugabe.
3. **Delegierte Menschenteams: Stufe des Spielstands, aber nie unter Blutzoll, offen angezeigt?** Empfehlung: ja. Folge: Ramonas Assistent macht keine absichtlichen Fehler und ist nie heimlich besser als die Liga.
4. **Sichtbar und mit Abzeichen?** Empfehlung: Stufe steht im Spielstand und im Saisonabschluss; für Titel auf hoher Stufe gibt es ein Abzeichen, aber weder Ruhm noch Geld. Folge: Ansporn ohne Zahlenvorteil.
5. **KI-Eingriffe im Spiel als vorab gesetzter Zuruf-Plan, gebaut erst mit dem neuen Kern?** Empfehlung: ja. Folge: KI-Partien laufen weiter ohne Zuschauer im Hintergrund, und bis dahin hat der Mensch im Spiel einen Vorsprung, den die KI nicht hat.

## Gelesen / Nicht gelesen

**Gelesen (ganz oder in den tragenden Teilen):** `CLAUDE.md`, `lib/ai/CLAUDE.md`, `docs/bereiche/ki-gm.md`, `docs/design/spiel-bibel.md` (Teams, Dreck-System, Manager/Eingriffe/KI, Zwischen den Spieltagen), `docs/regeln/regel-stempel-vorlage.md`, `docs/design/budget-gespraech-hebel-bau-13-12.md`, `docs/design/ki-nebel-21-11.md`, `docs/design/vorstand-gespraech-bau-13-12.md` (Kopf), `docs/design/kern-konzept-12-12.md` (Anfang, als Stilvorbild). Im Code: Kopfkommentare und Exportlisten von `ki-nebel.ts`, `ai-form-card-season-plan.ts`, `ai-training-mode-reevaluation-service.ts`, `ki-merkliste.ts`, `ki-delegierte-transfers.ts`, `ki-schonung-reha-regeln.ts`, `gm-sell-archetype-modifier.ts`, `organic-squad/utility.ts`, `ai-transfer-reason-codes.ts`, `lib/foundation/team-delegation.ts`, `lib/ausruestung/ausruestung-ki.ts`; `kiCharakter`, `kiHebelWahl` und der Anfang von `entscheideKiVorstandMassnahmen` in `lib/finance/`; die Typen `AiSeasonStrategy`, `AiTacticalMode`, `AiLineupStrategy`, `TeamGeneralManagerArchetype`, `TeamGeneralManagerProfile`, `TeamStrategyProfile` (Anfang); die Liste der `OLY_KI_…`-, `OLY_AI_…`-, `OLY_ORGANIC_…`- und `OLY_DRAFT_…`-Schalter; die Kopfkommentare der genannten Messskripte.

**Nur angelesen (Kurzfassung bzw. per Suche):** `docs/regeln/wirtschaft.md` und `docs/regeln/wertung-spieler.md` (nur die KI-Zeilen), `docs/design/ki-schonung-reha-analyse-21-11.md` und `ki-kaufverhalten-analyse-18-11.md` (nur Kernaussagen), `ai-manager-doctrine-service.ts`, `ai-buy-decision-engine.ts`, `ai-sell-decision-engine.ts`, `ai-legacy-lineup-engine.ts` (je nur Kopf und einzelne Stellen).

**Nicht gelesen:** `docs/design/spiel-bibel-interview.md`, `lib/foundation/team-strategy-profiles.ts` (nur Exportliste), `organic-squad/` außer `utility.ts` (Draft-Bauer, Gewichte, Kaderplan), der Aufstellungs-Batch im Ganzen, die KI für Sponsorwahl und Kapitän, das Konzept zum Zuruf-Plan, das Konzept zum Ziel-Tausch, `docs/regeln/arbeitsweise.md`, `docs/design/mehrspieler-delegation-18-11.md`. Folge: Die Zellen „wie heute“ in Abschnitt 3 stützen sich für Kauf, Verkauf und Aufstellung auf Kopfkommentare, nicht auf den ganzen Rechenweg. Ob die Aufstellung heute schon über den ganzen Spieltag gegenprüft und ob das Training die Lücke der nächsten Saison schon kennt, muss der Bauagent vor Paket 3 nachsehen. Gemessen habe ich nichts; alle Korridore sind Schätzungen.
