# Freundschaft wirkt auf die Moral (Spur Menschen M5, 26.12.)

Code: `lib/morale/freundschaft-moral.ts`. Nur neue Spiele, Teil `freundschaft-moral` im Stempel `menschenRegel`,
Rückweg `OLY_MENSCHEN_AUS=freundschaft-moral`. Braucht die Regel `spielerBeziehungenRegel`.

## Regeln

- **Freunde und Rivalen im Kader** (aus der Sicht des Spielers selbst): Freund +1, Bund +2, Rivale −1, Erzfeind −2.
  Feste Punkte nach der Streckung, mit Namen in den Moral-Gründen.
- **Abschied:** schickt der Klub einen Freund weg (Verkauf oder Auflösung) −3, einen Bund −6. Läuft der Vertrag aus
  (auch Freigabe am Vertragsende, Vorvertrag) oder endet die Karriere, halb so viel (−1,5 / −3). Sofort, linear über
  8 Spieltage ausklingend. Kommt wie die Ereignis-Briefe nach der Mischung oben drauf (`abschiedPunkte` im Moralwert).
- **Je weiterer zählt weniger:** voll, halb, danach ein Viertel. Kein Deckel.
- Der Abschied wird nicht gebucht, sondern gelesen (Transferprotokoll, Karriereenden aus den Vertragsereignissen):
  jeder Weg zählt, jeder Abgang genau einmal. Rückholung und wer erst danach kam zählen nicht.
- **Verkaufsfenster, Einschätzung, Reiter „Verkauf“ und Auflösen-Dialog:** eine Zeile „Abschied kostet Moral: …“.
- **KI, eine Funktion für beides** (`freundschaftBremse`, weich, Hälfte bei 9 verlorenen Moralpunkten):
  Verkaufsplan (`computeCompositeSellScore`, bis knapp 10 Punkte, mit dem Halte-Faktor der Verkaufsrolle) und
  Forderung an Käufer (`angebot-preis`, bis knapp +20 % auf den Richtpreis; nicht für Gelistete, nie für Menschen
  ohne Delegation).

## Rechnung am Spielstand vom 26.12.

`scripts/rechne-freundschaft-moral.ts`, 40 Kader, Beziehungen wie in `zusammenwachsen-26-12.md`. Moral heute im Schnitt 61,7.

| Stand | Moral je Kader, Schnitt je Spieler | Spieler mit Bonus | Verkäufe, die jemanden treffen | schwerster Verkauf je Kader (Mitte / höchster) |
|---|---|---|---|---|
| Start | 0,00 (−0,18 bis 0,25) | 1 % | 1 % | 0 / 6 |
| nach 20 Spieltagen | +0,13 (−0,18 bis 0,52) | 11 % | 12 % | 3 / 9 |
| zweite Saison | +0,32 (−0,12 bis 0,78) | 25 % | 25 % | 6 / 18 |

Vertrags- und Karriereenden sind in der Rechnung nicht enthalten. Der Stand-Bonus verschiebt den Kaderschnitt also kaum; spürbar ist der einzelne Spieler (bis +2,5) und der Abschied.
