# Geldregel: TV-Geld und Sponsor zahlen den Rest (Stempel `geldRest`, 24.12.)

Chris 24.12.: Bei Weltfaktor 1,00 bleibt die Summe aller Kassen beider Ligen gleich, bei 1,01 etwa +1 %. „Sowas wie Tickets, Marketing und so, was runtergeht“: TV-Geld und Sponsoren zahlen den Rest. Schere Liga 1 zu Liga 2 = 1,75 : 1 (feste Prämisse).

## Rechnung

Soll-Einnahmen beider Ligen = Kosten + (Faktor − 1) × Kassensumme.

- **Kosten:** Jahresgehälter plus Unterhalt (Gebäude, Arena). Ein Kader unter 12 zählt jeden fehlenden Platz mit dem Schnittgehalt seiner Liga. Kreditzinsen zählen hier nicht (ab Saison 2 siehe „Geldplan nach gemessenen Werten“).
- **Schere:** Liga 1 bekommt 1,75 × n1, Liga 2 n2 Anteile, auf alle Einnahmen.
- **Rest je Liga** = Soll minus eigene Plan-Einnahmen (Tickets, Marketing, Gebäude, Medaillen, Termine, Farb-Partner, erwartete Sponsorboni und Vorstandsprämien). Unter 0 wird 0.
- **Dauerkarten (24.12.)** stecken in den Plan-Tickets: ohne eigene Wahl vor Spieltag 1 die Wahl, die der erste Spieltag bucht (`standardDauerkarten`, Buchung und Vorschau dieselbe Funktion). Dauerkarten ersetzen den grossen Teil der Tageskarten; nur der Aufschlag (neues 40er-Spiel: rund 16 C von 125 C verkauften) ist zusaetzliches Geld und geht vom Rest ab. Nur mit Stempel `geldRest`.
- **Heimspiel-Ereignisse (24.12. abends)**: Die Plan-Tickets rechnen je Heimspiel mit dem Derby, der Saisoneröffnung und den Ligaereignissen aus dem Spielplan und mit den Tabellen-Ereignissen (Spitzenspiel, Tabellenführer, Finale, Abstiegskampf) nach ihrer Wahrscheinlichkeit (`heimEreignisAussichten`). Vorher plante sie das neutrale Spiel und damit rund ein Fünftel zu wenig Tageskasse. Nur mit Stempel `geldRest`; dieselbe Zahl steht in der Finanzvorschau.
- **Spätere Geldgebäude der KI (24.12. abends)**: Fanshop und Marketing-Zentrale, die KI-Klubs (und delegierte) erst nach dem Stichtag beginnen, zählen anteilig mit (`erwarteteKiGeldBauten`, stellt die Bauwahl nach, mit der Kasse von heute). Selbst geführte Klubs werden nicht geraten.
- **Geldgebäude im Bau (24.12.)**: Fanshop und Marketing-Zentrale, die am Stichtag noch gebaut werden, zählen anteilig ab der Fertigstellung (`geldGebaeudeImBau`, Einnahme und Unterhalt).
- Der Rest teilt sich in TV-Geld und festen Sponsor im Verhältnis der bisherigen Beträge. Der Faktor steckt im Rest und wird nicht noch einmal aufmultipliziert.
- Erwartete Quoten (gemessen): Sponsorboni Liga 1 63 %, Liga 2 50 % (mit Vertragsform 60 % für beide); Sponsorentermine ein Zehntel vom Planwert.
- **Vorstandsprämien** plant die Regel mit einem festen Erwartungswert je Klub: Saison 1 Liga 1 10 C, Liga 2 9,5 C (`GELD_REST.vorstandPraemieJeTeam`, ab Saison 2 siehe unten, Stellschraube `wirtschaft.vorstandpraemie`, Mittel aus drei abgerechneten Saisons). Die Ziele selbst taugen am Stichtag nicht: sie sind oft noch nicht angelegt, und ein Betrag steht erst bei Erfüllung im Ziel. Die Prämien selbst ändern sich nicht.

Zahlen: `lib/sponsors/geld-rest-modell.ts` (`GELD_REST`, Stellschrauben `wirtschaft.geldschere`, `wirtschaft.bonusquote`, `wirtschaft.vorstandpraemie`, `wirtschaft.gehaltsbremse`; die Bremse steht auf 0).

