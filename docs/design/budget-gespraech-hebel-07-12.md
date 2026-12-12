# Budget-Gespräch: vier Hebel mit mehr Stufen (Konzept, 07.12.)

**Stand: Mockup und Konzept, nichts gebaut.** Gebaut wird erst nach Chris' „bau das“.

Anlass, Chris am 07.12., wörtlich: „grundidee und umsetzung geil, wünsche mir nur ggf. noch mehr optionen zum balancieren wenn
möglich? Mockup? 3-4 spalten / einstellungen wären gut und dann sonderantrag als kleines extra feld kompakter“ und „du kannst auch
noch mehr optionen je spalte freigeben also zb 110% und 70% etc.“

- Mockup: `public/mockups/budget-gespraech-hebel-07-12.html` (klickbar: Waage, Töpfe, Gegenangebot und Schieber rechnen live)
- Bilder: `docs/design/budget-gespraech-hebel-07-12/` (1920×1080 und 2560×1440), Aufnahme-Skript `aufnahmen.mjs` im selben Ordner
- Vorgänger: `docs/design/budget-gespraech-s1-22-11.md`, `public/mockups/budget-gespraech-22-11.html`
- Betrifft nur Schritt 2 „Verhandeln“. Schritt 1 „Lage“ und Schritt 3 „Vereinbarung“ bleiben, die Vereinbarung bekommt zwei Klauselzeilen dazu.

## 1. Was sich ändert, in einem Satz

Aus drei großen Karten (Ambition, Rücklage, Sonderantrag) werden **vier Hebel-Spalten mit je vier bis fünf Stufen**; der
Sonderantrag schrumpft auf einen Schalter in einer schmalen Leiste „Extras“; die Aufteilung bleibt und bewegt beim Schieben
beide Töpfe sichtbar mit.

Die Regel des Vorstands bleibt wörtlich dieselbe (`beurteileBudgetWahl`): `Gewicht = Vertrauen × 2 + Zusagen`, `Preis = Summe der
Bitten`, Gewicht ≥ Preis ist Zusage, bis 10 Punkte Lücke Gegenangebot, sonst gilt der Vorschlag. Kein Würfel. Neu ist nur, dass es
mehr Stufen gibt, die Punkte bringen (Zusagen, im Mockup grün `+`) oder kosten (Bitten, orange `−`). Damit lässt sich eine teure
Bitte in einer Spalte mit Zusagen in drei anderen Spalten ausgleichen.

## 2. Aufbau des Bildschirms

| Bereich | Heute | Neu |
|---|---|---|
| Links: Vorstand | Urteil, Waage, Vertrauensfolgen | gleich; die Waage zeigt zusätzlich **„Luft: +x Punkte“** bzw. **„Es fehlen x Punkte“** und jede Zeile mit Punkten; eine vierte Folgenzeile für die Investitions-Zusage |
| Mitte oben | 3 Karten mit je 3 Stufen | **4 Spalten**: 1 Ambition (5), 2 Rücklage (5), 3 Gehaltsrahmen (5), 4 Investitionen (4). Je Zeile: Name, Betrag/Quote, Punkte-Marke, Vertrauensfolge. Ein heller Strich links markiert den Vorschlag des Vorstands |
| Mitte, Leiste | Sonderantrag als ganze Spalte | **Extras**, eine Zeile: Schalter „Alles auf eine Karte“ (−20) und Schalter „Vertrauen einsetzen“ (+3) |
| Mitte unten | Aufteilung | bleibt; beide Topf-Zahlen laufen beim Ziehen mit, daneben das Delta in Farbe (grün mehr, rot weniger); rechts laufen Töpfe, Balken, „davon für Ablösen“, Kader-Ausblick und Vergleich mit |
| Rechts: Entwurf | zeigt bei Gegenangebot den Vorschlag | zeigt bei Gegenangebot **den Antrag** (Zahlen in Orange, Marke „Antrag · noch nicht zugesagt“), damit man sieht, wofür man balanciert; bei Ablehnung weiter den Vorschlag |

