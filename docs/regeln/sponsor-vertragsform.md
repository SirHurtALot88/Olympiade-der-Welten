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

## Sterne zählen wieder mehr (Stempel `sponsorSterneGewicht`, 30.12.)

Chris 30.12.: die Sponsor-Sterne sollen „definitiv“ wieder mehr zählen. Unter `sponsorMix` bleibt statt 0,2 jetzt **0,55** des Sternunterschieds (`SPONSOR_MIX.sternGewichtNeu`). Beispiel Basiswert 22 C: 1 Stern 17,2 statt 20,2; 5 Sterne 28,1 statt 24,2 (ohne `sponsorMix` 13,2 und 33).

- Nur neue Spiele, wirkt nur zusammen mit `sponsorMix`. Rückweg `OLY_SPONSOR_STERNE_GEWICHT=alt`, Notbremse `alt-sofort`; unterschriebene Verträge behalten ihre Zahlen. Das Gewicht steht am Angebot (`sternGewicht`), sonst `sponsorSternGewichtFuer(gameState)`.
- Kein Ausgleich und keine neue Normierung: die höhere Sponsorsumme fängt das TV-Geld auf (gewollt).
- **Befund** (gerechnet an drei Ständen, Sponsor+TV je Klub und Saison): 5-Sterne-Klubs +0,5 bis +3,3 C, 1-Stern +0,3 bis −2,2 C, Gesamtgeld unverändert, Sponsorsumme je Liga +4 bis +9 %, TV je Klub −0,4 bis −1,5 C.

## Sponsor-Typen (Stempel `sponsorTypen`, 29.12.)

Chris 29.12.: „bei Sponsoren hätte ich gerne auch irgendwie größere Unterschiede. Nicht, dass die irgendwie gefühlt immer so dasselbe bringen und dann die Boni dann so krass sind, weil es muss ja auch […] sein, dass die schwächeren Teams auch ein bisschen was erreichen können. Und Sponsoren springen ja eigentlich auch ganz gerne mal auf gute Marketingwerte.“

Gilt nur zusammen mit `sponsorMix` (also nur neue Spiele). Rückweg `OLY_SPONSOR_TYPEN=alt` (neue Angebote; unterschriebene Verträge behalten ihre Zahlen). Stärkere/schwächere Hälfte = Kader-Marktwert innerhalb der Liga; Werbewert = Werbegeld der drei besten Werbegesichter gegen das Liga-Mittel (0 bis 2). `fest` mal Sponsorwert, Bonus mal Basiswert:

| Angebot | stärkere Hälfte | schwächere Hälfte |
|---|---|---|
| Sicher (schwach: Förderer) | fest 0,90 | fest 0,90, Bonus 0,18 (Entwicklung) |
| Werbepartner | fest 0,70 + 0,2 × Werbewert | fest 0,80 + 0,2 × Werbewert |
| Zielsponsor | fest 0,62, Bonus 0,45 | fest 0,70, Bonus 0,45 |

**Leistungsstufe** (Koordinator nach Chris' Frage „dann doch ne Leistungsabstufung bei Sponsoren?“, 29.12.): alle Werte mal Faktor nach Vorjahresplatz, linear vom Ersten zum Letzten; Aufsteiger zählen wie Letzter, Absteiger wie Erster, ohne Vorjahr 1. Liga 1: ±5 %, Niveau 0,99. Liga 2: +15 % / −5 %, Niveau 0,96 (`@stellschraube sponsor.leistungsstufe`). Grund: nach Platz war der Sponsorteil fast gleich (Liga 1 Plätze 1–5 26 C gegen 16–20 21 C, Liga 2 11,7 gegen 10,2). Sparende und verkaufende Klubs werden nicht bestraft.

**Boden:** In der schwächeren Hälfte und bei Werbewert unter 1 bringt Sicher bzw. Förderer mit Zielchance mindestens so viel wie das beste Angebot ohne Typen.

KI: Gewicht des Bonus = 0,05 + 1,3 × Risikobereitschaft (± Streuung), mal Zielchance. Vorsichtige nehmen Festes, Mutige das Ziel, Klubs mit Werbegesichtern den Werbepartner; leere Kasse nimmt Sicher.

Gerechnet (29.12., drei Stände aus den 5-Saisons-Läufen, echte KI-Wahl, C je Klub und Saison): Summe je Liga −1 bis +5 % (die Differenz trägt das TV-Geld); Abstand der fünf Stärksten zu den fünf Schwächsten −1,3 bis +0,5; Liga 2 oberes Viertel des Vorjahres +0,8 bis +1,0, unteres −0,3 bis +0,4. Bekannt: Bei 7 von 20 Klubs der schwächeren Hälfte liegt das beste Angebot bis 0,7 C unter dem besten ohne Typen (Tabellenquote statt Planquote); wegen des Bodens trifft die Stufe schlechte Plätze nur in Werbe- und Zielangebot.
