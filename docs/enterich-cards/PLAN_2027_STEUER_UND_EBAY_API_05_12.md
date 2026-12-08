# Plan 2027: Steuer begleiten, Konto wachsen lassen, eBay-API (Stand 05.12.2026)

Auftrag (Chris, 05.12.2026): „überprüfe, wie du mir zur Seite stehen kannst beim Verarbeiten und Tracken der Steuer, mit Forecast, Bestellungen usw. … als Plan für wenn das eBay-Entwicklerkonto bereitsteht … wir müssen das Konto echt boosten.“
Grundlage: zwei Agenten-Berichte (eBay-Schnittstellen mit Quellen, Wachstumsideen aus den LEC-Dokumenten) und der Code von LEC. **Schätzungen sind als solche markiert.** Nichts davon ist gebaut, außer wo „gebaut“ steht.
**Umsetzung vorbereitet:** `UMSETZUNG_VERBESSERUNGEN_05_12.md` (Pakete P1 bis P9, je mit Dateien, Prüfung und offener Entscheidung).

> **Steuer überholt am 08.12.2026:** Ab 01.01.2027 gilt nicht mehr „19 % auf alles“, sondern die Differenzbesteuerung mit zwei Töpfen (Entscheidung in `WECHSEL_REGELBESTEUERUNG_CHECKLISTE.md`, Abschnitt 00; Konzept `DIFFERENZBESTEUERUNG_KONZEPT_08_12.md`). Der Teil zur eBay-API gilt weiter.

## 0. Kurzfassung

1. **Gewinn kommt 2027 aus Preis, Einkauf und Anzeigensatz, nicht aus Menge.** Nach 19 % Umsatzsteuer bleiben von einem zusätzlichen Euro Umsatz nur etwa 12 bis 29 ct Gewinn. Ein Punkt weniger Wareneinkaufs- oder Gebührenquote wiegt so viel wie etwa 4 % Wachstum.
2. **Vor dem 01.01.2027 Pflicht:** LEC rechnet Marge, Verlust-Markierung, empfohlenen VK und Nachbestell-Urteil noch als Kleinunternehmer (ohne Umsatzsteuer). Ab 01.01. geht von 4,99 € etwa 0,80 € Umsatzsteuer weg. Das muss vor Neujahr umgebaut sein, sonst steuert LEC mit falschen Gewinnen.
3. **Die eBay-API geht mit den Billbee-Listings.** Anzeigensatz je Artikel, Rabattaktionen, Angebote an Beobachter, Traffic und Gebühren laufen alle über die Artikelnummer; eine Umstellung der Listings ist nicht nötig. Die API kostet nichts; die Tageslimits reichen bei 1.600 Angeboten mit großem Abstand.
4. **Zwei harte Grenzen:** Preise aus eBay-Konkurrenzdaten zu berechnen verbietet die eBay-API-Lizenz (Marktwert bleibt Cardmarket). Und auf eBay.de sperrt jede eigene Preisänderung Rabattaktionen für 30 Tage (Preisangabenverordnung).
5. **Billbee bleibt vorerst** (Steuerwechsel, Listings, Lexoffice). Billbee kostet bei gut 140 Bestellungen im Monat etwa 3,5 % des durchschnittlichen Bestellwerts. Ob LEC es ab Mitte 2027 mit der eBay-API ersetzen kann, prüfen wir nach dem ersten Quartal.

## Entscheidungen Chris (05.12.2026, Nachtrag)

- **eBay-API:** Die Stufen sind keine feste Monatsplanung. Sobald der Zugang steht, alles der Reihe nach **testen**, was damit geht (lesen, Anzeigensatz, Aktionen, Preise), damit wir künftig genauer steuern können.
- **Anzeigensatz:** darf Claude steuern; Ziel: Schnitt um 1 bis 2 Punkte senken.
- **Preise:** Chris holt 2027 weiter das Maximum heraus, was geht.
- **Einkauf:** mit Rechnung, oder etwa 30 % mehr Bündelbestellungen (2 bis 3 Artikel statt 1).
- **Warenkorb:** lief die letzten Jahre gut und soll weiter steigen; die Zahl der Bestellungen ist dafür zurückgegangen.
- **Prüfläufe (Abschnitt 3):** gewünscht sind **Renner ausverkauft** und **starke Marktwert-Bewegung nach unten oder oben** (die bestehende Meldung ab ±25 % Trend gegen Ø 30 Tage deckt das ab). **Nicht** gewünscht: VK unter Markt (nicht belastbar genug, arbeitet Chris selbst durch), Verlust-Bestellungen und nicht versendete Bestellungen (macht eBay).
- **Wichtig:** laufend tracken, wie hoch die Umsatzsteuer-Zahlung im Quartal vermutlich wird (Hochrechnung des laufenden Quartals mit Fälligkeit).
- **Kleinpreise:** Solange der DB positiv ist, trägt eine Karte zu den Fixkosten bei; kein Verlust.

