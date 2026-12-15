# Schräge Aktionsbilder (angriff, treffer, tod): Leseprüfung 15.12.

Auftrag (Chris 15.12.): Die Diagonalen der Aktionen nachholen; Figuren ohne PixelLab-Figur bleiben außen vor; Menschenkader zuerst.
Schritt 1 ist eine reine Leseprüfung (nur GET, **0 Generationen**): `scripts/figuren-diagonalen-aktionen-pruefung.py`.
Rohabzug und Auswertung: `/mnt/project-files/diagonalen/auswertung-15-12.json` (je Figur und Art die Richtungen laut Index und laut PixelLab).

## Ergebnis

**Bei PixelLab liegt nichts Fertiges, das nur geladen werden müsste.** Für alle 388 Figuren stimmen die Richtungen bei PixelLab genau mit dem Index (`diagonalDirs`) überein. Auch Gruppen, die nicht im Index stehen, tragen keine schrägen Aktionsbilder. Alles, was fehlt, muss bestellt werden.

| Art | Figuren mit beiden Diagonalen | nur eine | keine | Aufträge (je Richtung) |
|---|---:|---:|---:|---:|
| angriff | 183 | 6 | 198 | 402 |
| treffer | 157 | 0 | 230 | 460 |
| tod | 181 | 4 | 202 | 408 |

Summe 1.270 Aufträge (je Figur, Art und Richtung SO/NO; SW und NW werden gespiegelt). `__schiri` zählt nicht mit; eine Figur hat jeweils keine Gruppe der Art.

**Menschenkader D-P: vollständig.** Alle 14 Figuren (Lilithara, Amber, Bubblegrim, Devlish, Rahel, Camille, Alyssa, Ithuriel, Vision, Flimmera, Lithara, Tyriana, Runo, Seraphene) haben Angriff, Treffer und Tod in Südost und Nordost. Im Live-Abbild ist D-P das einzige menschliche Team.

## Kosten (gerechnet, nicht gebucht)

Regel aus #2237: Bildhöhe bis 92 px = 1 Generation je Auftrag, ab 96 px = 2; gemessen im Mittel 1,37 je Auftrag bei 16 Bildern (angriff, tod); treffer hat 8 Bilder und kostet 1.

| Umfang | Aufträge | Generationen | mit 25 % Reserve |
|---|---:|---:|---:|
| Kader-Figuren der 32 Teams (166 Figuren mit PixelLab-Figur, ohne D-P schon fertig) | 546 | rund 673 | rund 840 |
| Alle 387 Figuren mit PixelLab-Figur | 1.270 | rund 1.570 | rund 1.960 |

Guthaben am 15.12. 13:03 UTC: 1.644 von 5.001. Der Kader-Teil passt, alle 387 würden das Konto nahezu leeren.

## Bestellweg

Vorhanden: `scripts/figuren-bestelle-diagonalen.py <slug> <art> <richtung>` (genau ein POST je Aufruf, an die bestehende Gruppe, Modus pixminimax) und Treiber-Vorbild `figuren-bestelle-diagonalen-lauf-206.py`. Es fehlen die Texte: Für Angriff, Treffer und Tod braucht jede Figur einen eigenen Text (Südost: Vorderansicht, Nordost: von hinten) aus ihrem Originalbild; `figuren-diagonalen-texte.json` hat sie nur für 18 Figuren. Anders als beim Laufen reicht kein gemeinsamer Standardtext, weil der Angriff die eigene Waffe zeigen muss.

## Vorschlag

1. Probe an einer Kader-Figur ohne Diagonalen (3 Aufträge höchstens: angriff SO, treffer SO, tod SO, rund 4 Generationen), PM-Sichtung in der Arena, dann Halt.
2. Danach nach Kader-Teams in Gruppen, je Gruppe ein Aufruf, Reihenfolge nach Einsatz (TDM, Mini-DM, Takeshi, Battlefield).