## Geldplan nach gemessenen Werten (Stempel `geldPlanKosten`, 26.12.)

Chris 24.12. (Ja zu Paket A8): „Vorstandsprämien auf den gemessenen Wert (rund 270 statt 390 C), dazu Zinsen, Wartung, Ereignisse und Behandlung in den Plan.“ Gilt ab Saison 2:

- **Vorstandsprämien:** Liga 1 7 C, Liga 2 6,5 C je Klub (`GELD_REST.vorstandPraemieFolgeJeTeam`), bei 40 Klubs 270 C. Saison 1 bleibt bei 10 / 9,5 (gezahlt wurden 408 C). Die Prämien selbst ändern sich nicht.
- **Nebenkosten:** was in der abgeschlossenen Saison an Bankzinsen, Gebäude-Wartung, Ereignissen und Behandlung abgeflossen ist, kommt ganz zum Soll (`geldNebenkostenDerSaison`, aus den Zeilen des Kontoauszugs, `geldRestStand.nebenkosten`). Zinsen an einen verleihenden Klub zählen nicht, das Geld bleibt im Spiel. Der Plan läuft damit eine Saison nach.
- Rückweg `OLY_GELD_PLAN_KOSTEN=alt` (ab dem nächsten Saisonwechsel). Ein eingefrorener Stichtag bleibt.

**Sponsorangebote beim Saisonwechsel (Fehler, 26.12. behoben):** Die Angebote entstanden vor dem Geldregel-Stempel der neuen Saison und hatten darum keine Vertragsform; die Regel zog die geplanten Boni ab, zählte sie beim Sponsor aber nicht mit, und das TV-Geld fiel zu hoch aus (5-Saisons-Lauf: 208 C in Saison 4). Jetzt wird zuerst gestempelt (`tests/sponsor-vertragsform-saisonwechsel.test.ts`). Spielstände, die schon gewechselt haben, repariert das nicht.

## Zwei Geldlücken (Stempel `geldLuecken`, 28.12.)

Anlass: Wirtschaftstest 28.12. (eine Saison). Leitregel von Chris: bei Faktor 1,00 bleibt das Cash insgesamt gleich, bei 1,01 wächst es um rund 1 %, bei 0,92 sinkt es um rund 8 %, je für unsere Ligen und fürs Ausland. Zwei Abflüsse liefen daran vorbei. Beide Ausgleiche passieren beim Saisonwechsel:

- **Ausland:** Handgeld und Abfindungen gingen an niemanden (S1: 1.824 C). Jeder Klub zählt sie mit (`ohneGegenueber`); beim Wechsel fließt die Summe den 160 Klubs zurück, verteilt nach ihren Plan-Einnahmen (`zahleAuslandRueckfluss`).
- **Unsere Ligen:** die Regel plant feste Vorstandsprämien, gezahlt wird je nach Zielen (S1: 211 statt 390 C). Die Differenz zum Plan kommt in der Folgesaison zum Soll (mehr gezahlt: geht ab) und damit über TV-Geld und Sponsor in den gemeinsamen Topf, nicht je Klub (`geldRestStand.vorstandAusgleich`).

Entschieden wird nach dem Stempel der neuen Saison: neue Spiele und laufende Spiele ab dem nächsten Saisonwechsel, nie mitten in der Saison. Rückweg `OLY_GELD_LUECKEN=alt`.

## Wann gerechnet wird

