# Markt prüfen (30.11.2026)

Anlass: Clorless (3er-Pack) zeigte 2,71 € Marktwert, real kostet es mit Versand etwa 6 €. Befund: die Cardmarket-Preisliste (`price_guide_3.json`) gilt für **alle Sprachen und Zustände**. Ihr „günstigstes Angebot“ (0,20 €) und Ø 1 Tag (0,51 €) liegen weit unter dem deutschen NM-Markt (günstigstes DE-NM-Angebot 1,48 €); beide zählen im Marktwert. Die Cardmarket-API nimmt keine neuen Anträge an, die Produktseiten sind hinter Cloudflare, YGOPRODeck liefert dieselben Werte (Trend 1,30, TCGplayer in US-$). Cardcluster zeigt denselben Ø 7 Tage. Es gibt keine automatische deutsche NM-Quelle.

Gebaut (Chris, 30.11.: „1, 2, 3, 4 ja“; der Ausreißer-Schutz im Marktwert und ein Deutschland-Aufschlag sind ausdrücklich NICHT gebaut):

1. **Volatil-Marke** (`src/lib/market/marketCheck.ts`, `assessVolatility`): günstigstes Angebot oder Ø 1 Tag weichen um mehr als die Hälfte von der Mitte aus Trend/Ø 7/Ø 30 ab (Ø 1 Tag auch nach oben ab ×1,7) und der Unterschied macht mindestens 1 € je Artikel aus. Text im Artikel: „Preisliste unsicher …“.
2. **Cardmarket-Link mit Filter**: gab es schon (`buildCardmarketUrl`: Deutschland, Deutsch, NM, Stückzahl = Pack); er steht jetzt im Block „Markt prüfen“.
3. **Marktwert von Hand**: im Artikel „von Hand setzen“ (EUR je Artikel), gilt 14 Tage vor der Preisliste, dann zurück (`activeOverride`, Felder `marketOverride`/`marketOverrideAt`, `POST /api/article-market-override/<id>`). Wirkt überall, wo `buildMarketComparisonRow` rechnet (Sortiment, Marktpreise, Bestellbewertung ohne EK).
4. **Preis bewegt sich**: Trend mindestens 25 % von Ø 30 Tage entfernt bei einem Artikelwert ab 2 € (`priceMove`). Nach dem täglichen Marktlauf **eine** Sammelmeldung aufs Handy (`notifyPriceMoves`, höchstens eine Meldung je Artikel und Woche, Feld `priceAlertAt`). Filter: Sortiment-Reiter **Markt prüfen** (Volatil, Bewegung oder Hand-Wert, nur mit Bestand).

Bilder: `abgleich-30-11/markt-reiter.png`, `markt-artikel.png`.
