# Review LEC: zuletzt gebaute Funktionen (02.12.2026)

Geprüft: Kampagnenbericht-Import und Traffic (`src/lib/traffic/*`, Route `api/traffic-import`, `einstellungen/TrafficCard.tsx`), Sortiment (`PreisBoard`, `ArtikelDetail`, `SortimentPage`, `dashboard/queries.ts`, `viewModel.ts`, `reorderVerdict.ts`), Bestellungen (`orders/view.ts`, `rating.ts`, `persist.ts`, Seiten, `billbee/map.ts`, `ordersSync.ts`), Forecast (`lib/forecast/*`, `ForecastPage.tsx`) und die Doku vom 28.11. bis 02.12.

Kein Code geändert. Zeilennummern beziehen sich auf den Stand von `main` mit Commit `43cec3306`.

## Testlauf

- `npx vitest run`: 82 Testdateien, 690 Tests, alle grün (rund 20 s).
- `npx tsc --noEmit -p .`: keine Fehler.
- Auffällig: Die neuen Regeln sind einzeln gut getestet, ihr **Zusammenspiel** aber nicht. Kein Test prüft, was der Filter „Bei eBay beendet“, der Aufräum-Reiter oder das Nachbestell-Urteil nach einem Kampagnenbericht zeigen (Befunde T1 und T2). Ebenfalls ungetestet: Aktionspreis nach einer VK-Änderung (T4), ein Berichtszeitraum, der nicht 90 Tage lang ist (T5), die Porto-Beschriftung (B1) und das Jahr 2027 im Forecast (F1).

---

## 1. Kampagnenbericht und Traffic

### T1: Nach dem Kampagnenbericht verschwinden „Bei eBay beendet, Billbee führt noch“ und der Aufräum-Reiter
- **Typ:** Fehler · **Wirkung:** hoch
- **Fundstelle:** `src/lib/dashboard/queries.ts:202`, `src/components/sortiment/SortimentPage.tsx:249` und `:435`, `src/lib/dashboard/tasks.ts:24`, `src/components/sortiment/PreisBoard.tsx:284`
- **Was passiert:** Seit „eBay ist die Wahrheit für aktiv“ gilt `active = article.active && article.ebayActive !== false`. Der Kampagnenbericht setzt für beendete Angebote `ebayActive = false` und `ebayEndedAt`. Filter, Zähler und Aufräum-Aufgabe fragen aber `!!r.ebayEndedAt && r.active`. Für jeden Artikel, den der Kampagnenbericht als beendet erkennt, ist `active` jetzt `false`, die Bedingung trifft also nie zu.
- **Ablauf:** Chris lädt den Bericht vom 02.12. (2.149 Zeilen „Beendet/Entfernt“). Artikel X steht in Billbee noch als aktiv mit Bestand 1 und ist bei eBay beendet. Ergebnis: `ebayActive=false`, `ebayEndedAt` ist gesetzt, `hidden=true`, `active=false`. Der Zähler „Bei eBay beendet, Billbee führt noch (n)“ steht auf 0, der Chip wird nicht gezeigt (`SortimentPage.tsx:784`), und der Reiter „Aufräumen“ zählt ihn nicht. Genau für diesen Fall war der Filter gebaut: „damit man sie in Billbee deaktivieren kann“ (Kommentar `:434`). Unter „Ausgeblendete“ trägt die Zeile zusätzlich die Marke „ausgelaufen“, die eigentlich „nicht mehr im Billbee-Stamm“ heißt (`PreisBoard.tsx:284`).
- **Vorschlag:** Die zwei Bedeutungen trennen. Am Aggregat `billbeeActive` (Stamm) und `ebayActive` (eBay) getrennt führen und `active` nur dort ableiten, wo wirklich „läuft bei eBay“ gemeint ist (Traffic-Vergleich, Sterne). Filter, Aufräum-Reiter und Marke „ausgelaufen“ lesen `billbeeActive`. Dazu ein Test: Kampagnenbericht einlesen, danach `taskCounts` und den Ended-Filter prüfen.

