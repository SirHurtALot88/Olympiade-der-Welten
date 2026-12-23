# KI-Klubs holen junge Spieler (Stempel `kiNachwuchs`, 22.12.)

Anlass (KI-Check 22.12.): Die zwei Entwicklungsplätze (`entwicklungsplaetze.md`) blieben bei allen KI-Klubs leer. Sie holten Junge nur über „Kauf vormerken“, und der Vormerklauf verwarf jeden Vereinslosen, weil dessen Ablöse 0 ist (`preis <= 0`). Damit lief auch das normale Vormerken der KI nie.

Nur neue Spiele (`ursprung: "neu"`). Rückweg `OLY_KI_NACHWUCHS=alt`, Notbremse `alt-sofort`. Abfrage nur `kiNachwuchsAktivFuer(gameState)`. Menschen-Teams fasst die Regel nicht an, auch nicht delegierte Bereiche.

## Regel

- **Wie viele** (`lib/ai/ki-nachwuchs.ts`): jeder der zwei Plätze wird mit Wahrscheinlichkeit 0,3 + 0,7 × Entwicklungsneigung gewollt (fester Wert je Klub), mit `kiGeldNutzen` 0,6 + 0,4 × Neigung. Kein Zwang.
- **Kaderziel:** `playerOpt` + gewollte Talente + Neigung × (16 − `playerOpt`), höchstens 18. Einstieg ab `playerOpt`, mit `kiGeldNutzen` ab 14.
- **Holen** (`lib/ai/ai-nachwuchs-service.ts`): nach dem Spieltagsabschluss ab Spieltag 2, junge Vereinslose (bis 23) über den normalen Kaufweg, nur wenn das geschätzte Potenzial mindestens die Mitte des eigenen Kaders erreicht (jugendfreundlichste Klubs bis 4 Punkte weniger); je Klub höchstens einer je Spieltag, ligaweit 10; die Kasse muss zwei Jahresgehälter tragen.
- **Wissen:** Potenzial nur verrauscht (`ki-nebel.ts`), Marktwert nur als Schätzung (`klub-wissen.ts`).
- **Führen:** Talente sind die Jungen mit dem kleinsten Marktwert über der Einstiegsgröße (abgeleitet). Sie gelten nicht als überzählig (auch nicht für `ki-fehlkauf`) und trainieren hart, solange das Verletzungsrisiko unter 18 % liegt.
- **Ab 24:** der Schutz fällt weg. Wer dann zu den Schwächeren eines zu großen Kaders zählt, geht den normalen Weg (Transferliste, Vermittler, Vertragsende); wer sich entwickelt hat, bleibt.

## Probe (Kopie, Saisonmitte, 39 KI-Klubs, 8 Spieltage)

| | geholt | Klubs über 16 | Klubs mit 18 | unter 12 | Kasse unter 0 |
|---|---:|---:|---:|---:|---:|
| ohne `kiGeldNutzen` | 25 | 3 → 10 | 2 → 3 | 0 | 0 |
| mit `kiGeldNutzen` | 41 | 3 → 18 | 2 → 5 | 0 | 0 |

Die 41 Neuen sind 18 bis 23 Jahre alt (3 davon 23), Potenzial im Schnitt 62 (alle KI-Kader: 61, liegen gelassene Junge: 44). Ohne Schwelle gingen alle 50 freien Jungen dieses Stands weg.

**Einsätze:** In sechs Spieltagen Aufstellung (ohne aufgebaute Erschöpfung) stand nur 1 der 41 Neuen auf dem Feld. Die KI stellt nach Stärke auf; eine Einsatzregel für Talente gibt es nicht. Ihnen fehlt damit der Einsatzanteil der Entfaltung (40 %).

Kein Saisonlauf. Wirkung über mehrere Saisons (Gehalt, Verkauf mit 24) ist nicht gemessen.
