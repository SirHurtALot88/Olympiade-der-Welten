# Tennis: rho mit symmetrischer Aufstellung über die Schranke (07.12.)

Auftrag: Projektleitung, 07.12., Folge von `docs/design/sonden-gast-symmetrie-07-12.md`. Dort fiel Tennis mit `--gast-sortiert` (beide Seiten stellen ihre Besten, wie im echten Spiel) von 0,880 auf **0,669** in EINEM Spiel, also unter die harte Schranke 0,75.

Zweite Runde (07.12., nach unabhängigem Review „mergebar mit Auflagen“): Stauchung an den Stempel `dauerRegel=neu2` gehängt (Muster I-Spy, `ispyKnackSetzen()`), `wurfStreuung` von 0,35 auf **0,5** gelockert (größter Wert mit rho sym ≥ 0,80), eigener PP-Faktor `tennis-neu2`.

## Ergebnis (wurfStreuung 0,5, nur unter neu2)

| Größe | Basis (ohne Stauchung) | 0,35 (erste Runde) | **0,5 (jetzt)** | Werkzeug |
|---|---|---|---|---|
| rho je Spiel, sym (Median, 24×5) | 0,669 | 0,816 | **0,800** (0,80022) | `miss-alle-disziplinen.mjs 24 tennis --node --gast-sortiert` |
| rho je Spiel, sym (48×5) | – | 0,823 | **0,812** | dto. mit 48 |
| rho je Spiel, sym, Formkarten echt (24×5) | – | – | **0,838** | dto. mit `OLY_FORM_MODUS=echt` |
| rho je Spiel, alt (ohne `--gast-sortiert`) | 0,880 | 0,938 | 0,931 | `miss-alle-disziplinen.mjs 24 tennis --node` |
| Star auf Rang 1 / unter den ersten 2 (sym, 24) | 48 % / 78 % | 73 % / 93 % | **63 % / 90 %** | `miss-sonden-gast-symmetrie.mjs 24 tennis` |
| Paartreue ab 15 Eignungspunkten (sym, 24) | 93,3 % | 98,6 % | **97,9 %** | dto. (48: 98,3 %) |
| Pp-Abweichung, Saatstamm 0 / 10000000 | 6,2 / 6,5 | 5,8 / 5,8 | **5,9 / 5,8** (echt: 5,5 / 5,4) | `messe-arena-einfluss.mjs tennis 48 --node [--saat-versatz=10000000]` |
| Spieldauer k=6 (Wand / 60stel) | 235 s / 236 s | 235 s / 236 s | **235 s / 236 s** | `miss-spieldauer-gebucht.mjs tennis --k=6` |
| Außenseitersiege je Einzel-Rubber (sym, 48×5) | 29,0 % | 23,4 % | **24,5 %** | Scratch-Sonde (s. u.) |
| Comebacks je Einzel-Rubber (Sieger lag zur Hälfte hinten) | 17,6 % | 8,6 % | **10,8 %** | dto. |
| knappe Rubber (Abstand < 5 %) | 20,6 % | 28,2 % | 26,5 % | dto. |

Schranke 0,75 und Ziel 0,80 sind erreicht (0,5 liegt genau an der Zielmarke, mit 48 Spielen und mit echten Formkarten klar darüber), 0,85 nicht. Matrix, Rezept, Ereigniszahl, Format und Dauer bleiben unverändert.

### Raster (rho je Spiel, sym, Median; 24×5 / 48×5)

| wurfStreuung | 1 (Basis) | 0,6 | 0,55 | 0,52 | **0,5** | 0,45 | 0,4 | 0,35 | 0,3 | 0 |
|---|---|---|---|---|---|---|---|---|---|---|
| 24×5 | 0,669 | 0,770 | 0,785 | 0,796 | **0,800** | 0,810 | 0,809 | 0,816 | 0,827 | 0,855 |
| 48×5 | – | 0,790 | 0,799 | – | **0,812** | 0,818 | 0,819 | 0,823 | – | – |

Gewählt ist der größte Wert, bei dem der Median (24×5) noch ≥ 0,80 liegt: 0,5. Gegenüber 0,35 bleibt mehr Zufall im Ballwechsel (Comebacks 8,6 → 10,8 %, Außenseiter 23,4 → 24,5 %). Die Spannung der Basis (29 % / 17,6 %) ist mit rho ≥ 0,80 nicht zu halten: genau das Wurfrauschen, das Außenseiter siegen lässt, drückt rho.

