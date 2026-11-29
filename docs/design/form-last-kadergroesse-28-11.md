# Form, Last und Kadergröße (28.11.)

Anlass: Chris am 27.11., wörtlich:

1. „ich habe das gefühl dass in meinem team die form größtenteils einfach schlecht war, dass ich dagegen nichts tun kann und mich
   wunder weil wir ja gut performt haben da steige ich also noch nicht so durch wann gute oder wann schlechte form“
2. „ich glaube es liegt an der last, was dafür sorgen würde dass wir mehr spieler benötigen und die 10 die ich aktuell habe deutlich
   zu wenig sind — ich überlege ob wir minimum optimum und maximum spieleranzahl um 2 anheben … oder +4 … Dann bräuchten alle teams
   aber deutlich mehr kohle … am besten mit den 3 versionen messen, aktuell +2 und +4 (sowohl min/opt/max)“

Gemessen wurde nur auf Wegwerf-Kopien unter `/tmp`. Nichts wurde auf den Server zurückgespielt.

## 0. Kurzfassung

- **Chris' Eindruck stimmt, und er liegt nicht an seinem Spiel.** Death Peaches haben in Saison 1 **besser gespielt als erwartet**
  (+13,5 Formpunkte je Spieler aus „Leistung gegen Erwartung“, Liga +2,9) und standen auf Rang 5. Die Form verloren sie an
  **Verletzungen** (−35 je Spieler, Liga −15,5) und an **zu hartem Training** (−6,6, Liga −1,2). Ergebnis: Form Ø 45 (Liga 48),
  am Saisonende 36, an 37 % der Spieltage ▼ (Liga 30 %).
- **Zwei Fehler in der Form-Fortschreibung**, beide behoben als **Form-Regel v2** mit Stempel und Rückweg (Abschnitt 3):
  1. **Regression zur Mitte:** Starke Spieler bekamen systematisch schlechte Form, schwache gute, auch wenn beide genau wie üblich
     spielten (Form-Ziel oberstes Erwartungs-Fünftel 41, unterstes 62).
  2. **Verletzung je Spieltag:** −10 an jedem Spieltag mit Status „verletzt“ **oder „in Erholung“**, also rund −30 je Verletzung,
     obwohl die Sperre nur einen Spieltag dauert.
- **Ein Anzeige-Fehler:** der Formabzug durch Trainings-Überlastung stand in der Erklärung als „Leistung gegen Erwartung“ bzw.
  „Zug zur Mitte“. Behoben (eigener Anteil „Training zu hart“).
- **Kadergröße wirkt stark – je Team:** im Live-Stand hatten Teams mit 9 Spielern Form Ø 31 und 14,5 Verletzungsfälle, Teams mit
  13–14 Spielern Form Ø 53 und 2,6 Fälle. **Chris kann schon heute auf 12 bis 14 aufstocken** (Maximum 14); ein 10er-Kader liegt
  im Live-Stand und in den Läufen bei Form 44 bis 48 und 3 bis 8 Verletzungsfällen, 12 bis 14 Spieler bei 49 bis 53 und 1 bis 5.
