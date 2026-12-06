# Arena-Engine in Modulen (seit 05.12., Feinschnitt je Disziplin 06.12., Phase 2 Schritt 1 bis 3 06.12.)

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
| basketball | `30-02` art, `30-07` NBA2K/Kurve/Bewegung (auch Chassis), `31-03` Puste, `31-05` Puste/Defense, `32-02` Dreier-Shootout, `35-06` Korb/Linien/Effekte/Ton/HUD-Verlaufstext, `71-03` Attribut-Einfluss |
| football | `30-03` art, `32-03` Goal-Line, `33-02` Downs/Snap/NFL/WERTUNG_FOOTBALL/Spielerwert/Live-Schritt/Feld/Ball |
| hockey | `00-02` Schläger, `30-04` art, `30-06` Schussablauf, `31-02` Torwart/Puck/Check, `31-03` Puste, `31-04` Strafen/Wall/Endphase, `31-06` Torwart-Regel, `31-07` Rollen, `32-01` Shootout, `33-01` Wert/Torwart/Bully, `34-02` Schuss gezeigt = gebucht, Bully, WERTUNG_HOCKEY (+Shootout), `35-02` Eisfläche |
| gewichtheben | `00-02` Hantel, `40-04` art, `40-16` Lasten/Schicht-Format, `41-01` Rundenrechner, `41-02` Sandsack Weg C, `41-03` Sandsack-Präsentation, `41-04` Schicht, `44-04` Schritt, `45-07` Boden/Tafel, `46-05` Wertung/Bühnenbild/Lampe/Teambank |
| showcase | `11-02` Requisiten, `40-05` art, `45-02` Bühnenbild-Logik/Boden, `46-01` Talentshow/Acts |
| eiskunstlauf | `00-02` Kufe/Programme, `40-06` art, `40-21` Bau (auch Bühne), `44-02` Kür/Sturz, `45-08` Eisfläche, `46-02` Duett-Bühne |
| breaking | `40-01` Folterbank, `40-07` art, `43-01` Motor (Gauntlet, Tag-Team), `44-03` Cypher/Zweierpaar/Cypher-Bühne |
| wettessen | `40-08` art, `40-20` Mauer, `44-09` Schritt/Bühnenbild, `45-15` Teilnehmer/Menü/Zonen |
| speed-schach | `00-02` Schachuhr, `40-09` art, `40-18` Uhr, `44-05` Schritt/Restpunkte/Mini-Brett-Pin, `45-11` Broadcast, `46-06` Bühnenbild |
| i-spy | `11-02` Lupe, `40-02` Räume/Fundorte, `40-10` art, `42-01` Motor, `44-08` Schritt/Teilnehmerbild, `45-06` Escape-Room |
| tennis | `11-02` Schläger, `40-11` art, `40-14` Aufschlag/Druck, `44-07` Schritt/Platz/Zeichnen, `45-10` Nahansicht, `45-11` Broadcast |
| fechten | `11-02` Degen, `40-12` art, `40-21` Fechten-Format (auch Bühne), `44-06` Schritt/Treffer-Treppe/Bühnenbild, `45-10` Nahansicht, `45-11` Broadcast |
| spurt (Hatz, HYROX) | `11-02` Spikes, `61-03` HYROX-Halle, `61-05` Boden (auch Bahn), `62-02` art, `63-04` Säule/Stationsbestzeit/Stationsduell-Tafel/Spikes, `63-08` Hatz, `63-09` HYROX, `64-07` Hürden-Schritt/Joker/Fotofinish |
| time-trial | `11-02` Weste, `61-06` Boden/Strecke/Gelände/Weste/Rampe/ZZ-Tafel/Geist, `62-03` art, `64-06` Schritt/Messpunkte/Zieleinlauf/Startfolge, `71-06` Fokus |
| climbing | `61-07` Wand/Kulisse, `62-04` art, `64-01` Canyon-Motor/Schritt/Griff-Block/Balance/Duelldruck/Kreuzungsgriffe, `65-01` Canyon zeichnen/HUD/Balance-Ring |
| staffel | `11-02` Stab, `61-08` Oval-Boden, `62-05` art, `62-08` Oval/Stab/Wechsel-Tafel, `63-03` Kurve/Übergabe/Marke/Paare/Beine im Bau, `63-06` Bilanz/Kurve/Beine/ganze Runde/WERTUNG_STAFFEL, `64-03` Schritt/Wechsel/Zieleinlauf/Feier/Live-Stand |
| takeshis-castle | `11-02` Startnummer, `61-02` Fallen, `61-04` Route/Boden/Startnummer/Nerven-Leiste/Burgpunkte, `62-06` art, `63-01` Kurs je Saison, `64-04` Schritt/Gedränge/Ausscheiden |
| tdm | `82-01` Kampf-Zielwahl (mit Mini-DM), `82-02` Gefecht/Best of 3/Verdrahtung/Ziellinien/Live-Stand; Motor im Kampf-Chassis `52-01`, Rezept in `20-04` |
| mini-dm | `80-01` Leinwand/Rundenshow-Zustand, `82-01` Kampf-Zielwahl, `83-01` FFA (Motor, Abnahme, interaktiv) |
| battlefield | `81-01` Pod (Einstiege, Gefecht je Ort, Domination 5), `82-03` Replay; Domination-Grundlage in `20-04` |

