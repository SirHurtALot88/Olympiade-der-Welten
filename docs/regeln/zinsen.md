# Zinsen: Leitzins, Dispo, Guthaben, Klub-Kredite (Stempel `zinsen`, 27.12.)

## Chris' Wortlaut (27.12.)

- „Und ich finde, wenn ein Team innerhalb der Season mal ins Minus rutscht, sollte man darauf Strafzinsen zahlen. Und wenn man viel Cash auf dem Konto hat, kriegt man dafür ein bisschen Guthabenzins.“
- „So ein Dispo […] kostet locker doppelt so viel [wie ein Kredit].“
- „Man könnte ja auch sagen, Guthaben hat eine Spanne von mir aus zwischen 1 und, 6-7%. Und auf der anderen Seite hast du bei den Krediten im Dispo sowas wie 20-60%, was gebunden ist an den normalen Kreditsatz, sodass das das Doppelte ist. Und der normale Kreditsatz startet ja bei 20%, kann aber auf 10 runtergehen, kann aber auf 30 hochgehen. Würdest du das an die aktuelle Wirtschaft binden? Oder vielleicht mit so einem Delay oder so?“
- „Wichtig ist, dass die KI das dann versteht, weil Kredite sind ja sehr teuer, aber hiermit kann man auch wirklich gut was verdienen. […] Wichtig ist auch, dass die Teams, die Kredite anbieten, das berücksichtigen.“
- „… es macht ja keinen Sinn, dass sie so viel Rabatt geben, dass sie dann nicht ordentlich noch was verdienen. Das muss sich für sie zumindest ein bisschen lohnen, dass es mehr ist, als wenn das Geld einfach nur bei ihnen rumliegt. Plus, wenn es bei ihnen rumliegt, haben sie ja direkt einen Zugriff darauf und bei dem anderen ist das Kapital gebunden.“
- „Ich könnte mir vorstellen, wenn wirklich die Beziehung eine 5 oder so ist, also die wirklich alliiert sind, dann würden die sogar bis zu 50% runtergehen. Wenn es die aktuelle Lage hergibt.“

## Spiele mit Geldplan (29.12.)

In neuen Spielen mit `klubGeldplan` sind die Sätze unten halbiert (Start 10 %, Bank 7 bis 13 %, Dispo höchstens 20 %). Siehe `klub-geldplan.md`.

## Sätze (je Saison)

| Leitzins (normaler Kredit) | Dispo = 2 × Leitzins | Guthaben |
|---|---|---|
| 10 % | 20 % | 1 % |
| **20 % (Start)** | 40 % | 3,5 % |
| 30 % | 60 % | 6 % |

- Ziel des Leitzinses = 20 % + (Wirtschaftsfaktor − 1) × 33 Punkte, zwischen 10 und 30 %.
- **Verzögerung:** beim Saisonwechsel geht er nur den halben Weg zum Ziel der beendeten Saison. In der Saison ist er fest (`seasonState.leitzins`, geschrieben von der Spieltagsbuchung).
- Laufende Kredite behalten ihren Satz.

## Dispo und Guthaben

- Gerechnet auf den Stand, **mit dem der Klub in den Spieltag geht**, anteilig je Spieltag (20 Spieltage, Start: 2 % aufs Minus, 0,175 % aufs Guthaben).
- Guthabenzins nur auf die Kasse **über 20 C**. Strafzins auf das ganze Minus.
- Genau einmal je Spieltag mit den Spieltagsfinanzen gebucht (Feld `zinsen`), Menschen und KI gleich, auf 0,1 C gerundet mit Rest.
- Sichtbar als Zeile im Kontoauszug, im Geldfluss und als Schätzung in der Vorschau der Finanzseite; Leitzins auf der Kreditseite. Erklärung als Hover.

## Kredite