Das Gegenangebot nennt jetzt Hebel statt fester Zusagen: „Ich stimme zu, wenn Sie den Gehaltsrahmen auf Sparkurs stellen (+4)“.
„Gegenangebot annehmen“ stellt genau diese Hebel. Der Vorstand fasst die Ambition nie an (das ist die Bitte), er schlägt den
kleinsten einzelnen Schritt vor, der reicht, sonst die größten Schritte je Hebel zusammen.

## 3. Die Hebel und ihre Stufen

Punkte je Charakter in der Reihenfolge **Antreiber / Kaufmann / Kassenwart**. „ECHT“ = Zahl steht heute so im Code
(`lib/finance/vorstand-gespraech.ts`), „NEU“ = Startwert zum Messen.

### Hebel 1 · Ambition (Freigabe gegen Zielrang)

Die Spalte zeigt immer die fünf Quoten **110 / 100 / 90 / 80 / 70 %**. Der Vorschlag des Vorstands ist die Stufe nach Vertrauen
(`VORSTAND_STUFEN`: ab 7,5 → 100 %, ab 5 → 90 %, ab 3 → 80 %, ab 1,5 → 70 %, darunter 50 %). Wählbar ist, was **höchstens zwei
Stufen** vom Vorschlag entfernt liegt; in Saison 1 nichts unter 80 % (`S1_QUOTE_UNTERGRENZE`).

| Schritt gegen den Vorschlag | Name | Ziel | Preis (Bitte) | Gewicht (Zusage) | Vertrauen erreicht / verfehlt | Stand |
|---|---|---|---|---|---|---|
| +2 | Angriff | 2 Plätze besser | 14 + 14 = 28; führt die zweite Stufe auf 110 %: 14 + 16 = **30** | 14 / 9 / 4 | +0,60 / −1,00 | NEU |
| +1 | Ehrgeizig | 1 Platz besser | **14** (auf 110 %: 16) | 8 / 5 / 2 | +0,50 / −0,90 | ECHT |
| 0 | Ziel des Vorstands | sein Vorschlag | 0 | 0 | +0,50 / −0,40 | ECHT |
| −1 | Bescheiden | 2 Plätze tiefer | 16 / 10 / 6 | 4 | +0,30 / −0,40 | ECHT |
| −2 | Sicherheitskurs | 3 Plätze tiefer | 24 / 15 / 9 | 8 | +0,20 / −0,30 | NEU |

Beispiel Stronghold Crusaders (Vertrauen 5,8, Antreiber, Vorschlag 90 %): 100 % kostet 14 gegen 19,6 → Zusage mit 5,6 Luft.
110 % kostet 30 gegen 25,6 → es fehlen 4,4; mit „Rücklage vorsichtig“ (+1), „Gehalt diszipliniert“ (+2) und „10 % Ausbau“ (+2)
steht es 30,6 : 30,0 → Zusage (Bild `mockup-4-angriff-ausbalanciert`).

#### Was 110 % bedeutet

**Empfehlung: 110 % ist ein Vorgriff auf die Rücklage, kein Kredit und kein neues Geld.**

```
Transfertopf = min( Quote × (Kasse − gehaltene Rücklage) ,  Kasse − 5 % der Kasse )
```

- Bei 100 % gibt der Vorstand alles frei außer der Rücklage. Bei 110 % gibt er zusätzlich ein Zehntel davon frei, und dieses
  Zehntel kommt **aus der Rücklage**. Der Entwurf weist es aus („Vorgriff aus der Rücklage 20,3 C“).
- **Boden:** 5 % der Kasse bleiben immer stehen, derselbe Puffer wie bei „Alles auf eine Karte“ (`ALLES_PUFFER_ANTEIL`). Stößt der
  Vorgriff an den Boden, steht „gedeckelt“ dabei. Die Kasse geht nie ins Minus, `transferFrei` bleibt `min(cash, …)`.
- **Zusammenspiel mit Hebel 2:** Wer die Rücklage klein hält (Normal in Saison 1, Locker, Mutig), hat bei 110 % wenig zu holen,
  weil der Boden früh greift. 110 % lohnt vor allem mit „Vorsichtig“ oder „Eisern“ und ab Saison 2 (volle Rücklage nach
  Gehaltskosten). Das ist gewollt: zwei Hebel, die man gegeneinander stellen muss.
