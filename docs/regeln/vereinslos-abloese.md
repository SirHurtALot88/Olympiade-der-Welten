# Vereinslose sind ablösefrei (Stempel `vereinslosAbloese`, 20.12.)

Chris 20.12.: „Ein ablösefreier Spieler kann ja gar kein Geld kosten. Auf dem Transfermarkt kostet er nur seinen Marktwert beim Draft. Alle, die dann noch übrig sind, kosten keinen Marktwert, weil die kein Team haben. Du kaufst Leute aus einem Vertrag raus, deshalb entsteht überhaupt eine Ablöse.“

## Regel
- **Wer keinen Verein hat** (freier Pool, Vertragsende, Ausland-Rückgabe), kostet **0 Ablöse**. Bezahlt wird nur das **Handgeld** (`handgeldFuerKauf`, Stempel `handgeldRegel`, heute nach Marktklasse; die Staffel aus `wirtschaftssystem-welt.md` ist noch nicht gebaut) und ab dem Wechsel das Gehalt.
- **Im Draft kostet jeder Pick weiter seinen Marktwert** (Festkonditionen: `draftFestkonditionen`; in Saison 1 zählen auch die Draft-Quellen `SEASON_ONE_DRAFT_BUY_SOURCES` als Draft; solange `ligaDraftLaeuft`, zeigt auch die Markt-Liste den Marktwert).
- **Gelistete Spieler fremder Teams** haben einen Verein und bleiben beim Richtpreis (`abloeseFuer`); sie fragen diese Regel nie.
- **Marktwert bleibt Referenz** (Roster-Eintrag `currentValue`, Verkaufsdeckel `marktPreisGleich`, Anzeige „MW …“). Der Kaufpreis im Kadereintrag und in der Transferhistorie ist die gezahlte Ablöse, also 0.

## Eine Stelle
`lib/market/vereinslos-kaufpreis.ts`: `vereinslosAbloeseFrei(gameState, { draftFestkonditionen, transferSource })` und `vereinslosKaufpreis(…, marktwert, kontext)`. Gelesen von:
- Kaufweg Vorschau und Buchung, Mensch und KI, Schnellpfad der KI (`transfermarkt-local-service`: Kaufpreis, `market_value_missing` nur noch bei fehlendem Marktwert, Kassen- und Vorstandsprüfung mit 0 + Handgeld).
- Markt-Feed: Feld `kaufpreis` je Vereinslosem (nur Anzeige), `affordabilityStatus`.
- Markt-Seite (`tm-team.ts`: `abloeseFuerKauf`, `forderungAnzeige` „ablösefrei“; Spalte „Zu zahlen“, Fokus-Karte, „bezahlbar“-Filter, Kassen-Hinweis, Verhandlungstisch „Ablöse (vereinslos, nur Handgeld)“).
- KI-Vorschau (`ai-transfermarkt-preview-service`: Budgetfilter, Bezahlbarkeit, Kassen-Blocker).

## Stempel und Rückweg
`seasonState.vereinslosAbloese` (`lib/resolve/vereinslos-abloese.ts`). Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`). Rückweg `OLY_VEREINSLOS_ABLOESE=alt` (nur Server: compose + `deploy/hetzner/.env`). Wirkt nicht auf die Wertung (Fingerabdruck unverändert).

## Benchmark (Rechnung, kein Messlauf; `scripts/wirtschafts-benchmark/lauf.ts --seeds 3`, 30 Saisons, 200 Klubs)
Neuer Schalter `--pool-abloese 0|1` (0 = neue Regel, 1 = Rückweg: Vereinslose kosten den Marktwert, an niemanden gezahlt). Mittel über Saison 6 bis 15 und 16 bis 30:

| | neu (0), Handgeld Staffel | alt (1), Handgeld Staffel |
|---|---|---|
| Weltkasse Σ | 20.100 / 19.400 | −26.500 / −45.100 |
| Notkredite je Saison | 3,9 / 3,7 | 106 / 97 |
| Klubs im Minus | 0,03 / 0,16 | 77 / 86 |
| Wechsel gesamt (davon Klub↔Klub) | 780 (287) / 748 (254) | 681 (218) / 680 (213) |
| Pool-Größe Ø | 361 / 424 | 687 / 724 |
| Handgeld + Ablöse je Saison | 1.380 | 10.800 / 8.700 |

Mit Handgeld „heute“ (Marktklasse, wie im Spiel) dasselbe Bild (Weltkasse 21.900 / 20.300, Notkredite 2,2 / 3,5, Klub↔Klub 298 / 240). Befund: Ablösefreier Pool ist tragbar (Kasse flach, kein Ausreißer nach oben wie im Preis-Modell vom 19.12. mit 0,5 bis 1,0 Jahresgehalt Handgeld), die Sterne bleiben nicht im Pool (Pool-Spieler mit MW ab 40: 2 bis 5 je Saison), der Handel zwischen Teams bricht nicht ein. Die alte Regel (jeder Pool-Kauf zum Marktwert als Senke) entzieht der Welt rund 9.000 C je Saison.

## Arbitrage zu (Verkauf an den Markt)
„Ablösefrei holen, sofort an den freien Markt verkaufen“ darf keinen Gewinn bringen. `deckeleVerkaufAnMarkt` (`lib/market/markt-preis-gleich.ts`) begrenzt den Verkaufserlös eines ablösefrei geholten Spielers auf **Einstand = Ablöse 0 plus Handgeld** (`abloesefreiEinstand` in `vereinslos-kaufpreis.ts`). Gilt, solange der Eintrag mit Ablöse 0 gebucht ist (kein Draft-Pick) und der Spieler in der laufenden Saison kam, also bis zum nächsten Saisonwechsel (beide Fenster dieser Saison); unabhängig vom Stempel `marktPreisGleich`, aber nur mit Stempel `vereinslosAbloese` neu. Alle Verkaufswege laufen darüber: Verkaufs-Ansicht und Buchung, erwarteter Verkaufswert, Vertragsende-Vorschau, KI-Verkaufsplanung (Eintrag wird durchgereicht, sonst im Spielstand gesucht). Nicht begrenzt: Handel mit echten Käufern (Angebote zwischen Teams, Auslands-Angebote mit eigener Kasse), dort fließt Geld zwischen Klubs. Test `tests/vereinslos-abloese-kauf.test.ts` und Kaufpfad in `tests/transfermarkt-local-service.test.ts`.

## Offen und Risiko (Entscheidung Chris/PM)
- Der Kadereintrag trägt `purchasePrice` 0: KI-Rechnungen mit „Gewinn über Einstand“ (`organic-squad/utility`, `ai-composite-sell-score`) sehen bei Ablösefreien einen Gewinn, den der Deckel oben aber nicht auszahlt. Beobachten.
- Die tieferen KI-Planer (`ai-needs-picks-compare-service`, `chunked-redraft-topup-service`, `ai-mindestkader-service`) rechnen Vereinslose noch mit dem Marktwert als Preisobergrenze. Gekauft wird zum echten Preis (Kaufweg), geplant wird vorsichtig. Nachziehen über `item.kaufpreis`.
- Keine Messung am laufenden Spiel (Saisonlauf nur nach Chris' Ja).
