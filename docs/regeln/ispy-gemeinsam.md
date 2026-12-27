# I-Spy: gemeinsame Rätsel (Regel `ispyGemeinsam`, 27.12., noch nicht scharf)

Chris am 27.12.: „Weil bisher hast du es immer so, dass es aufgeteilt ist und du hast eine gelbe und eine blaue, aber das ist gar
nicht so. Ich will jedes Asset quasi so, dass es das nicht einfach dupliziert gibt, sondern jeder kann an jedes Asset. Und so
entsteht ja die Interaktion zwischen den Leuten.“ Dazu: zu zweit an einem Ding forschen, abbrechen, ein anderer (auch der Gegner)
macht die halbfertige Truhe fertig.

## Was die Rechnung tut (Paket I1, ohne neues Bild; Fassung 3, „Tüftel-Fassung“)

Chris nach dem Film (27.12.): es passiert zu viel gleichzeitig; Fragezeichen heißt „gerade langsamer“, Ausrufezeichen „gerade
schneller“; auf ein Fragezeichen kommen Verbündete helfen. **Was du erarbeitet hast, bleibt deins.**

- Ein Raum je Halle für beide Teams: **8 Rätsel** bei fünf und sechs je Seite, darunter wie bisher. An einem Rätsel arbeitet nur
  ein Team. Der Balken gehört dem Rätsel; wer geht, lässt ihn liegen.
- Doppelte Größe (Aufwand 4 / 6,4 / 10) und doppelter Wert (20 / 50 / 90).
- 92 % des Werts stecken in der Arbeit, 8 % im Öffnen. Von fremder Vorarbeit nimmt man nichts weg; bis Hallenende
  liegengeblieben zählt voll. Überschüssiges Tempo zählt fürs nächste Öffnen.
- Fehlversuch kostet Zeit, kein Guthaben: Balken auf 85 %, die bezahlte Strecke (`t.marke`) zahlt nicht noch einmal. Nach zwei
  Fehlversuchen am selben Rätsel gibt man auf.
- Zu zweit an jedem Rätsel, der Zweite bringt 80 % Tempo (Lust 0,2). Lauerer reizen angefangene Gegner-Rätsel (1,0),
  Dranbleiben 0,1.
- **Zeichen statt Tempo-Würfel:** Ausrufezeichen (Faktor 1,6, Chance 10 % + 1,4 × (Können − 57) / 100), Fragezeichen (0,6,
  Chance 10 % − …), sonst normal. Hält zwei Züge, endet mit dem Rätselwechsel.
- **Hilferuf:** Fragezeichen des Führenden hebt den Wert fürs Helfen (× 1 + 3 × (Teamgeist − 20) / 60 × Nähe). Arbeitet ein
  Zweiter mit, löst sich der Knoten: zwei Züge normal.
- Runden-Zeile (auch beim Helfer): `zeichen: "frage"|"ruf"`, `kommtWegen` (Name, Helfer), `geloest` (Name des Helfers, beim
  Führenden). Für Anzeige und Stören: `ispyZeichenVon(u,t,tick)`, `ispyPunkte(stufe)`; wer `verdraengt` ist, hält seinen
  Platz nicht.
- Abspieltempo: Zeitfaktor 2,67 (ein Zug etwa 5 s bei sechs gegen sechs). Nur Anzeige.
- Werte `ISPY_GEMEINSAM` in `arena-engine/40-17`, Ablauf `arena-engine/42-02`. Sonde `ispyGemeinsamStand()`.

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

| rho in einem Spiel | ruhig | gemeinsam |
|---|---|---|
| sechs gegen sechs | 0,772 / 0,770 / 0,786 / 0,779 (0,777) | **0,781 / 0,772 / 0,780 / 0,783 (0,779)** |
| fünf gegen fünf | 0,812 / 0,819 / 0,815 / 0,826 (0,818) | 0,823 / 0,799 / 0,813 / 0,809 (0,811) |
| drei gegen drei | 0,761 / 0,730 / 0,746 / 0,733 (0,743) | 0,747 / 0,741 / 0,744 / 0,775 (0,752) |

Schranke 0,75 (sechs gegen sechs): in allen vier Strömen erreicht. Drei gegen drei liegt wie ruhig um 0,75.

| je Spiel, sechs gegen sechs | ruhig | gemeinsam |
|---|---|---|
| klar besseres Team gewinnt (512 Spiele, Stärkeabstand ab 10 %) | 93 % | 93 % |
| geöffnete Rätsel / Klaus / Fehlversuche | | 40 / 4,5 / 8 |
| Fragezeichen / Ausrufezeichen / davon gelöst | | 36 / 27 / 12 |
| Zuschauzeit im Motor (höchstens 175 s) | 189 s | 169 s |
| Pp-Abweichung (n=24, ein Saatstrom, höchstens 25) | 11,6 | 14,9 |

Frühere Fassungen: 1 (60/40, Dieb nimmt die Hälfte) 0,70; 2 (90/10, 12 Rätsel, Tempo-Würfel) 0,761.
