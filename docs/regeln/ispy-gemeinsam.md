# I-Spy: gemeinsame Rätsel (Regel `ispyGemeinsam`, 27.12., noch nicht scharf)

Chris am 27.12.: „Weil bisher hast du es immer so, dass es aufgeteilt ist und du hast eine gelbe und eine blaue, aber das ist gar
nicht so. Ich will jedes Asset quasi so, dass es das nicht einfach dupliziert gibt, sondern jeder kann an jedes Asset. Und so
entsteht ja die Interaktion zwischen den Leuten.“ Dazu: zu zweit an einem Ding forschen, abbrechen, ein anderer (auch der Gegner)
macht die halbfertige Truhe fertig.

## Was die Rechnung tut (Paket I1, ohne neues Bild; Punkteregel Fassung 2)

**Was du erarbeitet hast, bleibt deins.**

- Ein Raum je Halle für beide Teams, 6 / 8 / 10 / 12 Rätsel nach Kadergröße. An einem Rätsel arbeitet nur ein Team.
- Der Balken gehört dem Rätsel. Wer geht, lässt ihn liegen, der Nächste (auch der Gegner) macht weiter.
- 90 % des Werts stecken in der Arbeit, 10 % im Öffnen. Wer öffnet, nimmt von fremder Vorarbeit nichts weg.
  Bis Hallenende liegengeblieben: 90 % des Guthabens. Überschüssiges Tempo zählt fürs nächste Öffnen.
- **Fehlversuch kostet Zeit, kein Guthaben:** der Balken fällt auf 70 %. Die schon bezahlte Strecke (`t.marke`) zahlt nicht
  noch einmal. Nach zwei Fehlversuchen am selben Rätsel gibt man auf.
- Zu zweit nur am Tresor, und nur, wenn dem Zweiten wenig Besseres bleibt (Lust 0,15). Der Zweite bringt 60 % Tempo.
- Dranbleiben bringt einen kleinen Bonus (0,25). Nach dem Öffnen kommt im nächsten Zug das nächste Rätsel.
- Abspieltempo: Zeitfaktor 2,15 statt 3 (ein Zug etwa 4 s bei sechs gegen sechs). Nur Anzeige, die Figuren laufen schneller.
- Werte `ISPY_GEMEINSAM` in `arena-engine/40-17`, Ablauf `arena-engine/42-02`. Sonde `ispyGemeinsamStand()` (Klaus, zu zweit, …).

**Anschlussstellen für Stören, Beschützen, Prügeln (I3 bis I5):** `ispyEingriffWaehle` (je Spieler vor der Rätselwahl) und
`ispyEingriffAnwenden` (nach allen Wahlen, vor dem Fortschritt). Gefüllt mit dem Dirty-Sport-Baustein (`arena-engine/42-03`, `docs/regeln/dirty-sport.md`, Abschnitt I-Spy); ohne die Regel
`dirtySport` tun beide nichts. Das bisherige Schubsen am Doppelmöbel
gibt es unter dieser Regel nicht, weil nie beide Teams am selben Rätsel stehen.

## Stempel und Rückweg

`seasonState.ispyGemeinsam` (`lib/resolve/ispy-gemeinsam.ts`), nur neue Spiele, Umschlag `formatByDisciplineId.ispyGemeinsam =
"an"`. **Vorgabe `alt`**: scharf erst mit `OLY_ISPY_GEMEINSAM=neu`. Rückweg `=alt`, Notbremse `=aus-sofort`. Gilt nur zusammen mit
`ispyRuhe`. PP: Faktor `i-spy-gemeinsam` in `data/generated/dauer-wert-faktor.json` (nach I2/I3 neu ziehen).

## Kleine Probe (27.12., Node-Motor, Kaderfamilie `kaderfamilie-live-save.json`, n=48, vier Saatströme)

Saatströme 1337, 5000000, 770001, 5550001. Mittel der vier in Klammern.

| rho in einem Spiel | ruhig (heute) | gemeinsam |
|---|---|---|
| sechs gegen sechs | 0,772 / 0,770 / 0,786 / 0,779 (0,777) | **0,753 / 0,762 / 0,763 / 0,765 (0,761)** |
| drei gegen drei | 0,761 / 0,730 / 0,746 / 0,733 (0,743) | 0,756 / 0,742 / 0,759 / 0,733 (0,748) |

Schranke 0,75 (sechs gegen sechs): in allen vier Strömen erreicht, aber **knapp** (Reserve rund 0,01 für das Stören, I3).
Drei gegen drei liegt im Mittel auf Höhe der ruhigen Fassung, in zwei Strömen unter 0,75.

| je Spiel, sechs gegen sechs | ruhig | gemeinsam |
|---|---|---|
| klar besseres Team gewinnt (512 Spiele, Stärkeabstand ab 10 %) | 93 % | 95 % |
| Klaus | | 6,1 |
| Rätsel zu zweit | | 8,3 |
| Fehlversuche | | 18 |
| Zuschauzeit im Motor (höchstens 150 s) | 189 s | 138 s |
| Pp-Abweichung (n=24, ein Saatstrom, höchstens 25) | 11,6 | 16,7 |

Vorstufen: Fassung 1 (60/40, Dieb nimmt die Hälfte) lag bei 0,70, Fassung 2 mit 85/15 und Guthabenverlust beim Fehlversuch bei
0,750 bis 0,761.
