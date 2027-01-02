# Spielerwertung: Form, Moral, Verletzung, PP, Training, Entwicklung

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei Änderungen an Form, Moral, Formkarten, Verletzung, PP-Skala, Training, Entwicklung, Vorlieben.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

**Weitere Grundsätze vom 22.11.:** Ein Abgang durch Vertragsende ist ein **Verkauf** (ablösefrei) — Begriffe und Regeln
nicht getrennt behandeln. Ligaregeln dürfen sich ändern (z. B. per Abstimmung der Teams), aber **nur befristet**
(wenige Spieltage bis höchstens eine Saison) als Regel-Stempel im Spielstand, nie dauerhaft im Code. Ligaweite
Ereignisse treffen **alle Teams gleich**. Ligaformat bleibt vorerst **2×16** (später potentiell 2×20). Entwicklung
(Chris, 23.11., ersetzt „wenige deutlich besser, die Masse kaum“): je Saison über alle Spieler mit Vertrag, gemessen als Änderung
des Gesamtwerts (OVR): **ca. 10 % deutlich besser (≥ +3), 20 % etwas besser (+1 bis +3), 40 % etwa gleich (±1), 20 % etwas
schlechter, 10 % deutlich schlechter (≤ −3)**, die obersten 3–5 % über +6, die untersten 3–5 % unter −6; Liga-Mittel bleibt
−1 bis +1, ein gut trainierter Spieler ist nach drei Saisons spürbar besser. Aus Ursachen (Trainingsgüte, Belastung, Einsatz,
Vorlieben, Potenzial), nicht aus dem Würfel; Stempel `entwicklungsRegel` Version „neu2“, Rückweg `OLY_ENTWICKLUNG=neu` (Stand
22.11.) bzw. `alt`, Doku `docs/design/entwicklung-balance-22-11.md` Abschnitt 9. Trainingspunkte und Leistung (PP) stehen in
einem gesunden Verhältnis (60/40).

**Alle 200 Teams (Chris, 28.12.):** „Das muss auch ein geschlossenes System sein mit den Entwicklungen … es musste auf alle 200 Teams letztendlich in Summe funktionieren, aber auch auf einzelne Spieler, die sich dann dolle verbessern … und einzelne, die sich halt dolle verschlechtern.“ Entwicklung wird immer über alle 200 Teams abgestimmt: wer Training, Leistung, Alter, Potenzial oder Abbau ändert, zieht das Ausland nach (`schatten-welt.md`, Wächter `tests/ausland-entwicklung-verteilung.test.ts`).

**Trainingsziel gilt für alle Spieler (Koordinator, 31.12.; Chris kann ändern):** Maßstab ist die ganze Welt, nicht der einzelne Kader
(Welt-Schnitt der Stärke, unten „Kein Liga-Thermostat“, 21.12.). Eigene Kader dürfen darüber liegen; +5 bis +9 je Saison dort ist für sich kein Fehler.
Der folgende Korridor −1 bis +1 ist der ältere Stand.

**Korridor (Chris, 13.12.): „ein Anstieg von 15 Attributpunkten ist schon gut, aber 30? Ist doch crazy“, der Liga-Schnitt der
Netto-Entwicklung (Summe der zwölf Attribute je Saison) bleibt −1 bis +1.** Seit 13.12. gilt Version „neu4“ (Tempo wie „neu3“ 1,5, dazu eine weiche
Bremse ab Netto +12 und der Saison-Deckel 20 als Sicherung; Messung eine Saison, 32 KI-Teams: Schnitt ≈ 0, p90 +13,6, p99 +19,7, nichts über +20). Der
Live-Stand lief bis dahin noch auf „neu2“ (Tempo 3,9, doppelt so schnell); eine laufende Saison wird beim Laden ab dem nächsten Spieltag umgestempelt.
Rückweg `OLY_ENTWICKLUNG=neu3` (Deckel 30) bzw. `neu2`; Doku `docs/design/entwicklung-balance-22-11.md` Abschnitt 12.
**Nach unten dasselbe (Chris, 14.12.): „Negativ gilt das gleiche wie positiv, da soll kaum jemand unter −15 liegen“ und die schwache Spielleistung im Schnitt bei
etwa −6,5, damit der Liga-Schnitt über die Saisons leicht im Plus bleibt.** Seit 14.12. gilt „neu5“ = „neu4“ ohne negativen Schwung (`schwungMaxNegativ` 0) plus weiche Bremse nach unten (ab Saison-Minus 10
schrumpfen Abbau und negative Leistung, bei −16 null; `saisonMinusStart/Max/Exponent`). Rückweg `OLY_ENTWICKLUNG=neu4`; Doku Abschnitt 13.

## Spieler-Form, Moral und Formkarten-Farbregel sind scharf (18.11.)

Seit 18.11. im Spiel aktiv, jeweils per Umgebungsvariable abschaltbar (Details und Messung:
`docs/design/form-moral-17-11.md` Abschnitt 7-8, Bau: `docs/design/form-moral-bau-18-11.md`):

| Schalter | Standard | Abschalten |
|---|---|---|
| `OLY_FORM_MORAL` (Form fortschreiben, Form + Moral skalieren die Arena-Eignung, Form wirkt in der Legacy-Wertung) | AN | `OLY_FORM_MORAL=0` |
| `OLY_FORM_MORAL_DOSIS` (Prozent je Form-Stufe) | 1,0 | Zahl 0..4 |
| `OLY_FORMKARTEN_FARBREGEL` (neue Regel: alle + Farbträger, Spitze 12) | neu | `OLY_FORMKARTEN_FARBREGEL=alt` |

**Eine Wahrheit für die Kartenwerte:** `calculateFormModifierForSide` (`lib/lineups/legacy-lineup-modifiers.ts`) rechnet über
`formkartenZerlegungFuerSpieler` (`lib/lineups/formkarten-farbregel.ts`) und liefert `formByPlayerId`. Legacy-Wertung, Einsatzliste
(`lib/lineups/formkarten-wirkung.ts`), Arena-Aufstellungsadapter und KI-Kartenplan lesen genau diese Funktion; ein Pfad, der selbst
x2 rechnet, ist ein Fehler. **Gezeigt = gebucht:** `formkartenBuchung` sagt, ob die gespielte Karte in dieser Disziplin gebucht wird
(Battle-Modus: nur `FORMKARTEN_ECHT_DISCIPLINE_IDS`, sonst Ersatzkarte); die Einsatzliste verspricht dort sonst keine Punkte.
**Seit 18.11. zählt die gelegte Karte in allen zwanzig Disziplinen** (alle in `FORMKARTEN_ECHT_DISCIPLINE_IDS`, auch die Pods
Battlefield, Mini-DM-FFA und Bahn-Pod; Mini-DM über `FORM_POD` im Motor). Der Wächter `tests/formkarten-alle-disziplinen.test.ts`
wird rot, wenn eine motor-gebuchte Disziplin (`wirdAusMotorGebucht`) fehlt. **Farbbonus = Klassenfarbe des Spielers gleich
Kartenfarbe** (nicht Disziplinfarbe, nicht Rolle); die Disziplinfarbe entscheidet nur „alle“ voll oder halb. Messung und
Erklärung: `docs/design/formkarten-alle-disziplinen-18-11.md`.
**Formkarten Plus/Minus (Chris, 22.11.):** jeder Spieler hat eine positive Farbe (seine Klassenfarbe) und eine negative, die Gegenfarbe (POW↔MEN, SPE↔SOC, Faktor 0,25: Pluskarte kostet die Gegenfarbe, Minuskarte bleibt negativ), Kartenwerte 2/4/6/8 ohne 0, KI gewichtet knappe Duelle und Rivalen. Die Regel steht im Spielstand (`seasonState.formkartenRegel`, `lib/resolve/formkarten-regel.ts`): neues Spiel ab Saison 1, bestehender Spielstand ab dem nächsten Saisonwechsel; jeder Rechenweg fragt `formkartenRegelFuer(gameState)` bzw. `resolveFormMoralRegeln(env, gameState)`, nie die Variable. Rückweg `OLY_FORMKARTEN_PLUSMINUS=aus` (neue Saisons), Notbremse `=aus-sofort` (schaltet nur Gegenfarbe und Duellgewicht ab, die Kartenwerte bleiben); die Variable gilt nur auf dem Server (compose + `.env`), kein `NEXT_PUBLIC`. Doku: `docs/design/formkarten-plusminus-22-11.md`.