Spannungs-Sonde: Wegwerf-Kopie der Engine (Scratchpad, nicht im Repo), die in `disziplinProbe` je Tennisspiel die Teilnehmer mit `brett`, Eignung und Punkten je Runde mitschreibt; Gast sortiert (`familieGastSortiert`), 48 Spiele × 5 Kader. Rubber = die zwei Spieler eines Bretts. Außenseiter = Sieger mit kleinerer Eignung; Comeback = Sieger lag nach der Hälfte der Runden hinten. Gleichstände (Summe oder Eignung) zählen nicht. Die Absolutwerte weichen von der Review-Sonde ab (dort 33 % → 20 %, andere Abgrenzung), die Richtung ist dieselbe.

## Ursache

Der Messwert eines Tennisspielers (`MOTOREN.tennis.wert()` = `u.summe`) ist die **eigene Punktsumme** über die Ballwechsel. Er hängt nicht vom Gegner ab. Der Abfall bei sym kommt also aus dem **Verhältnis von Signal zu Rauschen**: mit sym treten auf beiden Seiten die Besten an, die Eignungsspanne im Spiel wird schmal (ΔEig 17,6 → −0,5), das Rauschen je Spieler bleibt.

Das Rauschen sitzt im binären Erfolgswurf je Ballwechsel (`bauBuehne()`, `wurf<erfolg`). Ein Erfolg bringt `basis + SPITZENMOMENT·0,35·Wagnisfaktor`, ein Fehlschlag `basis·0,55`; beide liegen im Mittel rund 40 Punkte auseinander. Gegenprobe: Wird der Wurf ganz durch seinen Erwartungswert ersetzt (0), erreicht rho sym 0,855. Der Rest bis 1 kommt aus Formkarten, Mutatoren und Slot-Zuschlägen.

## Änderung

1. **`BUEHNE_ART.tennis.wurfStreuung: 0.5`** (`arena-engine/40-11-tennis-art.js`).
2. **`buehneWurfStreuung(art)`** (`arena-engine/40-17-…`, neben `dauerRegel()`): liefert `art.wurfStreuung` nur unter der Dauer-Regel **„neu2“**, sonst `null`.
3. **Bühnen-Bau** (`arena-engine/40-21-…`, in `setz()` direkt vor der PUBLIKUM-Zeile):
   ```
   wurfStreuung = buehneWurfStreuung(art)          // null unter "alt"/"neu"
   erw    = erfolg·(basis + SPITZENMOMENT·0,35·Wagnisfaktor) + (1−erfolg)·basis·failAbzug
   punkte = erw + wurfStreuung·(punkte − erw)
   ```
   Erwartung jedes Kanals bleibt gleich (Pp unverändert), **kein zusätzlicher `rr()`**, keine neuen Ereignisse, keine Zeitlupe.
4. **Druckmesser** (`arena-engine/40-14-…`, reine Anzeige): `TENNIS_DRUCK_SIGMA = 30 · wurfStreuung` unter neu2 (also 15), sonst 30; gesetzt bei jedem Bau (`tennisDruckSigmaSetzen()` am Anfang von `bauBuehne`).
5. **PP-Skala** (`lib/resolve/dauer-nach-kadergroesse.ts`): neuer Faktor-Schlüssel **`tennis-neu2`** („alt“ gegen „neu2“, `data/generated/dauer-wert-faktor.json`); `dauerWertFaktorFuer` nimmt ihn, wenn die Saison neu2 rechnet. „tennis“ („alt“ gegen „neu“) bleibt und reproduziert sich bit-gleich (p50 1,197/1,207/1,203/1,196/1,199 nachgemessen). Messung `env -u NODE_OPTIONS OLY_FORM_MODUS=echt node scripts/miss-dauer-wert-faktor.mjs 48 --nur=tennis-neu2 --schreibe`; `pruefe-dauer-anker.ts` kennt den Schlüssel.
6. **Aufschlag-Zuschlag** `TENNIS_AUFSCHLAG_H = 10` bleibt.

Wächter: `tests/tennis-wurfstreuung.test.ts` (Feld nur im Tennis-Rezept, Formel, kein `rr()`, Kopplung an neu2, σ folgt der Regel, PP-Faktor je Regel).

