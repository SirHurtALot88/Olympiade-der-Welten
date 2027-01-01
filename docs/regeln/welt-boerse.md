# Welt-Börse: der Weltfaktor hebt oder senkt das Cash (Chris, 20.12.)

**Wortlaut 1:** „Ich will eine Stellschraube … der Weltwirtschaftsfaktor soll wirklich sagen: die Weltwirtschaft sinkt um 10 %, wenn der Faktor 0,9 ist … Inflation ist da, aber nur leicht.“ Und: „Vorsorge schafft kein Geld. Wer verkauft, verliert Kaderwert.“

**Wortlaut 3 (01.01.):** „ich will generell stärkere aber ich will auch nen forecast der es etwas einschränkt … ich will nicht dass max und min schwanken!“ und „man braucht ja trotzdem eine Range, in dem es liegt. Und dann natürlich wieder nicht genau in der Mitte, sondern sauber vernebeln“.

**Wortlaut 2 (später am 20.12.):** Der Faktor soll das **Cash der Teams** heben oder senken, nicht die Marktwerte auf einen Schlag, „sonst ist es nur Inflation“. Marktwerte wachsen normal weiter. Der Faktor wirkt auf Sponsoren und die allgemeine Stimmung. Zuschauer reagieren nicht 1:1, Marketing wird in der Krise zuerst gestrichen.