## Gemeinsame Module (CHASSIS und KERN)

| Etikett | Module |
|---|---|
| feldspiel | `30-01` Kopf FELDSPIEL_ART, `30-05` Zustand/Spielzeit, `30-07` NBA2K/Kurve/Bewegung/Spacing, `30-08` Laufwege/bauFeldspiel, `31-01` Slots, `31-03` Puste, `33-01` feldspielWert, `34-01` Live-Engine (Ballaktion, Wurf, Pass), `34-03` Bewegung/stepFeldspiel, `35-01` HUD, `35-03` Boden, `35-05` Zeichnen/Kamera, `62-07` (rezepteNachziehen fuer alle Rezept-Tabellen) |
| buehne | `30-01` Kommentar, `40-03` Seitenrand/Kopf BUEHNE_ART, `40-13` Duell-Logik, `40-15` Tauziehen/TEILNEHMER, `40-17` Inhalt/Dauer/Strategie, `40-19` Wertung ein Maß/Wertungsmodus, `40-21` bauBuehne (Rumpf), `44-01` stepBuehne (Rumpf) + duellEnthuellungMelden, `44-10` HUD/Boden, `45-01` Team-Feier, `45-09` zeichneBuehne, `45-11` Duell-Broadcast, `46-04` Wertungstabelle, `83-02` Messung |
| bahn | `20-02` Kontakt-Regler, `60-01` Zeit/HUD, `61-05` bodenSpurt, `62-01` Kopf BAHN_ART, `62-07` Chassis/WERTUNG_RENNEN/Kamera, `62-09` Stationsduell/laeuferXY, `63-02` bauSpurt (Rumpf), `63-07` tempoVon/Rennplan, `64-02` stepSpurt (Rumpf), `64-08` bahnOben/bahnY, `65-02` zeichneSpurt (Rumpf), `83-02` Messung, `84-01` Pod-Rennen |
| kampf | `20-04` ARENA_ART/Domination, `52-01` Kampf-Mechanik/stepSim, `60-01` updateHud, `61-01` bodenArena, `71-07` Zielansage |
| kern | `00-01` Start/Bilder, `00-03` Umfärben, `10-01` BAU, `11-01` Pixel-Figuren, `11-03` Sprite-Körper, `20-01` Skill-Schema/Kader, `20-02` Kontakt, `20-03` Slots/Traits/Mutator/Formkarten, `50-01` Aufstellung/KI/Spähen, `51-01` Leinwand/Zufall/build, `52-02` Wertungstabelle, `61-01` Boden/Kulisse/Ton, `70-01` Effekte/Zeit/Live-Stand, `71-01` HUD-System, `71-02`/`71-04` Einlauf, `71-05` Bedienung, `71-08` Kader/Endstand/Alternativ, `80-02` reset/Serie, `90-01` Einfluss-Sonden, `90-02` Spiel-Protokoll, `90-03` window.__arena (gemeinsame Sonden)/Bootstrap |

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

