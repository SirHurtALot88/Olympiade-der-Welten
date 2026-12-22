# Verlängern schon während der Saison (22.12.)

**Chris, 22.12.:** „verlängerungen müssen besser geplant werden damit nicht alle auslaufen zum ende der saison, damit können teams dann auch besser planen“. Und: im Startdraft ist es immer ein Jahr.

## Regel (Stempel `verlaengerungPlan`)

1. Der Startdraft bleibt bei einer Saison.
2. Auch Draft-Verträge aus Saison 1 lassen sich während der Saison verlängern (Mensch und KI). Das hebt für neue Spiele die Regel vom 21.11. auf („erst am Ende von Saison 1“).
3. Die KI verlängert ab Spieltag 2 bis Gesamt−3, je Klub die wichtigsten Spieler (Marktwert) zuerst.
4. Die Spanne aus dem Laufzeit-Plan meint die Saisons **nach** der laufenden, darum mitten in der Saison eine Saison mehr (höchstens 5). Wer nicht zu den Alten zählt, bekommt mindestens zwei kommende Saisons. „Kasse eng“ erlaubt mitten in der Saison 3 statt 2.
5. Gescheiterte Verlängerungen (Kasse, Forderung, Spieler lehnt ab, Gehaltstopf) stehen in `seasonState.gescheiterteVerlaengerungen`, je Saison und Spieler einmal.
6. **Schmerzgrenze** (PM 22.12.): beim eigenen Klub lehnt ein Spieler unter 70 % seines heutigen Gehalts ab, ab 31 oder bei starker Überbezahlung (über dem Doppelten des heutigen Markts) erst unter 50 %. Der Klub darf ihn dann gehen lassen. Für Vereinslose gilt nichts davon (`lib/contracts/gehalts-schmerzgrenze.ts`).
7. **Höchstens die Hälfte** läuft je Klub in derselben Saison aus: gesicherte Verlängerungen (`kader-sicherung.md`) gehen dafür notfalls über zwei Jahre, die Jüngsten zuerst, ab 34 nie.

Code: `lib/contracts/ki-verlaengerung-in-saison.ts`, `verlaengerung-in-saison.ts`, `laufzeit-plan-spielstand.ts`, `verlaengerung-scheitern.ts`.

## Spieler freigeben

**Chris, 22.12.:** „man kann spieler auch freigeben, das bedeutet team und spieler wissen dass der vertrag nicht verlängert wird“.

- Nur im letzten Vertragsjahr und während der Saison. Der Kadereintrag trägt `nichtVerlaengern` (Saison, Team); verlängern ist gesperrt, am Saisonende geht er ohne Rückfrage.
- **Nur eine Information** (Chris, 22.12.), für andere und für einen selbst. Die Marke „Wird nicht verlängert“ sieht jeder. Wann andere Klubs mit ihm reden dürfen, regelt allein `vorvertrag.md` (ab Saisonmitte). Die KI schaut sich Freigegebene dort zuerst an.
- Moral: unter den sechs Wertvollsten −14, Plätze 7 bis 9 −9, sonst −2. Loyal, ehrgeizig und Diva mehr, Söldner und ab 34 weniger, höchstens −22.
- Zurücknehmen geht, solange er nirgends unterschrieben hat: die halbe Strafe bleibt bis Saisonende, die Forderung steigt (wie nach einer geplatzten Verhandlung).
- KI-Klubs geben frei, wen sie aus Wertgründen nicht behalten wollen: nie einen der sechs Wertvollsten, nie wegen leerer Kasse, nie unter 14 Spielern.

Code: `lib/contracts/vertrag-freigeben.ts`, `app/api/contracts/freigabe/route.ts`.

**Preis (PM 22.12.):** Ein freigegebener Spieler zählt in der Preisrechnung der Klubs wie „Klub hat ihn übrig“ (`willAbgeben` in `spieler-wichtigkeit`): vom Aufschlag für Wichtigkeit bleiben nur 30 %. Gilt für Angebote in der Liga und aus dem Ausland, kein eigener Stempel.

## Stempel und Rückweg

`seasonState.verlaengerungPlan` (`lib/resolve/verlaengerung-plan.ts`), Abfrage nur `verlaengerungPlanAktivFuer(gameState)`. **Nur neue Spiele.** Rückweg `OLY_VERLAENGERUNG_PLAN=alt`, Notbremse `alt-sofort`.

## Probe (22.12., Teststand Lauf A, Ende Saison 1, kein Saisonlauf)

40 Teams, 599 Spieler. Die Spieltage wurden nacheinander nachgerechnet, mit Kasse und Werten vom Saisonende.

| | ohne | mit |
|---|---|---|
| während der Saison verlängert | 0 | 475 (rund 30 je Spieltag) |
| am Saisonwechsel verlängert | 513 | 38 |
| gehen auf den Markt | 16 | 16 |
| läuft Ende Saison 2 aus, Ø je Team | 27 % | 28 % |
| Teams über einem Drittel | 3 | 12 |
| Teams über der Hälfte | 2 | 0 |
| Gehaltssumme Saison 2 (ohne Zukäufe) | 2370 | 2326 |
| gescheitert | nicht gezählt | 31 (27 Kasse, 4 Spieler) |

In dieser Probe hat die KI niemanden freigegeben (die Absagen dort kamen aus Kasse und Moral); der Fall ist mit einem Test belegt.

Die Teams über einem Drittel kommen vor allem aus Spielern ab 34, die nur eine Saison bekommen.
