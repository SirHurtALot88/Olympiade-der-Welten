# Zeitfahren: Kamera ruhiger und besser (19.12.)

Auslöser: Chris, 19.12.: „Die Figuren ruckeln, die Kamera hängt hinterher, der Zoom ist zu stark, es gibt keine Minikarte, Strg+Mausrad soll zoomen, ein Knopf soll zurück zur geführten Kamera bringen. Kamera muss noch deutlich besser werden.“ Nur Anzeige: Wertung, Fingerabdruck und Spielstand bleiben unberührt.

## Ursachen und Lösung

| Meldung | Ursache (nachgemessen) | Lösung |
|---|---|---|
| Figuren ruckeln | Die Spielrechnung läuft in festen Schritten (bei Tempo 1 etwa 15 je Sekunde). Die Render-Interpolation (`viMische`, 70-01) mischte die Läufer zwischen zwei Schritten, die Iso-Kamera aber nicht: alle vier Bilder sprang sie, dazwischen glitt die Figur (Sägezahn, 2,4 px Sprung bei 0,7 px Gleiten je Bild). | Die Kamera (x, y, Maßstab) wird mitgemischt. Nicht bei freier Kamera (Maus) und nicht bei einem Schnitt (Sprung über 2,5 Einheiten). |
| Kamera hängt hinterher | Die glatte Verfolgung (4 je Sekunde) hinkt bei gleichem Tempo immer um Tempo/4 hinterher: im Mittel 29 logische Pixel (etwa 45 px bei 1080p). | Folgerate 5 je Sekunde und Vorhalt: das Tempo des Gefilmten (aus seiner eigenen Bildlage, geglättet) mal 1/5 s wird zum Ziel addiert. `ZF_KAM_FOLGE`, `ZF_KAM_LEAD` in 61-09. Der Weg voraus bleibt im Bild. |
| Zoom zu stark | Stufen 24/48/72/96 sprangen hart. | Stufen mittel 42, nah 56, Tackle 72 (Totale bleibt 24). Der Maßstab gleitet in etwa 0,3 s (`zfIsoK.T`). |
| Strg+Mausrad | gab es nicht (Mausrad schiebt die Kamera). | Strg+Rad (und Zwei-Finger-Zoom am Touchpad) ändert den Wunschzoom `zfIsoK.zoomF` zwischen 55 % und 190 %, rastet nahe 100 % ein, wirkt auch in der Pause, bleibt über Schnitte und Etappen. |
| Knopf | gab es nicht. | In der Kartenzeile: „KAMERA GEFÜHRT“ (grau, nur Hinweis) bzw. „GEFÜHRTE KAMERA“ (gelb), sobald Zoom, freie Kamera oder ein Dauerfokus aktiv ist. Klick setzt Zoom und freie Kamera zurück und gibt an die Auto-Regie. |
| Keine Minikarte | Die Karte sitzt links unten und ist DOM-Blöcken des HUD (Spieler-Spalten, Kopf) ausgeliefert, sie kann dahinter verschwinden. | `zfIsoKarteLage`: die HUD-Blöcke (`.oly-hud-erlebnis > .hud`) werden alle 250 ms gemessen; die Karte nimmt den ersten freien Platz: links unten, sonst rechts unten, sonst kleiner. In der Testansicht (Battle Arena) ist die Karte links unten frei; ein künstlicher Block im HUD schiebt sie nach rechts. Im echten Spieltag-HUD nicht eigens gesichtet. |

## Messung (Motor-Seite, 1920×1080, Tempo 1, 25 s)

- Rauschen der Figur im Bild (Lage minus gleitender Mittelwert über 9 Bilder): Median 0,48 → 0,01 px, 90. Perzentil 1,41 → 0,15 px (logische Leinwandpixel).
- Nachlauf entlang der Laufrichtung: Kamera 18 px hinter dem Läufer → 11 px vor ihm (gewollter Weg-voraus-Vorsprung), Streuung kleiner.
- Skript-Abnahme `abnahme-zeitfahren.mjs --gebiet=frostpass --typ=bergig --saat=7`: Nähe, Blick, Kamera, Weg grün. Fingerabdruck gleich Soll.

Wächter: `tests/zeitfahren-kamera.test.ts` (Wortlaut der fünf Haken). Bilder und Video: `/mnt/project-files/abnahme/kamera-19-12/`, Paket `/mnt/project-files/abnahme/2026-12-19-kamera-19-12-frostpass-bergig-s7/`.

## Offen

- Kein Zoom zur Mausposition (zoomt um die Bildmitte beziehungsweise den Gefilmten).
- Die Bildrate der Cloud-Aufnahme (Software-Zeichnen, 4 bis 10 Bilder/s) taugt nicht, um das Ruckeln im Video zu beurteilen; maßgeblich ist die Messung oben und Chris' Rechner.
