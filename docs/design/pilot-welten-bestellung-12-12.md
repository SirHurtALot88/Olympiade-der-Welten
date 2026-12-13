# Pilot-Welten: Kernsatz bestellt und zusammengesetzt (12.12.)

Auftrag: für die drei Pilot-Welten aus `docs/design/welten-und-hindernisse-12-12.md` (Orbitalring Kranz-7, Himmelsfeste, Höllenschlund) je einen Kernsatz, der eine abwechslungsreiche Zeitfahren-Strecke trägt, dazu die Liga-Schicht einmal. Keine Figuren, keine Animationen.

## Verbrauch

Rahmen von Chris (12.12.): höchstens 272 Generationen, bei 260 stoppen. Konto vorher 2672,05, nachher 2540,05 = **132 Generationen** (Protokoll `data/generated/pilot-welten-bestellung.json`, Skripte `scripts/pixellab-pilot-welten-12-12.py` und `scripts/pilot-welten-teile.py`, Rohbilder `data/generated/pilot-welten-roh/`). Der Stopp bei 260 wurde nie erreicht.

| Paket | Generationen | Inhalt |
|---|---:|---|
| Liga-Schicht | 7 | Startrampe, Zeitmessbogen, Zwischenzeit-Tafel, Kameradrohne, Absperrung, Banner (neutralgrau zum Umfärben), Weltentor |
| Orbitalring Kranz-7 | 40 | Bodensatz (4 Typen × 4 Varianten, 10) + Weg-Autotiles (18 Kacheln, 10) + 3 Höhenteile + 5 Hindernisse + 8 Deko + 2 Zuschauergruppen, 2 Nachbestellungen |
| Himmelsfeste | 44 | gleiche Stückliste, 6 Nachbestellungen |
| Höllenschlund | 41 | gleiche Stückliste, 3 Nachbestellungen |
| gesamt | 132 | 159 Dateien unter `public/sprites/welten/` |

Preise: Bodensatz `create-tiles-pro` 10, Weg-Autotiles (`tile_feature roads`, 18 Kacheln mit Kantenmaske) ebenfalls 10, Requisit `create-image-pixen` je 1 (bis 96 × 64 Punkte).

## Stückliste je Welt

- **Boden:** Orbital Gitterdeck, Hullplatte, Magnetplatte (Zehrboden), Leck ins All (Gefahr). Himmel Marmor, Wolke (Zehrboden), Glasboden (Gefahr); der vierte Typ (Abgrund) lieferte Schloss-Miniaturen und wurde nicht abgelegt. Hölle Asche, Basalt, Aschedüne (Zehrboden), Lava (Gefahr).
- **Weg:** je Welt 18 Pfad-Autotiles (gerade, Kurven, T, Kreuz, Enden, Vollplatte) mit Kantenbits N=1 O=2 S=4 W=8 im Index (`maske`). Die Platten tragen eine Dicke (Wand sichtbar), wirken als erhöhter Steg auf flachem Umland.
- **Höhe:** Block (Deckel 48 × 24 plus Wand 24), Klippenecke, Rampe (steigt nach hinten links, gespiegelt nach hinten rechts).
- **Hindernisse:** Trugwand in zwei Fassungen (echt und trügerisch: Schott/Hologramm, Marmorwand/Lichtvorhang, Basalttor/Rauchtor), Sperrblock, Schmalsteg, ein Taktgerät (Laserraster, Lichtschranke des Urteils, Flammendüse).
- **Deko (je 8):** Orbital Schleuse, Leitungen, Warnlampe, Fenster ins All, Kryotank, Antenne, Hydrokultur, Frachtgreifer. Himmel Wolkenbank, Säule, Glocke, Engelsstatue im Verfall, Lichtbrunnen, Harfenautomat, Waage, Urteilstafel. Hölle Lavafall, Schädelpfeiler, Feuerkessel, Kettenbündel, Knochenhaufen, Dämonenstatue, Käfig, Schwefelquelle.
- **Publikum:** je Welt zwei Zuschauergruppen (Orbital Alien/Putzroboter/Astronaut und Roboter-Fans; Himmel Engel und Putten; Hölle Zombie/Imp/Skelett und Dämon/Höllenhund/Geist).

## Nachbearbeitung

`scripts/pilot-welten-nachbereiten.py`: Alpha hart (0/255), auf Umriss zuschneiden, Fußpunkt = Mitte der Standfläche (Breite/2, Höhe minus Breite/4; Schmalsteg und Absperrung Bildmitte; Bodenkacheln (24,24), Wegkacheln (24, Deckelmitte)), Ablage `public/sprites/welten/<welt>/<teil>.png`, Herkunft `public/sprites/welten/quellen.json`, Index `public/sprites/welten/index.json` (Teil, Typ, Fußpunkt, Größe, Kacheln).

**Sockel:** In diesem Satz malte `pixen` keine Gras-/Erdflecken unter die Teile, sondern Plinthen und Sockel als Teil des Objekts (Schädelpfeiler, Dämonenstatue). Sie wurden bewusst nicht abgeschnitten, weil sie die Standfläche der Kachel zeigen. Ausnahme: ein Prompt mit Weltwort („infernal pit“) malte um die Hölle-Zuschauer eine ganze Lavaszene; diese zwei Gruppen wurden ohne Weltbaustein neu bestellt.

## Beispielstrecken und Kontaktbogen

`scripts/pilot-welten-strecke.py` setzt je Welt 20 × 12 Kacheln zusammen: Weg mit Autotiles, Höhenstufe aus sechs Blöcken mit Rampe hinauf und herunter, Zehrfläche und Gefahrenfläche mit Schmalsteg, vier Hindernisse, neun Deko-Teile, zwei Zuschauergruppen, Liga-Schicht und zwei Figuren (abu-t, arabelle-stormtide). Ablage der Bilder: `public/sprites/welten/vorschau/<welt>-strecke.png` und `<welt>-kontaktbogen.png`.

## Erkenntnisse

- Der Prompt-Baustein einer Welt wirkt auch auf Hindernisse und Höhenteile: „celestial fortress above the clouds“ malte Schlosstürme auf jeden Block. Für Himmel gekürzt, danach sauber. Für Menschengruppen und Schmalsteg den Weltbaustein weglassen bzw. „nothing around it“ schreiben.
- Das Wort „walkway/bridge“ mit Geländer ergibt Klumpen; ein einzelner flacher Balken „nothing around it“ ergibt einen lesbaren Steg.
- Zwei Aufträge brachen mit `Connection reset by peer` ab, ohne dass das Konto sich änderte (Beleg im Protokoll: `gen_vorher` = `gen_nachher`); sie wurden einmal neu bestellt (Befehl `neu`, alter Eintrag bleibt als `@v1`). Ein Auftrag mit Kontoänderung wird nie neu bestellt.
- Tile-Sets haben eine Außenlinie je Kachel; auf großer Fläche entsteht ein sichtbares Gitter.

## Offen

- Nur Zeitfahren-Kern. Brücke/Geländer/Treppe (4 Teile je Welt laut Konzept 6.2), Wahrzeichen, Effekte (Lava-Flackern) und Hindernis-Zustände fehlen.
- Weg und Umland haben in der Hölle wenig Kontrast; ein hellerer Pfadton wäre eine Neubestellung des Weg-Satzes (10 Generationen).
- Wolkenbank (Himmel) hat ein Gesicht in der Wolke und ist das schwächste Teil.