### T2: Ein ausverkaufter oder neu eingestellter Renner bekommt „Nicht nachbestellen: steht nicht mehr im Billbee-Stamm“
- **Typ:** Fehler · **Wirkung:** hoch
- **Fundstelle:** `src/lib/dashboard/reorder.ts:59`, `src/lib/dashboard/reorderVerdict.ts:40`, `src/lib/dashboard/viewModel.ts:607` (`boundCapitalOf`) und `:631`
- **Was passiert:** Dieselbe Ableitung wie in T1 schaltet für jeden bei eBay beendeten Artikel die Nachbestell-Logik ab (`if (!i.active) return none`). Das Urteil auf der Bestellseite und im Artikel lautet dann „Der Artikel ist ausgelaufen, er steht nicht mehr im Billbee-Stamm“, was sachlich falsch ist. Außerdem fällt das gebundene Kapital weg (`boundCapitalOf` liefert `null`), und der Artikel zählt in der Klassifikation mit Bestand 0.
- **Ablauf (zwei realistische Wege):** (a) Chris folgt dem LEC-Hinweis „In 90 Tagen kein Aufruf: neu einstellen“ und stellt das Angebot neu ein. Das alte Angebot steht im nächsten Bericht als „Beendet/Entfernt“, das neue hat eine neue Artikelnummer, die LEC nicht kennt (siehe T3). Der Artikel wird ausgeblendet, obwohl er weiter verkauft wird. (b) Ist bei eBay die Option „Angebot bei Bestand 0 nicht beenden“ aus, endet ein ausverkauftes Festpreisangebot. Der Bestseller steht dann beim nächsten Bericht als beendet: Er verschwindet aus „Nachbestellen“, und die Bestellung, die ihn leergekauft hat, sagt „Nicht nachbestellen“.
- **Vorschlag:** Behebt sich mit T1, wenn Nachbestellen, Kapital und Urteil `billbeeActive` lesen. Bei `ebayActive === false` und Bestand 0 stattdessen eine eigene Aussage: „Bei eBay beendet (ausverkauft): nachbestellen und neu einstellen?“

### T3: Neu eingestellte Angebote werden nicht zugeordnet, die Fallback-Nummern fehlen
- **Typ:** Fehler · **Wirkung:** mittel
- **Fundstelle:** `src/lib/traffic/campaignApply.ts:28` (Zuordnung nur über die Spalte `article.ebayItemId`), dagegen `src/lib/dashboard/queries.ts:110` und `:249` (Rückfall auf `ebayListingFact`)
- **Was passiert:** Der Bericht wird ausschließlich über `Article.ebayItemId` zugeordnet. Das Sortiment zeigt aber für Artikel ohne diese Spalte die Nummer aus den Verkaufsberichten (`factItemByArticle`). Solche Artikel bekommen im Kampagnenbericht keine Zahlen, und `ebayActive` bleibt `null`. Bei einem eingelesenen Bericht landen sie damit im Filter „Nicht aktiv bei eBay“ (`SortimentPage.tsx:258`), obwohl sie laufen. Ein neu eingestelltes Angebot (neue Artikelnummer) erscheint im Import nur als Zahl unter „ohne passende eBay-Artikelnummer“. Der Shop-Abruf, der die Nummer früher nachgezogen hat, ist mit HTTP 403 gesperrt.
- **Vorschlag:** (1) In `applyCampaignReport` dieselbe Rückfall-Nummer wie im Sortiment nutzen. (2) Nicht zugeordnete **aktive** Zeilen über Set-Code, Seltenheit und Pack-Menge aus dem Titel zuordnen (`matchSaleBySetCode` gibt es schon). Bei einem eindeutigen Treffer `ebayItemId` neu setzen und den Artikel wieder einblenden. (3) Die verbleibenden nicht zugeordneten Titel in der Import-Meldung als Liste zeigen statt nur als Zahl.

