# KI: Training nach Müdigkeit und Gegner (`kiTrainingLage`)

Stand 27.12., Paket K5 des Plans „Klügere KI“. **Nur neue Spiele**, Rückweg `OLY_KI_TRAINING_LAGE=alt`, Notbremse `alt-sofort`.

## Chris' Vorgabe (27.12., wörtlich)

„Im Moment ist es ja okay, wenn du einen Draufgänger hast, der dann öfter mal Vollgas gibt. Wichtig ist aber, dass der nicht dumm ist und das weiß. Also er weiß ja, dass er ein Draufgänger ist und seine Taktik eher ist, zu pushen. Das heißt aber auch, dass er ja eher sagen würde, okay, ich mache lieber leichtes Training, außer die Spieler fordern es wirklich und sind dann irgendwann unzufrieden. Und ich baue vielleicht wirklich ein höheres Reha-Zentrum, damit ich öfter pushen kann. Und nicht einfach immer nur push, bis alle verletzt sind. Das will ja auch keiner.“

## Was passiert

Obendrauf auf die Wahl je Spieler (Erschöpfung, Wunsch, Nachwuchs; `ai-player-training-load-service.ts`), höchstens **eine Stufe** (`lib/ai/ki-training-lage.ts`, Zahlen `KI_TRAINING_WERTE`):

| Lage | Wann | Wirkung |
|---|---|---|
| schonen | nächster Spieltag ist Schlüsselspiel oder beide Duelle offen (Taktiker: auch der übernächste Schlüsselspiel) | Stammkräfte (Kaderrang bis 6, ohne Talente) eine Stufe leichter |
| aufbauen | nächster Spieltag ohne offenes Duell, heute höchstens eines | Frische eine Stufe härter (nicht: müde, Risiko, Wunsch leicht, ab 30, Unzufriedene mit Halte-Wunsch) |
| normal | sonst | nur der Charakter |

- **Charakter** (`manager-charakter.ts`): Draufgänger (60 %) und Hitzkopf (30 %) trainieren Stammkräfte eine Stufe leichter, mit Reha ab Stufe 2 nur halb so oft. Wer hart will und unzufrieden ist (Moral unter 45), bekommt hart, solange er frisch ist (nicht vor wichtigen Spielen). Wer hart will, rutscht durch den Charakter höchstens auf mittel. Ruhige heben seltener an.
- **Nicht vorhersehbar:** nach `kiManagerGuete` folgt ein Manager der Lage nur mit 45 bis 90 %; Zufall fest je Klub und Spieltag.
- **Trainingsziel:** Schwächen aus dem Klub-Plan zählen bis +50 % (`KI_ZIEL_SCHWAECHEN_ZUSCHLAG`).
- **Reha-Zentrum:** Draufgänger und Hitzkopf (nur KI-Klubs) wollen es auch ohne Verletzungslast (Stufe 1, mit viel freiem Geld Stufe 2). Rücklage, Vorstand und Bauzeit gelten unverändert.
- Gilt für KI-Klubs und delegiertes Training. Selbst gesetztes Training bleibt.
- Die Stufen der Vorsaison (erster Spieltag) sind unverändert; Lage und Charakter wirken ab dem ersten Spieltagswechsel.
- Ob Draufgänger dadurch dauerhaft schwächer oder stärker werden, ist nicht gemessen.
- Die Entwicklungsregel bleibt unberührt. Weil „leicht“ weniger Zuwachs bringt, entwickeln sich KI-Spieler im Schnitt etwas weniger.

## Probe

`scripts/miss-ki-training-lage.ts` auf einer Kopie des Spielstands (kein Saisonlauf). Am Stand 27.12., 39 KI-Klubs, alle Spieltage mit fester Erschöpfung: leicht 52 → 56 %, hart 28 → 26 %, Trainings-Erschöpfung je Spieler 11,6 → 11,3; vor wichtigen Spielen 11,5 → 10,5; Draufgänger 11,6 → 11,1. Aufbauphasen heben kaum an, weil die meisten Leicht-Trainierenden müde sind oder leicht wollen. Wirkung über eine Saison (Verletzungen, Entwicklung) ist **nicht gemessen**.

**Entwicklung (grob gerechnet, dieselbe Probe):** Zuwachs aus Training je Modus am selben Stand leicht : mittel : hart = 136 : 154 : 193. Mit der Regel verlieren KI-Klubs 0,5 % Trainingszuwachs (Stammkräfte bis Kaderrang 6: 1,9 %, Bank 0 %; Draufgänger 0,9 %). Deshalb kein Ausgleich nötig (Grenze 5 %). Gesparte Erschöpfung: etwa 0,3 Punkte je Spieler und Saison im Schnitt, vor wichtigen Spielen rund 9 % weniger Trainingslast. Leistung, Verletzungen und Reha-Ausbau sind darin nicht enthalten.

Kapitän und Vize, Grundstufe während der Saison und Talente halten: `ki-klub-pflege.md` (29.12.).
