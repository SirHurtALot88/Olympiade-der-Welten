# Vorstand gibt Geld für Gebäude frei, Budget für Transfers und Gebäude erbitten (Konzept, 13.12.)

Nur Konzept, kein Spielcode. Gebaut wird erst nach Chris' „bau das“.

Chris, 13.12. (wörtlich): „wenn ein team gut wirtschaftet über die season und der forecast auch gut aussieht kann der vorstand auch cash freigeben für gebäude etc. das muss auch ggf. noch in die verhandlung mit dem vorstand rein dass man budget will für kommende transfers oder gebäude!“

Sein Bild dazu (Gebäude-Seite, Death Peaches, Saison 1, Spieltag 6): Kasse 51,6 C, Investitionstopf frei 0,0 C, Quote 90 %, diese Saison ausgegeben 284,0 C.

## 1. Was heute gilt und warum das Bild so aussieht

- Der Investitionstopf wird **einmal zu Saisonbeginn** aus der Kasse gerechnet (`berechneVorstandBudgetStand`, `lib/finance/vorstand-budgetfreigabe.ts`): Quote × (Anfangskasse − Rücklage − Gehaltspuffer). Was das Team danach Spieltag für Spieltag einnimmt (Sponsor, Tickets, Marketing minus Gehalt und Unterhalt), wächst die Kasse, aber **nie den Topf**. Das ist im Code Absicht („die Quote rechnet weiter auf die Kasse vor diesen Buchungen“).
- Death Peaches: Anfangskasse 328 C, Topf 281,1 C, davon 284 C für Spieler ausgegeben. Die 51,6 C in der Kasse bestehen aus rund 16 C Sicherheitsboden (Rücklage und Gehaltspuffer), rund 28 C Vorbehalt des Vorstands (die 10 %, die er bei Quote 90 % zurückhält, abzüglich der Kaderpflicht-Freigabe) und rund 9 C, die seit Saisonbeginn erwirtschaftet wurden. Für Gebäude ist davon nichts frei.
- Im Budget-Gespräch zu Saisonbeginn kann man 5/10/15 % des Topfs für Arena und Gebäude **binden** (Hebel „Investitionen“, `budget-gespraech-hebel-bau-13-12.md`). Das teilt aber nur den Topf auf, es kommt kein Geld dazu.
- Im Vorstandsgespräch (#2202) gibt es sechs Bitten. Keine davon ist zweckgebunden für Gebäude oder für das kommende Transferfenster.
- **Menschen dürfen Gebäude heute nur bis zum ersten Spieltag-Ergebnis bauen** (`evaluateGamePhaseAction(..., "facility_apply")`). Die KI baut das Recovery Center auch mitten in der Saison (`bauKiRehaBeiSpieltagsabschluss`). Arena-Plätze darf jeder jederzeit ausbauen (`ausbauErlaubt`).

## 2. Der Vorschlag in Kürze

1. **Kassensturz (automatisch):** Nach jedem Saisonviertel schaut der Vorstand auf die Kasse. Wer im Plus gewirtschaftet hat und dessen Ausblick bis Saisonende trägt, bekommt einen Teil des Erwirtschafteten sofort frei, aber **nur für Gebäude und Arena** („Baufreigabe“).
2. **Zwei neue Bitten im Vorstandsgespräch:** „Baubudget“ (sofort Geld aus dem Vorbehalt, nur für Gebäude und Arena) und „Transferbudget vormerken“ (Zusage für das nächste Transferfenster).
3. **Bauen in der Saison:** Damit die Freigabe etwas nützt, dürfen auch Menschen zwischen den Spieltagen bauen. Die Bauzeit (1/2/3/5/7 Spieltage) gibt es dafür schon.

Der Vorstand nimmt dabei nie etwas weg. Wer nichts bekommt, hat nur keine zusätzliche Freigabe. Es gibt keine Hilfe für schwache Teams und keine Bremse für starke: Maß ist allein das eigene Ergebnis.

## 3. Teil A: Kassensturz

**Wann:** nach dem Buchen von Spieltag 5, 10 und 15 (allgemein: nach jedem vollen Viertel der Saison, nicht nach dem letzten Spieltag; am Saisonende kommt ohnehin das Budget-Gespräch).

**Bedingungen** (alle aus vorhandenen Zahlen, alle müssen gelten):
1. **Gut gewirtschaftet:** Das laufende Ergebnis seit Saisonbeginn ist positiv (Summe der Spieltag-Buchungen `spieltagFinanzen.cashDelta`).
2. **Kasse gesund:** Die Kasse liegt über dem Sicherheitsboden (Rücklage-Ziel plus Gehaltspuffer, `herleitung`), kein Notkredit dieser Saison, Kasse nicht im Minus.
3. **Ausblick gut:** Prognose-Endkasse = Kasse + restliche Spieltage × erwartete Spieltag-Buchung (`erwarteteSpieltagBuchung().netto`). Sie muss über dem Sicherheitsboden der **nächsten** Saison liegen (`schaetzeFreigabeNaechsteSaison`: Rücklage plus Gehaltspuffer).
4. Keine Sparauflage (Vertrauen unter 1,5: dort gibt der Vorstand wie bisher keine Gebäude frei).

**Wie viel:**
- Erwirtschaftet E = laufendes Ergebnis seit Saisonbeginn.
- Spielraum S = Prognose-Endkasse − Sicherheitsboden der nächsten Saison.
- Anspruch = Quote × min(E, S). Die Quote ist die Vorstands-Quote des Teams (100 / 90 / 80 / 70 %).
- Freigabe an diesem Kassensturz = Anspruch − was in dieser Saison schon als Baufreigabe kam (nie unter 0).

**Was mit dem Geld passiert:**
- Es bleibt in der Kasse und ist nur für Gebäude und Arena freigegeben, nicht für Ablösen oder Gehälter. Gebäude zahlen zuerst aus der Baufreigabe, erst danach aus dem normalen Topf.
- Bezahlt wird wie immer beim Baubeginn. Ein Bau darf die Kasse nie unter den Sicherheitsboden drücken.
- Einmal freigegeben bleibt freigegeben, auch wenn es danach schlechter läuft. Nicht Verbautes verfällt am Saisonende als Freigabe; das Geld bleibt in der Kasse und fließt normal in den Topf der neuen Saison.
- Es ist ein **Vorgriff**: Das erwirtschaftete Geld käme nächste Saison ohnehin in den Transfertopf. Wer baut, hat dort entsprechend weniger. Das ist die Abwägung des Managers, keine zweite Rechnung im Code.
- Postfach-Meldung nach jedem Kassensturz („Der Vorstand gibt 6,8 C für Gebäude und Arena frei“ oder sachlich der Grund, warum nichts dazukam), dazu eine Zeile in den Liga-News.

## 4. Teil B: Zwei neue Bitten im Vorstandsgespräch

Beide laufen über die bestehende Rechnung (`beurteileGespraech`: Gewicht = Vertrauen × 1,25 plus Gegenleistungen gegen den Preis, Gegenvorschlag bis 12 Punkte Lücke, „kleiner“-Betrag in Schritten von 0,5 C). Beide zählen als eines der zwei Gespräche der Saison; ein Gegenvorschlag kostet weiterhin nichts.

**Wirtschafts-Bonus:** Wer beim letzten Kassensturz eine Freigabe bekommen hat, zahlt bei beiden Bitten 2 Punkte weniger (mindestens 3). So zählt gutes Wirtschaften auch in der Verhandlung.

### 4.1 Baubudget (sofort, nur Gebäude und Arena)

- **Quelle:** der Vorbehalt, also das Geld in der Kasse über dem Sicherheitsboden, das weder im Topf noch als Baufreigabe frei ist. **Höchstbetrag: die Hälfte davon.**
- **Preis** = (5 + 9 × Anteil am Höchstbetrag) × Typ-Faktor. Typ-Faktor Antreiber 1,1 / Kaufmann 0,8 / Kassenwart 1,3. Der Kaufmann mag Investitionen mit Rückfluss, der Antreiber will lieber Ergebnisse jetzt, der Kassenwart gibt Geld zäh her (aber leichter als fürs Gehalt, weil das Gebäude bleibt).

| Erbeten | Antreiber | Kaufmann | Kassenwart |
|---|---|---|---|
| ein Viertel | 8,0 | 5,8 | 9,4 |
| die Hälfte | 10,5 | 7,6 | 12,4 |
| alles | 15,4 | 11,2 | 18,2 |

Zum Vergleich: „Freigabe anheben“ kostet 12,8 / 15 / 19,5, das Sonderbudget Gehalt 4,2 bis 24.

- **Folge (weich, wie beim Hebel „Investitionen“):** Erbetenes Baubudget bis Saisonende mindestens zur Hälfte verbaut: +0,1 Vertrauen, sonst −0,1. Kein Geld weg, keine Strafe. Für die automatische Baufreigabe aus dem Kassensturz gilt das nicht.
- **Gesperrt:** in der Sparauflage; bei „Alles auf eine Karte“ (dort ist schon alles frei); wenn der Vorbehalt unter 1 C liegt; zusammen mit der Gegenleistung „Freigabe eine Stufe tiefer“.

### 4.2 Transferbudget vormerken (für das nächste Fenster)

- **Was:** Der Vorstand sagt heute zu, im nächsten Transferfenster X C mehr in den Transfertopf zu legen. Der Manager kann damit schon in der Saison planen, was er im Sommer holen kann.
- **Wann:** ab dem Kassensturz zur Halbzeit (nach Spieltag 10) bis zum letzten Spieltag, einmal je Saison. Davor ist der Ausblick zu unsicher.
- **Quelle und Höchstbetrag:** der voraussichtliche Vorbehalt der nächsten Saison, also (100 % − Quote) × Spielraum S. Teams mit Quote 100 % bekommen stattdessen höchstens 10 % von S als Vorgriff (dieselbe Stufe wie „110 %“ im Budget-Gespräch).
- **Preis** = (6 + 10 × Anteil am Höchstbetrag) × Typ-Faktor. Antreiber 0,8 / Kaufmann 1 / Kassenwart 1,4.

| Erbeten | Antreiber | Kaufmann | Kassenwart |
|---|---|---|---|
| ein Viertel | 6,8 | 8,5 | 11,9 |
| die Hälfte | 8,8 | 11,0 | 15,4 |
| alles | 12,8 | 16,0 | 22,4 |

- **Einlösung:** Der Betrag steht im Spielstand und kommt zu Beginn des nächsten Fensters oben auf den Transfertopf. Er gilt „soweit die Kasse es trägt“: Die Kasse bleibt wie beim Vorgriff immer über 5 %. Ist die Kasse dann kleiner als erwartet, schrumpft die Zusage entsprechend, ohne weitere Folge.
- **Gesperrt:** bei Notkredit, in der Sparauflage, wenn der Höchstbetrag unter 1 C liegt.

## 5. Teil C: Bauen in der Saison

Menschen dürfen Gebäude zwischen den Spieltagen bauen und ausbauen (Wartung und Rückbau bleiben wie heute). Alles andere gilt unverändert: bezahlt beim Baubeginn, je Gebäude ein Bau, Wirkung erst bei Fertigstellung, der Bau läuft über den Saisonwechsel weiter. Der Hinweis „nur im Management-Fenster“ auf der Gebäude-Seite entfällt.

Ohne diesen Teil könnte ein Mensch die Baufreigabe in der Saison nur für Arena-Plätze nutzen.

## 6. Zahlen am aktuellen Spielstand (Abbild 13.12., Saison 1, 6 Spieltage gebucht, 32 Teams)

Näherung aus dem Abbild (Rücklage und Zielgehalt mit dem heutigen Kadergehalt gerechnet; die genaue Rechnung macht das Messskript im Bau). Probe: Für Death Peaches trifft die Näherung den Sicherheitsboden des Spiels (15,7 C).

| Größe | kleinster Wert | Mitte | größter Wert |
|---|---|---|---|
| Kasse | 25,4 C | 52,6 C | 141,1 C |
| Ergebnis je Spieltag | +0,8 C | +1,4 C | +1,8 C |
| Gebäude-Ausgaben bisher | 0 C | 4,0 C | 22 C |
| Baufreigabe am ersten Kassensturz | 3,2 C | 5,8 C | 9,0 C |
| Baufreigabe über die ganze Saison (drei Kassenstürze) | 9,8 C | 17,0 C | 27,0 C |
| Höchstbetrag Baubudget (Bitte) | 0 C | 9,6 C | 51,7 C |
| Höchstbetrag Transferbudget vormerken | 2,3 C | 6,1 C | 41,1 C |

- Alle 32 Teams sind im Plus und hätten etwas bekommen. Die Höhe folgt dem eigenen Ergebnis und der Quote.
- Einordnung: Ein Gebäude kostet auf Stufe 1 zwischen 5 und 10 C, Stufe 2 um 19 C, Stufe 5 bis 56 C; ein Arena-Schritt 0,9 bis 2 C. Die Baufreigabe reicht also für etwa eine kleine Stufe je Kassensturz oder eine größere je Saison.
- Liga-Summe: bis zu 560 C Baufreigabe je Saison gegenüber 1.925 C Kasse aller Teams und 205 C Gebäude-Ausgaben bisher. Ob das die Liga-Wirtschaft verschiebt, ist die Hauptfrage der Messung (Abschnitt 9).
- Die Transfer-Vormerkung ist bei den meisten Teams klein (Mitte 6 C), weil die Töpfe ab Saison 2 viel kleiner sind als das Startbudget. Groß ist sie nur bei Teams mit viel Kasse und niedriger Quote.

**Beispiel Death Peaches** (Vertrauen 6,6, Quote 90 %, Gewicht im Gespräch 8,25):
- Kassensturz nach Spieltag 5: rund 6,8 C Baufreigabe, über die Saison rund 19 C. Das reicht sofort für Analytics Room (5,0 C) oder Scouting Office (6,0 C).
- Baubudget: höchstens rund 18,5 C (nach dem ersten Kassensturz rund 15 C, weil die Baufreigabe dann schon frei ist). Ein Viertel (4,6 C) geht mit Wirtschafts-Bonus bei jedem Vorstands-Typ ohne Gegenleistung durch. Die Hälfte (9,2 C) geht beim Kaufmann durch, beim Antreiber fehlt ein Viertelpunkt (Gegenvorschlag), beim Kassenwart braucht es eine Zusage. Für alles braucht es je nach Typ Zusagen im Wert von 1 bis 8 Punkten.
- Transferbudget vormerken: höchstens rund 4,8 C.

## 7. Nutzung durch die KI

- **Kassensturz:** dieselbe Funktion, KI-Teams bekommen die Baufreigabe wie Menschen. Danach läuft die vorhandene Gebäude-Entscheidung der KI gegen die Baufreigabe: höchstens eine Stufe je Team und Kassensturz, nach der Investitionsvorliebe des GM, nur was vor dem letzten Spieltag fertig wird (`bauzeitPasstInSaison`), sonst spart sie die Freigabe für den nächsten Kassensturz auf. Die Arena-Bewertung (`arena-ki-bewertung`) darf sie ebenfalls nutzen.
- **Vorsicht eingebaut:** Die KI verbaut höchstens die Hälfte ihrer Baufreigabe, wenn ihr Kaufplaner für das nächste Fenster ein Ziel auf der Merkliste hat, das sonst nicht bezahlbar wäre. So baut sie sich nicht den Sommer zu.
- **Bitten:** Die KI stellt sie über dieselbe Preisrechnung, nie umsonst. Baubudget, wenn die gewünschte Stufe mehr kostet als die Baufreigabe und die Bitte ohne Gegenleistung oder mit der vom Typ bevorzugten Zusage durchgeht. Vormerkung nach Spieltag 15, wenn ein Merklisten-Ziel über dem erwarteten Topf liegt. Höchstens eine der beiden Bitten je Saison. Das hängt am offenen Thema „KI verhandelt beim Vorstand“ aus #2202 (heute bucht sie ohne Preis) und kommt erst zusammen damit.
- **Menschen-Teams mit delegierten Gebäuden** werden wie KI-Teams behandelt (`isBereichDelegiert`), ein Spieltag wartet nie.
- Jede Freigabe und jeder KI-Bau steht nachvollziehbar in den Liga-News.

## 8. Technischer Rahmen für den Bau

- **Stempel** `seasonState.vorstandBaufreigabe` (über `scripts/neue-regel.mjs`), Abfrage nur `…Fuer(gameState)`. Rückweg `OLY_VORSTAND_BAUFREIGABE=aus`, Notbremse `aus-sofort`. Die zwei Bitten gelten nur zusammen mit `vorstandGespraechRegel` „neu“ und `vorstandVerhandlung` „neu“.
- **Zustand je Team** in `seasonState.vorstandBudget[teamId]` (Baufreigabe je Kassensturz, erbetenes Baubudget, Vormerkung mit Ziel-Saison). Kein hartes Team, Besitz über `ownerId`, Schreiben nur über `POST /api/finance/vorstand` hinter `authorizeServerRoomWrite`.
- **Eine Rechnung:** Der Kassensturz und seine Vorschau („nächster Kassensturz nach Spieltag 10: voraussichtlich +6,4 C“) lesen dieselbe Funktion. `pruefeGebaeudeGegenStand` bleibt die eine harte Prüfung, für Mensch und KI gleich.
- **Anzeige:** Gebäude-Seite, Kasten „Vorstands-Freigabe“: zweite Zeile „Baufreigabe“ mit Betrag, Termin und Vorschau des nächsten Kassensturzes und Knopf „Baubudget erbitten“. Finanzseite: Zeile im Investitionstopf. Büro: zwei neue Bitten-Karten. Das sind Ergänzungen bestehender Kästen; ein eigenes Mockup lohnt erst, wenn Chris mehr als diese Zeilen will.
- Wertung und Fingerabdruck bleiben unberührt.

## 9. Messplan (vor der Freigabe zum Scharfschalten)

Aufbau wie `scripts/miss-teamfinanzen-saison.ts`: neues Spiel, 32 KI-Teams von Anfang an, drei Saisons, zwei unabhängige Saatstämme, paarweise auf derselben Basis.

| Lauf | Einstellung |
|---|---|
| A | ohne die Regel (Vergleich) |
| B | Kassensturz mit Anteil = Quote (Vorschlag) |
| C | Kassensturz mit halbem Anteil |
| D | wie B, dazu KI-Bitten (erst wenn „KI verhandelt“ gebaut ist) |

Gemessen wird je Saison und Team:
1. Baufreigabe je Kassensturz, davon verbaut, Gebäudestufen am Saisonende.
2. Transfertopf und Käufe im folgenden Fenster, Kaderstärke der besten 6 (oberes und unteres Viertel getrennt).
3. Liga-Wert (Summe Kasse plus Kaderwert) und Sponsor-Topf: die Abnahme „±3 % bei Faktor 1,00“ muss halten.
4. Abstand zwischen stärkstem und schwächstem Viertel bei Kasse und Kaderstärke: Er darf durch die Regel nicht spürbar schneller wachsen als in Lauf A.
5. Sperren-Zähler für Gebäude (`OLY_SPERRE_ZAEHLEN=1`) und Zahl der Teams ohne Freigabe.
6. Für die Bitten am Abbild (`scripts/messe-vorstand-gespraech-vertrauen.ts` um die zwei Bitten erweitern): wie viele Teams bekommen ein Viertel, die Hälfte, alles ohne Gegenleistung durch, je Vorstands-Typ.

**Abbruch-Kriterien:** Liga-Wert außerhalb ±3 %; Kaderstärke des unteren Viertels sinkt gegenüber Lauf A um mehr als 1 %; mehr als zwei Teams rutschen wegen Bauens unter den Pflichtkader oder in den Notkredit. Dann zuerst Lauf C, sonst Anteil weiter senken.

## 10. Nicht Teil dieses Konzepts

Neue Gebäude oder andere Baukosten; Bauzeit für Arena-Plätze; ein Transferfenster in der Saison; Änderungen an Quote, Rücklage oder den bestehenden sechs Bitten.

## 11. Offene Fragen an Chris

1. **Dürfen Menschen künftig zwischen den Spieltagen bauen?** Empfehlung: ja. Sonst nützt die Freigabe in der Saison nur der Arena.
2. **Passt die Höhe?** Vorschlag: Vorstands-Quote vom Erwirtschafteten, im heutigen Spielstand im Mittel rund 6 C je Kassensturz und 17 C je Saison. Empfehlung: so starten und in der Messung gegen den halben Anteil vergleichen.
3. **Bekommt jedes Team im Plus etwas, oder nur wer deutlich im Plus ist?** Im heutigen Spielstand sind alle 32 im Plus. Empfehlung: alle im Plus, anteilig (wer mehr erwirtschaftet, bekommt mehr). Eine Hürde nur, wenn die Messung zeigt, dass zu viel verbaut wird.
4. **Gilt der Kassensturz im laufenden Spielstand schon ab dem nächsten Termin (nach Spieltag 10) statt erst ab der nächsten Saison?** Empfehlung: ja, weil die Regel nur gibt und nichts nimmt. Die zwei Bitten kommen mit dem Saisonwechsel, zusammen mit der neuen Verhandlung.
5. **Sollen KI-Teams die zwei Bitten selbst stellen?** Empfehlung: Kassensturz für die KI sofort, die Bitten erst zusammen mit „KI verhandelt beim Vorstand“ (offen seit #2202), damit die KI nie ohne Preis bucht.
