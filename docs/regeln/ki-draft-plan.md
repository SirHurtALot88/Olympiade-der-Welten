# Startdraft mit Plan (Stempel `kiDraftPlan`)

Paket K6 aus dem Bauplan „Klügere KI“ (27.12.). Anlass: manche KI-Klubs starteten in 12 bis 19 von 20 Disziplinen im letzten Viertel ihrer Liga, weil der Draft das Liga-Feld nicht ansah.

Nur neue Spiele (`ursprung: "neu"`). Rückweg `OLY_KI_DRAFT_PLAN=alt`, Notbremse `alt-sofort`. Abfrage nur `kiDraftPlanAktivFuer(gameState)`. Kein Extrageld.

## Was die KI anders macht

1. **Hintere Disziplinen füllen.** Je Pick misst der Klub seine besten Spieler je Disziplin gegen die Kader der eigenen Liga (fremde Werte durch den KI-Nebel). Die Linie „Mittelfeld“ liegt etwas über dem letzten Viertel. Ein Zugang, der eine hintere Disziplin Richtung Linie bringt, bekommt einen weichen Zuschlag. Knappe Rückstände zählen viel, hoffnungslose wenig; 5er und 6er zählen 1,5-fach. Erst nach den ersten Kernspielern (ab dem 5. Pick, voll ab dem 8.), und nur, wenn der Klub mehrere Lücken hat.
2. **Eigenart bleibt.** 2 (ausgeglichene Identität) bis 5 (sehr einseitige) Disziplinen der unwichtigsten Achse verfolgt der Klub bewusst nicht. Keine Sperre, nur kein Zuschlag.
3. **Bessere statt mehr Spieler.** Das Kaderziel 16 gilt, wenn die Startkasse es trägt: Plätze = Startkasse ÷ Zielpreis eines Stammspielers (Markt-Stufe „depth“, rund 20 C), nie unter 14 (bzw. Mindestkader + 1, falls höher), nie über dem bisherigen Ziel. 14, weil ein Spieltag in zwei Disziplinen bis zu 6 + 6 = 12 Spieler bindet und zwei Ausfälle Platz haben sollen (Koordinator, 27.12.). Arme Klubs kaufen also 14 oder 15 stärkere Spieler statt 16 billige; die freien Plätze füllen sie später in den Transferfenstern.

Code: `lib/ai/organic-squad/discipline-need.ts` (`ligaMittelfeld`, `disziplinLage`, `aufgegebeneDisziplinen`, `lageHebung`; K4 kann sie mit den echten Ligakadern nutzen), Zuschlag in `utility.ts` (`planWert`), Kaderziel in `draft-adapter.ts` (`draftKaderTragbar`).

## Messung (ein Draft ohne Saison, gleiche Saat; `scripts/miss-draft-plan.ts`, zwei Saaten)

| Liga 2 (vorher → nachher) | Saat 1 | Saat 2 |
|---|---|---|
| Stärke je Disziplin | 51,4 → 54,0 | 51,5 → 53,7 |
| Disziplinen ohne soliden Spieler je Klub | 9,4 → 7,7 | 9,9 → 8,4 |
| Höchste Zahl Schwächen (Rang 16–20) | 11 → 12 | 12 → 13 |
| Klubs mit 8 oder mehr Schwächen | 5 → 3 | 5 → 3 |
| Kader im Mittel (kleinster) | 16,0 → 14,7 (14) | 16,0 → 14,7 (14) |

Liga 1: höchste Zahl Schwächen 14 → 13 bzw. 16 → 14, Stärke +1,5 bzw. +1,4.

**Grenzen.** Ränge sind relativ: im Schnitt hat jeder Klub rund fünf Disziplinen im letzten Viertel, die Regel kann sie nur anders verteilen. Die ärmsten Klubs bleiben vorne dabei. Die Kadergröße (Punkt 3) bringt den größten Teil der Stärke, der Zuschlag (Punkt 1) vor allem in Liga 1 etwas. Sparer (Cash Creators) und wenige reiche Klubs behalten weiter Geld über der Rücklage.

**Einzeln zurückdrehen:** `KI_DRAFT_KADER_NACH_KASSE = false` in `draft-adapter.ts` stellt „überall 16“ (22.12.) wieder her; Punkt 1 und 2 bleiben an. Chris hat der kleineren Kadergröße noch nicht ausdrücklich zugestimmt (Stand 27.12.).

## Apron-Linien (Stempel `draftApron`, 29.12.)

Chris 29.12.: „die sollten auf jeden Fall nicht über den Second Apron kommen, sondern sich lieber, der erste ist ja noch okay, aber dann sollen die sich da entlanghangeln und nicht zu krass hochgehen“ und zu den Cash Creators: „ich will, dass die ein sparsames Team sind“.

Nur neue Spiele. Rückweg `OLY_DRAFT_APRON=alt`, Notbremse `alt-sofort`. Abfrage nur `draftApronAktivFuer(gameState)`.

- **Grenze je KI-Klub** (`kiGeldGehaltsGrenze`): Sparer 0,95 × geschätzte 1. Linie der eigenen Liga, alle anderen 1,07 ×. Der Kader geht vor, dann mit günstigen Spielern bzw. den kleinsten Gehältern.
- **Schätzung** (`apron-prognose.ts`, auch die Anzeige im Draft): aus den gebuchten Gehältern hochgerechnet, nicht aus der Restkasse; vor den ersten Picks aus den festen Einnahmen.
- **Geld ausgeben** (22.12.) gilt weiter. Ist die Gehaltsgrenze erreicht, darf der Rest liegen bleiben.
- **Cash Creators:** Startbudget 220 statt 320 (`lib/season/liga-format.ts`, eine Zahl je Klub).
- Messung (drei Drafts): kein Klub über der 2. Linie (vorher Hostile Takeover immer, V-V zweimal); Abgabe der Liga 2 von 52–69 auf 12–19 C.
- Käufe und Verlängerungen nach dem Draft regelt diese Regel nicht.
