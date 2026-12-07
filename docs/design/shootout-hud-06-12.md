# Hockey-Shootout-HUD: Lücken gegenüber dem Mockup (06.12.)

Backlog-Zeile „Shootout-HUD: Lücken gegenüber dem Mockup“ (Liste 29.11.). Verbindliches Mockup:
`public/mockups/hockey-shootout-29-11.html` (Konzept `hockey-shootout-konzept-29-11.md`, Bau `hockey-shootout-bau-29-11.md`).
Das Shootout gibt es nur im **Hockey** (Stempel `seasonState.hockeyModus`); Basketball-Dreier und Football-Goal-Line haben kein
Mockup und sind nicht gemeint.

## 1. Abgleich Mockup-Element -> App

| Mockup-Element | Stand vor 06.12. | Stand jetzt |
|---|---|---|
| Stand oben (Tore, Fenster n von m, Wertungs-Marke, E1) | drin (Arena-HUD des Hosts) | drin |
| Duell-Leiste je Paar, Torwart gegen Torwart | angepasst (Torwart-Duell nach Gegentoren, das gebuchte Maß) | angepasst, unverändert |
| Uhr je Schütze (Ring, über der Figur, rot ab 5 s, „letzter Puck“) | drin | drin |
| Treffer-Zähler (Tore, Schüsse, xG) | drin | drin |
| Schussreihe (Entfernung, TOR / P / ×, Qualitätsbalken, DIREKT) | drin | drin |
| Torwart-Quote (Fangquote, Paraden, Puste) | drin | drin |
| Spielerkarten (Tore / Schüsse / xG, Impact) | drin (Arena-HUD) | drin |
| **Ablauf-Leiste** (zehn Fenster, Teamfarbe, Tore, laufendes Fenster, Zeit m:ss / m:ss) | fehlt | **neu, drin** |
| **Ansage-Tafel** mit Countdown vor jedem Fenster | angepasst (nur Uhr-Zeile „Ansage“) | **neu, drin** |
| **Regel-Blatt** (Knopf „Regeln [R]“) | fehlt | **neu, drin** (Taste R / Esc oder Klick auf die Marke) |
| Tasten N (nächster Schütze), E (Endstand), Ablauf-Felder anklickbar | fehlt | **bleibt fehlend, bewusst**: Springen im Ablauf bräuchte eine eigene Wiedergabe-Steuerung; die Arena spielt Spiele gezeigt = gebucht ab, der Endstand ist über Quick-Sim erreichbar |
| PixelLab-Requisiten (Hütchen, Torlicht, Puck-Eimer, Bank, Halbfeld-Kulisse, Zeitnehmer-Tafel) | Canvas-Platzhalter | unverändert Platzhalter (keine Bestellung ohne Freigabe, `docs/regeln/pixellab.md`) |
| Einsatzliste-Hinweis „Shootout: ein Torwart, alle anderen schießen“ | fehlt | nicht Teil dieses Auftrags (Einsatzliste, eigene Backlog-Zeile) |

## 2. Was gebaut ist

Alles in `arena-engine/32-01-hockey-shootout.js` (EIGEN-Modul Hockey), danach `node scripts/engine-zusammensetzen.mjs`
(`--pruefen` ok). Reine Zeichnung aus `HS` (Fenster, Schüsse, Dauer, `HS_REGEL`); kein `rr()`, nichts an Spieler- oder
Läuferobjekten (Zustand in modulweiten Variablen `HS_REGELN_AN`, `HS_REGELN_CHIP`, `HS_TASTE_AN`).

- **Ablauf-Leiste** (`hsZeichneAblauf`), über der HUD-Leiste: je Fenster ein Feld in der Teamfarbe des Schützen; gebuchte Fenster
  gedimmt mit ihren Toren (nur Schüsse mit `tAus <= t`, dieselbe Regel wie `hsVerbucheBis`), das laufende Fenster hell und umrandet
  mit „…“; Zeit `fsT / HS.dauer`. Nicht anklickbar (siehe oben).
- **Ansage-Tafel** (`hsZeichneAnsage`), von `f.ansage` bis `f.start`: „Fenster n von m · Schütze k von N“ (2. Durchgang
  markiert), Name, „20 Sekunden gegen Torwart X“ (Sekunden aus `HS_REGEL.fenster`), Countdown bis zum Start.
- **Regel-Blatt** (`hsZeichneRegeln`, Marke „REGELN R“ in der Leinwand, Taste R, Esc schließt): Zahlen aus `HS_REGEL`
  (Fenster, erster Puck, Schritt, Pucks, Direktschuss-Grenze, Durchgänge) und der Wertungstext aus dem gebuchten Modus
  (Team-Score oder Solo-Duelle).

## 3. Wertung

Fingerabdruck `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`:
**gleich Soll (GESAMT `7149de1b9551`)**. Keine neue Sonde, `tests/arena-sonden-schluessel.test.ts` unberührt;
`tests/engine-module-konsistent.test.ts` und `tests/hockey-shootout-29-11.test.ts` grün.

## 4. Sichtprüfung

Bilder in `docs/design/shootout-hud-06-12/` (`motor-1920-*`, `motor-2560-*`: Ansage, Lauf, Regel-Blatt, Tor, Parade, Direktschuss,
Endstand, je ganze Seite und `-cv` nur die Leinwand; `-folge-01` Bewegungsfolge (Anfang)). Aufnahme mit
`scripts/screenshot-hockey-shootout.mjs` (neu: Szene „regeln“ mit Taste R) auf der Motor-Seite `battle-mode.html` mit dem
Live-Kader (`kaderfamilie-live-save.json`), ohne Seitenfehler.

**Korrekturschleife (selbst angesehen):** Zeitangabe der Ablauf-Leiste war zu klein und stand außerhalb der Leiste -> in die
Leiste, größer. Regel-Blatt lag unter dem Banner der Motor-Seite (Titelzeile verdeckt) -> tiefer gesetzt (`y=78`), kein Text
mehr verdeckt. Die Ansage-Tafel deckt die Bank-Beschriftung nicht ab (liegt darunter, über den Hütchen).

**Bilder aus der echten App (nachgeholt 07.12.):** `app-ansage|lauf|regeln|ende-1920|2560.jpg` in diesem Ordner, Prod-Build auf Kopie des Live-Abbilds (Spieltag 2 mit Hockey belegt, Shootout-Stempel, Team-Score), Skript `scripts/hockey-shootout-hud-aufnahmen.mjs` (an den Vorraum der Arena angepasst). Liste: Ablauf-Leiste drin, Ansage-Tafel mit Countdown drin, Regel-Blatt drin, Torwart-Karten und Schussreihe drin, Ende-Bild („Wiederholung · heutiger Spielstand“) drin. **Fund:** Die Taste R ist doppelt belegt: sie öffnet das Regel-Blatt, schaltet aber zugleich den Rahmen der Arena (Schiene und Kopfzeile, `FoundationShell.tsx`, `setArenaRahmen`); im Regel-Bild liegt die Schiene deshalb über dem linken Rand. Siehe `docs/design/sichtpruefung-07-12.md`.
