# Anzeigensatz je Artikel selbst steuern – Rahmenkonzept (12.12.2026, zum Absegnen)

**Wunsch von Chris (09.12.2026):** Gute Artikel (viele Impressions, gute Klickrate, z. B. Dunkler Dragoner) brauchen keine 10–11 % Werbung, sondern deutlich weniger: die Ersparnis ist Marge. Schwächere Artikel dürfen mehr bekommen, statt sie mit 15–20 % Rabatt zu verramschen. **Absolutes Maximum 15 %.** Heute im Schnitt 9–10 %.

**Status:** nur Konzept. Bei eBay wird nichts umgestellt, bevor Chris zustimmt.

---

## 1. Was es schon gibt (und was neu wäre)

- **Schritt-Regel** (`src/lib/ads/step.ts`, Chris 05.12.):
  - Der Satz wandert in Schritten von ±1 Punkt.
  - Bisheriger Rahmen ist 2–10 %, Startsatz 9 %.
  - Bewertet wird frühestens 14 Tage nach der letzten Änderung.
  - Ein Rückschritt sperrt den Satz 60 Tage als „Sweetspot“.
  - Die Werbung darf höchstens 35 % des DB II vor Anzeigen fressen.
  - Bremse: Liegt das Gesamttempo der Anzeigenverkäufe unter 90 % der Basis (7,4 Stück pro Tag), gibt es keine Senkungen außer wegen der Obergrenze.
- **Anzeigen-Seite:** Sie zeigt Vorschläge je Artikel, übernimmt sie als Charge (zurücknehmbar) und exportiert eine CSV für den Seller Hub.
- **Laufender Test:** Maximum 11 %, Auswertung am 30.12.
- **Daten:**
  - Seit 12.12. kommen Impressions, Aufrufe, Klickrate, Conversion und die Anzeigen-Zahlen (bezahlt gegen organisch) je Artikel jede Nacht über 90 Tage direkt aus der eBay-API.
  - Dazu kommen Verkäufe über 30, 90 und 365 Tage, Marge (DB II), Renner/Ladenhüter und alle 14 Tage ein Anzeigen-Schnappschuss.

**Neu wäre:**
1. Eine **Einordnung in Stufen** statt nur ±1 aus der Wirkung.
2. Der Rahmen wird **2–15 %** statt 2–10 %.
3. Später (eigene Freigabe) setzt LEC die Sätze **direkt bei eBay** statt per CSV.

## 2. Was eBay technisch erlaubt

- Einen eigenen Satz je Angebot gibt es nur in einer **Basis-Kampagne (Cost per Sale) mit festem Satz je Angebot**. In einer Kampagne mit „dynamischem Satz“ bestimmt eBay den Satz selbst (nur Aufschlag und Deckel sind einstellbar). Chris' heutige Kampagne ist dynamisch.
- Schnittstelle: Marketing API (Recht `sell.marketing` ist schon in der eBay-Anmeldung).
  - `bulkUpdateAdsBidByListingId` ändert die Sätze vorhandener Anzeigen.
  - `bulkCreateAdsByListingId` legt neue an, z. B. für neu eingestellte Artikel.
  - Die Kosten fallen nur beim Verkauf an, Klicks kosten nichts.
- **Folge:** Für den Test braucht es eine **zweite Kampagne mit festem Satz je Angebot**. Die Testartikel wandern dorthin, der Rest bleibt in der dynamischen Kampagne. Ein Angebot kann nur in einer Basis-Kampagne gleichzeitig sein.
- Ungeprüft und beim ersten Schritt zu klären: ob eBay für Sammelkarten eine Mindest- oder Höchstgrenze je Kategorie setzt (die Untergrenze war bisher 2 %).

## 3. Stufen (Vorschlag)

Eingeordnet wird jedes aktive Angebot **mit Bestand**. Grundlage sind 90 Tage aus der eBay-API, die Ränge vergleichen gegen alle anderen aktiven Angebote.

