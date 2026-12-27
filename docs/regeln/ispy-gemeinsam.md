# I-Spy: gemeinsame Rätsel (Regel `ispyGemeinsam`, 27.12., noch nicht scharf)

Chris am 27.12.: „Weil bisher hast du es immer so, dass es aufgeteilt ist und du hast eine gelbe und eine blaue, aber das ist gar
nicht so. Ich will jedes Asset quasi so, dass es das nicht einfach dupliziert gibt, sondern jeder kann an jedes Asset. Und so
entsteht ja die Interaktion zwischen den Leuten.“ Dazu: zu zweit an einem Ding forschen, abbrechen, ein anderer (auch der Gegner)
macht die halbfertige Truhe fertig.

## Was die Rechnung tut (Paket I1, ohne neues Bild)

- Ein Raum je Halle für beide Teams, 6 / 8 / 10 / 12 Rätsel nach Kadergröße. An einem Rätsel arbeitet nur ein Team, höchstens zu
  zweit (der Zweite mit 60 % Tempo).
- Der Balken gehört dem Rätsel. Wer geht, lässt ihn liegen.
- 60 % des Werts stecken in der Arbeit, 40 % im Öffnen. Öffnet der Gegner, bleibt dem Vorarbeiter die Hälfte, die andere nimmt der
  Öffner mit. Bis Hallenende liegengeblieben: die Hälfte.
- Fehlversuch: Balken auf die Hälfte, die Anteile schrumpfen mit. Nach zwei Fehlversuchen am selben Rätsel gibt man auf.
- Ein gelöstes Rätsel bleibt zwei Züge offen stehen.
- Werte `ISPY_GEMEINSAM` in `arena-engine/40-17`, Ablauf `arena-engine/42-02`. Sonde `ispyGemeinsamStand()` (Klaus, zu zweit, …).

**Anschlussstellen für Stören, Beschützen, Prügeln (I3 bis I5):** `ispyEingriffWaehle` (je Spieler vor der Rätselwahl) und
`ispyEingriffAnwenden` (nach allen Wahlen, vor dem Fortschritt). Beide tun heute nichts. Das bisherige Schubsen am Doppelmöbel
gibt es unter dieser Regel nicht, weil nie beide Teams am selben Rätsel stehen.

## Stempel und Rückweg

`seasonState.ispyGemeinsam` (`lib/resolve/ispy-gemeinsam.ts`), nur neue Spiele, Umschlag `formatByDisciplineId.ispyGemeinsam =
"an"`. **Vorgabe `alt`**: scharf erst mit `OLY_ISPY_GEMEINSAM=neu`. Rückweg `=alt`, Notbremse `=aus-sofort`. Gilt nur zusammen mit
`ispyRuhe`. PP: Faktor `i-spy-gemeinsam` in `data/generated/dauer-wert-faktor.json` (nach I2/I3 neu ziehen).

## Kleine Probe (27.12., Node-Motor, Kaderfamilie `kaderfamilie-live-save.json`, n=48, zwei Saatströme)

| | rho in einem Spiel | rho Saison |
|---|---|---|
| ruhig (heute) | 0,772 / 0,770 | 0,881 / 0,881 |
| gemeinsam, Konzeptwerte | 0,702 / 0,675 | 0,783 / 0,790 |
| Arbeit 70 %, Dieb ein Viertel | 0,710 / 0,709 | 0,790 / 0,776 |
| dazu zu zweit nur am Tresor | 0,704 / 0,727 | 0,755 / 0,769 |
| dazu Tempo-Überschuss gutgeschrieben (`tempoRest:1`, nicht im Konzept) | 0,724 / 0,741 | 0,776 / 0,769 |

**Die Schranke 0,75 wird nicht erreicht.** Auch die Saison-Zahl fällt, die Regel verschiebt also, wer punktet, und streut nicht nur
mehr. Stellschraube „Schubser kostet einen halben Zug“ gibt es erst mit dem Stören; „der Bessere kommt zuerst an“ ist schon drin.

| je Spiel, sechs gegen sechs (Konzeptwerte) | ruhig | gemeinsam |
|---|---|---|
| klar besseres Team gewinnt (512 Spiele, Stärkeabstand ab 10 %) | 93 % | 90 % |
| Klaus (Ziel 3 bis 5) | | 1,6 |
| Rätsel zu zweit (Ziel 4 bis 6) | | 66 (nur am Tresor: 11) |
| Zuschauzeit im Motor | 189 s | 189 s |
| Pp-Abweichung (n=24, ein Saatstrom) | 11,6 | 21,5 |
