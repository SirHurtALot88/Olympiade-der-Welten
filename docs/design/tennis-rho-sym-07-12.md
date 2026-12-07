# Tennis: rho mit symmetrischer Aufstellung über die Schranke (07.12.)

Auftrag: Projektleitung, 07.12., Folge von `docs/design/sonden-gast-symmetrie-07-12.md`. Dort fiel Tennis mit `--gast-sortiert` (beide Seiten stellen ihre Besten, wie im echten Spiel) von 0,880 auf **0,669** in EINEM Spiel, also unter die harte Schranke 0,75.

## Ergebnis

| Größe | vorher | nachher | Werkzeug |
|---|---|---|---|
| rho je Spiel, sym (Median, 24×5) | **0,669** | **0,816** | `miss-alle-disziplinen.mjs 24 tennis --node --gast-sortiert` |
| rho je Spiel, sym (Mittel ± SE, 24×5) | 0,709 ± 0,014 | 0,831 ± 0,009 | `miss-sonden-gast-symmetrie.mjs 24 tennis` |
| rho je Spiel, sym (48×5, Kontrolle) | – | 0,823 (Mittel 0,843 ± 0,006) | `miss-sonden-gast-symmetrie.mjs 48 tennis` |
| rho Saison, sym | 0,881 | 0,916 | wie oben |
| rho je Spiel, alt (ohne Schalter) | 0,880 | 0,938 | `miss-alle-disziplinen.mjs 24 tennis --node` |
| Star auf Rang 1 / unter den ersten 2 (sym) | 48 % / 78 % | 73 % / 93 % | `miss-sonden-gast-symmetrie.mjs` |
| Paartreue ab 15 Eignungspunkten (sym) | 93,3 % | 98,6 % | dto. |
| Pp-Abweichung, Saatstamm 0 / 10000000 | 6,2 / 6,5 | **5,8 / 5,8** | `messe-arena-einfluss.mjs tennis 48 --node --saat-versatz=…` |
| Spieldauer k=6 (Wand / 60stel) | 235 s / 236 s | 235 s / 236 s | `miss-spieldauer-gebucht.mjs tennis --k=6` |
| Aufschläger gewinnt den Punkt (Testkader, 200 Spiele) | 67,2 % | 64,6 % | Scratch-Sonde (s. u.) |

Schranke 0,75 und Ziel 0,80 sind erreicht, 0,85 nicht. Matrix, Rezept, Ereigniszahl, Format und Dauer bleiben unverändert.

## Ursache

Der Messwert eines Tennisspielers (`MOTOREN.tennis.wert()` = `u.summe`) ist die **eigene Punktsumme** über die 10 Ballwechsel. Er hängt nicht vom Gegner ab. Der Abfall bei sym kommt also nicht aus der Paarung im engeren Sinn, sondern aus dem **Verhältnis von Signal zu Rauschen**. Mit sym treten auf beiden Seiten die Besten an, die Eignungsspanne im Spiel wird schmal (ΔEig 17,6 → −0,5). Das Rauschen je Spieler bleibt aber gleich groß.

Das Rauschen sitzt im binären Erfolgswurf je Ballwechsel (`bauBuehne()`, `wurf<erfolg`). Ein Erfolg bringt `basis + SPITZENMOMENT·0,35·Wagnisfaktor`, ein Fehlschlag `basis·0,55`. Beide liegen im Mittel rund 40 Punkte auseinander. Die Streuung der Rundendifferenz innerhalb eines Platzes lag bei 26,9 Punkten (Testkader), das ist mehr als der typische Stärkeunterschied. Gegenprobe: Wird der Wurf ganz durch seinen Erwartungswert ersetzt (k = 0), erreicht rho sym 0,855. Der Rest bis 1 kommt aus Formkarten, Mutatoren und Slot-Zuschlägen, die die Sonde je Spiel neu zieht.

## Änderung

1. **`BUEHNE_ART.tennis.wurfStreuung: 0.35`** (`arena-engine/40-11-tennis-art.js`).
2. **Bühnen-Bau** (`arena-engine/40-21-…`, in `setz()` direkt vor der PUBLIKUM-Zeile, nur wenn das Feld gesetzt ist):
   ```
   erw    = erfolg·(basis + SPITZENMOMENT·0,35·Wagnisfaktor) + (1−erfolg)·basis·failAbzug
   punkte = erw + wurfStreuung·(punkte − erw)
   ```
   Der ohnehin gezogene Wurf wird um den Erwartungswert dieses Durchgangs gestaucht. Die **Erwartung jedes Kanals bleibt gleich** (daher Pp unverändert bis leicht besser). Es gibt **keinen zusätzlichen `rr()`**, keine neuen Ereignisse und keine Zeitlupe. Ein Erfolg bleibt ein Erfolg (mehr Punkte), nur der Abstand zum Fehlschlag schrumpft auf 35 %. Andere Bühnen-Disziplinen tragen das Feld nicht und bleiben bitgleich (Fingerabdruck).