- **Angebote vor dem Draft und währenddessen:** Richtwerte je Klub für volle Kader: Kosten, Kasse NACH dem Draft und Marketing-Geld (`GELD_REST.richtwert…`); Kader zählen dabei nicht, auch nicht ein fest vergebener Einzelspieler (Nula). Mit der vollen Startkasse gerechnet fiele unter Faktor 1 der Rest auf 0. Nachgemessen im neuen 40er-Spiel: höchstens 7 % vom Wert nach dem Draft. Als „noch nicht gedraftet“ gilt ein laufender Draft oder weniger als 4 Spieler je Klub im Schnitt. Gehaltsrahmen („höchstens möglich“), Startkasse, KI-Budget und Buchung rechnen in dieser Zeit mit dem TV-Geld wie bisher. **Gezeigt** wird die Schätzung (`lib/sponsors/geld-rest-anzeige.ts`): „Geld in der Liga“, TV-Seite, Sponsorseite und „Gehalt, das sich trägt“.
- **Vorab-Schätzung** beim Saisonwechsel und am Ende des Startdrafts (beim Laden als Rückfall), neu gerechnet bei jeder Kaderänderung bis zum Stichtag: Grundlage für Anzeige, Vorstand und KI. Fehlende Plätze werden bis zur Kadergröße der Vorsaison aufgefüllt (mindestens 12), sonst ist die Schätzung direkt nach Vertragsende viel zu niedrig.
- **Stichtag** direkt vor der Wertung des ersten Spieltags (`sichereSponsorTopf`): neu gerechnet, gilt für die ganze Saison.
- **Während des Startdrafts** gilt die bisherige Rechnung samt Draft-Geld. Halb leere Kader sind kein Maßstab (Fehler vom 21.12.: die Vorgängerregel zahlte dann zu wenig; Test in `tests/geld-rest-spielstand.test.ts`).

## Unterschriebener Sponsorbetrag bleibt (Chris 24.12.)

Wer unterschreibt, dem wird der gezeigte Betrag am Vertrag festgehalten (`sponsorTopf.zugesagt`). Am Stichtag gilt genau diese Garantie; die Verschiebung fängt das TV-Geld der Liga auf (TV = Rest minus Sponsorsumme). Nicht festgehalten: KI-Wahl ohne vorläufigen Betrag (Spielstart) und mehrjährige Verträge aus früheren Saisons.

## Stempel und Rückweg

`seasonState.geldRest` ist der Stempel, `seasonState.geldRestStand` die gerechnete und eingefrorene Saison. Abfrage nur `geldRestFuer(gameState)` bzw. `geldRestStandVon(gameState)`. Neue Spiele ab Saison 1, laufende Spiele erst ab dem nächsten Saisonwechsel (Chris, Entscheidungskarte 24.12.: „Ab Saison 2“). Rückweg `OLY_GELD_REST=alt`, Notbremse `alt-sofort`.

Rückwirkend wird nichts verrechnet. Die Geldregel selbst rechnet nur unsere Ligen; das Ausland liest weiter `LIGAGELD.summeJeKlub`.

## Vorstandsbudget

Unter der Regel rechnet der Vorstand (ebenso Kredit, Geldverleiher, KI-Gehaltsrahmen) mit allen erwarteten Einnahmen, nicht nur mit den festen. Sonst wären fast alle Klubs für Käufe und Verlängerungen gesperrt, weil TV und Sponsor allein die Gehälter nicht mehr decken.

## Schnittstelle zum Sponsoren-Umbau

`geldRestStand.sponsorAnteilRest` (fester Sponsor je Liga) und `sponsorTopfGesamt` (Sponsor-Anteil + Boni + Farb-Partner + Treue). Die Bonusquote lässt sich je Liga setzen (dort 60 % für beide). Gilt der Sponsoren-Stempel, dürfen Boni und Farb-Partner nicht zusätzlich als eigene Plan-Einnahmen abgezogen werden. Die Abweichung der Boni wird nur einmal verrechnet (Liga-Bilanz, noch nicht gebaut).

## Leichtes Wachstum (Stempel `lohnWachstum`, Scheibe 1c, 24.12.)

Chris 24.12.: „die wirtschaft müsste eher leicht anstiegen + transfers on top“.