- **Min/Opt/Max um +2 oder +4 verschieben (Simulation, 32 KI-Teams, eine Saison, zwei Saaten):** die Besetzung wird deutlich besser
  (große Spieltage voll 66 % → 79 % bzw. 99 %), Einsätze je Spieler sinken (−8 % bzw. −18 %), aber Form im Liga-Mittel (+0,1 bis
  +0,9) und Verletzungen (Saaten widersprechen sich) ändern sich kaum, weil die KI die neuen Plätze nur halb füllt: mit +2 bleiben 10
  bis 12 Teams am neuen Minimum, mit +4 14, selbst mit +70 C Zusatzgeld 16. Geld: **+15 C (+2) bzw. +11 C (+4) je Team** halten die
  Kasse beim heutigen KI-Verhalten auf dem Stand von heute; sollen die Teams wirklich bis zum Opt kaufen, **≈ 35 bzw. 65–70 C je Team**
  in Saison 1 (Chris' Schätzung 4 × 15 passt), danach +10 bzw. +20 C Gehalt je Saison, die der Sponsor-Topf zum großen Teil mitträgt.
- **Was die App zeigt:** die Form-Bewegung eines Spieltags (Bauchbinde, „Warum“-Block, Form-Kurve), aber keine Saison-Bilanz und
  keinen Hinweis, was man tun kann. Vorschlag als Skizze: `public/mockups/form-bilanz-28-11.html` (noch nicht gebaut).

## 1. Daten und Methode (Teil A)

- **Abbild:** `live-save` vom 27.11., 09:30 (Commit `1b2bedfa1` im Reflog), Spielstand `new-game-1795114260527-nzr0z9`, Saison 1
  nach Spieltag 20, also **vor** dem Saisonwechsel, der den Form-Verlauf leert. Das aktuelle Abbild (29.11.) steht schon in Saison 2,
  Spieltag 2; dort ist der Verlauf von Saison 1 gelöscht.
- **Chris' Team:** Death Peaches (`D-P`, `humanControlled`), 10 Spieler, Rang 5 von 32. `ownerId` ist im Abbild an keinem Team gesetzt;
  `humanControlled` ist das einzige menschliche Team.
- **Zerlegung:** `scripts/miss-form-ursachen-am-abbild.ts` zerlegt jeden Schritt im gespeicherten Verlauf
  (`playerFormState[].verlauf`) genau so, wie `advancePlayerFormDetail` rechnet. Das Residuum wird aus den gebuchten Leistungszeilen
  neu gerechnet (dieselbe Funktion `buildMatchdayLeistungDetails`). Die Zerlegung trifft den gespeicherten Wert im Mittel auf
  **0,06 Formpunkte**.

So entsteht Form heute (v1, `lib/morale/form-moral-modifikator.ts`):

| Schritt | Wirkung |
|---|---|
| Einsatz | Form wandert 30 % Richtung Ziel; Ziel = 50 + 50 × (Leistungs-Perzentil − Erwartungs-Perzentil) / 0,22, begrenzt 0..100 |
| Erschöpfung über 60 | drückt das Ziel, bis −15 bei 100 |
| kein Einsatz | 15 % zurück zur Mitte (50) |
| Status ungleich „gesund“ | −10 (an jedem solchen Spieltag) |
| Training mittel/hart bei Gesamtbelastung ≥ 50 | −1 bis −3 nach dem Schritt (Regel E) |
| Saisonwechsel | Form zurück auf 50, Verlauf leer |

Moral fließt **nicht** in die Form ein (sie wirkt getrennt auf die Eignung). Die Form wirkt mit höchstens ±2 % auf die Eignung.

### 1.1 Team-Zerlegung Saison 1 (Formpunkte je Spieler, Summe über 20 Spieltage)

| Ursache | Death Peaches | KI-Liga (31 Teams) |
|---|---:|---:|
| Leistung gegen Erwartung | **+13,5** | +2,9 |
| Zug zur Mitte (Einsatz) | +6,4 | +9,4 |
| Ruhe (kein Einsatz) | +8,8 | +1,7 |
| Erschöpfung über 60 | −1,0 | −1,5 |
| **Verletzung (−10 je Spieltag)** | **−35,0** | −15,5 |
| **Training zu hart** | **−6,6** | −1,2 |
| Form Ø Saison / am Ende | 45,3 / 36,3 | 47,7 / – |
| Spieltage mit ▼ (Form ≤ 42,5) | 37 % | 30 % |
| Einsätze je Spieler (von 20) | 15,4 | 13,6 |
| Verletzungsfälle / verletzte Spieltage | 12 / 35 | 5,4 / 16,1 |

### 1.2 Die Spieler von Death Peaches

| Spieler | Training | Einsätze | verletzt (Spieltage) | Form Ø | Ende | Leistung | Verletzung | Training |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Maru | hart | 15 | 6 | 36,6 | 3,3 | −16 | −60 | −19 |
| Zynara | hart | 14 | 8 | 32,8 | 14,8 | −13 | −80 | −12 |
| Lilithara | leicht | 16 | 4 | 42,9 | 9,3 | −23 | −40 | −3 |
| Amarie | leicht | 15 | 5 | 43,6 | 19,2 | +13 | −50 | −6 |
| Zyra | hart | 15 | 3 | 38,5 | 50,0 | −4 | −30 | −15 |
| Aeon Flux | leicht | 15 | 0 | 47,7 | 37,0 | −11 | 0 | −5 |
| Brightpaw | leicht | 17 | 3 | 55,4 | 37,1 | +52 | −30 | 0 |
| Queen Loriana | leicht | 17 | 3 | 44,4 | 63,8 | +18 | −30 | 0 |
| Emilia | leicht | 15 | 3 | 49,0 | 66,9 | +41 | −30 | 0 |
| Conan | leicht | 15 | 0 | 62,2 | 61,3 | +78 | 0 | −6 |

Trainingsstufe = Stand am Saisonende. Die drei Spieler auf „hart“ tragen fast den ganzen Trainings-Abzug des Teams.

### 1.3 Ist Chris' Form systematisch schlechter als die der KI?

Ja, aber nicht wegen seiner Aufstellungen oder Leistungen. Im Ligavergleich bestimmen zwei Dinge die Form:

**Kadergröße und Einsätze.** Korrelation Form-Mittel ~ Einsätze je Spieler: −0,48. Nach Kadergröße am Saisonende (alle 32 Teams):

| Kader | Teams | Einsätze je Spieler | Form Ø | ▼-Anteil | Verletzungsfälle | Spieltage voll besetzt | große Spieltage (10–12 Plätze) voll |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 9 | 4 | 16,4 | 30,9 | 69 % | 14,5 | 73 % | 0 von 4 |
| 10 | 4 (D-P) | 15,4 | 44,4 | 40 % | 7,8 | 81 % | 0–1 von 4 |
| 11–12 | 13 | 14,0 | 49,1 | 27 % | 4,6 | 96 % | 2–4 von 4 |
| 13–14 | 11 | 11,6 | 53,2 | 17 % | 2,6 | 100 % | 4 von 4 |

**Eignung (der Fehler aus Abschnitt 2.1).** Korrelation Form-Mittel ~ Erwartungs-Perzentil: −0,54. Wer stark ist, hat schlechtere
Form. Bei D-P (mittlere Erwartung 55) hebt sich das teilweise auf; bei Zynara (69) und Queen Loriana (76) nicht.

## 2. Befund

### 2.1 Fehler 1: Regression zur Mitte

Das Residuum ist „Leistungs-Perzentil minus Erwartungs-Perzentil“. Beide liegen in 0..1, und das Ergebnis eines Spiels folgt der
Eignung nie ganz (rho je Spiel 0,75 bis 0,9). Deshalb landet ein Starker im Mittel **unter** seinem Erwartungs-Perzentil, ein
Schwacher darüber, auch wenn beide genau so spielen wie Spieler ihrer Stärke üblicherweise. Gemessen über alle 5036 Einsätze der
Saison:

| Erwartungs-Fünftel | Residuum Ø (v1) | Form-Ziel Ø (v1) | Form-Ziel Ø (v2) |
|---|---:|---:|---:|
| 0–20 % | +0,06 | 61,7 | 49,0 |
| 20–40 % | +0,07 | 61,0 | 50,8 |
| 40–60 % | 0,00 | 51,5 | 50,4 |
| 60–80 % | −0,06 | 43,0 | 49,4 |
| 80–100 % | −0,07 | 41,3 | 51,1 |

Die Design-Annahme aus `form-moral-17-11.md` (Abschnitt 2) war ein Residuum mit Mittel 0 für jeden Spieler; die Simulation
damals (`scripts/simuliere-form-verteilung.ts`) zog es deshalb für alle aus derselben Verteilung und konnte den Fehler nicht sehen.
Das widerspricht auch der Matrix-Regel („wenn ich einen Spieler mit einer Stat von 80 reinschicke, erwarte ich auch, dass da einer
der Top-Leute ist“): die Form bestrafte genau diese Spieler.

### 2.2 Fehler 2: Verletzung kostet dreimal

`advancePlayerFormState` zieht −10 ab, wenn `injuryStatus !== "healthy"`. Eine Verletzung dauert einen gesperrten Spieltag
(`INJURY_UNAVAILABLE_MATCHDAYS = 1`) und danach einen Spieltag „recovering“ (`INJURY_RECOVERING_MATCHDAYS = 1`), an dem der Spieler
**wieder spielen darf**. Die Form verliert am Verletzungstag, am Sperrtag und am Erholungstag je 10 Punkte: rund **−30 je
Verletzung** (D-P: 12 Fälle, 35 Spieltage mit Abzug). Von 50 fällt die Form damit auf etwa 20 (▼▼) und braucht danach fünf bis
sechs Einsätze zurück. Die Verletzung selbst ist schon Strafe genug (nicht einsetzbar, 50 % in der Verletzungs-Disziplin, Chris
18.11.); das war als einmaliger Abzug gedacht („verletzt: −10“, `form-moral-17-11.md` Abschnitt 2, Punkt 3).

### 2.3 Anzeige-Fehler: Training zu hart wurde als Leistung erklärt

Die Trainings-Überlastung (Regel E, `ueberlastungsAbzuegeFuerSpieltag`) wird nach dem Schritt abgezogen und steht im Verlauf als
`u`. Die Erklärung nach dem Spieltag (`zerlegeFormAenderung`, `formBegruendung`) kannte das Feld nicht: der Abzug landete im Anteil
„Leistung gegen Erwartung“ bzw. „Zug zur Mitte“. Für Chris sah das so aus, als hätten Maru und Zynara schlecht gespielt.

### 2.4 Plausibel, nur nicht erklärt

- **Last drückt die Form**, Erfolg hebt sie nicht im Mittel: das Residuum ist ligaweit null (Form misst Leistung gegen Erwartung,
  nicht Siege), alle anderen Bausteine ziehen nur nach unten. Ein Team, das gewinnt, weil es stark ist, bekommt dafür keine Form.
  Das ist so gewollt („Form = Leistung über Erwartung“), muss aber erklärt werden.
- **Kleiner Kader → mehr Einsätze → mehr Erschöpfung → mehr Verletzungen → schlechtere Form.** Das ist der Hebel, den Chris vermutet
  hat, und er ist echt (Tabelle 1.3).
- **Training „hart“** kostet bei hoher Belastung Form. Gewollt (Regel E), war aber unsichtbar (2.3).

## 3. Behebung: Form-Regel v2

`lib/resolve/form-regel.ts`, Stempel `seasonState.formRegel = { seasonId, regel: "v1" | "v2" }`.

- **Regressions-Korrektur** (`korrigierteAbstaende` in `lib/morale/form-moral-modifikator.ts`): je Disziplin und Spieltag wird die
  Leistung mit der Leistung verglichen, die bei dieser Erwartung üblich ist (Regressionsgerade der Leistungs- auf die
  Erwartungs-Perzentile), und der Abstand auf der Form-Skala unter Nachbarn gleicher Erwartung zentriert (Fenster ±max(3, n/10)).
  Der zweite Schritt ist nötig, weil die Streuung am Rand schief ist: nur mit der Geraden lag das Ziel im untersten Fünftel bei 46,
  im obersten bei 56. Mit beiden Schritten überall 49 bis 51 (Tabelle 2.1). Die Anzeige zeigt als „erwartete“ Leistung genau
  Leistung minus Abstand, Anzeige und Formbewegung passen also zusammen.
- **Verletzung einmal:** −10 nur am ersten gesperrten Spieltag einer Verletzung; gesperrte Folgetage laufen wie Ruhetage und tragen
  im Verlauf die Marke `w: 1`, „recovering“ zählt nicht als verletzt. Die Erklärung sagt an diesen Tagen „Verletzt und gesperrt:
  kein Einsatz, die Form nähert sich der Mitte“.
- **Wann:** neues Spiel ab Saison 1 (`stempleFormRegelBeimAnlegen`), laufender Spielstand ab dem nächsten Saisonwechsel
  (`preseason-workflow-service.ts`); die Lade-Migration (`stempleFormRegelNachLaden`) schreibt für die laufende Saison „v1“ fest.
  Gebuchte Form wird nie umgebucht.
- **Rückweg:** `OLY_FORM_REGEL=aus` (neue Saisons wieder v1), Notbremse `OLY_FORM_REGEL=aus-sofort` (ab dem nächsten Spieltag v1).
  Nur Server, kein `NEXT_PUBLIC`: die Fortschreibung läuft nur beim Spieltagsabschluss auf dem Server.
- **Wertung:** die Engine ist nicht angefasst, der Fingerabdruck bleibt (Abschnitt 8). Form wirkt weiter mit höchstens ±2 % auf die
  Eignung; v2 verschiebt nur, **wer** gute Form hat (nicht mehr bevorzugt die Schwachen). rho gegen die reine Eignung kann dadurch nur
  steigen; nachgemessen ist das nicht (Form ist On-top-Effekt und zählt laut Chris 22.11. nicht gegen die Schranke).
- **Tests:** `tests/form-regel-v2.test.ts` (Stempel, Regression an synthetischen Spieltagen, Verletzung einmal, Rückweg ohne Stempel
  Zeichen für Zeichen wie vorher, Trainings-Anteil in der Erklärung).

### 3.1 v1 gegen v2 am selben Saisonverlauf

`scripts/miss-form-regel-v2-am-abbild.ts` spielt Saison 1 nach: dieselben Leistungszeilen, Einsätze, Verletzungstage, Bremsen und
Überlastungen, einmal mit v1 (trifft den gespeicherten Verlauf auf 0,02 Punkte) und einmal mit v2. Die Wirkung auf die Wertung
(höchstens ±2 % Eignung) ist dabei nicht nachgerechnet.

| | v1 (heute) | nur Regression | nur Verletzung | **v2** |
|---|---:|---:|---:|---:|
| Liga Form Ø | 48,6 | 47,4 | 50,0 | **48,9** |
| Liga ▼-Anteil | 28 % | 30 % | 26 % | **28 %** |
| Death Peaches Form Ø / Ende | 45,3 / 36,4 | 45,3 / 36,6 | 48,6 / 43,8 | **48,6 / 43,8** |
| Death Peaches ▼-Anteil | 37 % | 36 % | 28 % | **30 %** |
| Stars (oberstes Erwartungs-Fünftel) Form Ø | 32,9 | 38,9 | 36,3 | **42,5** |
| Schwächste (unterstes Fünftel) Form Ø | 49,3 | 43,3 | 51,1 | **45,1** |
| Korrelation Form ~ Erwartung | −0,54 | −0,26 | −0,55 | **−0,21** |
| Korrelation Form ~ Einsätze | −0,48 | −0,48 | −0,47 | **−0,46** |

Lesart: Je Einsatz ist das Ziel unter v2 für alle Stärken gleich (Tabelle 2.1). Dass Stars über die Saison trotzdem etwas tiefer
liegen (42,5), kommt aus der Last: sie spielen öfter, sind erschöpfter und verletzen sich öfter. Das ist der gewollte Teil.

### 3.2 Laufender Spielstand (nur aufgelistet, nicht umgebucht)

Der Live-Spielstand steht in Saison 2, Spieltag 2. Beim Saisonwechsel wurde die Form aller Spieler auf 50 gesetzt, die Folgen
der beiden Fehler aus Saison 1 sind also schon weg. Saison 2 rechnet per Lade-Migration mit v1 zu Ende, v2 gilt ab Saison 3. Am
stärksten betroffen waren in Saison 1 bei Death Peaches: Zynara (−80 durch Verletzung, 8 Spieltage), Maru (−60, 6), Amarie (−50, 5),
Lilithara (−40, 4); durch die Regression Zynara, Queen Loriana und Brightpaw (Erwartung 67 bis 76).

## 4. Erklärung für den Spieler

**Was die App heute zeigt:** die Bewegung eines Spieltags. Bauchbinde und „Form-Meldungen“ nach dem Spieltag
(`app/foundation/nach-dem-spieltag/`, Anteile „Leistung gegen Erwartung“, „Erschöpfung“, „Verletzt“, „Zug zur Mitte“), den
„Warum“-Block im Reiter „Form & Moral“ der Einsatzliste (letzte drei Einsätze Erwartung → Leistung, Erschöpfungs-Bremse) und die
Form-Kurve im Spielerprofil.

**Was fehlt:**

1. eine **Saison-Bilanz**: woher die Form des Teams kommt (Leistung, Verletzungen, Training, Erschöpfung) und wie das gegen die Liga
   steht;
2. **was man tun kann**: Rotation, Trainingsstufe, Kadertiefe, mit den Zahlen des eigenen Teams;
3. der Trainings-Abzug (jetzt als Anteil „Training zu hart“ in der Erklärung, Abschnitt 2.3).

**Vorschlag (Skizze, noch nicht gebaut):** `public/mockups/form-bilanz-28-11.html`, Stil der Mockups vom 17.11. Links „Woher die
Form kommt“ (Ursachen-Balken mit Liga-Strich, ein Satz Klartext, die fünf Regeln), Mitte die Spieler mit Trainingsstufe, Einsätzen,
Verletzungstagen, Form-Kurve über 20 Spieltage (rot = verletzt, gelb = Training zu hart) und Hauptgrund, rechts „Was hilft“ für den
gewählten Spieler (Verletzung, Training, Rotation) und das Team (Kadertiefe-Tabelle, v2-Vergleich). Alle Zahlen sind echt (D-P,
Saison 1). Ort in der App: als Reiter „Form-Bilanz“ neben „Form & Moral“ in der Einsatzliste oder auf der Training-Seite; das soll
Chris entscheiden. **Eine Sichtprüfung im Browser fehlt noch:** in dieser Runde lief kein Chromium (Auftrag: andere Agenten
rechnen parallel, höchstens ein Browser auf dem Rechner). Geprüft ist nur, dass das Skript der Seite fehlerfrei rendert (Node mit
nachgebildetem DOM). Vor dem Zeigen: Aufnahme bei 2560×1440 und 1920×1080 und Korrekturschleife.

## 5. Teil B: Kadergröße heute / +2 / +4

### 5.1 Wo die Größen heute stehen

| Größe | Wert | Stelle |
|---|---:|---|
| Minimum (= Pflichtkader, quotenfrei) | 8 | `FIXED_ROSTER_MIN` (`lib/foundation/roster-limits.ts`), `ROSTER_MIN` (`lib/ai/organic-squad/types.ts`), `VORSTAND_PFLICHT_KADER` (`lib/finance/vorstand-budgetfreigabe.ts`), `LIGA_DRAFT_MIN_KADER` (`lib/draft/liga-draft-modell.ts`); nicht verschoben: `KASSENSTURZ_NOTVERKAUF_KADER_MIN` (`lib/ai/ki-kassensturz.ts`, Notverkauf nur bei Kasse im Minus, kam in keinem Lauf vor) |
| Optimum (Soll) | je Team 9–14, Ø 12,1 | `playerOpt` der Team-Matrix (`data/source/team-identities.json`, bei jedem Laden neu gelesen), GM-Verschiebung `clampPlayerOpt` 8..14 (`lib/foundation/team-general-managers.ts`), Saison 1: Opt + 1 bis 3 Puffer (`deriveSeason1TargetRosterSize`) |
| Maximum | 14 | `DEFAULT_ROSTER_MAX`, `ROSTER_MAX`, Draft `LIGA_DRAFT_MAX_PICKS_JE_TEAM` = 14 (Runden `LIGA_DRAFT_MAX_RUNDEN` = 16) |
| Rückfälle in Anzeigen | 8 / 14 | `?? 8` / `?? 14` in `TransfermarktModern.tsx`, `contract-negotiation-preview.ts`, `ai-manager-doctrine-service.ts` (nur, wenn ein Wert fehlt) |

Plätze je Spieltag (zwei Disziplinen): 4 bis 12, im Mittel 8; in Saison 1 des Live-Stands hatten 4 von 20 Spieltagen 10 bis 12 Plätze.

### 5.2 Mess-Schalter und Methode

- **Schalter nur für Messläufe:** `OLY_MESS_KADER_PLUS=0|2|4` (`lib/foundation/kader-mess-verschiebung.ts`) verschiebt alle Konstanten
  aus 5.1 und das Team-Opt der Matrix (`verschiebeIdentitaetsOpt`) um dieselbe Zahl. Ohne Variable (Standard, Browser, Server) ist die
  Verschiebung 0 und alles rechnet wie vorher (`tests/kader-mess-verschiebung.test.ts`). Keine Spielregel, kein Stempel.
- **Zwei Funde beim Aufsetzen, die man für einen echten Umbau kennen muss:** (1) Der Liga-Draft hatte eine eigene Grenze von 14 Picks je
  Team (`LIGA_DRAFT_MAX_PICKS_JE_TEAM`), unabhängig vom Kader-Maximum; der erste +2-Lauf lief deshalb in die alte Grenze. (2) Das
  Team-Opt im Spielstand wird beim Laden aus der Team-Matrix überschrieben (`buildResolvedTeamIdentities`); eine Verschiebung im
  Spielstand allein wirkt nicht. Beides ist jetzt im Mess-Schalter enthalten; die Läufe unten sind mit beiden Korrekturen gerechnet.
- **Lauf:** eine gemeinsame Anlage (`applyNewGameSetup`, Battle, 2×16, **32 KI-Teams von Anfang an**, alle mit Sponsor), je Variante
  eine Kopie: Liga-Draft im Einzelschritt (derselbe KI-Weg wie in der App), 20 Spieltage mit dem Node-Arena-Runner (`--arena-modus
  quick-sim`, kein Chromium), Saisonabschluss und Saisonende-Kette. Saat A rechnet mit Form-Regel v1 (Anlage vor dem neuen Stempel),
  Saat B mit v2. `scripts/miss-teamfinanzen-saison.ts
  --kader-messung`, Auswertung `scripts/auswerte-form-last-kadergroesse.ts`, Kennzahlen `scripts/lib/form-last-kennzahlen.ts`.
- **Kontrolle:** die Variante „heute“ trifft den Live-Stand gut (Form Ø 48,7 gegen 48,6, ▼-Anteil 27 % gegen 28 %, Kader Ø 11,3 gegen
  11,8). Eine Saison, eine Saat: Unterschiede unter etwa 1 Formpunkt bzw. 1 Verletzungsfall je Team sind Rauschen.

### 5.3 Ergebnis

Eine Saison, 32 KI-Teams, gleiche Anlage (Saat A). „Geld“ = Startbudget und Kasse jedes Teams vor dem Draft angehoben.

| Kennzahl | heute | +2 | +4 | +2 mit +35 C | +4 mit +70 C |
|---|---:|---:|---:|---:|---:|
| Min / Opt (Ø) / Max | 8 / 12,1 / 14 | 10 / 14,1 / 16 | 12 / 16,1 / 18 | 10 / 14,1 / 16 | 12 / 16,1 / 18 |
| Kader nach dem Draft Ø (min–max) | 11,3 (8–14) | 12,7 (10–16) | 14,0 (12–18) | 12,6 (10–16) | 14,2 (12–18) |
| Teams nach dem Draft auf dem Minimum | 5 | 12 | 14 | 13 | 16 |
| **Form Ø Saison** | 48,7 | 49,3 | 49,4 | 49,6 | 49,6 |
| Form am Saisonende | 48,3 | 48,9 | 49,2 | 48,8 | 49,6 |
| Form p10 / Median / p90 | 30,9 / 50,0 / 64,9 | 32,6 / 50,2 / 63,9 | 34,1 / 50,0 / 63,7 | 37,7 / 50,0 / 61,0 | 34,4 / 50,4 / 63,6 |
| **Spieler-Spieltage in schlechter Form (▼)** | 27 % | 24 % | 23 % | 18 % | 23 % |
| **Verletzungsfälle je Team** | 4,5 | 2,7 | 2,9 | 0,8 | 2,6 |
| verletzte Spieler-Spieltage je Team | 12,9 | 8,1 | 8,3 | 1,7 | 7,3 |
| **Einsätze je Spieler und Spieltag** | 0,71 | 0,65 | 0,58 | 0,70 | 0,58 |
| Erschöpfung Ø (Kader, je Spieltag) | 22,7 | 18,8 | 15,6 | 20,4 | 15,8 |
| Erschöpfungs-Bremsen / Trainings-Überlastungen je Team | 6,2 / 5,1 | 3,4 / 4,5 | 2,3 / 4,4 | 1,2 / 1,9 | 3,4 / 5,4 |
| **Spieltage voll besetzt** | 87 % | 95 % | 100 % | 91 % | 99 % |
| **große Spieltage (10–12 Plätze) voll** | 66 % | 79 % | 99 % | 78 % | 98 % |
| fehlende Plätze je Team und Saison | 5,1 | 1,7 | 0,1 | 1,0 | 0,1 |
| Gehalt je Team (C je Saison) | 57,4 | 61,0 | 65,1 | 63,9 | 70,9 |
| Σ Ablösen im Draft (C) | 5.325 | 5.542 | 5.829 | 6.080 | 6.902 |
| Sponsor-Topf der Liga (C), davon Kader-Ersatz | 2.285 (1.183) | 2.443 (1.220) | 2.587 (1.268) | 2.616 (1.311) | 2.755 (1.451) |
| **Kasse am Saisonende je Team (C)** | 100,2 | 85,7 | 89,7 | 88,4 | 124,6 |
| Teams mit Kasse unter 0 / Schulden | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Liga-Wert (Σ Kasse + Σ Marktwert, C) | 10.163 | 9.917 | 10.331 | 10.541 | 12.521 |
| **Kaderstärke Ø (beste 6)** | 46,2 | 46,1 | 46,0 | 46,7 | 48,6 |

Nach Kadergröße innerhalb der Läufe (Saat A) zeigt sich dasselbe Bild wie im Live-Stand (Tabelle 1.3): heute haben die 5 Teams mit 8
Spielern Form Ø 36,6, ▼ an 57 % der Spieltage, 8,2 Verletzungsfälle und kein einziger großer Spieltag voll; die 7 Teams mit 14 Spielern
52,7 / 17 % / 2,7 / alle voll. Unter +4 ist das schwächste Team (12 Spieler) bei Form 47,1, ▼ 31 %, 3,9 Fällen und 97 % der großen
Spieltage voll.

**Zweite Saat (B), mit Form-Regel v2.** Eine zweite Anlage (andere Spielstand-Id, damit andere Würfe) bekam beim Anlegen schon den
neuen Stempel, rechnet also mit **Form-Regel v2**. Verglichen werden deshalb nur heute-B gegen +2-B; der +2-B-Lauf brach im
Saisonabschluss ab (Platte voll, `ENOSPC`), seine Form-, Last- und Besetzungszahlen (vor dem Abschluss erhoben) gelten, die
Kasse am Saisonende fehlt.

| Kennzahl (Saat B, v2) | heute | +2 |
|---|---:|---:|
| Kader nach dem Draft Ø / Teams auf dem Minimum | 11,7 / 4 | 12,9 / 10 |
| Form Ø Saison / am Ende | 49,3 / 49,0 | 49,4 / 49,4 |
| Form p10 / ▼-Anteil | 34,8 / 23 % | 34,4 / 24 % |
| Verletzungsfälle je Team | 2,6 | 3,4 |
| Einsätze je Spieler und Spieltag | 0,68 | 0,63 |
| Erschöpfung Ø | 18,8 | 18,0 |
| Spieltage voll / große Spieltage voll | 90 % / 69 % | 93 % / 78 % |

Innerhalb von Saat B wieder klar nach Kadergröße: heute 8 Spieler Form 42,5 / 4,5 Fälle, 14 Spieler 52,1 / 1,0; unter +2 die zehn
Teams am Minimum 44,8 / 6,1, die 16er 52,0 / 0,7.

**Lesart.**

1. **Was sich in beiden Saaten bewegt:** Einsätze je Spieler (−7 bis −8 % bei +2, −18 % bei +4), Erschöpfung (−4 bis −17 % bei +2,
   −31 % bei +4) und vor allem die **Besetzung**: große Spieltage voll 66 → 79 % bzw. 69 → 78 % (+2), 99 % (+4). Erst +4 besetzt
   praktisch jede 12er-Kombination.
2. **Verletzungen im Liga-Mittel: über eine Saison nicht belastbar.** Saat A: 4,5 → 2,7 (+2), Saat B: 2,6 → 3,4. Schon „heute“ liegt
   zwischen den Saaten 2,6 bis 4,5. Belastbar ist der Querschnitt in jedem Lauf (große Kader, wenige Verletzungen), nicht die
   Verschiebung der ganzen Liga, weil gerade die knappen Teams am neuen Minimum hängen bleiben (Punkt 4).
3. **Die Form im Liga-Mittel bewegt sich kaum** (A: 48,7 → 49,3 / 49,4; B: 49,3 → 49,4): das Residuum ist ligaweit null, die Form
   misst Leistung gegen Erwartung, nicht Kadertiefe. Größere Kader ändern nur den **schlechten Rand** (A: ▼ 27 → 24 / 23 %, p10
   31 → 33 / 34), unter v2 fast gar nicht mehr (B: 23 → 24 %), weil v2 die Verletzungen nicht mehr dreifach in die Form bucht.
4. **Die Kaderstärke (beste 6) steigt nicht:** ohne Zusatzgeld kaufen die Teams die zusätzlichen Plätze billig (Füller); die besten
   sechs bleiben dieselben. Nur +70 C heben sie (46,2 → 48,6), weil dann auch bessere Spieler bezahlbar sind.
5. **Die KI nutzt die neuen Größen nur halb.** Mit +2 stehen nach dem Draft 12 Teams auf dem Minimum (10), mit +4 14 Teams (12),
   selbst mit +70 C noch 16 Teams, und das bei 40 bis 220 C Kasse. Grund im Draft-Protokoll: `kaderplan:unter_opt_rahmen_erschoepft
   (nur 12 von 15: Rahmen erschoepft …)`. Der Kauf-Rahmen der KI (`kaderplanRahmen` in `lib/ai/organic-squad/draft-builder.ts`:
   Kasse/Topf minus Reserve für die übrigen geplanten Plätze und Kaderpflicht-Grenze `kaufRahmen`) wächst mit dem Opt, die Kasse
   nicht. Auch heute stehen 4 bis 5 Teams auf 8 und haben dort Form 37 bis 43 und keinen großen Spieltag voll. Vor einer echten
   Umstellung muss das geprüft werden, sonst bleibt die Hälfte der Liga auf dem neuen Minimum.
6. **Für ein menschliches Team, das seine Plätze wirklich füllt**, gilt der Querschnitt: von 10 auf 12 bis 14 Spieler heißt in allen
   Läufen und im Live-Stand Form Ø von 44 bis 48 auf 49 bis 53, Verletzungsfälle von 3 bis 8 auf 1 bis 5 und alle großen Spieltage
   voll.
   **Das geht schon heute** (Maximum 14), dafür braucht es keine Regeländerung.

### 5.4 Wie viel Geld

**Gemessen (Saison 1, je Team):**

| | +2 | +4 | +2 mit +35 C | +4 mit +70 C |
|---|---:|---:|---:|---:|
| Mehr Gehalt je Saison | +3,6 | +7,8 | +6,5 | +13,5 |
| Mehr Ablösen im Draft | +6,8 | +15,8 | +23,6 | +49,3 |
| Mehr Sponsorgeld (Topf folgt den Liga-Kosten) | +4,1 | +7,8 | +9,4 | +13,8 |
| Kasse am Saisonende gegen heute | −14,5 | −10,5 | −11,8 (trotz +35) | **+24,4** |
| **Zusatzgeld für gleiche Kasse wie heute** | **≈ 15** | **≈ 11** | ≈ 47 | **≈ 46** |

- **Mit dem heutigen KI-Verhalten** (Auffüllen bis zum Minimum mit billigen Spielern) reichen schon **15 C (+2) bzw. 11 C (+4) mehr
  Startbudget je Team**, damit die Kasse am Saisonende so steht wie heute; kein Team ging ins Minus, keines brauchte einen Kredit. Der
  Sponsor-Topf wächst von selbst mit (Betriebsteil enthält die Gehälter, Kader-Ersatz den Kaderwert): +158 C (+2) bzw. +302 C (+4)
  für die Liga.
- **Wenn die Teams ihr neues Opt wirklich füllen sollen**, kostet jeder zusätzliche Platz im Draft etwa 13 C Ablöse (Median der
  Runden 10 bis 14) und rund 5 C Gehalt je Saison. Das passt zu Chris' Schätzung (4 × 15 = 60): **+2 ≈ 35 C, +4 ≈ 65 bis 70 C je
  Team** in Saison 1 (Startbudget heute Ø 247 C, also +14 % bzw. +28 %), danach **+10 bzw. +20 C Gehalt je Saison**; davon trägt der
  Sponsor-Topf einen großen Teil selbst (in Saison 1 stieg das gebuchte Sponsorgeld etwa so stark wie die Gehälter). Gemessen: +70 C bei +4 überdecken die Kosten der tatsächlich gekauften Spieler um 24 C;
  für gleiche Kasse wie heute genügen dort **≈ 46 C**. Mit +35 C bei +2 blieb die Kasse 12 C unter heute, also **≈ 47 C**.
- Ab Saison 2 ist das nicht gemessen (eine Saison je Lauf). Die Rücklage richtet sich dann nach dem Gehalt des Kaders auf Soll-Größe
  (`berechneKiRuecklage`); ein größeres Soll hebt sie mit.

## 6. Empfehlung

1. **Zuerst die Form-Regel v2** (Abschnitt 3): sie behebt die zwei Fehler, die Chris' Eindruck erklären (Verletzung dreimal, Stars mit
   schlechter Form), kostet kein Geld und greift ab dem nächsten Saisonwechsel. Danach die **Form-Bilanz** nach Mockup bauen, damit man
   sieht, woher die Form kommt und was hilft.
