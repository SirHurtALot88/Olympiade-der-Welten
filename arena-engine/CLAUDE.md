# Arena-Engine in Modulen (seit 05.12., Feinschnitt je Disziplin 06.12., Phase 2 Schritt 1 bis 3 06.12.)

**Darstellung: immer 2D-isometrisch** (Chris, 13.12.): Iso-Raute mit Höhenstufen, Welt größer als der Schirm, Regie-Kamera (`docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html`, Kern `arena-engine/61-00`). Nie eine flache Seiten- oder Draufsicht bauen, auch nicht im Mockup; an der alten flachen Bühne nichts verschönern, nur Blocker beheben und den Rest im Bericht melden.

`public/mockups/battle-mode.engine.js` (eine async-IIFE, ~80.000 Zeilen) wird **aus den Modulen in diesem
Ordner zusammengesetzt**. Die Module sind Textabschnitte, keine eigenständigen JS-Module: aneinandergehängt
ergeben sie die Gesamtdatei **Byte für Byte**. Wertung, Fingerabdruck und Eingabe-Hash des Vorlaufs
(`lib/battle/arena-eingabe-hash.ts`) hängen nur an der Gesamtdatei und bewegen sich durch den Schnitt nicht.

## Erst die Leseliste, dann lesen

```
node scripts/engine-zusammensetzen.mjs --liste <disziplin>     z. B. hockey, zeitfahren, takeshi, schach, ispy, minidm
```

zeigt drei Blöcke: **EIGEN** (Code nur dieser Disziplin, zuerst lesen und dort arbeiten), **CHASSIS** (gemeinsam mit den
anderen Disziplinen desselben Chassis; nur lesen, wenn der Auftrag das Chassis berührt) und **KERN** (alle Disziplinen; nur
gezielt mit grep). Ein Arena-Auftrag liest also EIGEN ganz und den Rest höchstens stellenweise. Zwei Agenten an zwei
Disziplinen arbeiten in verschiedenen EIGEN-Dateien; wer ein CHASSIS- oder KERN-Modul ändert, trifft alle Disziplinen dieses
Bereichs (Fingerabdruck aller betroffenen Disziplinen prüfen).

## Arbeitsregel

1. **Engine nie direkt bearbeiten**, sondern das Modul hier. Danach:
   `node scripts/engine-zusammensetzen.mjs` und **beide** committen (Modul + Gesamtdatei).
2. Der Wächter `tests/engine-module-konsistent.test.ts` (fährt `engine-zusammensetzen.mjs --pruefen`) wird rot,
   wenn Module und Gesamtdatei auseinanderlaufen, ein Modul über 8.000 Zeilen wächst, ein Modul kein Etikett
   `disziplinen` trägt oder hier eine `.js`-Datei liegt, die `reihenfolge.json` nicht kennt.
   **Mathe (29.12.):** `Math` in der Engine ist die deterministische Fassung aus `00-04-kern-mathe.js` (erzeugt von
   `scripts/erzeuge-arena-engine-mathe.mjs`), damit jeder Browser wie Node rundet. Kein `**`, keine neue
   `Math`-Funktion ohne Fassung dort (Wächter `tests/arena-engine-mathe.test.ts`).
3. **Merge-Konflikt** in Modul und Gesamtdatei: nur das Modul auflösen, dann `node scripts/engine-zusammensetzen.mjs`
   (überschreibt die Gesamtdatei samt Konfliktmarken), beides `git add`.
4. **Alter Branch, der noch die Gesamtdatei oder alte Modulnamen bearbeitet hat** (vor dem 05.12. bzw. vor dem
   Feinschnitt vom 06.12. mit 34 Modulen wie `31-feldspiel-regeln-basketball-hockey.js`): `git merge origin/main`,
   Konflikte nur in der **Gesamtdatei** lösen (alte Module mit Konflikt „deleted by them“ einfach `git rm`), dann
   `node scripts/engine-zerlegen.mjs --alte-entfernen` -- es übernimmt den Stand der Gesamtdatei in die neuen Module und
   löscht Modul-Dateien, die das Manifest nicht mehr kennt. Zum Schluss `node scripts/engine-zusammensetzen.mjs --pruefen`
   und `git add -A arena-engine/`; `git diff --stat origin/main -- arena-engine/` zeigt nur die Module, deren Bereich
   der Branch angefasst hat.

## Grenzen, Anker, Etiketten