- **Lohnhöhe neuer Verträge +1,5 % je Saison** (Kauf, Verlängerung, Angebot, Auslandsklubs). Bestehende Verträge ändern sich nicht. Eine Rechenstelle: `gehaltskurveFaktorFuer` trägt den Faktor, damit fordern Spieler und rechnet die KI mit derselben Zahl. `lohnWachstumFaktorFuer` in `lib/resolve/lohn-wachstum.ts`.
- **Grundlinie:** anerkannte Kosten = 75 % echte Kosten + 25 % Kosten am ersten Stichtag mit der Regel, je Saison +1,5 % (`geldRestStand.grundlinie`). Sicherung gegen die Spirale „weniger Gehalt, weniger TV-Geld“.
- **Ausland:** neue Verträge wachsen genauso (Transfers bleiben fair). Die festen Einnahmen (TV und Sponsoren) ziehen mit `lohnWachstumEinnahmenFaktor` mit: drei Viertel laufen den echten Gehältern nach (je Saison rund 36 % neue Verträge), ein Viertel sofort wie die Grundlinie. Der Puffer (Fans) wächst nicht.
- **Geltung:** nur zusammen mit `geldRest`. Neue Spiele: Saison 1 Faktor 1, Saison 2 +1,5 %. Laufende Spiele: die laufende Saison bleibt, ab dem nächsten Saisonwechsel +1,5 % (`seasonState.lohnWachstumBasis`). Rückweg `OLY_LOHN_WACHSTUM=alt` (unterschriebene Verträge bleiben), Notbremse `alt-sofort`.
- Kein Nachsteuern über den Faktor der Folgesaison (gestrichen: es vergrößert die Ausschläge).

**Rechnung an der Kopie „Oly 0.5 S-C“** (beide Ligen, Faktor 1,00, ohne Transfers, Zinsen und Bau, je Saison 36 % neue Verträge; als gälte die Regel ab Saison 1):

| | Einnahmen S1 / S5 / S12 | Gehälter S1 / S5 / S12 | Kassen Ende S1 / S5 / S12 |
|---|---|---|---|
| ohne Wachstum | 2.403 / 2.403 / 2.403 | 2.379 / 2.379 / 2.379 | 1.588 / 1.588 / 1.588 |
| mit Wachstum | 2.403 / 2.509 / 2.774 | 2.379 / 2.471 / 2.732 | 1.588 / 1.629 / 1.750 |

**Benchmark** (`lauf.ts`, 4 Saaten, Faktor fest 1, Einnahmen je Klub Liga 1 / Liga 2, S1 → S12). Wie viel davon ankommt, hängt davon ab, wie viel die Klubs für Gehälter ausgeben:

| Klubs geben für Gehälter aus | ohne Wachstum | mit Wachstum |
|---|---|---|
| wie im Modell vorsichtig (72 bis 84 %) | 96/55 → 55/31 | 96/55 → 85/48 |
| wie unsere Vorstände (94 bis 106 %) | 96/55 → 102/58 | 96/55 → 112/64 |

## Saisontest 24.12. (Lauf A, ein Lauf, Faktor 1,07)

Am Stand nach dem Draft nachgerechnet: Die Einnahmen beider Ligen treffen mit der neuen Planung das Soll auf wenige C (2.469 gegen 2.475; vorher 2.728). Die Kosten lagen rund 75 C über dem Plan am Stichtag (Gehälter nach Wechseln, Unterhalt neuer Ausbauten), die Kassen wachsen im Betrieb damit kaum statt um 7 %. Die Schere lag bei rund 1,57 statt 1,75: Liga 1 erreichte nur 43 % ihrer Sponsorboni (geplant 60 %), Liga 2 baute in der Saison ihre Arenen aus. Beides ist ein einzelner Lauf und nicht nachjustiert.

## Messpunkt (Chris 24.12.)

Wörtlich: „Ja aber du musst zum zeitpunkt betrachten nach transfers  Und dann Kasse + martkwert + gebäudewert!“
und „Dann check immer zu Beginn folgeseason nach den transfers dann ändert sich nicvt mehr so viel“.

Gemessen wird also das **Vermögen** (Kasse + Marktwert + Gebäudewert) zu Beginn der Folgesaison nach den
Transfers, gegen den Faktor, auch im Ausland. Das 12-Saisons-Rechenmodell ist Stand 24.12. nicht belastbar.

## Noch offen

Verrechnung zum Saisonwechsel (`verrechnung` in der Rechnung ist vorbereitet, immer 0; Nachsteuern über den Folgefaktor ist gestrichen), Anzeige der Liga-Bilanz, Ausland.

## Fans und Marketing tragen mehr (Stempel `einnahmenFans`, 29.12., nur neue Spiele)

Chris 29.12.: „wenn die Gehälter zu hoch sind, müssten wir eher an sowas drehen wie Sponsoren, Fan- und Marketing-Einnahmen … Und dann ist auch der Absturz vielleicht nicht so hart.“ und „Liga 1 und 2 bleiben auf jeden Fall bei 1,75 … die Schere darf … nicht so krass auseinanderlaufen.“

