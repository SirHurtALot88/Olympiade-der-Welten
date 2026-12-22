# Gehaltsbudget nach dem Draft (22.12., Stempel `draftGehaltBoden`)

**Befund (Spieltest 22.12.):** Im Startdraft rechnet der Vorstand unsere Klubs mit mehr festen Einnahmen (Stempel `draftGeld`, 1,6 bzw. 2,1). Danach nicht mehr. Die Kader kosteten dann mehr als das Budget („Über dem Budget: keine neuen Verträge“ bis Saisonende). Messung an einem Draft mit 40 Klubs: 25 über dem Budget.

## Regel (gilt für Mensch und KI gleich, nur Saison 1)

1. Nach dem Draft ist das Gehaltsbudget **mindestens so hoch wie die Gehälter direkt nach dem Draft**.
2. Dazu kommt ein **Zuschlag für fehlende Plätze** bis zum Wunschkader: je Platz das Gehalt eines Spielers aus dem Markt (derselbe Platzpreis wie bei der Kaderpflicht), höchstens so viel, wie die Kassen-Prognose bis Saisonende trägt (abzüglich der Ablöse eines günstigen Spielers, soweit der Transfertopf sie freigibt). Kein Klub läuft durch den Zuschlag ins Minus.
3. Beides wird **beim Ende des Drafts einmal festgehalten** (`seasonState.draftGehaltBodenStand`) und bleibt fest. Wer verkauft oder einen Vertrag auflöst, darf das Gehalt voll neu vergeben.
4. Ein Umschichten Transfer ↔ Gehalt nach dem Draft wirkt obendrauf; was bis zum Draft-Ende umgeschichtet war, steckt schon in den Gehältern.
5. **Ab Saison 2** gelten die normalen Regeln. Draft-Verträge laufen ein Jahr; der Pflichtkader und Vertragslose werden nie am Budget gesperrt.

Draftgeld-Faktor und Draft-Stärke der Klubs sind unverändert.

## Wo

- Stempel `lib/resolve/draft-gehalt-boden.ts`, nur neue Spiele (`ursprung`), Rückweg `OLY_DRAFT_GEHALT_BODEN=alt`, Notbremse `alt-sofort`.
- Rechnung `lib/finance/vorstand-budgetfreigabe.ts` (`berechneVorstandBudgetStand`, `stand.gehalt.draftBoden`); `kaufRahmen` und alle Planer lesen sie von dort.
- Festhalten `lib/finance/draft-gehalt-boden-einfrieren.ts`, aufgerufen in `lib/draft/liga-draft-dienst.ts` beim Ende des Drafts.
- Anzeige: Draft-Seite und Budget-Gespräch zeigen „nach dem Draft mindestens X C“ (`lib/finance/draft-gehalt-boden-ansicht.ts`), die Finanzen erklären es (`draftBodenSatz`).
- Tests `tests/draft-gehalt-boden.test.ts`.

## Messung (ein Draft, 40 Klubs, kein Saisonlauf)

| | vorher | nachher |
|---|---|---|
| Klubs über dem Gehaltsbudget | 25 | 0 |
| unter Wunschkader und ohne Spielraum für einen günstigen Spieler (von 12) | 11 | 3 |
| Klubs, deren Kasse bis Saisonende ins Minus läuft | 2 | 2 (dieselben, schon vorher) |
| zusätzlich ins Minus, wenn der neue Spielraum ganz genutzt wird | 0 | 0 |

Klubs, die schon am Wunschkader sind, bekommen keinen Zuschlag: sie können erst nach einem Verkauf neu vergeben (Vertragslose gehen immer).

Tutorial-Satz: kein Tutorial-Satz betroffen. Wertung unberührt.
