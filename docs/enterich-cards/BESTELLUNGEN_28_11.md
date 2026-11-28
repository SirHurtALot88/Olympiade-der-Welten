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
| 4 Artikel am Handy mit „Lohnt sich Nachbestellen?“ | fehlt, Etappe 3 |
| 5 „Gerade nachbestellt“ im Lager | drin |
| 6 getrennte Aktualisierungen | fehlt, Etappe 3 (nur der kompakte Bestellabruf hat schon einen Knopf) |
| 1 Meldung aufs Handy | fehlt, Etappe 2 (Webhook und Web-Push) |
| Bestellliste | zusätzlich zum Mockup, damit man Bestellungen findet |

## Folgeetappen

2. Billbee-Webhook (`POST /api/v1/webhooks`, Echo-Test beim Anlegen) und Web-Push für Android, Meldung öffnet die Bestellung.
3. Handy-Ansicht des Artikels mit „Lohnt sich Nachbestellen?“, getrennte Aktualisierungen mit eigenem Knopf (Cardmarket täglich um 0 Uhr), Gebührenaktion mit Enddatum in den Einstellungen.