| Stufe | Erkennung | Satz | Gedanke |
|---|---|---:|---|
| **A – Selbstläufer** | Organisch stark: organische Klickrate in den Top 25 %, mindestens 2 Verkäufe je 30 Tage, und mindestens 30 % der Verkäufe kommen **ohne** Anzeige | **4–6 %** | Verkauft sich auch ohne viel Werbung; jeder Punkt weniger ist reine Marge |
| **B – Läufer** | Mindestens 2 Verkäufe je 30 Tage, aber überwiegend über Anzeigen | **7–9 %** | Werbung trägt den Verkauf; vorsichtig von 9 abwärts tasten |
| **C – Normal** | 0,5 bis 2 Verkäufe je 30 Tage | **9–10 %** | Wie heute |
| **D – Schwach sichtbar** | Kaum Verkäufe, Impressions im unteren Viertel der Preisklasse, Marge trägt mehr Werbung (DB-Obergrenze 35 %) | **11–13 %** | Mehr Sichtbarkeit statt Preisnachlass |
| **E – Ladenhüter mit Marge** | Über 180 Tage ohne Verkauf, Marge erlaubt es | **bis 15 %** | Lieber 15 % Werbung beim Verkauf als 15–20 % Rabatt auf den Preis |
| **ohne Werbung?** | – | – | Nie: Basis-Anzeigen kosten nur beim Verkauf |

Feste Leitplanken:
- **Nie über 15 %** (Chris) und nie über die DB-Obergrenze: Die Werbung frisst höchstens 35 % des DB II vor Anzeigen. Bei sehr billigen Karten ist das oft schon bei 6–8 % erreicht.
- **Startsatz einer neuen Stufe:** Startpunkt ist die Mitte der Spanne. Danach wirkt die bestehende Schritt-Regel mit ±1 Punkt, frühestens alle 14 Tage, innerhalb der Stufenspanne.
- **Sweetspot-Sperre** bleibt: Sinkt nach einem −1 das Tempo um 25 %, geht der Satz +1 zurück und ist 60 Tage gesperrt.
- **Gesamtbremse** bleibt: Fällt das Tempo aller Anzeigenverkäufe unter 90 % der Basis, gibt es keine weiteren Senkungen.
- Höchstens **ein Wechsel je 14 Tage** je Angebot. Jede Änderung wird mit Grund protokolliert und lässt sich zurücknehmen.

## 3a. Regelwerk „Traffic gegen Ersparnis“ (Chris 12.12.2026, verbindlich)

> „Die Anzeigen-% müssten ja vom Traffic abhängen, den der Artikel sowieso schon erhält, und der Beobachtung, wie stark es sinkt vs. den Preis, den wir sparen … so dass es nachvollziehbar und trackbar bleibt … im Wochenbericht aufarbeiten, mit Handlungsvorschlägen versehen und entsprechend handeln und nachkorrigieren.“

**Grundgröße je Artikel: der organische Anteil.** Er zeigt, wie viel der Artikel auch ohne Werbung bekommt, über 90 Tage aus der eBay-API:
- Anteil der Impressions, der organisch ist.
- Anteil der Verkäufe, der organisch ist.

Daraus ergibt sich die **Zielspanne**:

| organischer Anteil der Verkäufe | Zielspanne |
|---|---:|
| ≥ 50 % (verkauft sich überwiegend von selbst) | 4–6 % |
| 25–50 % | 6–8 % |
| < 25 %, verkauft mindestens 1× je 30 Tage | 8–10 % |
| verkauft kaum, Impressions im unteren Viertel der Preisklasse, Marge trägt es | 10–13 % |
| über 180 Tage ohne Verkauf, Marge trägt es | bis 15 % |

Dazu gilt immer die Obergrenze, dass die Anzeige höchstens 35 % des DB II vor Anzeigen kosten darf. Die Untergrenze ist 2 %.

