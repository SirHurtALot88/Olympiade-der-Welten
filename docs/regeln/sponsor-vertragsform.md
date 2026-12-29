# Sponsor-Vertragsformen (Stempel `sponsorVertragsform`, nur neue Spiele)

Chris, 24.12.: die Angebote lagen bei „10,6, 10,7, 10,7 … alle relativ kompakt“; „ja das sponsor ding klingt besser! und dann etwas größere unterschiede je nach 1-5 sterne noch damit es sich auswirkt also nicht 10,7 vs 10,6“.

Rückweg `OLY_SPONSOR_VERTRAGSFORM=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Gilt nur zusammen mit Geldregel, Sternen, „ohne Rang“, Ligageld und festen Sponsoren (`vertragsformGilt`).

## Rechnung (`lib/sponsors/sponsor-vertragsform-modell.ts`)

- Basiswert W0 = Grundbetrag des Klubs aus der Geldregel (`geldRestStand.grundJeTeam`, vor dem Draft die Vorab-Zusage).
- Sponsorwert W = W0 × Sternfaktor 0,60 / 0,80 / 1,00 / 1,25 / 1,50.
- Form folgt den Sternen: wenigste Sterne Sicher, meiste Risiko, sonst Ausgewogen; Gleichstand per Los. 1 Stern: kein Ziel, alles fest, immer Sicher.

| Form | Bonusanteil | Wagnis | Fest | Bonus bis |
|---|---|---|---|---|
| Sicher | 15 % | 0,98 | 0,83 W | 0,25 W |
| Ausgewogen | 35 % | 1,00 | 0,65 W | 0,58 W |
| Risiko | 60 % | 1,03 | 0,41 W | 1,03 W |

Planquote 60 %. E = W × Wagnis, Fest = E × (1 − Anteil), Bonus bis = E × Anteil / 0,6.

## Ziele

Ziel = voller Bonus, halbe Strecke = halber Bonus, darunter nichts, nie ein Abzug. Liga 2 liegt immer eine Stufe näher. Je Stern eine Stufe (2★ −1, 3★ 0, 4★ +1, 5★ +2).

- Farbplatz: Start − 2 (Liga 2 − 1), bis Platz 3 halten; je Stufe 1 Platz; halb = Ziel + 4.
- Markenbotschafter: Ziel = erwarteter Platz, je Stufe 10 % vom Start; halb = 1,75 × Start + 2.
- Entwicklung: 55 / 60 / 65 / 70 % des Kaders (2★ bis 5★).
- Saisonergebnis, Termine, Werbegeld sind kein Hauptziel mehr (Saisonergebnis-Marken bekommen den Farbplatz; Scheibe 3 bringt das Saisonergebnis zurück).

## Zusammenspiel mit der Geldregel

- Markenanteil: je Klub halb der eigene, halb der Schnitt der Liga (`markenMittel` 0,5, Stellschraube `sponsor.markenmittel`), weil der Ruf sonst doppelt zählt (Marke und Sterne). Die Summe der Liga bleibt, die Sternfaktoren auch.
- Vorab-Schätzung: ein laufender Vertrag ohne neue Unterschrift zählt mit seinen Sternen und seiner Form, nicht mit dem mittleren Angebot, damit das TV-Geld am Stichtag nicht springt.
- Sponsortopf der Liga = Sponsor-Anteil des Rests + geplante Boni (0,6 × Tabelle) + Farb-Partner + Treue; `grundJeTeam` normiert ihn mit den Sternen des mittleren Angebots.
- Boni und Farb-Partner werden nicht ein zweites Mal als eigene Plan-Einnahme abgezogen (`bonusPlanJeLiga`).
- Wählen Klubs mehr oder weniger Sterne als das mittlere Angebot, fängt das TV-Geld die Differenz (Liga-Summe bleibt). Die Verrechnung über eine Liga-Bilanz kommt später.
- Festgeschrieben bei der Unterschrift: Fest (`zugesagt`) und „Bonus bis“ (`sterne.zielMax`). Mehrjahresverträge bekommen beides je Saison aus dem neuen Basiswert.

## KI

Wert = Fest + Gewicht × Erfolgsquote × Bonus (+ Treue, Hausfarbe). Gewicht aus Risikobereitschaft plus Streuung (`SPONSOR_VERTRAGSFORM.ki`), damit sich die drei Formen etwa gleich verteilen; leere Kasse nimmt Sicher.

## Sponsor-Typen (Stempel `sponsorTypen`, 29.12.)

Chris 29.12.: „bei Sponsoren hätte ich gerne auch irgendwie größere Unterschiede. Nicht, dass die irgendwie gefühlt immer so dasselbe bringen und dann die Boni dann so krass sind, weil es muss ja auch […] sein, dass die schwächeren Teams auch ein bisschen was erreichen können. Und Sponsoren springen ja eigentlich auch ganz gerne mal auf gute Marketingwerte.“

Gilt nur zusammen mit `sponsorMix` (also nur neue Spiele). Rückweg `OLY_SPONSOR_TYPEN=alt` (neue Angebote; unterschriebene Verträge behalten ihre Zahlen). Stärkere/schwächere Hälfte = Kader-Marktwert innerhalb der Liga; Werbewert = Werbegeld der drei besten Werbegesichter gegen das Liga-Mittel (0 bis 2). `fest` mal Sponsorwert, Bonus mal Basiswert:

| Angebot | stärkere Hälfte | schwächere Hälfte |
|---|---|---|
| Sicher (schwach: Förderer) | fest 0,90 | fest 0,90, Bonus 0,18 (Entwicklung) |
| Werbepartner | fest 0,70 + 0,2 × Werbewert | fest 0,80 + 0,2 × Werbewert |
| Zielsponsor | fest 0,62, Bonus 0,45 | fest 0,70, Bonus 0,45 |

**Boden:** In der schwächeren Hälfte und bei Werbewert unter 1 bringt Sicher bzw. Förderer mit Zielchance mindestens so viel wie das beste Angebot ohne Typen.

KI: Gewicht des Bonus = 0,05 + 1,3 × Risikobereitschaft (± Streuung), mal Zielchance. Vorsichtige nehmen Festes, Mutige das Ziel, Klubs mit Werbegesichtern den Werbepartner; leere Kasse nimmt Sicher.

Gerechnet (29.12., zwei Stände aus dem 5-Saisons-Lauf, echte KI-Wahl): Summe je Liga 0 bis +4 % (die Differenz trägt das TV-Geld), fünf Schwächste +0,3 bis +0,5 C, fünf Stärkste −0,8 bis −0,1 C je Saison.
