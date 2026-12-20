# Welt-Börse: der Weltfaktor als Stellschraube fürs Weltvermögen (Chris, 20.12.)

**Wortlaut:** „Ich will eine Stellschraube … der Weltwirtschaftsfaktor soll wirklich sagen: die Weltwirtschaft sinkt um 10 %, wenn der Faktor 0,9 ist, um 20 % bei 0,8, und bei 1,24 steigt sie um 24 % … Inflation ist da, aber nur leicht.“ Und: „Vorsorge schafft kein Geld. Wer verkauft, verliert Kaderwert.“ Vermögen = Kasse − Schulden + Marktwerte der Kader (+ Anlagen).

Stempel `seasonState.weltBoerse` (`lib/resolve/welt-boerse.ts`), Rückweg `OLY_WELT_BOERSE=alt`, gilt neu ab Saison 1, in laufenden Spielständen ab dem nächsten Saisonwechsel (`neuErstAbSaisonwechsel`). Die Übergänge am Saisonende (Marktwerte, Faktor-Fenster) lesen `weltBoerseUebergangAktiv()` (= Schalter, der zum Stempel der Folgesaison wird), alles während der Saison `weltBoerseFuer(gameState)`.

## Was die Regel tut (Kern: `lib/season/welt-boerse.ts`)

| Baustein | Wirkung | Stelle |
|---|---|---|
| A Börsen-Würfel | Faktor bleibt eine Weile (Beharrung 0,55), Streuung 0,09, 12 % je Saison ein Einbruch um 0,12 bis 0,25, Grenzen 0,70 bis 1,30, Langzeit-Mittel 1,01 | `boerseSchritt`, Fenster in `season-economy-factors.ts` (`boerse: true`) |
| A Fans und Marketing | folgen dem Faktor voll (Elastizität 1, vorher 0,6/0,8) | `einnahmenFaktorFuer` in `lib/resolve/sponsor-regel.ts` |
| M Marktwerte | alle Marktwerte am Saisonende × Marktindex; Index wächst je Saison um `1 + e·(F−1)`, e = 1 bei F ≥ 1, e = 0,5 bei F < 1 | `buildRankTableMarketValueMap` (`market-value-apply.ts`), Stand in `seasonState.weltMarkt` (`lib/season/welt-markt.ts`) |
| B Angriff (leicht) | ein ehrgeiziger (≥ 7), finanzstarker (≥ 7) Klub mit Vertrauen ≥ 6 bittet auch ohne Risiko-Charakter „aggressiv“ um einen Ambitionsschritt | `kiHebelWahl` in `lib/finance/vorstand-budget-gespraech.ts` |
| C Ausblick unscharf | Aktuell und +1 stehen fest, +2 bis +4 sind eine Prognose (`source: "prognose"`, bedingter Erwartungswert `boerseErwartung`); alle Leser des Fensters (KI, Anzeige, Vorstand) sehen automatisch nur das | Fenster-Aufbau |

**Warum Marktwerte folgen müssen:** sie sind über 80 % des Vermögens. Ohne sie bewegt der Faktor nur Kasse und Einnahmen (alt: 0,82 senkt das Vermögen um 11 %, 1,24 hebt es um 6 %). Marktwerte entstehen aus Rängen (Rangtabelle), deshalb steht der Index als Faktor auf der Rangtabelle und nicht auf dem einzelnen Spieler.

**Warum Verluste weicher (0,5):** der Einnahmen-Einbruch trifft die Kasse im selben Jahr schon ein zweites Mal (Gehälter bleiben). Mit e = 1 sinkt das Vermögen bei 0,82 um 24 %, mit 0,5 um 18 %, bei 0,9 um 9 % (Ziel: etwa Faktor − 1). Die Asymmetrie hebt den Index langfristig (rund +2 % je Jahr bei Faktor-Mittel 1,01); das ist die „leichte Inflation“.

## Messung (Modell, kein Messlauf am Spiel): `npx tsx scripts/wirtschafts-benchmark/vermoegen.ts --seeds 3`

Ein Jahr mit festem Faktor nach zehn ruhigen Jahren, Vermögen ohne Anlagen, gegen die Grunddrift bereinigt:

| Faktor | Ziel | neu | alt (vorher) |
|---|---|---|---|
| 0,82 | −18 % | −18,1 % | −11,4 % |
| 0,90 | −10 % | −9,4 % | −5,3 % |
| 1,10 | +10 % | +10,6 % | +2,8 % |
| 1,24 | +24 % | +24,1 % | +5,8 % |

Über 30 Saisons und 3 Saaten folgt die Welt dem Faktor mit Steigung 0,86 (Ziel 1,0). Ergebnisse in `/mnt/project-files/wirtschafts-benchmark/welt-boerse-20-12/`.

## Grenzen und offene Punkte

- **Der Marktindex wandert.** Faktor = Jahresänderung, Streuung 0,13, mit Beharrung: nach 30 Saisons lag der Index in den drei Saaten zwischen 1,5 und 5,9. Zähmen: `BOERSE.beharrung` senken oder `MARKT_ELASTIZITAET.hoch` unter 1. Eine Rückkehr zum Trend wurde bewusst nicht gebaut (sie bräche „Faktor 1 = nichts ändert sich“).
- **Gehälter folgen dem Index im Spiel über die Marktwert-Formel für neue und verlängerte Verträge, im Benchmark nicht** (Konzept: Gehalt nicht an MW gekoppelt). Vor dem Scharfschalten am echten Spiel messen (nur nach Chris' Ja).
- Anlagen (Ausbau) sind im Modell eine Senke ohne Obergrenze; die Hauptzahl lässt sie weg (`--mit-anlagen` zeigt sie).
- Die Prognose-Horizonte erscheinen in der Faktor-Anzeige als gewöhnliche Zahlen (Season +2 bis +4); ein Hinweis „Prognose“ in der Oberfläche fehlt noch.
- Baustein B ist im Spiel eine Näherung des Modell-Schalters `--angriff` (Modell: 20 % der Kasse über der Reserve); nicht am Spiel gemessen.
