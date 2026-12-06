# Arena-Engine in Modulen (seit 05.12.)

`public/mockups/battle-mode.engine.js` (eine async-IIFE, ~80.000 Zeilen) wird **aus den Modulen in diesem
Ordner zusammengesetzt**. Die Module sind Textabschnitte, keine eigenständigen JS-Module: aneinandergehängt
ergeben sie die Gesamtdatei **Byte für Byte**. Wertung, Fingerabdruck und Eingabe-Hash des Vorlaufs
(`lib/battle/arena-eingabe-hash.ts`) hängen nur an der Gesamtdatei und bewegen sich durch den Schnitt nicht.

## Arbeitsregel

1. **Engine nie direkt bearbeiten**, sondern das Modul hier. Danach:
   `node scripts/engine-zusammensetzen.mjs` und **beide** committen (Modul + Gesamtdatei).
2. Der Wächter `tests/engine-module-konsistent.test.ts` (fährt `engine-zusammensetzen.mjs --pruefen`) wird rot,
   wenn Module und Gesamtdatei auseinanderlaufen oder ein Modul über 8.000 Zeilen wächst.
3. **Merge-Konflikt** in Modul und Gesamtdatei: nur das Modul auflösen, dann `node scripts/engine-zusammensetzen.mjs`
   (überschreibt die Gesamtdatei samt Konfliktmarken), beides `git add`.
4. **Alter Branch, der noch die Gesamtdatei bearbeitet hat:** `git merge origin/main`, dann
   `node scripts/engine-zerlegen.mjs` — es übernimmt den Stand der Gesamtdatei in die Module (auch mit
   Konfliktmarken: die landen dann im betroffenen Modul, dort auflösen, danach `engine-zusammensetzen.mjs`).
   Zum Schluss `node scripts/engine-zusammensetzen.mjs --pruefen` und `git diff --stat arena-engine/`:
   es dürfen nur die Module wandern, deren Bereich der Branch angefasst hat.

## Grenzen und Anker

Die Grenzen stehen in `reihenfolge.json`, nicht als Marken in der Engine: je Modul ein **Anker** (Anfang einer
Zeile nahe am Modulbeginn, in der Gesamtdatei genau einmal am Zeilenanfang) und **davor** (so viele Zeilen über
dem Anker gehören noch zum Modul, meist die `// ====`-Linie). Ankerzeile und `davor`-Zeilen also nicht ändern
oder verschieben; sonst Anker im Manifest nachziehen. Neues Modul = neuer Manifest-Eintrag an der passenden
Stelle, dann `node scripts/engine-zerlegen.mjs`. **Nichts zwischen Modulen umsortieren**, solange die
Gesamtdatei bytegleich bleiben soll; Umsortieren ist eine Wertungsfrage (Fingerabdruck-Abnahme).

## Welches Modul enthält was

Die Reihenfolge folgt den Chassis-Schichten der Engine (Motor, Schritt, Zeichnen, Bedienung), nicht den
Disziplinen. Eine Disziplin steckt deshalb meist in 4 bis 8 Modulen (Spalte rechts: wo sie hauptsächlich sitzt).

