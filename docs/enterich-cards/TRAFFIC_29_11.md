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

## Kampagnenbericht statt Traffic-Bericht (Chris, 02.12.2026)
Besser als der Traffic-Bericht ist der **Kampagnenbericht je Angebot** (Seller Hub, Marketing, Kampagnen, „Kampagne für Alle“, CSV): Er führt je Angebot den **Status** (Aktiv oder Beendet/Entfernt), Preis, Bestand, Impressions, Klicks und Verkäufe getrennt nach Anzeigen und organisch sowie Anzeigenumsatz und Anzeigengebühr. Packs und andere Spiele stehen nicht drin (rund 24 Angebote), deshalb gilt hier das **Fehlen nicht als beendet**, nur der Status. Die Einstellungen-Karte „eBay-Kampagnenbericht“ erkennt das Format an der Kopfzeile (`src/lib/traffic/campaign.ts`); der alte Traffic-Bericht wird weiter gelesen.

- **Zuordnung:** Aufrufe = Anzeigen- plus organische Klicks, Impressions = Anzeigen plus organisch, Verkäufe = mit Anzeigen plus organisch (Felder `trafficViews`, `trafficImpressions`, `trafficSold`), dazu `adImpressions`, `adClicks`, `adSold`, `adRevenue`, `adFees` am Artikel (Migration `20261202150000_ad_campaign`).
- **Beendet:** Status „Beendet/Entfernt“ bei Artikelnummern, die ein LEC-Artikel trägt → `ebayEndedAt` und ausgeblendet; wieder „Aktiv“ → Markierung gelöscht (Einblenden bleibt Handarbeit). Ein Bericht mit weniger als 100 Zeilen erkennt nichts. Nach einem Kampagnenbericht läuft die Auswertung „Fehlen = beendet“ beim Serverstart nicht mehr (Merker `trafficReportKind`).
- **Sterne (1 bis 5):** je Artikel aus Klickrate (40 %) und Conversion (60 %), jeweils als Platz gegen alle anderen aktiven Artikel (`starsFromRanks` in `percentile.ts`); ab 80 Punkten fünf Sterne, ab 60 vier, ab 40 drei, ab 20 zwei, sonst einer. Ohne mindestens 10 Aufrufe gibt es keine Sterne. In der Tabelle unter den vier Top-%-Zahlen, im Artikel neben der Überschrift, sortierbar („Traffic-Sterne“).
- **Anzeigenzeile im Artikel:** Impressions, Klicks (Klickrate), Verkäufe mit Anzeigen (Conversion der Klicks), organisch verkaufte Stück, Gebühr mit Satz und Gebühr je Verkauf, ROAS.
- **Erinnerung:** monatlich am 29. um 9:07 Uhr für den Kampagnenbericht.
- **Nur aktive Angebote werden getrackt (Chris, 02.12.2026, Seller Hub „Aktive Angebote verwalten“ 1.669):** Aus dem Kampagnenbericht schreibt LEC Traffic und Anzeigen nur von Zeilen mit Status „Aktiv“; von beendeten zählt allein der Status. Beendete und ausgeblendete Artikel stehen nicht im Vergleich der Plätze und bekommen keine Sterne (`attachTrafficRanks`). Im Bericht stehen 1.645 aktive Angebote gegen 1.669 im Seller Hub; die rund 24 fehlenden sind Packs und andere Spiele.
- **eBay ist die eine Wahrheit für „aktiv“ (Chris, 02.12.2026):** Chris deaktiviert Angebote nur bei eBay, Billbee wird dort nicht synchronisiert, deshalb war Billbee mit rund 1.907 aktiven Artikeln höher als eBay (1.669). Der Kampagnenbericht setzt je Artikel `ebayActive` (Aktiv = ja, Beendet/Entfernt = nein, nicht im Bericht = unbekannt/null, wird bei jedem Bericht neu gesetzt). Ein Artikel gilt als aktiv, wenn Billbee ihn führt UND `ebayActive` nicht „nein“ ist; bei „unbekannt“ (Packs und andere Spiele ohne Kampagne) gilt Billbee. Der Filter „Nicht aktiv bei eBay“ (vorher „Nicht im eBay-Shop gefunden“) zeigt, was Billbee aktiv führt, der Bericht aber nicht als aktives Angebot kennt: die Differenz zu eBay.