### T4: Der Aktionspreis wird gegen den heutigen VK verglichen, nicht gegen den VK am Berichtstag
- **Typ:** Fehler · **Wirkung:** mittel
- **Fundstelle:** `src/lib/traffic/campaignApply.ts:61`, Anzeige `src/components/sortiment/PreisBoard.tsx:289` und `:363–366`, `src/components/sortiment/ArtikelDetail.tsx:410`
- **Was passiert:** `ebaySalePrice` wird beim Import einmal gesetzt, wenn der Berichtspreis unter dem **aktuellen** Billbee-VK liegt. Danach bleibt der Wert bis zum nächsten Bericht stehen, etwa einen Monat. Die Anzeige rechnet den Rabatt jedes Mal frisch gegen den aktuellen VK.
- **Ablauf 1 (falsche Aktion):** Der Bericht endet am 02.12. mit dem Preis 4,99 €. Chris hebt den VK in Billbee am 03.12. auf 5,99 € an und lädt den Bericht am 04.12. hoch. Weil 4,99 < 5,99 × 0,99 ist, wird eine Aktion „−17 %“ gespeichert, die es nie gab.
- **Ablauf 2 (negative Rabattzahl):** Der Bericht zeigt die Aktion 4,00 € bei einem VK von 5,00 €. Später senkt Chris den VK auf 3,50 €, zum Beispiel nach dem Hinweis „viel angesehen, kaum gekauft“. Die Zeile zeigt dann „Aktion −-14 %“ und „Aktion 4,00 € · −-14 %“.
- **Vorschlag:** Beim Import gegen den VK am Berichtsende vergleichen. Die Preis-Historie (`PriceChange`) gibt es schon. Bei der Anzeige nur zeigen, solange `salePrice < listingVk`. Mit Stand-Datum anzeigen („Aktion laut Bericht vom 02.12.“). Die doppelte Marke je Zeile (Pill unter dem Namen **und** Zeile unter dem VK) auf eine reduzieren.

### T5: Der Berichtszeitraum ist fest auf 90 Tage verdrahtet, obwohl der Anzeigen-Test kürzere Berichte braucht
- **Typ:** Fehler · **Wirkung:** mittel
- **Fundstelle:** `src/lib/traffic/assess.ts:86`, `:96` („In 90 Tagen …“), `src/components/sortiment/PreisBoard.tsx:231`, `src/components/sortiment/ArtikelDetail.tsx:790`, `src/components/einstellungen/TrafficCard.tsx:44`. Der Zeitraum wird gelesen (`campaign.ts:100`), aber `periodStart` nicht gespeichert. Verkäufe kommen aus `viewModel.ts:812` (`soldWithOwnSales(trafficSold, windows["90"])`).
- **Was passiert:** Der Test „Deckel 9 %“ läuft vier Wochen und soll wöchentlich ausgewertet werden (`ANZEIGEN_TEST_02_12.md` Abschnitt 4). Lädt Chris dafür einen 28-Tage-Bericht hoch, überschreibt er die 90-Tage-Zahlen aller Artikel. Danach gilt Folgendes: „In 90 Tagen kein einziger Aufruf“ steht bei Artikeln, die nur 28 Tage lang keinen Aufruf hatten. Die Schwelle „30 Aufrufe ohne Verkauf“ ist auf 28 Tage dreimal so streng. Die Conversion teilt Verkäufe aus **90** Tagen (eigene Billbee-Verkäufe, `max(report, own90)`) durch Aufrufe aus **28** Tagen und ist damit bis zu dreifach überhöht. Die Sterne vergleichen Artikel mit Zahlen aus verschiedenen Zeiträumen (siehe T7).
- **Vorschlag:** `trafficFrom` (Berichtsbeginn) speichern. Texte, Spaltenkopf und Schwellen nach der echten Länge richten. Eigene Verkäufe über denselben Zeitraum aus der `Sale`-Tabelle zählen statt aus dem 90-Tage-Fenster. Bei Berichten unter 60 Tagen nachfragen („Kurzbericht: nur Anzeigen-Auswertung, Traffic nicht überschreiben?“) oder ihn getrennt als Testmessung speichern.

### T6: Die Klickrate für die Sterne vermischt Anzeigen- und organische Impressions
- **Typ:** Verbesserung · **Wirkung:** mittel
- **Fundstelle:** `src/lib/traffic/campaignApply.ts:46–47`, `src/lib/traffic/percentile.ts:220`, `assess.ts:82`
- **Was passiert:** Laut Bericht stammen 84 % der Impressions aus Anzeigen. Die Klickrate der Anzeigen liegt bei 0,10 %, die organische bei 0,51 % (`ANZEIGEN_TEST_02_12.md` 3b). Die gemischte Klickrate (Klicks gesamt ÷ Impressions gesamt) misst deshalb vor allem, wie stark eBay ein Angebot über Anzeigen ausspielt. Ein Angebot mit vielen Anzeigen-Impressions rutscht im Rang nach unten und verliert Sterne (40 % Gewicht), ohne schlechter zu sein.
- **Vorschlag:** Für den Rang und die Sterne die organische Klickrate verwenden (`organicClicks / organicImpressions`, dazu ein eigenes Feld speichern) oder beide Raten getrennt ranken und mitteln. In der Zelle steht weiter der Gesamtwert.

