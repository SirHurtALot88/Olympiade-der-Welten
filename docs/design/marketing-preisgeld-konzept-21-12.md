# Marketing mit eigenen Ansichten, Sponsoren mit TV-Geldern (Konzept 21.12.)

**Stand:** Konzept und Mockup, kein Spielcode. **Bau freigegeben von Chris am 22.12. 07:56** („ansonsten siehts gut aus bitte einbauen"). Gebaut wird in frischen Threads, Scheiben siehe unten.
**Mockup:** `public/mockups/marketing-preisgeld-21-12.html` (klickbar, sechs Ansichten).
**Bilder:** `docs/design/marketing-preisgeld-konzept-21-12/` (1920×1080), dazu 2560×1440 unter `/mnt/project-files/abnahme/marketing-preisgeld-konzept-21-12/`.

## Anlass (Chris, 21.12. 20:45)

- „Dann möchte ich gerne eine eigene Ansicht haben für Fans, Marketing, Verlauf und den Markenbotschafter. Also nicht nur, dass sich rechts das verändert […]. Dass bei Fans sieht man wirklich, dass mit den Fans auch vielleicht eine Entwicklung."
- „Gesicht klingt auch irgendwie weird. […] Markenbotschafter oder sowas müsste dahin."
- „Da fehlt dann übrigens auch noch ein Reiter mit der Preisgeldverteilung. Also einmal, dass man sieht, wie viel Gelder werden verteilt und wie werden sie verteilt, was ist der Sockelbetrag und was ist der Preisgeldbetrag."
- Zum Farb-Partner-Topf: „Das finde ich übrigens wirklich cool, dass es da quasi noch so einen Extratopf gibt. Den sollte man auch wirklich beibehalten."
- Zu „Vertrag im Detail" und „Ziele und Prämien": „Da steht jetzt viel, weiß ich aber noch nicht, ob mir das viel sagt."

**Nachtrag Chris, 21.12. 22:25 bis 22:28 (Kommentare an den Bildern):**

- Zur TV-Tabelle, in der Saison 1 für alle gleich war: „ja dann mach doch S1 nach ergebnis von S1 und S2 dann nach S2+S1 also die aktuelle + 4 letzten quasi"
- „und an der stelle kannst du ja auch den wirtschaftsfaktor hinterlegen weil der die gelder ja beeinflusst der steht da oben so klein obwohl er so wichtig ist"
- Zu den Prämien nach Rang in „Mein Sponsor": „Das nach rängen ist doch eigentlich nicht mehr aktuell das macht doch jetzt das TV Ding. Sponnsoren haben nen sockel betrag und einige sonderziele die man erreichen kann + das farb partner ding"

Mockup und Text unten sind auf diesen Stand gebracht. Zwei davon sind **Regeländerungen** und brauchen einen eigenen Bau mit Stempel, siehe „Regeländerungen aus dem Nachtrag".

**Entscheidung Chris, 22.12. 07:56:** „ja tv geld pro spieltag! am letzten Spieltag gibt es dann nur eine Korrekturbuchung, die soll auch zum jeweiligen aktuellen Stand angezeigt werden, so haben die Teams cash aber sehen auch ob es ggf. zu viel oder zu wenig ist bzw da noch was abgebucht wird. ansonsten siehts gut aus bitte einbauen"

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
| **1 Mein Sponsor** (neu) | Eine Seite für die Frage „Wie komme ich an mein Sponsorgeld?": sicher, Stand heute, höchstens. Darunter eine Leiste mit drei Teilen und drei Kästen dazu: **1 Sockel** (fester Betrag, je Spieltag gebucht), **2 Sonderziele** (Aufgaben vom Sponsor, je mit Fortschrittsbalken), **3 Farb-Partner** (Bonustopf). Rechts „Wenn heute abgerechnet würde" und ein Hinweis, dass der Tabellenplatz über die TV-Gelder bezahlt wird. **Keine Prämien nach Tabellenrang mehr** (Chris, 21.12. 22:28) |
| **2 Vertrag im Detail** (bleibt) | Das ist der Vertrag selbst mit dem Balkenbild „Auszahlung je Endrang". Vorschlag: die Tabelle „Was die Sterne bedeuten" nur noch bei den Angeboten zeigen, nach der Unterschrift hilft sie nicht mehr |
| **3 TV-Gelder** (neu) | Die Verteilung der Liga, siehe unten |

**„Ziele und Prämien" geht in „Mein Sponsor" auf.** Der heutige Reiter zeigt dieselben Dinge (Sponsorziel, Prämien, Hochrechnung, Farb-Partner), aber mit viel Erklärtext: drei Kästen „Was zählt, So nimmst du Einfluss, Wo du es siehst", ein Block „Hier siehst du es auch", ein Vergleich mit Verträgen, die man gar nicht hat. Das Mockup zeigt dieselben Zahlen auf einer Seite und lässt die Erklärkästen weg (sie können in den Hover).

**Sonderziele:** Heute hat jeder Vertrag ein Sponsorziel und die Sponsorentermine. Vorschlag: zwei bis drei Sonderziele je Vertrag aus dem Katalog, den es schon gibt (`lib/sponsors/sponsor-sterne-ziele.ts`: Platz in einer Farbe, einen Spieler zum Star machen, Werbegeld des Kaders, Spieler entwickeln, Ergebnis der Spieltage, Termine zusagen). Kein Ziel hängt am Tabellenplatz. Im Mockup sind Ziel 1 (Platz in POW) und Ziel 2 (Termine) echt aus dem Vertrag, Ziel 3 (Werbegeld) ist ein Vorschlag und so beschriftet.

**Farb-Partner bleibt und wird sichtbarer.** Eigene große Karte: deine zwei Farben mit Platz unter den Partnern, die Geldränge 1 bis 6 als Reihe, die Aufteilung des Topfs (40, 25, 15, 10, 5, 5 %), dazu die Stärke deines Kaders in allen vier Farben als Hilfe für die nächste Vertragswahl.

## Der Reiter TV-Gelder

Fünf Karten. Grundlage ist `docs/regeln/ligageld.md` (Bundesliga-Weg) mit Chris' Änderung vom 21.12. 22:26: **die laufende Saison zählt mit.**

1. **Weltwirtschaft** (neu, Chris 22:27): der Faktor groß (hier ×1,08), was er bedeutet (+8 % auf TV-Gelder und Sponsoren, je Klub 38,9 C statt 36,0 C), eine Skala von Krise ×0,70 bis Boom ×1,30 und der Ausblick auf fünf Saisons (jetzt, steht fest, Prognose). Dazu steht der Faktor im Seitenkopf der Sponsoren-Seite neben dem Sponsor-Ruf.
2. **Der Topf der Liga:** ein Balken mit vier Teilen: Liga 1 Sockel, Liga 1 Leistung, Liga 2 Sockel, Liga 2 Leistung. Darunter die Spanne je Klub in beiden Ligen und der getrennte Topf der eigenen Sponsoren.
3. **Dein TV-Geld:** dein Betrag nach dem Tabellenstand von heute, zerlegt in Sockel und Leistung, je Spieltag, eine Skala von Platz 20 bis Platz 1 und was jeder Platz bringt. Darunter die **Korrektur, Stand heute** (Chris, 22.12.): bisher gezahlt, was nach der Tabelle von heute für die gespielten Spieltage zustünde, und die Differenz, die am letzten Spieltag verrechnet wird (plus oder minus, mit Hover-Erklärung).
4. **Platz für Platz:** sortierbare Tabelle aller 20 Klubs einer Liga (umschaltbar Liga 1 und Liga 2) mit Balken, Sockel, Leistung, Summe der Saison und Betrag je Spieltag.
5. **So wird verteilt:** fünf Sätze: Liga 1 bekommt je Klub doppelt so viel wie Liga 2. Die Hälfte ist der Sockel. Die andere Hälfte gibt es für Leistung: laufende Saison und die vier davor (5, 4, 3, 2, 1). Der Beste bekommt das Dreifache des Letzten. Gezahlt wird je Spieltag nach der Tabelle von heute, am letzten Spieltag gleicht eine Korrekturbuchung auf die Endtabelle aus (Chris, 22.12.). Dazu ein Kasten für Auf- und Absteiger.

**Name des Reiters:** Im Spiel heißt der Posten schon „TV-Gelder" (GuV, PR #2799). Deshalb heißt der Reiter im Mockup genauso. „Preisgeld" wäre falsch, weil es am Saisonende kein Preisgeld mehr gibt.

## Was im Mockup echt ist

- **Echt** (Live-Abbild 21.12. 20:40, Spielstand „CF new", Well Done, Saison 1, nach Spieltag 3): Kader, Werbegeld, Passung, Team-Anteile, Fanprofil, Fanbasis je Spieltag, Gründe, Stimmung, Heimspiele, Dauerkarten, Fans der 20 Klubs, Sponsorvertrag, Prämien, Sponsorziel, Farb-Partner, Ruf, Markenbotschafter-Kandidaten.
- **Gerechnet:** die TV-Gelder. **„CF new" läuft noch mit der alten Sponsor-Regel** (Stempel `ligageld` und `eigeneSponsoren` stehen dort auf `alt`). Die Zahlen im Reiter TV-Gelder zeigen, was dieselbe Liga (40 Klubs, Welt-Faktor 1,08) nach der neuen Regel bekäme, mit der Tabelle von heute als Wertung. Der Welt-Faktor und sein Ausblick (1,08 / 1,04 / 0,85 / 1,02 / 1,15) sind echt aus dem Spielstand.
- **Vorschlag:** in „Mein Sponsor" das Ziel 3 (Werbegeld, Betrag als Beispiel), im Mockup mit der Marke „Vorschlag". Die Korrektur im Reiter TV-Gelder ist mit einer Annahme gerechnet: Spieltag 1 nach Ligamitte, Spieltag 2 und 3 nach Platz 16. Der Sockel in „Mein Sponsor" ist die echte Garantie aus dem laufenden Vertrag (44,3 C); die Rang-Prämien dieses alten Vertrags sind weggelassen. In einem neuen Spiel ist der Sockel kleiner, weil dort die TV-Gelder dazukommen.
- **Beispiel:** nur die Zeilen Saison 2 bis 4 im Verlauf, und nur hinter dem Schalter „Beispiel: 4 Saisons zeigen".

## Was beim Bau zu klären ist

- **TV-Gelder in alten Spielständen:** Der Reiter erscheint nur, wenn die neue Regel gilt (`ligageldGilt`). In alten Spielen bleibt die Sponsoren-Seite bei „Mein Sponsor" und „Vertrag im Detail".
- **Fremde Klubs:** Die Tabelle „Platz für Platz" und der Vergleich „Fans in Liga 1" zeigen Zahlen anderer Klubs. Der Nebel-Filter nimmt heute fremde Finanzposten weg (siehe PR #2799, Feld `tvGeldCash`). Für beide Listen braucht es ein öffentliches Feld, oder die Fans fremder Klubs werden nur als Rang gezeigt. Das ist eine Frage an Chris (unten).
- **Verlauf über mehrere Saisons:** Fans, Stimmung, Markenbotschafter und Marketing-Geld am Saisonende werden heute nicht je Saison aufgehoben. Der Saisonwechsel muss eine kleine Zeile je Team ablegen. Die Stimmung gibt es heute nur je Heimspiel und als aktuellen Wert, nicht je Spieltag; für die Linie reicht ein Wert je Spieltag im Fan-Verlauf.
- **Mehrspieler:** alle Ansichten lesen das aktive Team (`activeManagerTeamId`), nichts ist fest auf ein Team gebaut. Im Mockup steht Well Done nur als Beispiel.
- **Nur Anzeige** gilt für Marketing, Farb-Partner und den Weltwirtschafts-Block: keine Regel und kein Geldfluss ändert sich, kein Stempel, der Fingerabdruck der Wertung darf sich nicht bewegen. Die zwei Regeländerungen aus dem Nachtrag sind davon getrennt.
- **Tabellen:** Kader (Marketing) und „Platz für Platz" (TV-Gelder) sind im Mockup sortierbar. Die Botschafter-Tabelle und „Saison für Saison" bekommen das beim Bau.

## Regeländerungen aus dem Nachtrag (eigener Bau, nicht Teil der Anzeige-Scheiben)

1. **TV-Geld: laufende Saison zählt mit** (Chris, 21.12. 22:26). Heute zählen nur abgeschlossene Saisons, in Saison 1 bekommen deshalb alle die Ligamitte. Neu: Gewicht 5 für die laufende Saison, 4, 3, 2, 1 für die vier davor. Saison 1 nach Saison 1, Saison 2 nach Saison 2 und 1. **Auszahlung entschieden (Chris, 22.12. 07:56):** je Spieltag nach der aktuellen Tabelle; am letzten Spieltag eine Korrekturbuchung auf die Endtabelle (Anspruch nach Endtabelle minus Summe der gezahlten Spieltage, plus oder minus); ihr aktueller Stand wird jederzeit angezeigt. Vor dem ersten Spieltag gelten die Vorjahre (Saison 1: Ligamitte). Kein Preisgeld am Saisonende. Bau: PR #2909 (Stempelwert `laufend`) und Thread „TV-Geld je Spieltag auszahlen".
2. **Sponsor ohne Rang-Prämien** (Chris, 21.12. 22:28). Sponsor = Sockel + Sonderziele + Farb-Partner. Die Vertragsarten Leistung und Prämie zahlen heute nach Endrang (Marken wie Rang 12, 7, 3). Offen für den Bau: wohin dieses Geld wandert (Sockel oder Sonderziele), wie viele Sonderziele ein Vertrag hat, ob das nur für neue Spiele gilt. Damit ändert sich auch „Vertrag im Detail" (das Balkenbild „Auszahlung je Endrang" entfällt).

Beides ist an den Koordinator gegeben (21.12. abends), gebaut wird in frischen Threads.

## Abgleich gegen die Stilregeln

Geprüft an eigenen Aufnahmen bei 1920×1080 und 2560×1440, alle sechs Ansichten plus Liga 2 und Verlauf-Beispiel: kein Seitenscroll, keine Überlappung, kein abgeschnittener Text (per Skript und per Auge), Schriften RaniraSeason und Barlow Condensed lokal, Klassen in Klassenfarbe, Rang 1 ist der beste, Geld groß je Saison und klein je Spieltag, volle Bildschirmbreite. Nach dem Nachtrag (TV-Gelder, Mein Sponsor) wurden die drei betroffenen Bilder in beiden Größen neu aufgenommen und angesehen.

## Bau in Scheiben (je ein frischer Thread, Sonnet baut)

1. **M1 Name:** „Markenbotschafter" statt „Gesicht" und „Aushängeschild" in allen Texten. Klein.
2. **M2 Fans und Marketing als eigene Ansichten:** Daten sind vorhanden (`holeArenaStand`, `marketingTeamUebersicht`).
3. **M3 Verlauf und Markenbotschafter:** braucht die kleine Ablage je Saison.
4. **S1 Reiter TV-Gelder:** liest `lib/sponsors/tv-geld.ts` und `ligageld-spielstand.ts`, öffentliches Feld für fremde Klubs. Der Weltwirtschafts-Block liest `getSeasonEconomyFactorWindow` und kann sofort gebaut werden; die Tabelle nach laufender Saison erst nach der Regeländerung.
5. **S2 Mein Sponsor:** ersetzt „Ziele und Prämien", nimmt die Zahlen aus `baueSterneUebersicht`. Erst nach der Regeländerung „Sponsor ohne Rang-Prämien" sinnvoll.

Jede Scheibe endet mit Aufnahmen neben diesem Mockup und einer PM-Sichtung vor dem Merge.

## Fragen an Chris

1. **Name des neuen Reiters:** „TV-Gelder" (so heißt der Posten schon in den Finanzen) oder lieber „Ligageld"?
2. **„Ziele und Prämien" in „Mein Sponsor" aufgehen lassen?** Dann gibt es drei statt vier Reiter. Empfehlung: ja.
3. **Fans der anderen Klubs offen zeigen** (wie im Mockup) oder nur den eigenen Rang?
4. **„Markenbotschafter" überall** statt „Gesicht" und „Aushängeschild": passt das Wort so?
5. ~~Bauen?~~ **Ja, 22.12. 07:56.** Die Fragen 1 bis 4 und 7 hat Chris nicht einzeln beantwortet; „sieht gut aus" lese ich so, dass es wie im Mockup gebaut wird (Name „TV-Gelder", drei Reiter, Fans der anderen Klubs offen, „Markenbotschafter", zwei bis drei Sonderziele).
6. ~~TV-Geld je Spieltag oder am Saisonende?~~ **Entschieden 22.12.:** je Spieltag, Korrekturbuchung am letzten Spieltag, Stand immer sichtbar.
7. **Sonderziele:** zwei bis drei je Vertrag aus dem bestehenden Katalog: passt das, oder hast du andere Ziele im Kopf?

## Verbrauch dieses Threads

100 % Fable, keine Subagenten (0 % Opus, 0 % Sonnet). Eigene Schätzung grob 25 bis 35 Mio. Tokens einschließlich Cache-Lesen; die Schätzungen der Threads liegen erfahrungsgemäß zu tief, die echte Zahl steht in der App. 0 PixelLab-Generationen.
