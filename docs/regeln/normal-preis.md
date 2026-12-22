# Normalpreis zwischen Klubs = Marktwert (Stempel `normalPreis`)

Chris, 22.12.: „normal müssten andere den MW zahlen, deswegen ist es ja der Marktwert“ und „ein auslaufender Vertrag muss den Preis deutlicher drücken, weil niemand würde sie für 34 kaufen, wenn sie dann eh frei auf dem Markt käme“.

## Regel

- **„Verkaufswert heute“** (früher „Richtpreis“) = laufender Marktwert (mit der Leistung dieser Saison, ohne zweites Mal Leistung) × Vertragslage × Abgabedruck × Wechselwunsch × Nachfrage. Kein Bracket-Abschlag mehr. Der Marktwert selbst bleibt vom Vertrag unberührt.
- **Vertragslage:** ab zwei Saisons Rest 100 %, zu Beginn des letzten Vertragsjahres 75 %, zur Saisonmitte 50 %, weich dazwischen (`NORMAL_VERTRAG_STUETZEN`).
- **Käufer im letzten Vertragsjahr:** die KI zahlt kaum mehr als den Verkaufswert, höchstens rund 15 % mehr bei Mitbietern oder dringendem Bedarf (`letztesJahrGebot`). Kein „über Wert“.
- **Wichtige Spieler** (mit `verkaeuferWichtigkeit`): Leistungsträger × 2,5, Stamm × 1,35 (beide auf den Marktwert gerechnet), Rotation × 1,1, Ergänzung ohne Aufschlag. Wer abgeben will, verlangt keinen Aufschlag. Weiche Bremse ab 2,5 × Marktwert.
- **Ausland:** Schätzungen und Gebote auf unsere Spieler mit derselben Vertragslage (`vertragsLageFaktor`). Die KI schätzt fremde Marktwerte weiter nur mit ihrem Scouting.
- **Vorvertrag bleibt:** auf Spieler im letzten Vertragsjahr gibt es zwischen Klubs keine Ablöse (`docs/regeln/vorvertrag.md`). Die KI bietet deshalb auch nicht mehr auf sie (`nurNochAbloesefrei`); vorher liefen die meisten KI-Gebote ins Leere.

Gründe je Spieler: `preisGruende(ergebnis)` (`lib/market/abloese-modell.ts`), je Grund Art, Text und Prozent. Preis: `abloeseFuer` / `abloeseFuerMitStufe`, Forderung: `verkaeuferPreis`.

## Stempel

Nur neue Spiele (`seasonState.normalPreis`, Abfrage `normalPreisAktivFuer`). Rückweg `OLY_NORMALPREIS=alt`, Notbremse `alt-sofort`.

## Nachgezählt (22.12., zwei Winterfenster, Lauf A, Kopien)

| | Saison 1 | Saison 2 |
|---|---|---|
| gezahlt ÷ Marktwert, 2 Saisons und mehr Rest (Median) | 1,03 | 1,01 |
| gezahlt ÷ Marktwert, alle Wechsel (Median) | 0,98 | 1,01 |
| Direktwechsel unserer Klubs (vorher auf gleichem Stand) | 50 (19) | 21 (4) |
| wichtige Spieler hergegeben | 0 von 3 | 2 von 22 |
| Kasse im Minus | keine | keine |

„Letztes Jahr zur Saisonmitte“ ist nicht messbar, weil diese Spieler nur über den Vorvertrag wechseln.