### T7: Die Sterne vergleichen Zahlen aus verschiedenen Berichten
- **Typ:** Fehler · **Wirkung:** niedrig bis mittel
- **Fundstelle:** `src/lib/traffic/percentile.ts:75`, `assess.ts:79`
- **Was passiert:** In den Vergleich kommt jeder aktive Artikel mit `trafficAt` aus den letzten 100 Tagen. Artikel, die im neuen Kampagnenbericht fehlen (`ebayActive` wird `null`, sie gelten weiter als aktiv), behalten ihre Zahlen aus dem älteren Traffic-Bericht. Sie werden mit anderem Zeitraum und anderer Zählweise gegen die neuen Zahlen gerankt.
- **Vorschlag:** In den Vergleich nur Zeilen mit `trafficAt` gleich dem jüngsten Berichtsende aufnehmen. Ältere Zahlen im Artikel mit „Stand …, nicht im aktuellen Bericht“ zeigen.

### T8: Der Anzeigensatz der Bestellungen lässt sich jetzt aus dem Bericht messen
- **Typ:** Verbesserung · **Wirkung:** mittel
- **Fundstelle:** `src/lib/orders/ebayPromo.ts:30` (Vorgabe 8,5 %), `src/lib/orders/rating.ts:186`
- **Was passiert:** Jede Bestellung rechnet die Anzeigengebühr mit einem festen Durchschnittssatz auf den ganzen Umsatz. Der Bericht vom 02.12. ergibt rund 9,94 % auf den Anzeigenumsatz bei 93,5 % Anzeigenanteil, also etwa 9,3 % auf den gesamten Umsatz. Die Vorgabe 8,5 % überschätzt den Gewinn je Bestellung um etwa 0,8 % vom Umsatz, rund 18 € im Monat. Nach dem Test (9 %) verschiebt sich der Wert erneut.
- **Vorschlag:** Beim Import Σ Anzeigengebühren ÷ (Anzeigenumsatz + organische Stück × Preis) als „gemessener Satz“ in der Traffic-Karte zeigen, mit einem Knopf „als Anzeigensatz übernehmen“. Die organischen Stück aus dem Bericht dafür speichern (heute nur in `trafficSold` aufsummiert). Auch `AdInfo.organicSold` (`assess.ts:131`) sollte die Berichtszahl nutzen statt „gesamt (inklusive eigener 90-Tage-Verkäufe) minus Anzeigen“.

### T9: Der Import blendet Hunderte Artikel ohne Vorschau aus
- **Typ:** Bedienung · **Wirkung:** mittel
- **Fundstelle:** `src/components/einstellungen/TrafficCard.tsx:24–39`, `src/lib/traffic/campaignApply.ts:87–91`
- **Was passiert:** Ein Klick auf „CSV auswählen“ schreibt sofort, markiert beendete Artikel und blendet sie aus. Danach erscheint nur eine Meldungszeile. Es gibt weder eine Liste noch ein Rückgängig. Ein Bericht der falschen Kampagne oder mit falschem Zeitraum (T5) wirkt deshalb sofort auf das ganze Sortiment. Die Angabe „Stand: … n Artikel“ zählt auch Artikel mit Zahlen aus älteren Berichten.
- **Vorschlag:** Zwei Schritte: erst parsen und eine Vorschau zeigen (Zeitraum, Zahl der aktiven, neu beendeten, wieder gelisteten und nicht zugeordneten Angebote, Aktionspreise, jeweils aufklappbar), dann „Übernehmen“. Den letzten Import als Protokoll mit „Rückgängig“ (IDs der ausgeblendeten Artikel) speichern.

### T10: Komma als Dezimalzeichen würde Beträge verhundertfachen
- **Typ:** Fehler (Robustheit) · **Wirkung:** niedrig
- **Fundstelle:** `src/lib/traffic/campaign.ts:44`
- **Was passiert:** `campaignNumber` entfernt alle Kommas. Der heutige Export nutzt den Punkt. Liefert eBay die Datei einmal mit deutschem Zahlenformat („4,99 €“), wird daraus 499. Aktionspreise würden dann nie erkannt, und die Anzeigengebühren wären hundertfach.
- **Vorschlag:** Format erkennen (`/^\d+,\d{1,2}$/` heißt Dezimalkomma) und eine Plausibilitätsprüfung einbauen: Liegt Σ Gebühren ÷ Σ Anzeigenumsatz über 50 %, den Import abbrechen und melden.

