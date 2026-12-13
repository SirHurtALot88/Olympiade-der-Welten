# Zeitfahren: Strecke aus dem Seed (13.12.)

Chris, 13.12.: Strecken sollen je Spiel völlig verschieden aussehen. Bisher war die Höllenschlund-Welt (Kulisse `etappe-vulkan`, `arena-engine/61-09`) eine feste Strecke aus 29 Punkten mit fester Schlucht, festem Lavasee und festen Requisiten.

## Was jetzt aus dem Seed kommt (nur Darstellung)

Seed-Text = `strecke|<Disziplin>|<gebuchte Saat>|<Heimteam>|<Gastteam>|<Spieltag>` (gleiche Zutaten wie die Kulissen-Wahl, eigener Zusatz). Dieselbe Begegnung zeigt immer dieselbe Strecke. Daraus werden gebaut: Wegverlauf (Start, Richtung, Spiegelung), Länge (138 bis 176 m inkl. 2×6 m Anlauf), Lage und Drehung der Schlucht samt Brücke, Lavasee, Geländehügel, Position des Vulkans, Wegbreite, Mischung und Dichte der Requisiten, Zuschauerabschnitte, alle Rauschfelder des Bodens.

## Bild = Wertung

Der Generator liest dieselbe Zonenliste wie die Rechnung (`BA().gelaende`, Rezept in `62-03`). Ein Winkelplan legt je Abschnitt den Gesamtwinkel fest: Kurve-Zonen 55 bis 160 Grad, Steigung und Abfahrt höchstens 10 Grad, Lücken dazwischen höchstens 2,2 Grad je Meter. Eine Zufallssuche verbessert den Plan, bis der Weg in die Welt passt (Rand ≥ 5,5 Kacheln, ferne Wegteile ≥ 12,5 m auseinander). Die Schlucht kommt quer auf ein gerades Stück außerhalb jeder Kurve. Die Höhe je Bogenlänge kommt weiter aus `zfHoehe()`. Findet sich nichts, bleibt die feste Strecke.

## Was unverändert bleibt

Wertung, Zonenreihenfolge und -art, Fingerabdruck (GESAMT `651201f3ecfb`), Läufer-/Spielerobjekte (keine neuen Felder), Node-Motor (läuft diesen Code nie). Rückweg: `window.__arena.zfStrecke("fest")` zeigt die alte feste Strecke.

## Prüfen

- Wächter `tests/zeitfahren-strecke-seed.test.ts` (60 Seeds: Kurve bleibt Kurve, Gerade bleibt gerade, Abstand, Rand, Schlucht auf gerader Stelle, gleicher Seed = gleiche Strecke).
- Sonden: `zfStrecke(seed|"fest"|null)`, `zfStreckeProbe()` (Krümmung je Zone, Abstände, Brücke), `zfStreckeKarte()` (ganzer Atlas als Bild). Die Aufnahmeskripte haben `--strecke=<Seed>`.
- Bilder aus der echten App (1920×1080): `/mnt/project-files/hoellenschlund-iso/seeds/`.

## Nebenbei behoben

Eine quer zur Blickrichtung stehende Schlucht erzeugte einen langen dünnen Strich im Atlas (die Textur-Erweiterung dehnt sich bei kantenparallelen Dreiecken). `dreieck()` erweitert nur noch, wenn die Erweiterung auf dem Bild unter 6 Punkten bleibt; die feste Strecke sieht gleich aus.

## Offen

Nur die Höllenschlund-Welt (1 von 11 Zeitfahr-Karten) nutzt den Generator. Die anderen zehn Karten laufen auf der Standardwelt mit fester Form und bräuchten dasselbe Verfahren (Folge-PR). TDM-Arenen: eigener Auftrag.
