# Verkaufserlös und Kaufpreis am Markt aus einer Rechenstelle (Stempel `marktPreisGleich`, 20.12.)

Chris 19.12.: Der Marktwert ist grob das, was andere Teams zahlen würden. Keine Brackets, keine Vielfachen, keine Arbitrage.

**Befund (Prüflauf 19.12.):** Im Fenster zur Saisonmitte verkaufte die KI zu rund 1,4 × MW (Verkaufsfaktor aus Bracket und Rang, bis 1,65) und kaufte zu 1,0 × MW ein. Rund +600 C je Fenster pumpte das ins Spiel, und die KI suchte gezielt solche „Gewinn-Verkäufe“ (`hasValueSellOpportunity`: Gewinn ab 3 C und 10 %).

## Regel
- **Kaufpreis am Markt** = Marktwert des Spielers (`marktKaufpreisFuer`, `lib/market/markt-preis-gleich.ts`). Die Kaufbuchung (`transfermarkt-local-service`) liest genau diese Funktion.
- **Verkaufserlös an den Markt** darf diesen Kaufpreis nie überschreiten (`deckeleVerkaufAnMarkt`). Der Deckel sitzt in der Preisstufe `applySellPricingPolicyToBreakdown` (Verkaufs-Ansicht, Buchung, erwarteter Verkaufswert, Vertragsende-Vorschau, Draft-Adapter) und in den zwei KI-Rechnungen, die den Rohpreis lasen (`ai-transfermarkt-sell-preview-service`, `hasValueSellOpportunity`). Gezeigt = gebucht = von der KI geplant.
- **Bleibt:** alle Abschläge (Kaderdruck am und unter dem Minimum, Kasse im Minus, schwache Teampassung, Untergrenze 0,75 × MW). Ein Spieler wird also nie über MW, wohl aber unter MW verkauft. Wer verkauft und einen gleich guten Spieler nachkauft, gewinnt nichts mehr.
- **Nicht betroffen:** Verkaufswert VK (Anzeige, Vertragsende, Draft-Vorrecht, Vertragswert, Saison-Schnappschuss), Angebote zwischen Teams (`lib/market/angebot-vorgang.ts`, eigener Preis), Auslands-Angebote (`lib/schatten/auslands-*`, Aufschlag auf VK) und Spielervermittler (eigene Preisregeln). Auch Pool-Handgeld bleibt wie es ist.
- **Grenze bei Saison-MW:** verkauft wird zum eingefrorenen Saison-MW, gekauft zum laufenden MW; der Deckel nimmt den niedrigeren von beiden.

## Stempel und Rückweg
`seasonState.marktPreisGleich` (`lib/resolve/markt-preis-gleich.ts`, `marktPreisGleichFuer`), gilt in jedem Spielmodus. Neues Spiel ab Saison 1; laufender Spielstand ab dem nächsten gewerteten Spieltag, gebuchte Spieltage behalten ihre Regel. Rückweg `OLY_MARKT_PREIS_GLEICH=alt` (nur Server, compose + `deploy/hetzner/.env`). Wirkt nicht auf die Wertung (Fingerabdruck unverändert).

## Modellzahlen am Abbild (CF1, 20.12.; Rechnung, kein Messlauf)
Werkzeug `scripts/markt-preis-schere.ts` (`OLY_MARKT_PREIS_GLEICH=alt|neu npx tsx scripts/markt-preis-schere.ts --abbild /tmp/abbild.sqlite`): jeder Kaderspieler, Verkaufspreis der Preisstufe gegen den Kaufpreis desselben Spielers, Verkaufsfenster-Zeitfaktor 1.

| | vorher (alt) | nachher (neu) |
|---|---|---|
| alle Kaderspieler: Verkauf ÷ Kauf, Ø / Median | 1,03 / 0,99 | 0,93 / 0,99 |
| Anteil Verkauf über Kauf | 37 % | 0 % |
| Höchstwert Verkauf ÷ Kauf | 1,78 | 1,00 |
| KI-Wahl: die 105 höchsten Verkaufsfaktoren, Ø Verkauf ÷ Kauf | 1,50 | 1,00 |
| Schere dieser 105 Verkäufe (Verkauf − Kauf eines gleich teuren Ersatzes) | +978 C | 0 C |

Die Spanne „vorher 1,4 × MW, +600 C“ im Prüflauf passt: die KI verkauft genau die Spieler mit dem höchsten Faktor. Der Durchschnitt aller Spieler liegt nach der Regel bei 0,93 (Abschläge bleiben), die KI-Wahl bei 1,00.

## Offen
- Auslands-Angebote sind seit 20.12. dynamisch (`docs/regeln/schatten-welt.md`, Stempel `auslandsPreis`). Vertragsende zahlt weiter VK. Das ist kein Kauf-und-Weiterverkauf (die Spieler verlassen die Liga bzw. gehen in den Pool), aber auch eine Quelle ins Spiel. Entscheidung für Chris.
- Keine Messung am laufenden Spiel (Saisonlauf nur nach Chris' Ja).