Stempel `seasonState.weltBoerse` (`lib/resolve/welt-boerse.ts`), Rückweg `OLY_WELT_BOERSE=alt`, gilt neu ab Saison 1, in laufenden Spielständen ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`). Die Übergänge am Saisonende (Faktor-Fenster) lesen `weltBoerseUebergangAktiv()`, alles während der Saison `weltBoerseFuer(gameState)`.

## Was die Regel tut (Kern: `lib/season/welt-boerse.ts`, Elastizitäten: `lib/resolve/sponsor-regel.ts`)

| Baustein | Wirkung | Stelle |
|---|---|---|
| A Börsen-Würfel | Faktor bleibt eine Weile (Beharrung 0,55), Streuung 0,13 (01.01., vorher 0,09), 12 % je Saison ein Einbruch um 0,12 bis 0,25, Grenzen 0,70 bis 1,30, Langzeit-Mittel 1,00 | `boerseSchritt`, Fenster in `season-economy-factors.ts` (`boerse: true`) |
| A Einnahmen | Sponsor **1:1**, Zuschauer und Tickets **0,5** (Fans sind treu, im Boom nur bis zum vollen Stadion), Marketing (steckt Merch und Fanartikel mit ein) nach unten **2,0** und nach oben **1,0** | `einnahmenFaktorFuer`, `WELT_BOERSE_ELASTIZITAET` |
| B Angriff (leicht) | ein ehrgeiziger (≥ 7), finanzstarker (≥ 7) Klub mit Vertrauen ≥ 6 bittet auch ohne Risiko-Charakter „aggressiv“ um einen Ambitionsschritt | `kiHebelWahl` in `lib/finance/vorstand-budget-gespraech.ts` |
| C Vorhersage | Nur die laufende Saison steht im Fenster. Die vier nächsten zeigen Wort (Krise, schwach, normal, gut, Boom) und Spanne, in der der echte Wert immer liegt, nicht erkennbar in der Mitte; sie wird nur enger. Der echte Wert folgt je Saison fest aus der Kette und steht nie im Fenster (`source: "prognose"` = Mitte der Spanne) | `faktorVorhersage` |
| ~~M Marktwerte folgen~~ | **herausgenommen** (Chris, 20.12.): Marktwerte und Gehälter hängen nicht am Faktor. Der Benchmark kann es als Versuch zuschalten (`--markt 0.5,1`), im Spiel gibt es keinen Marktindex | `marktIndexNach` (nur Benchmark) |

Folge: das **Vermögen** (Kasse + Marktwerte) bewegt sich deutlich weniger als der Faktor, weil die Marktwerte über 80 % davon sind. Das Cash bewegt sich dafür kräftig. Ein Boom macht die Teams flüssig, er macht keine Spieler teurer.

## Messung (Modell, kein Messlauf am Spiel)

`npx tsx scripts/wirtschafts-benchmark/vermoegen.ts --seeds 3`, `kasse-jahr.ts --seeds 3`, `konjunktur-40.ts --seeds 3`. Ergebnisse in `/mnt/project-files/wirtschafts-benchmark/welt-boerse-20-12/`.

Ein Jahr mit festem Faktor nach zehn ruhigen Jahren (Durchschnittsteam, 3 Saaten):

| Faktor | Einnahmen | Kasse | Weltvermögen (Kasse + Marktwerte) | Pleiten |
|---|---|---|---|---|
| 0,82 | −18 % (106 → 87 C) | −14 % (84 → 73 C) | −13,7 % | 0 |
| 0,90 | −10 % | −10 % | −7,1 % | 0 |
| 1,10 | +10 % | +12 % | +3,2 % | 0 |
| 1,24 | +23 % (106 → 130 C) | +27 % (84 → 108 C) | +7,0 % | 0 |
| 4 Jahre 0,82 | −20 % je Jahr | −21 % | −13,0 % gesamt | 0 |
| 4 Jahre 1,24 | +26 % je Jahr | +72 % (85 → 145 C) | +15,1 % gesamt | 0 |

**Konjunktur-Szenario 40 Saisons** (`konjunktur-40.ts`, Faktor je Saison fest, Mittel 1,00, 0,82 bis 1,24): ruhig, Boom, volatil, ruhig, Krise, Erholung, ruhig, später Boom, Abschwung. Im Boom steigt die Kasse je Klub von etwa 75 auf 130 C, in der Krise sinkt sie auf etwa 66 C, es gibt in keiner Phase Pleiten, Notkredite sind im Boom selten (0,7 bis 1,5 je Saison), in ruhigen Jahren und der Krise häufiger (5 bis 7). Die Gehälter je Klub bewegen sich kaum (72 bis 88 C): Verträge laufen, der Boom wird nicht überproportional in Gehälter gesteckt. Das Geld bleibt als Kasse liegen und geht zum Teil in den Ausbau. Ablöse ÷ Marktwert steigt im Boom auf 1,12 bis 1,13 und fällt in der Krise auf 0,86; das kommt vom Marktlage-Hebel im **Modell** (Angebot und Nachfrage). Im echten Spiel steht der Nachfrage-Faktor der Ablöse noch auf 1,00 (Richtpreis nur Anzeige).

## Grenzen und offene Punkte

- **Der Anteil Zuschauer zu Marketing** (60 : 40 im Modell, `fansTeil.tAnteil`) ist eine Annahme, nicht gemessen. Merch und Fanartikel haben im Spiel keine eigene Einnahme, sie stecken im Marketing.
- **Stadionkapazität:** der Faktor multipliziert das Geld je Platz nach der Auslastung. Ein volles Stadion bringt im Boom bei Elastizität 0,5 trotzdem etwas mehr Geld (höhere Preise), nicht mehr Besucher.
- Gehälter folgen im Spiel der Marktwert-Formel für neue und verlängerte Verträge; da die Marktwerte dem Faktor nicht mehr folgen, steigen sie im Boom nicht. Vor dem Scharfschalten am echten Spiel messen (nur nach Chris' Ja).
- Anlagen (Ausbau) sind im Modell eine Senke ohne Obergrenze; die Hauptzahl lässt sie weg (`--mit-anlagen`).
- Wer den Programmcode im Browser auseinandernimmt, kann den echten Faktor nachrechnen (der Seed liegt im Spielstand).
- Baustein B ist im Spiel eine Näherung des Modell-Schalters `--angriff` (Modell: 20 % der Kasse über der Reserve); nicht am Spiel gemessen.