## Phase 2, Schritt 1 (06.12.): reine `function`-Deklarationen umsortiert (150 Module)

Erlaubt und gemacht ist nur das, was die Semantik nicht berühren kann: **Top-Level-`function`-Deklarationen der IIFE**
(gehoben, beim Betreten der IIFE schon initialisiert, also TDZ-frei; `"use strict"`, keine doppelten Namen, kein
`eval`/`toString` auf Funktionen) samt ihrem direkt darüber stehenden Kommentar. Kein `const`/`let`, keine Registrierung,
kein Funktionsrumpf wurde bewegt oder geändert; geprüft maschinell (Folge aller Nicht-Funktions-Statements identisch,
Menge der Funktionstexte identisch, Menge der nicht leeren Zeilen identisch) und über den Fingerabdruck (gleich Soll).
- **Zusammengelegt** (reine Funktionsmodule an das Haupt-Modul ihrer Disziplin angehängt): Bühnenbilder `45-03`/`45-12`
  -> `44-07` (Tennis), `45-13` -> `44-06` (Fechten), `45-05` -> `44-09` (Wettessen), `45-14` -> `44-08` (I-Spy),
  `46-07` -> `44-03` (Breaking), `45-04` -> `45-02` (Showcase), `46-03` -> `46-05` (Heben), `35-04` -> `35-06`
  (Basketball), `64-05` -> `64-01` (Climbing), `63-05` -> `61-06` (Zeitfahren).
- **Aus gemeinsamen Modulen in die eigenen gezogen** (nur Funktionen, die nachweislich nur eine Disziplin aufruft):
  `bully`, `WERTUNG_HOCKEY(_SHOOTOUT)` -> `34-02`; `WERTUNG_FOOTBALL` -> `33-02`; `WERTUNG_STAFFEL` -> `63-06`;
  `liveStandStaffel` -> `64-03`; `hudVerlaufTextBasketball` -> `35-06`; `zeichneTdmZiele`, `tdmLiveStand` -> `82-02`;
  `verdrahteSchachPin`, `buehneMaxRestPunkte` -> `44-05`; `zeichneTrefferTreppe` -> `44-06`; `zeichneTeambank` -> `46-05`.
- **Grenzen neu gezogen** (ohne Byte-Bewegung): der TDM-Gefecht-Teil von `82-01` gehört jetzt zu `82-02` (Mini-DM liest
  ihn nicht mehr), der Staffel-Teil von `63-04` zu `63-06` (`63-04` ist nur noch Spurt); `71-06` ist nur noch Zeitfahren.
- **Bewusst NICHT verschoben:** Funktionen, die direkt neben ihren `const`/`let` stehen (z. B. Requisiten in `00-02`/`11-02`
  neben `*_HAND`, `bfPod*` neben `BF_POD_FORMAT`, Format-Wähler in `62-09`, `fechtPerioden*` in `52-01` neben
  `FECHT_PERIODEN_*`), und Funktionen, die gemeinsamer Code für alle Disziplinen aufruft (z. B. `aktualisiereTdmNotizen`,
  `spielzeitHebenAnwenden`, `aktualisiereIspyHud`). Hinweis: `fechtPerioden*` (52-01) liegt im Kampf-Modul; 52-01 trägt
  deshalb zusätzlich das Etikett `fechten`, damit Leseliste und Messcache-Schlüssel von Fechten es enthalten.
- **Nachweise:** Fingerabdruck gleich Soll (GESAMT `7149de1b9551`, alle Schutzsummen), `miss-alle-disziplinen.mjs --node 8
  --ohne-cache` für Hockey, Tennis, Staffel, TDM bytegleich zu vorher, Paritäts- und Quelltext-Tests grün, Browser-Smoke
  am Live-Abbild (Bilder `docs/design/engine-phase2-06-12/`). Der Eingabe-Hash des Vorlaufs bewegt sich (neue Engine-Bytes):
  ein vor dem Deploy vorgerechneter, noch nicht gebuchter Spieltag wird beim Buchen als Divergenz erkannt, der Vorlauf
  wird erzwungen neu gerechnet (`lib/season/arena-matchday-resolve-service.ts`) und liefert dasselbe Ergebnis.
