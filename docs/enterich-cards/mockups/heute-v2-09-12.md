# Heute v2 – Erklärung zum Mockup (09.12.2026)

Mockup: `docs/enterich-cards/mockups/heute-v2-09-12.html` (im Browser öffnen; Filter, Sortierung, Abhaken und die Knöpfe reagieren, speichern aber nichts). Alle Karten und Zahlen sind Beispiele. Geprüft bei 1920×1080, 2560×1440, 1280 und Handy (390 breit): kein Querscrollen, kein abgeschnittener Text.

## Was wo steht

1. **Lage-Zeile oben:** fünf Kacheln (Renner leer, Marktwerte bewegt mit ▲/▼, VK-Vorschläge, Rücklage Steuer, Änderungen in 14 Tagen). Ein Klick springt zum Block. „Renner leer“ ist als einzige rot hinterlegt.
2. **Pflicht-Leiste:** Steuer, Termine, fertige Tests und der Einkauf-Hinweis als schmale Chips mit Häkchen in einer Zeile statt als Liste. Die Frist trägt ein gelbes Fälligkeits-Etikett.
3. **Links (breit) „Marktwert bewegt“:** je Karte eine Zeile mit Häkchen, Kartenbild, Name und Set-Code, Bestand, **MW alt → MW neu**, **Diff in € (groß) und % (klein)**, grün bei steigend und rot bei fallend, **VK jetzt → Vorschlag** mit Begründung („+1 € · Empfehlung 8,49 €“) und Knopf **„VK übernehmen“**. Unter dem MW steht klein der bisherige Meldewert „gg. Ø 30“.
   - Sortiert nach **|Diff €|** (nicht %), Spaltenköpfe sortieren um.
   - Filter: Alle / Steigend / Fallend, „nur mit Bestand“ (an), „nur mit VK-Vorschlag“, dazu „Alle N Vorschläge übernehmen“.
   - Kein Vorschlag heißt immer mit Grund: „VK passt“, „halten: Abstand unter 1 €“, „Anheben gesperrt (Ladenhüter)“.
   - **„Erst prüfen“:** Änderungen über ±80 % stehen abgesetzt am Ende, schraffiert, mit Etikett „evtl. falsche Cardmarket-Zuordnung“, ohne VK-Vorschlag, Knopf „Zuordnung prüfen“. Sie verfälschen so weder Sortierung noch Sammelknopf.
   - Ab 2560 Breite kommt eine Spalte „14 Tage“ mit Mini-Kurve dazu.
4. **Rechts (460 px, ab 2560: 560 px) „Renner nachkaufen“:** Gruppe **„Leer“** zuerst (roter Rand, graues Bild mit Banderole „LEER“, große rote 0, „leer seit X Tagen“), darunter „Fast leer“. Je Karte: Bestand, Verkäufe 365 T, letzter Verkauf, MW / EK, zwölf Monatsbalken, Knöpfe „Nachbestellt“, „Erstmal nicht“, „Einkauf ↗“. Hat ein Renner heute auch eine MW-Bewegung, steht das als Zeile dabei („Nachkauf wird teurer“).
5. **Unten „Marktwert-Verlauf 14 Tage“:** eine Leiste mit 14 Tages-Kacheln, je Tag ein grüner Balken nach oben (gestiegen) und ein roter nach unten (gefallen), Anzahl darüber, blauer Punkt = es gab eine Meldung. Ein Klick öffnet den Tag darunter in derselben Zeilenform wie links (ohne Häkchen). Heute ist die Liste oben, also klappt dort nichts doppelt auf.
6. **Schmaler als 1280 / Handy:** eine Spalte, Renner rücken nach oben (kurz und dringend), die Zeile bricht in Name / MW und Diff / Bestand und VK / Knopf um; Pflicht-Leiste und Tages-Leiste wischen seitlich.

Termine-Editor, „Letzter Bericht“ und Einstellungen bleiben unverändert unter dem Verlauf (im Mockup weggelassen).

## Offene Entscheidungen (3)