- **Bank:** derselbe Unterschied nach Finanzwert und Laufzeit wie vorher, aber um den Leitzins herum (Finanzwert 5,5 = Leitzins), 10 bis 30 %. Über dem Rahmen (Saison-Kredit) 3 Punkte Aufschlag, höchstens 30 %.
- **Klubs:** Nachlass als Anteil vom Banksatz statt fester Punkte: Klubgeschäft 5 %, Beziehung bis 15 %, Finanzwert bis 5 %, Geldverleiher 5 %, **zusammen höchstens 25 %**. Verbündete (Beziehung 5) bis **50 %**, aber nur soweit dem Geber nach dem Verleihen seine Reserve bleibt (`geberLuft`).
- **Untergrenze:** Guthabenzins + 3 Punkte, je weitere Laufzeit-Saison + 1 Punkt, und nie unter dem eigenen Schuldzins des Gebers. So bringt Leihen und Parken nie Gewinn, auch wenn der Guthabenzins später steigt (Test `tests/zinsen-buchung.test.ts`).
- **Ein KI-Geber verleiht nur Überschuss:** nur so viel, dass seine eigene Vorschau bis Saisonende auch am tiefsten Punkt noch 3 C übrig lässt (`nurUeberschuss`, `GEBER_LUFT`), und nie mehr als die Kasse über seiner Notreserve. Spätere Saisons der Laufzeit sind nicht vorausgerechnet; dort kommen die Raten zurück.

## KI als Schuldner

- Sie nimmt vor einem drohenden Minus einen Kredit über mehrere Saisons (vorhandener Saison-Kredit, Klubs vor Bank nach Zins).
- Teures Geld: die Rate darf mehr belegen (kürzere Laufzeit); billiges Geld: länger.
- Freiwillige Kredite (Verstärkung, Risiko) nimmt sie bei hohem Leitzins kleiner, höchstens halb so viel (`zinsNeigung`). Unter dem harten Kader-Minimum bremst der Zins nicht.

## Verhältnis zu dem, was beim Minus schon galt

Zinsen gab es bisher keine. Unverändert: Kauf nur mit Geld, Finanzziel des Vorstands verfehlt, Meldung im Postfach (Mensch), Saison-Kredit und Notkredit (KI, `saison-kredit.md`).

## Geldregel

Der erwartete Guthabenzins zählt zu den eigenen Plan-Einnahmen (`geld-rest.md`), TV und Sponsor zahlen entsprechend weniger. Strafzinsen und Bankzinsen plant die Regel nicht; was abfließt, kommt mit den Nebenkosten der Vorsaison zum Soll (`geldPlanKosten`). Überschlag (27.12., Kopie des laufenden Stands): Bankzinsen bei 20 % Leitzins rund 14 C je Saison mehr als heute (unter 1 % der Einnahmen), Guthabenzins rund 15 bis 30 C. Kein Saisonlauf gemessen.

## Stempel, Rückweg, Grenzen

`seasonState.zinsen`, Abfrage nur `zinsenAktivFuer` bzw. `zinsSaetzeFuer` (`lib/finance/zinsen-stand.ts`). **Nur neue Spiele.** Rückweg `OLY_ZINSEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Die Auslandsklubs (`lib/schatten/`) rechnen wie bisher.

Zahlen: `lib/finance/zinsen.ts`, Stellschrauben `wirtschaft.leitzins`, `zinskopplung`, `zinsnachlauf`, `strafzins`, `guthabenzins`, `zinsfreibetrag`, `klubzinsboden`, `klubzinsnachlass`, `klubzinsbuendnis`.

## Rechenmodell (27.12.)

`npx tsx scripts/wirtschafts-benchmark/lauf.ts --seeds 4 [--zinsen alt]`: 30 Saisons, 4 Saaten. Mit der Regel bleibt die Kasse je Klub gleich (Liga 1 78 C, Liga 2 41 C), Schulden im Schnitt
unter 0,3 C je Klub, keine Investor-Rettung, 0,1 Notkredite je Liga und Saison (wie vorher). TV und Sponsor zahlen 2 bis 4 C je Klub weniger, weil der Guthabenzins in der Geldregel zählt. Grenze: Das Modell
kennt den Strafzins aufs Minus während der Saison nur grob.
