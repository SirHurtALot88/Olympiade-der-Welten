# Star-Lohn (Stempel `starLohn`, Schalter `OLY_STAR_LOHN`, Stand 01.01.)

Neues Spiel ab Saison 1, laufendes Spiel ab dem nächsten Saisonwechsel. Rückweg `OLY_STAR_LOHN=alt`.

## Chris, 01.01., wörtlich

- „genau weil sonst wäre die einzige taktik einfach junge spieler kaufen und entwicklen und man gewinnt irgendwann von selbst weil man genug einnimmt“
- „das talent muss also zum teil einngepreist werden bzw müssen einige talente entsprechend mehr fordern, die wissen ja wenn ich nun deutlich stärker werde die nächsten seasons muss ich auch gut bezahlt sein“
- „oder er unterschreibt einfach nicht lange das ist auch ne valide option“
- „ja genau, aber dann muss vmo spieler auch schneller die forderung kommen nach mehr gehalt und nachverhandlungen etc“

## Ursache

1. Die Lohnklassen maßen den Druck an der Gehaltslast gegen den Median. Klubs mit Stars liegen immer darüber, also wurde die Topklasse jede Saison billiger (Langlauf S1 bis S11: 1,11 auf 0,68).
2. Die Rolle im Vertrag verglich `ovr ?? rating` (zwei Skalen). Stars standen als „Reserve“ da.

## Regel

| Teil | Was gilt |
|---|---|
| Lohnklassen | Druck nur noch durch nicht volle Kader (unter 12); die weiche Bremse zieht zur Startkurve; ein Lohnbuch aus der alten Rechnung zählt nicht |
| Ligasumme | alle Verlängerungen und Kurvengehälter × 0,93 (`STAR_LOHN_AUSGLEICH`), damit die Summe nicht steigt |
| Talent (nicht treu, bis 25, aufstrebend) | die Hälfte des Gehaltsplus der nächsten Saison schon heute |
| Selbstbewusstes Talent (Ehrgeiz ab 60, Söldner, Titeljäger, Ego) | will höchstens 2 Saisons, unterschreibt nie mehr als 3 |
| Nachverhandeln (`beschwerden`) | wer über seine Vertragsrolle hinausgewachsen ist, meldet sich bei jedem schwächeren Besserverdiener und schluckt es nicht |

Ohne Stempel (Fehlerbehebung, alle Stände): Die Rolle liest die gezeigte Stärke (`tisch-vertragspunkte.ts`).

## Gegenrechnung (Stand nach S11, 3 Jahre Verlängerung, ohne neuen Saisonlauf)

| | heute | mit Regel |
|---|---|---|
| Gehalt / Marktwert der 59 Stars (MW ab 45) | 0,244 | 0,293 |
| Ked Arat | 12,0 | 17,2 |
| Summe aller 644 Forderungen | 3630 | 3665 (+1 %) |

## Nicht enthalten

Gehalts-Poker (selbstbewusste Spieler fordern über Wert, der Klub kann aussteigen): eigener Entwurf danach.