- **Gehaltstopf:** bleibt bei 110 % auf 100 % der Basis. Mehr Gehalt gibt es nur über Hebel 3.
- **Erreichbar** nur, wenn der Vorschlag 90 % oder 100 % ist (Vertrauen ab 5), weil höchstens zwei Stufen gehen.
- **Abgrenzung zu „Alles auf eine Karte“:** Der Sonderantrag löst die Rücklage ganz auf und stellt beide Töpfe auf 100 % (Preis 20,
  +0,75 / −1,00, Ziel 2 Plätze besser, ab Vertrauen 4). 110 % behält Rücklage und Hebel 2 bis 4 und kostet mehr Punkte (30), bringt
  dem Antreiber aber 14 Punkte Zusage. Für hohe Rücklagen ist 110 % der feinere Weg, für kleine bleibt „Alles“ der grobe.

Verworfene Variante B: die 10 % als Vorschuss oder Kredit über der Kasse. Sie erzeugt Geld außerhalb der Liga-Rechnung
(Sponsor-Abnahme: Liga-Wert ±3 % je Saison), doppelt die vorhandene Kreditseite und macht aus dem Vorstand einen Geldgeber.

### Hebel 2 · Rücklage (weich)

Anteil der Regel-Rücklage nach Finanzwert. In Saison 1 ist die Regel die halbe Rücklage (Stempel `toepfeS1`), ab Saison 2 die volle.

| Stufe | Saison 1 | ab Saison 2 | Preis | Gewicht | Vertrauen sofort | Stand |
|---|---|---|---|---|---|---|
| Eisern | 125 % | 150 % | – | 2 / 5 / 8 | +0,30 | NEU |
| Vorsichtig | 100 % | 125 % | – | 1 / 3 / 5 | +0,20 | ECHT (S1), ab S2 NEU |
| Normal | 50 % | 100 % | 0 | 0 | 0 | ECHT |
| Locker (ein Viertel anzapfen) | 37,5 % | 75 % | 4 / 5 / 8 | – | −0,25 | Rechnung ECHT (5 je Viertel × 0,8 / 1 / 1,6), Stufe NEU |
| Mutig (die Hälfte anzapfen) | 25 % | 50 % | 8 / 10 / 16 | – | −0,50 | ECHT |

Die Rücklage bleibt weich: sie bestimmt, wie viel der Transfertopf zurückhält; es gibt keine Sperre und keine Strafe über das
genannte Vertrauen hinaus.

### Hebel 3 · Gehaltsrahmen (neu als Hebel, Größe gibt es schon)

Heute gibt es die Zusage „Gehaltsdeckel“ (kein Umschichten ins Gehalt, 2 / 4 / 6) nur versteckt im Gegenangebot. Sie wird zur
Spalte und bekommt Nachbarn nach oben und unten. Bezugsgröße ist der Gehaltstopf des Vorschlags (`gehalt.gesamt`).

| Stufe | Gehaltstopf | Schieber | Preis | Gewicht | Vertrauen | Stand |
|---|---|---|---|---|---|---|
| Stars holen | +10 % | frei | 10 / 12 / 19 | – | Ziel verfehlt: zusätzlich −0,20 | NEU |
| Großzügig | +5 % | frei | 5 / 6 / 10 | – | Ziel verfehlt: zusätzlich −0,10 | NEU |
| Vorschlag | wie vorgeschlagen | frei | 0 | 0 | – | ECHT |
| Diszipliniert | wie vorgeschlagen | nur Richtung Transfer | – | 2 / 4 / 6 | – | ECHT (heutige Zusage „Gehaltsdeckel“) |
| Sparkurs | −10 %, nie unter 75 % der Basis | nur Richtung Transfer | – | 4 / 7 / 10 | – | NEU |

Begründung: Das Gehalt ist die laufende Last, die der Kassenwart am meisten fürchtet; der Entwurf zeigt schon „tragbar wären x C“.
Wer über tragbar geht, sieht die Marke in Orange. Die Bitten nutzen denselben Charakterfaktor wie das Anzapfen (0,8 / 1 / 1,6).

### Hebel 4 · Investitionen (neu, Zweckbindung für Arena und Gebäude)

Arena-Ausbau und Gebäude zahlen heute schon aus dem Transfer-/Investitionstopf, es gibt keinen dritten Topf. Der Hebel bindet einen
Teil dieses Topfs an genau diesen Zweck: das Geld kann nicht für Ablösen ausgegeben werden.

