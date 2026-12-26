# Passung: wer mit wem kann (26.12., Paket M2 der Spur Menschen)

Reine Rechnung in `lib/beziehungen/passung.ts`, noch nirgends angeschlossen: nichts wird angezeigt, gespeichert oder gebucht, die Wertung ist unberührt. Grundlage ist das Konzept „Freundschaften und Streit im Team“ (23.12., https://claude.ai/artifact/9ZKvGFjJrmRFg5gw7ShL5B). Angeschlossen wird sie mit dem Zusammenwachsen (M3).

## Regel

Jeder Grund zählt einen Punkt. Ab +2 „passt“, ab −2 „reibt sich“, dazwischen „neutral“. A zu B ist dasselbe wie B zu A.

| Verbindet (+1) | Trennt (−1) |
|---|---|
| ticken ähnlich (Abstand der neun Charakterwerte höchstens 13,5) | ticken ganz anders (Abstand ab 18) |
| beide teamdienlich (Teamgeist ab 63) | zwei Hitzköpfe (beide Aggressivität ab 63) |
| einer führt, der andere folgt gern (Führung ab 63 und bis 37) | zwei wollen ins Rampenlicht (beide Rampenlicht ab 63, dazu Ehrgeiz oder Führung ab 63) |
| gleiches Volk, oder Völker halten zusammen | Völker mögen sich nicht |
| | fair gegen dreckig (Fairness ab 63 gegen bis 37) |
| | Gesinnung gut gegen böse |

- Aus dem Volk kommt höchstens ein Punkt; Tabelle in `data/source/voelker-verhaeltnis.json`.
- Wesenszüge wirken über die neun Charakterwerte, keine eigene Zeile.
- Die Gründe nennen nie Zahlen.

## Die Lore-Geschichte bestimmt das Urteil

Chris am 26.12.: „die 2 hassen sich“ (Shadowhunter und The Dark Lady standen auf „neutral“, die Feindschaft nur als Klammer). Umsetzung, die Regel für alle Paare hat der Koordinator vorgeschlagen:

| Geschichte (je Richtung eine Stufe, eine kann fehlen) | Urteil |
|---|---|
| Erzfeindschaft auf einer Seite, oder Rivalität ohne Freundschaft dagegen | reibt sich |
| Freundschaft oder Bund ohne Reibung oder Rivalität dagegen | passt |
| einer mag, der andere reibt sich oder rivalisiert | neutral |
| nur Bekanntschaft | nie „reibt sich“ |
| nur Reibung | nie „passt“ |

Das Wesen kann das Urteil nur abschwächen: die Punkte werden auf die Grenzen der Geschichte begrenzt. Ein Volk-Punkt gegen die Geschichte entfällt. Die Geschichte steht als Satz dabei.

Alle 3.729 Lore-Paare durchgesehen (26.12.): 631 reiben sich, 1.955 passen ohne Gegenseite und 59 waren mit Freundschaft gegen Rivalität gemischt; dazu kamen die einseitigen Fälle mit bloßer Reibung (z. B. „Rechte Hand mit Thronblick“), die jetzt ebenfalls neutral sind.

## Abweichungen vom Konzept

- Gleiche Heimat und gleiche Gilde (samt Gilden-Tabelle) fehlen: es gibt sie nicht als Feld am Spieler. Sie kommen mit F10.
- Abstand-Drittel: das Konzept schätzte 13 und 17. Gemessen an den 4.268 Paaren innerhalb der 40 Kader (Abbild vom 26.12.) sind es 13,4 und 18,1; gebaut ist 13,5 und 18. Von den Beispielen des Konzepts ändert sich nur die Begründung bei Amber und Greybeard (Abstand 17,2, also ohne „ticken ganz anders“), das Urteil „neutral“ bleibt.
- Die Haltungen (Verzeihen, Skrupel, Fell) aus F1 sind nicht Teil von M2.

## Verteilung am Spielstand (26.12., 40 Kader, 4.268 Paare)

passt 461 (11 %), neutral 3.228 (76 %), reibt sich 579 (14 %). Je Kader: 2 bis 43 passende, 0 bis 40 reibende Paare.

Häufigste Gründe: ticken ganz anders 1.470, ticken ähnlich 1.455, gleiches Volk 1.182, zwei Hitzköpfe 580, gut gegen böse 548, fair gegen dreckig 448, beide teamdienlich 326, Völker mögen sich nicht 151, Rampenlicht 127, führt und folgt 60, Völker halten zusammen 51.

„Gut gegen böse“ und „fair gegen dreckig“ meinen oft dasselbe (die Gesinnung hebt oder senkt die Fairness): 164 Paare haben beides, 48 davon reiben sich nur deshalb.