## Rückweg und Spielstände

- `dauer=alt` und `dauer=neu` rechnen Tennis **bit-gleich zum Stand vor dem 07.12.**: die Schutzsummen EIN-MASS-ALT `452d4b4e64e0`, WERTUNGSMODUS-ANDERS `822925fd3535` und DAUER-ALT `b387ed1c799b` stehen wieder auf ihren alten Werten (die erste Runde hatte sie auf `e872b6c70a34` / `db2a3034c33f` / `32ccd37aeb67` bewegt). Rückweg für Tennis also `OLY_DAUER_REGEL=neu` (bzw. `alt`) – nimmt allerdings auch die übrigen neu2-Teile (TDM-Serie, I-Spy, Breaking) mit.
- **Neues Spiel:** `dauerStempelNachLaden` stempelt Saison 1 ohne gebuchten Spieltag mit „neu2“ → Stauchung ab Saison 1 (nachgeprüft).
- **Laufende Spielstände:** begonnene Saison ohne Stempel → „alt“ (unberührt). Im Abbild vom 07.12. rechnen alle fünf gespielten Stände „alt“ (aktiver Stand `new-game-1795114260527-nzr0z9`: Saison 2, kein Stempel, 1 Spieltag gebucht → alt); nur der ungespielte `new-game-1795092009146-liasqn` (nichts gebucht) zöge neu2. Achtung: Das Abbild war laut Hook 234 h alt (WAL fehlt vermutlich). **Eine Saison, die bereits „neu2“ gestempelt ist, bekommt die Stauchung ab dem nächsten noch nicht gebuchten Spieltag** (gebuchte bleiben) – gleiche Wirkung wie bei I-Spy.

## PP-Referenz

`data/generated/tennis-pps-referenz.json` (09.09., `scripts/ziehe-buehne-pps-referenz.ts`) ist die Referenz der **Einzelblock-Skala** („alt“); die Blockzahlen nach k bilden ihre Roh-Werte über die Quantil-Faktoren in `dauer-wert-faktor.json` darauf ab. Die Stauchung wirkt unter „alt“ nicht, die Referenz bleibt deshalb gültig; ein Neuziehen würde auch laufende „alt“-Saisons verschieben. Neu gezogen ist stattdessen der Faktor `tennis-neu2` (s. o.). Prüfung `env -u NODE_OPTIONS OLY_FORM_MODUS=echt npx tsx scripts/pruefe-dauer-anker.ts 24 tennis tennis-neu2`: **ANKER STIMMEN**; PP-Mittel alt/neu2 je k gleich (±0,04), p90 ±0,16; Top-Spieler (p99) unter neu2 4,5–6,0 PP (alt 4,6–7,0), also weiter um 5.

## Fingerabdruck

Gegen das Soll vor der ersten Tennis-Runde (GESAMT `7149de1b9551`) bewegen sich **nur sechs Tennis-Zeilen unter neu2**:

- GESAMT `7149de1b9551` → `13a65e7580a6`
- `spiele tennis` 1/7/42: `6cf295124c3d`/`055a4510b7d7`/`68f91d0cc2f1` → `bfbccec2350a`/`a42e2fd065f4`/`99b387aba6f8`
- `spieleBuehneDuell tennis` 1/7/42: `90b94782c750`/`6b582865ff4a`/`82fcebbf5575` → `c83909056d03`/`f0af1e273121`/`02cf3b8436cf`
- Alle Schutzsummen (EIN-MASS-ALT, WERTUNGSMODUS-ANDERS, DAUER-ALT, DAUER-NEU …) unverändert.

Gegen das Soll der ersten Runde (`406330f229c1`) gehen damit 18 Tennis-Zeilen zurück bzw. weiter (die 12 alt/neu-Zeilen auf ihre alten Werte, die 6 neu2-Zeilen auf 0,5).

## Hinweise für die Projektleitung

- Der rho-Wächter `pruefe-rangtreue-schranke.mjs` misst ohne `--gast-sortiert`; Tennis dort 0,931 (Basislinie 0,813). Die Basislinie `data/generated/rangtreue-basislinie.json` ist unverändert.
- `docs/design/stand-aller-disziplinen.md` ist nicht angefasst; der Stand steht hier und in `data/generated/disziplin-abnahme.json`.