| Stufe | gebunden | Preis | Gewicht | Vertrauen am Saisonende | Stand |
|---|---|---|---|---|---|
| Großer Ausbau | 15 % des Transfertopfs | – | 3 / 7 / 10 | investiert +0,20 / nicht −0,20 | NEU |
| Ausbau | 10 % | – | 2 / 5 / 7 | +0,15 / −0,15 | NEU |
| Kleiner Ausbau | 5 % | – | 1 / 3 / 4 | +0,10 / −0,10 | NEU |
| Alles in den Kader | 0 % | 0 | 0 | – | ECHT (heutiger Stand) |

Begründung: Das ist der einzige neue Hebel, der Geld wirklich umlenkt statt nur Vertrauen zu tauschen. Er gibt dem Kaufmann und
dem Kassenwart etwas, das sie hoch bewerten, und macht den Arena-Ausbau (Einnahmen der nächsten Saisons) zu einer Entscheidung im
Gespräch. Nicht ausgegebenes gebundenes Geld bleibt einfach in der Kasse; die Folge ist nur das genannte Vertrauen.

### Extras (schmale Leiste)

| Schalter | Wirkung | Punkte | Stand |
|---|---|---|---|
| Alles auf eine Karte (Sonderantrag) | Kasse bis auf 5 % frei, beide Töpfe 100 %, Ziel 2 Plätze besser, +0,75 / −1,00, ab Vertrauen 4; ersetzt Hebel 1 und 2. Hebel 3 und 4 bleiben stellbar und helfen, den Preis zu decken | Preis 20 | ECHT |
| Vertrauen einsetzen | −0,25 Vertrauen sofort | Gewicht 3 | ECHT |

### Aufteilung (bleibt)

1 C Transfer = 1 C Jahresgehalt, Grenze 25 / 20 / 17,5 / 15 / 10 % des Gehaltstopfs je Quote (`UMSCHICHT_GRENZE_ANTEIL`; 110 % nimmt
die 25 % der 100-%-Stufe). Richtung Transfer höchstens die halbe gehaltene Rücklage und nie unter den 5-%-Boden. Bei
„Diszipliniert“ und „Sparkurs“ ist die Richtung Gehalt gesperrt. Kostet weiter keine Punkte.

## 4. Die harten Regeln, einzeln geprüft

| Regel | Was das Konzept tut |
|---|---|
| Der Vorstand verhängt keine Geldstrafen | Jede Folge ist Vertrauen oder Freigabe. Eine gebrochene Investitions-Zusage kostet Vertrauen, das Geld bleibt in der Kasse. 110 % nimmt nichts weg und schuldet nichts |
| Kein harter Gehaltsdeckel (`OLY_SALARY_CEILING_V2` bleibt aus) | Hebel 3 ist eine freiwillige Zusage des Managers für eine Saison, wie die heutige Zusage „Gehaltsdeckel“. Ohne Zusage gilt der Rahmen des Vorstands wie bisher. Im UI heißt die Spalte „Gehaltsrahmen“, nicht „Deckel“ |
| Keine Kadergrößen-Bremse, Verkaufen immer erlaubt | Kein Hebel fragt die Kadergröße. Verkaufserlöse bleiben im gemeinsamen Fenster voll frei, auch der gebundene Anteil rechnet nur auf dem Topf zu Fensterbeginn. Der Pflichtkader bleibt nie gesperrt: „Sparkurs“ und die Zweckbindung werden so begrenzt, dass `kaufRahmen` für den Pflichtkader reicht |
| Freigabe hart, für Mensch und KI gleich | Alle Stufen laufen durch dieselben Funktionen (`beurteileBudgetWahl`, `wendeWahl`, `berechneVorstandBudgetStand`). Die Zweckbindung prüft dieselbe Stelle wie heute der Kauf (`pruefeKauf…` gegen `investition.frei` minus gebunden), Gebäude und Arena dürfen den gebundenen Teil ausgeben |
| Rücklage weich | bleibt weich; der einzige harte Wert ist der 5-%-Boden, den es bei „Alles“ schon gibt |
| Gehaltstopf nie unter 75 % | „Sparkurs“ wird bei 75 % der Basis abgeschnitten (`GEHALTS_QUOTE_UNTERGRENZE`) |
| Gezeigt = gebucht | Seite und Buchung lesen weiter `beurteileBudgetWahl`; die Tabellen oben werden Konstanten in `vorstand-gespraech.ts` |
| Regel im Spielstand | neuer Stempel (Vorschlag `seasonState.budgetHebelRegel`, `node scripts/neue-regel.mjs budget-hebel --env OLY_BUDGET_HEBEL`): neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel; Rückweg `=alt` (drei Hebel wie heute), Notbremse `=aus-sofort` |
| Mehrspieler | unverändert: je Team eine Vereinbarung, aktives Team aus `activeManagerTeamId`, Schreibweg `POST /api/finance/vorstand` hinter `authorizeServerRoomWrite`, andere sehen nur den Status. Delegierter Bereich „Vorstand“: die KI wählt |

