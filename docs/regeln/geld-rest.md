# Geldregel: TV-Geld und Sponsor zahlen den Rest (Stempel `geldRest`, 24.12.)

Chris 24.12.: Bei Weltfaktor 1,00 bleibt die Summe aller Kassen beider Ligen gleich, bei 1,01 etwa +1 %. „Sowas wie Tickets, Marketing und so, was runtergeht“: TV-Geld und Sponsoren zahlen den Rest. Schere Liga 1 zu Liga 2 = 1,75 : 1 (feste Prämisse).

## Rechnung

Soll-Einnahmen beider Ligen = Kosten + (Faktor − 1) × Kassensumme.

- **Kosten:** Jahresgehälter plus Unterhalt (Gebäude, Arena). Ein Kader unter 12 zählt jeden fehlenden Platz mit dem Schnittgehalt seiner Liga. Kreditzinsen zählen nicht.
- **Schere:** Liga 1 bekommt 1,75 × n1, Liga 2 n2 Anteile, auf alle Einnahmen.
- **Rest je Liga** = Soll minus eigene Plan-Einnahmen (Tickets, Marketing, Gebäude, Medaillen, Termine, Farb-Partner, erwartete Sponsorboni und Vorstandsprämien). Unter 0 wird 0.
- Der Rest teilt sich in TV-Geld und festen Sponsor im Verhältnis der bisherigen Beträge. Der Faktor steckt im Rest und wird nicht noch einmal aufmultipliziert.
- Erwartete Quoten (gemessen): Sponsorboni Liga 1 63 %, Liga 2 50 %; Vorstandsprämien 79 % und 83 % (Lauf 22.12.); Sponsorentermine ein Zehntel vom Planwert.

Zahlen: `lib/sponsors/geld-rest-modell.ts` (`GELD_REST`, Stellschrauben `wirtschaft.geldschere`, `wirtschaft.bonusquote`, `wirtschaft.gehaltsbremse`; die Bremse steht auf 0).

## Wann gerechnet wird

- **Angebote vor dem Draft und währenddessen:** Richtwerte je Klub für volle Kader: Kosten, Kasse NACH dem Draft und Marketing-Geld (`GELD_REST.richtwert…`); Kader zählen dabei nicht, auch nicht ein fest vergebener Einzelspieler (Nula). Mit der vollen Startkasse gerechnet fiele unter Faktor 1 der Rest auf 0. Nachgemessen im neuen 40er-Spiel: höchstens 7 % vom Wert nach dem Draft. Als „noch nicht gedraftet“ gilt ein laufender Draft oder weniger als 4 Spieler je Klub im Schnitt. Gehaltsrahmen („höchstens möglich“), Startkasse, KI-Budget und Buchung rechnen in dieser Zeit mit dem TV-Geld wie bisher. **Gezeigt** wird die Schätzung (`lib/sponsors/geld-rest-anzeige.ts`): „Geld in der Liga“, TV-Seite, Sponsorseite und „Gehalt, das sich trägt“.
- **Vorab-Schätzung** beim Saisonwechsel und am Ende des Startdrafts (beim Laden als Rückfall), neu gerechnet bei jeder Kaderänderung bis zum Stichtag: Grundlage für Anzeige, Vorstand und KI. Fehlende Plätze werden bis zur Kadergröße der Vorsaison aufgefüllt (mindestens 12), sonst ist die Schätzung direkt nach Vertragsende viel zu niedrig.
- **Stichtag** direkt vor der Wertung des ersten Spieltags (`sichereSponsorTopf`): neu gerechnet, gilt für die ganze Saison.
- **Während des Startdrafts** gilt die bisherige Rechnung samt Draft-Geld. Halb leere Kader sind kein Maßstab (Fehler vom 21.12.: die Vorgängerregel zahlte dann zu wenig; Test in `tests/geld-rest-spielstand.test.ts`).

## Unterschriebener Sponsorbetrag bleibt (Chris 24.12.)

Wer unterschreibt, dem wird der gezeigte Betrag am Vertrag festgehalten (`sponsorTopf.zugesagt`). Am Stichtag gilt genau diese Garantie; die Verschiebung fängt das TV-Geld der Liga auf (TV = Rest minus Sponsorsumme). Nicht festgehalten: KI-Wahl ohne vorläufigen Betrag (Spielstart) und mehrjährige Verträge aus früheren Saisons.

## Stempel und Rückweg

`seasonState.geldRest` ist der Stempel, `seasonState.geldRestStand` die gerechnete und eingefrorene Saison. Abfrage nur `geldRestFuer(gameState)` bzw. `geldRestStandVon(gameState)`. Neue Spiele ab Saison 1, laufende Spiele erst ab dem nächsten Saisonwechsel (Chris, Entscheidungskarte 24.12.: „Ab Saison 2“). Rückweg `OLY_GELD_REST=alt`, Notbremse `alt-sofort`.

Rückwirkend wird nichts verrechnet. Das Ausland ist unberührt (`LIGAGELD.summeJeKlub` bleibt).

## Vorstandsbudget

Unter der Regel rechnet der Vorstand (ebenso Kredit, Geldverleiher, KI-Gehaltsrahmen) mit allen erwarteten Einnahmen, nicht nur mit den festen. Sonst wären fast alle Klubs für Käufe und Verlängerungen gesperrt, weil TV und Sponsor allein die Gehälter nicht mehr decken.

## Schnittstelle zum Sponsoren-Umbau

`geldRestStand.sponsorAnteilRest` (fester Sponsor je Liga) und `sponsorTopfGesamt` (Sponsor-Anteil + Boni + Farb-Partner + Treue). Die Bonusquote lässt sich je Liga setzen (dort 60 % für beide). Gilt der Sponsoren-Stempel, dürfen Boni und Farb-Partner nicht zusätzlich als eigene Plan-Einnahmen abgezogen werden. Die Abweichung der Boni wird nur einmal verrechnet (Liga-Bilanz, noch nicht gebaut).

## Noch offen

Verrechnung zum Saisonwechsel (`verrechnung` in der Rechnung ist vorbereitet, immer 0), Anzeige der Liga-Bilanz, Ausland.
