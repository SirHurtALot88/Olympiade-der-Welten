# Kern B1: Bühnen-Modul, TDM in der Raute (Bau, 12.12.)

Bauabschnitt B1 aus `docs/design/kern-konzept-12-12.md` (Abschnitt 4.6). Entscheidung Chris/PM 12.12.: die Iso-Sicht (Raute) ist gesetzt, die Tribünensicht kommt nicht ins Spiel.

**Nur Darstellung.** Der Rechenweg bleibt der alte (Replay von `tdmGefecht()` auf Leinwandpunkten 1240×470). Das neue Modul liest die Positionen beim Zeichnen und legt sie in die Raute. Wertungs-Fingerabdruck gleich Soll (Ergebnis im PR).

## Was gebaut ist

Neues Engine-Modul `arena-engine/61-00-kern-buehne-raute.js` (Etikett `kern`, in `reihenfolge.json` vor `61-01`).

| Baustein | Funktion | Inhalt |
|---|---|---|
| Kachelkarte | `kernKarteFuer(disc, variante)` | 28 × 18 Kacheln zu 1 m. Art je Kachel: Stein, Heimzone, Gastzone, Mittellinie, Anstoßkreis. Fester Tonwert je Kachel (eigener Hash, kein `rr()`). |
| Eine Umrechnung | `kernProjekt(kr, gx, gy)` | Boden in Metern → Bild. Die Ansicht steht als Tabelle (`KERN_ANSICHTEN`), heute nur `raute` (echte Isometrie, Kachel 2:1). `kernPunkt` (Leinwandpunkt der Simulation), `kernKoerper` (Körpermitte, 19 Punkte über dem Boden) und `kernTiefe` laufen alle darüber. Eine weitere Ansicht wäre ein Tabelleneintrag. |
| Tiefensortierung | `kernTiefeSortiert`, `kernRequisitenBis` | Wer weiter hinten steht (kleineres Bild-y am Fuß), wird zuerst gemalt. Figuren und Requisiten (vier Eck-Säulen mit Fackel) teilen sich eine Rangfolge, Gefallene liegen zuunterst. |
| Boden in Zwischenfläche | `kernBodenZeichnen` | Kacheln, Fugen, Zonen, Mauer, Tribüne einmal in eine unsichtbare Leinwand gemalt, je Bild nur kopiert. Neu gemalt wird nur bei neuer Größe, neuer Kulisse (Sand, Lava, Frost) oder wenn die Kachelbilder fertig geladen sind. |
| Totale | `kernKameraBauen` | Fester Ausschnitt: ganze Karte in der Leinwand, Platz oben für die Köpfe an der hinteren Ecke, unten für die Beschriftung. Kamera-Fahrten und Zoom sind B2. |

TDM zeichnet in `draw()` (`70-01`) über diese Funktionen: Boden, Blutflecken (Bodenmatrix), Frontlinie, Ziellinien, Ring und Figur an der Bildstelle, Pfeile, Schwebetexte (an der Bodenstelle der Figur verankert, WeakMap), Effekte (Stellen in Bildpunkte umgelegt), Zielansage-Marke. Ohne Raute (anderer Kampf-Modus, QA-Schalter `window.__arena.kernAnsicht("flach")`) laufen alle Zeilen mit denselben Zahlen wie vorher.

## Figuren und Richtungen

Vorhandene Sprites und Richtungen (S, O, W, N; West = Ost gespiegelt). `kernBlickWahl(kr, u)` nimmt die Richtung der Figur im Bild (Laufrichtung, im Angriff die zum Ziel, im Stehen die zum Gegner) und wählt über `blickAusWinkel()` (Hysterese in einer WeakMap neben der Figur) die nächste vorhandene Richtung. In der Raute laufen die Feldachsen flach (27°), deshalb zeigen O und W fast alles, S und N kommen bei Bewegungen quer dazu.

**Acht Richtungen später:** dort wird `BLICK_STUFEN` in `10-01` auf 8 gesetzt und nur `kernBlickWahl` fragt den Sektor ab. Die Zeichnung der Figur selbst bleibt unberührt.

Die Zeichenfunktion der Figur entscheidet die Blickrichtung aus `u.vx/u.vy`. Für den einen Aufruf bekommt sie eine Stellvertreter-Geschwindigkeit in der gewählten Richtung, die echte steht im `finally` wieder. Das Zeichnen läuft außerhalb des Simulationsschritts. Es gibt keine neuen Felder an Läufer- oder Spielerobjekten (WeakMaps und modulweite Listen).

## Entscheidungen im Bau

- **Anisotrope Zuordnung, ehrlich benannt.** Die Simulation spielt auf 1240×470 Punkten, die Karte ist 28×18 m (Konzept). Die Achsen werden darum unterschiedlich gestreckt (x 44 Punkte je Meter, y 26). Reine Darstellung. Mit B4/B5, wenn der Kern selbst in Metern rechnet, entfällt das.
- **Kürzel statt Name über dem Kopf.** In der Raute stehen Figuren im Gedränge übereinander; volle Namen staffelten sich weit nach unten. Das Kürzel (drei Buchstaben, Titel wie King/Lady/Officer übersprungen) liegt am Boden wie im Mockup. Vollständige Namen und Rollensymbol kommen mit dem HUD (B3).
- **Säulen außen an den Ecken.** Das Mockup stellt drei Säulen ins Feld. Das Spiel kennt keine Hindernisse im Feld (Bild = Wertung), darum stehen die vier Säulen außen an den Ecken. Sie zeigen die Tiefensortierung, behindern aber niemanden.
- **Kachelbild.** Das vorhandene Draufsicht-Bild (`boden_sand`, `boden_stein`, `boden_eis`) liegt in der Bodenebene (wie im Mockup, dort als „matschig“ vermerkt). Echte Iso-Kacheln bestellt der Kern-Plan bei PixelLab als Stilprobe; Mauer, Säulen und Publikum sind Platzhalter aus Code wie im Mockup.
- **Motor-Hash.** Die Engine-Datei ändert sich, damit ändert sich der Motor-Hash im Arena-Eingabe-Hash (jede Engine-Änderung tut das). Ein vor dem Deploy gerechneter Vorlauf wird neu gerechnet; auf der Wertung ändert sich nichts.

## Prüfungen

- Wertungs-Fingerabdruck: `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` gleich Soll.
- `tests/kern-buehne-raute.test.ts` (Umrechnung, Karte, Tiefe, Kürzel, Verträge), `tests/engine-module-konsistent.test.ts`, `tests/arena-sonden-schluessel.test.ts` (neue Sonde `kernAnsicht`).
- Sichtprüfung am aktuellen Spielstand (Abbild `live-save`, Chris' Team Death Peaches, Spieltag 6 mit TDM) bei 1920×1080 und 2560×1440, Gegenprobe alt/neu im selben Spiel über `kernAnsicht("flach")`.

## Offen (gehört zu späteren Bauabschnitten)

B2 Kamera (Fahrt, Zoom, freier Modus), B3 HUD (Turm, Fokuskarte, Spielverlauf, Rollensymbol), B4 Körper-Schicht in Metern, B5 Kern-Rechnung hinter dem Stempel, B6 Rolle und Waffe. Diagonale Richtungen und Iso-Kacheln brauchen PixelLab-Freigaben.