**Takt (nachvollziehbar):**
1. Umgestellt wird **nur montags** in einer **Runde**. Jede Änderung bekommt Rundennummer, alten Satz, neuen Satz und Grund.
2. Je Artikel gibt es höchstens **einen Schritt je 14 Tage**, Schrittweite **1 bis 2 Punkte** (2 nur, wenn der Satz weit über der Zielspanne liegt).
3. **Bewertung nach 2 vollen Wochen:** die 2 Wochen nach der Änderung gegen die 2 Wochen davor, jeweils gegen die **unveränderten Artikel derselben Spanne** (Vergleichsgruppe). Das gleicht Saison, Feiertage und den Gesamttrend aus.
4. **Rechnung je Artikel in Euro je Woche:**
   - Ersparnis = (alter Satz − neuer Satz) × Anzeigenumsatz.
   - Verlust = weniger verkaufte Stück (bereinigt um die Vergleichsgruppe) × DB II je Stück.
   - **Netto = Ersparnis − Verlust.** Beim Anheben umgekehrt: Mehr-DB aus zusätzlichen Verkäufen minus Mehrgebühr.
5. **Entscheidung:**
   - Netto positiv und die Zielspanne noch nicht erreicht: nächster Schritt.
   - Netto positiv und die Zielspanne erreicht: halten.
   - Netto negativ, oder Impressions mehr als 30 % **und** Stück mehr als 25 % gesunken: **zurück auf den alten Satz**, danach 60 Tage Sweetspot-Sperre.
   - Angehoben ohne Mehrverkauf nach 2 Wochen: zurück.
6. **Gesamtbremse:** Fällt das Stücktempo aller Anzeigenverkäufe unter 90 % der Vergleichsbasis, gibt es keine weiteren Senkungen, bis es sich erholt.

**Wochenbericht** (jeden Montag, Seite `/anzeigen/wochen` und Morgenbericht):
- Lage der Woche.
- Je laufender Änderung der Stand der Bewertung, also Ersparnis, Verlust und Netto.
- **Handlungsvorschläge der Runde:** senken, halten, anheben, zurück, jeweils mit Grund.
- **Bilanz:** Netto aller Änderungen seit Start in Euro.

LEC rechnet die Vorschläge und setzt sie, sobald der Schreibweg zu eBay steht (Kampagne mit Satz je Angebot, siehe Kampagnen-Prüfung). Bis dahin stehen sie als Liste zum Übernehmen da.

**Start (Chris 12.12.2026: „LEC darf bis 15 % setzen … du darfst auch den Test unterbrechen, 1–2 % Marge durch Anzeigen zu gewinnen wäre doch mega“):** Rahmen 2–15 % für alles, was LEC setzt. Der 11-%-Test wird zugunsten des Regelwerks beendet. Die erste Runde ist am **Montag, 14.12.2026**, die erste Bewertung zwei Wochen danach.

## 4. Testdesign

1. **Erst den laufenden Test abschließen (30.12.).** Wir werten Deckel 11 % gegen die Basis aus und stellen vorher nichts quer dazu um.
2. **Ab Januar Pilot mit 2 Gruppen, 4 Wochen:**
   - **Gruppe Senken:** rund 40 A/B-Artikel mit dem meisten Anzeigenumsatz. Die Hälfte kommt in die Fix-Kampagne mit Stufensatz. Die andere Hälfte bleibt dynamisch als Vergleich, gleich verteilt nach Preisklasse und Tempo.
   - **Gruppe Anheben:** rund 40 D/E-Artikel, dieselbe Aufteilung.
3. **Messen je Gruppe:** Stück je Tag, Umsatz, Anzeigengebühr, DB II nach Anzeigen, Impressions und Klickrate. Verglichen wird gegen die eigene Vergleichsgruppe im selben Zeitraum, damit Saison und Feiertage herausfallen.
4. **Abbruch:**
   - Senken: Sinkt das Stücktempo der Testhälfte um mehr als 25 % gegen die Vergleichshälfte, geht die Gruppe sofort zurück.
   - Anheben: Bringt die Testhälfte nach 4 Wochen keine zusätzlichen Verkäufe, geht sie zurück auf 9–10 %.
5. **Erfolg:** Der DB II nach Anzeigen der Testgruppe liegt mindestens 5 % über der Vergleichsgruppe, bei Stücktempo mindestens 90 % der Vergleichsgruppe. Dann folgt die schrittweise Ausweitung auf alle Artikel.

## 5. Erwarteter Effekt (Überschlag aus der Basis vom 02.12.)

