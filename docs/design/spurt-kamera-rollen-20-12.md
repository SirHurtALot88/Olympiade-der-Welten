# Spurt: Kamera bei Sturz/Rempler, Beschriftungen, Rolle im Feld (20.12.)

Quelle: Sichtung 20.12. (`abnahme/vision-sichtung-20-12/spurt/`), Plan `plan/vision-followups-20-12.md` B.2 Punkt 1 und 2. **Nur Anzeige**, Fingerabdruck der Wertung gleich Soll (nichts davon liest die Simulation).

## Ursachen und Änderungen (alle nur im Spurt, `disc==="spurt"`)

| Befund | Ursache | Änderung |
|---|---|---|
| Läufer der obersten Bahn mit Kopf und Namen unter den Spielerkarten abgeschnitten | `bahnOben()` legte die Bahnfläche direkt unter die Kartenunterkante (+16); Figur, Name und Planzeile ragen 30 bis 40 px über die Bahnmitte | `64-08`: mit Karten 22 px **Kopfluft** (`SPURT_KOPFLUFT`), Bodenzeichner und `bahnY` lesen dieselbe Zahl |
| Fuehrender klebt am Rand, Gestürzter fehlt im Bild | Kamera-Polster nur 0,10, Fertige und Ausgeschiedene fallen aus der Spanne | `62-09`: im Spurt Polster 0,16 und die Läufer frischer Sturz-/Rempler-Schwebetexte (`stolpert`, `getackelt`, `gerammt`) zählen zur Spanne |
| „stolpert/getackelt“ überlagern Namen und Plan | Kollisionsprüfung verglich den **rechten Rand** des rechtsbündigen Texts mit den **Mitten** der Etiketten; die Planzeile war gar nicht in der Liste | `65-02`: echte Textmitte, Planzeile und Rollenmarke in `bahnLabelSchwebeBoxen`, Kontur für Sturz-/Rempler-Texte, nie über die Stationsetiketten |
| Rolle nur in der Endtabelle | – | `65-02`: Klasse des Spielers (Rogue, Tank, Sprinter …) klein in Klassenfarbe rechts neben dem Namen (`SPURT_KLASSENTON`, Gruppen wie `KLASSENFARBE`), nur für Laufende |

Nicht berührt: HYROX-Halle (eigene Kamera), Zeitfahren, Staffel, Takeshi, Climbing; Pod und Motor ohne Karten (`bahnOben` bleibt dort `H*0,14`).

## Bilder

`/mnt/project-files/abnahme/spurt-kamera-20-12/`: `sturz-`, `mitte-`, `zieleinlauf-` je `vorher`/`nachher`. Aufnahme auf der Testseite `public/mockups/battle-mode.html` (Spurt, Tempo 4×) mit `__arena.seitenRand(210,210,140,140)` und eingeblendeten rosa Flächen als Attrappe der Spielerkarten; **die echte App wurde nicht aufgenommen** (Abgleich dort steht aus).