**Karten-Pflicht der KI (Chris, 24.12.):** „oha nutzen die KI teams ihre karten nicht??? das muss dringend gefixt werden wäre doch kacke wenn man deswegen absteigt“ und „die ki muss verstehen dass das absolute pflicht ist“. Ziel: KI-Teams haben am Saisonende 0 Minuskarten übrig. Was je Spieltag fallen muss (`pflichtMinusKartenHeute`, ein Spieltag Puffer), fällt auch auf einer starken Seite. Menschliche Teams mit KI-Einsatzliste („Taktik und Formkarten“ delegiert), die selbst speichern, bekommen die Karten vor dem Sperren nachgelegt (`ergaenzeDelegierteFormkarten`). Voll selbst bleibt Sache des Menschen. Rückweg `OLY_KI_KARTEN_PFLICHT=aus` (nur Server). Wächter `tests/ki-formkarten-pflicht.test.ts`.
**Kartenstärke voll und Minuskarten verteilt (Chris, 16.12., „ne +4 karte soll +4 geben und +8 bei passender farbe“, „im schnitt oder median sollten eher 50% positiv und 50% negativ sein“):** Stempel `seasonState.formkartenStaerke` (`lib/resolve/formkarten-staerke.ts`, je Spieltag, nur Battle). „neu“: Karte gibt allen Spielern ihren vollen Wert (+4 → +4), bei passender Disziplinfarbe das Doppelte (+8), Farbträger +0,5 × Wert dazu, Gegenfarbe 0,25 (`FARBREGEL_STAERKE`, gewählt über `resolveFormMoralRegeln(env, gameState, matchdayId).staerke`). Dieselbe Regel lässt die KI-Saisonplanung die Minuskarten über die Resttage verteilen (`minusVerteilen`, Zeitfenster je Minuskarte), weil sie vorher alle auf die billigsten frühen Plätze fielen (CF1 nach 7 von 20 Spieltagen: 73 % der gespielten Karten negativ, gehalten 439 : 439). Derselbe Stempel gibt dem Kapitän je Disziplin einen eigenen Faktor (`data/generated/kapitaen-arena-faktoren-gleich.json`, Ziel überall etwa +30 % Beitrag, grob geschätzt, Nachmessung offen; `kapitaenGleichFuer`). Rückweg `OLY_FORMKARTEN_STAERKE=alt`; Doku `docs/design/formkarten-staerke-16-12.md`.
**Offene Minuskarten sind kein Sofort-Grund (Chris, 22.12.):** „das ist kein grund für sofortiges handeln, es sollte nur getrackt werden ab wann IMMER eine eingesetzt werden muss weil man noch zu viele negative offen hat“. Postfach und Startseite melden erst, wenn heute eine liegen muss; vorher steht nur „Pflicht ab Spieltag N“ in der Einsatzliste. Eine Rechenstelle: `minuskartenFristFuer` (`lib/lineups/minuskarten-frist.ts`, je Spieltag eine Minuskarte je Disziplin).
**Abzug für liegen gebliebene Minuskarten in der Anzeige (27.12.):** je ungespielter Minuskarte der halbe Kartenwert, zusammen gerundet, ohne Deckel, die Tabelle nie unter 0. Ein auf 0 gekürzter Stand ist überall die 0 (`formkartenStrafeJeTeam`), nicht die Summe aus den Disziplinen. Die Kalender-Startseite zeigt offene Minuskarten ab der Rückrunde, auffällig sobald heute eine liegen muss.

**KI spielt Formkarten nach Schlüsselspielen (Chris, 25.12., „Konzept ist erstmal so abgesegnet für die Formkarten“):** Dazu Chris: „Wenn ich ein Aufsteiger bin und jetzt zufälligerweise an Spieltag 3 Armageddon Aftermath bei mir daneben ist, dann würde ich das Duell trotzdem nicht unbedingt als so wichtig nehmen“. Konkurrent ist, wer um dasselbe Ziel spielt (früh zählen Kader, Marktwert und Saisonziel, spät die Tabelle). Drei Stufen je Spiel (höchstens vier Schlüsselspiele je Saison, wichtig, normal), je Disziplin Favorit, offen oder Außenseiter nach Rangabstand (2 Plätze bis 8 Ränge offen, 3–4 bis 6, 5–6 bis 4). Starke Karten (ab +6) nur auf offene wichtige Duelle, sie warten zuerst auf die passende Farbe; die besten drei für Schlüsselspiele; Pluskarten etwa 30/35/35 % je Drittel. Minuskarten alle weg, nie in die passende Farbe. Alle Spieltage werden gleich bewertet, nicht nur der heutige. Die KI sieht nur, was ein Manager sieht (Tabelle, Disziplinränge, Spielplan, Marktwert, Saisonziel, eigene Scoutberichte), fester Zufall, Charakter verschiebt die Grenzen. Code `lib/ai/ai-form-card-key-games.ts` (Regeln) und `ai-form-card-lage.ts` (Lage); gilt mit Plus/Minus und Duell-Spielplan, ab dem nächsten gelegten Spieltag. Rückweg `OLY_KI_KARTEN_PLAN=alt` (nur Server). Wächter `tests/ki-formkarten-schluesselspiele.test.ts`.
**Mutator = Form, keine Punkte (Chris, 18.11.):** im Battle-Modus bucht ein Mutator-Treffer nie mehr Score (+6) oder PP (+0,3);
Motor-Seiten tragen den Schub im Motor (+3,5 Attribut je Treffer), legacy-gewertete Battle-Seiten und die Vorschau bekommen
+3,5 Form je Treffer über den Formkarten-Kanal (`mitMutatorForm`). Abschalten: `OLY_MUTATOR_ALS_FORM=0`. Manager-Modus unverändert.
**Moral wird als Gesicht in Farbe (grün bis rot) plus Zahl gezeigt** (`BcMoralGesicht`, Stufen 80/60/40/20: sehr zufrieden, zufrieden,
neutral, unzufrieden, verärgert), nicht als Herz und nicht als Emoji. Der Form-Verlauf liegt je Spieler in `playerFormState[].verlauf`
(Saison-Reset zur Mitte beim Saisonwechsel). Wertungs-Fingerabdruck blieb bei `ce8fcef66028`, weil die Engine nicht angefasst wurde.

## Verletzung heißt: nicht einsetzbar, und 50 % in der Verletzungs-Disziplin (Chris, 18.11.)

Wörtlich: „Verletzt ist nicht nur −10, sondern gar nicht einsetzbar! Und IN der Disziplin, wo er sich verletzt hat, hat
er nur 50 % seiner Basisleistung bzw. Eignung/Score.“ Ein verletzter Spieler darf für die Dauer der Verletzung weder
manuell noch von der KI noch von einem Auto-Auffüllweg aufgestellt und nicht gewertet werden. In der Disziplin, in der
er sich verletzt, zählt nur die Hälfte seiner Basisleistung — gezeigt = gebucht. Anzeigen dürfen eine Verletzung nicht
als bloßen Formabzug darstellen. Umsetzung und Messung: `docs/design/verletzung-regel-18-11.md`.

## Player Points (PPs): Leistungsmaß, Top-Spieler um 5 je Disziplin (Chris, 18.11.)

Wörtlich: „die PPs sollen weiterhin eine Darstellung der Leistung der Spieler sein, Top-Spieler sollen in einer Diszi um
die 5 PPs bekommen als Maximum — schau mal, dass du das gebalanced bekommst! bin da offen für changes“. Zielskala: der
beste Spieler einer Disziplin an einem Spieltag liegt um 5 PP, nicht weit darüber. Jede Änderung an der PP-Skala muss alle
Abnehmer kennen (Bestenliste, MVP, Saisonstand, Marktwert, Training, Moral/Form) und gezeigt = gebucht halten.

**Scharf seit 18.11. (Chris: Variante C2, dazu die Ergebnisskala E1 für die Team-Ergebnisse):** Welche Skala gilt,
steht im Spielstand, nicht im Serverstart: `seasonState.wertungsSkalen = { seasonId, pp: "c2"|"alt", ergebnis:
"e1"|"alt" }` (`lib/resolve/wertungs-skalen.ts`), gesetzt nur beim Anlegen eines Spiels und beim Saisonwechsel. Neues
Spiel: C2 + E1 ab Saison 1; bestehender Battle-Save mit höchstens 3 gebuchten Spieltagen: C2 ab dem nächsten Spieltag
(Lade-Migration `stelleLaufendeSaisonAufC2Um`, Feld `ppAb`; gebuchte Spieltage bleiben, Zeilen tragen `ppSkala: "c2"`),
sonst ab dem nächsten Saisonwechsel; E1 immer erst zum Saisonwechsel. Rückweg
`OLY_PP_SKALA=aus` / `OLY_ERGEBNIS_SKALA=aus` (wirkt ab der nächsten Saison), Notbremse `…=aus-sofort`. Jeder
Rechenweg fragt `ppSkalaModus(gameState)` bzw. `ergebnisSkalaVersionFuer(gameState)`, nie eine Prozess-Variable.
E1: je Begegnung 0–10 je Seite (Kantersieg 10:0, Median-Sieg 7:4, Remis bleibt Remis), Verhältnis = Abstand, Pods
„eigener Wert minus Mittel der Gegner“; die Arena zeigt „87 : 79 → 7 : 4“. Anker nachkalibrieren:
`werte-pp-skala-aus.mjs` dann `werte-ergebnisskala-aus.ts` (je `--schreibe-kalibrierung`). Doku:
`docs/design/pp-skala-18-11.md` Abschnitt 8, `docs/design/ergebnisskala-18-11.md`.
**PP-Tagesanker (Chris, 22.11.: „ja“, scharf ab der nächsten Saison):** gegen den Klumpen bei 5,0 werden die Spieler-PP je Disziplin
und Spieltag über beide Ligen neu verteilt (Mittel der besten drei auf 5,5, weiche Kappe ab 4, Tagesbester um 4,8–5,0).
Schalter ist der Stempel `seasonState.wertungsSkalen.ppTagesanker` (neues Spiel ab Saison 1 an; bestehender Spielstand erst
ab dem nächsten Saisonwechsel, gebuchte Spieltage bleiben), jeder Rechenweg fragt `ppTagesankerFuer(gameState, matchdayId)`.
Rückweg `OLY_PP_TAGESANKER=aus` (neue Saisons), Notbremse `=aus-sofort`. Doku: `docs/design/pp-tagesanker-live-22-11.md`.