Modul `lib/resolve/einnahmen-fans.ts` (alle Zahlen in `EINNAHMEN_FANS`), Rückweg `OLY_EINNAHMEN_FANS=alt`, Notbremse `alt-sofort`.

- **Tickets, Dauerkarten und Marketing × 1,25** (`fanEinnahmenFaktorFuer`, Buchung, Plan und Anzeige). TV-Geld und fester Sponsor sinken um dieselbe Summe; die Gesamtsumme bleibt.
- **Saison 1 plant die Vorstandsprämien mit 6 / 5,5 C** (gezahlt wurden 6,2 / 5,5, geplant waren 10 / 9,5). In Saison 2 entfällt dafür der Ausgleich aus `geldLuecken`.
- **Aufsteiger** bekommen im ersten Jahr mindestens das TV-Geld von Rang 14 von 20; der Aufschlag kommt aus dem Platzgeld der übrigen Liga-1-Klubs.
- **Straftopf:** höchstens 8 C je sparsamem Klub, der Rest zu gleichen Teilen an alle Klubs.
- **Ausland unverändert:** unsere Summe bleibt, darum verschiebt sich das Verhältnis nicht.

**Rechnung an den Ständen „mit Wochen“ (29.12., S1–S5, ein Lauf, ohne Verhaltensänderung):** Gehalt/Einnahmen und Abstand oben/unten je Liga ändern sich kaum, Absteiger fallen etwa wie bisher (Jahr 1 rund −9 bis −10 %, gegen den Schnitt aller Klubs −17 bis −19 %). Die Regel verschiebt Einnahmen zum Klub, sie löst die Schere nicht.

## Sponsorengeld: Sockel, Marketing, Ziele (Stempel `sponsorMix`, 29.12.)

Chris 29.12.: „sponsoren sollen sich besser verteilen und merh auf marketing score zb achten, nicht nur bonusziele bzw acuh ziele die schwächere teams erfüllen können, sonst streckst du die schere ja noch mehr“

Gilt mit Vertragsformen, für eigene und KI-Klubs, nur in neuen Spielen. Die Sponsorensumme je Liga und die Schere 1,75 bleiben.

- **Sockel und Marketing:** innerhalb der Liga 70 % gleich, 30 % nach Marketing-Wert (Beliebtheit 0 bis 100: halb Identität des Klubs, halb Werbewert des Kaders, gedämpft). Ruf, Fans und Stars verteilen hier nichts mehr.
- **Ziele:** rund 10 % des Basiswerts (Sicher die Hälfte, Risiko das Anderthalbfache; der Startwert 20 % ließ über drei Saisons noch 12 C zwischen den fünf größten Gewinnern und Verlierern, 10 % rund 7 C), unabhängig von den Sternen. Die Latten hängen wie bisher am Ausgangsstand des Klubs.
- **Sterne:** in Spielen vor dem 30.12. ein Fünftel des bisherigen Geldunterschieds; neue Spiele 0,55 (Stempel `sponsorSterneGewicht`, `sponsor-vertragsform.md`, „Sterne zählen wieder mehr“).
- Rückweg `OLY_SPONSOR_MIX=alt`, Notbremse `alt-sofort`. Stellschrauben `sponsor.marketinganteil`, `sponsor.zielanteil`, `sponsor.sterngewicht`.

## Etwas mehr TV-Geld (Stempel `tvAufschlag`, 29.12., nur neue Spiele)

Chris 29.12.: „brauchen wir noch n bisschen mehr cash? wenn dnan würd ich den rest aber über die tv gelder machen nicht marketing etc“

- **+3,5 C je Klub und Saison in Liga 1, +2 C in Liga 2** (bei 20 + 20 Klubs 110 C je Saison, Verhältnis 1,75 : 1). Es ist zusätzliches Geld: Es kommt **auf** den TV-Rest, Sponsor, Tickets, Fans und Marketing bleiben.
- Damit gilt die Leitregel „Faktor 1,00 = Kassen bleiben gleich“ um genau diese Summe nicht mehr.
- Der Betrag ist fest (kein Weltfaktor, kein Lohnwachstum) und wird nach Wertungsrang verteilt wie das übrige TV-Geld: Spitze bekommt mehr als der Schnitt, Letzte weniger.
- Gilt nur zusammen mit `geldRest`. Modul `lib/resolve/tv-aufschlag.ts`, Rückweg `OLY_TV_AUFSCHLAG=alt`, Notbremse `alt-sofort`. Stellschraube `wirtschaft.tvaufschlag`.


