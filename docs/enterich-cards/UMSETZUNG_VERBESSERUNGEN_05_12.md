# Umsetzung der Verbesserungen 2027 (vorbereitet 05.12.2026)

Auftrag (Chris, 05.12.2026): „Bereite es mal vor, deine Vorschläge umzusetzen, die wir besser machen können.“
Grundlage: `PLAN_2027_STEUER_UND_EBAY_API_05_12.md` (Recherche, Entscheidungen Chris) und ein Abgleich mit dem LEC-Code vom 05.12.
**Nichts hiervon ist gebaut.** Jedes Paket ist so beschrieben, dass es nach Chris' „bau das“ direkt umgesetzt werden kann: Ziel, was es schon gibt, was neu kommt (Dateien), Prüfung, Aufwand, offene Entscheidung.
Pakete mit neuer Oberfläche (P3, P5) bekommen vor dem Bau einen Entwurf zum Ansehen.

## Übersicht

| Paket | Was | Braucht | Aufwand | Wann |
|---|---|---|---|---|
| **P1** | Umsatzsteuer: die drei Reste | nichts | klein | vor dem 01.01. |
| **P2** | USt-Zahlungen im Forecast, Rücklage und Fristen | nichts | klein bis mittel | vor dem 01.01. |
| **P3** | Morgenbericht: Renner ausverkauft, Marktwert-Sprünge, Steuer-Termine | Entwurf | mittel | Dezember/Januar |
| **P4** | Anzeigen ohne API: drei Satzstufen, Ehrlichkeitsprobe | Anzeigenbericht (CSV) | mittel | Januar |
| **P5** | Angebots-Check: ohne Klick, Klicks ohne Verkauf, Titel | Traffic-Bericht (CSV), Entwurf | mittel | Januar |
| **P6** | Preisrunde Januar und Abverkauf Ladenhüter im 1. Quartal | P1 | mittel | Anfang Januar |
| **P7** | Einkauf: Belegquote und Faustregel „privat lohnt bis“ | Belege im Steuer-Reiter | klein | Januar |
| **P8** | eBay-API: Testprogramm | Entwicklerzugang | groß, in Stufen | sobald der Zugang steht |
| **P9** | Tests, die du machst (ohne Programmierung) | LEC liefert die Listen | – | ab Januar |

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

## P4 Anzeigen ohne API

Ziel: Schnitt des Anzeigensatzes 1 bis 2 Punkte niedriger, ohne Verkäufe zu verlieren. Ein Punkt weniger bringt etwa 185 € im Jahr.

**Gibt es schon:** Import des Kampagnenberichts (CSV) mit Klicks, Verkäufen und Gebühr je Angebot (`src/lib/traffic/campaign*.ts`, `buildAdInfo`), Traffic je Angebot (`assess.ts`), DB je Artikel (ab P1 nach Umsatzsteuer).

**Neu:**
1. **Drei Satzstufen** je Angebot aus dem DB nach Umsatzsteuer:
   - Anzeigengebühr höchstens 35 % des DB II vor Anzeigen, daraus der Höchstsatz je Angebot.
   - Stufe **niedrig 3 %** (Kleinpreise, Renner mit starker organischer Klickrate), **mittel 6 %**, **hoch 9 %** (ab 12 € mit gutem DB, Abverkauf).
   - Ausgabe als Liste je Stufe mit eBay-Artikelnummern zum Übertragen in drei Kampagnen mit festem Satz im Seller Hub.
2. **Ehrlichkeitsprobe:** 50 Renner, per Los in zwei Gruppen zu 25 geteilt; Gruppe A 4 Wochen ohne Anzeige, Gruppe B normal. LEC vergleicht danach Stück je Tag beider Gruppen gegen die eigenen 4 Wochen davor. Das Los vermeidet, dass nur die ohnehin starken Karten in einer Gruppe landen.
3. **Auswertung nach 4 Wochen** auf einer Seite: Gebühr, Stück und DB je Stufe gegen vorher.

Dateien: neu `src/lib/ads/tiers.ts` und `src/lib/ads/honesty.ts` (rein, testbar), Liste im Sortiment als neuer Reiter „Anzeigen“ mit Export.
Prüfung: Tests für die Stufenwahl an Grenzfällen (4,99 €, 12 €, Renner).
**Entscheidung Chris:** Satzwerte der Stufen; ob die Ehrlichkeitsprobe im Januar oder erst ab Februar läuft (Januar ist durch die Preisrunde gestört).
Einschränkung: Der Wächter „Anzeigengebühr der Woche“ braucht tägliche Zahlen und kommt erst mit P8.

## P5 Angebots-Check

**Gibt es schon:** Aufgabe „Preis ändern“ für Angebote mit 30+ Aufrufen ohne Verkauf, „Auslisten“ für 90 Tage ohne Aufruf, Namensprüfung gegen den Set-Code (`codeNameDe`).