---

## 2. Sortiment

### S1: Rechnungen und Urteile laufen bei einer Aktion mit dem Normalpreis
- **Typ:** Verbesserung · **Wirkung:** mittel
- **Fundstelle:** `src/components/sortiment/PreisBoard.tsx:289` und `:364` („Der Normalpreis zählt für alle Berechnungen“), `src/lib/dashboard/viewModel.ts:720–738`
- **Was passiert:** Solange eine eBay-Aktion läuft, verkauft Chris zum Aktionspreis. „Was bringt ein Verkauf heute“, die Marge, das Nachbestell-Urteil und `maxEk25` rechnen aber mit dem Normalpreis. Bei 5,99 € und −20 % fehlen je Stück rund 1,20 € abzüglich des Gebührenanteils. Bei knappen Artikeln kippt die Aussage „lohnt“ dadurch unbemerkt.
- **Vorschlag:** Im Artikel eine zweite Zeile „bei Aktionspreis: Gewinn x €, Marge y %“ ergänzen. Liegt der Gewinn bei Aktionspreis unter 0 oder unter der 25-%-Grenze, eine Marke „Aktion unter Mindestmarge“ setzen.

### S2: Die Traffic-Spalte ist auf dem Handy kaum lesbar
- **Typ:** Bedienung · **Wirkung:** niedrig bis mittel
- **Fundstelle:** `src/components/sortiment/PreisBoard.tsx:176–200`, `src/app/globals.css:792–800`
- **Was passiert:** Auf schmalen Bildschirmen zeigt die Zelle vier Zahlen ohne Prozentzeichen und mit einbuchstabigen Köpfen (I/A/K/C). „Kleiner ist besser“ und die echten Werte stehen nur im `title`, und den gibt es auf dem Handy nicht. Auch die Marken „viel angesehen, kaum gekauft“, „Aktion“ und die Sterne erklären sich nur per Hover.
- **Vorschlag:** Auf dem Handy statt der vier Zahlen nur die Sterne und eine Ampel des schwächsten Werts zeigen (zum Beispiel „Conv. schwach“). Die Details stehen ohnehin im Artikel, der sich per Tipp auf die Zeile öffnet.

### S3: Die Fensterkorrektur verdeckt Zuordnungsfehler
- **Typ:** Verbesserung · **Wirkung:** niedrig
- **Fundstelle:** `src/lib/dashboard/queries.ts:186–191`
- **Was passiert:** Ist ein längeres Fenster kleiner als ein kürzeres, wird es **komplett** durch das kürzere ersetzt (Menge, Umsatz, EK, DB). Das verhindert „nicht verkauft“ neben einem frischen Verkauf. Es überdeckt aber stumm, dass Verkäufe unter einem anderen Namen gezählt wurden. Der Ø-VK und der EK je Stück (`referenceAgg = windows["365"]`) stammen dann nur aus 30 Tagen.
- **Vorschlag:** Die Korrektur behalten, aber zählen und in der Datenstand-Karte zeigen („n Artikel mit unstimmigen Fenstern“, mit Link zum Filter). Das ist die Spur zu den eigentlichen Zuordnungsfehlern.

---

## 3. Bestellungen

### B1: Die Rechnung nennt bei jeder Inlandsbestellung „Einschreiben + Marke“
- **Typ:** Fehler · **Wirkung:** niedrig bis mittel
- **Fundstelle:** `src/app/bestellungen/[id]/page.tsx:106`, dagegen `src/lib/orders/rating.ts:164–170`
- **Was passiert:** Inlandsbestellungen unter 30 € gehen als Standardbrief (0,95 €) raus, die Beschriftung lautet trotzdem immer „Porto (Einschreiben + Marke) + Verpackung“.
- **Ablauf:** Bestellung über 4,99 €, Inland: Gerechnet werden 0,95 € plus Verpackung, angezeigt wird „Einschreiben + Marke“. Chris kann den Betrag so nicht nachvollziehen.
- **Vorschlag:** `registered` aus `orderShipping` in `OrderRating` mitgeben und die Beschriftung danach wählen („Standardbrief“ oder „Einschreiben + Marke“).