**PP nach Platz im Feld (22.12., Auftrag „gleich gute Leistung bringt in jeder Disziplin ähnlich viele PP“):** Der
Tagesanker glich nur die Spitze an; darunter hing die Verteilung an den gezogenen Referenzen je Disziplin, die bei jedem
Motorwechsel veralten (Mitte Basketball 1,98, Gewichtheben 0,63). Mit dem Stempel `wertungsSkalen.ppTagesverteilung`
werden je Disziplin und Spieltag die Werte am unteren Zehntel, unteren Viertel, in der Mitte, am oberen Viertel und
oberen Zehntel des Feldes auf 0,2 / 0,5 / 1,2 / 2,5 / 4,0 gelegt, dazwischen linear; die Spitze bleibt wie beim
Tagesanker (wer das Feld weit abhängt, bekommt etwas mehr als ein knapper Erster und setzt sich stärker ab, unter 5).
Gleichstand heißt gemittelter Platz: ein großer Block gleicher Werte (Climbing, Spurt, Staffel) liegt auf der Mitte
seiner Plätze, auch an der Spitze (zehn Prozent gemeinsame Erste: je 4,5 statt 4,8). Reihenfolge, Sieg, Niederlage, Tabellenpunkte und die Ergebnisskala E1 ändern sich nicht. Keine Referenz
nötig, neue Strecken und Formate passen von selbst. Unter 16 Werten gilt nur der Tagesanker.
**Nur neue Spiele** (der Saisonwechsel trägt den Stempel weiter), jeder Rechenweg fragt
`ppTagesverteilungFuer(gameState, matchdayId)`. Rückweg `OLY_PP_VERTEILUNG=aus` (neue Spiele), Notbremse `=aus-sofort`.

## Trainingsvorlieben (Chris, 23.11.)

Jeder Spieler hat je Saison zwei **Lieblings-Disziplinen** und eine **ungeliebte**. Training mit einem Liebling wirkt **×1,30**, mit der
ungeliebten **×0,50**; solange es das Trainingsziel ist, gibt es Moral **+3** bzw. **−6**. Damit der Liga-Schnitt neutral bleibt, gilt der
Ausgleich **0,959** (aus den gemessenen Zielanteilen der KI). Die Vorlieben werden **jede Saison neu gewürfelt** aus Spieler-Id und Saison-Id
und sind **unabhängig von der Eignung** (nur eine leichte Tendenz zur eigenen bzw. Gegenfarbe). Die Regel steht im Spielstand
(`seasonState.trainingsVorlieben`, Abfrage nur über `trainingsVorliebenAktivFuer(gameState)`), nie in einer Prozess-Variable. Code:
`lib/training/trainings-vorlieben.ts` (`leiteTrainingsVorliebenAb`, `vorliebeArt(player, disziplinId, saisonId)` mit `saisonId = gameState.season?.id ?? ""`),
Schalter `lib/resolve/trainings-vorlieben.ts`. Anzeige: Reiter Kader der Training-Seite (Spalte Vorlieben) und PlanR2.

## Training und Entwicklung: je Spieltag (Chris, 18.11.)

Mockup `public/mockups/training-modern-18-11.html`, Konzept `docs/design/training-modern-18-11.md` (Abschnitt 7a),
Chris: „bitte setz das 1:1 so um“. **Training wirkt je Spieltag** und wird je Spieltag gebucht und getrackt (nicht am
Saisonende); die Raten müssen dafür neu gebalanced werden (bisher auf ~10 Spieltage ausgelegt, die Saison hat 20).
Trainiert wird auf eine **Ziel-Disziplin mit Weg** (Primär-/Nebenweg, Matrix nur gelesen), Fokus jederzeit wechselbar.
Verletzte trainieren nicht; Überlastung drückt die Form leicht. Alter gibt es seit 18.12. (Stempel `alterRegel`, Abschnitte „Entwicklung neu6“ und „neu7“ unten).

## Intensität und Trainingswunsch (Chris, 07.12.)

Chris, 07.12., wörtlich: „hier stimmt was nicht, leichtes training bringt mehr punkte als mittleres und teils hartes training. wieso passiert
das? das soll so nicht sein! da ist was kaputt gegangen“ und „der bonus im training sollte eher geringer sein wenn man das korrekte auswählt,
das sollte sich dafür mehr auf moral und stimmung im team auswirken wenn man einige leute hat denen man das gewährt“.

- **Leicht < Mittel < Hart beim Training, immer** (ohne Überlastung). Die Wunsch-Passung der Trainingsgüte ist ein kleiner **Faktor**
  (erfüllt ×1,05, eine Stufe daneben ×0,97, zwei ×0,92, `lib/training/trainings-guete.ts`), kleiner als der Stufenabstand des Satzes
  (M/L ×1,27, H/M ×1,42). Vorher Summand +0,20/−0,15/−0,35 neben der Entfaltung ±0,5: am Live-Abbild buchten 49 % der Kaderspieler
  bei Leicht mehr als bei Mittel. Nur die Überlastung (Belastung ab 50/80) darf Hart unter Mittel drücken; sie steht als eigener Teil
  (`belastung`) im Ergebnis und in der Netto-Zerlegung der Trainingsseite.
- **Der Wunsch wirkt über die Moral** (Stempel `seasonState.trainingsWunsch`, `lib/resolve/trainings-wunsch.ts`, Rückweg
  `OLY_TRAININGS_WUNSCH=alt`, ab dem nächsten gewerteten Spieltag): erfüllter Wunsch +3 Moral mehr als bisher, dazu **Team-Stimmung**
  für den ganzen Kader ab zwei Wünschen: ≥ 50 % erfüllt +1, ≥ 75 % +2 (`lib/morale/team-stimmung-wuensche.ts`, eine Rechenstelle
  für Moral-Dienst und Kachel). Unerfüllt nach der Schonfrist wie bisher.
- **Netto und „Eignung bis Saisonende“ rechnen wie die Buchung**: Training + Leistung (Erwartung) − Abbau je Spieltag mit Ziel-Disziplin
  (`lib/training/saison-entwicklung-prognose.ts`), nicht mehr nach Klassenprofil und nicht mehr ohne Abbau.

- **Saison-Deckel (Chris, 13.12.; seit „neu4“ 20 statt 30, siehe Korridor oben): „kein spieler verbesssert sich >30 in einer season!“** Netto seit Saisonbeginn (Summe der zwölf Attribute und je Attribut) höchstens 30, in Buchung, Prognose, Heatmap gleich (`lib/training/saison-zuwachs-deckel.ts`); Stempel `seasonState.saisonZuwachsDeckel`, Rückweg `OLY_SAISON_ZUWACHS_DECKEL=alt`; Spalte „Netto Saison“ der Trainingsseite = bisher + Prognose; Doku `docs/design/entwicklung-balance-22-11.md` Abschnitt 11.

### Startstufe ist der Wunsch (Chris, 24.12.)

Chris, 24.12., wörtlich: „trainging startet auf dem levle was der spieler erstmal grundsätzlich geerne hätte“.

- Nur Teams, die ein Mensch führt und deren Training nicht an die KI abgegeben ist (`lib/training/start-stufe.ts`, läuft in
  `applyDefaultTrainingFieldsToRosteredPlayers`, also beim Laden und Speichern). KI-Teams bleiben unberührt.
- Wer neu in den Kader kommt, startet auf seinem Wunsch, ohne Wunsch auf „mittel“. Mitten in der Saison wird nichts nachgezogen.
- Eine von Hand gesetzte Stufe bleibt, auch über den Saisonwechsel (`seasonState.trainingStartStufe`, je Team und Spieler). Jeder
  neue Schreibweg, mit dem ein Mensch eine Stufe setzt, ruft `merkeHandStufe`.
- Laufende Spielstände: vorhandene Stufen bleiben. Die Trainingsseite hat dafür „Alle auf Wunschstufe“ mit Rückgängig.

## KI teilt Kräfte ein (Chris, 22.12.)

Chris, 22.12., wörtlich: „setzt KI immer auf stärke oder versuchen die auch load management zu betreiben? Ich würde amber zb nicht auf dem -20 ausdaure slot lassen sondern sie zu dem -10,7 schieben und die
paar punkte weniger in kauf nehmen. KI soll nicht perfekt handeln aber ne möglichkeit soll es sein“; „man muss ja nicht mal unbedingt einen ersatz finden sondern amber in nen anderen slot packen hilft
teliweise auch schon“; „da kann die KI ja auch mit dem erschöpfungs forecast arbeiten“.

- Stempel `seasonState.kiKraefte` (`lib/resolve/ki-kraefte.ts`), **nur neue Spiele**, Rückweg `OLY_KI_KRAEFTE=alt`, Notbremse `alt-sofort`. Zahlen nur in `lib/ai/ki-kraefte-schonen.ts`.
- Beim Verteilen auf die Plätze kostet eine Last zusätzlich zu `0,25 × Last` das Verletzungsrisiko, das sie in den nächsten 3 Spieltagen bringt (Erschöpfungs-Vorschau des Trainings). Frische kosten
  nichts extra. Weniger Gewicht am Saisonende, in der wichtigeren Disziplin und beim nachlässigen Manager (Risikofreude des GM plus fester Ausschlag je Team und Saison).