2. **Für Chris jetzt, ohne Regeländerung:** 2 bis 4 günstige Spieler nachkaufen (um 13 C Ablöse, 5 C Gehalt je Saison; Maximum ist
   heute 14), die drei Spieler auf „hart“ (Maru, Zynara, Zyra) auf „leicht“ stellen, solange ihre Erschöpfung über 50 liegt (Saison
   1: −46 Formpunkte nur dadurch), und an 10- bis 12-Platz-Spieltagen rotieren. Das ist der Hebel mit dem klarsten Effekt (5.3
   Punkt 6).
3. **Min/Opt/Max verschieben lohnt sich erst zusammen mit der KI.** Ohne Änderung am KI-Kaderplan bleibt bei +2 und +4 die Hälfte der
   Liga am neuen Minimum; Form und Verletzungen der Liga ändern sich dann im Rahmen des Rauschens, nur die Besetzung wird besser.
   Billigster nächster Schritt mit sichtbarer Wirkung: **die KI bis zum heutigen Opt auffüllen lassen** (heute stehen 4 bis 5 Teams
   auf 8 Spielern, Form 37 bis 43, kein großer Spieltag voll).
4. **Wenn verschoben wird: +2 (Min 10, Opt +2, Max 16)** mit **+15 C Startbudget je Team** (kassenneutral beim heutigen KI-Verhalten,
   kein Team im Minus) bzw. **+35 C**, wenn die KI bis zum neuen Opt kauft. **+4 nur, wenn die 12er-Spieltage immer voll sein sollen**
   (99 % statt 66 %); dann **+45 bis +70 C je Team** in Saison 1 und +20 C Gehalt je Saison danach.