### B2: Zwei verschiedene „Marge“ auf derselben Seite, Positionstext nur bei einer Position abgeglichen
- **Typ:** Inkonsistenz · **Wirkung:** mittel
- **Fundstelle:** `src/lib/orders/view.ts:175` (Position: `(VK − EK) / VK`, vor Gebühren und Porto), `rating.ts:204` (Bestellung: nach allen Kosten), `view.ts:197` (Abgleich nur bei `items.length === 1`)
- **Was passiert:** Die Position zeigt zum Beispiel „Marge 70 %“, die Rechnung derselben Bestellung „Gewinn 1,10 €“, was rund 22 % entspricht. Beides heißt „Marge“. Bei mehreren Positionen nennt der Urteilstext „Gewinn x € je Stück“ weiter den Wert aus dem Artikelmodell (Werbesatz MIN, Durchschnittsporto), also eine dritte Zahl.
- **Vorschlag:** Die Position als „Rohmarge“ beschriften oder Gebühren und Porto anteilig nach Umsatz auf die Positionen verteilen und dann eine echte Positionsmarge zeigen. Dieselbe Verteilung auch für den Urteilstext bei mehreren Positionen nutzen.

### B3: Der Urteilstext behält die alte Zahl, wenn sich das Urteil ändern würde
- **Typ:** Fehler · **Wirkung:** niedrig
- **Fundstelle:** `src/lib/orders/view.ts:200–203`
- **Was passiert:** Der Abgleich ersetzt den Text nur, wenn der alte Text „ je Stück“ enthält **und** das neu gerechnete Urteil gleich bleibt. Ergibt die Rechnung der Bestellung ein anderes Urteil (zum Beispiel Gewinn ≤ 0, also „Nicht nachbestellen“), bleibt das alte Urteil mit der Modellzahl stehen. Genau den Widerspruch sollte der Fix verhindern. Der Textvergleich auf „ je Stück“ bricht außerdem bei jeder Umformulierung in `reorderVerdict`.
- **Vorschlag:** Das Urteil einmal mit dem Gewinn aus der Bestellung rechnen und das Ergebnis übernehmen, auch wenn es kippt. Ein Flag in `VerdictInput` statt des Textvergleichs.

### B4: Alte Bestellungen rechnen mit dem heutigen EK
- **Typ:** Verbesserung · **Wirkung:** mittel
- **Fundstelle:** `src/lib/orders/view.ts:123`
- **Was passiert:** Der EK jeder Position kommt aus `article.currentEk`. Nach einem Nachkauf zu einem anderen Preis ändern sich Gewinn, Sterne und Tagessummen aller früheren Bestellungen rückwirkend. Damit stimmen die Tagessummen nicht mehr mit den Zahlen überein, die Chris an dem Tag gesehen hat.
- **Vorschlag:** Den EK beim ersten Speichern der Position festschreiben (`ekAtSale` an `ShopOrderItem`). Der heutige EK dient nur als Rückfall, wenn er fehlt. Die Handanpassung (`OrderEk`) bleibt vorrangig.

### B5: Die Liste endet bei 120 Bestellungen, es gibt keine Wochen- oder Monatssumme
- **Typ:** Bedienung · **Wirkung:** mittel
- **Fundstelle:** `src/lib/orders/view.ts:230` (`take: 120`), `src/app/bestellungen/page.tsx:19`, Bilder ohne Versionsparameter `page.tsx:66`
- **Was passiert:** Ältere Bestellungen sind nicht erreichbar, und die Liste lässt sich weder durchsuchen noch filtern (Verlust, Ausland, EK fehlt). Für den Abgleich mit Forecast und EÜR fehlen Summen je Woche und Monat. Die Vorschaubilder laden ohne `?v=` und zeigen nach einem Bildwechsel das alte Bild aus dem Browser-Cache (das Sortiment hängt die Version an).
- **Vorschlag:** „Ältere laden“ oder einen Monatswähler, oben eine Summenleiste (Woche und Monat: Umsatz, Gewinn, Marge, offene) und Filter-Chips für Verlust, Ausland und unvollständig. Für die Bilder `imageGuid` mitgeben.

---

## 4. Forecast

