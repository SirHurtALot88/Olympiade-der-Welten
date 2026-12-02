# LEC: To-do (Stand 14.11.)

**Stand 14.11.:** Punkte 1 bis 6 sind umgesetzt (Kapital-Panel auf der Sortiment-Seite, Drawer-Gruppen „Kennzahlen“ und „Schwund & Retouren“, Rechenlogik in `src/lib/dashboard/kennzahlen.ts`). Punkt 7 wartet auf eine Beispielbestellung (siehe unten).

Von Chris am 13.11. zur Umsetzung am 14.11. freigegeben (Budget). Reihenfolge wie unten.

## A. Aus vorhandenen Daten (kein neuer Zugang nötig)

1. **Kapitalbindung und Umschlag:** Bestand × EK je Artikel, Ordner und Kartenart; Umschlagsdauer. Sichtbar machen, wie viel Geld in Ladenhütern steckt.
2. **Verkaufspreis gegen Marktwert zum Verkaufszeitpunkt:** aus `MarketPriceHistory` (gesammelt erst ab dem ersten Cardmarket-Sync nach dem Deploy von #1432). Zeigt zu billig verkaufte Karten und liegen gebliebene Marge.
3. **Wirkung einer Preisänderung:** `PriceChange` und `Sale` vorher/nachher in gleich langen Fenstern; Preisänderung ab 10 % setzt die Preis-Uhr zurück. Speist Auslisten- und Preisregeln.
4. **Tage bis zum ersten Verkauf:** genauer als die Schätzung aus der eBay-Artikelnummer (`listedAge.ts`), sobald „zuerst gesehen“ je Artikel gespeichert ist.

## B. Billbee trackt es nicht, wir erfassen es selbst

5. **Tage ohne Bestand:** täglicher Bestandsstand je Artikel (`StockMovement` nutzen oder täglichen Schnappschuss anlegen); Tempo nur über Tage mit Bestand rechnen; Grundlage der Nachbestell-Liste.
6. **Retouren, Reklamationen, Schwund:** eigene Erfassung (beschädigt, verloren, zurück); fließt in die Marge ein.
7. **Tatsächliche Marge je Bestellung:** echte Versandkosten und eBay-Gebühren aus der Billbee-Bestellung statt Pauschalen. **Offen:** `map.ts` liest aus der Bestellung bisher nur Positionen (Datum, Menge, Preis). Welche Felder Versand und Gebühren tragen, ist nicht belegt; dafür braucht es das JSON einer echten Bestellung (z. B. über „Bestellung prüfen“, ohne Kundendaten).

## C. Später, braucht Zugang von Chris

- eBay-Aufrufe und Beobachter je Angebot (eBay-API oder Seller-Hub-Export).
- Konkurrenzpreise bei eBay und Angebotsmenge bei Cardmarket.

## D. Weitere offene Entscheidungen

- Status „Abverkauf“ für Artikel ohne EK (ab 90 Tagen stärkerer Abschlag, höchstens 50 %, nie unter Marktwert): Chris hat noch nicht geantwortet.
- Auslisten-Button auch in der Listenzeile oder umbenennen: Chris hat noch nicht geantwortet.
- Obergrenze von etwa 50 Kandidaten für Auslisten ist noch nicht gebaut.

## E. Ab 2027

- **Rechnungen per E-Mail über Billbee versenden (Chris, 02.12.):** neues Mail-Konto für LEC anlegen und in Billbee als SMTP-Versand hinterlegen, damit Mails über das neue Konto rausgehen. Einstellungen: Port 587 mit STARTTLS (oder 465 mit SSL/TLS, nicht gemischt), Benutzername die volle Adresse, bei Zwei-Faktor ein App-Passwort. **Kein Testkauf:** Chris will nur das Setup grob vorbereiten und den Versand über das neue Konto möglich machen. Ob eBay die Mails mit PDF an die anonymisierte Käuferadresse weiterleitet, bleibt, wie es ist (Community-Berichte: teils blockiert, nicht verlässlich bestätigt). Kein Versand per Post.

- **Version in der Seitenleiste (Chris, 02.12.):** unten steht „Version <Kurz-Commit> · seit <Datum Uhrzeit>“, dieselben Angaben liefert `/api/health` (`version`, `builtAt`, `startedAt`). Die Bauzeit wird beim Bauen eingesetzt; der Kurz-Commit kommt aus `auto-deploy.sh` (Build-Argument `LEC_COMMIT`) und erscheint ab dem ersten LEC-Bau nach diesem Stand, weil ein laufendes `auto-deploy.sh` noch aus der alten Datei liest.
