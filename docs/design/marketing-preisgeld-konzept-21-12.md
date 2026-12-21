# Marketing mit eigenen Ansichten, Sponsoren mit TV-Geldern (Konzept 21.12.)

**Stand:** Konzept und Mockup, kein Spielcode. Gebaut wird erst nach Chris' „bau das".
**Mockup:** `public/mockups/marketing-preisgeld-21-12.html` (klickbar, sechs Ansichten).
**Bilder:** `docs/design/marketing-preisgeld-konzept-21-12/` (1920×1080), dazu 2560×1440 unter `/mnt/project-files/abnahme/marketing-preisgeld-konzept-21-12/`.

## Anlass (Chris, 21.12. 20:45)

- „Dann möchte ich gerne eine eigene Ansicht haben für Fans, Marketing, Verlauf und den Markenbotschafter. Also nicht nur, dass sich rechts das verändert […]. Dass bei Fans sieht man wirklich, dass mit den Fans auch vielleicht eine Entwicklung."
- „Gesicht klingt auch irgendwie weird. […] Markenbotschafter oder sowas müsste dahin."
- „Da fehlt dann übrigens auch noch ein Reiter mit der Preisgeldverteilung. Also einmal, dass man sieht, wie viel Gelder werden verteilt und wie werden sie verteilt, was ist der Sockelbetrag und was ist der Preisgeldbetrag."
- Zum Farb-Partner-Topf: „Das finde ich übrigens wirklich cool, dass es da quasi noch so einen Extratopf gibt. Den sollte man auch wirklich beibehalten."
- Zu „Vertrag im Detail" und „Ziele und Prämien": „Da steht jetzt viel, weiß ich aber noch nicht, ob mir das viel sagt."

## Was heute stört

**Marketing** (`app/foundation/marketing/MarketingModern.tsx`): Die Reiter Fans, Marketing und Verlauf tauschen nur die schmale Spalte rechts. Die Mitte bleibt immer die Kadertabelle. Wie sich die Fans entwickeln, sieht man nirgends als Bild. Der vierte Reiter heißt „Gesicht".

**Sponsoren** (`SponsorenSterne.tsx`): Wer einen Vertrag hat, sieht im ersten Reiter „Angebote" eine fast leere Fläche. Die Frage „Wie komme ich an mein Geld?" ist auf drei Reiter verteilt. Wie die Liga ihr Geld verteilt (Sockel und Leistung), steht nirgends.

## Vorschlag Marketing: vier Reiter, vier volle Ansichten

Jeder Reiter füllt den ganzen Bildschirm. Der Reiter selbst zeigt schon die wichtigste Zahl.

| Reiter | Beantwortet | Was man sieht |
|---|---|---|
| **Fans** | Wie viele Fans habe ich, und warum werden es mehr oder weniger? | Fanbasis als Linie je Spieltag mit Stammkundschaft, Gründe für die Bewegung (letzter Spieltag und Saison), Heimspiele mit Auslastung und Ticketgeld, Vergleich mit den 20 Klubs der Liga, rechts das Fanprofil (wer sie sind, was sie mögen und meiden, Farbe der Fans, Passung des Kaders) |
| **Marketing** | Wohin geht das Werbegeld? | Oben eine Rechenzeile: Werbegeld im Kader, davon an die Spieler, Team-Anteile, plus Teammarke, mal Weltlage, gleich Geld in der Kasse. Darunter der Kader als sortierbare Tabelle (Reichweite, Passung, Werbegeld, Team-Anteil). Rechts der gewählte Spieler mit drei Fragen: Warum fällt der Spieler auf, warum passt er zu den Fans, wie viel bekommt das Team |
| **Verlauf** | Was ist bisher passiert? | Links die Saison Spieltag für Spieltag (Fans, Stimmung, Marketing-Geld, Tickets). Rechts „Saison für Saison" als Liste, die mit jeder Saison eine Zeile bekommt, dazu Bestmarken und eine Chronik |
| **Markenbotschafter** | Wen wähle ich, und was bringt das? | Die sechs besten Spieler im Vergleich: Werbegeld ohne Wahl und als Botschafter, Team-Anteil, Geld ans Team, Moral. Rechts der gewählte Spieler groß mit den Regeln |

**Name:** „Markenbotschafter" ersetzt überall „Gesicht" und „Aushängeschild" (Reiter, Marke in der Tabelle, Baustein im Team-Anteil, Texte in Postfach und Hover). Die Regel dahinter bleibt, wie sie ist: einer der sechs besten Spieler, einmal je Saison, Werbegeld +25 %, Team-Anteil +8.