- **Erst umstellen, dann ersetzen:** Geht der Müde nach dem Umstellen mit höchstens 55 Erschöpfung aus dem Spieltag, wird er nicht gegen die Bank getauscht.
- Gilt für KI-Teams und delegierte Aufstellungen. „Beste Aufstellung“ für Menschen ist unverändert.
- Rechenmodell 22.12. (Aufstellungen ohne Buchung, 40 Teams, ein Spielstand, kein Saisonlauf): Saison ab frisch −0,14 % Stärke, −1 % Last, erwartete Erschöpfungs-Verletzungen −10 % (neue Kurve aus
  PR #2985: rund −7 %, also etwa 260 statt 280 je Saison).

## Ausrüstung Phase 2 (Chris, 06.12.: „Empfehlungen ok, bau das“)

Ausrüsten wirkt als flacher Eignungs-Aufschlag (`ausruestungWirkung`, `lib/ausruestung/ausruestung-wirkung.ts`, im Formkanal der Arena-Aufstellung): zwei Plätze je Spieler, ein Teil je Familie, Deckel +8, Regler 1,0 im Stempel `seasonState.ausruestungRegel`, kein Verschleiß, keine Bindung, Sperre ab Abgabe der Einsatzliste (auch zwischen D1 und D2), Captain verdoppelt nichts, verletzt halb; Vorgabe `OLY_AUSRUESTUNG` leer = `attribute` (seit Schritt 2 mit den Seiten, 06.12.; davor `besitz`), Rückweg `OLY_AUSRUESTUNG=besitz|aus|aus-sofort`; „abgegeben“ heißt Status `locked` (blosses Speichern sperrt nicht), die Belegung bei der Buchung steht als Schnappschuss im Spielstand. Alle acht Entscheidungen und die Schritt-1-API: `docs/design/ausruestung-phase2-mockup-06-12.md`.

## Saison-Kapitän: Profil aus acht Wirkungen (Chris, 07.12.)

Wörtlich: „ich finde beim kapitän sollte je nach stats oder traits des captains andere faktoren mehr oder weniger positiv sein die sich dann
aufsummieren.“ Freigabe: „ja neues kapitänsmockup viel besser! … übernimm deine vorschläge direkt mit“, dazu: „Bitte auch darauf achten dass
"SEIN/IHR" korrekt genutzt wird da wir einige weibliche charaktere haben!“

Der Saison-Kapitän (Binde, `gameState.teamCaptains`, nicht das C der Einsatzliste) bringt acht Wirkungen, jede eine Stufe −2 … +5 als Summe aus
Attribut-Mix, Rollen-Bonus (Rolle wie bisher hergeleitet), Traits und Teampassung: Rückhalt, Aufrichten, Kabinenfrieden (Moral), Draht zum
Vorstand (gefühlter Druck, nie Geld), Strahlkraft (Posten „Kapitän“ im Team-Anteil am Werbegeld), Spielplan und Nervenstärke (Form im
Formkanal der Arena-Aufstellung, zusammen −1,4 … +3,0 je Spieler und Disziplin, voll nur mit dem Kapitän auf dem Platz, sonst halb), Härte
(Erschöpfungs-Aufbau). Gesamtdeckel 24 auf die positiven Stufen. **Eine Rechenstelle:** `lib/morale/kapitaens-profil-rechner.ts`
(Profil), `lib/morale/kapitaens-binde.ts` (Träger, Vize, Wirkorte), `lib/morale/kapitaens-form.ts` (Form); Anzeige und Buchung lesen dieselben
Funktionen. Vize gibt die Hälfte seiner besten Wirkung dazu und trägt die Binde mit eigenem Profil, solange der Kapitän verletzt ist oder das
Team verlassen hat. Wechsel mitten in der Saison einmal (Kader −3 Moral für zwei Spieltage, der Neue wirkt am ersten Spieltag halb, der
Abgesetzte −5 bzw. mit Ego-Trait −12/−15), zur Saisonpause frei, kostet nie Geld. Mensch und KI wählen mit derselben Funktion
(`kapitaensVorschlag`); ohne Wahl wird der Vorschlag ernannt (Delegationsbereich „Kapitän und Vize“), ein Spieltag wartet nie.
**Verletzt ohne fitten Vize (22.12., nur neue Spiele):** Ist der Kapitän verletzt und kein Vize fit, wirkt die Form-Wirkung gar nicht, auch nicht halb „von der Bank“ (Konzept `docs/design/kapitaen-konzept-07-12.md`). Stempel `seasonState.kapitaenVerletzt` (`lib/resolve/kapitaen-verletzt.ts`, `OLY_KAPITAEN_VERLETZT`). Gleich nach dem Ernennen fragt die Kapitänswahl nach dem Vize.
Texte geschlechtsrichtig über `lib/morale/kapitaens-sprache.ts` (m/f, neutral ohne Pronomen).
Stempel `seasonState.kapitaensProfil = { seasonId, regel: "profil" | "alt" }` (`lib/resolve/kapitaens-profil.ts`, Abfrage nur
`kapitaensProfilFuer(gameState)`): neues Battle-Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, Manager-Modus bleibt
`alt`. Rückweg `OLY_KAPITAENS_PROFIL=alt` (neue Saisons), Notbremse `=alt-sofort`, nur Server. Abnahme: rho/Pp unberührt (gemessen ohne
Form), Fingerabdruck gleich Soll; Einfluss-Messung `scripts/miss-kapitaens-form.mjs --node`. Bau und Messwerte:
`docs/design/kapitaen-bau-07-12.md`.

## Drei Punkte für den Sieg in großen Disziplinen (Chris, 13.12.)

Wörtlich: „spieltage mit 5 oder 6 spielern [können] dann 3 punkte bringen … das könnte dann auch markiert werden, also 5+6 dann zb in grün hervorheben, dass man direkt sieht, was die diszis sind die ordentlich punkte bringen – das bringt noch mal bisschen pepp rein. Im saisonstand müsste dann ausgewiesen werden anzahl 3p-2p-unentschieden-niederlagen, bzw. in der ganzen app wo wir das zeigen.“
- **Regel:** Ein Sieg (im Vierer-Pod Platz 1) in einer Disziplin mit **5 oder 6 Slots** bringt **3 statt 2 Punkte**. Remis bleibt 1, Niederlage 0, Disziplinen mit 2 bis 4 Slots bleiben bei 2. Slots = `legacyScorePlayerCount` der Engine = Spalte „Slots“ der Kaderstärke (je Auftritt, nicht je Disziplin).
- **Eine Zahl, eine Funktion:** `siegPunkteFuer(gameState, matchdayId, slots)` in `lib/resolve/drei-punkte.ts`. Die Engine bucht damit (`teamPunkteMitDreiPunkte` am `teamPoints` in `legacy-matchday-resolve-engine.ts`), Anzeige (Arena-Vorstellung, Live-HUD, Spielplan, Kaderstärke) und der Höchstwert je Spieltag im Titelrennen (`maxPointsPerMatchdayFor`, 6 statt 4) lesen dieselbe Funktion.
- **Stempel** `seasonState.dreiPunkte` (nur Battle-Modus). Neues Spiel ab Saison 1, **laufender Spielstand ab dem nächsten Saisonwechsel** (`neuErstAbSaisonwechsel`), gebuchte Spieltage behalten ihre Punkte. Rückweg `OLY_DREI_PUNKTE=alt` (nur Server, wirkt ab dem nächsten gewerteten Spieltag).
- **Anzeige:** Bilanzspalte heißt überall **3P-2P-U-N** (`BILANZ_KOPF`, `formatiereBilanz`): Saisonstand, Startseite, Bestenliste. 5- und 6-Slot-Disziplinen sind überall in **Gold** markiert, nie in einer Bereichsfarbe (Variable `--drei-punkte` in `app/globals.css`: goldene Platzzahl, wo keine steht ein kleines „3P“). Chris 23.12.: „hier würd ich eher erwarten dass die diszis in ihren korrekten farben gezeigt werden sonst irritiert das“. Disziplin-Schildchen tragen Schrift, Rand und Unterstrich immer in der Bereichsfarbe (ersetzt „grün hervorheben“ vom 13.12., Grün ist SPE).
- **Messung:** `scripts/miss-drei-punkte-saison.ts` (32 KI-Teams, eine Saison, gleicher Draft-Stand, nur der Stempel unterscheidet alt und neu). Ergebnis im PR.

## Große Staffel: Punkte-Leiter und Viertel-Bilanz (Chris, 15.12.; Anschluss A 18.12.)

Wörtlich (15.12.): bei der Staffel sind „einfach immer ALLE Teams der Liga beteiligt“. Ein Rennen je Liga mit 16 Teams: Punkte **4,5 / 4 / 3,5 / 3,5 / 3 / 3 / 2,5 / 2,5 / 2 / 2 / 1,5 / 1,5 / 1 / 1 / 0,5 / 0,5** (Summe 36,5), Bilanzspalte **3P-2P-U-N nach Vierteln** (Platz 1 bis 4 = 3P, 5 bis 8 = 2P, 9 bis 12 = U, 13 bis 16 = N), Spieler-PP aus dem Rennen.

- **Die Leiter gilt nur für genau 16 Teams** (`leiterPunkte`, `bilanzNachVierteln` in `lib/standings/punkte-format.ts`). Jede andere Teamzahl (heute 16 je Liga, später 20) läuft unverändert als Vierergruppen mit 2/1/0/0, auch bei eingeschaltetem Stempel; die 20er-Leiter entscheidet Chris (Vorschläge `docs/design/staffel-gross-bau-18-12.md`), nichts erfinden.
- **Stempel** `seasonState.staffelFormat` (`alt` | `gross`, **Server-Standard AN seit 20.12.** (compose `:-gross`; im Code ohne Schalter `alt`); `lib/resolve/staffel-format.ts`, Abfrage `staffelFormatFuer`, `staffelGrossFuerPool`). Schalter `OLY_STAFFEL_FORMAT` (nur Server), Rückweg `=alt` / `alt-sofort`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihre Regel.
- **Punkte je Pod-Größe:** nur `podTeamPunkte(n, platzIndex)` (`lib/standings/pod-punkte.ts`), nie ein festes `[2, 1, 0, 0]`. Staffel mit Leiter wird **nie** auf Drei Punkte angehoben (`teamPunkteMitDreiPunkte(…, podGroesse)`). Die Bilanz liest den Viertel-Eintrag der gebuchten Zeile (`miniDmPod.bilanz`), nicht die Punkte.
- **Dauer:** Ausnahme bis 6 Minuten (`docs/regeln/abnahme-arena.md`). Bau, Dateien, Lücken: `docs/design/staffel-gross-bau-18-12.md`, Abschnitt „Anschluss A“.

## Erwartung im Arena-HUD und auf dem Spielende-Bildschirm (13.12., nur Anzeige)

- **Erwartung** = Rang der Eignung unter allen Eingesetzten dieser Disziplin an diesem Spieltag (beide Ligen, `kontext.eingesetzteIds`) → übliche PP dieses Rangs (`erwartungAusEignung`, Rangtreue je Disziplin), mindestens 0,3.
- **Woher „üblich“ kommt (22.12.):** aus den gebuchten Motor-PP dieses Spieltags (`kontext.tagesPp` → `tagesPpQuantile`, ab 16 Einsätzen). Vorher kam es aus der gezogenen Referenz, die bei mehreren Disziplinen nicht mehr zum Motor passte (Schnellschach 0,89 gebucht gegen 1,84 erwartet, 93 % darunter). Der laufende Impact wird auf dieselbe Skala gelegt, am Ende steht wie immer der gebuchte Wert. Umgerechnet wird er über die Paare Rohwert → gebuchte PP aller Eingesetzten dieses Spieltags (`lib/resolve/pp-tages-kurve.ts`, ohne Spieler-IDs), deshalb springt er beim Abpfiff nicht. Aus der laufenden Zahl lässt sich das eigene Ende nicht ablesen: sie hängt nur am sichtbaren Stand.
- **Ohne Buchung** (Testarena, Wiederholung mit heutigem Stand) gilt weiter die Referenz mit typischem Tagesfaktor (`typischerTagesFaktor`, `weicheKappe`).
- **Live-Impact ohne Erwartung (Chris, 31.12.):** „bescheuert dass spieler schon verschiedene ratings ZU BEGINN haben!!!! das ist fake!“ Beim Anpfiff stehen alle auf 0. Die Zahl zeigt nur das Gesehene (`impactBisher`, wächst bis zu einem Viertel des Spiels hinein) und endet auf dem gebuchten Wert. Die Erwartung steht daneben als „erw.“; die Hochrechnung mit Erwartung speist nur die Zustandswörter.
- **Prüfen:** `scripts/messe-erwartung-gegen-buchung.ts <saveId>` an einer Spielstand-Kopie (Impact gegen Erwartung je Disziplin).
- **Je Einsatz gespeichert (22.12., Reiter „Leistung“):** das Auflösen schreibt mit derselben Funktion (`erwartungImSpieltag`) `erwartetePp` an die Einsatzzeile, dazu `wertTeile` (Eignung, Form, Formkarte, Kapitän, Verletzung, Rolle; `lib/resolve/einsatz-wert-teile.ts`). Reine Anzeige, nur laufende Saison (nicht im Saison-Schnappschuss); ältere Einsätze bleiben leer, nie nachschätzen. Das Modell dazu: `lib/foundation/spielerprofil-leistung-saison.ts`.
- **Erklär-Satz** `erwartungsHinweis`: „Eignung 61 = Rang 47 von 128 → üblich 1,9 PP“, unter Scouting-Nebel nur die Stufe (nie der Rang). Tooltip auf Erw. und Eig, sichtbare Zeile unter der Spielerleistung.

## Versteckte Persönlichkeitswerte (Chris, 16.12.; Konzept `docs/design/persoenlichkeitswerte-16-12.md`, PR #2370)

Wörtlich: „versteckte Stats wie Professionalität, Aggressivität … aus den Attributen, den Unterklassen und vor allen Dingen den Traits“; „Führung könntest du mit einarbeiten in die Auswahl vom Team-Captain“. Zahlen im Spielerprofil nur bei eigenen Spielern, nie per Scouting; Nervenstärke nur Verhalten; Prägung höchstens 10 je Saison, 30 insgesamt (kommt später).

- **Kern (Scheibe P1, gebaut):** `lib/persoenlichkeit/persoenlichkeit-kern.ts`, rein, nichts im Spielstand. `persoenlichkeitVon(spieler)` liefert neun Werte 1–100 (AGG, PRO, EHR, NER, FAI, LOY, TEA, RAM, FUE), Begriff (20 Namen + „Unauffällig“) und Beiwort. Die Matrix steht als Daten in `data/source/persoenlichkeit-matrix.json` (Traits 67 %, Attribute als Abstand zum eigenen Schnitt, Unterklassen, Klasse, Gesinnung). Hitzkopf erst ab AGG 80, Schlitzohr nur bis FAI 27, kein Begriff über 10 %. Test `tests/persoenlichkeit-kern.test.ts` hält die Zeilen des Konzepts fest.
- **Kapitänswahl (Scheibe P2, nur dieser Teil):** `kapitaensVorschlag` (`lib/morale/kapitaens-binde.ts`, dieselbe Funktion für Mensch-Vorschlag und KI) addiert mit Regel „neu“ `kapitaensFuehrungsZuschlag` zur gewichteten Summe: je 10 Punkte Führung über der Mitte +1,0, Teamgeist halb so viel (Führung 84 gibt +3,4). Der Vize-Vergleich bleibt bei den Wirkungsstufen.
- **Stempel** `seasonState.persoenlichkeitsRegel` (`lib/resolve/persoenlichkeits-regel.ts`, Abfrage nur `persoenlichkeitsRegelFuer(gameState)`), nur Battle-Modus, neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Rückweg `OLY_PERSOENLICHKEIT=alt`. Spätere Scheiben (Schiri/Dreck, Kontakt, Beziehungen, Prägung) hängen sich an denselben Stempel.
- **Noch nicht gebaut:** Anzeige im Spielerprofil (erst Mockup), Wirkung in der Arena, Prägung. Die Werte dürfen nirgends als Zahl bei fremden Spielern auftauchen.


## Entwicklung neu6: Alter, Talentsprung, Altersabbau (20.12.)

Stempel `entwicklungsRegel` „neu6“ (Rückweg `OLY_ENTWICKLUNG=neu5`): Entfaltung junger Spieler mit Luft zum Potenzial (Saison-Deckel 40/30/20 nach Alter), Altersabbau ab Abbaustart (breit gestreut, steiler ab 33, Boden −35), Liga-Schnitt weiter −1 bis +1. Zahlen `lib/training/entwicklung-alter.ts`, Modell `scripts/modell-entwicklung-neu6.ts`, Doku `docs/design/entwicklung-neu6-20-12.md`. Pool und Ausland (A6), Klassenwechsel (A3) und Wiedergeburt (A4) fehlen noch.

## Entwicklung neu7: Spitze über Generationen halten (20.12., Chris)

Stempel `entwicklungsRegel` „neu7“ (Vorgabe für neue Saisons, laufende Saison bleibt, Rückweg `OLY_ENTWICKLUNG=neu6`). **Chris:** Wiedergeborene starten schwächer (bleibt), aber Talente mit hohem Potenzial müssen sich schnell genug entwickeln und die Plätze der alten Stars übernehmen („der neue Tyrael“); Potenzial wird nicht früh erreicht (kein 99er mit 23), Karriere etwa 18 bis 20 Saisons, Spitze und Liga-Schnitt über 30 bis 40 Saisons etwa stabil. **Befund (Wirtschafts-Benchmark, 40 Saisons, 5 Saaten):** bei neu6 fiel der Top-100-Marktwert von 75 auf 50, weil die Entfaltung viel zu langsam war (normale Typen schlossen nur 3 % der Lücke je Saison, Spieler blieben bei etwa 72 % ihres Potenzials). Nicht die Ursache: Deckel nach Alter und Potenzial der Neulinge. **Änderung nur an der Entfaltung** (`lib/training/entwicklung-alter.ts`): Typ-Raten wunder 0,55 / blitz 0,22 / schnell 0,165 / normal 0,11 / langsam 0,066 / stockend 0,03 der Lücke je Saison (vorher 0,27 bis 0,004), Fenster bis 23 Jahre voll, bis 26 0,9, bis 29 0,6, Faktor nach Potenzial 0,3 (Potenzial 61 und darunter) bis 1,3 (91 und darüber), Ligafaktor bis 2,0 statt 1,6 (`ligaFaktorMax`). Abbau, Lebenslauf und Wiedergeburt unverändert. **Kein harter Saison-Deckel mehr (Chris, 20.12.)**: weiche Bremse ab 60 % des alten Deckels (24/18/12), Faktor 1/(1+Überschuss/Start), Wunder-Typ Rate 0,55. Doku `docs/design/entwicklung-neu7-20-12.md`, Benchmark-Start aus dem echten Abbild (`data/generated/generationen-start.json`).

## Entfaltung und Einsatz: Spiele zählen (20.12., Chris/Koordinator)

Stempel `entfaltungEinsatz` (`lib/resolve/entfaltung-einsatz.ts`, Rückweg `OLY_ENTFALTUNG_EINSATZ=alt`, neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel). **Chris:** starke Teams holen billige Talente mit viel Potenzial, auf der Bank trainieren sie sogar mehr; Spieler sollen auch durch Spiele besser werden, nicht nur durchs Training. **Regel:** die Entfaltung (neu6/neu7) ist zu 60 % fest und zu 40 % an die Einsatzquote der Saison gebunden (Spieltage mit Einsatz / trainierte Spieltage, am Saisonbeginn das Liga-Mittel 0,57 als Vorwissen mit Gewicht von vier Spieltagen); Faktor `(0,6 + 0,4 × Quote) / (0,6 + 0,4 × 0,57)`, beim Liga-Mittel 1, ohne Einsatz etwa 0,72, fast immer im Einsatz etwa 1,2. **Keine harten Deckel**, Liga-Schnitt unverändert (Eichung auf das Mittel). Bank-Talent im Topteam wächst nicht schneller als ein spielendes. Zahlen `lib/training/entwicklung-alter.ts` (`einsatzFaktor`, `einsatzQuote`), Anbindung `entwicklung-alter-tag.ts` (`einsatzQuoteFuer`, `entfaltungTag`), Messung am Abbild `scripts/entwicklung/misst-einsatzquote.ts`, Benchmark `--ohne-einsatz`, Vergleich `scripts/entwicklung/vergleich-einsatz.mjs`. Doku und Zahlen `docs/design/entfaltung-einsatz-20-12.md`. **Offen:** Potenzial-Erwartung in Moral/Gehaltsforderung (Spieler mit hohem Potenzial und schnellem Wachstum will früher mehr) ist nicht gebaut, Vorschlag im Doku-Abschnitt „Moral und Gehaltsforderung“, gehört zur dynamischen Gehaltsforderung.

## Entwicklung neu8: Talente, Altersabbau, ein Weg für alle 3.000 (21.12., Chris)

Stempel `entwicklungsRegel` „neu8“ (**nur neue Spiele**: `stempleEntwicklungsRegelBeimAnlegen` setzt es, der Saisonwechsel führt es fort, ein laufendes „neu7“-Spiel bleibt „neu7“; Rückweg `OLY_ENTWICKLUNG=neu7`; `OLY_ENTWICKLUNG=neu8` schaltet auch laufende Spiele ab dem nächsten Saisonwechsel um). Bericht `/mnt/project-files/gehalt-analyse/talente-21-12.md`, Doku `docs/design/entwicklung-neu8-21-12.md`, Zahlen alle in `lib/training/entwicklung-alter.ts` (`*_NEU8`).
- **Chris 21.12.:** Ältere Spieler sollen Stats und Wert verlieren, nicht pauschal ab 30, sondern je Lebenslauf und Rasse; Marktwert und Eignung müssen zusammenpassen (sonst kaufst du den 10-Mio.-Diablo mit vollem Kopf); Ausland und Pool genauso anbinden wie unsere Vereine; Wiedergeburt nach den ORIGINAL-Werten, nicht nach dem letzten abgebauten Stand (Scheibe 2).
- **Fünf Zahlen (Scheibe 1):** Entfaltung x1,5; Potenzialfaktor unten 0,6 statt 0,3; weiche Bremse x1,5 später (36/27/18); Altersabbau x1,5, Aufschlag ab 33 x1,5, über 60 Netto je Saison zählt der Rest halb (weicher Boden statt −35, die Minus-Bremse im Abbau startet bei 60 und endet bei 120; seit 26.12. mit Stempel `abbauBremse` bei 30 und 60, siehe „Abbau-Grenze“); Kopf baut mit ab (Intelligenz 0,35, Wille 0,3, Entschlossenheit 0,3, Körper 1,2 bis 1,6).
- **Ein Weg für alle (Punkt 7):** `lib/schatten/welt-entwicklung-rechnung.ts` gibt Ausland und Pool die Grundentwicklung der Kader (`WELT_GRUND_NEU8`: 0,3 + 0,5 je Punkt Lücke + Streuung 5,5 mit dicken Rändern, fest gewürfelt), der Pool wächst nicht mehr nur zu 2/3.
- **Kein Liga-Thermostat** (`ligaAbbauFaktor` = 1). **Korridor (PM-Entscheid 21.12.):** nicht mehr Liga-Netto −1 bis +1, sondern Welt-Schnitt der Stärke aller Spieler (`lib/alter/welt-staerke.ts`, `scripts/alter/welt-staerke-abbild.ts`): Schnitt etwa 55 bis 56, schwächste 10 % etwa 43 bis 45, Spitze (Top 10) etwa 78, 70er-Spieler 140 bis 170. **Superstar-Spitze eng** (wie heute).
- **Messung nur nach Chris' Ja** (Saisonlauf ≥ 3 Saisons, ca. 2 Stunden). Probe am Abbild (`scripts/schatten/probe-welt-entwicklung.ts --stufe=neu8`, eine Saison): Ausland jung +1,09 (neu7 +0,40), mittel +0,27, alt −1,61 (−0,83); Pool jung +1,18, alt −1,58.

## Abbau-Grenze: höchstens etwa 5 je Attribut (Chris, 26.12.)

Chris, 26.12., Entscheidungskarte „Wie viel dürfen die ältesten Spieler je Saison höchstens abbauen?“: **„Höchstens etwa 5 je Attribut“** (Kartentext: „Trish verliert 60 statt 120 Punkte in der Saison, Tenchu 58 statt 75. Gilt ab der nächsten Saison.“).

- **Regel:** Die weiche Minus-Bremse für Spieler im Abbau („neu8“) beginnt bei 30 und endet bei 60 Punkten Netto-Minus je Saison (Summe der zwölf Attribute, also im Schnitt 5 je Attribut) statt bei 60 und 120. Einzelne Körperwerte fallen schneller als Kopfwerte. **Zusätzlich je einzelnem Wert** (Entscheidung Koordinator, 26.12., damit nicht ein Wert allein über 20 verliert; leicht änderbar): dieselbe weiche Bremse ab 5, bei etwa 10 Netto-Minus je Saison kommt nichts mehr dazu; was entfällt, wird nicht auf andere Werte verteilt. Kein harter Deckel. Ausland und Pool bekommen dieselbe Grenze in einem Schritt am Saisonende (`gebremstesSaisonMinusWelt`).
- **Stempel** `seasonState.abbauBremse` (`lib/resolve/abbau-bremse.ts`): neues Spiel ab Saison 1, laufender Spielstand **erst ab dem nächsten Saisonwechsel**. Rückweg `OLY_ABBAU_BREMSE=alt` (ab dem nächsten gewerteten Spieltag).
- **Befund dazu (Stand 26.12., Vigilante Wranglers, 12 Spieltage):** hochgerechnet verloren die Ältesten 75 bis 120 Punkte je Saison; 23 von 102 Spielern im Abbau lagen über 60.

## Stärke-Anzeige gestreckt (Chris, 21.12.)

Chris, 21.12. (sinngemäß): Das Spektrum von 1 bis 100 besser nutzen, ohne die Spieler zu verändern; die meisten in der Mitte, wenige oben und unten; **nach oben und unten strecken, der Median bleibt**; wer die meisten Attributpunkte hat, hat die höchste Stärke; **ändert nichts daran, wie viele Punkte man braucht, nur der Sprung wirkt größer.**

- **Nur Anzeige.** Stärke gibt es als Spielerzahl nur im Profil (Kopf, Überblick, Vergleich) über `staerkeSkalaFuer` (`lib/foundation/spielerprofil-potenzial-modell.ts`); Rechnung, Marktwert, Gehalt, Eignung, Training lesen sie nicht. Die „Stärke“ der Teams (Ø beste 6) und der OVR der Liga sind etwas anderes und bleiben.
- **Skala:** Anker `seasonState.staerkeAnker` (`lib/resolve/staerke-anker.ts`), einmal gemessen, wandert nicht mit (Stärken über Jahre vergleichbar). Neu seit 21.12.: `knoten` = Rohmittel an neun Stellen der Welt (Schwächster, p1, p10, p25, Mitte, p75, p90, p99, Bester), stückweise linear auf **6 / 24 / 40 / 50 / 60 / 70 / 80 / 90 / 98**, jenseits der Ränder mit der Steigung des Randstücks weiter (kein Deckel). Rangtreu, Mitte bleibt 60. Live-Abbild: Zehnerstufen vorher 3 1 26 162 485 807 864 489 137 9 1, nachher 2 5 70 222 444 741 746 451 272 31 0 (80er ×2, 90er ×3,4); Zahlen `STAERKE_KNOTEN_ZIELE`.
- **Laufende Spielstände:** ein Anker ohne `knoten` wird beim Laden einmal neu gemessen (`stempleStaerkeAnker`), danach fest. Rückweg `OLY_STAERKE_SKALA=alt` (Server, nur beim Stempeln gelesen): lineare Fassung (Mitte 60, Bester 100).
- Potenzial liegt auf derselben Skala; der Erklärtext im Profil nennt die Streckung.

## Potenzial überall wie die Stärke, 100 = Schnitt 78 (Chris, 22.12.)

Chris, 22.12.: „der ist ja genauso gestreckt wie der aktuelle Stärke wert also in der Anzeige“ und „ok sagen wir 78 ist im AVG die absolute grenze“.

- **Nur Anzeige.** Rechnung, KI, Marktwert, Scouting-Wissen und Wachstum lesen weiter die echten Werte.
- **Obergrenze:** Echter Attribut-Schnitt 78 ist in der Anzeige 100 (`STAERKE_GRENZE_SCHNITT`), mehr zeigt niemand. Oberhalb des Besten beim Messen (heute 75 → 98) geht es linear auf 100.
- **Eine Funktion:** `potenzialAnzeigeFuer(gameState, playerId)` (`lib/foundation/potenzial-anzeige.ts`) für Profil, Transfermarkt, Scouting, Spielerliste und Training. Keine Seite streckt selbst.
- **Grundlage Potenzial:** was der Spieler nach seinem Potenzialwert aus den zwölf Attribut-Obergrenzen erreicht; nie unter der Stärke. Scout-Spannen bleiben Spannen (beide Enden je Spieler gleich verschoben, dann gestreckt).
- Die vier Bereichswerte im Spielerprofil (POW, SPE, MEN, SOC, Kasten und Hover) stehen auf derselben Skala wie die Stärke, der echte Schnitt steht im Hover (Chris, 22.12.: „bitte hier die Stärke auch relativ zeigen“). Einzelne Attribute bleiben echte Werte. Sterne-Anzeigen bleiben unverändert.
- Spielerliste: wertende Zahlen im `WertKaestchen` (Skala Absolut; Stärke und Potenzial gemeinsam am Feld der Stärke).

## Attribut-Skala: echte Attribute (Chris, 22.12.)

Neue Spiele behalten die Attribute aus der Datenbank; auf 1 bis 100 gestreckt wird nur die angezeigte Stärke. Die Streckung der Attribute selbst (Chris, 21.12.) gibt es nur noch mit `OLY_ATTRIBUT_SKALA=gestreckt` (Stempel `attributSkala`); schon gestreckt angelegte Spiele bleiben so. Alles Weitere: `docs/regeln/attribut-skala.md`.

## MVS ist weg (Chris, 02.01.)

Chris, 02.01.: „Ich denke beim MVS eigentlich hauptsächlich an die Brackets und die Angebote und das ist ja jetzt überholt. Für die Brackets ist es theoretisch noch relevant gewesen … Von mir aus kann er weg.“

- **Anzeige (alle Spiele):** der MVS steht nirgends mehr. Die Liga-Bestenliste zeigt an seiner Stelle Medaillenpunkte. Alte, nach MVS vergebene Kronen bleiben gespeichert und werden nicht mehr gezeigt.
- **Nur neue Spiele** (Stempel `seasonState.mvsErsatz`, `lib/resolve/mvs-ersatz.ts`, Rückweg `OLY_MVS_ERSATZ=alt`): Geld und KI lesen die PP (die internen Felder `mvs`/`mvsRank` werden aus den PP gefüllt, Betrag über `PP_BETRAG_FAKTOR`); Held der Marktwert-Klasse (Fans, Sponsor-Ziele) und die Medaillen-Krone gehen nach Medaillenpunkten, bei Gleichstand PP.
- Laufende Spielstände rechnen weiter wie unten beschrieben.

## MVS über beide Ligen (Chris, 22.12.)

Chris, 22.12.: „Jetzt wird ja der MVS über alle von unseren Ligen gemessen, also Liga 1 und 2 … Das heißt, es sind viel mehr Spieler drin.“ und „mach wirklich von Platz 1 mit 20 Punkten erstmal stärker abfallen und dann abflachen, so eine Kurve draus, dass man endet bei Platz 50 mit 0,5.“

- **Punkte je Disziplin** nach Saisonrang (Summe der PP in der Disziplin, alle Klubs beider Ligen, keine Auslandsklubs): `20 × 40^(−(Rang−1)/49)` für Rang 1 bis 50, nicht gerundet (1: 20, 2: 18,5, 3: 17,2, 5: 14,8, 10: 10,2, 25: 3,3, 50: 0,5). Dazu wie bisher 30 % Aufschlag in den fünf Clutch-Disziplinen, Vielseitigkeit 1/3/5 ab 5/7/9 Disziplinen und 0,5 je Disziplin mit Punkten.
- **Nur neue Spiele** (Stempel `seasonState.mvsSkala`, `lib/resolve/mvs-skala.ts`); Rückweg `OLY_MVS_SKALA=alt`.
- **Ein MVS überall:** OVR, Ränge und alle Formeln rechnen mit dem neuen MVS. Formeln, die einen Betrag brauchen (Training, Gehaltsgerade, KI-Zuschläge, Kapitäns-Führungswert), lesen ihn über `mvsBetrag`: derselbe Wert mal `MVS_BETRAG_FAKTOR` 0,49, also in der alten Höhe und neuen Reihenfolge. Neue Formeln, die den Betrag lesen, nehmen `mvsBetrag`.
- **Feste Rang-Grenzen** (Verlängern Top 40/80, Verkaufsschutz Top 10) wachsen mit der Teamzahl (Bezug 32, `mvsRangGrenzeFuer`): bei 40 Klubs 50/100/13.
- **Platz-Zähler** (für alle Spielstände, reine Anzeige): je Disziplin und Saison `siege`, `silber`, `bronze`, `top10`, `top25`, `top50` aus den Spieltagsplätzen (`player-discipline-laufbahn.ts`, im Saison-Schnappschuss). Die Stufen enthalten die besseren Plätze. Saisons von vor dem 22.12. kennen nur Siege, Podien und Top 10.

**Moral nach eigener Leistung** (23.12.): Vergleich mit dem Liga-Median der Marktwert-Klasse statt fester PP-Zahlen, nur neue Spiele (`docs/regeln/moral-leistung.md`).

**Verkaufsbewertung nach eigener Leistung** (23.12.): derselbe Vergleich für die KI, nur neue Spiele; die Sätze im Verkaufsfenster gelten für alle (`docs/regeln/ki-verkauf-leistung.md`).

## PP passend zur Eignung (01.01.)

Wörtlich (Chris): „es wäre gut wenn die PPs aller teilnehmer sich ungefähr gleich bei allen diszis verteilt -> klar geht nicht immer aber auch hier wären 0,75 schon sinnvoll als ziel“.

- **Befund (Langlauf-Saison 11, Zusammenhang Eignung zu PP je Einsatz):** Climbing 0,29, Football 0,42, Spurt 0,49, Staffel 0,51, Takeshi 0,52, sonst 0,64 bis 0,82. Die PP folgen der Rangfolge im Motor; `finalPlayerScore` ist die Wertung **vor** der Simulation und sagt nichts über die Arena.
- **Regel:** je Disziplin und Spieltag werden **dieselben PP-Werte** neu zugeordnet, Reihenfolge = Mischung aus Arena-Platz und Wertungs-Platz, Anteil je Disziplin in `PP_EIGNUNG_ANTEIL` (`lib/resolve/pp-eignung.ts`, höchstens 0,5). Teamergebnis, Tabelle, Geld, PP-Summe und Motor bleiben gleich; Platz, Medaillen, MVS, Training und Marktwert folgen den neuen PP.
- **Nachgerechnet, nicht neu gespielt** (neue Zuordnung auf die gebuchten Spiele der Saison 11): Climbing 0,58, Football 0,61, alle anderen 0,70 bis 0,82. Bestätigung im nächsten Langlauf.
- **Arena muss spürbar zählen** (Koordinator, 01.01.): Anteil deshalb höchstens 0,5. Mittelstarke Spieler in Climbing: starkes Arena-Spiel etwa 2,6 PP, verpatztes 0,6 (vorher 3,4 und 0,3); Football 2,7 und 0,2 (vorher 3,7 und 0,0). Bei 0,75 wären es in Climbing nur 1,8 und 0,9 gewesen (rho 0,68).
- **Stempel** `seasonState.ppEignung` (`ppEignungFuer`), ab dem nächsten Spieltag, gebuchte bleiben. Rückweg `OLY_PP_EIGNUNG=alt`.
- **Offen:** Der laufende Impact im Arena-HUD zeigt weiter den Arena-Stand und ist als vorläufig benannt; beim Abpfiff steht die gebuchte Zahl.

## Platz und Medaillen folgen der echten Leistung (22.12.)

Fund beim Bau der Leistungsseite: in Arena-Disziplinen kam `rankInDiscipline` (daraus Medaillen, Top 10/25/50, Tages-MVP) aus der
Wertung **vor** der Simulation, nicht aus dem, was in der Arena geholt und als PP gebucht wurde. PM-Entscheidung: Platz und Medaillen
folgen der echten Leistung im Spiel.

- **Reihenfolge:** gebuchte PP (Anteil plus Mutator, wie im Ledger), über das ganze Starterfeld beider Ligen. Jeder Platz wird genau
  einmal vergeben (Zahl der Medaillen und Top-10-Plätze bleibt gleich). Gleichstand: ungerundeter Arena-Wert vor Tagesanker, dann
  Wertung vor der Simulation, dann Spieler-Kennung. In der Schnellsimulation hängen die PP nur an der Wertung, die Reihenfolge ist dort dieselbe wie bisher.
- **Stempel** `seasonState.platzLeistung` (`platzLeistungFuer`, `lib/resolve/platz-leistung.ts`), **nur neue Spiele**; gebuchte
  Spieltage werden nicht umgerechnet. Rückweg `OLY_PLATZ_LEISTUNG=alt`. Manager-Modus unverändert.
- **Wer den Platz liest:** Spielerprofil (Medaillen, Top 10/25/50, Laufbahn, Karriere), Saison-Schnappschuss, Liga-Leaders,
  Saison-Awards, Rekordbuch und Ruhmeshalle, Most Improved, Training (Leistungssignal) und Prognose, Vorstands- und Sponsorziele,
  Beliebtheit, Werbeform, KI-Verkaufsvorschau, Transfer-Bilanz, Postfach und „Nach dem Spieltag“ (MVP).
- PP, Teampunkte und Geld je Saisonplatz ändern sich nicht. Ziele je Team („ein Spieler unter den besten 20“) können bei anderen
  Teams erfüllt sein als vorher.

## Kapitän: angezeigt und auf dem Feld 30 % (Chris, 28.12.)

Chris wörtlich: „du sollst hinter den kulissen den captain so regeln dass er auch in der DISZI netto 30% mehr bringt also TT etwas stärker machen und i spy zb was schwächer machen aber in der anzeige stehen 30% und auf dem Feld kommen 30% an.“

- Anzeige: überall „+30 %“, der Rechenwert je Disziplin erscheint nirgends.
- Rechnung: Stempel `seasonState.kapitaenFaktoren` (`lib/resolve/kapitaen-faktoren.ts`), auch im laufenden Spiel ab dem nächsten Spieltag (Chris, 28.12.); Werte in `data/generated/kapitaen-arena-faktoren-gleich.json` (`jeDisziplinFein`), Rückweg `OLY_KAPITAEN_FAKTOREN=alt`.
- Ziel 27 bis 33 % je Disziplin für den eignungsbesten Kapitän (`scripts/miss-kapitaen-arena.mjs`; Spurt, Climbing, Staffel am mittleren Platz gemessen). Zeitfahren am zweitbesten Kapitän (`kapitaenRang: 1`), weil der beste schon fast immer gewinnt.

## Unsicheres Potenzial (Chris, 29.12.)

**Nur neue Spiele** (29.12., feste Regel „neue Regeln nur für neue Spiele“): laufende Spiele bleiben unverändert, auch beim Saisonwechsel.

Chris wörtlich: „wir haben keine Überraschung, dass sich Potenzial nochmal nach oben oder nach unten schiebt“.

- **Zwei Werte:** `hiddenPotentialScore` ist die **Schätzung** (Akte, Scouting, KI, Marktwert, Forderung, Prognose). `wahresPotenzial` und `potenzialFall` liest nur die gebuchte Wachstumsrechnung (`wahreSicht` / `mitWahremPotenzial`, `lib/resolve/potenzial-unsicher.ts`; Wächter `tests/potenzial-unsicher-waechter.test.ts`). `frueh` rechnet als Frühblüher, `spaet` als Spätzünder.
- **Stempel** `seasonState.potenzialUnsicher` `{seit, aus?}`: nur neue Spiele ab Start, Laden und Saisonwechsel schalten nie ein. Rückweg `OLY_POTENZIAL_UNSICHER=alt` (ab nächstem Laden; wahre Werte bleiben liegen).
- **Zahlen:** `POTENZIAL_ZAHLEN` (`lib/progression/potenzial-unsicher-modell.ts`). Abweichungen voll bis 21, bis 26 auslaufend; nie unter die heutige Stärke.

| Schätzung | Anteile der Abweichungen (bis 21 Jahre, Klarheit „im Mittel“) |
|---|---|
| ab 70 | 35 % −5..−12, 15 % −12..−20, 10 % −20..−30, sonst wie erwartet oder besser |
| 60 bis 69 | 18 % −5..−12, 7 % −12..−20, 3 % −20..−30, 6 % +10..+15, 2 % +16..+25 |
| unter 60 | 6 % −5..−12, 8 % +10..+15, 3 % +16..+25, 0,5 % +25..+35 |

- Wer in keinen Fall fällt, liegt höchstens 4,5 Punkte unter der Schätzung.
- **Klarheit** je Spieler fest: klar 25 %, normal 50 %, Wundertüte 25 %; sie malnimmt die Irrtümer ab 10 Punkten (0,3 / 0,9 / 1,9). **Mindestbreite der Spanne** auch bei vollem Scouting, mit 18/22/26 Jahren: klar 14/8/7, normal 24/14/7, Wundertüte 36/20/7; enger mit Einsätzen (bis 30 %) und wenn die Schätzung fast erreicht ist (höchstens 10).
- **Je Saisonwechsel** verschiebt sich der wahre Wert (Streuung 1,5 Punkte bis 21, 1,2 bis 24, 0,8 bis 27) aus Leistung gegen die Erwartung, Einsätzen, schwerer Verletzung und Einstellung, ein Viertel Zufall; über alle Spieler auf Mitte 0 gebracht.
- **Weiche Bremse nach oben:** Die jährliche Verschiebung nach oben wirkt bis wahrem Potenzial 40 ganz und läuft bis 72 gegen null; nach unten nie gebremst. Unter Schätzung 55 liegt die Mitte des Normalfalls zusätzlich 2,5 Punkte höher (bis 75 auslaufend). Grund: Vorausrechnung nach 10 Saisons ohne Bremse 96 Spieler über 80 Mio, mit 67 (ohne die Regel 68 bis 81).
- Weil niemand unter seine heutige Stärke fällt, sind Stürze um 20 bis 30 Punkte seltener als gezogen (rund 3 statt 10 % der großen Talente).
- **Die Schätzung holt auf:** je Saison 15 % des Irrtums mit 18, 25 % mit 20, 40 % mit 22, 60 % mit 24, 80 % mit 26, ganz ab 28; wer spielt, wird schneller erkannt (Faktor 0,75 bis 1,25). Irrtümer ab 10 Punkten: mindestens 20 % ohne Einsatz bis 55 % immer dabei.
- **Je Bereich verschieden** (Chris, 29.12.: „das kann ja auch teils nur auf einzelne Potenziale zutreffen also POW SPE MEN SOC, manchmal auch alles ein wenig ... nicht alle attribute gleich betroffen“): je Spieler fest und verdeckt `potenzialVerteilung` (Gewichte je Bereich, Mittel 1): 50 % vor allem ein Bereich, 30 % zwei, 20 % alle ein wenig; in einem Viertel der Ein-/Zwei-Fälle läuft ein Bereich gegen die Richtung. Gilt für Schätz-Decken (Saisonwechsel) und wahre Sicht gleich (`verschiebeNachBereich`); Zahl und Deckensumme bleiben, an 99 oder am heutigen Wert Abgeschnittenes geht auf die anderen Bereiche. Die Anzeige nennt Bereiche nur aus der Bewegung der Schätzung (`potenzialTrend.bereiche`).

## Potenzial und Stärke: eine Skala (02.01.)

**Nur neue Spiele.** Fehler davor: das Potenzial entstand aus den Kernwerten (POW/SPE/MEN/SOC), das Wachstum verglich es mit dem Gesamtwert aus den zwölf Attributen (im Median 18 höher). Rund ein Drittel der Kaderspieler galt als ausgereizt.

- Untergrenze und Startstern des Potenzials kommen aus denselben Attributen wie das Wachstum (`lib/resolve/potenzial-staerke.ts`, `potenzialStaerkeFuer`). Wer Potenzial gegen heutige Stärke rechnet (Forderung, Vertragswert, Scout-Talent), liest dieselbe Funktion.
- Stempel `seasonState.potenzialStaerke`, beim Anlegen gesetzt; laufende Spiele bleiben. Rückweg `OLY_POTENZIAL_STAERKE=alt` (für danach angelegte Spiele).
- Bewusst nicht dabei: kein Mindestfaktor, kein stärkerer Abbau.

## Klassen

Wechsel nur am Saisonwechsel, weltweit etwa gleich besetzt: `klassen-ausgleich.md` (Stempel `klassenAusgleich`).

## Attribute gleich verteilt (29.12.)

Nur neue Spiele: siehe `attribut-verteilung.md`.

## Hinweis „Fast ausgereift“ und gezeigtes Potenzial (29.12.)

- **Gezeigtes Potenzial = heutige Stärke plus die echte Luft** (Potenzialwert minus gewichtete Stärke, wie die Wachstumsbremse rechnet), nicht mehr aus den Obergrenzen der Attribute (`potenzial-anzeige.ts`). Reine Anzeige.
- Der Hinweis (`talent-reife.ts`, Spieler bis 25) erscheint nur, wenn das gezeigte obere Potenzial höchstens 10 über der gezeigten unteren Stärke liegt; unter Scouting-Stufe 2 nie, unter Stufe 4 mit „Vermutlich“.