### F1: Ab Januar 2027 lassen sich keine Ist-Monate erfassen
- **Typ:** Fehler · **Wirkung:** hoch (in vier Wochen akut)
- **Fundstelle:** `src/components/forecast/ForecastPage.tsx:572` (Jahr-Auswahl nur 2025 und 2026), `src/lib/forecast/model.ts:178–183` (liest nur 2025 und 2026), `model.ts:233–251` (Budget nur 2026), `src/lib/forecast/warnings.ts` (prüft nur 2026)
- **Was passiert:** Die API würde 2027 annehmen (`api/forecast/euer` erlaubt 2020 bis 2030), aber die Seite bietet das Jahr nicht an, und das Modell ignoriert 2027er EÜR-Monate. Ab Januar bleibt 2027 vollständig Forecast. Ist gegen Budget, die Warnungen und „Jahr bis heute“ beziehen sich weiter auf 2026.
- **Vorschlag:** Das Modell nach Jahren verallgemeinern. Ist-Monate gibt es für jedes Jahr, der Forecast beginnt nach dem letzten Ist-Monat, das Muster stammt aus dem letzten vollen Jahr. Budget je Jahr festschreiben, Warnungen für das laufende Jahr (aus dem Datum). Jahr-Auswahl dynamisch: Vorjahr, laufendes Jahr, nächstes Jahr.

### F2: Die eBay-Gebührenaktion ist an zwei Stellen gepflegt
- **Typ:** Inkonsistenz · **Wirkung:** niedrig bis mittel
- **Fundstelle:** `src/lib/forecast/defaults.ts:16–17` (`aktion: 175`, `aktionM: 3`), `model.ts:201`, `:219`, dagegen `src/lib/orders/rating.ts:20` und Einstellung `ebayPromo` (`until`)
- **Was passiert:** Die Bestellungen kennen das Aktionsende als Datum (Vorgabe 31.03.2027), der Forecast eine Monatszahl und einen festen Eurobetrag. Verlängert eBay die Aktion und Chris trägt das in den Einstellungen ein, rechnet der Forecast weiter mit drei Monaten.
- **Vorschlag:** `aktionM` aus `ebayPromo.until` ableiten. Die Ersparnis je Monat aus dem Forecast-Umsatz × (Normalsatz − Aktionssatz) berechnen statt als festen Betrag.

### F3: Ein vorläufiger oder halber Monat zählt als voller Ist-Monat
- **Typ:** Verbesserung · **Wirkung:** niedrig
- **Fundstelle:** `src/lib/forecast/model.ts:188–191`
- **Was passiert:** Jeder eingetragene Monat ersetzt den Forecast vollständig, auch mit Status „vorläufig“. Trägt Chris Mitte Dezember einen Zwischenstand ein, drückt der halbe Monat die Jahresprognose und die Warnung „Umsatz bis Ende …“.
- **Vorschlag:** Bei „vorläufig“ im laufenden Monat auf den Monat hochrechnen (Tage bisher ÷ Tage im Monat) oder den Forecast-Wert behalten und den Ist-Stand daneben als Fortschrittsbalken zeigen.

---

## 5. Übergreifend

### U1: `active` hat zwei Bedeutungen
- **Typ:** Fehler (Ursache von T1 und T2) · **Wirkung:** hoch
- **Fundstelle:** `src/lib/dashboard/queries.ts:202`, Folgen in `reorder.ts:59`, `reorderVerdict.ts:40`, `viewModel.ts:607`, `:631`, `tasks.ts:24`, `src/app/sortiment/page.tsx:14`
- **Was passiert:** Die Änderung „eBay ist die Wahrheit“ wurde an der Wurzel eingebaut. Damit erbt jeder Abnehmer von `active` die neue Bedeutung, auch die, die „im Billbee-Stamm“ meinen: Nachbestellen, Kapitalbindung, Klassifikation, Zähler „ausgelaufen“ und Aufräumen. Der Test in `campaignApply.test.ts:77` sichert genau diese Ableitung ab, nicht ihre Folgen.
- **Vorschlag:** Wie in T1 beschrieben: zwei Felder, und jeder Abnehmer entscheidet ausdrücklich. Ein Test je Abnehmer.

### U2: Die Sortiment-Daten an den Browser enthalten alle ausgeblendeten Zeilen
- **Typ:** Performance · **Wirkung:** mittel
- **Fundstelle:** `src/lib/dashboard/sortimentCache.ts:27` (`includeHidden: true`), `src/app/sortiment/page.tsx:19`
- **Was passiert:** `PERFORMANCE_02_12.md` schätzt etwa 9 MB Zeilen bei rund 4.100 Artikeln. Seit dem Kampagnenbericht sind zusätzlich über 2.000 bei eBay beendete Artikel ausgeblendet, werden aber weiter vollständig mitgeschickt und gerechnet (auch Marktvergleich und Traffic). Auf dem Handy kostet das spürbar Ladezeit und Speicher.
- **Vorschlag:** Die Empfehlung aus `PERFORMANCE_02_12.md` umsetzen und auf ausgeblendete Zeilen ausdehnen. Zähler und Doppelte serverseitig bilden, ausgeblendete und ausgelaufene Zeilen erst beim Einblenden nachladen.

