# Zeitfahren Iso: Laufrichtung der Figuren (13.12.)

**Anlass (Chris, 13.12.):** Figuren liefen nach oben, während das Bild nach rechts schaute, oder umgekehrt. Es gibt Nord, Süd, Ost, West und die Diagonalen, sie wurden nicht genutzt.

**Ursache:** Im Iso-Zeitfahren war die Blickrichtung fest „rechts“ (`bahnBlickR=3` in `65-02`), nur Takeshi, Staffel und TDM rechneten eine Richtung. Die acht Richtungen der Figuren (Index `rotationen8`, `diagonalDirs`) kamen im Motor nie an.

**Regel jetzt:** Die Figur schaut dorthin, wohin sie auf dem **Bildschirm** läuft.
- `zfIsoBlick(u,platz)` in `arena-engine/61-09`: Wegrichtung an der Stelle des Läufers (Fenster ±1,2 m, glättet Kurven), durch dieselbe Raute-Umrechnung wie die Figur selbst, Höhenstufen (Hang, Brücke) eingerechnet. Wartende schauen in Startrichtung, Eingelaufene in Zielrichtung, wer stürzt oder getackelt wird behält die Wegrichtung (die Seitenverschiebung ist nur Anzeige).
- `blickAusWinkel8` in `arena-engine/10-01`: acht Sektoren (0 = O, im Uhrzeigersinn: SO, S, SW, W, NW, N, NO), eigene Hysterese (~10°) in einer WeakMap neben dem Läufer gegen Flackern. `BLICK_STUFEN` bleibt 4, damit Takeshi, Staffel und TDM sich nicht ändern.
- `zeichnePixelFigur` in `arena-engine/11-01`: liest `u.vizBlick8` (nur ein Zeichen-Stellvertreter). Hat die Figur Diagonal-Streifen (`south-east`, `north-east`; West ist Ost gespiegelt), wird der Streifen der Diagonale gezeigt, sonst die nächste der vier Grundrichtungen (Diagonale → Waagerechte).
- `scripts/baue-arena-figuren.mjs` reicht die Diagonal-Streifen und -Grundposen aus dem Index in `battle-mode.figuren.js` durch (nur Figuren, die sie wirklich haben).

**Nur Anzeige.** Kein `rr()`, kein Feld am Läufer, Fingerabdruck der Wertung gleich.

**Fehlende Richtungen (nicht erfunden):** Von 388 Figuren haben nur 24 Diagonal-Streifen (Alyssa, Amber, Bubblegrim, Camille, Devlish, Draco, Flimmera, Gram, Inefinna, Ithuriel, Johanna, Jorund, King Arlen Morgolor, Krolach, Lilithara, Lithara, Lulu, Rahel, Rhyx-Tal, Runo, Seraphene, Tyriana, Vision, Xelara). Alle anderen und alle Baukasten-Figuren laufen in vier Richtungen; bei Diagonalen zeigen sie die Waagerechte. Eine Nachbestellung der Diagonalen für weitere Figuren braucht Chris' Freigabe je Fall (`docs/regeln/pixellab.md`).

**Prüfung:** `window.__arena.zfBlickProbe()` (Sektor, gezeigte Richtung, Fußposition ohne Kamera je Läufer). Messung gegen die echte Bewegung im Bild: in 231 Messpunkten 93,5 % mit höchstens 35° Abweichung, der Rest sind enge Kurven (Sehne über eine Sekunde gegen Tangente). Aufnahmen aus der echten App: `scripts/aufnahme-laufrichtung-app-13-12.mjs`, Kontaktbögen `scripts/laufrichtung-kontaktbogen.py`; Bilder in `/mnt/project-files/laufrichtung/`. Wächter: `tests/zeitfahren-laufrichtung.test.ts`.
