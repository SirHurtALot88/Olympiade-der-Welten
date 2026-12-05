# Bestellungen, Sterne und „gerade nachbestellt“ (Etappe 1, 28.11.2026)

Mockup (von Chris am 28.11. freigegeben, „Schwellen passen“): `docs/enterich-cards/mockups/bestellungen-mobil-28-11.html`.
Abgleich-Aufnahmen aus der echten App (412 px breit, Beispieldaten): `docs/enterich-cards/abgleich-28-11/`.

## Was gebaut ist

- **Bestellungen speichern:** `ShopOrder` und `ShopOrderItem` (letzte 400 Tage). Der volle Billbee-Abruf schreibt sie mit (Altbestand gilt als gemeldet),
  der **kompakte Abruf** `syncBillbeeOrdersCompact` (`src/lib/billbee/ordersSync.ts`) lädt nur die jüngsten Bestellungen (ab drei Tage vor der letzten bekannten),
  ersetzt deren Einzelverkäufe, entfernt nachträglich stornierte Bestellungen und liest den **Bestand der betroffenen Artikel einzeln** nach. Knopf: `POST /api/orders-sync`.
- **Bestellseiten** `/bestellungen` (Liste) und `/bestellungen/<id>` (Positionen anklickbar zum Artikel, Rechnung bis zum Gewinn).
- **Bewertung** `src/lib/orders/rating.ts`: Gewinn der ganzen Bestellung nach EK, eBay-Gebühr, Porto und Verpackung. Schwellen: ab 6 € fünf Sterne, ab 4 vier, ab 2 drei,
  ab 0,50 zwei, darunter ein Stern, unter 0 Verlust. Fehlt bei einer Position der EK, gibt es keine Sterne („unvollständig“).
- **eBay-Gebührenaktion** (4,9 % + 0,10 € je Bestellung, jeweils netto, mit 19 % Aufschlag) steht als Einstellung `ebayPromo` in `AppSetting`; Standard ist die Aktion ohne bekanntes Ende.
  Ein Enddatum und eine Bedienung in den Einstellungen folgen in Etappe 3.
- **„Gerade nachbestellt“:** Felder `reorderedAt` und `reorderedQty` am Artikel, Knopf im Lager-Feld des Artikels (`POST /api/article-reordered/<id>`). Solange gesetzt, kommt kein
  Nachbestell-Hinweis (auch nicht in den Empfehlungen). Setzt sich zurück, sobald der Bestand beim Abruf steigt.
