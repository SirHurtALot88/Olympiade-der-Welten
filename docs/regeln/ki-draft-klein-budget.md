# KI-Draft bei kleinem Budget (Stempel `kiDraftKleinBudget`)

Anlass (18.12., Prüfung der 8 neuen Teams im 40-Teams-Draft): Pitch Invaders (P-I, Startgeld 165, das kleinste) nahm mit dem ersten Pick (Gesamtpick 2) den schwächsten Spieler der Liga (Byrnja, OVR 1), in beiden Probe-Saaten. Das Startgeld bleibt unverändert (bestimmt Chris).

## Ursache

Der Kaderplan (`kaderplanRahmen`, `lib/ai/organic-squad/draft-builder.ts`) reserviert beim Pick die Plätze bis Opt (P-I: 14). Mit 40 Teams rechnet er für jeden eigenen Platz mit dem Preis, der nach 40 fremden Picks noch übrig ist. Trägt die Kasse alle 13 Restplätze nur mit lauter billigen Preisen, passt ein Kauf zum Platzpreis (12) nicht mehr dazu. Dann ist die Auswahl des ersten Picks auf die drei billigsten Spieler der Liga beschränkt (Byrnja, Klöschen, Orakelpfropf), und das Gesamtbudget wird nie ausgegeben.

## Was die Regel tut

Mit Stempel `neu` und nur im Draft (Draft-Saat gesetzt, `economy.kleinBudgetPlan`): Trägt der Rahmen nicht alle Plätze bis Opt, sucht er das größte m, bei dem der Kauf zum Platzpreis plus die Reserve für m weitere Plätze in die Kasse passt, aber mindestens bis Kader 10 (`KLEIN_BUDGET_PLAN_KADER_MIN`). Der Kader wird kleiner geplant, dafür kommt der erste Pick ein brauchbarer Spieler zum Platzpreis (weniger, dafür stärker). Findet er kein solches m, bleibt alles wie vorher. Reiche Teams, die den vollen Plan tragen, ändern sich nicht (bit-gleich), ebenso Merkliste, Chefscout und Kauffenster (keine Draft-Saat).

## Stempel und Rückweg

`seasonState.kiDraftKleinBudget` (`lib/resolve/ki-draft-klein-budget.ts`, Abfrage nur `kiDraftKleinBudgetFuer`). Neues Spiel: ab Saison 1. Rückweg `OLY_KI_DRAFT_KLEIN_BUDGET=alt` (nur Server, compose + `deploy/hetzner/.env`).

## Messung

Probe `OLY_LIGA_FORMAT=40 npx tsx scripts/vergleiche-ki-draft.ts --lauf a --arbeit /tmp/x`, je ein Lauf vorher und nachher (18.12.): P-I erster Pick Byrnja (MW 2,6, OVR 1) → Wu Tang (MW 12,4, OVR 22,5); P-I Kader 14 → 12, Stärke 37,96 → 38,91; Liga Ø Stärke 45,00 → 45,27, Ø Kader 12,07 → 11,88, kleinster Kader bleibt 9 (andere Teams, unverändert). Die übrigen Picks verschieben sich nur durch die geänderten P-I-Picks. Tests: `tests/ki-draft-klein-budget-rahmen.test.ts`, `tests/ki-draft-klein-budget-stempel.test.ts`.