## 5. Auswirkung auf die KI

Die KI wählt aus denselben Stufen über dieselbe Funktion (`kiBudgetWahl` → `beurteileBudgetWahl`). Vorschlag für die Wahl, aus
Größen, die es an der Identität schon gibt (Risikobereitschaft → vorsichtig / normal / aggressiv, Ambition, Finanzwert):

| Hebel | vorsichtig | normal | aggressiv |
|---|---|---|---|
| Ambition | Vorschlag; Finanzwert ab 8 und Ambition unter 4: Bescheiden | Vorschlag | Ambition ab 7: Ehrgeizig; Ambition ab 9, Vertrauen ab 6 und Rücklage mindestens „Normal“ ab Saison 2: Angriff |
| Rücklage | Vorsichtig; Finanzwert ab 8: Eisern | Normal | Kader unter Soll ab Saison 2: Locker, mit Ambition ab 8: Mutig (wie heute) |
| Gehaltsrahmen | Diszipliniert; Gehalt über tragbar: Sparkurs | Vorschlag | bindet der Gehaltstopf vor dem Transfertopf: Großzügig; „Stars holen“ nur für Teams mit Erwartungsrang 1 bis 4 |
| Investitionen | Arena unter der Obergrenze und Finanzwert ab 7: Ausbau (10 %) | Kleiner Ausbau, wenn der Kaderplan der Saison kein Geld für den Ausbau braucht, sonst 0 | 0 |
| Aufteilung | 0 | halbe Grenze in den Topf, der zuerst bindet | volle Grenze (wie heute) |

Lehnt der Vorstand ab, nimmt die KI ein Gegenangebot an, wenn es höchstens zwei Hebel-Schritte verlangt und keiner davon ihrer
Richtung widerspricht (ein aggressives Team nimmt kein „Sparkurs“); sonst gilt der Vorschlag. Die Zweckbindung muss der
KI-Kaderplan kennen (`kaufRahmen` minus gebunden), und der Gebäude-/Arena-Plan der KI gibt den gebundenen Teil aus.

**Messung vor dem Scharfschalten** (wie Abschnitt 6 des Vorgängers, `scripts/miss-teamfinanzen-saison.ts`, 32 KI-Teams von Anfang
an): Verteilung der gewählten Stufen je Charakter (keine Stufe unter 3 % oder über 60 %), Anteil Zusage / Gegenangebot / Ablehnung,
Liga-Wert je Saison innerhalb ±3 %, Kadergröße und Gehaltsquote gegen heute, Vertrauensverlauf über drei Saisons (110 % darf keine
Vertrauensspirale nach unten auslösen).

## 6. Was der Bau anfassen müsste (für den späteren Auftrag, nicht Teil dieses Auftrags)

- `lib/finance/vorstand-budget-gespraech.ts`: `BudgetWahl` um Stufen erweitern (`ambition` als Schritt −2…+2, `ruecklage` fünf
  Stufen, neu `gehaltsrahmen`, `investition`), alte Stempel lesbar halten (tief = −1, hoch = +1, Zusage `deckel` = „Diszipliniert“).
- `lib/finance/vorstand-gespraech.ts`: neue Punktwerte als Konstanten; `lib/finance/vorstand-budgetfreigabe.ts`: Quote 1,1 mit
  Boden, Gehaltsaufschlag, gebundener Anteil in `investition`; `vorstand-budget-aktionen.ts`: Anzapfen ein Viertel, Zweckbindung.
