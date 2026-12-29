# KI-Kaufpreis beim Spielervermittler (Stempel `kiKaufpreis`, 29.12.)

Anlass (Abnahme-Lauf über fünf Saisons): rund 9 von 10 Käufen über 130 % Marktwert kamen vom Spielervermittler, Median 1,32-fach, Einzelfälle fast das Doppelte. Ursache ist das Überbieten in `vermittler-bieter.md`: jeder Bieter nennt als Grenze, was ihm der Spieler höchstens wert ist (bis 2,5 × Marktwert), der Sieger zahlt die Grenze des Zweiten plus 0,5 C.

## Regel

Gibt ein **KI-Klub** ab, zahlt der Käufer höchstens:

| Käufer | Grenze |
|---|---|
| normal | 115 % Marktwert |
| der Spieler steht in seinem Klub-Plan als Wunsch (Kasse, Raten, erst verkaufen) | 130 % |
| offener Kredit oder Kassenlage „Geldnot“ | 100 % |

Der Mindestpreis eines KI-Auftrags liegt höchstens beim Marktwert, damit Notverkäufe weiter klappen.

Zusammen mit dem Handelsklub (`handelsklub.md`): Seine Untergrenze (Einstand plus Gewinn) bleibt auch beim Vermittler stehen, und er bietet dort höchstens 1,05 × Marktwert.

**Aufträge von Menschen bleiben unverändert.** Ausland-Notausgang und Verkaufs- und Verlängerungslogik sind nicht angefasst.

Code: `lib/market/ki-kaufpreis.ts` (Werte `@stellschraube`), angewandt in `bieterMitGrenzen` (`lib/market/spielervermittler-markt.ts`).

## Stempel

Nur neue Spiele (`seasonState.kiKaufpreis`), Abfrage `kiKaufpreisAktivFuer`. Rückweg `OLY_KI_KAUFPREIS=alt`, Notbremse `alt-sofort`.

## Messen

`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/miss-ki-kaufpreis.ts` (eine Kaufrunde auf einer Kopie), mit `OLY_KI_KAUFPREIS=alt` der Vergleich.

Gemessen am 29.12. an den fünf Saisonende-Ständen des Geld-Umbau-Laufs, je 78 Aufträge (vorher → nachher): Käufe 99 → 111, Median je Stand 1,16 bis 1,43 → 1,01 bis 1,15, Käufe über 130 % 45 → 0, geplatzte Aufträge verschuldeter oder knapper Klubs 137 → 135.
