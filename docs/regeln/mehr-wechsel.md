# Mehr Wechsel zwischen Klubs (Stempel `mehrWechsel`, 22.12.)

**Chris, 22.12. (wörtlich):** „Was wir auf jeden Fall machen müssen, ist noch mehr Wechsel forcieren. Weil wir ja gesagt haben, wir haben 200 Teams. So um die 600 oder was Wechsel müssen es ja schon sein.“ und „eigentlich müsste der Großteil davon dann zwischen den Teams stattfinden.“
**Chris, 22.12.:** „3 je Team ist erstmal so das Minimum, was ich mir erhoffe. […] Also 3 bis 4 Transfers sollte es schon geben.“

## Regel (nur KI-Klubs und Ausland, Menschen-Teams fasst sie nie an)
1. **Mehr Versuche:** bis 6 Gebote je Klub und Rechnung (freie Plätze + 3, mindestens 2) statt 2. Keine Quote: Bedarf und Geld entscheiden.
2. **Nachrücken:** wer überboten wird, nimmt in derselben Rechnung das nächstbeste Ziel (3 Runden); nach den Wechseln im offenen Fenster folgen bis zu 2 weitere Runden (`lib/ai/mehr-wechsel-runden.ts`).
3. **Über Wert:** wer einen solchen Preis frei hat (Chris' Beispiel: 60 für einen 50er mit genau 60 in der Hand), bietet für bis zu 2 Ziele 1,2 × Marktwert. Ein KI-Verkäufer nimmt das an, auch wenn er den Spieler sonst nicht hergäbe.
4. **Volle Klubs:** der Abgang ist fest an den Kauf gekoppelt, in dieser Reihenfolge: Tausch mit dem Verkäufer, Direktverkauf an einen dritten KI-Klub, sonst Auflösung gegen Abfindung (nur wenn Ablöse und Rücklage danach noch reichen). Scheitert der Kauf, ist alles zurück.
5. **Mindestkader:** kein abgebender KI-Klub fällt unter 12.
6. **Ausland:** keine feste Zahl an Käufern mehr (vorher jeder achte, 20 je Fenster). Alle mit Geld kaufen, bis zu 2 Durchgänge (ein zweiter Kauf nur bei weniger als 14 Spielern), je Klub höchstens 2 direkte Verkäufe je Runde; ab 14 Spielern zählt nur eine echte Verbesserung (30 %). Gemessen an einem Fenster: 236 Wechsel statt 20 (ohne diese Bremsen waren es 570, weit über der Zielgröße). Der weitervermittelte Ersetzte zählt als eigener Wechsel.

7. **Ein Wechsel je Saison:** wer in dieser Saison schon abgegeben wurde, ist für unsere KI-Klubs weder Ziel noch Tausch-Abgang.
8. **Nicht zaghaft (Chris, 22.12.: „die olympiade ist ein management spiel wo kaderoptimierung wichtig ist man darf nicht zaghaft sein“):** beim Bieten bleiben nur 5 C Sockel in der Kasse (vorher 0,35 × Gehaltssumme), die Sperre des Vorstands gilt weiter. Nach einer Absage legt der Klub einmal nach: mindestens 1,35 × Marktwert und 15 % über dem abgelehnten Gebot.

Alle Zahlen stehen in `lib/ai/mehr-wechsel-parameter.ts`.

## Stempel
`seasonState.mehrWechsel`, **nur neue Spiele** (Marke `ursprung: "neu"`), Rückweg `OLY_MEHR_WECHSEL=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `mehrWechselAktivFuer(gameState)` (`lib/resolve/mehr-wechsel.ts`).

## Probe (ein Fenster, kein Saisonlauf)
`scripts/probe-mehr-wechsel.ts --regel alt|neu` auf einer KOPIE (Lauf 7, Saison 2, Saisonmitte, 22.12.):

| je Fenster | ohne Regel | erster Stand | mit „nicht zaghaft“ |
|---|---|---|---|
| Direktwechsel unsere Klubs | 24 | 67 | 97 |
| Ausland unter Klubs | 20 | 278 | 278 |

Kein Klub neu unter 11, niemand zweimal im Fenster, Summe aller Kassen unverändert (1550), kleinste Kasse 15. Hochgerechnet mit zwei Fenstern grob 600 bis 750 Wechsel je Saison; das zweite Fenster ist NICHT gemessen. Kein Beleg für das Zusammenspiel mit den Käufen aus dem Ausland (eigener Thread).

**Wartezeit:** die KI-Runden im Fenster brauchten in der Cloud rund 230 s statt 35 s ohne Regel. Darum nur 2 Nachrück-Runden (`fensterRunden`); eine dritte brachte mehr Wechsel, aber gut 80 s dazu.

## Nicht gebaut
Käufe unserer KI-Klubs bei Auslandsklubs stehen in `ausland-direktkauf.md` (Stempel `kiDirektAusland`). Nicht gebaut: Vertragslaufzeiten der KI (eigener Thread).
