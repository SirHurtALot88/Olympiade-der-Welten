# Verkäufer-Wichtigkeit (Stempel `verkaeuferWichtigkeit`)

Chris, 22.12.: „9/10 Verhandlungen die durch gehen ist zu leicht, der abgebende Verein muss ja auch schauen, wie wichtig der Spieler in den eigenen Punkten, Hierarchie etc. ist.“

Ein KI-Klub verlangt für einen Spieler umso mehr, je wichtiger der ihm ist. Nur neue Spiele; Rückweg `OLY_VERKAEUFER_WICHTIGKEIT=alt` (ab dem nächsten Spieltag), Notbremse `alt-sofort`. Menschliche Klubs entscheiden selbst, für sie ändert sich nichts.

## Wichtigkeit (`lib/market/spieler-wichtigkeit.ts`)

- Rang im Kader nach Punkten dieser Saison und nach Marktwert, fehlender Ersatz in seinen Disziplinen, dazu Liebling der Fans und Kapitän.
- Vier Stufen: Leistungsträger (Preis × 2,3), Stamm (× 1,9), Rotation (× 1,6), Ergänzung (× 1,35). Der Ablöse-Richtpreis liegt im Mittel bei rund 0,8 × Marktwert, eine Ergänzung kostet also etwa den Marktwert. Die KI-Käufer zahlen im Mittel bis zum 1,7-fachen des Richtpreises, kleinere Aufschläge hätten nichts abgelehnt (Probe 22.12.).
- Kleiner wird der Aufschlag bei auslaufendem Vertrag, Wechselwunsch, Unzufriedenheit oder knapper Kasse; größer, wenn der Klub um Titel oder gegen den Abstieg spielt. Hat der Klub ihn selbst als überzählig eingestuft, bleibt nur knapp ein Drittel des Aufschlags.
- Deckel: nie über das 2,5-fache des Marktwerts (außer der Richtpreis lag schon darüber). Niemand wird unverkäuflich; hart bleibt nur der Mindestkader.
- Spieler auf der Transferliste: kein Aufschlag.

## Wo es wirkt

- Angebote zwischen Klubs: Preis (`verkaeuferPreis`), „klar über Marktwert“ braucht bei wichtigen Spielern entsprechend mehr.
- Der KI-Käufer eröffnet am genannten Preiswunsch, höchstens mit seiner Zahlungsbereitschaft.
- Auslandsangebote auf unsere Spieler: Annahmeschwelle höchstens × 1,15.
- Der Mensch liest den Grund in Worten (Verhandlungstisch und Postfach).

Alle Zahlen stehen in `WICHTIGKEIT`. Probe: `scripts/probe-verkaeufer-wichtigkeit.ts` (Kopie eines Stands, ein Fenster).

## Probe 22.12. (Teststand Lauf A, Winterfenster S1 und S2, je alt gegen neu)

| Stufe | angenommen ohne Regel | mit Regel |
|---|---|---|
| Leistungsträger und Stammkraft | 11 von 13 | 2 von 12 |
| Rotation | 18 von 19 | 17 von 21 |
| Ergänzung | 62 von 63 | 53 von 61 |
| alle Klub-Angebote | 96 % | 77 % |

Direktwechsel in den zwei Fenstern: 128 ohne, 108 mit Regel. Das Ziel 40 bis 50 % ist nicht erreicht: zwei Drittel der KI-Gebote gehen auf Ergänzungsspieler, und die Käufer zahlen dafür im Mittel bis zum 1,7-fachen des Richtpreises. Weiter runter geht es nur mit teureren Ergänzungsspielern oder sparsameren KI-Käufern (offene Entscheidung).
