# I-Spy: gemeinsame Rätsel (Regel `ispyGemeinsam`, 27.12., noch nicht scharf)

Chris am 27.12.: „Weil bisher hast du es immer so, dass es aufgeteilt ist und du hast eine gelbe und eine blaue, aber das ist gar
nicht so. Ich will jedes Asset quasi so, dass es das nicht einfach dupliziert gibt, sondern jeder kann an jedes Asset. Und so
entsteht ja die Interaktion zwischen den Leuten.“ Dazu: zu zweit an einem Ding forschen, abbrechen, ein anderer (auch der Gegner)
macht die halbfertige Truhe fertig.

## Was die Rechnung tut (Paket I1, ohne neues Bild; Punkteregel Fassung 2)

**Was du erarbeitet hast, bleibt deins.**

- Ein Raum je Halle für beide Teams, 6 / 8 / 10 / 12 Rätsel nach Kadergröße. An einem Rätsel arbeitet nur ein Team.
- Der Balken gehört dem Rätsel. Wer geht, lässt ihn liegen, der Nächste (auch der Gegner) macht weiter.
- 85 % des Werts stecken in der Arbeit, 15 % im Öffnen. Wer öffnet, nimmt von fremder Vorarbeit nichts weg.
  Bis Hallenende liegengeblieben: 90 % des Guthabens. Überschüssiges Tempo zählt fürs nächste Öffnen.
- Fehlversuch: Balken auf 70 %, Guthaben mal 0,9. Die schon bezahlte Strecke (`t.marke`) zahlt nicht noch einmal. Nach zwei
  Fehlversuchen am selben Rätsel gibt man auf.
- Zu zweit nur am Tresor, und nur, wenn dem Zweiten wenig Besseres bleibt (Lust 0,15). Der Zweite bringt 60 % Tempo.
- Dranbleiben bringt einen kleinen Bonus (0,25). Nach dem Öffnen kommt im nächsten Zug das nächste Rätsel.
- Abspieltempo: Zeitfaktor 2,15 statt 3 (ein Zug etwa 4 s bei sechs gegen sechs). Nur Anzeige, die Figuren laufen schneller.
- Werte `ISPY_GEMEINSAM` in `arena-engine/40-17`, Ablauf `arena-engine/42-02`. Sonde `ispyGemeinsamStand()` (Klaus, zu zweit, …).

**Anschlussstellen für Stören, Beschützen, Prügeln (I3 bis I5):** `ispyEingriffWaehle` (je Spieler vor der Rätselwahl) und
`ispyEingriffAnwenden` (nach allen Wahlen, vor dem Fortschritt). Beide tun heute nichts. Das bisherige Schubsen am Doppelmöbel
gibt es unter dieser Regel nicht, weil nie beide Teams am selben Rätsel stehen.

## Stempel und Rückweg

`seasonState.ispyGemeinsam` (`lib/resolve/ispy-gemeinsam.ts`), nur neue Spiele, Umschlag `formatByDisciplineId.ispyGemeinsam =
"an"`. **Vorgabe `alt`**: scharf erst mit `OLY_ISPY_GEMEINSAM=neu`. Rückweg `=alt`, Notbremse `=aus-sofort`. Gilt nur zusammen mit
`ispyRuhe`. PP: Faktor `i-spy-gemeinsam` in `data/generated/dauer-wert-faktor.json` (nach I2/I3 neu ziehen).

## Kleine Probe (27.12., Node-Motor, Kaderfamilie `kaderfamilie-live-save.json`, n=48, zwei Saatströme)

| Fassung 2 | rho in einem Spiel | rho Saison |
|---|---|---|
| sechs gegen sechs, ruhig (heute) | 0,772 / 0,770 | 0,881 / 0,881 |
| sechs gegen sechs, gemeinsam | **0,761 / 0,7497** | 0,860 / 0,860 |
| drei gegen drei, ruhig | 0,761 / 0,730 | 0,771 / 0,771 |
| drei gegen drei, gemeinsam | 0,693 / 0,709 | 0,943 / 0,943 |

Schranke 0,75 (sechs gegen sechs): im ersten Saatstrom erreicht, im zweiten um 0,0003 verfehlt. **Keine Reserve** für das Stören
(I3). Drei gegen drei liegt klar darunter.

| je Spiel, sechs gegen sechs | ruhig | gemeinsam |
|---|---|---|
| klar besseres Team gewinnt (512 Spiele, Stärkeabstand ab 10 %) | 93 % | 94 % |
| Klaus (erwartet 5 bis 6) | | 3,7 |
| Rätsel zu zweit (erwartet rund 6) | | 6,7 |
| Zuschauzeit im Motor (höchstens 150 s) | 189 s | 138 s |
| Pp-Abweichung (n=24, ein Saatstrom, höchstens 25) | 11,6 | 17,2 |

**Fassung 1** (60/40, Dieb nimmt die Hälfte) fiel mit 0,70 durch: zu wenige freie Rätsel, fremde Arbeit für den Dieb, halbierter
Balken beim Fehlversuch.
