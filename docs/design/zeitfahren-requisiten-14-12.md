# Zeitfahren: freigestellte Requisiten ohne Sockel (14.12.)

Chris, 14.12.: Die Strecke ist gemalt und fühlt sich gut an, die Requisiten (Eiskristall-Gruppen, Kisten, Felsnadeln, Bergwertungs-Bogen) stehen auf hellen Quader- und Kachel-Sockeln und wirken draufgeklebt.
Dieser Teil: **nur die Bilder** (Bestellung, Zuschnitt, Schatten, Platzierungsregeln). Der Einbau in die Welt (`arena-engine/61-09`) ist ein eigener Schritt eines anderen Threads.

## Was bestellt wurde

Je Gebiet (Höllenschlund, Frostpass, Wüstenpfad, Moorwald) dieselben 13 Teile, in `public/sprites/welten/zf-requisiten/<gebiet>/`:
`fels_klein`, `fels_gross`, `fels_spitz` (Nadel), `fels_breit` (flacher Brocken), `baum_a`, `baum_b`, `pflanze`, `busch`, `spez_a`, `spez_b` (je Gebiet: Eiskristall und Eisscholle, Lavakristall und Schädelhaufen, Rippenbogen und Obelisk, Riesenpilz und Grabkreuz), `bergwertung` (Bogen), `gipfel` (Marke), `zuschauer` (Moorwald entfällt, siehe unten).
Dazu vier **Gruppen**, aus den Einzelteilen zusammengesetzt (nur Spiegeln und Versetzen, kein Skalieren): `gruppe_felsen`, `gruppe_hang`, `gruppe_wald`, `gruppe_gebiet`.
Zu **jedem** Teil gehört `<name>_schatten.png` (weicher Standfleck, schwarz höchstens 45 % Deckkraft). `index.json` nennt Größe, Fußpunkt und Schatten-Anker, `quellen.json` die Herkunft.

Keine Figuren, keine Animationen. Die Zuschauer sind ruhende Bildchen (drei Gestalten), wie schon die `t_zuschauer_*` der Gebiete.

## Die Lehre dieser Bestellung (wichtig für jede weitere Requisiten-Bestellung)

- **`/create-image-pixen` ist für freistehende Teile unbrauchbar:** Es setzt fast jeden Gegenstand auf eine isometrische Platte oder schwebende Erdscholle, auch mit `no_background`, auch ohne `enhance_prompt`, und Verneinungen („kein Sockel“) machen es schlimmer (Platte, Ziegelquader). Nur „one large boulder“ und der Bogen kamen frei.
- **`/create-image-pixflux`** (`isometric=false`, `view=side`, `no_background`) liefert freistehende Teile mit natürlichem Fuß (Schneefleck, Sandhäufchen, Wurzeln). Alles Gebietsspezifische steht im Prompt, **nur positiv** beschreiben.
- **Immer ein Gegenstand je Bild.** Pläne im Plural („Gruppe“, „Cluster“) kamen immer auf Platten; Gruppen setzt `scripts/baue-zeitfahren-requisiten.py` zusammen.
- Zwei Fehlgriffe nach der Sichtung (Kaktus im Blumentopf, Busch im Leuchtkreis, Grabstein und Zuschauer mit Bild-Rahmen) wurden nachbestellt; die Moorwald-Zuschauer kamen auch beim dritten Mal mit Baumrahmen und entfallen (der Moorwald behält `zf-moorwald/t_zuschauer_*`).

Kosten: 71 Generationen (je 1), davon 16 für die Stilprobe mit `pixen`, 5 Nachbestellungen. Protokoll `data/generated/zeitfahren-requisiten-bestellung.json` (Proben tragen die Endung `_pixen`, `_probe`, `_v2`), Rohbilder `data/generated/zeitfahren-requisiten-roh/`, Skripte `scripts/pixellab-zeitfahren-requisiten-14-12.py` (Bestellung), `scripts/baue-zeitfahren-requisiten.py` (Zuschnitt, Gruppen, Schatten, `--bogen` für Kontaktbögen).

## Wie sie später platziert werden sollen

1. **Nichts auf freier Fläche.** Teile stehen dort, wo sie etwas erklären: Felsen an **Hängen und Kanten** (an der Seite der Bergzonen, an der Schluchtkante), Gruppen am **Wegrand** (innerhalb ein bis drei Meter neben dem Weg, nie darauf und nie auf der Brücke).
2. **Fußpunkt = Mitte unten**; der Schatten wird mit seinem Mittelpunkt auf den Fußpunkt gelegt und **vor** dem Teil gezeichnet. Teile weiter vorn (größeres Welt-y) liegen über denen dahinter.
3. **Maßstab nur ganzzahlig** (kein Skalieren, die Pixelgröße muss mit Gelände und Läufern übereinstimmen); Abwechslung über Spiegeln und die Wahl unter `fels_*`, `baum_*`.
4. **Dichte gering und ungleichmäßig:** Gruppen (`gruppe_*`) als Hauptmittel, Einzelteile zum Auffüllen; keine Reihen und kein Raster. `gruppe_hang` an steilen Zonen, `gruppe_wald` und `gruppe_gebiet` an flachen Wegrändern, `gruppe_felsen` an Engstellen.
5. **Bergwertung und Gipfel** stehen quer über dem Weg bzw. daneben kurz vor dem Gipfel (wie bisher `zf-berge/<k>_bergwertung|gipfel`); die neuen Teile ersetzen die Fassungen mit Sockel.
6. Teile mit Leuchten (Lava, Pilze, Lanterne) dürfen im Bild leicht glimmen, das macht die Engine, nicht das Bild.

## Sichtprüfung

Kontaktbögen auf dem echten Boden des Gebiets, mit Schatten, 2-fach vergrößert: `/mnt/project-files/requisiten-neu/<gebiet>.jpg`. Angesehen: kein Teil hat Platte, Sockel oder Rahmen; Bergwertung, Gipfel und Gruppen stehen auf dem Boden, als wären sie dort gemalt. Schwächen: `f_spez_b` (Eisscholle) ist flach gezeichnet, `h_zuschauer` und `w_zuschauer` tragen einen kleinen Glut- bzw. Sandhügel am Fuß.