- **Basis:** Anzeigenumsatz rund 5.540 € je 90 Tage. 1 Punkt Anzeigensatz ≈ 55 € je 90 Tage ≈ 220 € im Jahr.
- **Senken:**
  - Annahme: Die A/B-Artikel machen grob die Hälfte des Anzeigenumsatzes.
  - Sinkt ihr Satz im Schnitt um 3 Punkte, spart das rund 3 × 110 € ≈ **330 € im Jahr**.
  - Voraussetzung: Das Tempo bleibt. 10 % weniger Stück würden die Ersparnis halbieren, darum gibt es den Vergleichstest.
- **Anheben:**
  - Kostet nur bei Verkauf.
  - Jeder zusätzliche Verkauf eines Ladenhüters mit 15 % Werbung statt 15–20 % Rabatt bringt mehr Marge als der Rabatt.
  - Dazu wird gebundenes Kapital frei.
  - Effekt erst nach dem Test bezifferbar.
- **Gesamt (vorsichtig):** **+250 bis +500 € DB im Jahr**, ohne Mehrarbeit. Die genaue Zahl liefert der Pilot.

## 6. Risiken

- **Sichtbarkeit bricht ein:** Bei eBay hängt das Ranking am Satz. Abfangen durch kleine Schritte, Vergleichsgruppe, Sweetspot-Sperre und Gesamtbremse.
- **Zwei Kampagnen** machen die Seller-Hub-Ansicht unübersichtlicher. LEC zeigt beide getrennt und zusammen.
- **Zufall bei wenigen Verkäufen:** Einzelne Karten verkaufen 1–2 Mal im Monat. Bewertet wird deshalb gruppenweise, nicht je Karte.
- **API-Schreibzugriff:** LEC setzt nur den Satz, nie Preis oder Bestand. Jede Charge ist zurücknehmbar. Ein Fehler stoppt die Charge.

## 7. Entscheidungen für Chris

1. **Stufen und Spannen wie in Abschnitt 3?** Oder z. B. Stufe A nicht unter 5 %?
2. **Pilot ab Januar** mit zweiter Kampagne „fester Satz je Angebot“ (rund 80 Artikel, 4 Wochen)?
3. **Später direkt per API setzen**, statt die CSV im Seller Hub hochzuladen?

Nach dem Okay:
- Rahmen in `step.ts` auf 2–15 % mit Stufen erweitern.
- Stufen-Anzeige auf der Anzeigen-Seite.
- Pilotgruppen automatisch bilden.
- Schreibweg zu eBay mit Rücknahme bauen.

## 3b. Startsätze am 12.12.2026, relativ (Chris: „Du musst das ja immer in Relation zu den anderen sehen“)

Erste Fassung (feste Stufen) gab fast allen 9–11 %: nur 2 Artikel verkaufen mindestens 1× im Monat. Neu wird jeder Artikel gegen die anderen gestellt
(`lib/ads/startsaetze.ts`, Route `/api/ads/rates` Aktion `startsaetze`, `trocken: true` = nur Plan, `ersetzen: true` = Startsätze von heute neu planen):

- **Verkäufer** (≥ 1 Verkauf in 90 Tagen): Rang nach geglättetem organischem Anteil (organisch + 0,5) / (Stück + 1), dann Stückzahl; Viertel 5 / 7 / 8 / 10 %.
- **Ladenhüter** (> 180 Tage ohne Verkauf): alle höher, nach Sichtbarkeit (wenig gesehen zuerst) Drittel 15 / 14 / 13 %; Deckel beim ganzen DB II, nie unter 10 %.
- **Übrige** (kein Verkauf in 90 Tagen, kein Ladenhüter): obere Hälfte Sichtbarkeit 9 %, untere 10 %. **Ohne Traffic-Zahlen:** 9 %.
- Außer bei Ladenhütern gilt die 35-%-DB-Obergrenze des Regelwerks. Im Regelwerk selbst gilt für Ladenhüter jetzt derselbe Deckel (ganzer DB, mindestens 10 %),
  damit die Runden sie nicht wieder unter 10 % drücken.