| Modul | Inhalt |
|---|---|
| `00-kern-start-bilder-requisiten` | IIFE-Kopf, Stopp-Zustand, `setzeFont`, Bildladen, SPRITES/B_SPRITES, Kopf-Zeichner, Handrequisiten Hockey/Heben/Schach/Eis/Tennis, Rüstung/Trikot/Beine/Haare umfärben |
| `10-figur-baukasten` | `BAU` (Modell je Spieler), Höhenkorrektur, VOLLBILD |
| `11-figur-pixel-requisiten` | PixelLab-Figuren, Requisiten je Disziplin (`DISZIPLIN_PROP`), `zeichneSpriteKoerper` |
| `20-kern-regeln-arena-chassis` | Skill-Schema, KURS, SQUAD/OPP, Brücke zur App, REC/Archetypen, Kontakt, Slots je Disziplin, Oberflächen, Traits, Mutator, Formkarten, `aufEignung`, ARENA_ART, Rezepte, Battlefield-Domination |
| `30-feldspiel-chassis` | (Kommentar Bühne-Chassis), FELDSPIEL_ART, Spielzeit-Regel, NBA2K-Eingriffe, Kurven, Taktik-Karte, Bewegung, Spacing, Laufwege |
| `31-feldspiel-regeln-basketball-hockey` | SLOTS, Eishockey Torwart/Puck/Check, Puste, Strafen, Hockey-Wall/Endphase, Basketball-Puste/-Defense, Hockey-Rollen |
| `32-feldspiel-shootouts-goalline` | Hockey-Shootout, Basketball-Dreier-Shootout, Football-Goal-Line (je Motor + Anzeige) |
| `33-feldspiel-wert-torwart-football` | `feldspielWert`, `istHockey`/…, Torwart, Bully, Football Downs/Snap/Rollenlotterie/NFL-Motor |
| `34-feldspiel-live-engine` | `initFeldspielLive`, Deckung, Ballaktion, Wurf, Freiwürfe, Schiri, Pass, Teamfouls, Hockey-Schuss, `stepFeldspielLive`, `stepFeldspiel` |
| `35-feldspiel-hud-zeichnen` | Feldspiel-HUD, Eisfläche, Tor/Korb, `bodenFeldspiel`, `zeichneFeldspiel`, Feld-Kamera, Basketball-Effekte |
| `40-buehne-chassis` | Folterbank (Breaking), I-Spy-Fundorte, BUEHNE_ART, Duell-Logik, Wertungsmodus Bühne, Schach-Uhr, Wettessen-Mauer, Fechten-Format, `bauBuehne` |
| `41-disziplin-heben-sandsack` | Gewichtheben-Rundenrechner, Sandsack-Finale (alle Wege), Trage-Pose, Flag-10-Schicht |
| `42-disziplin-ispy-motor` | I-Spy-Tick-Rechner, Knack-Motor V2, Räume, `baueSchatzsuche` |
| `43-disziplin-breaking-motor` | Breaking Gauntlet, Tag-Team-1v1 und dessen Anzeige |
| `44-buehne-schritte` | `stepBuehne`, Kür, Cypher, Heben, Schach, Fechten, Tennis, I-Spy, Wettessen (`step*`), Bühnen-HUD, `bodenBuehne` |
| `45-buehne-bilder-tennis-fechten-ispy-wettessen` | Team-Feier, Bühnenbilder Showcase/Tennis/Wettessen/I-Spy/Eis/Fechten, Broadcast-Optik, Teilnehmerbilder |
| `46-buehne-bilder-showcase-eis-heben-schach-breaking` | Talentshow und Acts, Eis-Duett, Gewichtheben-, Schach-, Breaking-Bühnenbild |
| `50-ui-aufstellung-ki-spaehen` | Aufstellung (`renderList`/`renderBoard`), Formatleiste, KI-Schlachtplan, Spähen, `renderOpp`, `renderProfile` |
| `51-kern-leinwand-zustand-zufall-build` | Leinwand `cv`/`ctx`, Laufzeitzustand (`U`, `t`), Zufall `seed`/`rr`, `baueEinheit`, `build()` |
| `52-kampf-mechanik-wertung` | TDM-Respawn, Wirkung aus Attributen, Kontrollpunkte, Zielansage, Projektile, Führung, `stepSim`, WERTUNG_CHASSIS |
| `60-bahn-zeit-hud` | Angezeigte Zeit, Bahn-HUD |
| `61-boden-kulissen` | Arena-Boden, Takeshi-Fallen/-Route, HYROX-Boden, Zeitfahren-Strecke/-Kamera, Climbing-Wand |
| `62-bahn-chassis` | BAHN_FLAGS, BAHN_ART, WERTUNG_RENNEN/…, Kamera, Oval der Staffel, Stationsduell |
| `63-bahn-formate-spurt-staffel-hatz-hyrox` | Takeshi-Kurs, `bauSpurt`, Übergabe, Staffel-Pakete, Gelände, Rennplan, Hatz, HYROX |
| `64-bahn-canyon-und-schritte` | Climbing-Canyon-Motor, `stepSpurt`, `stepStaffel`, `stepParcours`, `stepClimbing`, `stepZeitfahren`, `stepHuerden` |
| `65-bahn-zeichnen-canyon-spurt` | Canyon zeichnen + HUD-Profil, `zeichneSpurt`, Streckenband |
| `70-ui-effekte-zeit-livestand` | Skill-Effekte, Zeit-Dehnung, Sendungsrahmen, Render-Interpolation, Live-Stand |
| `71-ui-hud-einlauf-bedienung` | HUD-System, `loop()`, Einlauf, Kaderleiste/Endstand, Bedienseiten (Fokus, Rennplan, Zielansage), Alternativ-Rechner |
| `80-minidm-leinwand-reset-serie` | Mini-DM auf der Leinwand, `reset()`, Steuerknöpfe, `serieVon` |
| `81-pod-battlefield` | Battlefield-Pod, Domination mit fünf Punkten |
| `82-pod-tdm-gefecht` | TDM-Gefecht, Kampf-Zielwahl, Best of 3, Replay |
| `83-pod-minidm-ffa` | Mini-DM als 4-Team-FFA |
| `84-pod-bahn` | Bahn im Pod-Format (Vier-Team-Rennen) |
| `90-sonden-protokoll-export` | Mess-Sonden, `spieleDisziplin`, Serien, Spieltags-Ansicht, `window.__arena`, Bootstrap |

Disziplin → Hauptmodule: Hockey 31, 34, 33, 30 · Basketball 34, 30, 31, 35 · Football 33, 30, 32 · Breaking 46, 43, 44, 40 ·
I-Spy 42, 45, 44 · Climbing 65, 64, 62 · Takeshi 64, 62, 61, 63 · TDM 82, 52 · Battlefield 81, 51, 82, 20 · Staffel 63, 64, 60 ·
Spurt 63, 62, 64 · Zeitfahren 61, 65, 64 · Mini-DM 83, 71 · Gewichtheben 41 · Schach 40, 44, 46 · Eiskunstlauf 44, 46 ·
Tennis/Fechten 44, 40, 45 · Wettessen 45, 40, 44 · Showcase 46, 45. Messsonden aller Disziplinen: 90.
