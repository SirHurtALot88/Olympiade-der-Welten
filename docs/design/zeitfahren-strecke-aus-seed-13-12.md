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

## Nachtrag 14.12.: viel stärker variierende Strecken (nur Darstellung)

Chris wollte „völlig unterschiedliche“ Strecken; zwei der drei ersten Beispiele sahen sich zu ähnlich. Geändert in `zfHStreckeBauen` / `zfHThemaFuerSeed` (61-09):

- **Grundformen:** je Seed eine von 12 (Schleife, Serpentine, Haken vorn/hinten, weite Bögen, Spirale, Zickzack, Doppelhaken, S-Form, Kehre mit Bogen, Runde, Gegenlauf). Sie legen Drehsinn und Winkelspanne der drei Kurven-Zonen fest. Zonenfolge und -art bleiben (Bild = Wertung). Formen, die nicht in die Welt passen, sind weggelassen (Messung je Form).
- **Krümmungsprofil** je Zone (Spitze, Bogen, Plateau, Scheitel vorn/hinten) statt immer Sinus; Radius nie unter etwa 4 m wie bisher.
- **Drehen und Spiegeln:** zufällig unter allen Drehungen (5-Grad-Raster), bei denen der Weg passt, nicht mehr nur die beste.
- **Größere Welt für erzeugte Strecken:** 72 × 52 statt 64 × 48 Kacheln (Atlas etwa 20 % größer). Mehr Platz, sonst passen nur eng gefaltete Formen. Die feste Strecke bleibt 64 × 48. Mindestabstand ferner Wegteile 11,5 m, Rand 5 Kacheln.
- **Schlucht an der Brücke der Rechnung:** die Rechnung lässt den Lava-Sturz bei 48,4 bis 54,2 % der Strecke geschehen (`ZF_KO.bruecke` in 64-06). Bisher lag die gezeichnete Schlucht an irgendeiner geraden Stelle, der Sturz geschah also oft auf normalem Pflaster. Jetzt liegt die Schlucht bei 51,3 %. Die mittlere Kurven-Zone (42 bis 55 %) dreht deshalb nur in ihrer ersten Hälfte und läuft danach fast gerade (Radius ab etwa 20 m an der Brücke). Größe der Schlucht wechselt (Länge 0,5 bis 1,25 mal, Breite 0,86 bis 1,2 mal).
- **Lavasee:** je Seed keiner (verstreute Teiche wie bisher), einer oder zwei große Seen weit von Weg und Schlucht.
- **Vulkan:** an einem der beiden hinteren Ränder, zufällig unter den wegfernen Stellen.
- **Untergrund-Stimmung:** Glut, Asche, Rost, Schwefel, Basalt, Blut (Farb- und Sättigungsfaktor auf Boden, halb auf das Pflaster) und Relief (Höhe und Größe der Hügel).
- **Requisiten:** ein bis zwei Leitmotive (3-fach), ein bis zwei fast weg, Dichte 0,7 bis 1,5, Seiten-Vorliebe, 2 bis 5 Zuschauerabschnitte an zufälliger Lage.
- **Kamera:** der Regie-Halt (Tackle, Lava-Sturz) schneidet jetzt immer hart auf das Opfer, nicht nur bei mehr als 3 Einheiten Abstand.
- QA: `zfStreckeProbe()` nennt `erzeugt.form`, `untergrund`, `seen`; `zfIsoProbe().ziele` die Kamera-Ziele aller Läufer.

**Messung** (`node scripts/miss-strecken-verschiedenheit.mjs 60`, 60 Seeds, vorher → nachher): Paare mit ähnlicher Lage (IoU ab 0,5) 7,7 % → 1,6 %, ab 0,4 17,6 % → 6,6 %; mittlerer Formabstand 67° → 96°; Grundform-Klassen 6 → 14; Start-Raster 4×3: 11 → 12 von 12 belegt, Schlucht 8 → 10, Vulkan 4 → 6; Länge 138 bis 171 m statt 138 bis 155 m; kein Seed fällt mehr auf die feste Strecke zurück. Wächter prüft zusätzlich: Brücke zwischen 48,4 und 54,2 %, an der Brücke fast gerade, mindestens 7 Grundformen in 60 Seeds. Fingerabdruck GESAMT `651201f3ecfb` unverändert.

**Aufnahmen:** `/mnt/project-files/hoellenschlund-iso/seeds-v2/` (Kartenblatt 6 Seeds, Tackle und Lava-Sturz aus der echten App, `scripts/kartenblatt-zeitfahren-strecken.mjs`, `scripts/aufnahme-zeitfahren-tackle-13-12.mjs --strecke=`). Hinweis: der Messhebel `bahnKontakt("qa")` hält den Angreifer bis 48 m vom Opfer; auf gefalteten Strecken liegen beide dann weit auseinander im Bild und die Regie zeigt die Mitte. Für saubere Sturz-Bilder den Messhebel `__arena.bahnKontaktSturz()` nehmen (stellt im laufenden Rennen zwei Läufer dicht an die Brücke und erzwingt den Sturz; `AV_STURZ=1` im Aufnahmeskript): `sturz-blatt-2-*` und `sturz-blatt-5-*` in `seeds-v2/` zeigen Angreifer auf der Brücke und das Opfer im Fall über der Lava.

## Offen

Nur die Höllenschlund-Welt (1 von 11 Zeitfahr-Karten) nutzt den Generator. Die anderen zehn Karten laufen auf der Standardwelt mit fester Form und bräuchten dasselbe Verfahren (Folge-PR). TDM-Arenen: eigener Auftrag.