5. **Umsetzung als Stempel**, nicht als Variable: Kadergrenzen gehören dann in den Spielstand (neues Spiel ab Saison 1, laufender
   Spielstand ab dem nächsten Saisonwechsel), weil Kader, Draft (eigene 14er-Grenze!), Vorstand, Rücklage und Team-Matrix dieselbe Zahl
   sehen müssen. Der Mess-Schalter `OLY_MESS_KADER_PLUS` ist dafür nicht gedacht. Vor einer Entscheidung lohnt eine Messung über zwei
   Saisons (Rücklage nach Gehaltskosten ab Saison 2) und mehr als zwei Saaten.

## 7. Offene Fragen an Chris

1. **Form-Regel v2 freigeben?** Ab dem nächsten Saisonwechsel (Live-Spielstand: ab Saison 3), Rückweg `OLY_FORM_REGEL=aus`.
2. **Formabzug bei Verletzung:** einmal −10 (v2) oder ganz weglassen? Die Verletzung kostet schon den Einsatz und 50 % in der
   Verletzungs-Disziplin.
3. **Kadergröße:** +2 oder +4? Und soll das Zusatzgeld über das **Startbudget** kommen (gemessen) oder über einen höheren
   **Sponsor-Saisonfaktor** (wirkt ab Saison 2 auf alle gleich)?