## Vorschlag Sponsoren: drei Reiter

| Reiter | Inhalt |
|---|---|
| **1 Mein Sponsor** (neu) | Eine Seite für die Frage „Wie komme ich an mein Sponsorgeld?": sicher, Stand heute, höchstens. Darunter eine Leiste von der Garantie bis zum Höchstbetrag, die drei Prämien mit Platz und Chance, das Sponsorziel mit Fortschritt, die Abrechnung „wenn heute Schluss wäre". Rechts groß der **Farb-Partner-Bonustopf**. Ohne Vertrag stehen hier wie heute die Angebote |
| **2 Vertrag im Detail** (bleibt) | Das ist der Vertrag selbst mit dem Balkenbild „Auszahlung je Endrang". Vorschlag: die Tabelle „Was die Sterne bedeuten" nur noch bei den Angeboten zeigen, nach der Unterschrift hilft sie nicht mehr |
| **3 TV-Gelder** (neu) | Die Verteilung der Liga, siehe unten |

**„Ziele und Prämien" geht in „Mein Sponsor" auf.** Der heutige Reiter zeigt dieselben Dinge (Sponsorziel, Prämien, Hochrechnung, Farb-Partner), aber mit viel Erklärtext: drei Kästen „Was zählt, So nimmst du Einfluss, Wo du es siehst", ein Block „Hier siehst du es auch", ein Vergleich mit Verträgen, die man gar nicht hat. Das Mockup zeigt dieselben Zahlen auf einer Seite und lässt die Erklärkästen weg (sie können in den Hover).

**Farb-Partner bleibt und wird sichtbarer.** Eigene große Karte: deine zwei Farben mit Platz unter den Partnern, die Geldränge 1 bis 6 als Reihe, die Aufteilung des Topfs (40, 25, 15, 10, 5, 5 %), dazu die Stärke deines Kaders in allen vier Farben als Hilfe für die nächste Vertragswahl.

## Der Reiter TV-Gelder

Vier Karten, alle Zahlen aus der Regel `docs/regeln/ligageld.md` (Bundesliga-Weg):

1. **Der Topf der Liga:** ein Balken mit vier Teilen: Liga 1 Sockel, Liga 1 Leistung, Liga 2 Sockel, Liga 2 Leistung. Darunter in einer Zeile, dass die eigenen Sponsoren getrennt dazukommen.
2. **Dein TV-Geld:** dein Betrag groß, zerlegt in Sockel und Leistung, je Spieltag, bisher gezahlt, Ausblick auf die nächste Saison.
3. **Platz für Platz:** sortierbare Tabelle aller 20 Klubs einer Liga (umschaltbar Liga 1 und Liga 2) mit Balken Sockel plus Leistung.
4. **So wird verteilt:** fünf Sätze: Liga 1 bekommt je Klub doppelt so viel wie Liga 2. Die Hälfte ist der Sockel. Die andere Hälfte gibt es für Leistung über fünf Saisons (5, 4, 3, 2, 1). Der Beste bekommt das Dreifache des Letzten. Gezahlt wird je Spieltag, kein Preisgeld am Saisonende. Dazu ein Kasten zu Auf- und Absteigern.

**Name des Reiters:** Im Spiel heißt der Posten schon „TV-Gelder" (GuV, PR #2799). Deshalb heißt der Reiter im Mockup genauso. „Preisgeld" wäre falsch, weil es am Saisonende kein Preisgeld mehr gibt.

## Was im Mockup echt ist