- Gebucht als Runde `runde-2026-12-12`, `prevRate` = Satz vorher bei eBay. Bewertung: vorher 23.11./30.11., nachher 14.12./21.12., bewertbar ab 28.12.;
  bei Einbruch „zurück“ auf den alten eBay-Satz.

## 3c. Ladenhüter: bis 15 %, aber Traffic im Blick (Chris 12.12.2026, freigegeben)

> „Also Ladenhüter mit mehr Werbung zu verkaufen und da bis 15 % zu gehen, ist für mich fein. Das ist freigegeben. Das liegt aber auch daran,
> dass das Geld dann frei wird. … dann soll er einfach nur raus, weil was ist die Alternative? Wenn ich alternativ den Preis um 10 % oder so senke
> … verliere ich ja sogar noch mehr“

> „du musst bei den Ladenhütern trotzdem noch den Traffic im Blick behalten. Weil wenn die jetzt ultra viele Klicks kriegen, aber nicht gekauft
> werden, dann könnte es ja auch einfach an einem zu hohen Preis oder so liegen … dann kannst du ruhig auch wieder ein bisschen runterregeln …
> dann können wir ja 6, 7, 8 % verlieren, was ziemlich viel ist, wenn der Artikel zum Beispiel 60 € kostet. Also da immer mit Vorsicht zu genießen.“

Umsetzung:
- Ladenhüter (> 180 Tage ohne Verkauf, auch nie verkaufte Erstangebote) ohne Deckel beim Deckungsbeitrag, auch ohne EK; Anheben ist freigegeben.
- Teure Karten vorsichtiger (`ladenhueterDeckel`): ab 30 € höchstens 13 %, ab 60 € höchstens 11 %.
- Bewertung: angehoben, Impressions mindestens +30 %, aber kein Verkauf → „zurück“ auf den alten Satz (liegt eher an Preis oder Interesse).

## 3d. Nachprüfung 12.12.2026 (unabhängiger Review), behoben

- Montagsrunde und Nachtlauf gleichen **alle** aktiven Angebote mit eBay ab (nicht nur die Charge der Runde): Startsätze, Handsätze und Fehlversuche
  kommen so sicher an; LEC ist die Wahrheit, abweichende Sätze bei eBay werden nachts auf den LEC-Satz gebracht.
- Zeitüberschreitung beim Anlegen: vor dem Zurücklegen in die alte Kampagne wird der Stand neu gelesen (kein Doppel in zwei Kampagnen); das Rücklesen
  prüft auch Fehler-Einträge auf „keine“ oder „doppelte“ Anzeige.
- „Schwach“ (Anheben) nur ohne Verkauf in 90 Tagen: Verkäufer mit 1–2 Stück werden nicht wieder hochgesetzt.
- Nach „zurück“ gilt die 60-Tage-Sperre auch gegen Anheben (kein Hin und Her bei Ladenhütern).
- Vergleichsgruppe zu klein (nach den Startsätzen hat fast jeder Artikel eine Änderung): der ganze Shop dient als Maß für Saison/Gesamttrend;
  Impressions werden nur mit ausreichend großer Gruppe bereinigt (Weihnachtsflaute ≠ Einbruch).
- Startsätze nie an einem Montag planen (Charge `runde-<Tag>` fiele mit der Montagsrunde zusammen); `tag` erlaubt das Ersetzen eines bestimmten Tages.
- Offen, bewusst so gelassen: Gesamtbremse mit festem Basiswert 7,4 Anzeigenverkäufe/Tag (kann in der Weihnachtsflaute Senkungen blockieren, das ist
  die vorsichtige Richtung); Angebote ohne alten Satz bekommen 9 % als Vorher-Satz (1 Angebot); gleichzeitiger Knopf „Runde“ und Automatik ist nicht
  atomar abgesichert (nur theoretisch, beide laufen auf demselben Server).

## 3e. Grundgröße der Einstufung: Impressions und Tempo statt Verkaufsanteil (Chris 18.12.2026)

