# Zeitfahren: freigestellte Requisiten ohne Sockel, Iso-Ansicht (14.12.)

Chris, 14.12.: Die Strecke ist gemalt und fühlt sich gut an, die Requisiten (Eiskristall-Gruppen, Kisten, Felsnadeln, Bergwertungs-Bogen) stehen auf hellen Quader- und Kachel-Sockeln und wirken draufgeklebt. Danach: Die Seitenansicht aus #2258 wirkt flach, die Arena ist immer 2D-isometrisch.
Dieser Teil: **nur die Bilder** (Bestellung, Zuschnitt, Schatten, Platzierungsregeln). Der Einbau in die Welt (`arena-engine/61-09`) ist ein eigener Schritt eines anderen Threads.

## Was es gibt

Je Gebiet (Höllenschlund, Frostpass, Wüstenpfad, Moorwald) in `public/sprites/welten/zf-requisiten/<gebiet>/`, **isometrisch** (schräge Draufsicht, Oberseiten sichtbar), ohne Boden, Platte oder Sockel:
`fels_klein`, `fels_gross`, `fels_spitz`, `fels_breit`, `baum_a`, `baum_b`, `pflanze`, `busch`, `spez_a`, `spez_b` (je Gebiet: Eiskristall und Eisscholle, Lavakristall und Schädelhaufen, Turm und Obelisk, Riesenpilz und Grabkreuz), `bergwertung` (Bogen), `gipfel` (Marke), `zuschauer` (nur Frostpass und Wüstenpfad; Höllenschlund und Moorwald lassen die Zuschauer weg, jeder Versuch kam auf einer Platte oder in einem Rahmen zurück).
Dazu vier **Gruppen**, aus den Einzelteilen zusammengesetzt (nur Spiegeln und Versetzen, kein Skalieren): `gruppe_felsen`, `gruppe_hang`, `gruppe_wald`, `gruppe_gebiet`.
Zu **jedem** Teil gehört `<name>_schatten.png` (weicher Standfleck, schwarz höchstens 45 % Deckkraft). `index.json` nennt Größe, Fußpunkt und Schatten-Anker, `quellen.json` die Herkunft und die Ansicht.

