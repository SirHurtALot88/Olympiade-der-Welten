# Gehalts-Poker (Stempel `gehaltsPoker`, Schalter `OLY_GEHALTS_POKER`, Stand 02.01.)

**Nur neue Spiele.** Rückweg `OLY_GEHALTS_POKER=alt`.

## Chris, 02.01.

Ja zum Konzept, mit der Änderung: auch loyale Spieler dürfen pokern, nur viel seltener.

## Regel

| Teil | Was gilt |
|---|---|
| Wer pokert | je Spieler und Saison fest; Chance nach Charakter: Söldner 32 %, Titeljäger 28 %, Weltenbummler 15 %, Profi 6 %, Treue Seele 1,5 %; Ehrgeiz ab 65 und Ego je +6 % (nicht bei Treuen); erst ab Marktwert 5; nicht im Draft |
| Forderung | Wert (was er ohne Poker verlangte) mal Aufschlag: junges Talent 18 bis 34 %, Star (MW ab 45) 12 bis 24 %, sonst 8 bis 18 %, Treue 6 bis 12 % |
| 1 Saison | unterschreibt er zum Wert, ohne Mindestlaufzeit |
| Nachlass | kein Gehaltsnachlass, kein Treue- oder Stimmungs-Rabatt |
| Bluff | etwa jeder Dritte (nie Treue) schlägt schon knapp über Wert ein; wird nirgends angezeigt |
| KI | ab 15 % über Wert steigt sie aus (2 Saisons und mehr), auch beim vorzeitigen Verlängern |
| Nach dem Ausstieg | ein reicher Klub (oberes Viertel der Kassen) zahlt seinen Aufschlag, jeder andere 90 % seines Werts |

Nur Verlängerungen und der Markt nach dem Ausstieg; Käufe sonst und der Draft bleiben wie bisher.

Rechnung `lib/contracts/gehalts-poker.ts`, angewendet in `contract-negotiation-preview.ts` (dieselbe Gehaltsrechnung, kein zweiter Weg).

## Gemessen (Abbild aus `live-save`, 669 Kaderspieler, 5 Saison-Würfe, kein Saisonlauf)

18 % pokern je Saison (Söldner 37 %, Treue 1,5 %); bei 6 % aller Spieler-Saisons läge die Forderung über der KI-Grenze.

Ungemessen: Ligasumme der Gehälter, Wirkung auf KI-Kader über mehrere Saisons. Alle Zahlen sind Vorschläge.