Die Grenzen stehen in `reihenfolge.json`, nicht als Marken in der Engine: je Modul ein **Anker** (Anfang einer
Zeile nahe am Modulbeginn, in der Gesamtdatei genau einmal am Zeilenanfang) und **davor** (so viele Zeilen über
dem Anker gehören noch zum Modul, meist die `// ====`-Linie). Ankerzeile und `davor`-Zeilen also nicht ändern
oder verschieben; sonst Anker im Manifest nachziehen. Neues Modul = neuer Manifest-Eintrag an der passenden
Stelle (mit `disziplinen`), dann `node scripts/engine-zerlegen.mjs`. **Nichts zwischen Modulen umsortieren**, solange die
Gesamtdatei bytegleich bleiben soll; Umsortieren ist eine Wertungsfrage (Fingerabdruck-Abnahme).

`disziplinen` je Modul: Disziplin-IDs (eigener Code), ein Chassis-Name aus `chassis` (`feldspiel`, `buehne`, `bahn`,
`kampf`) oder `kern`. Ein Modul mit mehreren IDs (z. B. `00-02`, `11-02`, `45-10`) ist für jede davon EIGEN.

**Rezept-Tabellen je Disziplin:** `FELDSPIEL_ART`, `BUEHNE_ART` und `BAHN_ART` sind an den Disziplin-Schlüsseln
geschnitten: `30-01`/`40-03`/`62-01` tragen den Kopf (`const …_ART={`), danach je Disziplin ein Modul mit genau ihrem
Eintrag (`30-02-basketball-art` … `62-06-takeshi-art`); der Eintrag davor bzw. das folgende Modul schließt das Objekt.
Diese Module sind für sich kein gültiges JS (wie alle Module hier); beim Bearbeiten Klammern und Kommas am Ende
des Eintrags stehen lassen. `ARENA_ART` (TDM, Mini-DM, Battlefield) liegt ganz in `20-04`.

## Disziplin → eigene Module (EIGEN)

| Disziplin | Module |
|---|---|
| basketball | `30-02` art, `30-07` NBA2K/Kurve/Bewegung (auch Chassis), `31-03` Puste, `31-05` Puste/Defense, `32-02` Dreier-Shootout, `35-06` Korb/Linien/Effekte/Ton/HUD-Verlaufstext, `61-32` Iso-Halle, `61-33` Dreier auf der Iso-Halle (zwei Teilbilder ueber `cfg.fenster`, Kern `61-30`), `71-03` Skillkarte der HUD-Spielerkarte (hash-aus) |
| football | `30-03` art, `32-03` Goal-Line, `33-02` Downs/Snap/NFL/WERTUNG_FOOTBALL/Spielerwert/Live-Schritt/Feld/Ball, `33-05` Zusammenschnitt-Regie (Anzeige), `61-31` Iso-Feld, `61-34` Goal Line Iso (`?feldiso=0` alt) |
| hockey | `00-02` Schläger, `30-04` art, `30-06` Schussablauf, `31-02` Torwart/Puck/Check, `31-03` Puste, `31-04` Strafen/Wall/Endphase, `31-06` Torwart-Regel, `31-07` Rollen, `32-01` Shootout, `33-01` Wert/Torwart/Bully, `34-02` Schuss gezeigt = gebucht, Bully, WERTUNG_HOCKEY (+Shootout), `35-02` Eisfläche |
| gewichtheben | `00-02` Hantel, `40-04` art, `40-16` Lasten/Schicht-Format, `41-01` Rundenrechner, `41-02` Sandsack Weg C, `41-03` Sandsack-Präsentation, `41-04` Schicht, `44-04` Schritt, `45-07` Boden/Tafel, `46-05` Wertung/Bühnenbild/Lampe/Teambank (alt, `?hebeniso=0`), `46-15` Iso-Lager (Standardbild) |
| showcase | `11-02` Requisiten, `40-05` art, `45-02` Bühnenbild-Logik/Boden, `46-01` Talentshow/Acts |
| eiskunstlauf | `00-02` Kufe/Programme, `40-06` art, `40-21` Bau (auch Bühne), `44-02` Kür/Sturz, `45-08` Eisfläche, `46-02` Duett-Bühne, `46-19` Stören/Dazwischengehen/Krach |
| breaking | `40-01` Folterbank, `40-07` art, `43-01` Motor (Gauntlet, Tag-Team), `44-03` Cypher/Zweierpaar/Cypher-Bühne, `46-11` Iso-Kerker (Standard-Ansicht, Rückweg ?breaking=alt, nur Anzeige) |
| wettessen | `40-08` art, `40-20` Mauer, `44-09` Schritt/Bühnenbild, `45-15` Teilnehmer/Menü/Zonen, `45-16` Iso-Band (Standardbild), `46-18` Stören/Klauen/Duell |
| speed-schach | `00-02` Schachuhr, `40-09` art, `40-18` Uhr, `44-05` Schritt/Restpunkte/Mini-Brett-Pin, `45-11` Broadcast, `46-06` Bühnenbild (alt, `?schachiso=0`), `46-13` Iso-Saal (Standardbild) |
| i-spy | `11-02` Lupe, `40-02` Räume/Fundorte, `40-10` art, `42-01` Motor, `42-02` gemeinsame Rätsel, `42-03` Stören/Duell/Beschützen, `44-08` Schritt/Teilnehmerbild, `45-06` Escape-Room |
| tennis | `11-02` Schläger, `40-11` art, `40-14` Aufschlag/Druck, `44-07` Schritt/Platz/Zeichnen, `45-10` Nahansicht, `45-11` Broadcast, `46-12` Iso-Platz (Standardbild, `?tennisiso=0` alt) |
| fechten | `11-02` Degen, `40-12` art, `40-21` Fechten-Format (auch Bühne), `44-06` Schritt/Treffer-Treppe/Bühnenbild, `45-10` Nahansicht, `45-11` Broadcast |
| spurt (Hatz, HYROX) | `11-02` Spikes, `61-03` HYROX-Halle, `61-05` Boden (auch Bahn), `62-02` art, `63-04` Säule/Stationsbestzeit/Stationsduell-Tafel/Spikes, `63-08` Hatz, `63-09` HYROX, `64-07` Hürden-Schritt/Joker/Fotofinish |
| time-trial | `11-02` Weste, `61-06` Boden/Strecke/Gelände/Weste/Rampe/ZZ-Tafel/Geist, `62-03` art, `64-06` Schritt/Messpunkte/Zieleinlauf/Startfolge, `71-06` Fokus |
| climbing | `61-07` Wand/Kulisse, `62-04` art, `64-01` Canyon-Motor/Schritt/Griff-Block/Balance/Duelldruck/Kreuzungsgriffe, `65-01` Canyon zeichnen/HUD/Balance-Ring |
| staffel | `11-02` Stab, `61-08` Oval-Boden, `62-05` art, `62-08` Oval/Stab/Wechsel-Tafel, `63-03` Kurve/Übergabe/Marke/Paare/Beine im Bau, `63-06` Bilanz/Kurve/Beine/ganze Runde/WERTUNG_STAFFEL, `64-03` Schritt/Wechsel/Zieleinlauf/Feier/Live-Stand, `65-06` Iso-Ansicht (Standardbild, `?staffelAnsicht=alt` alt) |
| takeshis-castle | `11-02` Startnummer, `61-02` Fallen, `61-04` Route/Boden/Startnummer/Nerven-Leiste/Burgpunkte, `62-06` art, `63-01` Kurs je Saison, `64-04` Schritt/Gedränge/Ausscheiden |
| tdm | `82-01` Kampf-Zielwahl (mit Mini-DM), `82-02` Gefecht/Best of 3/Verdrahtung/Ziellinien/Live-Stand; Motor im Kampf-Chassis `52-01`, Rezept in `20-04`; gezeichnet in der Raute über `61-00` (Aufruf in `draw()`, `70-01`) |
| mini-dm | `80-01` Leinwand/Rundenshow-Zustand, `82-01` Kampf-Zielwahl, `82-06` Kampf-Rollen (mit Battlefield), `83-01` FFA (Motor, Abnahme, interaktiv) |
| battlefield | `81-01` Pod (Einstiege, Gefecht je Ort, Domination 5), `82-03` Replay, `82-06` Kampf-Rollen (mit Mini-DM); Domination-Grundlage in `20-04` |

