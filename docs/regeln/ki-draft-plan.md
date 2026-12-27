# Startdraft mit Plan (Stempel `kiDraftPlan`)

Paket K6 aus dem Bauplan „Klügere KI“ (27.12.). Anlass: manche KI-Klubs starteten in 12 bis 19 von 20 Disziplinen im letzten Viertel ihrer Liga, weil der Draft das Liga-Feld nicht ansah.

Nur neue Spiele (`ursprung: "neu"`). Rückweg `OLY_KI_DRAFT_PLAN=alt`, Notbremse `alt-sofort`. Abfrage nur `kiDraftPlanAktivFuer(gameState)`. Kein Extrageld.

## Was die KI anders macht

1. **Hintere Disziplinen füllen.** Je Pick misst der Klub seine besten Spieler je Disziplin gegen die Kader der eigenen Liga (fremde Werte durch den KI-Nebel). Die Linie „Mittelfeld“ liegt etwas über dem letzten Viertel. Ein Zugang, der eine hintere Disziplin Richtung Linie bringt, bekommt einen weichen Zuschlag. Knappe Rückstände zählen viel, hoffnungslose wenig; 5er und 6er zählen 1,5-fach. Erst nach den ersten Kernspielern (ab dem 5. Pick, voll ab dem 8.), und nur, wenn der Klub mehrere Lücken hat.
2. **Eigenart bleibt.** 2 (ausgeglichene Identität) bis 5 (sehr einseitige) Disziplinen der unwichtigsten Achse verfolgt der Klub bewusst nicht. Keine Sperre, nur kein Zuschlag.
3. **Bessere statt mehr Spieler.** Das Kaderziel 16 gilt, wenn die Startkasse es trägt: Plätze = Startkasse ÷ Zielpreis eines Stammspielers (Markt-Stufe „depth“, rund 20 C), nie unter Mindestkader + 1 (13), nie über dem bisherigen Ziel. Arme Klubs kaufen also 13 bis 15 stärkere Spieler statt 16 billige.

Code: `lib/ai/organic-squad/discipline-need.ts` (`ligaMittelfeld`, `disziplinLage`, `aufgegebeneDisziplinen`, `lageHebung`; K4 kann sie mit den echten Ligakadern nutzen), Zuschlag in `utility.ts` (`planWert`), Kaderziel in `draft-adapter.ts` (`draftKaderTragbar`).

## Messung (ein Draft ohne Saison, gleiche Saat; `scripts/miss-draft-plan.ts`, zwei Saaten)

| Liga 2 (vorher → nachher) | Saat 1 | Saat 2 |
|---|---|---|
| Stärke je Disziplin | 51,4 → 54,5 | 51,5 → 54,3 |
| Disziplinen ohne soliden Spieler je Klub | 9,4 → 7,2 | 9,9 → 8,2 |
| Höchste Zahl Schwächen (Rang 16–20) | 11 → 11 | 12 → 11 |
| Klubs mit 8 oder mehr Schwächen | 5 → 6 | 5 → 2 |

Liga 1: höchste Zahl Schwächen 14 → 12 bzw. 16 → 13, Stärke +1,4 bzw. +2,0.

**Grenzen.** Ränge sind relativ: im Schnitt hat jeder Klub rund fünf Disziplinen im letzten Viertel, die Regel kann sie nur anders verteilen. Die ärmsten Klubs bleiben vorne dabei. Die Kadergröße (Punkt 3) bringt den größten Teil der Stärke, der Zuschlag (Punkt 1) vor allem in Liga 1 etwas. Sparer (Cash Creators) und wenige reiche Klubs behalten weiter Geld über der Rücklage.
