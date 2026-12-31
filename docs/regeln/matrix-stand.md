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


## Matrix-Stand `max30` (Chris, 31.12.)

Chris: „Ich hätte gern keinen stat über 30! Ansonsten gebe ich den Rest frei“. Enthält `tdm-power` und dazu:

| Disziplin | Änderung |
|---|---|
| Football | Speed 0 → 6, Spirit 25 → 19 |
| Climbing | Speed 12 → 6, Spirit 0 → 6, Power 8 → 12, Stamina 26 → 22 |
| Gewichtheben | Will 7 → 15, Charisma 23 → 15, Power 34 → 30, Stamina 2 → 6 |
| Wettessen | Will 26 → 18, Charisma 0 → 8 |
| I-Spy | Awareness 5 → 12, Will 12 → 5 |
| Tennis | Awareness 20 → 13, Will 0 → 7 |

Die Obergrenze gilt für die Matrix, nicht für die Profile einzelner Rollen. Neue Spiele bekommen `max30`; Rückweg `OLY_MATRIX_STAND=tdm-power` (bzw. `speed-tdm`, `alt`).

- Die Disziplinen rechnen darunter mit `rezeptMax30` (`matrixRezept` in `arena-engine/20-03`).
- **Messen:** Die Messkader tragen die Eignung der offiziellen Matrix. Vorher `scripts/kaderfamilie-matrix-stand.ts` laufen lassen und mit `OLY_KADER_FAMILIE` messen; die Formate eines neuen Spiels gibt `OLY_MESS_UMSCHLAG` mit (nur `--node`).
- `scripts/generiere-arena-daten.ts --schreiben` löscht Code, der zwischen den Markern steht; nur den neuen Block übernehmen.
- **Gewichtheben „Seil“** (Nachtrag 31.12., Opus-Review): `seilKraefte` (`arena-engine/41-05`) hat unter `max30` eigene Mischungen; gemessen rho 0,93, Pp 9,6/11,0 (Sonden mit `gewichthebenFormat:"seil"` im Umschlag).
