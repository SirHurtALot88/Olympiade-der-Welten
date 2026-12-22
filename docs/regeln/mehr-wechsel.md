# Mehr Wechsel zwischen Klubs (Stempel `mehrWechsel`, 22.12.)

**Chris, 22.12. (wörtlich):** „Was wir auf jeden Fall machen müssen, ist noch mehr Wechsel forcieren. Weil wir ja gesagt haben, wir haben 200 Teams. So um die 600 oder was Wechsel müssen es ja schon sein.“ und „eigentlich müsste der Großteil davon dann zwischen den Teams stattfinden.“
**Chris, 22.12.:** „3 je Team ist erstmal so das Minimum, was ich mir erhoffe. […] Also 3 bis 4 Transfers sollte es schon geben.“

## Regel (nur KI-Klubs und Ausland, Menschen-Teams fasst sie nie an)
1. **Mehr Versuche:** bis 6 Gebote je Klub und Rechnung (freie Plätze + 3, mindestens 2) statt 2. Keine Quote: Bedarf und Geld entscheiden.
2. **Nachrücken:** wer überboten wird, nimmt in derselben Rechnung das nächstbeste Ziel (3 Runden); nach den Wechseln im offenen Fenster folgen bis zu 2 weitere Runden (`lib/ai/mehr-wechsel-runden.ts`).
3. **Über Wert:** wer 2 solche Preise frei hat, bietet für bis zu 2 Ziele 1,2 × Marktwert. Ein KI-Verkäufer nimmt das an, auch wenn er den Spieler sonst nicht hergäbe.
4. **Volle Klubs:** der Abgang ist fest an den Kauf gekoppelt, in dieser Reihenfolge: Tausch mit dem Verkäufer, Direktverkauf an einen dritten KI-Klub, sonst Auflösung gegen Abfindung (nur wenn Ablöse und Rücklage danach noch reichen). Scheitert der Kauf, ist alles zurück.
5. **Mindestkader:** kein abgebender KI-Klub fällt unter 11.
6. **Ausland:** keine feste Zahl an Käufern mehr (vorher jeder achte, 20 je Fenster). Alle mit Geld kaufen, bis zu 3 Durchgänge, je Klub höchstens 3 Verkäufe je Runde; ab 14 Spielern zählt nur eine echte Verbesserung (15 %). Der weitervermittelte Ersetzte zählt als eigener Wechsel.

Alle Zahlen stehen in `lib/ai/mehr-wechsel-parameter.ts`.

## Stempel
`seasonState.mehrWechsel`, **nur neue Spiele** (Marke `ursprung: "neu"`), Rückweg `OLY_MEHR_WECHSEL=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `mehrWechselAktivFuer(gameState)` (`lib/resolve/mehr-wechsel.ts`).

## Nicht gebaut
Käufe unserer KI-Klubs bei Auslandsklubs stehen in `ausland-direktkauf.md` (Stempel `kiDirektAusland`). Nicht gebaut: Vertragslaufzeiten der KI (eigener Thread).