## Gemeinsame Module (CHASSIS und KERN)

| Etikett | Module |
|---|---|
| feldspiel | `30-01` Kopf FELDSPIEL_ART, `30-05` Zustand/Spielzeit, `30-07` NBA2K/Kurve/Bewegung/Spacing, `30-08` Laufwege/bauFeldspiel, `31-01` Slots, `31-03` Puste, `33-01` feldspielWert, `34-01` Live-Engine (Ballaktion, Wurf, Pass), `34-03` Bewegung/stepFeldspiel, `35-01` HUD, `35-03` Boden, `35-05` Zeichnen/Kamera, `62-07` (rezepteNachziehen fuer alle Rezept-Tabellen) |
| buehne | `30-01` Kommentar, `40-03` Seitenrand/Kopf BUEHNE_ART, `40-13` Duell-Logik, `40-15` Tauziehen/TEILNEHMER, `40-17` Inhalt/Dauer/Strategie, `40-19` Wertung ein Maß/Wertungsmodus, `40-21` bauBuehne (Rumpf), `44-01` stepBuehne (Rumpf) + duellEnthuellungMelden, `44-10` HUD/Boden, `45-01` Team-Feier, `45-09` zeichneBuehne, `45-11` Duell-Broadcast, `46-04` Wertungstabelle, `83-02` Messung |
| bahn | `20-02` Kontakt-Regler, `60-01` Zeit/HUD, `61-05` bodenSpurt, `62-01` Kopf BAHN_ART, `62-07` Chassis/WERTUNG_RENNEN/Kamera, `62-09` Stationsduell/laeuferXY, `63-02` bauSpurt (Rumpf), `63-07` tempoVon/Rennplan, `64-02` stepSpurt (Rumpf), `64-08` bahnOben/bahnY, `65-02` zeichneSpurt (Rumpf), `83-02` Messung, `84-01` Pod-Rennen |
| kampf | `20-04` ARENA_ART/Domination, `52-01` Kampf-Mechanik/stepSim, `60-01` updateHud, `61-01` bodenArena, `71-07` Zielansage |
| kern | `00-01` Start/Bilder, `00-03` Umfärben, `00-04` Mathe, `10-01` BAU, `11-01` Pixel-Figuren, `11-03` Sprite-Körper, `20-01` Skill-Schema/Kader, `20-02` Kontakt, `20-03` Slots/Traits/Mutator/Formkarten, `20-05` Sozial-Baustein (Freund/Rivale), `50-01` Aufstellung/KI/Spähen, `51-01` Leinwand/Zufall/build, `52-02` Wertungstabelle, `61-00` Kern-Bühne B1 (Raute: Kachelkarte, eine Umrechnung Boden→Bild, Tiefensortierung, Boden in Zwischenfläche; nur Darstellung, bisher TDM), `61-01` Boden/Kulisse/Ton, `61-50` Klangkulisse aller Disziplinen, `70-01` Effekte/Zeit/Live-Stand, `71-01` HUD-System, `71-02` Vereine/Score-Bug-Wappen/Aufschlüsselung, `71-05` Bedienung, `71-08` Kader/Endstand/Alternativ, `80-02` reset/Serie, `90-01` Einfluss-Sonden, `90-02` Spiel-Protokoll, `90-03` window.__arena (gemeinsame Sonden)/Bootstrap |