Keine Figuren, keine Animationen. Die Zuschauer sind ruhende Bildchen (drei Gestalten).
Die erste Fassung (Seitenansicht, #2258) lässt sich mit `python3 -I scripts/baue-zeitfahren-requisiten.py --seite` aus den Rohbildern neu bauen.

## Die Lehre dieser Bestellung (wichtig für jede weitere Requisiten-Bestellung)

- **`/create-image-pixen` ist für freistehende Teile unbrauchbar:** Es setzt fast jeden Gegenstand auf eine Platte oder schwebende Erdscholle, auch mit `no_background`, auch ohne `enhance_prompt`; Verneinungen („kein Sockel“) machen es schlimmer.
- **`/create-image-pixflux`** liefert freistehende Teile. Seitenansicht (`isometric=false`, `view=side`) kommt fast immer sauber, **Iso** (`isometric=true`, `view=low top-down`) bekommt oft eine Platte oder einen rautenförmigen Bodenfleck.
- **Immer ein Gegenstand je Bild**, nur positiv beschreiben. Gruppen setzt das Bauskript zusammen.
- **Platten und Flecken schneidet das Bauskript weg** (keine neuen Generationen nötig):
  - `PLATTE` (Schnitt auf Höhenanteil, optional Farbe und Öffnen dünner Restlinien): Frost-Baum A und -Zuschauer, Höllen-Busch und -Gipfel, Wüsten-Turm und -Zuschauer, Moor-Grabkreuz.
  - `FLECK`: helle Sand- und Moosflecken werden zum Bodenton des Gebiets abgedunkelt und am Rand weich ausgeblendet (Wüste: alle Teile mit Sandfleck, Moorwald: alle mit Moos, Höllen-Bogen).
  - Nicht schneidbar und ersetzt: Höllen-Bogen und Wüsten-Fels (neu bestellt mit „grimy, dark fantasy, gritty“), Höllen-Zuschauer (entfällt).

Kosten: 127 Generationen (je 1), davon 16 Stilprobe mit `pixen`, 52 für die Iso-Fassung, der Rest Nachbestellungen. Protokoll `data/generated/zeitfahren-requisiten-bestellung.json` (Proben tragen die Endungen `_pixen`, `_probe`, `_v2`), Rohbilder `data/generated/zeitfahren-requisiten-roh/`, Skripte `scripts/pixellab-zeitfahren-requisiten-14-12.py` (Bestellung), `scripts/baue-zeitfahren-requisiten.py` (Zuschnitt, Schnitte, Flecken, Gruppen, Schatten, `--bogen` für Kontaktbögen).

## Wie sie später platziert werden sollen

1. **Nichts auf freier Fläche.** Teile stehen dort, wo sie etwas erklären: Felsen an **Hängen und Kanten** (Seite der Bergzonen, Schluchtkante), Gruppen am **Wegrand** (ein bis drei Meter neben dem Weg, nie darauf und nie auf der Brücke).
2. **Fußpunkt = Mitte unten**; der Schatten liegt mit seinem Mittelpunkt auf dem Fußpunkt und wird **vor** dem Teil gezeichnet. Teile weiter vorn (größeres Welt-y) liegen über denen dahinter.
3. **Maßstab nur ganzzahlig** (kein Skalieren, die Pixelgröße muss zu Gelände und Läufern passen); Abwechslung über Spiegeln und die Wahl unter `fels_*`, `baum_*`.
4. **Dichte gering und ungleichmäßig:** Gruppen als Hauptmittel, Einzelteile zum Auffüllen; keine Reihen, kein Raster. `gruppe_hang` an steilen Zonen, `gruppe_wald` und `gruppe_gebiet` an flachen Wegrändern, `gruppe_felsen` an Engstellen.
5. **Bergwertung und Gipfel** stehen quer über dem Weg bzw. daneben kurz vor dem Gipfel (wie bisher `zf-berge/<k>_bergwertung|gipfel`, die Fassungen mit Sockel ersetzen).
6. Leuchtende Teile (Lava, Pilze, Laternen) dürfen leicht glimmen; das macht die Engine.

## Sichtprüfung

Kontaktbögen auf dem echten Boden des Gebiets, mit Schatten, 2-fach: `/mnt/project-files/requisiten-neu/final-iso-<gebiet>.jpg`. Angesehen: kein Teil hat Platte, Sockel oder Rahmen; Teile stehen auf Fleck oder im Boden. Schwächen: Höllenschlund und Moorwald haben keine Zuschauer; Moorwald-Bogen ist braun statt moosgrün, oben goldene Ringe; manche Höllen-Teile (Bäume, Pflanze, Busch) sehen wie Lava-Kegel und Stümpfe aus, die Vielfalt ist gering.

## Einbau in die Welt (14.12.)

Alle vier Gebiete (Frostpass, Wüstenpfad, Moorwald, Höllenschlund) laufen über denselben Setzer; Tor, Zwischenzeit-Tafel und Zentrum bleiben draußen (eigener Schritt). `ZFH_GEBIET.frostpass.req` (`zfHReq`, Modul `arena-engine/61-09`) lädt die 17 Teile samt Schatten (`r_<name>`, `r_<name>_s`); `zfHReqSetzen` setzt sie, `zfHPropZeichnen` zeichnet den Schatten mit der Mitte auf dem Fußpunkt vor dem Teil (und deckt ihn mit hinter Hängen ab, 61-10).
- Regeln: nur Zellen Rand/Ebene, mindestens 4,7 vom Weg, nie in der Schlucht; Maßstab immer 1; feste Hashes (kein `rr()`), Dichte wechselt abschnittsweise (nie ein Raster). Hänge (Neigung > 9) bekommen `gruppe_hang`, `fels_gross`, `fels_spitz`; Engstelle an der Schlucht `gruppe_felsen`, `fels_breit`; flacher Wegrand Gruppen und Bäume, weiter weg Büsche; Zuschauer sparsam (alle 4,2 m).
- Berge: `r_bergwertung` quer über den Weg, `r_gipfel` daneben, `fels_spitz`/`fels_gross`/`gruppe_hang` an den Hängen.
- Entfallen im Frostpass: die alten `t_tanne/kristall/knochen/statue`, die Start-Fackeln und die Sockel-Fassungen `zf-berge/f_*`. **Bleiben bewusst**: Tor, Zwischenzeit-Tafel und Zentrum (`tor.png`, `tafel.png`, `zentrum.png`), die selbst auf Sockeln stehen; sie sind nicht Teil dieser Bestellung.
- Sonde: `window.__arena.zfIsoWelt("frostpass").requisiten` zählt Gruppen, Einzelteile, Hangteile.
- Aufnahme: `scripts/aufnahme-zeitfahren-hoehen-13-12.mjs <ordner> <praefix> --welt=frostpass --zeiten=2,30,50 --canvas=1 --cvgroesse=1920x1080` (Berg: zusätzlich `--rundfahrt=1 --typ=bergig`). Nur Darstellung, Fingerabdruck gleich (GESAMT 651201f3ecfb).
- **Halt-Regel (Koordinator 14.12.):** Fußpunkt plus halbe Breite müssen auf Boden (Rand/Ebene) liegen, nichts über Weltrand, Schlucht, See, Weg oder Klippe (Höhensprung > 90 Bildpunkte); je Stelle bis zu sechs Versuche.
- **Für jeden Seed und Streckentyp** (Chris 14.12.): der Setzer liest nur die erzeugte Strecke (Weg, Zellentypen, Höhe), nicht den Typ. Geprüft über 6 Seeds × flach/bergig (zwei Profile)/Kopfstein/Dirt × 4 Gebiete: 7 bis 16 Teile je Strecke, alle Teile des Satzes kommen vor. Bewusst nicht: Höllenschlund ohne Baum_b/Pflanze/Busch (Lava-Kegel-Look, ersetzt durch Schädelhaufen und Felsen), Moorwald und Höllenschlund ohne neue Zuschauer (Moor entfällt, Hölle behält die alten ohne Sockel; im Moor sind die alten sockelig und werden nicht gesetzt).
- Kontaktbogen: `/mnt/project-files/requisiten-einbau/kontaktbogen-*.jpg` (4 Gebiete × 3 Strecken: flach, Kopfstein, bergige Rundfahrt).
- **Wüstenpfad, Sandstein-Würfel begrenzt (Koordinator 14.12. 18:27):** `fels_gross`, `fels_breit`, `fels_klein`, `gruppe_felsen`, `gruppe_hang` wirken wie Kisten. `ZFH_GEBIET.wuestenpfad.reqBlock` erlaubt davon höchstens 3 je Strecke, mindestens 18 Zellen auseinander; sonst setzt `zfHReqSetzen` einen Ersatz (Felsnadel, Palme, Kaktus, Busch, tote Bäume). Geprüft an 24 Strecken (6 Seeds × flach/bergig/Kopfstein/Dirt): nie mehr als 3.
- **Helle Sandflecken unter Gruppen:** `FLECK_GRUPPE` in `scripts/baue-zeitfahren-requisiten.py` dunkelt den Fleck der Wüsten-Gruppen auf den Bodenton und blendet ihn weich aus (wie bei den Einzelteilen).
- Moorwald: die grün leuchtenden Teile auf dem Bogen sind die Zwischenzeit-Tafeln (`tafel.png`), keine alten `t_*`-Teile; sie bleiben bis zum Schritt Tor/Tafel/Zentrum.