- Hilfsskripte des Umzugs (Analyse, Verschieben mit Prüfung) lagen nur im Scratchpad; Schritt 2 (Disziplin-Zweige aus
  `stepBuehne`/`stepSpurt`/`bauBuehne`/`zeichneSpurt`/Feldspiel-Live-Engine) und Schritt 3 (`window.__arena` je Disziplin)
  sind offen (Backlog #12).

## Phase 2, Schritt 2 (06.12.): Disziplin-Zweige aus `stepBuehne` und `bauBuehne` (nur Bühne)

Die Disziplin-Zweige der beiden Bühnen-Chassis-Funktionen stehen jetzt als eigene `function` im EIGEN-Modul der Disziplin;
der Rumpf ruft sie an derselben Stelle mit einem Einzeiler auf (`stepBuehne` 839 -> 137 Zeilen, `bauBuehne` 871 -> 404).
Regel dabei: Rumpf verbatim verschoben (nur Einrückung), Bedingungen gleichwertig umgestellt (`if(A&&B){x} else if(A){y}`
-> `if(A)f()` mit `if(B){x} else {y}` in f), Locals der Chassis-Funktion als Parameter, keine neuen Felder, kein neuer
`rr()`; Rückkehrpunkte als `if(art.X){ f(...); return; }`. Geprüft je Disziplin mit Fingerabdruck (gleich Soll), einer
Scope-Prüfung (kein freier Name im neuen Rumpf war vorher ein Local der Chassis-Funktion) und rho ohne Cache (bytegleich).
- **stepBuehne -> Enthüllung je Disziplin:** `hebenEnthuellungMerken/-Melden` (`44-04`), `gauntletEnthuellungMerken/-Melden`
  (`44-03`), `kuerEnthuellungSchwebe/-Melden` (`44-02`), `showcaseEnthuellungMelden` (`46-01`), `ispyEnthuellungMelden`
  (`44-08`), `wettessenMauerMelden` (`44-09`). Die if/else-Kette steht im Rumpf (Reihenfolge = Vorrang); der letzte Zweig
  (Auftritt, `wettBuendel`) fängt auch Showcase vor dem ersten `stepShowcase()` und bleibt deshalb im Chassis.
- **Duell (Schach/Tennis/Fechten):** der gemeinsame Zweig ist `duellEnthuellungMelden(u,r)` in `44-01` (Führungswechsel,
  Zugzeile, „Brett entschieden“); die Einzelteile liegen bei der Disziplin: `schachEnthuellungEntscheiden` (S-F2/S-F1),
  `schachEnthuellungFlagg` (`44-05`), `fechtenEnthuellungTreffer/-Periode` (`44-06`), `tennisEnthuellungBreak`,
  `tennisDruckMelden` (`44-07`).
- **bauBuehne:** `kuerBuehneBauen` (Duett-Fusion, Startreihenfolge, `44-02`), `showcaseBuehneBauen` (`46-01`),
  `fechtenStaffelBauen`, `fechtenGefechtAuswerten` (Treffer/Mensur/Los, das eine `rr()` an derselben Stelle, `44-06`),
  `schachBrettAuswerten` (`44-05`), `tennisPunkteVergleichen`, `tennisDoppelBilden` (`44-07`). Heben, Gauntlet und
  I-Spy riefen schon eigene Bau-Funktionen.
- **Bewusst im Chassis geblieben:** `setz()` in `bauBuehne` (Schach-Uhr, Tennis-Marge, Fechten-/Showcase-Felder sind mit
  dem einen `rr()` je Durchgang verflochten, Closure über ~15 Locals), die gemischten Ternär-Ketten (Schweber, `versuchBig`,
  Zugzeile, `brettText`), `updateHudBuehne` und `buehneZwischenstandStarten` (Ternär-Ketten je Anzeige-Element).

## Phase 2, Schritt 2 (06.12.): Disziplin-Zweige aus `stepSpurt`, `bauSpurt` und `zeichneSpurt` (Bahn)

Die Disziplin-Zweige der drei Bahn-Chassis-Funktionen stehen jetzt als eigene `function` im EIGEN-Modul der Disziplin; der
Rumpf ruft sie an derselben Stelle mit derselben Bedingung als Einzeiler auf (`stepSpurt` 1.330 -> 780 Zeilen, `zeichneSpurt`
1.005 -> 636, `bauSpurt` 505 -> 371). Regel wie bei der Bühne: Rumpf verbatim (nur Einrückung), Locals der Chassis-Funktion als
Parameter (keiner wird im neuen Rumpf beschrieben), keine neuen Felder, kein neues `rr()` (Zahl der `rr()`-Aufrufe im AST
gleich); Schleifen-Sprünge bleiben im Chassis (`if(...){ f(...); continue; }` bzw. `break`). Geprüft je Disziplin mit
Fingerabdruck (gleich Soll), Scope-Prüfung (kein freier Name im neuen Rumpf war vorher ein Local der Chassis-Funktion,
kein Parameter beschrieben) und rho ohne Cache (bytegleich).
- **Zeitfahren:** `zeitfahrenMesspunkte` (Zwischenzeiten + Ampel), `zeitfahrenZielMelden`, `zeitfahrenStartfolge` (E5) in
  `64-06`; `zeitfahrenFokusAutoWeiter` in `71-06`; `zeitfahrenWesteZeichnen`, `-RampeZeichnen`, `-ZzTafelZeichnen`,
  `-SchnaufenZeichnen`, `-GeistZeichnen` in `61-06`.
- **Climbing:** `climbingBalanceDrain`, `climbingDuelldruck`, `climbingKreuzungsgriffe`, `climbingGriff` (der eigene
  Griff-Block; seine drei `continue;` sind dort `return;`, er war das letzte Statement des Schleifenrumpfs) in `64-01`;
  `climbingBalanceRingZeichnen` in `65-01`.
- **Takeshi:** `takeshiGedraenge`, `takeshiAusscheiden` (das `break` bleibt im Chassis) in `64-04`; `takeshiHauptdarsteller`,
  `takeshiStartnummerZeichnen`, `takeshiNervenLeisteZeichnen`, `takeshiPodMarkeZeichnen`, `takeshiBurgpunkteZeichnen` in `61-04`.
- **Staffel:** `staffelVerlaufMitschreiben`, `staffelZugBilanz`, `staffelWechsel` (das `continue` bleibt im Chassis),
  `staffelZielEinlauf` in `64-03`; `staffelMengeAusEignung`, `staffelBeinSetzen` (aus `setz()` in `bauSpurt`) in `63-03`;
  `staffelStabZeichnen`, `staffelWechselTafelZeichnen` in `62-08`.
- **Spurt:** `spurtJokerSchleife`, `spurtJokerNehmen`, `spurtFotofinish` in `64-07`; `spurtStationsduellTafelZeichnen`,
  `spurtSpikesZeichnen` in `63-04`. Hatz und HYROX hatten schon eigene Funktionen (`stepSpurtHatz`/`-Hyrox`,
  `zeichneHatz-`/`zeichneHyroxUeberlagerung`, `baueHatz`/`baueHyroxStationen`).
- **Bewusst im Chassis geblieben:** Code, den mehrere Bahnen über gemeinsame Rezeptfelder teilen (Hindernis-Schleife mit
  `hindernisTypen`, Rast an der Exe, Puste/Regen, Tackle/Kontakt, Kurs-Ziehung `kurse` in `bauSpurt` -- `kurse` setzen
  Takeshi UND Climbing, `mengeAusEignung` Takeshi UND Climbing); die Format-Wahl am Ende von `bauSpurt` (Hatz/HYROX/Canyon
  setzen ihre Schalter für jede Bahn zurück); Einzeiler (`sfx`, Stations-Zähler, `u.hoch`, `nervenRegen`); Stellen, die
  ein Chassis-Local beschreiben (Hot-Seat-Podest `y-=34`, `wartePulkNah`); die gemischten Ternär-Ketten in `zeichneSpurt`
  (Pose/Blick/Skalierung je Disziplin, `hyroxZ`, Etiketten-Bedingungen) und `bahnBewegung()` (schon ein Verteiler). Die
  Bahn-Anmeldung (`83-02`, `84-*`) ist unberührt.
- **Nachweise:** Fingerabdruck gleich Soll nach jeder Disziplin (GESAMT `7149de1b9551`, CLIMBING-*, TAKESHI-*,
  ZEITFAHREN-*, DAUER-*, SPIELZEIT-ALT ...), `miss-alle-disziplinen.mjs --node 8 --ohne-cache` für spurt, time-trial,
  climbing, staffel, takeshis-castle bytegleich zu vorher, `miss-spurt-mischung.mjs 8 --je-format` bytegleich,
  Node/Chromium-Parität grün, Browser-Smoke am Live-Abbild (Bilder `docs/design/engine-phase2-schritt2-bahn-06-12/`).
- Offen (Backlog #12): `updateHudBahn`/`updateHudBuehne`; Feldspiel und Schritt 3 (`window.__arena`) s. die nächsten Abschnitte.

## Phase 2, Schritt 2 (06.12.): Disziplin-Blöcke aus der Feldspiel-Live-Engine (Feldspiel)

Dieselbe Regel wie bei der Bühne (Rumpf verbatim, nur Einrückung; Locals als Parameter, keiner beschrieben; kein neuer
`rr()`, keine neuen Felder), je Disziplin ein Commit mit Fingerabdruck gleich Soll (alle Schutzsummen), Scope-Prüfung je
Quellfunktion und rho ohne Cache bytegleich. Rumpflängen: `feldspielWert` 210 -> 12, `entscheideBallaktion` 496 -> 444,
`versucheSteal` 190 -> 84, `stepFeldspielLive` 425 -> 395, `zeichneFeldspiel` 441 -> 351, `bodenFeldspiel` 106 -> 34.
- **Basketball:** `feldspielWertBasketball`, `bbKontestAufteilen` (Defense-Regel: wer wie stark stört; gibt `bbKtx` zurück,
  der Aufrufer setzt `bedraengnisMake=bbKtx.make`) in `31-05`; `zeichneBasketballBall`, `basketballBodenZeichnen` in `35-06`.
- **Football:** `feldspielWertFootball`, `footballLiveSchritt` (Snap/Kickoff), `zeichneFootballBall`, `footballFeldZeichnen`
  in `33-02`; das `return` nach dem Football-Zweig steht weiter im Chassis.
- **Hockey:** `feldspielWertHockey` (Shootout, Torwart GSAA/GSAx, Feldspieler) in `34-02`; `hockeyBodycheck` (aus
  `versucheSteal`; `true` = der Check sass, die zwei früheren `return;` sind `return true;`) in `31-02`; `hockeyKlaeren`
  (Torwart/Führungs-Riegel am Anfang von `entscheideBallaktion`) und `hockeyPuckWettlauf` (gibt `{ankunft,kandidaten}` oder
  null zurück statt die beiden Locals zu setzen) in `31-04`; `hockeyRollenMarkeZeichnen` in `31-07`; `zeichneHockeyPuck`
  in `35-02`. Shootout (`32-01`), Strafen und Torwart-Regel waren schon eigen und sind unberührt.
- **Bewusst im Chassis geblieben:** die gemeinsame Entscheidungskette in `entscheideBallaktion` (Wurf/Pass/Screen; die
  Disziplin steckt dort in Ternär-Termen wie `hkR?hkAbwehrWert(decker):decker.ABWEHR`, `hkRolleU?...`, `bbDreierVerzicht`),
  die kleinen Hockey-/Basketball-Einschübe unter 10 Zeilen (`bbR`-Schrittfehler mit `rr()` und `return`, Hockey-Kontext
  `hkKtx`, Hilfe-Steal, Strafbank-Rückkehr), Ballflug und Dribbeln in `stepFeldspielLive` (Basketball-Bogen und Hockey-Puck
  im selben `fsBall`-Ausdruck verflochten), `bewegeSpielerLive` (der Hockey-Zweig ist eine Ternär-Bedingung im gemeinsamen
  Laufweg), `bauFeldspiel` (ruft schon eigene Bau-Funktionen) und die HUDs (`aktualisiereBbug`, `updateHudFeldspiel`).
- Offen (Backlog #12): `updateHudBahn`/`updateHudBuehne`/Feldspiel-HUDs; Schritt 3 (`window.__arena`) s. nächster Abschnitt.

## Phase 2, Schritt 3 (06.12.): `window.__arena` je Disziplin

Die disziplineigenen Sonden und Messhebel (131 von 288 Schlüsseln) stehen nicht mehr im einen Objektliteral in `90-03`
(3.719 -> 2.026 Zeilen), sondern je Disziplin als `function sondenX(){ return { … }; }` am Ende eines EIGEN-Moduls. `90-03`
mischt sie an der Stelle, an der `window.__arena` entsteht, mit `...sondenX(),` ein (eine Kommentarzeile darüber nennt das
Modul). Wer eine Sonde einer Disziplin sucht oder ändert, arbeitet also im EIGEN-Modul; gemeinsame Sonden (`spiele`,
`disziplinProbe`, `einflussVon`, `spieleFeldspiel`/`-Bahn`/`-BuehneDuell`/`-Auftritt`, `buehneFlags`, `bahnFlags`, `dauerBloecke`,
`spielzeit`, `kampfRegel`, `seitenRand`, `diag*`, `renderProbe`, …) bleiben in `90-03`.

| Disziplin | Funktion | Modul | Schlüssel |
|---|---|---|---|
| hockey | `sondenHockey` | `32-01` | `hockey*` (Tor-Gewicht, Torwart, Puck-Bild, Wall, Rollen, Modus/Shootout, Bewegung), `hockeySchussPhase`, `hockeyschlaegerProbe` |
| basketball | `sondenBasketball` | `32-02` | `basketball*` (Puste, Regel, Format/Dreier, Defense), `spieleBasketball(OhneFokus)`, `basketballProbe`, `freiwurfKanal`, `bkSynthTon` |
| football | `sondenFootball` | `32-03` | `footballFormat(Konstante)`, `footballGoalline*` |
| gewichtheben | `sondenGewichtheben` | `44-04` | `spieleBuehneHeben`, `spieleSandsack*`, `sandsack*`, `gewichtheben*`, `hebenZustand` |
| breaking | `sondenBreaking` | `43-01` | `spieleBuehneGauntlet`, `breaking*`, `cypherVizProbe`, `gauntletZugProbe` |
| i-spy | `sondenIspy` | `42-01` | `ispy*` |
| showcase / eiskunstlauf / wettessen | `sondenShowcase` / `sondenEiskunstlauf` / `sondenWettessen` | `46-01` / `44-02` / `44-09` | `showcaseActProbe` / `eiskunstlaufProgrammProbe` / `wettessenMenuProbe(FuerSaat)` |
| spurt | `sondenSpurt` | `64-07` | `hatzGewichte`, `hyrox*`, `spurtFormatProbe`, `spurtSaeule`, `spurtSzenenProbe` |
| time-trial | `sondenTimeTrial` | `64-06` | `zf*`, `zeitfahren*`, `zeitfahrWesteProbe`, `ttAmpelProbe` |
| climbing | `sondenClimbing` | `64-01` | `canyon*`, `climbingRoute`, `wandProbe` |
| staffel | `sondenStaffel` | `64-03` | `staffel*` |
| takeshis-castle | `sondenTakeshi` | `64-04` | `takeshiKurs(Stand)`, `takeshiWuchtDiag` |
| tdm | `sondenTdm` | `82-02` | `tdmSerie(Max)`, `tdmReplayStand`, `tdmGefecht*`, `spieleTdmGefecht` |
| mini-dm | `sondenMiniDm` | `83-01` | `miniDmFfa*` |
| battlefield | `sondenBattlefield` | `81-01` | `battlefield*`, `spieleBattlefieldPod` |

- **Warum so und nicht `Object.assign` nach dem Literal:** `sondenX` ist eine gehobene `function`-Deklaration auf IIFE-Ebene,
  aufgerufen nur im Literal, also im selben Augenblick wie vorher (Bootstrap-Ende, alle `const`/`let` initialisiert, keine TDZ).
  `window.__arena` erscheint wie vorher in einem Schritt vollständig; die Runner (`arena-headless-runner.ts`,
  `arena-node-motor.mjs`) warten auf sein Erscheinen und sähen bei nachträglichem `Object.assign` nie ein halbes Objekt, aber
  so muss das gar nicht erst belegt werden. Kein Schlüssel ist ein Getter, eine Methode mit `this`/`super`, berechnet oder doppelt;
  kein Wert nutzt `this`/`arguments`; alle Werte sind Pfeilfunktionen oder Bezeichner (Auswertung ohne Seiteneffekt).
- **Schlüssel-Reihenfolge:** die Menge ist gleich, die Reihenfolge nicht (die Sonden einer Disziplin stehen jetzt beieinander an
  der Stelle ihrer ersten). Belegt egal: kein Aufrufer zählt `window.__arena` auf (grep über `lib/`, `scripts/`, `tests/`, `app/`,
  `components/`: kein `Object.keys/entries/values`, kein `for…in`, kein Spread, kein `JSON.stringify` des Objekts; die Engine selbst
  ruft über `const A=window.__arena` nur einzelne Sonden).
- **Geprüft:** maschinell (jede Eigenschaft textgleich, freie Namen lösen alt wie neu auf die IIFE-Ebene auf, alle übrigen
  Top-Level-Anweisungen der IIFE textgleich, `rr()`-Zahl gleich, die verschobenen Funktionen sind nur im Literal genannt),
  Wächter `tests/arena-sonden-schluessel.test.ts` (Schlüsselmenge im Node-Motor gleich `tests/fixtures/arena-sonden-schluessel.json`,
  jede `sondenX` im Modul mit dem Etikett ihrer Disziplin), Fingerabdruck gleich Soll (GESAMT `7149de1b9551`, alle 32 Summen),
  `miss-alle-disziplinen.mjs --node 8 --ohne-cache` für alle 17 betroffenen Disziplinen plus Tennis und
  `messe-arena-einfluss.mjs tennis 24 --node --ohne-cache` bytegleich zu vorher, Browser-Smoke
  (Bilder `docs/design/engine-phase2-schritt3-06-12/`).
- **Neue Sonde einer Disziplin:** in deren `sondenX()` eintragen (nicht ins Literal in `90-03`) und die Schlüsselliste in
  `tests/fixtures/arena-sonden-schluessel.json` nachziehen. Eine Disziplin ohne `sondenX` bekommt eine neue Funktion am Ende
  ihres EIGEN-Moduls, eine `...sondenX(),`-Zeile in `90-03` und einen Eintrag in `SONDEN_JE_DISZIPLIN` im Wächter.
- **Bewusst in `90-03` geblieben:** alles, was mehrere Disziplinen eines Chassis bedienen (siehe oben), Zeile 1 des Literals
  (`spurtSerie`, `einflussVonSandsackFinale` u. a. teilen sich die Zeile mit gemeinsamen Sonden), `formatSetzen` (UI-Leiste,
  generisch über `FORMATE_JE_DISC`), `spieleArenaDomination` und `persHandwerk` (Kampf-Chassis). Speed-Schach, Tennis und Fechten
  haben keine eigenen Sonden (nur die gemeinsamen Duell-Sonden).
- Offen (Backlog #12): `updateHudBahn`/`updateHudBuehne` und die Feldspiel-HUDs (Ternär-Ketten je Anzeige-Element, nicht ohne
  Umbau der Rümpfe teilbar).