## 1. Vor dem 01.01.2027

| # | Was | Wer | Stand |
|---|---|---|---|
| 1.1 | **Umsatzsteuer in der LEC-Kalkulation:** Verkäufe ab 01.01.2027 netto (÷ 1,19), Vorsteuer auf eBay-Gebühren und Material abziehbar, EK mit Rechnung netto. Betrifft Marge je Bestellung, Verlust, Sterne, empfohlenen VK, Mindestpreis, Nachbestell-Urteil, Top/Flop, Kennzahlen. Stichtag nach Verkaufsdatum, Verkäufe bis 31.12. bleiben ohne Steuer. | Claude | offen, **höchste Priorität** |
| 1.2 | **Preisplan 2027 als Liste aus LEC:** neuer VK je Artikel nach 1.1; Renner stärker, Ladenhüter gar nicht anheben. Karten zu 4,99 € bleiben mit positivem DB (Schätzung etwa 0,84 € nach Ende der Gebührenaktion, EK um 1 €) ein Beitrag zu den Fixkosten, also **kein Verlust** (Chris, 05.12.: „solange DB positiv ist, hilft es die Fixkosten zu decken“; oft als Synergiekarte mitbestellt, dann teilt sie sich Porto und Bestellgebühr). Offen ist nur, ob 5,49 oder 5,99 € mehr DB bringt, als an Stückzahl verloren geht: **Test an einer Gruppe**, nicht pauschal. Entscheidung Chris nach den Zahlen aus 1.1. | Claude Liste, Chris Entscheidung | offen |
| 1.3 | **Forecast-Zeile „USt-Zahlung“** mit den Fälligkeiten (Q1 10.04., Q2 10.07., Q3 10.10., Q4 10.01. des Folgejahres, mit Dauerfristverlängerung je einen Monat später). 2027 fließen etwa 1.444 € ab, das 4. Quartal (etwa 546 €) erst 2028. | Claude | offen |
| 1.4 | **Billbee umstellen:** Kleinunternehmer aus, Artikel **und Versandkosten** 19 %, Auslandsländer 19 %, Rechnungsvorlage mit Steuernummer. Gutschriften für Bestellungen aus 2026 dürfen keine 19 % tragen. Eine Schweiz-Bestellung prüfen: Steckt eBays Schweizer Steuer (8,1 %) im Gesamtbetrag? | Chris | offen |
| 1.5 | **Lexoffice:** Kleinunternehmer aus, Istversteuerung beim Finanzamt beantragen und einstellen; eBay-Auszahlungen mit Differenzgrund „Gebühren mit Steuer“, eBay-Monatsrechnung als Beleg. | Chris | offen |
| 1.6 | **Bei Billbee nachfragen:** Überschreibt Billbee Preis oder Umsatzsteuer eines eBay-Angebots, wenn LEC ihn über die eBay-API ändert? eBay schaltet `GetOrders` am 30.06.2027 ab; ist Billbees Bestellimport darauf vorbereitet? | Chris (Support-Ticket) | offen |
| 1.7 | Dezember-Bestellungen bis 31.12. verschicken (Lieferdatum entscheidet über den Steuersatz). | Chris | – |

## 2. Steuer laufend begleiten (ohne eBay-API)

