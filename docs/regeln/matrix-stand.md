# Matrix-Stand (Speed ins TDM)

**Chris, 30.12.** (Karte „Tausch mit Gewichtheben, 6 %“): „Speed noch unterbringen … wüsste nicht wo man tauschen könnte damit alle gleich bleiben?“ Freigegeben wurde:

| Disziplin | Power | Speed |
|---|---|---|
| TDM | 28 → 22 | 0 → 6 |
| Gewichtheben | 28 → 34 | 6 → 0 |

Die Spaltensummen über alle 20 Disziplinen bleiben gleich (`matrix-ausgleichspflicht-15-11.md`). Stand davor: `docs/design/matrix-backups/official-discipline-weights-vor-speed-tdm-30-12.ts.txt`; die offizielle Datei bleibt unverändert.

- **Stempel** `seasonState.matrixStand = "speed-tdm"`, gesetzt nur beim Anlegen eines neuen Spiels (`lib/resolve/matrix-stand-regel.ts`). Laufende Spiele bleiben.
- **Rückweg** `OLY_MATRIX_STAND=alt` (gilt für neu angelegte Spiele).
- **Gewichte lesen** nur über `matrixGewicht` / `matrixZeile` (`lib/player-generator/matrix-stand.ts`) mit `matrixStandFuer(gameState)`.
- **Arena:** Umschlag `formatByDisciplineId.matrixStand`, `matrixStandAnwenden()` in `arena-engine/20-03`; Messhebel `window.__arena.matrixStand(...)`, für die Sonden `OLY_MESS_MATRIX_STAND=alt|speed-tdm|tdm-power`.
- **Gewichtheben** rechnet unter dem Stand mit `rezeptSpeedTdm` (Speeds Anteil übernimmt Power).
- **TDM:** Lauftempo aus Speed 80 %, Ausdauer 20 %, rund ±15 % (`arena-engine/82-11-tdm-tempo.js`).

## Matrix-Stand `tdm-power` (Chris, 30.12.)

Chris: „Ja können wir pow auf 24-26 bringen aus ner anderen diszi raus?“, Antwort auf drei Vorschläge: „Dann 1“. Enthält `speed-tdm` und dazu:

| Disziplin | Power | Charisma |
|---|---|---|
| TDM | 22 → 25 | 10 → 7 |
| Showcase | 11 → 8 | 27 → 30 |

Zeilen bleiben 100, Spaltensummen gleich (`tests/matrix-stand.test.ts`). Nur neue Spiele; Rückweg `OLY_MATRIX_STAND=speed-tdm` (bzw. `=alt`) für künftige neue Spiele. Showcase rechnet darunter mit `rezeptTdmPower`.

