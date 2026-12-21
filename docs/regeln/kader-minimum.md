# Mindestkader +1 (Chris, 21.12.)

„Hebt das Minimum von allen unseren 40 Teams noch mal um 1 an, dann ist es bei niemandem niedriger als 11.“ Battle-Spiele hatten Pflichtkader 10 (8 + 2 durch `kaderRegel plus2`); neue Spiele haben jetzt **11**. Maximum (16), Opt-Verschiebung (+2) und Startkasse (+40 C) bleiben.

## Wie
- Stempelfeld `seasonState.kaderRegel.minExtra` (1 oder fehlt = 0). Nur neue Battle-Spiele tragen es (`kaderRegelFuerNeuesSpiel`); laufende Spielstände behalten ihre Zahl, der Saisonwechsel gibt es nur weiter, wo es schon steht (`kaderRegelFuerNeueSaison`).
- Eine Abfrage: `kaderMinExtraFuer(gameState)`, daraus `kaderMinPlusFuer` (= plus + Zusatz) für jede Rechnung `8 + plus` auf ein Minimum. Es wirkt auf Pflichtkader des Vorstands (`pflichtKaderFuer`, Kaufsperre fällt bis dahin), Liga-Draft-Minimum, Team-Minimum der Identitäten (Boden `8 + plus + 1`, höheres Tabellen-Minimum bleibt, kein Stapeln), KI-Kaderplan, Käufer-Verfügbarkeit, Angebots-Preis, GM-Opt-Klammer.
- Abgeleitete Kopie `kaderMinExtra` an Team und Identität (wie `kaderPlus`), gesetzt von `withNormalizedTeamIdentityOverrides`.
- Rückweg `OLY_KADER_MIN=alt` (neue Spiele und neue Saisons ohne Zusatz), Notbremse `OLY_KADER_MIN=aus-sofort` (jeder Rechenweg sofort ohne). Nur Server.

## Messung (40 Teams, Battle, Startdraft, ein Lauf)
Pflichtkader 11, Draft-Minimum 11; kein Team unter 11, Kader Ø 13,8 (vorher 13,8), 2 Teams bei 11 (vorher 8), keine negative Kasse (kleinste Restkasse 0,3 C).
