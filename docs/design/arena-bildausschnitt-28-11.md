# Arena: stabiler Bildausschnitt, eine Bedienleiste, Zustand je Spiel (28.11.)

Chris: „bildausschnitt wird immer kleiner!" (Climbing, nach mehreren Disziplinen), „der start button bzw auch
tempo usw sind manchmal ÜBER und manchmal UNTER dem screen", „in der 2. diszi steht noch was von kontroll
punkten von der diszi davor".

## 1. Befund (gemessen)

Messweg: Motor in einem Nachbau der Vollfläche (`ArenaVollflaecheBuehne`: Bühne, Messschleife mit denselben
Rechenfunktionen), Live-Kader, 1920x1080 / 2560x1440 / 1710x1112, zweimal durch alle 20 Disziplinen und Spiele
bis zum Ende. **Die echte App ließ sich hier nicht aufnehmen:** der Dev-Server wurde beim Übersetzen von
`/api/matchday/arena-base` vom Speicher-Limit abgeschossen (OOM, 9,6 GB). Die Bilder sind deshalb Motor +
Bühnen-Nachbau, nicht die App selbst; das Host-Layout (CSS, Messformel) ist dasselbe.

1. **Leinwand schrumpft mit dem Inhalt darunter.** `berechneLeinwandBreite` (`ArenaVollflaecheBuehne.tsx`,
   Aufruf in `messen()`) zieht alles unter dem Bild als „andere Zeilen" ab. Das HUD-Dock von Climbing
   (`.hud-dock`, battle-mode.css ~1966, Canyon ~2030) wächst, sobald das Rennen läuft, von 328 auf 443 px:
   Leinwand **976 → 778 px** von 1920. Der Wechsel der Disziplin allein häufte nichts auf (Runde 1 = Runde 2).
2. **Bis zu drei Bedienleisten:** `.ctrl` (html ~382; in der Vollfläche per CSS ~2242 oben in die Kopfzeile,
   sonst unter das Bild), `#hudBedien` (html ~242, Overlay unten auf der Leinwand, mit eigenem Start/Tempo/Stand)
   und bei Mini-DM `.mdffa-ctrl` im Fluss. In Climbing/Basketball/Hockey/Football standen Start und Tempo doppelt,
   oben und unten.
3. **Zustand je Spiel:** `canyonKam` (engine ~58195, Totale/Folgen) und `#kpzeile` wurden in `reset()` (~65855)
   nicht zurückgesetzt. Ein Kontrollpunkt-Rest nach Battlefield ließ sich im Motor nicht nachstellen
   (Battlefield → alle anderen: keine sichtbare Zeile); abgesichert wird er trotzdem.

## 2. Fix

- `battle-mode.html`: `.ctrl` liegt als letztes Kind der `.arenaraum`, `#hudBedien` darin; Mini-DM: `.mdffa-ctrl`
  in der neuen Hülle `.mdffa-leinwand` neben der Leinwand.
- `battle-mode.css` (Block „EINE BEDIENLEISTE, EIN STABILES BILD"): Leiste als Overlay unten rechts auf der
  Leinwand in jedem Modus ab 900 px (darunter im Fluss wie bisher); Doubletten von `#hudBedien` ausgeblendet
  (Spieler, Filter, Kamera bleiben); Kopfzeile ohne `.fbar`; Dock in der Vollfläche mit Obergrenze
  `--arena-dock-max`, Climbing-Dock fest auf dieser Höhe, Inhalt scrollt innen; Endstand lässt Platz für die Leiste.
- `ArenaVollflaecheBuehne.tsx`: `berechneDockMax` (24 % der Rahmenhöhe, 150–340 px), gesetzt in `messen()`.
- `battle-mode.engine.js` `reset()`: Kamera zurück auf Regie, `#kpzeile` aus. Reine Anzeige.
- `tests/hud-system-basketball.test.ts`: Tempo wird über `#spd` geklickt (die Doublette in `#hudBedien` ist weg).

## 3. Messung (Breite der Leinwand im laufenden Spiel; Prozent der Fensterbreite)

| Fenster | Disziplin | vorher | nachher |
|---|---|---|---|
| 1920x1080 | Hockey | 1311 (68 %) | 1414 (74 %) |
| 1920x1080 | Climbing | 778 (41 %) | 1400 (73 %) |
| 1920x1080 | Fechten | 1796 (94 %) | 1817 (95 %) |
| 1920x1080 | Spurt | 1683 (88 %) | 1701 (89 %) |
| 1920x1080 | Battlefield | 1590 (83 %) | 1611 (84 %) |
| 1920x1080 | Basketball | 1327 (69 %) | 1429 (74 %) |
| 2560x1440 | Hockey | 2261 (88 %) | 2363 (92 %) |
| 2560x1440 | Climbing | 1728 (68 %) | 2123 (83 %) |
| 2560x1440 | Basketball | 2276 (89 %) | 2379 (93 %) |
| 1710x1112 | Hockey | 1395 (82 %) | 1498 (88 %) |
| 1710x1112 | Climbing | 862 (50 %) | 1466 (86 %) |
| 1710x1112 | Basketball | 1411 (83 %) | 1514 (89 %) |

Fechten, Spurt, Battlefield bei 2560/1710: unverändert 99–100 %. Climbing ändert sich im Spiel nicht mehr.
Schwächster Wert nach dem Fix: Zeitfahren 1920x1080 mit 70 % (Fokus-Tafel darunter, nicht angefasst).

## 4. Bilder

`arena-bildausschnitt-28-11/vorher-<breite>-<nr>-<disziplin>.png` und `nachher-…`, je Fenstergröße 1920, 2560,
1710 in derselben Sitzung: Hockey (2.), Climbing (3. nach dem Start-Motor), Fechten, Spurt, Mini-DM, Battlefield,
Basketball, jeweils nach 5 s Spiel bei 4x (Climbing 9 s). Selbst angesehen: vorher zwei Leisten und kleines
Climbing-Bild, nachher eine Leiste im Bild; Mini-DM mit Knöpfen unten rechts auf der Leinwand.
Abweichung: im Climbing-Dock ist der Verlauf bei 1080 px nur noch durch Scrollen sichtbar (Ticker darunter bleibt).

## 5. Tests und Prüfungen

- `tests/arena-bildausschnitt.test.ts` (Wächter, mit Chromium; ohne wird der Browserteil übersprungen): Markup,
  CSS-Verträge, `berechneDockMax`; je Fenstergröße zwei Runden durch alle 20 Disziplinen (Leinwand gleich groß,
  mindestens 60 % der Breite, genau eine Leiste, `#play` einmal, Leiste innerhalb der Leinwand, kein
  Kontrollpunkt-Text außer Battlefield); Climbing im Spiel konstant; Kamera und Kontrollpunkt-Zeile nach Wechsel.
- Grün: `arena-vollflaeche`, `hud-system-basketball`, `hud-system-welle1`, `hud-system-climbing`,
  `live-stand-welle1` (letztere vier mit lokal umgebogenem Chromium-Pfad, weil `chromium-1194` hier fehlt).
- `tsc --noEmit -p tsconfig.next.json` sauber; Fingerabdruck `--node`: GESAMT `fe1dc086d68d` unverändert.