- `app/foundation/office/BudgetGespraech.tsx` + CSS: Schritt 2 nach diesem Mockup, Schritt 3 mit zwei Klauselzeilen.
- Finanzseite und Gebäude-/Arena-Kauf: gebundenen Betrag zeigen und prüfen.
- Stempel, Rückweg, Tests, Messung, Abgleich Mockup gegen App bei beiden Auflösungen am aktuellen Spielstand.

## 7. Offene Fragen an Chris (mit Empfehlung)

1. **110 %: Vorgriff auf die Rücklage (A) oder Kredit/Vorschuss über der Kasse (B)?** Empfehlung **A**: kein neues Geld, kein
   Minus, 5 % der Kasse bleiben immer.
2. **Vierter Hebel „Investitionen“ (Zweckbindung für Arena und Gebäude) so nehmen?** Empfehlung **ja**. Alternative wäre ein Hebel
   „Einsatz auf die Transfer-Bilanz“ (Bilanz zählt doppelt); das widerspräche deiner Vorgabe vom 07.12. „höchstens ±0,30 je
   Saison“ und ist deshalb nicht im Mockup.
3. **Gehaltsrahmen nach oben („Großzügig“ +5 %, „Stars holen“ +10 %) erlauben?** Empfehlung **ja**, mit der Zusatzfolge bei
   verfehltem Ziel. Wenn dir das zu nah am Thema Gehaltsdeckel ist: nur die zwei Zusagen nach unten bauen, die Spalte hätte dann
   drei Stufen.
4. **Höchstens zwei Stufen vom Vorschlag weg?** Empfehlung **ja**. Folge: 110 % erst ab Vertrauen 5, 70 % in Saison 1 nie.
5. **„Alles auf eine Karte“ unverändert lassen (Preis 20, +0,75 / −1,00)?** Empfehlung **ja**; 110 % ist teurer (30) und lässt die
   Rücklage stehen, die beiden stehen sich nicht im Weg.
6. **Entwurf zeigt beim Gegenangebot den Antrag statt den Vorschlag (orange, „noch nicht zugesagt“)?** Empfehlung **ja**, sonst
   sieht man beim Balancieren nicht, wofür.
7. **Punktwerte:** alle mit „NEU“ markierten Zahlen sind Startwerte. Empfehlung: so bauen, dann messen (Abschnitt 5) und einmal
   nachstellen, statt vorher zu feilen.

## 8. Bilder

Alle unter `docs/design/budget-gespraech-hebel-07-12/`, je `-1920.png` und `-2560.png`. Das Aufnahme-Skript prüft dabei: kein
Seitenscroll, kein abgeschnittener Text in Zeilen, Karten und Spalten.

| Datei | Zeigt |
|---|---|
| `mockup-1-vorschlag` | Ausgangslage: alle Hebel auf dem Vorschlag, 11,6 : 0 |
| `mockup-2-ehrgeizig-zusage` | 100 %, 5 % Ausbau, 6 C ins Gehalt geschoben: Zusage mit Luft, Deltas in Farbe |
| `mockup-3-angriff-gegenangebot` | 110 % mit voller Rücklage: es fehlen Punkte, der Vorstand nennt den Hebel |
| `mockup-4-angriff-ausbalanciert` | 110 % mit drei Zusagen ausgeglichen (30,6 : 30,0), Vorgriff 20,3 C ausgewiesen, Schieber Richtung Transfer bis an den 5-%-Boden (4,1 C) |
| `mockup-5-alles-gegenangebot` | Sonderantrag als Schalter, Hebel 1 und 2 ausgegraut; es fehlen 8,4 Punkte, der Vorstand nennt drei Schritte aus Hebel 3, 4 und Extras |
| `mockup-6-kassenwart-saison2` | Cash Creators ab Saison 2 (Vorschlag 80 %, 70 % wählbar, 110 % gesperrt), Kassenwart-Punkte |

Im Mockup lassen sich oben Team (drei Charaktere) und Saison (1 / ab 2) umschalten. Kasse, Gehaltsbasis, Regel-Rücklage und
Marktpreise sind Beispielzahlen.
