# Käufer-Einstieg (Stempel `kaeuferEinstieg`)

PM-Auftrag, 22.12.: Die KI zahlt für Ergänzungsspieler zu viel. Ein Klub soll etwa zum Richtpreis einsteigen und nur in der Verhandlung nach oben gehen; keine feste Obergrenze; Stars und Konkurrenz bleiben teuer. Nur neue Spiele; Rückweg `OLY_KAEUFER_EINSTIEG=alt`, Notbremse `alt-sofort`.

## Woher die hohen Preise kamen

Die „bis 1,7-fach“ aus der ersten Probe sind die **Grenze** des Käufers, nicht der gezahlte Preis. Zu viel gezahlt wurde über die Gebote „klar über Marktwert“ (1,2 × Marktwert, bei Ergänzungen mit niedrigem Richtpreis bis zum 3-fachen davon): mehr als die Hälfte aller Gebote.

## Was sich ändert (`lib/ai/kaeufer-einstieg.ts`, Zahlen in `EINSTIEG`)

Gilt ohne Mitbieter, nicht für Stars (Marktwert-Stufe ab 7), nicht beim Nachlegen und nicht gegen „nicht zu haben“.

- Kein Gebot „klar über Marktwert“, Eröffnung nah am Richtpreis.
- Grenze darüber weich gebremst: `k × ln(1 + Überschuss / k)`, k = 1,5 für die zwei dringendsten Ziele, sonst 0,6.
- Verlangt der Verkäufer mehr, aber noch innerhalb der Grenze, nennt er seine Forderung, statt abzubrechen (`lernGrenze`).

## Probe 22.12. (Lauf A, Winterfenster S1 und S2, beide mit Verkäufer-Wichtigkeit und Klub-Wissen)

| | vorher | nachher |
|---|---|---|
| Gezahlt je Marktwert, Ergänzung (Median S1 / S2) | 1,19 / 1,14 | 0,63 / 0,71 |
| Gezahlt je Marktwert, alle (Median S1 / S2) | 0,87 / 0,78 | 0,78 / 0,64 |
| Angenommene Klub-Angebote | 53 von 79 | 50 von 86 |
| Direktwechsel | 101 | 102 |

Probe: `scripts/probe-verkaeufer-wichtigkeit.ts --regel neu --einstieg alt|neu --wissen`. Kleine Stichprobe, Saisonwechsel-Fenster nicht gemessen.