**Warum.** eBay rechnet einen Verkauf bis 30 Tage nach einem Anzeigenklick der Anzeige zu. Gemessen (nur lesend, GET auf die LEC-API, 09.11.–13.12.2026, alle Artikel): 178 von 196 Stück = 90,8 % „Anzeige“, je Stückzahl-Klasse gleich (1er 90,5 %, 3er 91,1 %); 36 von 178 Anzeigenverkäufen (20 %) fielen in Wochen ohne Anzeigenklick auf den Artikel. Der organische Verkaufsanteil war damit kaum aussagefähig (vorher nur 4 Angebote in den Stufen 4–8 %).

**Neu (Vorgabe).** Zwei Größen aus dem 90-Tage-Bericht: organischer Anteil der Impressions (organisch / (organisch + Anzeige)) und Verkaufstempo (Stück je 30 Tage, organisch und Anzeige zusammen). Nur wer regelmäßig verkauft (mindestens 1 Stück je 30 Tage) wird so eingestuft, wie bisher; Ladenhüter-Regeln (über 180 Tage 13–15 %, Preisdeckel ab 30/60 €), „schwach“, Satzrahmen 2–15 %, Obergrenze 35 % des DB, 14-Tage-Frist, Bewertung gegen die Vergleichsgruppe, 60-Tage-Sperre und Gesamtbremse bleiben unverändert.

**Punkte und Stufen** (Konstanten in `regelwerk.ts`, Schwellen aus der echten Verteilung vom 18.12.2026 abgeleitet, 1.178 aktive Angebote mit Bestand):

| Größe | Schwelle | Herleitung | Punkte |
|---|---|---|---|
| Tempo hoch | ≥ 1,67 Stück/30 T (5 in 90 T) | oberes Viertel der 39 regelmäßigen Verkäufer | 2 |
| Tempo mittel | ≥ 1,33 Stück/30 T (4 in 90 T) | Median derselben | 1 |
| Impression-Anteil hoch | ≥ 50 % | oberes Viertel der Angebote mit organischen Impressions (nur 34 von 1.178 haben welche, Median 32 %) | 2 |
| Impression-Anteil mittel | ≥ 16 % | unteres Viertel derselben | 1 |

Ab 2 Punkten Stufe „Renner“ (4–6 %), ab 1 Punkt „läuft“ (6–8 %), sonst normal (8–10 %).

**Vorsicht bei der Datenlage.** Organische Impressions liegen nur für 34 von 1.178 Angeboten vor (bei 97 % steht 0). Die Zahl ist die Differenz aus Traffic-Bericht und Anzeigenbericht, auf 0 gekappt (`campaignFromApi.ts`), also vermutlich zum Teil ein Messartefakt und unsicher, nicht ein echtes „eBay meldet keine“. Deshalb entscheidet derzeit praktisch das Verkaufstempo; der Impression-Anteil wirkt nur bei wenigen Artikeln. Es gibt nur 39 regelmäßige Verkäufer, mehr als etwa 25 Artikel werden also nicht in die niedrigen Stufen kommen.

**Gegenüberstellung am echten Bestand (18.12.2026):** Renner/„läuft“ alt 4 (1 + 3) gegen neu 22 (12 + 10); normal 384 → 366, schwach 71 und Ladenhüter 719 unverändert. 20 Artikel wechseln auf ein niedrigeres Ziel, 2 auf ein höheres. Die Zielmitte, gewichtet nach dem Anzeigenumsatz der letzten 90 Tage, sinkt von 8,2 % auf 7,5 %; der Anzeigenumsatz in den niedrigen Stufen steigt von 1,6 % auf 29 %.

**Rückweg.** `AppSetting` `ads.regelwerk.grundgroesse` = `verkaeufe` stellt die alte Stufung nach organischem Verkaufsanteil wieder her (sonst gilt die neue). Die Karte „Anzeigen > Wochen“ nennt die geltende Grundgröße. Laufende Änderungen und Sperren bleiben, die neue Stufung greift ab der nächsten Montagsrunde. Artikel in laufenden Tests (Sichtbarkeits-, Renner-Spar-, Ladenhüter-Test) bleiben unberührt (Test in `regelwerk.test.ts`).