## Laufende Saison zählt zur Hälfte (Stempel `tvLeistung`, 30.12., nur neue Spiele)

Chris 29.12.: Leistung soll sich lohnen; mehr Geld nur über TV-Geld.

- **Regel:** In der TV-Wertung (Ligageld `laufend`) zählt die laufende Saison mit 10 statt 5, also so viel wie die vier Vorjahre (4:3:2:1) zusammen. TV-Summe je Liga und Schere 1,75 bleiben, es ist reine Umverteilung nach Tabellenplatz. Planung (nur Vorjahre) und Ausland bleiben.
- **Befund Lauf 4 (100 Klub-Saisons je Liga):** Die Platzgruppen-Tabelle („Platz 1–5 gewinnt am wenigsten“) vergleicht teure mit billigen Kadern. Je 100 C mehr Kaderwert am Start wächst der Wert rund 26 C (Liga 1) bzw. 18 C (Liga 2) weniger. Bei gleichem Start-Kaderwert bringt jeder bessere Platz +2,2 C (Liga 1) und +1,0 C (Liga 2) Wert je Saison. Das laufende Geld je Platz ist in Liga 1 dabei rund 0 (TV +0,7, Sponsor +0,2, Vorstand +0,6, Apron −0,5, Gehälter −0,1, Tickets −0,4, Marketing −0,2).
- **Rechnung an Lauf 4 (ohne Verhaltensänderung):** TV je Platz bei gleichem Kader 0,67 → 0,87 C (Liga 1), 0,30 → 0,41 C (Liga 2); Streuung der Wertveränderung 70,7 → 71,9. Kleine Wirkung.
- Rückweg `OLY_TV_LEISTUNG=alt`, Notbremse `alt-sofort`. Modul `lib/resolve/tv-leistung.ts`, Gewichte `LIGAGELD_WERTUNG_GEWICHTE_LEISTUNG`.

## Marketing wächst mit und kommt obendrauf (Stempel `marketingWachstum`, 01.01.)

Chris 01.01. zum Gebäude-Unterhalt: „das müsste eigentlich gut durch marketing aufgefangen werden können wenn sich das normal weiter entwickelt“, danach: „ja es soll oben drauf kommen das hatte doch eigentlich ne eigene regelung wie es zum wirtschaftsfaktor sich entwickelt, das sollte eigentlich entkoppelt sein -> dafür dann die tv gelder oder so etwas senken“. Das ersetzt für das **Marketing** seine Vorgabe vom 24.12. („Sowas wie Tickets, Marketing und so, was runtergeht“: TV und Sponsor zahlen den Rest). Tickets bleiben wie bisher.

**Befund am Langlauf S1–S11:** 14,1 → 8,4 C je Erstligist war fast ganz der Weltfaktor (S1 1,15, S11 0,90). Bereinigt lag das Marketing bei rund 9,8 C fest.

- **Wachstum:** Marketing × `lohnWachstumFaktorFuer` (je Saison 1,5 %, wie neue Verträge), in `fanEinnahmenFaktorFuer`.
- **Entkoppelt:** die Geldregel zählt beim Marketing statt des echten Werts den Anker (`geldRestStand.marketingAnker`: Marketing je Klub ohne Faktoren am ersten Stichtag mit der Regel) × Fan-Aufschlag × `MARKETING_TV_ABZUG` 1,04. Wirtschaftslage (`welt-boerse.md`: runter doppelt, hoch einfach), Wachstum und bessere Kader wirken damit direkt auf die Kasse.
- **TV:** durch den Abzug 1,04 einmalig rund 0,5 C je Klub weniger; das gleicht über viele Saisons Wachstum und die schiefe Börsen-Wirkung aus.
- **Geltung:** nur zusammen mit `geldRest` und `lohnWachstum`; laufende Spiele ab dem nächsten Saisonwechsel. Rückweg `OLY_MARKETING_WACHSTUM=alt`, Notbremse `alt-sofort`.