- **Bestands-Fehler behoben (#1749):** der Artikelstamm wird nach den Bestellungen noch einmal gelesen.

## Abgleich Mockup und App

| Mockup | Stand |
|---|---|
| 2 Bestellung mit Positionen, Rechnung, 5 Sterne | drin |
| 3 schwache Bestellung mit Porto-Hinweis | drin, Hinweis ab einem Fünftel des Verkaufspreises (im Kostenmodell sind Porto und Verpackung rund 1,03 €, nicht 1,27 €) |
| 3 unvollständige Bestellung mit EK-Link | angepasst: Knopf „Artikel öffnen und EK eintragen“ führt in den Artikel, dort steht der Billbee-Link |
| 4 Artikel am Handy mit „Lohnt sich Nachbestellen?“ | drin (Etappe 3b), zusätzlich bleibt das bestehende Raster darunter |
| 5 „Gerade nachbestellt“ im Lager | drin |
| 6 getrennte Aktualisierungen | drin (Etappe 3a) |
| 1 Meldung aufs Handy | drin (Etappe 2) |
| Bestellliste | zusätzlich zum Mockup, damit man Bestellungen findet |

## Etappe 2: Webhook und Meldung aufs Handy

- **Billbee-Webhook** (`POST /api/v1/webhooks`, laut Billbee-Swagger; Filter über `GET /api/v1/webhooks/filters`, gewählt wird der erste mit „order“ und „creat“, sonst `order.created`).
  Anmelden per Knopf „Webhook bei Billbee einrichten“ in den Einstellungen (`POST /api/billbee/webhook-setup`). Die Adresse ist `/api/billbee/webhook/<Token>` (64 Hex-Zeichen, zufällig,
  in `AppSetting` gespeichert). **Die Signatur von Billbee ist nicht öffentlich beschrieben**, darum steht die Sicherheit auf dem Token (nur https); der Inhalt der Meldung wird nicht ausgewertet.
  GET beantwortet die Echo-Prüfung (`?echo=`), POST löst den kompakten Bestellabruf aus und antwortet sofort. Ein Anschlusslauf nach 90 Sekunden holt den Bestand, den Billbee erst kurz nach Eingang abbucht.
- **Sicherheitsnetz:** alle 10 Minuten ein kompakter Abruf (ein einziger Billbee-Aufruf), zusätzlich der volle Abruf alle 3 Stunden.
- **Web-Push (Android):** `web-push` 3.6.7, VAPID-Schlüssel entstehen beim ersten Gebrauch und liegen in `AppSetting` (nichts in der Server-Konfiguration nötig, Absender ist die Adresse der Seite).
  `public/sw.js` zeigt die Meldung und öffnet beim Tippen die Bestellung; `public/manifest.webmanifest` und Symbole für „Zum Startbildschirm hinzufügen“. Die Karte „Meldungen“ in den Einstellungen meldet ein Handy an/ab und schickt eine Testmeldung.
- **Meldungstext:** „Neue Bestellung · 15,47 € ★★★★★“ / „3 Artikel · Gewinn 8,42 €“; fehlt der EK: „Gewinn offen (EK fehlt)“. Mehr als vier neue Bestellungen auf einmal werden eine Sammelmeldung; Bestellungen, die älter als 36 Stunden sind, werden nur als gemeldet markiert.
  Jede Bestellung wird höchstens einmal gemeldet (`notifiedAt`). Der allererste volle Abruf legt den Altbestand als „gemeldet“ an.
- Webhook-Pfad, `sw.js`, Manifest und Symbole sind ohne Login erreichbar (Middleware), alles andere bleibt geschützt.

Abgleich: Mockup 1 (Meldung) ist **drin**; die Karte in den Einstellungen (Webhook einrichten, Handy anmelden, Testmeldung) ist **zusätzlich** zum Mockup.

## Etappe 3a: getrennte Aktualisierungen und Gebührenaktion

- **Karte „Aktualisieren“** in den Einstellungen: fünf Quellen mit eigenem Zeitplan, Stand und Knopf. Bestellungen (kompakt, Webhook + alle 10 Min), **Artikelstamm** (neu: `syncBillbeeProducts`, nur `/products`, keine Bestellungen,
  bricht bei leerer Antwort ab, statt alles auszulaufen), eBay-Shop (alle 6 h, neu: Knopf `POST /api/images/sync`), Cardmarket (neu: Knopf `POST /api/market-sync`) und der volle Billbee-Abruf (alle 3 h). Stand aller Quellen: `GET /api/sync-overview`.
- **Cardmarket täglich um 0 Uhr** Berliner Zeit (`src/lib/dailyRun.ts`, 5-Minuten-Takt prüft Stunde 0 und „heute noch kein Lauf“; übersteht Sommer-/Winterzeit und Neustarts). Zusätzlich der Lauf beim Serverstart.
- `src/lib/syncStatus.ts` merkt Beginn, Ende, Fehler und Kurzsatz je Quelle im Speicher des Servers; `src/lib/billbee/masters.ts` ist die gemeinsame Stelle für den Artikelstamm (voller Abruf und „nur Artikelstamm“).
- **Gebührenaktion mit Enddatum:** Karte „eBay-Gebührenaktion“ (`POST /api/ebay-promo`): aktiv ja/nein, Satz, Fixbetrag, letzter Tag. Nach dem Enddatum rechnet die Bestellbewertung mit den normalen Gebühren.

Abgleich: Mockup 6 (vier getrennte Aktualisierungen) ist **drin**, erweitert um den vollen Abruf als fünfte Zeile; statt der Zeitplan-Pillen steht der Zeitplan rechts neben dem Namen.

## Etappe 3b: Artikel am Handy

- Im Artikel-Detail (`ArtikelDetail`) steht unter der Entscheidungszeile der Block **„Für Preisvorschläge“** (Dein VK, Marktwert, Dein EK, **niedrigster Preis ohne Verlust**) und **„Lohnt sich Nachbestellen?“** als Ja/Nein/Abwarten/Unklar mit einem Satz Grund.
- Der Grund kommt aus `src/lib/dashboard/reorderVerdict.ts` (reine Auswertung der schon berechneten Zeile, dieselben Regeln wie „Nachbestellen fällig“ aus `reorder.ts`; schon nachbestellt zählt als „Abwarten“).
- Der niedrigste Preis ohne Verlust (`today.breakEvenVk`) löst `vk − Fix − vk·(Satz + Werbung)·(1 + USt) − Porto/Verpackung − EK = 0` mit demselben Werbesatz wie die 25-%-Linie des Korridors (ohne Fixkosten).
- Abgleich Mockup 4: drin; die Aufnahme zeigt Testdaten mit nur 30 Stück Jahresabsatz im Shop, darum sind Porto und Verpackung je Stück dort unrealistisch hoch (der Wert rechnet mit dem echten Absatz, im Shop rund 3.000 Stück).
  Die Kacheln „Dein VK“ und „Marktwert“ stehen weiter unten noch einmal im bestehenden Raster; sie bleiben, damit die Desktop-Ansicht unverändert ist.

## Abgleich mit einem echten eBay-Beleg (28.11., Bestellung 25-15458-91573)

Zwei Artikel (5,94 € und 26,99 €, zusammen 32,93 €), Gebührendetails und „Alle Aktivitäten“ von eBay:

| Posten | eBay (echt) | LEC vorher | LEC jetzt |
|---|---:|---:|---:|
| Provision mit Aktion (netto) | 0,29 + 1,32 + 0,10 = 1,71 € | | |
| + 19 % Umsatzsteuer | 2,04 € | 2,04 € | 2,04 € |
| Basis-Anzeigen | 0,70 + 3,21 = 3,91 € (10 % netto, 11,9 % mit USt je Artikel) | fehlte | 3,92 € |
| Gebühren gesamt | 5,95 € | 2,04 € | 5,96 € |
| Gewinn (mit Einkauf 9,40 € und geschätzten 3,49 € für Porto und Verpackung) | rund 14,10 € | 18,00 € | rund 14,1 € |

Die Aktionsformel stimmte auf den Cent. Es fehlten die **Anzeigen**: eBay berechnet sie je Artikel auf den Artikelpreis (10 % netto, mit Umsatzsteuer 11,9 %). LEC rechnet sie jetzt als eigene Zeile
„Anzeigen (geschätzt)“ mit einem einstellbaren Durchschnittssatz (Einstellungen, Karte „eBay-Gebühren: Aktion und Anzeigen“, Standard 10 %).
Offen: nicht jede Bestellung wird über Anzeigen verkauft (diese beiden schon); der Schnitt gehört aus den eBay-Verkaufsberichten kalibriert. Porto und Verpackung (3,49 € bei Warenkorb ab 30 € wegen Einschreiben) sind noch nicht gegen die echten Kosten geprüft.

## Rating auch ohne EK und „Was ist zu tun?“ (Chris, 28.11.)

- **Fehlt der EK** (neuer Artikel, erster Verkauf): LEC schätzt ihn nach dem **Marktwert** (Nachkauf zum Marktwert) und gibt trotzdem Sterne, gekennzeichnet als „geschätzt“, „ca. Gewinn“ und „EK ca. … (Marktwert)“. Nur ohne EK **und** ohne Marktwert bleibt „unvollständig“.
- **Zu tun auf einen Blick:** je Bestellung eine Zeile („Nachbestellen: …“, „EK eintragen: …“, „Nichts zu tun, Bestand reicht“, „Ladenhüter verkauft (…), nicht nachbestellen“) und je Position ein Urteil mit Grund (`reorderVerdict`, dieselbe Rechnung wie das Sortiment). Auch in der Meldung aufs Handy.
- **Ladenhüter** (mindestens 300 Tage eingestellt, höchstens ein Verkauf im Jahr) werden als „gut, dass er weg ist, nicht nachbestellen“ gemeldet. Ein neuer Artikel ohne EK mit Bestand 0 gilt als „Nachbestellen“.
- Der gerade verkaufte Artikel zählt im Urteil mit, auch wenn die Verkaufsfenster erst beim nächsten vollen Abruf nachziehen.

## Porto, Versand vom Käufer, Anzeigen und Aktionsende (Chris, 28.11., abends)

- **Porto Inland:** kleine Bestellungen als Standardbrief (0,95 €); ab einem Warenkorb von 30 € Einschreiben Einwurf (2,35 €) plus 110er Briefmarke (1,10 €) zu 99 %, also rund 3,43 €. *(Korrektur am Abend desselben Tages: zuerst war versehentlich jede Inlandsbestellung mit Einschreiben gerechnet, weil „zu 99 %“ falsch gelesen wurde.)*
- **Porto Ausland:** Brief kompakt international 1,80 € plus Tracking 3,50 €. **Dafür zahlt der Käufer 6,99 € oder 9,99 € Versand**: LEC liest `ShippingCost` und das Lieferland (`ShippingAddress.CountryISO2`) aus Billbee (`ShopOrder.country`, `shippingPaid`, Migration `20261128190000_order_versand`)
  und rechnet den Versand als Einnahme dazu. Fehlt der Wert, gilt bei Ausland 6,99 €, im Inland 0. Alle Werte stehen in den Einstellungen („Porto je Bestellung“).
- **Anzeigen:** Standard jetzt 8,5 % netto im Schnitt (Anzeigen sind auf 10 % gedeckelt, Chris: „rechne mit 8 bis 9“).
- **Ende der Gebührenaktion:** 31.03.2027 (Standard, in den Einstellungen änderbar).
- Annahme, die noch zu prüfen ist: die eBay-Provision wird bei Auslandsbestellungen auf den Artikelpreis gerechnet (bei der Inlandsbestellung war die Gebührengrundlage der Artikelpreis). Ein Auslandsbeleg würde das klären.

## Folgeetappen

Keine offen. Spätere Ideen: Gewicht und Land fürs Porto je Bestellung, Mindestwert für die Meldung.

## Tagesblöcke (30.11.2026)

Die Bestellliste ist nach Kalendertag (Berliner Zeit) gegliedert. Über jedem Tag stehen Umsatz, Gewinn und Marge des Tages, der heutige Tag hervorgehoben. Umsatz = Artikelumsatz (wie die Marge je Bestellung), Gewinn und Marge zählen nur Bestellungen, für die es einen Gewinn gibt (EK echt oder nach Marktwert geschätzt, dann „ca."); Bestellungen ohne Gewinn stehen als Hinweis darunter. Code: `src/lib/orders/days.ts` (+Test), `src/app/bestellungen/page.tsx`. Bild: `abgleich-30-11/bestellungen-mobil-tage.png`.

Hat eine Bestellung genau eine Position, steht sie in der Liste mit Namen: Set-Code · Kurzname · Seltenheit (zum Beispiel „LEDD-DEA04 · Robe des Magiers · Common“), bei Menge über 1 mit „2× “ davor (30.11.). Code: `itemLabel`/`singleItemLabel` in `src/lib/orders/view.ts`. Bild: `abgleich-30-11/bestellungen-mobil-name.png`.

## EK je Position von Hand (30.11.2026)

Auf der Bestellseite hat jede Position „EK anpassen“: EK je Stück eintragen, „0 € (kostenlos)“ (zum Beispiel Karte aus dem Display ohne eigenen Einkauf) oder zurücksetzen. Der Wert gilt nur für diese Bestellposition und rechnet Gewinn, Marge und Sterne dieser Bestellung neu; er ersetzt den Marktwert-Ersatz („EK geschätzt“) und den Billbee-EK. Gespeichert in `OrderEk` (Bestellnummer + Titel), nicht an der Position, weil Billbee-Abrufe die Positionen neu schreiben. `POST /api/order-ek`. Der EK des Artikels im Sortiment bleibt unberührt (dort weiter in Billbee pflegen). Bilder: `abgleich-30-11/bestellung-ek-anpassen.png`, `bestellung-ek-gesetzt.png`.

## Nachbestellen direkt an der Position (01.12.2026)

Bei jeder Position mit dem Urteil „Nachbestellen“ (und solange „nachbestellt“ gilt) steht unter der Zeile ein Block mit drei Dingen, damit man den Artikel nicht erst öffnen muss (Chris, 01.12.):

- **Bei Cardmarket nachbestellen ↗**: derselbe Link wie im Artikel-Fenster (Direktlink auf die Seltenheit bei RA01 bis RA05, sonst die Cardmarket-Suche, nur Deutsch ab NM). Bei Sammlungen und Mystery-Packs gibt es keinen Link.
- **Menge** (Vorgabe: Empfehlung aus dem Sortiment, sonst 3) und **Nachbestellt**: setzt dieselbe Markierung wie im Artikel (`/api/article-reordered/<id>`). Danach wechselt das Urteil auf „Bestand reicht“, die Seite zeigt „nachbestellt am TT.MM. · n Stk“.
- **Zurücknehmen**, falls versehentlich gesetzt.

Code: `OrderReorder.tsx`, Felder `cardmarketUrl`, `reorderQty`, `reorderedAt`, `reorderedQty` an `OrderItemView`. Bildpaar (Handy, vorher/nachher): `abgleich-01-12/nachbestellen-1.png` und `nachbestellen-2.png`.

## Auslandsporto ohne Tracking unter 20 € (Chris, 02.12.2026)
Eine Auslandsbestellung in **EU und Schweiz** mit einem **Artikelwert unter 20 €** geht nur mit der **180er Marke ohne Tracking** raus (Porto 1,80 € statt 5,30 € mit Tracking). Ab 20 € und in allen anderen Ländern (USA, Großbritannien und so weiter) bleibt es bei Brief plus Tracking. **Sonderfall Malta:** dorthin geht jede Sendung mit Tracking, weil Chris mit dem Land wenig Erfahrung hat (`ALWAYS_TRACKED_CODES` in `src/lib/orders/rating.ts`). Die Schwelle steht in den Einstellungen unter Porto („Ausland: ohne Tracking unter einem Artikelwert von“, Vorgabe 20 €). Die Rechnung der Bestellung nennt die Variante („Porto Ausland (180er Marke, ohne Tracking)“ oder „(Brief + Tracking)“). Das Land wird als ISO-Code gelesen; ein unbekannter Code zählt vorsichtshalber als „mit Tracking“.

## Review-Befunde B1 bis B5 umgesetzt (02.12.2026)
- **B1 Porto-Beschriftung:** `OrderRating.registered` (Inland ab Warenkorb 30 €). Die Rechnung nennt „Standardbrief“ oder „Einschreiben + Marke“, im Ausland weiter mit/ohne Tracking.
- **B2 eine Marge je Seite:** `OrderRating.lines` verteilt Gebühr, Anzeigen, Porto und Verpackung (abzüglich Käufer-Versand) nach Umsatzanteil auf die Positionen; Cent-Rest an die letzte. Die Position zeigt „Umsatz − EK − Kosten anteilig = Gewinn“, die Summe ergibt die Rechnung. Die alte Positions-„Marge“ heißt „Rohmarge“.
- **B3 Urteil:** Für jede Position wird `reorderVerdict` mit dem anteiligen Gewinn der Bestellung neu gerechnet und übernommen, auch wenn es kippt (kein Textvergleich mehr). „EK fehlt“-Näherungen bleiben unberührt.
- **B4 EK zum Verkaufszeitpunkt:** `ShopOrderItem.ekAtSale` (Migration `20261202190000_order_ek_at_sale`, füllt Bestand mit dem heutigen EK). `persistShopOrders` schreibt ihn beim ersten Speichern fest und übernimmt ihn je (Bestellung, Titel). Rangfolge: Hand-EK > ekAtSale > heutiger EK > Marktwert.
- **B5 Liste:** Zeitfenster statt `take 120` (31 Tage ab Berliner Tagesbeginn, „Ältere laden“ in 31er-Schritten, `?tage=`), Summenleiste Woche/Monat (immer ungefiltert), Filter-Chips `?f=verlust,ausland,unvollstaendig`, Vorschaubilder mit `?v=imageGuid`. Code: `filter.ts`, `days.ts` (`periodSums`).