### U3: Veraltete Berichte fallen zu spät auf
- **Typ:** Bedienung · **Wirkung:** niedrig
- **Fundstelle:** `src/components/einstellungen/TrafficCard.tsx:41`, `assess.ts:79` (100 Tage)
- **Was passiert:** Der Bericht soll monatlich kommen. LEC warnt aber erst nach 100 Tagen und nur in den Einstellungen. Aktionspreis, `ebayActive` und Sterne sehen im Sortiment frisch aus, auch wenn sie sieben Wochen alt sind.
- **Vorschlag:** Ab 35 Tagen einen Hinweis in der Aufgabenleiste des Sortiments („Kampagnenbericht vom 02.12., bitte neu hochladen“) mit Link zur Karte.

---

## Top 10 nach Nutzen und Aufwand

| # | Befund | Nutzen | Aufwand |
|---|---|---|---|
| 1 | U1, T1 und T2: `billbeeActive` und `ebayActive` trennen, Filter, Aufräumen, Nachbestellen und Kapital auf den Stamm zurück | hoch | klein bis mittel |
| 2 | T4: Aktionspreis nur zeigen, solange er unter dem VK liegt, beim Import gegen den VK am Berichtstag prüfen | mittel | klein |
| 3 | B1: Porto-Beschriftung nach Standardbrief oder Einschreiben | mittel | sehr klein |
| 4 | T8: gemessenen Anzeigensatz beim Import zeigen und übernehmbar machen | mittel | klein |
| 5 | F1: Forecast für 2027 (Ist, Budget, Warnungen nach Jahr) | hoch | mittel |
| 6 | T5: Berichtszeitraum speichern, Texte und Schwellen danach, Kurzberichte nicht als 90 Tage behandeln | mittel | mittel |
| 7 | T3: Rückfall-Nummer und Zuordnung über Set-Code für nicht zugeordnete Zeilen | mittel | mittel |
| 8 | B2 und B3: eine Marge-Definition je Seite, Urteil mit dem Gewinn der Bestellung rechnen | mittel | klein |
| 9 | T6 und T7: organische Klickrate für Sterne, Vergleich nur im jüngsten Bericht | mittel | klein |
| 10 | B4: EK zum Verkaufszeitpunkt an der Bestellposition festschreiben | mittel | klein bis mittel |

Danach: T9 (Import mit Vorschau), B5 (Bestellliste mit Summen und Filtern), U2 (Daten nachladen), S1 (Gewinn bei Aktionspreis).

## Größere Vorschläge: was ein Mockup zeigen müsste

1. **Import-Vorschau Kampagnenbericht (T9, T3, T5):** ein Dialog nach der Dateiauswahl mit Zeitraum (von–bis, Länge in Tagen, Warnung unter 60 Tagen), Kacheln für „aktiv / neu beendet / wieder gelistet / nicht zugeordnet / Aktionspreise“, aufklappbare Listen mit Bild, Titel und Artikelnummer, bei „nicht zugeordnet“ einem vorgeschlagenen Artikel mit Häkchen, dem gemessenen Anzeigensatz mit „übernehmen“, unten „Übernehmen“ und „Abbrechen“. Auf dem Handy als Vollbild mit Kacheln untereinander. Nach dem Import ein Protokolleintrag mit „Rückgängig“.
2. **Forecast über Jahre (F1, F3):** eine Jahresleiste (2026 · 2027 · 2028), der laufende Monat als halb gefüllter Balken (Ist bis heute, Rest Forecast), Budget je Jahr festschreibbar. Das EÜR-Formular wählt das Jahr dynamisch, der Status „vorläufig“ zeigt die Hochrechnung.
3. **Bestellübersicht mit Zeitraum (B5, B2):** oben eine Summenleiste Woche und Monat mit Umsatz, Gewinn, Marge und offenen Bestellungen, darunter Filter-Chips (Verlust, Ausland, EK fehlt) und eine Monatsnavigation. In der Bestellung je Position Umsatz, anteilige Kosten und Gewinn in einer Linie, sodass die Summe der Positionen die Rechnung ergibt.