- **Rücklage:** 8 % vom Bruttoumsatz jedes Monats (Modell 7,4 % für 2027 und 7,5 % für 2028, Puffer für Eigenverbrauch und weniger Rechnungen beim Einkauf). Meldung am 1. jedes Monats mit dem Betrag.
- **Quartalspaket für die Voranmeldung:** Der Steuer-Reiter (gebaut, PR #1884) liefert Umsatz 19 %, Vorsteuer aus den Belegen und die Zahllast je Quartal. Erinnerung 14 Tage vor jeder Frist; Abgleich mit Lexoffice.
- **Belegquote je Monat:** Anteil Wareneinkauf mit Umsatzsteuer-Rechnung (Ziel über 75 %). Jeder Punkt mehr senkt die Zahllast. Faustregel beim Einkauf: Ein privater Verkäufer lohnt nur, wenn er mindestens 16 % günstiger ist als ein Händler mit Rechnung.
- **Forecast gegen Ist** (Ampel aus `FORECAST_CONTROLLING_02_12.md`); nach dem 1. Quartal Satz und Vorsteueranteile mit den echten Zahlen nachstellen.
- **Offen beim Finanzamt:** Turnus der Voranmeldung im ersten Jahr nach dem Wechsel (Zahllast etwa 2.000 €, genau an der Grenze zur Befreiung).
- **Wiedervorlagen:** 14.06.2027 Differenzbesteuerung für 2028 (Termin steht).

## 3. Tägliche Prüfläufe mit Meldung (ohne eBay-API, sofort baubar)

Ein Sammelbericht am Morgen statt vieler Einzelmeldungen (Push und `dailyRun.ts` sind vorhanden; heute melden neue Bestellungen und Marktpreis-Sprünge ab 25 %).

| Regel | Schwelle (Startwert) | Wozu |
|---|---|---|
| VK unter Markt | Bestand > 0 und VK < 0,85 × Marktwert, die 5 mit dem größten Abstand in € | Geld nicht liegen lassen |
| Renner ausverkauft | ≥ 4 Verkäufe in 365 Tagen und Bestand ≤ 1 | Nachkauf, bevor Umsatz fehlt |
| Marktwert fällt | Ø 7 Tage ≥ 20 % unter Ø 30 Tage, Bestand > 0 | Preis senken, bevor andere es tun |
| Verlust-Bestellungen | DB II < 0 in den letzten 7 Tagen (nach 1.1 mit Steuer) | Preis prüfen |
| Nicht versendet | Bestellung älter als 24 h ohne Versand | Status als Top-Verkäufer schützen |
| Rücklage | am 1. des Monats | Steuer |
| Fester Kalender | 17.03.2027: Gebührenaktion endet am 31.03., Preise für April prüfen | |

## 4. Fahrplan eBay-API (sobald das Entwicklerkonto steht)

### Stufe 0: Einrichtung (1 bis 2 Tage)
- App-Schlüssel (Produktion) in `deploy`-Umgebung von LEC, nie ins Repo; OAuth-Nutzertoken mit Scopes `sell.marketing`, `sell.analytics.readonly`, `sell.finances`, `sell.inventory` (nur Berechtigung für Recommendation und Negotiation, **keine Umstellung der Listings**), `commerce.notification.subscription`.
- **Digitale Signatur** für die Finances API und `GetAccount` (Pflicht für EU-Verkäufer).
- Erst **nur lesen**, schreiben erst nach zwei Wochen Abgleich mit dem Seller Hub.

### Stufe 1: Lesen (Januar)
| Was | Aufruf | Aufrufe je Tag (Limit) |
|---|---|---|
| Anzeigen je Angebot (Klicks, Verkäufe, Gebühr) täglich statt CSV am 29. | `createReportTask` / `getReport`, LISTING_PERFORMANCE_REPORT | etwa 4 (200 je Stunde) |
| Impressionen, Aufrufe, CTR, Conversion je Angebot | Analytics `getTrafficReport`, 200 Angebote je Aufruf | 8 (**100**, engstes Limit) |
| Beobachter je Angebot | Trading `GetMyeBaySelling` mit WatchCount | 8 (5.000) |
| Vorgeschlagener Anzeigensatz | Recommendation `findListingRecommendations`, 500 je Aufruf | 4 (5.000) |
| Gebühren je Bestellung, Auszahlungen | Finances `getTransactions`, `getPayouts` | etwa 5 (15.000) |
| Servicestatus, Fälle | `getSellerStandardsProfile`, `getCustomerServiceMetric` | 2 (100/400) |

Damit ersetzt LEC den monatlichen Traffic- und Kampagnen-Import und füllt TODO Punkt 7 (echte Gebühren je Bestellung statt Pauschale). Die Umsatzsteuer auf eBay-Gebühren steht nicht in der Finances API; dafür bleibt die eBay-Monatsrechnung (Lexoffice).

### Stufe 2: Anzeigensatz je Angebot (Februar)
- Aufrufe: `bulkUpdateAdsBidByListingId` (500 je Aufruf, Satz 2,0 bis 100 % mit einer Nachkommastelle), `bulkUpdateAdsStatusByListingId` zum Pausieren. Eine Kampagne mit festem Satz statt dynamischem, damit LEC den Satz bestimmt.
- **Regel (Startwerte, nach 1.1 mit Steuer gerechnet):**
  - Anzeigengebühr höchstens 35 % des DB II vor Anzeigen; daraus Höchstsatz je Angebot, Rahmen 2 bis 9 %.
  - Renner mit starker organischer Klickrate: 4 bis 6 %.
  - Karten ab 12 € mit gutem DB: bis 9 %.
  - Abverkauf (Reiter „Auslaufen“): 4 Wochen erhöht, dann zurück.
  - Neu eingestellte Karten nach einem Set-Release: 2 Wochen erhöht.
- **Wächter:** Anzeigengebühr der letzten 7 Tage über 10,5 % des Anzeigenumsatzes oder Tempo unter 90 % der Basis (etwa 7,4 Stück bzw. 73 € je Tag) → Meldung; jede Änderung mit altem und neuem Satz protokolliert und mit einem Knopf zurücknehmbar.
- Erster Schritt ohne API möglich: drei Kampagnen im Seller Hub (niedrig, mittel, hoch), LEC liefert die Zuordnung als Liste.

### Stufe 3: Aktionen (März)
- **Preisnachlass** für Ladenhüter (`createItemPriceMarkdownPromotion`, bis 500 Artikel je Aktion). Voraussetzung: eBay-Shop-Abo (vorhanden) und 30 Tage ohne Preisänderung. **Deshalb Ladenhüter bei der Preisrunde im Januar nicht anfassen**, dann sind sie im Februar aktionsfähig.
- **Mengenrabatt** (2 Artikel −5 %, 3 Artikel −10 %, `createItemPromotion` VOLUME_DISCOUNT); Erfolg messen an Artikeln je Bestellung (heute 1,50). Jeder Zusatzartikel spart Porto und die feste Gebühr je Bestellung.
- **Angebot an Beobachter** (Negotiation API, mindestens 5 %, Laufzeit 2 Tage) nur für Ladenhüter mit Beobachtern. Preisvorschläge der Käufer (Best Offer) bleiben aus (Regel „kein Basar“). Dass das mit Billbee-Listings geht, ist wahrscheinlich, aber noch an einem Angebot zu testen.

### Stufe 4: Preise aus LEC schreiben (frühestens April, nach Billbee-Antwort 1.6)
- `ReviseInventoryStatus` ändert nur den Preis (Menge **nie** aus LEC, die gehört Billbee). Erst an 5 Testangeboten prüfen, ob Billbee zurückschreibt; Meldung `ItemRevised` abonnieren und gegen den Sollwert prüfen.
- Gezeigt = gebucht: LEC schreibt nur den Preis, den es auch als empfohlenen VK zeigt, und protokolliert jede Änderung.

### Was die API nicht darf oder nicht kann
- Preise mit eBay-Konkurrenzdaten (Browse API) berechnen: **laut Lizenz verboten**. Marktwert bleibt Cardmarket über Preisführer und Katalogdateien, kein Scraping.
- Zugriffszähler (`HitCount`) gibt es nicht mehr, nur noch über Analytics.
- Monatsrechnung als PDF: keine Schnittstelle gefunden.

## 5. Wachstumshebel 2027 (Schätzungen des Wachstumsagenten, nach 1.1 mit echten Zahlen nachrechnen)

| Hebel | Wirkung Gewinn/Jahr | Aufwand |
|---|---:|---|
| Preise an die Umsatzsteuer anpassen (übrige +3 bis 5 % nach Tempo; Kleinpreise 5,49/5,99 € nur nach Test) | +650 bis 800 € (obere Schätzung, setzt die Untergrenze 5,99 € voraus) | klein |
| Mehr Einkauf mit Umsatzsteuer-Rechnung, Einkaufsvorsatz −3 % | +250 bis 550 € | ohne Programmierung |
| Anzeigensatz je Angebot statt pauschal am Deckel (Ø etwa 7 % statt 9 %) | +200 bis 450 € | Stufe 2 |
| Abverkauf im 1. Quartal, solange die Gebührenaktion gilt (bis 31.03.: 4,9 % + 0,10 € statt 11 % + 0,45 €), Geld in die 119 Artikel mit 80 % des DB | +300 bis 600 € | mittel |
| Größerer Warenkorb (Mengenrabatt, Bundles aus Ladenhütern) | +200 bis 400 € | Stufe 3 |
| Billbee durch LEC ersetzen (falls machbar) | bis etwa 750 € | groß, frühestens 2. Halbjahr |

Weitere Ideen:
- 85 Angebote mit mindestens 15 Klicks und ohne Verkauf prüfen (Preis gegen Markt, Foto, Zustand).
- 401 Angebote ohne einen einzigen Anzeigenklick: Titel und Artikelmerkmale prüfen.
- Auslandsporto unter 20 € testen (3,99 statt 6,99 €).
- „Deutsch“ im Titel als Test mit 50 Angeboten.
- Ehrlichkeitsprobe: 50 Renner vier Wochen ohne Anzeige, weil die 30-Tage-Klickzuordnung die Anzeigen überzeichnet.

## 6. Was wir nicht machen
- Hohen Anzeigensatz auf Kleinpreise: 10 % auf 4,99 € fressen 2027 etwa 60 % des DB.
- Kleinpreis-Karten wegen der Fixkosten-Umlage je Stück als „Verlust“ werten: Für Preis- und Sortimentsentscheidungen zählt der DB; die Umlage ist nur eine Durchschnittsrechnung.
- Erst Preis anheben, dann Rabatt zeigen: Streichpreis bezieht sich auf den niedrigsten Preis der letzten 30 Tage.
- Den ROAS von 10 als Erfolg lesen (er ist rechnerisch 100 ÷ Satz).
- Umsatz um jeden Preis über mehr Anzeigen oder Billigware.
- Ladenhüter beenden und neu einstellen als Dauerlösung (Beobachter und Verkaufszähler gehen verloren).
- Viele Einzelmeldungen aufs Handy.

## 7. Reihenfolge Dezember bis März
1. **Dezember:** 1.1 (LEC mit Steuer), 1.3 (USt-Zahlungen im Forecast), Liste 1.2; Chris 1.4 bis 1.7. Auswertung Anzeigen-Test 30.12.
2. **Januar, Woche 1 bis 2:** Preisrunde (ohne Ladenhüter), Anzeigensatz 8 oder 9 % nach Test, Einkaufsregel „gewerblich mit Rechnung“, Sammelbericht (Abschnitt 3).
3. **Januar, Woche 3 bis 4:** eBay-API Stufe 0 und 1 (nur lesen).
4. **Februar:** Stufe 2 (zuerst drei Kampagnen), Mengenrabatt, Preisnachlass für Ladenhüter, Bundles.
5. **März:** Satz je Angebot automatisch, Angebote an Beobachter testen, 17.03. Preise für April, Ampel 1. Quartal, Voranmeldung bis 10.04. vorbereiten.

## 8. Quellen (Auswahl, aus dem Bericht des Schnittstellen-Agenten)
- Marketing API Überblick: https://developer.ebay.com/api-docs/sell/marketing/static/overview.html
- Limits: https://www.edp.ebay.com/develop/api/sell/api_call_limits
- Anzeigenberichte: https://developer.ebay.com/api-docs/sell/static/marketing/pl-reports.html
- Recommendation API: https://developer.ebay.com/api-docs/sell/recommendation/static/overview.html
- Basis-Anzeigen eBay.de: https://www.ebay.de/help/selling/listings/promoted-listings-overview/promoted-listings-standard?id=4164
- Verkaufsaktionen eBay.de: https://www.ebay.de/help/selling/ebay-tools/promotioins-manager?id=4094
- Abkündigungen (GetOrders 30.06.2027): https://www.edp.ebay.com/develop/get-started/api-deprecation-status
- API-Lizenz (Preisbildung mit eBay-Daten verboten): https://www.edp.ebay.com/join/api-license-agreement
- Billbee Bestandsabgleich: https://hilfe.billbee.io/article/413-automatischer-bestandsabgleich
- Lexware Office, Auszahlungen von Zahlungsdienstleistern: https://help.lexware.de/de-form/articles/548916-auszahlungen-von-zahlungsdienstleistern-verbuchen-stripe-ebay-etsy-mollie-amazon-etc
