# Climbing und Bedienleiste nachgeprüft (29.11.)

Auftrag: nach dem Live-Gang von main (PR #1761, später #1800 „Arena-Vollfläche“) Climbing und die eine Bedienleiste in der
Arena nachprüfen. Geprüft wurde auf origin/main mit #1800/#1801.

## Wie geprüft wurde, und was nicht ging (ehrlich)

- **Echte App (Produktions-Build, Kopie des live-save-Abbilds, ohne Login, Auto-Export aus):** gebaut und gestartet, alle 32
  Aufstellungen per `ai-batch-apply` auf der Kopie gesetzt, Spieltag 2 der Saison 2 ist startklar („32 Taktiken bereit“). Dieser
  Spieltag hat aber **Gewichtheben und Schach**; beide laufen im Battle-Modus über die PPS-Duell-Brücke, die Arena zeigt dort
  „Wird gewertet“ statt eines Spiels. Climbing, Basketball und Zeitfahren sind an keinem startklaren Spieltag dran, und ein
  Weiterspielen bis zu einem Climbing-Spieltag war hier nicht machbar. **Die Bildfolgen sind deshalb vom Nachbau der Spieltags-
  Arena** (`scripts/arena-hud-nachbau-*.ts`: echte Hülle `battle-mode.html`, echter Motor, echte CSS, echte React-HUD-Komponente,
  Daten aus der Kopie: D-P gegen T-T, Saat und Aufstellung über `bereiteFixturesVor` wie im zählenden Lauf). Die Host-Rahmen-Leiste
  („Quick-Sim“, „Seite“) ist der Platzhalter des Nachbaus.
- Der Nachbau läuft mit Tempo 4× (Start-Schritt), Bilder alle 3 s Wandzeit = rund 12 s Spielzeit.
- Aufnahme-Skript für die echte App, sobald ein Climbing-Spieltag startklar ist: `scripts/pruefe-bedienleiste-app.ts`
  (Chromium-Pfad per `PRF_CHROMIUM`, nur auf Kopie, nie zurückschreiben).

## Befund je Punkt

### 1. Climbing (Canyon) von Start bis Ende: ok, ein Fehler behoben
- **Leinwand gleich groß: ok.** 1920x1080: Leinwand immer 1848x700 (Maß je Bild im Lauf, Start bis nach dem Ende identisch);
  2560x1440: 2488x943, 1710x1112: 1638x621, jeweils Anfang/Mitte/Ende gleich. Kein Seitenscroll (Seite = Fenster), `ueberlauf` leer.
- **Kamera: ok.** Regie wechselt ruhig von der Totale (Aufstellung, Bild 01) in die Folge-Ausschnitte; kein Zittern, keine
  Teleports, keine gestapelten Figuren außer den erwartbaren Gruppen am Start und an der Glocke.
- **Ende sauber: ok.** Fortschritt 1,00, „Ende“ im Kopf, Siegerbanner „Death Peaches Sieger · 44 : 34“, alle Seilschaften oben
  (`app-climbing-08`). Bei 1710 stand das letzte Bild bei 0,99, weil die Wartezeit kürzer war, kein Fehler.
- **Fehler gefunden und behoben: Weg-Legende von Climbing lag unter den Spielerkarten.** Seit #1800 liegen die Spielerkarten als
  DOM-Overlay über der linken Bildkante; die Legende („Kraftweg · Dach + Lippe …“, „Tempo-Stellen …“) wird aber im Canvas bei x = 10
  gezeichnet und lief durch die Zeilen von Akali und Brightpaw (`app-climbing-01` bis `-08`, vorher). Behebung in
  `zeichneCanyonHud` (`public/mockups/battle-mode.engine.js`): steht die Karten-Spalte (`.oly-hud-erlebnis .kol.l`), rückt die
  Legende rechts daneben (Messung höchstens 4x je Sekunde); ohne Karten (Taste S oder HUD aus) bleibt sie bei x = 10.
  Reine Anzeige. **Fingerabdruck `--node` vorher/nachher gleich: GESAMT eef83f8b7a61 (93).** Nachher: `app-leiste-blatt-tabelle`
  (Karten an, Legende daneben), `app-leiste-hud-aus` (Legende links).

### 2. Bedienleiste: ok
Genau eine (`leisten: 1` in jedem Bild), fest unten rechts am Bildrand (1920: x 964–1920, y 1005–1067; 2560: ab 1471, y 1340;
1710: ab 797, y 1045), links davon die Top-3-Leiste, die vor der Bedienleiste endet. Verdeckt kein Geschehen.
Klicktest je Knopf (Nachbau, Climbing):

| Bedienelement | Ergebnis |
|---|---|
| Pause / Weiter / Vorbei (#play) | ok: „Pause“ ↔ „Weiter“, am Ende „Vorbei“ (Taste Leertaste dasselbe) |
| Tempo | ok: 4× → 1× → 2× → 4× (Taste T dasselbe) |
| Ton, Stand (Band → Tafel → aus, Taste L) | ok |
| Kamera: Regie / Folgt (K) | ok |
| Blätter Spieltag / Tabelle / Leistung (Tasten 1/2/3) | ok, Blatt öffnet über der Szene, `app-leiste-blatt-*` |
| Spieler (Knopf und Taste S) | ok: Karten aus/an, Legende folgt (siehe oben) |
| HUD (H) | ok: kleines HUD, Szene rückt nach oben, gleiche Größe |
| Vollbild (F) | ok: Fenster wird Vollbild, Leiste bleibt unten rechts |
| Disziplinwechsel Climbing → Basketball → Zeitfahren (Motor-`setDisc`) | ok: Leiste bleibt unten rechts, rechte Kante 1920, y 1005; nur die Breite folgt der Knopfzahl (Kamera-Knopf nur in Climbing) |

Nicht prüfbar im Nachbau: „Nächster/Überspringen“ des Host-Rahmens (Quick-Sim, Seite) – dort nur der Platzhalter. In der Leiste
selbst ist „Vorbei“ der Überspringen-Knopf.

### 3. Stichprobe zweite Disziplin: ok
Basketball (`app-leiste-basketball`) und Zeitfahren (`app-leiste-timetrial`): eine Leiste, unten rechts, gleiche Knöpfe; „Finale in
Echtzeit“ nur im Feldspiel.

## Offen / nur gemeldet
- Climbing in der echten App weiter ungesehen (kein startklarer Climbing-Spieltag in der Kopie). Sobald einer da ist:
  `scripts/pruefe-bedienleiste-app.ts` laufen lassen.
- Dev-Server-/Build-Hinweis: Produktions-Build mit `OLY_BUILD_OHNE_TYPPRUEFUNG=1` und 4 GB lief durch (3 bis 10 Minuten).
- Layout-Größen der Szene (Vollfläche) wurden bewusst nicht angefasst.

Bilder: `docs/design/climbing-bedienleiste-pruefung-29-11/` (Climbing-Folge `app-climbing-*`, 2560/1710 `app-climbingb-*`,
Leiste `app-leiste*`).
