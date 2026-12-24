# Vertragslänge im Startdraft (Stempel `draftLaufzeit`, `OLY_DRAFT_LAUFZEIT`)

## Chris, 23.12. (wörtlich)

> „Ich denke, wir könnten das Problem lösen, wenn wir die Verhandlungen direkt machen. Also im Sinne von, wir draften nicht nur, sondern verhandeln auch mit dem Spieler die Vertragslänge. Weil dann hast du direkt ab Season 1 theoretisch, manche Spieler laufen nach einer Season aus, manche laufen länger etc.“

> „Das parallele Wählen mit Frankie, das kannst du ja hinten ansetzen, aber die bessere Planung, den Draft mit dem Verhandeln, das hätte ich schon gerne drin.“

Löst für neue Spiele die Regel „im Draft nur 1-Jahres-Verträge“ (19.11.) ab.

## Regel

Seit 24.12. verhandelt der Mensch den Pick (`draft-verhandlung.md`); der erste Punkt gilt nur noch ohne den Stempel `draftVerhandlung`.

- **Mensch:** wählt beim Pick 1 bis 5 Saisons. Vorbelegt ist die Wunschlänge des Spielers. Kein Feilschen, keine Absage: jede Länge hat einen festen Preis.
- **Preis je Länge:** Draft-Gehalt × Faktor. Aufschlag außerhalb des Fensters des Spielers (`laufzeitFensterFuer`), kleiner Nachlass für längere Verträge (`laufzeit-plan.md`). Gehalt und Listenpreis bleiben in der Anzeige verschleierte Spannen.
- **KI und Auto-Pick:** picken mit 1 Saison. Am Draft-Ende vergibt der Nachlauf (`lib/draft/draft-laufzeit-nachlauf.ts`, einmal je Draft) die Längen. Nur innerhalb des Fensters des Spielers, das Gehalt steigt dabei nie, keine Kasse wird angefasst.
- Von Menschen gewählte Längen bleiben unverändert und zählen beim Staffeln mit.
- Kein Saisonende in der KI über `HOECHSTENS_ANTEIL_JE_JAHR` (40 %), außer jedes erlaubte Jahr ist schon voll.

## Zahlen des Nachlaufs

Alle in `DRAFT_LAUFZEIT_PLAN` (`lib/draft/draft-laufzeit.ts`), Angabe als kürzeste / gewünschte / längste Laufzeit:

| Rolle | Rang im Kader nach Marktwert | Länge |
|---|---|---|
| klares Talent | beliebig | 3 / 4 / 5 |
| Star | 1 bis 4 | 3 / 4 / 5 |
| Stamm | 5 bis 9 | 2 / 3 / 3 |
| Ergänzung | ab 10 | 1 / 2 / 3 |
| ab 31 Jahren | | wie `laufzeit-plan.md` (1 bis 2) |

## Probedraft 23.12. (40 Klubs, Schalter wie Server, 640 Verträge)

- Ende nach Saison 1 bis 5: 24 %, 35 %, 29 %, 11 %, 1 %.
- Größter Anteil eines Klubs in einem Jahr: 37,5 %.
- 4 oder 5 Saisons: nur Stars und Talente.
- Kein Klub über Gehaltsbudget.

## Stempel und Rückweg

- Nur neue Spiele (`ursprung: "neu"`), ein laufender Spielstand behält 1 Saison. Abfrage: `draftLaufzeitAktivFuer(gameState)`.
- Rückweg `OLY_DRAFT_LAUFZEIT=alt`: danach angelegte Spiele draften wieder mit 1 Saison.
