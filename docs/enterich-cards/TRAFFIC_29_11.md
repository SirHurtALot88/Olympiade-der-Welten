# eBay-Traffic im Sortiment (29.11.2026)

Der eBay-Bericht „Listings Traffic Report“ (CSV, 90 Tage) wird in **Einstellungen → eBay-Traffic (90 Tage)** eingelesen und über die eBay-Artikelnummer den Artikeln zugeordnet. Gespeichert werden nur Aufrufe, Impressions, verkaufte Stück und der Stand des Berichts (Felder `trafficViews`, `trafficImpressions`, `trafficSold`, `trafficAt` am Artikel).

Er wirkt dort, wo ohnehin entschieden wird, nicht auf einer eigenen Seite:

| Fall | Regel | Wo |
|---|---|---|
| Unsichtbar | in 90 Tagen kein Aufruf, seit mindestens 30 Tagen gelistet, Bestand > 0 | Sortiment-Reiter **Auslisten**, Marke „0 Aufrufe“; im Artikel: neu einstellen oder auslisten |
| Angesehen, nicht gekauft | mindestens 30 Aufrufe, kein Verkauf, Bestand > 0 | Sortiment-Reiter **Preis ändern**, Marke „N Aufrufe, 0 Verkäufe“; im Artikel: liegt der Preis über dem Marktwert, steht die Prozentzahl und der Zielpreis dabei, sonst „Foto, Zustand, Titel prüfen“ |
| Läuft | Verkäufe vorhanden | nur im Artikel: Verkäufe aus Aufrufen (Konversion) |

Ein Bericht, der älter als 100 Tage ist, wird nicht mehr verwendet. Die Anzeigen-Rechnung bleibt bei den 8,5 %: der Bericht sagt nicht, welche Verkäufe über eine Anzeige kamen.

Code: `src/lib/traffic/` (parse, assess, Tests), `/api/traffic-import`, `TrafficCard.tsx`, `tasks.ts`, `PreisBoard.tsx` (`TrafficPill`), `ArtikelDetail.tsx`. Bildabgleich: `abgleich-29-11/`.

Erster echter Bericht (bis 29.11.2026): 1.670 Angebote, 22.393 Aufrufe, 555 verkaufte Stück, 247 Angebote ohne Aufruf, 73 mit mindestens 30 Aufrufen und ohne Verkauf.

## Einordnung gegen die anderen Artikel (Chris, 02.12.2026)
Im Artikel-Fenster stehen Impressions, Aufrufe, Klickrate (Aufrufe je Impression) und Conversion (Verkäufe je Aufruf) jeweils mit „Top x %“ gegen alle aktiven Artikel mit frischem Traffic-Bericht (`src/lib/traffic/percentile.ts`; Platz 1 = beste; bei gleichen Werten die Mitte der Gruppe, damit viele Nullen niemanden nach oben schieben; Conversion erst ab 10 Aufrufen). Grün bis Top 25 %, gelb ab Top 75 %. Der Block steht kompakt dort, wo vorher „Für Preisvorschläge“ war; die Preisvorschläge sind unter die Verkäufe gewandert.

## Beendete Angebote aus dem Traffic-Bericht (Chris, 02.12.2026)
Der eBay-Shop-Abruf scheitert seit Wochen mit **HTTP 403** (eBay sperrt den Server), deshalb wurde „bei eBay beendet“ nicht mehr erkannt. Der Traffic-Bericht führt jedes aktive Angebot mit Artikelnummer (Stand 29.11.: 1.670 Angebote, im Seller Hub 1.669 aktiv). Beim Einlesen gilt deshalb: **Artikel mit eBay-Nummer in LEC, die nicht im Bericht stehen, sind beendet** (`ebayEndedAt` gesetzt und ausgeblendet, auch mit Bestand); stehen sie später wieder drin, wird die Markierung gelöscht (Einblenden bleibt Handarbeit). Schutz: der Bericht braucht mindestens 100 Angebote und muss mindestens 30 % der LEC-Artikel mit Nummer treffen, Artikel, die erst nach dem Berichtsende angelegt wurden, zählen nicht. Code: `src/lib/traffic/ended.ts`, Route `/api/traffic-import`; die Meldung nach dem Einlesen nennt, wie viele erkannt wurden. **Ohne erneutes Einlesen:** beim Serverstart wertet LEC den zuletzt gespeicherten Bericht einmal aus (ein Artikel steht im Bericht, wenn sein `trafficAt` dem jüngsten Berichtsende entspricht; `src/lib/traffic/endedApply.ts`, Merker `trafficEnded:<Berichtsende>` in AppSetting), damit ein von Hand eingeblendeter Artikel eingeblendet bleibt.