**Neu:** Aufgabe **„Angebot prüfen“** mit Grund je Zeile:
- **Gesehen, nie geklickt** (Impressionen ≥ Schwelle, 0 Klicks; Stand 02.12. 401 Angebote): Titel und Artikelmerkmale prüfen. LEC prüft den eBay-Titel auf Set-Code, Seltenheit, Sprache („Deutsch“) und Zustand und zeigt, was fehlt.
- **Geklickt, nicht gekauft** (≥ 15 Klicks, kein Verkauf; Stand 02.12. 85 Angebote): Preis gegen Marktwert, dann Foto und Zustand.
- Erledigt-Haken je Zeile mit Datum; nach 30 Tagen zeigt LEC, ob sich Klicks oder Verkäufe geändert haben.

Dateien: `src/lib/dashboard/tasks.ts` (neue Aufgabe), neu `src/lib/traffic/titleCheck.ts`, Erledigt-Vermerk in `AppSetting` oder eigener Tabelle (Migration nötig, falls eigene Tabelle).
Prüfung: Tests für die Titelprüfung an echten Titeln aus `EbayListingFact`.
Entscheidung Chris: keine; Entwurf vorher.

## P6 Preisrunde Januar und Abverkauf Ladenhüter

**Preisrunde (Liste 1.2 aus dem Plan):**
- Je Artikel ein Vorschlag nach P1: Renner mit Tempo +3 bis 5 %, Ladenhüter **nicht anfassen** (sonst 30 Tage keine Rabattaktion), Kleinpreise 4,99 € bleiben.
- **Test Kleinpreise:** eine Gruppe von etwa 40 Karten zu 4,99 € per Los auf 5,49 €, der Rest bleibt; nach 6 Wochen DB je Tag beider Gruppen vergleichen. Erst dann entscheiden, nicht pauschal.
- Ausgabe als Liste zum Abarbeiten (Billbee bleibt der Ort der Preisänderung, bis P8 Stufe 4 steht).

**Abverkauf im 1. Quartal** (Gebührenaktion bis 31.03.: 4,9 % + 0,10 €):
- Liste der Ladenhüter mit Bestand: nie verkauft oder letzter Verkauf vor über 365 Tagen, gebundenes Geld zum EK, Marktwert.
- Vorschlag je Karte: Preisnachlass im Februar (über eine Aktion, nicht über den Preis), Bündel, oder auslisten.
- Das frei werdende Geld fließt in die 119 Artikel mit 80 % des DB (Nachbestell-Liste).

Dateien: neu `src/lib/pricing/round2027.ts`, `src/lib/dashboard/clearance.ts`, Reiter im Sortiment.
**Entscheidung Chris:** Prozente der Preisrunde und ob der Kleinpreis-Test läuft.
Bündel nach Archetyp: braucht den Archetyp je Karte (YGOPRODeck liefert ihn, LEC holt heute nur den Namen); als Erweiterung später.

## P7 Einkauf

- **Belegquote je Monat** im Steuer-Reiter: Wareneinkauf mit Umsatzsteuer-Rechnung (Belege „Händler“) gegen den gesamten Wareneinkauf aus der EÜR. Ziel über 75 %; jeder Punkt mehr senkt die Zahllast. Annahme in der Kalkulation (heute fest 50 %) danach aus dem Ist nachstellen.
- **Faustregel im Nachbestellen:** neben dem Händlerpreis „privat lohnt bis X €“ (Händlerpreis ÷ 1,19, also 16 % günstiger).
- Die `Purchase`-Tabelle wird heute von keinem Import gefüllt; das bleibt so, die Quote kommt aus den Belegen.

Dateien: `src/lib/tax/quarter.ts`, `src/app/steuer/page.tsx`, Nachbestell-Ansicht.
Entscheidung Chris: keine.

## P8 eBay-API: Testprogramm

Kein Monatsplan (Chris, 05.12.): Sobald der Zugang steht, wird der Reihe nach getestet. Jeder Test hat ein Abbruchkriterium.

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

## P9 Tests, die du machst (LEC liefert die Listen)

| Test | Dauer | LEC liefert |
|---|---|---|
| Auslandsporto unter 20 €: 3,99 € statt 6,99 € (Österreich, Schweiz) | 8 Wochen | Auslandsumsatz vorher/nachher |
| „Deutsch“ im Titel bei 50 Angeboten, wo die 80 Zeichen reichen | 6 Wochen | Liste der 50 (per Los, mit Vergleichsgruppe) |
| Preisvorschläge: prüfen, ob bei einzelnen Angeboten noch an | einmal | – |
| Eine Schweiz-Bestellung in Billbee: steckt die Schweizer Steuer im Betrag? | einmal | – |
| Premium-Anzeigen (Kosten je Klick) nur an 10 Top-Karten, 3 € am Tag | 4 Wochen | Auswertung |

## Was ich vor dem Bau von dir brauche

1. „Bau das“ je Paket (oder „alle in der Reihenfolge“).
2. P2: Dauerfristverlängerung ja/nein (der Schalter kommt so oder so; als Quartalszahler ohne Sondervorauszahlung).
3. P3: Uhrzeit des Morgenberichts; Marktwert-Meldung in den Bericht oder weiter sofort.
4. P4: Satzwerte der drei Stufen; Start der Ehrlichkeitsprobe.
5. P6: Prozente der Preisrunde; Kleinpreis-Test ja/nein.
