# Umsetzung der Verbesserungen 2027 (vorbereitet 05.12.2026)

Auftrag (Chris, 05.12.2026): „Bereite es mal vor, deine Vorschläge umzusetzen, die wir besser machen können.“
Grundlage: `PLAN_2027_STEUER_UND_EBAY_API_05_12.md` (Recherche, Entscheidungen Chris) und ein Abgleich mit dem LEC-Code vom 05.12.
**Nichts hiervon ist gebaut.** Jedes Paket ist so beschrieben, dass es nach Chris' „bau das“ direkt umgesetzt werden kann: Ziel, was es schon gibt, was neu kommt (Dateien), Prüfung, Aufwand, offene Entscheidung.
Pakete mit neuer Oberfläche (P3, P5) bekommen vor dem Bau einen Entwurf zum Ansehen.

## Entscheidungen Chris (05.12.2026, „bau einfach nacheinander alle Pakete“)

- **Alle Pakete werden gebaut**, nacheinander. Offene Fragen ohne Antwort bekommen die Voreinstellung aus diesem Plan und sind in LEC umstellbar: Dauerfristverlängerung aus, Morgenbericht 8 Uhr mit den Marktwert-Sprüngen darin, Ehrlichkeitsprobe ab Februar.
- **Anzeigen dynamisch je Angebot:** in Schritten von **+1 oder −1 Punkt** je nach Leistung und danach, ob mehr Werbung etwas bringt. **Höchstens 10 %**, auch wenn eBay mehr vorschlägt. Ziel ist der **Sweetspot**: Bei zu wenig Werbung gab es früher ein Sichtbarkeitsproblem.
- **Basis-Anzeigen kosten nur beim Verkauf, nicht je Klick.** Angebote, die sich nicht verkaufen, aus der Werbung zu nehmen, spart also nichts und kostet Sichtbarkeit. Darum: kein Pausieren von Ladenhütern.
- **ROAS mittracken** (je Bericht und über die Zeit), zusammen mit dem gemessenen Satz und dem Anteil der Anzeigenverkäufe.
- **Premium-Anzeigen (je Klick)** lohnten sich fast nie: kein eigener Baustein, nur die Kosten im Blick behalten. **Externe Anzeigen** liefen mal gut, mal schlecht: Kosten je Bericht mittracken.
- **Keine Extrakosten durch LEC** (Chris, 05.12.2026: „wir dürfen keine extra kosten generieren!“): keine kostenpflichtigen APIs oder Dienste, insbesondere kein Claude-Knopf über die Anthropic-API (Mockup `mockups/claude-knopf-05-12.html` verworfen). Nur kostenlose Quellen (Billbee, eBay-Lese-APIs, öffentliche Cardmarket-Dateien) und Rechnungen in LEC selbst.
- **Preise nur in Schritten von 1 €** ändern (x,99 bleibt x,99). Chris passt Preise ohnehin spätestens beim Nachkauf an, deshalb kommen die Preisvorschläge dort hin, wo er nachkauft.

## Übersicht

| Paket | Was | Braucht | Aufwand | Wann |
|---|---|---|---|---|
| **P1** | Umsatzsteuer: die drei Reste | nichts | klein | vor dem 01.01. |
| **P2** | USt-Zahlungen im Forecast, Rücklage und Fristen | nichts | klein bis mittel | vor dem 01.01. |
| **P3** | Morgenbericht: Renner ausverkauft, Marktwert-Sprünge, Steuer-Termine | Entwurf | mittel | Dezember/Januar |
| **P4** | Anzeigen: Satz je Angebot in ±1-Punkt-Schritten (max. 10 %), ROAS-Verlauf, Ehrlichkeitsprobe | Kampagnenbericht (CSV) | mittel bis groß | Januar |
| **P5** | Angebots-Check: ohne Klick, Klicks ohne Verkauf, Titel | Traffic-Bericht (CSV), Entwurf | mittel | Januar |
| **P6** | Preisvorschlag in 1-€-Schritten beim Nachkauf, Kleinpreis-Test, Abverkauf Ladenhüter im 1. Quartal | P1 | mittel | Anfang Januar |
| **P7** | Einkauf: Belegquote und Faustregel „privat lohnt bis“ | Belege im Steuer-Reiter | klein | Januar |
| **P8** | eBay-API: Testprogramm | Entwicklerzugang | groß, in Stufen | sobald der Zugang steht |
| **P9** | Test-Baustein (Los, Vergleichsgruppe, Auswertung) und deine Tests | – | mittel | ab Januar |

