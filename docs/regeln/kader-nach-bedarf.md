# Kader nach Bedarf (Stempel `kaderNachBedarf`)

Chris, 22.12.: „Nachwuchs sind ja die in Rente gehen und dann quasi respawnen. Einen Nachwuchs mit neuen Figuren oder so gibt es nicht. Und deswegen bleiben sie ja immer 2984 zu jedem Zeitpunkt.“

Die freien Spieler ab Saison 2 werden deshalb über die Kadergrößen gelöst. Ziel: 150 bis 250 frei nach dem Wechselfenster, Aurelien und Solmara Liga 1 bei 16 und mehr, überall mindestens 12, die anderen Auslandsligen 12 bis 13.

## Ursache

Auslandsklubs nahmen Ersetzte und gute Freie bis zum Höchstkader 18 auf, auch ohne Bedarf. Nach dem zweiten Saisonende war kein Spieler mehr frei.

## Regel

Nur neue Spiele. Rückweg `OLY_KADER_NACH_BEDARF=alt`, Notbremse `=alt-sofort`.

- Chris, 22.12.: „alle Teams dürfen 16 Spieler haben plus 2 junge Nachwuchsspieler, also insgesamt 18. Jedes Team, egal welche Liga und egal in welchem Land.“ Die Zielkader sind Richtwerte, nirgends eine Obergrenze.
- Ersetzte und gute Freie nimmt ein Klub unter seinem Zielkader ohne Weiteres dazu, darüber bis 18 nur bei echtem Bedarf: der Neue wäre bei ihm Stammspieler (`nimmtDazu`). Sonst gehen sie in den Pool.
- Gekaufte Spieler sind davon ausgenommen. Chris, 22.12.: „man kann 18 spieler haben? sie können doch auch einfach nur kaufen? oder was spricht dagegen? wenn es gegen das budget geht ok aber sie können auch so viele haben“. Ein Klub kauft bis zum Höchstkader 18 dazu, solange Geld und Gehalt reichen; den Schwächsten gibt er nur ab, wenn der Kader voll ist oder der Kauf sonst nicht bezahlbar wäre (`bereiteKaeufer`). Die Zahlen unten stammen von vor dieser Änderung.
- Randspieler über dem Zielkader werden beim Auslaufen nicht verlängert.
- Zielkader Aurelien und Solmara Liga 2: 13 statt 14,5. Liga 1 bleibt 16,5, Brumeval und Vesperia 12,5 bis 13. Höchstkader bleibt 18.

## Rechnung (22.12., echter Startdraft mit 40 Teams, dann nur Auslands-Saisonwechsel, kein Saisonlauf)

| | Start | nach Saison 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| frei, vorher | 180 | 133 | 0 | 23 | 52 | 47 |
| frei, neu | 215 | 219 | 209 | 210 | 211 | 210 |

Neu je Liga (Ø, Liga 1 / Liga 2): Aurelien 16,4 / 13,0, Solmara 16,5 / 13,0, Brumeval 12,5 / 12,4, Vesperia 12,5 / 13,0, unsere 14,7 / 14,7. Kein Klub unter 12 oder im Minus. Stärke Liga 1 zu uns nach Saison 2: Aurelien 1,71 (vorher 1,73), Solmara 1,39 (1,37), Brumeval 0,84 (0,82), Vesperia 0,78 (0,72).

## Grenzen

Unsere 40 Teams stehen in der Rechnung still (zusammen 588). Wachsen sie um je einen Spieler, sind 40 weniger frei. Karriereenden und Käufe durch unsere Teams sind nicht gerechnet.
