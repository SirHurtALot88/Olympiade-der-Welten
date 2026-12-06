# Laufende Aufträge

Register der Hauptsitzung (Regel: `docs/regeln/arbeitsweise.md`, „Parallel arbeiten“). Jeder Auftrag mit Ort, Branch und
Stand. Erledigtes wandert mit PR-Nummer in die letzte Tabelle.

## Laufend

| Auftrag | Ort | Branch | Stand |
|---|---|---|---|
| – | – | – | Stand 06.12. 06:30: nichts in Arbeit |

## Warteschlange

| Auftrag | Warum wartet |
|---|---|
| Engine Phase 2: Disziplin-Zweige aus `stepBuehne`, `stepSpurt`, `bauBuehne`, `zeichneSpurt`, Feldspiel-Live-Engine und `window.__arena` lösen | ändert Bytes und Eingabe-Hash; je Schritt Fingerabdruck und Browser-Smoke (Plan: Backlog #12) |
| Messcache je Disziplin (#24) | baut auf `moduleFuerDisziplin` aus Phase 1b auf |
| Breaking: Einsatzliste bei 1080 sehr eng (Kasten 198 px, sechs Karten gedrängt) | kompakterer Einsatz-Block mit Waffentext nötig |
| Mini-DM-FFA | Abnahme nicht bestanden; ob weiter, entscheidet Chris |
| I-Spy bei k=2: rho 0,68 (unter 0,75, schon vor 06.12.) | eigene Runde für Feldgröße 2 |

## Erledigt (06.12.)

| Auftrag | PR |
|---|---|
| Arena: Bühnen-Tafeln weichen den Spielerkarten aus | #1915 |
| Hockey kürzer (3 × 40 s, Torwart nach Güte; Pp 15,8/23,3, rho k=6 0,829) | #1924 |
| Regel Parallelarbeit, dieses Register | #1927 |
| TDM-Serie: Kantersiege laufen bis zur Mindestdauer (höchstens 7 Gefechte) | #1928 |
| Mini-DM: lange Rollenrunden und Finale (Dauer-Regel neu2) | #1931 |
| I-Spy: Rezept näher an die Matrix (Pp 12,7/9,5, rho k=6 0,860) | #1932 |
| Spurt-Mischung: Hatz und HYROX näher an die Matrix (Pp 8,3/6,4) | #1933 |
| Sichtprüfung: Takeshi-Kameralabel, Goal-Line-Kopfzeile, Hatz | #1934 |
| Takeshi: Rezept für den weiten Kurs (Pp 8,5/8,3, rho k=6 0,890) | #1935 |
| Arena: Wiederholung gebuchter Spiele zeigt das gebuchte Spiel | #1936 |
| Einsatzliste: Feldkasten ragt bei 1920 nicht mehr in die Regler | #1937 |
| Gewichtheben: Duell-Leiste zeigt Paarung und Urteil des Motors | #1938 |
| Arena Bahn: Bahnfläche beginnt unter den Spielerkarten | #1939 |
| Arena-Engine: Module je Disziplin (161 Module, Monolith bytegleich) | #1940 |
| Hockey 0:0 / „Ergebnis 2 : 4“: Diagnose → Lücke beim Wiederabspielen, behoben in #1936 | – |