Empfohlene Reihenfolge: **P1, P2** (Steuer vor Neujahr), dann **P3** und **P6**, dann P4, P5, P7. P8 läuft parallel, sobald die Schlüssel da sind.

---

## P1 Umsatzsteuer: die drei Reste

Offene Punkte aus dem Bau der Umsatzsteuer (PR #1894):

1. **Verkaufsfenster beim Import** (`src/lib/pipeline/importPlan.ts`): Heute gilt die Regel nach Importdatum für das ganze Fenster. Neu: je Verkauf nach Verkaufsdatum (bis 31.12.2026 ohne, ab 01.01.2027 mit Umsatzsteuer), damit ein 365-Tage-Fenster im Januar nicht die ganze Historie mit 19 % belastet. Dafür die Fenster-Summen je Verkauf statt je Fenster rechnen (die `Sale`-Zeilen haben das Datum).
2. **DB II % und DB III %** (`src/lib/dashboard/viewModel.ts`, `kennzahlen.ts`): bei Regelbesteuerung durch den Nettoumsatz teilen statt durch den Bruttoumsatz.
3. **Kostenvorschau** in den Einstellungen und **Betriebszahlen-Karte**: zusätzlich eine Netto-Zeile ab 2027, die Brutto-Zeile bleibt für den Abgleich mit der eBay-Rechnung.

Prüfung: Tests für ein Fenster über den Jahreswechsel (Dezember-Verkäufe ohne, Januar-Verkäufe mit Umsatzsteuer); Fingerabdruck der bestehenden Tests bleibt grün.
Entscheidung Chris: keine.

## P2 USt-Zahlungen im Forecast, Rücklage und Fristen

**Gibt es schon:** Der Forecast rechnet die Zahllast je Monat (`src/lib/forecast/model.ts`). Der Steuer-Reiter zeigt je Quartal Umsatz, Vorsteuer, Zahllast und eine lineare Hochrechnung als „Rücklage fürs Quartal“ (`projectQuarter`), dazu offene Voranmeldungen mit Frist (`TaxDueBanner`).

**Fehlt:**
1. **Forecast-Zeile „USt-Zahlung“** im Monat der Zahlung statt im Monat der Entstehung: Q1 im April, Q2 im Juli, Q3 im Oktober, Q4 im Januar des Folgejahres. Mit Schalter **Dauerfristverlängerung** (je einen Monat später; für Quartalszahler ohne Sondervorauszahlung, die gibt es nur bei monatlicher Voranmeldung). Falls das Finanzamt im ersten Jahr monatliche Voranmeldung verlangt, rechnet der Schalter „monatlich“ die Zahlung je Monat (Sondervorauszahlung 1/11 der geschätzten Jahreszahllast im Februar, mit dem Dezember verrechnet). Dazu eine Zeile „Kontostand nach Steuer“, damit sichtbar wird, wann das Geld abfließt.
2. **Rücklage-Konto im Steuer-Reiter:** Soll (8 % vom Bruttoumsatz seit Quartalsbeginn), die Hochrechnung der Zahllast fürs ganze Quartal (heute linear nach Tagen, neu zusätzlich nach dem Monatsmuster des Forecasts, weil Dezember und Januar ungleich sind) und die Differenz „noch zurücklegen bis zur Frist“.
3. **Meldungen** (über den Morgenbericht P3, keine Einzelmeldung): am 1. des Monats „Rücklage für [Monat]: X €“, 14 Tage und 3 Tage vor jeder Frist „Voranmeldung [Quartal] fällig am …, Zahllast etwa X €“.

Dateien: `src/lib/forecast/model.ts` (Zahlungsmonat), `src/components/forecast/*` (Zeile), `src/lib/tax/quarter.ts` (Rücklage-Soll, Hochrechnung nach Muster), `src/app/steuer/page.tsx`.
Prüfung: Testfälle 2027 mit den Zahlen aus dem Plan (Abfluss 2027 etwa 1.444 €, Q4 2027 im Januar 2028), mit und ohne Dauerfristverlängerung.
**Entscheidung Chris:** Dauerfristverlängerung beantragen ja/nein? Als Quartalszahler kostet sie nichts und bringt je Voranmeldung einen Monat mehr Zeit (Antrag bis zum 10.04. für das 1. Quartal). Der Schalter kommt in jedem Fall, Voreinstellung „nein“, bis du es entschieden hast.

## P3 Morgenbericht

Ein Bericht am Morgen statt einzelner Meldungen (Chris: „viele Einzelmeldungen aufs Handy“ nicht).

**Gibt es schon:** täglicher Lauf um 0 Uhr (`src/instrumentation-node.ts`, `dailyRunDue`), Marktwert-Meldung ab ±25 % Trend gegen Ø 30 Tage mit 7 Tagen Sperre (`src/lib/market/priceAlert.ts`), Bestell-Meldungen (`src/lib/orders/notify.ts`), Nachbestell-Regeln (`src/lib/dashboard/reorder.ts`).

**Neu:**
- **Eine Meldung um 8 Uhr** mit Kurzzeile („2 Renner ausverkauft · 3 Marktwerte bewegt · Rücklage 140 €“), Tipp öffnet die Seite **„Heute“** mit allen Punkten.
- Regeln (nur die gewünschten, Startwerte):
  | Regel | Schwelle | Quelle |
  |---|---|---|
  | **Renner ausverkauft** | ≥ 4 Verkäufe in 365 Tagen und Bestand ≤ 1, nicht zurückgestellt, Artikel aktiv | `Sale`, `Article.stock`, `reorderSnoozeUntil` |
  | **Marktwert bewegt** | wie heute ±25 %, nur mit Bestand | `priceAlert.ts` wandert in den Bericht |
  | **Steuer** | Rücklage am 1., Fristen 14 und 3 Tage vorher | P2 |
  | **Kalender** | feste Termine, z. B. 17.03.2027 „Gebührenaktion endet 31.03., Preise für April prüfen“ | Liste in `AppSetting` |
- Neue Bestellungen bleiben Einzelmeldungen wie heute (die willst du sofort).
- Ein Tag ohne Punkt schickt nichts.

Dateien: neu `src/lib/report/morning.ts` (reine Rechnung, testbar), `src/app/heute/page.tsx`, Anpassung `instrumentation-node.ts` und `priceAlert.ts`.
Prüfung: Tests je Regel; ein Probelauf gegen den aktuellen Datenstand zeigt, wie viele Renner heute ausverkauft wären (Schwelle danach nachstellen).
**Entscheidung Chris:** Uhrzeit (Vorschlag 8 Uhr) und ob die Marktwert-Meldung wirklich in den Bericht wandern darf (dann nicht mehr sofort).

## P4 Anzeigen: Satz je Angebot in ±1-Punkt-Schritten, ROAS-Verlauf

Ziel: den **Sweetspot** je Angebot finden. So viel Werbung wie nötig für die Sichtbarkeit, aber nicht mehr, als der Deckungsbeitrag trägt. Höchstens 10 %. (Ein Punkt Satz ist etwa 185 bis 220 € im Jahr wert.)

**Gibt es schon:** Import des Kampagnenberichts (CSV) mit Impressionen, Klicks, Anzeigen- und organischen Verkäufen sowie der Gebühr je Angebot (`src/lib/traffic/campaign*.ts`), gemessener Satz je Bericht (`measuredAdRate`). Den eingestellten Satz je Angebot enthält der Bericht nicht.

**Neu:**
1. **Sollsatz je Angebot in LEC** (neue Tabelle `AdRate`: Angebot, Satz, seit, Grund, vorheriger Satz). Start: 9 % für alle (heutiger Deckel). Jede Änderung wird protokolliert und ist zurücknehmbar.
2. **Schritt-Regel**, ausgewertet bei jedem neuen Kampagnenbericht, je Angebot frühestens 14 Tage nach seiner letzten Änderung:
   - **Obergrenze aus dem DB:** Anzeigengebühr höchstens 35 % des DB II vor Anzeigen (nach Umsatzsteuer), höchstens 10 %, mindestens 2 %. Liegt der Satz darüber: **−1**.
   - **Sichtbarkeit fehlt** (Bestand vorhanden, Anzeigen-Impressionen je Tag gegen die Vorperiode um mindestens 30 % gefallen oder unter dem unteren Viertel der Preisklasse, kein Verkauf): **+1**. Kostet nur, wenn danach verkauft wird.
   - **Läuft gut** (mindestens 2 Verkäufe in der Periode): **−1 probeweise**. Fällt das Tempo danach um mindestens 25 %, geht es **+1** zurück und der Satz gilt 60 Tage als Sweetspot.
   - Sonst: halten. Ohne Bestand: halten.
   - **Bremse für alles:** Liegt das Gesamttempo unter 90 % der Basis (7,4 Stück je Tag über Anzeigen), gibt es keine −1-Schritte mehr, bis es sich erholt.
3. **Ausgabe:** Seite „Anzeigen“ mit Satz je Angebot, Vorschlag (+1, −1 oder halten) und Grund, dazu ein Export (eBay-Artikelnummer und Satz) für die Sammelbearbeitung im Seller Hub. Dafür braucht es eine Kampagne mit Satz je Angebot statt der dynamischen. Mit der Schnittstelle (P8, T6) setzt LEC die Sätze später selbst.
4. **ROAS-Verlauf:** Je Bericht ROAS (Anzeigenumsatz ÷ Gebühr), gemessener Satz, Anteil der Anzeigenverkäufe, organische und Anzeigen-Impressionen, Tempo je Tag; dazu Premium- und externe Anzeigenkosten aus dem Verkaufsbericht. Hinweis an der Zahl: Der ROAS ist bei Basis-Anzeigen fast 100 ÷ Satz. Aussagekräftiger ist das Tempo bei sinkendem Satz.
5. **Ehrlichkeitsprobe** (ab Februar, Start per Knopf): 50 Renner per Los in zwei Gruppen; Gruppe A 4 Wochen auf 2 %, Gruppe B normal; Vergleich Stück je Tag. Der Kern des Test-Bausteins (Los, Gruppen, Vergleich, `src/lib/experiments/`) entsteht hier; P9 ergänzt die Seite „Tests“ und die übrigen Tests.

Dateien: neu `src/lib/ads/` (Regel, Verlauf, rein und testbar), Migration `AdRate`, Seite `src/app/anzeigen/`, Export als CSV.
Prüfung: Tests der Schritt-Regel an Grenzfällen (4,99 €, 12 €, Renner, ohne Bestand, Bremse).

## P5 Angebots-Check

**Gibt es schon:** Aufgabe „Preis ändern“ für Angebote mit 30+ Aufrufen ohne Verkauf, „Auslisten“ für 90 Tage ohne Aufruf, Namensprüfung gegen den Set-Code (`codeNameDe`).

**Neu:** Aufgabe **„Angebot prüfen“** mit Grund je Zeile:
- **Gesehen, nie geklickt** (Impressionen ≥ Schwelle, 0 Klicks; Stand 02.12. 401 Angebote): Titel und Artikelmerkmale prüfen. LEC prüft den eBay-Titel auf Set-Code, Seltenheit, Sprache („Deutsch“) und Zustand und zeigt, was fehlt.
- **Geklickt, nicht gekauft** (≥ 15 Klicks, kein Verkauf; Stand 02.12. 85 Angebote): Preis gegen Marktwert, dann Foto und Zustand.
- Erledigt-Haken je Zeile mit Datum; nach 30 Tagen zeigt LEC, ob sich Klicks oder Verkäufe geändert haben.

Dateien: `src/lib/dashboard/tasks.ts` (neue Aufgabe), neu `src/lib/traffic/titleCheck.ts`, Erledigt-Vermerk in `AppSetting` oder eigener Tabelle (Migration nötig, falls eigene Tabelle).
Prüfung: Tests für die Titelprüfung an echten Titeln aus `EbayListingFact`.
Entscheidung Chris: keine; Entwurf vorher.

## P6 Preise in 1-€-Schritten und Abverkauf Ladenhüter

**Regel (Chris):** Preise nur in Schritten von 1 € ändern (4,99 → 5,99). Chris passt Preise ohnehin spätestens beim Nachkauf an.

**Preisvorschlag beim Nachkaufen:**
- In der Nachbestell-Ansicht und im Artikel je Karte ein Vorschlag **+1 €, −1 € oder halten**: Richtung aus dem empfohlenen VK (Preis-Korridor nach Umsatzsteuer) und dem Tempo, immer nur ein Schritt.
- Ladenhüter nicht anheben (sonst 30 Tage keine Rabattaktion).
- Dazu eine Liste aller Artikel mit Vorschlag ≠ halten für eine Preisrunde Anfang Januar.

**Test Kleinpreise:** etwa 40 Karten zu 4,99 € per Los auf 5,99 €, der Rest bleibt; nach 6 Wochen DB je Tag beider Gruppen vergleichen (Test-Baustein P9). Erst dann entscheiden.

**Abverkauf im 1. Quartal** (Gebührenaktion bis 31.03.: 4,9 % + 0,10 €):
- Liste der Ladenhüter mit Bestand: nie verkauft oder letzter Verkauf vor über 365 Tagen, gebundenes Geld zum EK, Marktwert.
- Vorschlag je Karte: Preisnachlass im Februar über eine Aktion (nicht über den Preis), Bündel oder auslisten.
- Das frei werdende Geld fließt in die 119 Artikel mit 80 % des DB (Nachbestell-Liste).

Dateien: neu `src/lib/pricing/priceStep.ts`, `src/lib/dashboard/clearance.ts`, Anzeige in Nachbestellen, Artikel und Sortiment.
Bündel nach Archetyp: braucht den Archetyp je Karte (YGOPRODeck liefert ihn, LEC holt heute nur den Namen); als Erweiterung später.

## P7 Einkauf

- **Belegquote je Monat** im Steuer-Reiter: Wareneinkauf mit Umsatzsteuer-Rechnung (Belege „Händler“) gegen den gesamten Wareneinkauf aus der EÜR. Ziel über 75 %; jeder Punkt mehr senkt die Zahllast. Annahme in der Kalkulation (heute fest 50 %) danach aus dem Ist nachstellen.
- **Faustregel im Nachbestellen:** neben dem Händlerpreis „privat lohnt bis X €“ (Händlerpreis ÷ 1,19, also 16 % günstiger).
- Die `Purchase`-Tabelle wird heute von keinem Import gefüllt; das bleibt so, die Quote kommt aus den Belegen.

Dateien: `src/lib/tax/quarter.ts`, `src/app/steuer/page.tsx`, Nachbestell-Ansicht.
Entscheidung Chris: keine.

## P8 eBay-API: Testprogramm

Kein Monatsplan (Chris, 05.12.): Sobald der Zugang steht, wird der Reihe nach getestet. Jeder Test hat ein Abbruchkriterium.

**Vorbereitet (ohne Schlüssel gebaut, 05.12.):** Einstellungen, Karte „eBay-Schnittstelle“: App-ID, Cert-ID und RuName eintragen (verschlüsselt in `IntegrationSecret`, Schlüssel `ebay`, im Browser nur die letzten vier Zeichen), Knopf „Mit eBay verbinden“ (`/api/ebay/connect`, Rückruf `/api/ebay/callback`, `state` gegen Fälschung, 15 Minuten gültig), LEC erneuert das Access-Token (2 h) aus dem Refresh-Token (etwa 18 Monate) selbst, Status mit Ablaufdatum. Knopf „T1 testen“ (`/api/ebay/test`): `GetMyeBaySelling`, alle aktiven Angebote seitenweise, Abgleich mit `Article.ebayItemId` (zugeordnet, nur LEC, nur eBay, Beobachter-Summe), Ergebnis in `AppSetting`. Darunter die Testliste T1 bis T10 mit Status und Notiz von Hand. Code: `src/lib/ebay/` (`credentials`, `oauth`, `trading`, `t1`, `testplan`). Kein Aufruf in Tests (fetch gemockt), nichts schreibt bei eBay außer dem Token-Tausch. Endpunkte und Header nach bestem Wissen gebaut, die eBay-Doku war nicht erreichbar: erster echter Lauf prüft sie.
**Kampagnenzahlen automatisch (P8b, 05.12.):** Chris: „Das soll ja über die eBay-Anbindung dann gehen, damit ich das nicht machen muss.“ Sobald LEC mit eBay verbunden ist, holt es die Anzeigenzahlen alle 14 Tage selbst (letzte 14 Tage, Ende gestern; stündlicher Takt in `instrumentation-node.ts` prüft die Fälligkeit, nach einem Fehler frühestens nach 6 Stunden wieder). Quellen: Anzeigenbericht je Angebot (Marketing API `ad_report_task`, TSV, `src/lib/ebay/marketing.ts`), Traffic je Angebot (Analytics `traffic_report`, 200 Angebote je Aufruf, `analytics.ts`), aktive Angebote mit Preis und Bestand (`GetMyeBaySelling`) und die eigenen Verkäufe aus `Sale`. `campaignFromApi.ts` baut daraus denselben `CampaignReport` wie der CSV-Import (organisch = gesamt minus Anzeigen, nie negativ); `snapshot.ts` und die Anzeigen-Regel laufen unverändert. Die Artikel-Felder (`adImpressions` usw.) schreibt der Abruf nur bei einem Zeitraum ab 60 Tagen wie ein voller Import, sonst nur den Schnappschuss. Gibt es für denselben Zeitraum schon einen CSV-Schnappschuss, bleibt er, und auf `/anzeigen` steht eine Gegenüberstellung (T3). Stand und letzter Fehler in `AppSetting` `ebay.adsSync`; Knopf „Jetzt abrufen“ auf `/anzeigen` und in der Karte „eBay-Schnittstelle“. Morgenbericht: Läuft der Abruf, entfällt „Kampagnenbericht neu hochladen“; scheitert er, steht täglich „Automatischer Abruf der Anzeigenzahlen fehlgeschlagen: …“. Der CSV-Weg bleibt als Rückfall. **Mit dem ersten echten Lauf zu prüfen:** Kennzahl- und Spaltennamen des Anzeigenberichts (`METRIC_KEYS`, `COLS` in `marketing.ts`), Filter und Antwortform des Traffic-Berichts (`analytics.ts`); die Doku-Seiten waren nur teilweise lesbar.
**Als Nächstes mit Schlüsseln:** T2 Analytics (`getTrafficReport`, Limit 100 Abrufe am Tag), T3 Anzeigenberichte (Marketing, `createReportTask`/`getReport`), T4 Finances `getTransactions` mit digitaler Signatur, danach T5.

**Vorbereitung, sobald die Schlüssel da sind:**
- Schlüssel und Token liegen in der Tabelle `IntegrationSecret` (gibt es schon für Billbee), nie im Repo. Einrichtung über die Einstellungen-Seite.
- OAuth-Anmeldung einmal im Browser; LEC erneuert den Token selbst.
- Digitale Signatur für Finances.

| # | Test | Erfolg, wenn … | Abbruch, wenn … |
|---|---|---|---|
| T1 | Anmelden, eigene Angebote lesen (`GetMyeBaySelling`) | Artikelnummern decken sich mit `Article.ebayItemId` | – |
| T2 | Traffic je Angebot (Analytics) | Zahlen gleich dem Seller Hub (±5 %) | Limit 100 Abrufe/Tag reicht nicht |
| T3 | Anzeigenbericht täglich (Marketing, Berichte) | gleich dem CSV vom Monatsende | – |
| T4 | Gebühren je Bestellung (Finances) | Summe gleich der eBay-Monatsrechnung ohne Steuer | Signatur scheitert |
| T5 | Vorgeschlagener Satz (Recommendation) | Wert je Angebot vorhanden | – |
| T6 | **Satz an 5 Angeboten ändern**, nach 24 h zurück | Satz im Seller Hub sichtbar, Billbee ändert nichts | Billbee oder eBay setzt zurück |
| T7 | Preisnachlass-Aktion an 3 Ladenhütern | Aktion läuft, Streichpreis korrekt | Billbee-Angebote nicht aktionsfähig |
| T8 | Mengenrabatt an einer Gruppe | Artikel je Bestellung steigen | – |
| T9 | Angebot an Beobachter an 3 Angeboten | Angebot geht raus | Billbee-Angebote nicht zulässig |
| T10 | **Preis an 5 Angeboten ändern**, Meldung `ItemRevised` | Preis bleibt, Billbee schreibt nicht zurück | Billbee überschreibt (dann nie automatisch) |

Nach T1 bis T5 wird der monatliche CSV-Import ersetzt und die echten Gebühren je Bestellung fließen in die Bestellbewertung. Nach T6 kommt der Satz je Angebot automatisch (P4 ohne Seller Hub) samt Wächter (Gebühr der Woche über 10,5 % oder Tempo unter 90 % der Basis). Schreiben (T6 bis T10) erst nach zwei Wochen Lesen ohne Abweichung.
Nie: Bestand aus LEC setzen; Preise aus eBay-Konkurrenzdaten.
**Billbee und die Abschaltung am 30.06.2027** (`GetOrders`, `CompleteSale`, `GetItemTransactions`, amtlich auf der eBay-Seite zu abgekündigten Schnittstellen): Antwort von Billbee abwarten; ohne klare Antwort bis Ende März wird ein Notweg geprüft (Bestellungen über die Fulfillment-Schnittstelle direkt in LEC).

## P9 Test-Baustein und deine Tests

Ein gemeinsamer Baustein für alle Tests: Gruppen per Los, Start und Ende, Vergleich Stück, Umsatz und DB je Tag gegen die Vergleichsgruppe und gegen die eigenen Wochen davor. Seite „Tests“ mit laufenden und abgeschlossenen Tests. Genutzt von der Ehrlichkeitsprobe (P4) und dem Kleinpreis-Test (P6).

| Test | Dauer | LEC liefert |
|---|---|---|
| Auslandsporto unter 20 €: 3,99 € statt 6,99 € (Österreich, Schweiz) | 8 Wochen | Auslandsumsatz vorher/nachher |
| „Deutsch“ im Titel bei 50 Angeboten, wo die 80 Zeichen reichen | 6 Wochen | Liste der 50 (per Los, mit Vergleichsgruppe) |
| Preisvorschläge: prüfen, ob bei einzelnen Angeboten noch an | einmal | – |
| Eine Schweiz-Bestellung in Billbee: steckt die Schweizer Steuer im Betrag? | einmal | – |

## Bau

Reihenfolge: P1 und P2, dann P3 und P4, dann P5, P6 und P7, dann P8 (Vorbereitung ohne Schlüssel: Einstellungen, Anmeldung, Verbindungstest) und P9. Jede Welle als eigene PR, gemergt nach grüner Prüfung.
