# Gehaltsbudget nach dem Draft (22.12., Stempel `draftGehaltBoden`)

**Befund (Spieltest 22.12.):** Im Startdraft rechnet der Vorstand unsere Klubs mit mehr festen Einnahmen (Stempel `draftGeld`, 1,6 bzw. 2,1). Danach nicht mehr. Die Kader kosteten dann mehr als das Budget („Über dem Budget: keine neuen Verträge“ bis Saisonende). Messung an einem Draft mit 40 Klubs: 25 über dem Budget.

## Regel (gilt für Mensch und KI gleich, nur Saison 1)

Vorgabe 22.12. abends: Im Draft fällt die harte Gehaltssperre weg (Warnung bleibt, Grenze ist „kein Minus bis Saisonende“; das baut der Draft-Thread). Direkt nach dem Draft gilt dieselbe Rechnung.

1. Nach dem Draft ist das Gehaltsbudget **mindestens so hoch wie die Gehälter direkt nach dem Draft**.
2. Dazu kommt der **Spielraum aus der Kasse** (`draftGehaltSpielraum`): so viel zusätzliches Jahresgehalt, wie die Kassen-Prognose bis Saisonende trägt (abzüglich der Ablöse eines günstigen Spielers, soweit der Transfertopf sie freigibt). Kein Klub läuft dadurch ins Minus.
3. Beides wird **beim Ende des Drafts einmal festgehalten** (`seasonState.draftGehaltBodenStand`). Wer verkauft oder einen Vertrag auflöst, darf das Gehalt voll neu vergeben. Ablösen und Handgelder, die nach dem Draft bezahlt werden, schmälern den Spielraum.
4. Ein Umschichten Transfer ↔ Gehalt nach dem Draft wirkt obendrauf; was bis zum Draft-Ende umgeschichtet war, steckt schon in den Gehältern.
5. **Ab Saison 2** gelten die normalen Regeln. Draft-Verträge laufen ein Jahr; der Pflichtkader und Vertragslose werden nie am Budget gesperrt.

Draftgeld-Faktor und Draft-Stärke der Klubs sind hier nicht geändert.

## Verlängern und Vertragslose in der Oberfläche

Der Server sperrt beides mit Kader-Sicherung nie am Budget (`kader-sicherung.md`); Verhandlungstisch, Tafel „Geld & Freigabe“ und Marktkarte taten es trotzdem. Alle drei prüfen jetzt über `baueGeldFreigabe(...).pruefe` mit `playerId` bzw. `verlaengerung` wie der Server und zeigen statt der Sperre, wie weit das Gehalt über dem Budget liegt. Test `tests/kader-sicherung-anzeige.test.ts`.

## Wo

- Stempel `lib/resolve/draft-gehalt-boden.ts`, nur neue Spiele (`ursprung`), Rückweg `OLY_DRAFT_GEHALT_BODEN=alt`, Notbremse `alt-sofort`.
- Rechnung `lib/finance/vorstand-budgetfreigabe.ts` (`berechneVorstandBudgetStand`, `stand.gehalt.draftBoden`); `kaufRahmen` und alle Planer lesen sie von dort.
- Festhalten `lib/finance/draft-gehalt-boden-einfrieren.ts`, aufgerufen in `lib/draft/liga-draft-dienst.ts` beim Ende des Drafts.
- Anzeige: Draft-Seite und Budget-Gespräch zeigen „nach dem Draft mindestens X C“ (`lib/finance/draft-gehalt-boden-ansicht.ts`), die Finanzen erklären es (`draftBodenSatz`).
- Tests `tests/draft-gehalt-boden.test.ts`.

## Messung (frischer Draft, 40 Klubs, direkt nach dem Draft, kein Saisonlauf)

| | ohne Regel | mit Regel |
|---|---|---|
| Klubs über dem Gehaltsbudget | 26 | 0 |
| Klubs, die keinen günstigen Spieler mehr verpflichten dürfen | 28 | 3 |
| freies Gehalt im Schnitt | 3,4 C | 31,9 C |
| Klubs, deren Kasse bis Saisonende ins Minus läuft | 1 | 1 (derselbe, schon vorher) |
| zusätzlich ins Minus, wenn der Spielraum ganz genutzt wird | | 0 |

Kein Saisonlauf: wie viel die KI davon tatsächlich ausgibt und ob Kredite dazukommen, ist damit nicht gemessen.

Tutorial-Satz: kein Tutorial-Satz betroffen. Wertung unberührt.
