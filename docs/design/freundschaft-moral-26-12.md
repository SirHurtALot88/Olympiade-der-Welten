# Freundschaft wirkt auf die Moral (Spur Menschen M5, 26.12.)

Code: `lib/morale/freundschaft-moral.ts`. Nur neue Spiele, Teil `freundschaft-moral` im Stempel `menschenRegel`,
Rückweg `OLY_MENSCHEN_AUS=freundschaft-moral`. Braucht die Regel `spielerBeziehungenRegel`.

## Regeln

- **Freunde und Rivalen im Kader** (aus der Sicht des Spielers selbst): Freund +1, Bund +2, Rivale −1, Erzfeind −2.
  Feste Punkte nach der Streckung, mit Namen in den Moral-Gründen.
- **Abschied:** verkauft der Klub einen Freund −3, einen Bund −6, sofort und voll, linear über 8 Spieltage ausklingend.
  Kommt wie die Ereignis-Briefe nach der Mischung oben drauf (`abschiedPunkte` im gespeicherten Moralwert).
- **Je weiterer zählt weniger:** voll, halb, danach ein Viertel. Kein Deckel.
- Der Abschied wird aus dem Transferprotokoll gelesen, nicht gebucht: jeder Verkaufsweg zählt, jeder Verkauf genau einmal.
  Vertragsende, Rückholung und wer erst danach kam zählen nicht. Die Vertragsauflösung über „Abgänge“
  (`contract_exit`) zählt nicht, die über das Verkaufsfenster schon.
- **Verkaufsfenster und Einschätzung:** eine Zeile „Abschied kostet Moral: …“ mit Namen und Punkten.
- **KI:** `computeCompositeSellScore` zieht bis knapp 10 Punkte ab (weich, Hälfte bei 9 verlorenen Moralpunkten; mit
  dem Halte-Faktor der Verkaufsrolle). Angebote zwischen Klubs rechnen den Verlust noch nicht mit.

## Rechnung am Spielstand vom 26.12.

`scripts/rechne-freundschaft-moral.ts`, 40 Kader, Beziehungen wie in `zusammenwachsen-26-12.md`. Moral heute im Schnitt 61,7.

| Stand | Moral je Kader, Schnitt je Spieler | Spieler mit Bonus | Verkäufe, die jemanden treffen | schwerster Verkauf je Kader (Mitte / höchster) |
|---|---|---|---|---|
| Start | 0,00 (−0,18 bis 0,25) | 1 % | 1 % | 0 / 6 |
| nach 20 Spieltagen | +0,13 (−0,18 bis 0,52) | 11 % | 12 % | 3 / 9 |
| zweite Saison | +0,32 (−0,12 bis 0,78) | 25 % | 25 % | 6 / 18 |

Der Stand-Bonus verschiebt den Kaderschnitt also kaum; spürbar ist der einzelne Spieler (bis +2,5) und der Abschied.