3. **Druckmesser** (`arena-engine/40-14-…`, reine Anzeige, Klasse A*): `TENNIS_DRUCK_SIGMA` 30 → 10. Das Modell nimmt die Streuung innerhalb eines Platzes an. Sie fällt mit dem Faktor 0,35 (26,9 → 9,4), deshalb 30·0,35 ≈ 10. Ohne diese Nachführung hätte die angezeigte Siegchance viel zu viel Unsicherheit behauptet. Folge: Plätze sind früher entschieden, es gibt weniger Matchball- und Comeback-Meldungen. Das ist ehrlich, denn der Stärkere gewinnt jetzt häufiger.
4. **Aufschlag-Zuschlag** `TENNIS_AUFSCHLAG_H = 10` bleibt. Mit der Stauchung sinkt der Punktgewinn des Aufschlägers von 67,2 % auf 64,6 % und liegt damit wieder im ATP-Band 62 bis 65 %, auf das H kalibriert war.

Gesamtdatei per `node scripts/engine-zusammensetzen.mjs` neu zusammengesetzt. Wächter: `tests/tennis-wurfstreuung.test.ts`. Er prüft, dass das Feld nur im Tennis-Rezept steht, die Formel unverändert ist, kein `rr()` hinzukommt und σ = 10 gilt.

### Raster (rho je Spiel, sym, 24×5)

| wurfStreuung | 1 (vorher) | 0,5 | 0,4 | 0,35 | 0,3 | 0,25 | 0 |
|---|---|---|---|---|---|---|---|
| rho Median | 0,669 | 0,800 | 0,809 | **0,816** | 0,827 | 0,840 | 0,855 |
| Star 1 | 48 % | 63 % | 68 % | 73 % | 73 % | – | – |
| Paartreue | 93,3 % | 97,9 % | 98,4 % | 98,6 % | 99,0 % | – | – |

0,35 ist ein Kompromiss. Es liegt sicher über 0,80 (auch bei 48×5), und im Ballwechsel bleibt genug Zufall für Breaks und Spannung. Wer 0,85 will, müsste auf etwa 0,1 gehen. Dann wäre der Ballwechsel praktisch deterministisch, und das ist nicht empfohlen.

## Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` gegen das alte Soll: **nur Tennis-Zeilen** weichen ab, alle anderen 19 Disziplinen sind gleich. Soll neu geschrieben (`--soll-schreiben`).

- GESAMT `7149de1b9551` → `406330f229c1`
- EIN-MASS-ALT `452d4b4e64e0` → `e872b6c70a34`
- WERTUNGSMODUS-ANDERS `822925fd3535` → `db2a3034c33f`
- DAUER-ALT `b387ed1c799b` → `32ccd37aeb67`
- Zeilen (18): `spiele tennis` 1/7/42, `spieleBuehneDuell tennis` 1/7/42, `spieleBuehneDuell tennis/alt` 1/7/42, `tennis/modus-anders` 1/7/42, `spiele tennis/dauer-alt` 1/7/42, `spieleBuehneDuell tennis/dauer-alt` 1/7/42

## Hinweise für die Projektleitung

- Der rho-Wächter `pruefe-rangtreue-schranke.mjs` misst weiter ohne `--gast-sortiert`. Tennis steigt dort von der Basislinie 0,813 auf 0,938 und besteht damit. Die Basislinie in `data/generated/rangtreue-basislinie.json` ist unverändert. Mit der Umstellung der Sonden auf sym sollte sie insgesamt neu gezogen werden.
- `docs/design/stand-aller-disziplinen.md` ist nicht angefasst. Der neue Tennis-Stand steht hier.
- Die Scratch-Sonde für Aufschlagquote und Streuung je Platz lag im Scratchpad und ist nicht im Repo. Sie hängt an `buehneInhaltSonde` zusätzlich `runden[].punkte/punktGewinner/aufschlag` an, über eine Wegwerf-Kopie der Engine.