1. **„VK übernehmen“: Was soll der Knopf tun?** In LEC gibt es heute keinen Schreibweg zu eBay für Preise. Variante A: der Knopf merkt den neuen VK nur vor (Liste „bei eBay ändern“, du trägst ihn dort ein, LEC hakt ab, sobald der Abgleich den neuen Preis sieht). Variante B: LEC ändert den Preis direkt bei eBay (neuer Schreibweg, mehr Bau, mehr Risiko). Empfehlung: A zuerst.
2. **Was ist „MW alt“?** Im Mockup der Stand vor der letzten Bewegung (Vortag, wie im Verlauf). Alternative: der MW, als du den VK zuletzt gesetzt oder die Karte zuletzt abgehakt hast; das zeigt die ganze Drift seit deiner letzten Entscheidung, ist aber ein neuer Merker je Artikel. Empfehlung: Vortag, „gg. Ø 30“ bleibt als Zweitzahl.
3. **Welche Karten kommen in die linke Liste?** Heute nur die gemeldeten (Trend ≥ 25 % gegen Ø 30, mit Bestand). Vorschlag im Mockup: alle Tagesänderungen ab 10 % und 0,30 € (wie der Verlauf) plus leere Renner mit MW-Bewegung (sichtbar, wenn „nur mit Bestand“ aus ist). Das sind mehr Zeilen, dafür nach Euro sortiert. Passt das, oder bei der 25-%-Schwelle bleiben?

## Bauliste (Umsetzung Sonnet)

**Daten neu laden**
- Ein Lader `loadHeuteMarkt(prisma, now)` (neu, z. B. `src/lib/report/heuteMarkt.ts`), der je Artikel liefert: `id`, Name, Set-Code/Rarität, `stock`, MW vorher/nachher (aus `mwVerlauf` in `src/lib/market/history.ts`, heutiger Tag), `pct`, Differenz in €, Trend gegen Ø 30 (`priceMove`), `ebayPrice` (aktueller VK), Empfehlung und Schritt über `rowPriceStep` (`src/lib/dashboard/rowPriceStep.ts`, nutzt `priceStep`), Ladenhüter-Kennzeichen, `matchQuality`, Kennzeichen „Renner“.
- `mwVerlauf` nimmt bisher nur Artikel mit Bestand > 0: für leere Renner erweitern (Artikel mit `units365 ≥ 4` auch bei Bestand 0).
- Prüf-Kennzeichen: `|pct| ≥ 0,8` oder `matchQuality` nicht „eindeutig“ (reine Funktion mit Test).
- `RennerArticle` / `loadRennerArticles` (`src/lib/report/load.ts`) um MW, EK, `ebayPrice`, Verkäufe je Monat (12 Werte) und „leer seit“ (Tag des letzten Verkaufs bzw. Bestandswechsels) ergänzen. Sortierung in `rennerEntries`: Bestand 0 zuerst, dann `units365`.
- Verlauf: `MwAenderung` um Differenz € und die Felder der Zeile ergänzen, damit die Tagesliste dieselbe Komponente nutzt; `MwTag` hat `hoch`/`runter` schon.
- Zusammenfassung (`summarize` in `morning.ts`) liefert zusätzlich Zahlen für die Kacheln (Renner leer / fast leer, bewegt ▲/▼, Vorschläge, Rücklage).

**Komponenten**
- neu `HeuteLage` (Kacheln), `PflichtLeiste` (Chips mit Häkchen; nutzt `/api/heute/erledigt` wie `MorningChecklist`).
- neu `MarktZeile` (eine Zeile, auch für den Verlauf) und `MarktListe` (Client: Filter, Sortierung, Gruppe „Erst prüfen“, Sammelknopf).
- neu `RennerBlock` / `RennerKarte` (Knöpfe über die vorhandenen Routen `/api/article-reordered/[id]` und `/api/article-reorder/[id]`).
- neu `MwVerlaufLeiste` (Tages-Kacheln, Klick lädt/zeigt die Tagesliste mit `MarktZeile`).
- geändert `src/app/heute/page.tsx` (Raster zwei Spalten, `max-width` von 900 px weg), `src/components/report/heute.css` (neue Klassen, Umbruch 1280 / 1100 / 700).
- `MorningChecklist` bleibt nur für „Erledigt“ (Häkchen zurücknehmen) und die Arten ohne eigenen Block (Fehler, Kampagne).
- Bilder: `<img src="/api/article-image/[id]" loading="lazy">` im Format 59×86, Platzhalter-Kachel bei fehlendem Bild.
- Je nach Antwort auf Frage 1: neue Route „VK vormerken“ (Variante A: Feld am Artikel + Abgleich beim nächsten eBay-Sync) oder Schreibweg zu eBay (Variante B).
- Der Morgenbericht aufs Handy (`buildMorningReport`) bleibt inhaltlich gleich; nur die Seite wird neu aufgebaut. Tests: Lader, Prüf-Kennzeichen, Renner-Sortierung, Filter/Sortierung der Liste.