Die genaue Inhaltsangabe je Modul steht im Feld `inhalt` in `reihenfolge.json` (und in der Ausgabe von `--liste`).

## Was gemeinsam bleiben musste (Stand 06.12.)

Der Schnitt ist bytegleich (Weg a): ein Modul ist immer ein zusammenhängender Abschnitt der Gesamtdatei. Wo Code
mehrerer Disziplinen in EINER Funktion steht, bleibt er im Chassis: `updateHudBuehne` (`stepBuehne`/`bauBuehne`: Phase 2 Schritt 2),
`stepSpurt`/`zeichneSpurt`/`bauSpurt` (Rumpf; Disziplin-Zweige: Phase 2 Schritt 2), der gemeinsame Rumpf der Feldspiel-Live-Engine
(`entscheideBallaktion`, `stepFeldspielLive`; Disziplin-Blöcke: Phase 2 Schritt 2), `stepSim` (Kampf), die Endstände und die
gemeinsamen Sonden in `window.__arena` (disziplineigene: Phase 2 Schritt 3).
Umsortieren über Modulgrenzen (Weg b) wurde bewusst nicht gemacht: die IIFE hat ~1.500 Top-Level-`const`/`let`
(Temporal Dead Zone beim Verschieben), Registrierungen mit Reihenfolge-Wirkung (z. B. die Bahn-/Bühnen-Anmeldung in
`83-02`, der Bootstrap am Ende) und jede Byte-Änderung bewegt den Eingabe-Hash des Vorlaufs. Der Nutzen (weniger
Dateien je Disziplin) ist klein gegenüber dem Risiko; Plan für später: `docs/design/offene-punkte-backlog.md` (#12).

## Phase 2 (Stand 06.12.)

Erledigt: Schritt 1 (function-Deklarationen je Disziplin), Schritt 2 (Disziplin-Zweige aus Bühne, Bahn, Feldspiel), Schritt 3
(disziplineigene Sonden in `sondenX()` je EIGEN-Modul, eingemischt per `...sondenX()` in `90-03`). Gemeinsam bleiben die
HUD-Funktionen (`updateHudBahn`, `updateHudBuehne`, Feldspiel-HUDs). Verlauf, Tabellen und Nachweise je Schritt:
`docs/design/engine-aufteilung-06-12.md`.

- **Neue Sonde einer Disziplin:** in deren `sondenX()` eintragen (nicht ins Literal in `90-03`) und die Schlüsselliste in
  `tests/fixtures/arena-sonden-schluessel.json` nachziehen. Eine Disziplin ohne `sondenX` bekommt eine neue Funktion am Ende
  ihres EIGEN-Moduls, eine `...sondenX(),`-Zeile in `90-03` und einen Eintrag in `SONDEN_JE_DISZIPLIN` im Wächter.
- **Engine-Änderung ohne Wertungsabsicht:** Fingerabdruck gleich Soll, rho ohne Cache bytegleich (`--ohne-cache`), Scope- und
  `rr()`-Zählprüfung (Vorlage der Hilfsskripte im Verlaufsdokument).
