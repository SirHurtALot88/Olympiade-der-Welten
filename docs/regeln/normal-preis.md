# Normalpreis zwischen Klubs = Marktwert (Stempel `normalPreis`)

Chris, 22.12.: „normal müssten andere den MW zahlen, deswegen ist es ja der Marktwert“ und „ein auslaufender Vertrag muss den Preis deutlicher drücken, weil niemand würde sie für 34 kaufen, wenn sie dann eh frei auf dem Markt käme“.

## Regel

- **„Verkaufswert heute“** (früher „Richtpreis“) = laufender Marktwert (mit der Leistung dieser Saison, ohne zweites Mal Leistung) × Vertragslage × Abgabedruck × Wechselwunsch × Nachfrage. Kein Bracket-Abschlag mehr. Der Marktwert selbst bleibt vom Vertrag unberührt.
- **Vertragslage:** ab zwei Saisons Rest 100 %, zu Beginn des letzten Vertragsjahres 75 %, zur Saisonmitte 50 %, weich dazwischen (`NORMAL_VERTRAG_STUETZEN`). Mit den Verkaufswegen (Stempel `verkaufsWege`, neue Spiele) fällt die Vertragslage bis einschließlich Winterfenster nicht unter 65 % (`VERTRAG_BODEN_WINTER`); siehe `spielervermittler.md`.
- **Käufer im letzten Vertragsjahr:** die KI zahlt kaum mehr als den Verkaufswert, höchstens rund 15 % mehr bei Mitbietern oder dringendem Bedarf (`letztesJahrGebot`). Kein „über Wert“.
- **Wichtige Spieler** (mit `verkaeuferWichtigkeit`): Leistungsträger × 2,5, Stamm × 1,35 (beide auf den Marktwert gerechnet), Rotation × 1,1, Ergänzung ohne Aufschlag. Wer abgeben will, verlangt keinen Aufschlag. Weiche Bremse ab 2,5 × Marktwert.
- **Spielervermittler:** 78 bis 82 % des Verkaufswerts, also immer darunter (`vermittlerAngebotFuer`).
- **Ausland:** Schätzungen und Gebote auf unsere Spieler mit derselben Vertragslage (`vertragsLageFaktor`). Die KI schätzt fremde Marktwerte weiter nur mit ihrem Scouting.
- **Letztes Vertragsjahr, beide Wege:** bis einschließlich Winterfenster Sofortkauf gegen Ablöse oder Vorvertrag (`docs/regeln/vorvertrag.md`); danach bzw. nach einer Zusage nur Vorvertrag. Die KI bietet nie auf Spieler, die nur noch per Vorvertrag zu haben sind (`nurNochAbloesefrei`).

Gründe je Spieler: `preisGruende(ergebnis)` (`lib/market/abloese-modell.ts`), je Grund Art, Text und Prozent. Preis: `abloeseFuer` / `abloeseFuerMitStufe`, Forderung: `verkaeuferPreis`.

## Stempel

Nur neue Spiele (`seasonState.normalPreis`, Abfrage `normalPreisAktivFuer`). Rückweg `OLY_NORMALPREIS=alt`, Notbremse `alt-sofort`.

## Nachgezählt (22.12., zwei Winterfenster, Lauf A, Kopien, Vergleich ohne Regel auf gleichem Stand)

| | Saison 1 | Saison 2 |
|---|---|---|
| Direktwechsel unserer Klubs (ohne Regel) | 74 (19) | 31 (4) |
| gezahlt ÷ Marktwert, letztes Vertragsjahr (Median) | 0,55 | 0,51 |
| gezahlt ÷ Marktwert, 2 Saisons und mehr (Median, kleine Gruppe) | 1,08 | 1,45 |
| wichtige Spieler hergegeben | 0 von 9 | 1 von 23 |
| Vorverträge bis Saisonende (ohne Regel) | 13 (12) | 3 (3) |
| Kasse im Minus / Kader unter 12 | keine / keine | keine / keine |

Vorher (nur Vorvertrag im letzten Jahr): Median ≥ 2 Saisons 1,03 bzw. 1,01 bei 9 bzw. 7 Käufen.