- **Echt** (Live-Abbild 21.12. 20:40, Spielstand „CF new", Well Done, Saison 1, nach Spieltag 3): Kader, Werbegeld, Passung, Team-Anteile, Fanprofil, Fanbasis je Spieltag, Gründe, Stimmung, Heimspiele, Dauerkarten, Fans der 20 Klubs, Sponsorvertrag, Prämien, Sponsorziel, Farb-Partner, Ruf, Markenbotschafter-Kandidaten.
- **Gerechnet:** die TV-Gelder. **„CF new" läuft noch mit der alten Sponsor-Regel**, weil die Bundesliga-Verteilung nur in neuen Spielen gilt (Stempel `ligageld` steht dort auf `alt`). Die Zahlen im Reiter TV-Gelder zeigen, was dieselbe Liga (40 Klubs, Welt-Faktor 1,08) mit der neuen Regel bekäme. Der Ausblick auf Saison 2 nimmt die Tabelle von heute als Endstand.
- **Beispiel:** nur die Zeilen Saison 2 bis 4 im Verlauf, und nur hinter dem Schalter „Beispiel: 4 Saisons zeigen".

## Was beim Bau zu klären ist

- **TV-Gelder in alten Spielständen:** Der Reiter erscheint nur, wenn die neue Regel gilt (`ligageldGilt`). In alten Spielen bleibt die Sponsoren-Seite bei „Mein Sponsor" und „Vertrag im Detail".
- **Fremde Klubs:** Die Tabelle „Platz für Platz" und der Vergleich „Fans in Liga 1" zeigen Zahlen anderer Klubs. Der Nebel-Filter nimmt heute fremde Finanzposten weg (siehe PR #2799, Feld `tvGeldCash`). Für beide Listen braucht es ein öffentliches Feld, oder die Fans fremder Klubs werden nur als Rang gezeigt. Das ist eine Frage an Chris (unten).
- **Verlauf über mehrere Saisons:** Fans, Stimmung, Markenbotschafter und Marketing-Geld am Saisonende werden heute nicht je Saison aufgehoben. Der Saisonwechsel muss eine kleine Zeile je Team ablegen. Die Stimmung gibt es heute nur je Heimspiel und als aktuellen Wert, nicht je Spieltag; für die Linie reicht ein Wert je Spieltag im Fan-Verlauf.
- **Mehrspieler:** alle Ansichten lesen das aktive Team (`activeManagerTeamId`), nichts ist fest auf ein Team gebaut. Im Mockup steht Well Done nur als Beispiel.
- **Nur Anzeige:** keine Regel und kein Geldfluss ändert sich. Es braucht keinen Stempel, und der Fingerabdruck der Wertung darf sich nicht bewegen.
- **Tabellen:** Kader (Marketing) und „Platz für Platz" (TV-Gelder) sind im Mockup sortierbar. Die Botschafter-Tabelle und „Saison für Saison" bekommen das beim Bau.

## Abgleich gegen die Stilregeln

Geprüft an eigenen Aufnahmen bei 1920×1080 und 2560×1440, alle sechs Ansichten plus Liga 2 und Verlauf-Beispiel: kein Seitenscroll, keine Überlappung, kein abgeschnittener Text (per Skript und per Auge), Schriften RaniraSeason und Barlow Condensed lokal, Klassen in Klassenfarbe, Rang 1 ist der beste, Geld groß je Saison und klein je Spieltag, volle Bildschirmbreite.

## Bau in Scheiben (je ein frischer Thread, Sonnet baut)

1. **M1 Name:** „Markenbotschafter" statt „Gesicht" und „Aushängeschild" in allen Texten. Klein.
2. **M2 Fans und Marketing als eigene Ansichten:** Daten sind vorhanden (`holeArenaStand`, `marketingTeamUebersicht`).
3. **M3 Verlauf und Markenbotschafter:** braucht die kleine Ablage je Saison.
4. **S1 Reiter TV-Gelder:** liest `lib/sponsors/tv-geld.ts` und `ligageld-spielstand.ts`, öffentliches Feld für fremde Klubs.
5. **S2 Mein Sponsor:** ersetzt „Ziele und Prämien", nimmt die Zahlen aus `baueSterneUebersicht`.

Jede Scheibe endet mit Aufnahmen neben diesem Mockup und einer PM-Sichtung vor dem Merge.

## Fragen an Chris

1. **Name des neuen Reiters:** „TV-Gelder" (so heißt der Posten schon in den Finanzen) oder lieber „Ligageld"?
2. **„Ziele und Prämien" in „Mein Sponsor" aufgehen lassen?** Dann gibt es drei statt vier Reiter. Empfehlung: ja.
3. **Fans der anderen Klubs offen zeigen** (wie im Mockup) oder nur den eigenen Rang?
4. **„Markenbotschafter" überall** statt „Gesicht" und „Aushängeschild": passt das Wort so?
5. **Bauen?** Wenn ja, in der Reihenfolge oben, oder zuerst der TV-Gelder-Reiter.

## Verbrauch dieses Threads

100 % Fable, keine Subagenten (0 % Opus, 0 % Sonnet). Eigene Schätzung grob 25 bis 35 Mio. Tokens einschließlich Cache-Lesen; die Schätzungen der Threads liegen erfahrungsgemäß zu tief, die echte Zahl steht in der App. 0 PixelLab-Generationen.