4. **KI-Kaderplan:** sollen KI-Teams bis zum Opt auffüllen, auch wenn der Rahmen nur noch billige Spieler trägt („Tiefe vor
   Qualität“)? Ohne das bleibt bei +2/+4 die Hälfte der Liga am Minimum.
5. **Form-Bilanz:** als eigener Reiter in der Einsatzliste (neben „Form & Moral“) oder auf der Training-Seite?
6. Soll die Form **Siege** mitbelohnen (z. B. ein kleiner Zuschlag für das Team nach einem Sieg)? Heute misst sie nur Leistung gegen
   Erwartung; ein starkes Team, das gewinnt, weil es stark ist, bekommt keine Form dafür.

## 8. Werkzeuge und Prüfungen

- **Wertungs-Fingerabdruck** unverändert: `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node` → **GESAMT
  e829a3e4995b (93 Einträge)** auf dem Ausgangsstand (`76eb38f4d`), alle Schutzsummen gleich; nach dem Rebase auf main (`66f0a06cd`)
  **GESAMT aaad43ff834a** = main. Die Engine ist nicht angefasst.
- Tests: `tests/form-regel-v2.test.ts`, `tests/kader-mess-verschiebung.test.ts` neu; grün mit `form-moral-bau`, `form-moral-modifikator`,
  `nach-dem-spieltag`, `new-game-setup-service`, `preseason-workflow-service`, `saisonstand-saisonwechsel-reset`,
  `season-boundary-resets-fast-path`, `training-vorlieben`, `liga-draft-modell`, `ki-kassensturz`, `fenster-auf-opt`.
- Werkzeuge (alle nur lesend bzw. auf Wegwerf-Kopien):
  - `scripts/miss-form-ursachen-am-abbild.ts` — Form-Zerlegung je Spieler und Team am Abbild
  - `scripts/miss-form-regel-v2-am-abbild.ts` — Saison mit v1 und v2 nachspielen
  - `scripts/miss-teamfinanzen-saison.ts --kader-messung [--arena-modus quick-sim] [--budget-plus C] [--form-regel v1|v2]` mit
    `OLY_MESS_KADER_PLUS=0|2|4`
  - `scripts/auswerte-form-last-kadergroesse.ts label=lauf.json …` — Tabelle 5.3
- Abbild für Teil A: Reflog-Stand `1b2bedfa1` von `origin/live-save` (27.11., 09:30); Wegwerf-Kopien unter `/tmp` sind gelöscht.
