# Offene Punkte (Backlog)

Stand 30.11. Regel (Chris, 30.11.): gefundene Fehler sofort beheben oder hier eintragen. Wer beim Arbeiten etwas findet, das
nicht in den eigenen Auftrag passt, trägt es in die Tabelle ein (Punkt, Bereich, Stand, Quelle) und markiert es als erledigt,
sobald es behoben ist.

| Punkt | Bereich | Stand | Quelle |
|---|---|---|---|
| I-Spy näher an die Matrix (Pp gepoolt 18,6/17,1, Optimum < 15 verfehlt) | Arena, Pp-Abnahme | erledigt 06.12. (Rezept SPÜRSINN/LOGIK/NERVEN/AUSDAUER neu gemischt: Pp 12,7/9,5, rho k=6 0,860; offen bleibt k=2 rho 0,68, schon vorher 0,70) | `docs/design/ispy-pp-06-12.md`, Branch `claude/ispy-pp-06-12` |
| Breaking, I-Spy und Mini-DM sind bei k=6 zu kurz (TDM erledigt 01.12.: Serie aus 3 bis 5 Gefechten) | Arena, Spieldauer | Breaking/I-Spy (#1907) und Mini-DM (06.12., Branch) erledigt, Rest offen | `docs/design/dauer-nach-kadergroesse-30-11.md` (Abschnitt 4), `docs/design/spieldauer-alle-formate-30-11.md` |
| Hockey kürzer: rho je Spiel fällt unter 0,75, erst die Validität heben (Rezept/Kanäle), nicht die Uhr | Arena, Rangtreue | erledigt 06.12. (#1924: rho k=6 0,829, Pp 15,8/23,3) | `docs/design/spieldauer-alle-formate-30-11.md`, `docs/design/lange-disziplinen-kuerzen-30-11.md` |
| Gezeigt = gebucht im echten Spielstand prüfen: zeigt das Arena-Replay dasselbe Ergebnis wie die Buchung (Anlass: Hockey-Abnahme 05.12., 0:0 im Replay, gebucht 2:4 nach Besitzwechsel im Testaufbau)? | Arena, Wertung | erledigt 06.12. (Buchung stimmig; Replay einer gebuchten Seite rechnete auf dem heutigen Spielstand. Jetzt legt der Apply die Team-Eingaben ab, das Replay spielt sie bit-genau ab; alte Buchungen ohne Ablage: Hinweis auf der Endtafel) | `docs/design/replay-gebucht-06-12.md`, `docs/design/hockey-kuerzer-01-12.md` Abschnitt 9 |
| Gewichtheben Solo-Duelle: die Duell-Leiste des Arena-HUD paart anders als der Motor (Leiste „Amarie – Executioner“, Motor „Amarie – Ivera“) und zählt 4 : 1 gewonnene Duelle, Ergebnis und Buchung sagen 3 : 2 | Arena, HUD | offen | `docs/design/replay-gebucht-06-12.md` Abschnitt 6 (Bild `gebucht-d1-2-endtafel-1920x1080.jpg`) |
| ~~Hatz: Zielbogen im echten Spiel prüfen~~ erledigt 06.12. (Sichtprüfung; Befund: Die rechte Spielerkarten-Spalte deckt Zielbogen und obere Bahnen ab, Neu-Punkt unten) | Arena, Spurt | geprüft | `docs/design/sichtpruefung-06-12.md` |
| Bahn-Disziplinen (Spurt/Hatz, Takeshi, Staffel): Spielerkarten-Spalten deckten Start-/Zielbogen und die obersten 1–2 Bahnen ab (`oben=H*0.14`) | Arena, HUD | erledigt 06.12. (Bahnfläche beginnt unter der Kartenunterkante: `bahnOben()` aus `__arena.seitenRand`, Wächter `tests/arena-seitenrand-vertrag.test.ts`, Bilder `docs/design/bahn-seitenrand-06-12/`) | `docs/design/bahn-seitenrand-06-12.md` |
| Basketball und die Bühnen-Durchgänge im echten Spiel ansehen | Arena, Abnahme | offen | `docs/design/basketball-dreier-bau-29-11.md`, `docs/design/buehne-mehr-inhalt-29-11.md` |
| ~~Takeshi-Band und Goal-Line-Kopfzeile ohne Bild geprüft~~ erledigt 06.12. (Kamera-Label vom Band gelöst, Kopfzeile gekürzt) | Arena, HUD | erledigt | `docs/design/sichtpruefung-06-12.md` |
| Taktik-Seite bei 1920×1080, Football: Feldkasten reicht bis in die Einsatz-Regler (Beschriftung „EINSATZ · FOOTBALL“ liegt auf dem Feldrand) | Seiten, Taktik | erledigt 06.12. (Feldkasten-Mindesthöhe 320 px entfernt, `einsatzliste-optik.css`; Bilder `docs/design/taktik-feld-1920-06-12/`) | `docs/design/sichtpruefung-06-12.md` |
| Taktik-Seite, Breaking bei 1920×1080: Feldkasten 2 bis 198 px, Folter-Kette überdeckt sich (Waffenplan-Block mit sechs Zeilen plus Erklärtext zu hoch) | Seiten, Taktik | erledigt 06.12. (Waffenplan als Zusammenfassungsknopf, Blatt klappt über dem Feld auf; Kartenraster als letzter Ausweg in `entzerre`; Bilder `docs/design/breaking-einsatzliste-06-12/`). Offen, klein: bei 2560 liegt die unterste Karte der Kette über der Feld-Beschriftung | `docs/design/breaking-einsatzliste-06-12/` |
| Climbing-Wand mit horizontaler Stoßkante | Arena, Climbing | offen | `docs/design/climbing-lange-route-30-11.md` |
| PixelLab-Kulissen für die Climbing-Gebiete und den Takeshi-Burghof, sobald Guthaben da ist | Assets | wartet auf Guthaben | `docs/design/climbing-assets-18-11.md`, `docs/design/takeshi-langer-kurs-30-11.md` |
| Takeshi Pp ~22 → gepoolt 8,5 / 8,3 (Rezept des Kurses weit nach Kanalgewicht, rho k=6 0,875 → 0,890) | Arena, Pp-Abnahme | erledigt 06.12. | `docs/design/takeshi-pp-06-12.md` |
| Spurt-Mischung Pp über dem Optimum (17,7/22,0; Hatz allein ~25, HYROX ~19) | Arena, Pp-Abnahme | erledigt 06.12. (gepoolt 8,3/6,4, rho je Spiel 0,889) | `docs/design/spurt-mischung-pp-06-12.md` |
| E1-/PP-Anker nach der ersten Saison aus echten Spielständen nachziehen (Climbing, Takeshi, Spielzeit, Dauer) | Wertungsskalen | wartet auf Saison 1 | `docs/design/pp-skala-18-11.md` Abschnitt 8, `docs/design/ergebnisskala-18-11.md` |
| Verlängerung: gezeigt = gebucht (Fall Calista, 6,72 gezeigt, 7,19 gebucht): die Moral steckt jetzt in `expectedSalary` selbst | Verträge | erledigt 30.11. | `lib/contracts/contract-renewal-service.ts`, `tests/contract-renewal-service.test.ts` |
| `salary` bei front_loaded/back_loaded war das Jahresgehalt, abgezogen wurde die erste Plan-Rate (Fall Abu-T, 2,17 gegen 2,60) | Verträge, Finanzen | erledigt 30.11. | `gehaltAusJahresplan` in `lib/foundation/player-economy-contract.ts` |
| Veraltete Saison-Beschriftung im `yearlySalarySchedule` („Season 2/3/4" bei Saison 3 bis 5) | Verträge | erledigt 30.11. (neue Pläne richtig, Bestand wird beim Lesen abgeleitet) | `planBeschriftungsBasis`, `jahresplanMitSaisonLabels` in `lib/contracts/vertragslaufzeit.ts` |
| CLAUDE.md, Abschnitt Finanzen: Satz zur Quote auf Verkaufserlöse war überholt | Doku | erledigt 30.11. | `lib/market/transferfenster-gemeinsam.ts` |
| `scripts/e2e-saisonende-am-save-abbild.ts`: ohne Saisonabschluss hing die Kette bei `season_rewards`, Verkaufsprüfung veraltet | Skripte | erledigt 30.11. | `scripts/e2e-saisonende-am-save-abbild.ts` |
| Online-Raum mit Ramona als dritter Person (Raum kennt heute Gastgeber und einen Mitspieler, `resolveFrankyParticipant`, Presets nur Chris/Franky) | Mehrspieler, Raum | zurückgestellt (Chris 01.12.: nicht nötig, Chris steuert Ramonas Teams selbst) | `docs/design/neues-spiel-modern-30-11.md` Frage 6 |
| Fog of War ging beim Speichern verloren (`buildScenarioMeta` ohne `scoutingNebelAus`) | Persistenz | erledigt 30.11. | `lib/persistence/scenario-meta.ts`, `tests/neues-spiel-start-modern.test.ts` |
| „Manuell sichern“ machte die Sicherung zum aktiven Spielstand (Server aktiviert jeden Klon) | Spielstände | erledigt 30.11. (Startseite aktiviert den bisherigen wieder) | `app/HomePageClient.tsx` |
| `?newGame=1`-Absicht (`newGameIntentRef`) in der Shell hat keinen Absender mehr | Shell | offen | `lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx` |
| Seitenscroll der Arena-Seite in der App: Gesamthöhe 1947 px bei Viewport 1080 (2221 bei 1440), schon vor dem Kampfstart gemessen (Aufnahmen 01.12., Spielstand-Kopie), Arena füllt nicht das Fenster ohne Scroll | Arena, App-Seite | erledigt 05.12. (CSS-Kappung der Seite hinter der Vollfläche, Wächter `tests/arena-seite-kein-scroll.test.ts`, Messung `scripts/arena-seite-vollbild-aufnahmen.mjs`, Bilder `docs/design/arena-seite-vollbild-05-12/`) | `scripts/dauer-tdm-app-aufnahmen.mjs` (Feld `scroll` in `docs/design/dauer-tdm-minidm-01-12/app-messung.jsonl`) |
| Bühnen-Seitenblöcke (Breaking-Standzeit/HP, Heben-Tafel, Eis-Zwischenstand, Showcase-Top-3, Wettessen-Plakette) lagen unter den halbtransparenten Spielerkarten der App und waren verdeckt | Arena, HUD | erledigt 05.12. (Host meldet Kartenbreite und -unterkante über `__arena.seitenRand`, Bühnen weichen aus, Wächter `tests/arena-seitenrand-vertrag.test.ts`, Bilder `docs/design/arena-seitenleisten-05-12/`) | `docs/design/arena-seitenleisten-05-12.md` |
| Gewichtheben-Duell-Leiste paarte nach Impact (Platz 1 gegen Platz 1) statt nach Slot wie der Motor: Leiste 4 : 1, Banner und Buchung 3 : 2 | Arena, HUD, gezeigt = gebucht | erledigt 06.12. (`hudErlebnisStand` liefert `duelle` aus `duellNr`, Wächter `tests/heben-duell-leiste-06-12.test.ts`; Fechten/Tennis/Speed-Schach schon korrekt, Platz-Disziplinen paaren gewollt nach Leistung; Fingerabdruck unverändert) | `docs/design/heben-duell-leiste-06-12.md` |

## Für Samstag 05.12. (Meldungen von Chris ab 01.12.)

**Auftrag Samstag:** Sichtprüfung JEDER neuen Seite einzeln auf einer Kopie des aktuellen Spielstands, 1920 und 2560, mit Prüfliste: Layout hält mit echten Daten (viele/wenige/leere Einträge), Platz genutzt (keine leeren Flächen), Plus grün / Minus rot / Rang 1 = bester, kein abgeschnittener Text, kein Seitenscroll, Zahlen passen zur Legende, Knöpfe tun, was draufsteht. Fehler sofort beheben, Bildpaare vorher/nachher, PM sieht jedes Paar selbst an.

| Punkt | Bereich | Stand | Quelle |
|---|---|---|---|
| Team › Verträge: Layout aus den Fugen – nur ein Spieler sichtbar, die Laufzeit-Zelle („1 S läuft aus“) füllt die ganze Tabellenhöhe; vermutlich erst mit vielen auslaufenden Verträgen (6 von 11) | Team-Seite | offen | Chris 01.12., Screenshot; `app/foundation/team-modern/TeamVertraege.tsx`, `team-ansichten.css` |
| Team › Kader: MW-Differenz „(+4,8)“/„(−4,3)“ nicht grün/rot. Die Karten setzen `bc-plus`/`bc-minus`, die Farben stehen in `components/foundation/broadcast/broadcast.css` und greifen auf der Team-Seite nicht (nicht geladen oder überschrieben). Gleiche Klassen auch in der Legende und bei „VK − MW“ im Kopf prüfen | Team-Seite | offen | Chris 01.12.; `TeamModern.tsx:518/624/704/947` |
| Team › Kader: Platz nicht optimal genutzt – „Freier Platz“-Kachel, leerer Rand unten bei 1920/2560 | Team-Seite | offen | Chris 01.12., Screenshot |
| TDM: Team-Text „Gefechte/Serie“ auch an Spieltagen mit Dauer-Regel alt/neu (nur Einzelgefecht) | Arena-Texte | erledigt 05.12. (`tdmSerieFuer` in `dauer-nach-kadergroesse.ts` -> `wertungsModusAnzeige`; Test `tests/tdm-team-text-dauer-regel.test.ts`) | Review #1831, `lib/resolve/wertungs-modus.ts` |
| Breaking/I-Spy (Branch `claude/dauer-breaking-ispy-01-12`): fertig, aber 7 Konflikte mit main (TDM-`neu2`) auflösen, App-Aufnahme Breaking und korrigierte I-Spy-Tafel | Arena, Spieldauer | offen | Branch |
| Hockey kürzer (Branch `claude/hockey-kuerzer-01-12`): Pp, Fingerabdruck, Anker, Abnahme-JSON für den letzten Stand nachziehen, App-Abnahme | Arena, Spieldauer | offen | Branch, `docs/design/hockey-kuerzer-01-12.md` Abschnitt 8 |
| Mini-DM (Branch `claude/dauer-minidm-01-12`): lange Runden und Finale, Stufe neu2 | Arena, Spieldauer | erledigt 06.12. (Branch gepusht, noch nicht in main: 234 s in der App bei k=6, rho je Runde 0,81 bis 0,84, Pp 6,6 bis 8,4, GESAMT unverändert; offen: Bildfolge bei 2560×1440 und 1710×1112) | `docs/design/dauer-minidm-01-12.md` |
| Ausrüstung: Gegenstände wirken heute nirgends (nur Phase 1a „Besitz“, `wirkung` immer „keine“), Teile ohne Zweck, kein Crafting/Ausrüsten. Phase 2 (Ausrüsten + Wirkung als On-top-Effekt) direkt nach dem Ruhm-Rework (Chris 02.12.: ja) | Ausrüstung | offen, nach Ruhm-Regel 2 | Konzept 02.12. |
| Ausrüstung-Bugs: Holz-Gutschein prüft `rank === 1` (Liga-Tagesbester statt Duellsieg), Platzierungs-Gold wertet beide Ligen gemischt, KI öffnet bei 10 Ruhm immer Holz und kommt nie an Eisen/Gold | Ausrüstung | erledigt 05.12. (Ruhm-Regel 2: Holz-Gutschein heißt „Tagesbester“ und bucht Rang 1 der Liga-Tageswertung, Platzierung je Liga, KI spart auf Eisen und Gold; `docs/design/ruhm-regel-2-bau-05-12.md`) | `lib/ausruestung/ausruestung-ruhm.ts`, `ausruestung-ki.ts` |
| Ausrüstung › Verlauf zeigt rohe IDs („Spieltag matchday-20: +2 Ruhm“) und passt nicht zur Überschrift („Spieltag 9“) – Spieltag-Nummer und Text aus derselben Quelle | Ausrüstung | erledigt 05.12. (`lib/ausruestung/ausruestung-verlauf.ts`, Nummer aus `matchdayIds`, alte Zeilen werden beim Anzeigen umgeschrieben; Test `tests/ausruestung-verlauf-spieltag.test.ts`) | Chris 02.12., Screenshot; `app/foundation/ausruestung/AusruestungModern.tsx` |
| **Ruhm/Truhen-Rework (Konzept zuerst, Mockup + Erklärung, dann Chris entscheidet):** Ruhm hängt heute an Duellpunkten, schwache Teams kommen nie an Truhen (Death Peaches nach halber Saison 18 Ruhm, Eisen kostet 20, Gold 45; Holz nur über den ersten Disziplinsieg), Crafting kaum nutzbar, manche Truhen gar nicht erreichbar. Ideen Chris: Truhen an Awards binden, über Sponsoren, kaufbar. Brainstorm PM: siehe Antwort 02.12. (Grundertrag je Spieltag, Leistung über Erwartung, Underdog-Bonus, Mitleidszähler, Saison-Aufgaben, Award-/Medaillen-Truhen, Sach-Sponsor, Kauf aus dem Investitionstopf, Holz→Eisen-Crafting) | Ausrüstung, Balance | Konzept fertig 02.12. (`docs/design/ruhm-truhen-rework-konzept-02-12.md`, Modell „Ruhm-Regel 2“), Chris hat am 02.12. entschieden (Abschnitt „Entscheidungen“ im Konzept: ab nächstem Spieltag, Kauf nur mit Ruhm, Episches ja, Phase 2 direkt danach, Antritt 3); Mockup 05.12., gebaut 05.12. (`docs/design/ruhm-regel-2-bau-05-12.md`), erledigt | Chris 02.12. |

### Abarbeitungsplan (PM, 02.12., nach Wichtigkeit × Wirkung)

Nummern = Punkte aus „Verbesserungen (Audit 02.12.)“ und „PM-Nachmessung“ unten. Punkt 27 (Probe-Server) ist verworfen
(Chris 02.12.). Innerhalb einer Stufe von oben nach unten; eine Stufe beginnt erst, wenn die vorige erledigt oder bewusst
geparkt ist. Jeder Punkt = eigene PR, Abnahme wie in CLAUDE.md (Fingerabdruck, Tests, Sichtprüfung am Spielstand).

**Stufe 1 – Effizienz beim Coden: TOP-PRIO (Chris, 02.12.: „als allererstes die Sachen, die unsere Effizienz steigern, damit du weniger
Kontext lesen und verarbeiten musst … wenn immer die gleichen Schritte nochmal neu gemacht werden müssen“).** Alles andere wartet, bis
diese Stufe durch ist. Maßstab je Punkt: weniger Kontext je Auftrag, weniger wiederholte Handgriffe, kürzere Wartezeit.
1. Backlog-Branch `claude/backlog-samstag-05-12` als PR mergen (enthält die CLAUDE.md-Regel „Sichtprüfung am aktuellen Spielstand“).
2. **#2 + #4** CLAUDE.md nach Kategorien aufteilen (Kern oben, Fachregeln in Unterordner-CLAUDE.md, Verlauf/Veraltetes nach
   `docs/CLAUDE-ALT.md`, nie automatisch geladen), Fingerabdruck als Soll-Datei. Vorher/Nachher-Größe festhalten.
3. **#1** `docs/` aus dem Server-Image (Einzeiler).
4. **#21** Lint-Regeln für prüfbare CLAUDE.md-Regeln – was eine Maschine prüft, muss nicht mehr jeder Agent lesen.
5. **#7** Vorlage/Generator für Regel-Stempel (Resolver, Env, Build-Args, Umschlag, Tests in einem Schritt statt 10 Handgriffen).
6. **#8 + #19** CI verkürzen (nur betroffene Tests, Spiel-Smoke nur bei Arena-Änderung) und toten Code/alte Seiten mit ihren Tests entfernen.
7. **#12** Arena-Engine aufteilen (Kern/UI + je Disziplin ein Modul, bytegleich zusammengesetzt) – ein Arena-Auftrag liest dann nur
   noch sein Modul statt 80.000 Zeilen. **Stand 06.12.: Phase 1 (05.12., 34 Module nach Chassis-Schichten) und Phase 1b
   (06.12., Feinschnitt auf 161 Module, je Modul ein Etikett `disziplinen`) erledigt**, Gesamtdatei bytegleich, Fingerabdruck
   gleich Soll. Jede der 20 Disziplinen hat eigene Module (inkl. ihres Eintrags in `FELDSPIEL_ART`/`BUEHNE_ART`/`BAHN_ART`);
   Leseliste `node scripts/engine-zusammensetzen.mjs --liste <disziplin>` (EIGEN/CHASSIS/KERN), Tabelle in
   `arena-engine/CLAUDE.md`. Offen (Phase 2, nur mit Fingerabdruck-Abnahme und Browser-Smoke): Umsortieren über Modulgrenzen
   (Weg b), damit die verstreuten EIGEN-Module einer Disziplin zusammenrücken -- zuerst nur reine `function`-Deklarationen
   (gehoben, TDZ-frei), z. B. die Bühnenbilder (`45-*`/`46-*`) und Schritte (`44-*`) je Disziplin; Disziplin-Zweige aus
   den großen Chassis-Funktionen (`stepBuehne`, `stepSpurt`, `bauBuehne`, `zeichneSpurt`, Feldspiel-Live-Engine) in
   eigene Funktionen ziehen; `window.__arena` (Messsonden, 3.600 Zeilen in `90-03`) per `Object.assign` je Disziplin
   aufteilen. Jede dieser Stufen ändert Bytes und damit den Eingabe-Hash des Vorlaufs.
   **Phase 2 Schritt 1 erledigt 06.12. (Branch `claude/engine-phase2-schritt1-06-12`, Chris-Freigabe 06.12.):** nur
   Top-Level-`function`-Deklarationen verschoben (11 reine Funktionsmodule an das Haupt-Modul ihrer Disziplin angehängt,
   13 Funktionen aus gemeinsamen Modulen in die eigenen, 3 Grenzen neu gezogen; 161 -> 150 Module), Fingerabdruck gleich
   Soll (GESAMT `7149de1b9551`), rho-Stichproben bitgleich, Bilder `docs/design/engine-phase2-06-12/`, Liste in `arena-engine/CLAUDE.md` Abschnitt „Phase 2,
   Schritt 1“. **Offen: Schritt 2** (Disziplin-Zweige aus `stepBuehne`/`stepSpurt`/`bauBuehne`/`zeichneSpurt`/
   Feldspiel-Live-Engine in eigene Funktionen ziehen, dabei Funktionen neben ihren `const`/`let` wie `fechtPerioden*`
   in `52-01`, Requisiten in `00-02`/`11-02`, `bfPod*` in `51-01` mitnehmen) und **Schritt 3** (`window.__arena` je
   Disziplin per `Object.assign`; in Schritt 1 bewusst nicht mitgenommen, weil `90-03` Sonden in einem Objektliteral
   mit Seiteneffekt-Reihenfolge stehen).
   **Phase 2 Schritt 2, Teil Bühne erledigt 06.12. (Branch `claude/engine-phase2-schritt2-buehne-06-12`):** die
   Disziplin-Zweige aus `stepBuehne` (839 -> 137 Zeilen) und `bauBuehne` (871 -> 404) als eigene Funktionen in die
   EIGEN-Module aller neun Bühnen-Disziplinen (`*EnthuellungMelden`, `*BuehneBauen`, `*Auswerten`), der gemeinsame
   Duell-Zweig als `duellEnthuellungMelden` im Chassis; Fingerabdruck gleich Soll nach jeder Disziplin, rho ohne Cache
   bytegleich für alle neun, Bilder `docs/design/engine-phase2-schritt2-06-12/`, Liste in `arena-engine/CLAUDE.md`
   Abschnitt „Phase 2, Schritt 2“. **Offen:** Bahn (`stepSpurt`, `zeichneSpurt`, `bauSpurt`), Feldspiel-Live-Engine,
   `updateHudBuehne`/`setz()` (bewusst im Chassis), Schritt 3 (`window.__arena`).
   **Phase 2 Schritt 2, Teil Bahn erledigt 06.12. (Branch `claude/engine-phase2-schritt2-bahn-06-12`):** die
   Disziplin-Zweige aus `stepSpurt` (1.330 -> 780 Zeilen), `zeichneSpurt` (1.005 -> 636) und `bauSpurt` (505 -> 371) als
   eigene Funktionen in die EIGEN-Module von Zeitfahren, Climbing, Takeshi, Staffel und Spurt (je Disziplin ein Commit),
   Fingerabdruck gleich Soll nach jeder Disziplin, rho ohne Cache bytegleich für alle fünf, Spurt-Mischung bytegleich,
   Bilder `docs/design/engine-phase2-schritt2-bahn-06-12/`, Liste in `arena-engine/CLAUDE.md` Abschnitt „Phase 2, Schritt 2
   (Bahn)“. Bewusst im Chassis: gemeinsame Rezeptfeld-Logik (Hindernis-Schleife, Puste, Tackle, `kurse`), Format-Wahl am
   Ende von `bauSpurt`, gemischte Ternär-Ketten in `zeichneSpurt`. **Offen:** Feldspiel-Live-Engine, `updateHudBahn`,
   Schritt 3 (`window.__arena`).
   **Phase 2 Schritt 2, Teil Feldspiel erledigt 06.12. (Branch `claude/engine-phase2-schritt2-feldspiel-06-12`):** die großen
   Disziplin-Blöcke aus `feldspielWert` (210 -> 12 Zeilen), `entscheideBallaktion` (496 -> 444), `versucheSteal` (190 -> 84),
   `stepFeldspielLive` (425 -> 395), `zeichneFeldspiel` (441 -> 351) und `bodenFeldspiel` (106 -> 34) als 14 eigene Funktionen
   in die EIGEN-Module von Basketball, Football und Hockey (je ein Commit); Fingerabdruck gleich Soll nach jeder Disziplin
   (alle Schutzsummen), rho ohne Cache bytegleich für alle drei, Bilder `docs/design/engine-phase2-schritt2-feldspiel-06-12/`,
   Liste in `arena-engine/CLAUDE.md` Abschnitt „Phase 2, Schritt 2 (Feldspiel)“. Im Chassis blieben die gemeinsame
   Entscheidungskette (Ternär-Terme je Disziplin), Einschübe unter 10 Zeilen, `bewegeSpielerLive`, die Feldspiel-HUDs. **Offen:** `updateHudBahn`/`updateHudBuehne`,
   Schritt 3 (`window.__arena`).
   **Phase 2 Schritt 3 erledigt 06.12. (Branch `claude/engine-phase2-schritt3-06-12`):** die disziplineigenen Sonden und
   Messhebel aus dem `window.__arena`-Literal (131 von 288 Schlüsseln, `90-03` 3.719 -> 2.026 Zeilen) stehen je Disziplin als
   `function sondenX(){ return {…}; }` im EIGEN-Modul von 17 Disziplinen; `90-03` mischt sie mit `...sondenX()` ein (statt
   `Object.assign`: gleicher Zeitpunkt, Objekt erscheint in einem Schritt). Schlüsselmenge gleich (Wächter
   `tests/arena-sonden-schluessel.test.ts`), Reihenfolge belegt egal, Fingerabdruck gleich Soll, rho ohne Cache bytegleich für
   18 Disziplinen, Bilder `docs/design/engine-phase2-schritt3-06-12/`, Tabelle in `arena-engine/CLAUDE.md` Abschnitt „Phase 2,
   Schritt 3“. **Damit ist Phase 2 abgeschlossen** bis auf `updateHudBahn`/`updateHudBuehne` und die Feldspiel-HUDs
   (Ternär-Ketten je Anzeige-Element, nicht ohne Umbau der Rümpfe teilbar).
8. **#24** Messcache je Disziplin (rho/Pp/Fingerabdruck nur neu, wenn sich der Abschnitt geändert hat).

Danach, weiter klein: **#22** Server-Alarm.

**Stufe 2 – Fehler, die Chris sieht (Qualität vor seinem Testlauf)**
9. **#6** Plus/Minus- und Zahl-Baustein (behebt die ungefärbten Differenzen an der Wurzel).
10. Sichtprüfung aller neuen Seiten am aktuellen Spielstand + Fixes aus der Tabelle oben (Team › Verträge/Kader, Ausrüstung-Verlauf, TDM-Text).
11. **#3** Seiten-Wächter als Skript, gleich aus der Sichtprüfung heraus gebaut (Scroll, Überlauf, Farben, rohe IDs) – danach in CI.
12. Arena-Seite scrollt (1947 px bei 1080).
13. Arena-Spieldauer abschließen: Breaking/I-Spy → Hockey → Mini-DM (je Review + App-Bildfolge).

**Stufe 3 – Spielinhalt (Chris' Entscheidungen 02.12.)**
14. Ruhm-Regel 2: Mockup + Erklärung → Chris → Bau (inkl. Ausrüstung-Bugs). Erledigt 05.12.
15. Ausrüstung Phase 2 (Ausrüsten + Wirkung als On-top-Effekt).

**Stufe 4 – Tempo der App und der Entwicklung (mittel)**
16. **#18** Paketgrößen messen → **#17** Spielerdaten aus dem Browser-Paket → **#5** Icons verkleinern.
17. **#23** Fehlerprotokoll der App nach `bug-reports`.
18. **#26** Aufräumregel Sicherungen/alte Spielstände.
19. **#28** Abhängigkeiten wöchentlich (Renovate/Dependabot).

**Stufe 5 – große Umbauten (je PR-Serie, Opus-Review, Fingerabdruck als Abnahme)**
20. **#16** Spielstand-Blob zerlegen (bis 17 MB je Schreibvorgang; #15 geht darin auf).
21. **#25** Spieltag-Auflösung parallel (erst messen, ob es nötig ist).

**Stufe 6 – nach Gelegenheit, immer beim ohnehin anstehenden Seitenumbau**
- **#9** Navigation, **#10** Rückfragen im neuen Stil, **#14** Tabellen über `BcTable`, **#11** `globals.css` entrümpeln, **#13** Shell entlasten.
- Restliche alte Seiten (Merkliste, Lexikon, Changelog, Login), Altlasten (Tabelle unten).
- **#20** alte Szenen und PixelLab-Liste – sobald Chris den Account wieder aktiviert (Erinnerung Samstag).

Realistisch für Samstag: Stufe 1 (Punkte 1–6 sicher, Engine-Aufteilung und Messcache begonnen), danach Stufe 2 so weit es reicht.

### Altlasten vom letzten Mal

| Punkt | Bereich | Stand | Quelle |
|---|---|---|---|
| Fremde Kasse serverseitig im Scouting-Nebel vergröbern (heute nur in der Anzeige) | Nebel, Sicherheit | **Befund und Plan 06.12. (Abschnitt unten), nicht gebaut: Blob-Fall, eigener Schritt** | Liste 29.11. |
| Concurrency-Kommentar in `.github/workflows/oly-image.yml` nachziehen | CI | offen | Liste 29.11. |
| Takeshi-/Zeitfahren-Format für Nicht-Battle-Spielstände ableiten | Arena-Formate | offen | Liste 29.11. |
| `FoundationMarketSellShellHost.tsx` entfernen (durch Verkaufstisch ersetzt) | Aufräumen | offen | Liste 29.11. |
| Verkaufs-Einschätzung noch im alten Stil | Transfermarkt | offen | Liste 29.11. |
| Verhandlungstisch: Lücken gegenüber dem Mockup | Transfermarkt | offen | Liste 29.11. |
| Hockey-Rollen „bringt/kostet“ aus dem Mockup fehlt | Einsatzliste | erledigt 06.12. (Befund: das Mockup vom 17.11. kennt kein Hockey, die Zeilen stammen aus dem Konzept 28.11. Stufe M; gebaut als Block im Reiter „Rolle“, qualitativ aus der Motor-Rollentabelle, nur wenn `hockeyFormatFuer` = „rollen“; Test gleicht Tafel und Motor ab). Offen: „beste Rolle für diesen Spieler“, Warnung „kein Defensiver“ ab 4 je Seite, Basketball-Gegenstück | `docs/design/hockey-rollen-06-12.md`, `docs/design/hockey-rollen-06-12/` |
| Shootout-HUD: Lücken gegenüber dem Mockup | Arena-HUD | offen | Liste 29.11. |
| PP-Referenzen nach der ersten vollen Saison aus echten Spielständen neu ziehen (Climbing-Route, Takeshi weit, Spielzeit, Dauer, TDM-Serie) | Wertung | offen, nach Saisonende | Bau-Dokumente 30.11./01.12. |
| Porträt „Lakshmi Ekelemann“ fehlt (404) | Bilder | offen | Liste 29.11. |
| Takeshi Pp ~22 (Optimum < 15): neues Rezept des Kurses weit, Pp gepoolt 8,5 / 8,3; Rest: Will 2 unter der Matrix | Arena, Matrix-Treue | erledigt 06.12. | `docs/design/takeshi-pp-06-12.md` |
| TDM: extreme Kantersiege bleiben auch mit 5 Gefechten kurz (~80 s Uhr) | Arena, Spieldauer | erledigt 06.12. (Deckel 5 -> 7 Gefechte, Kantersiege 188 bis 218 s; Abschnitt 4a) | `docs/design/dauer-tdm-minidm-01-12.md` |

### Befund und Plan: fremde Kasse serverseitig (06.12.)

**Befund (gemessen an einer Kopie des Live-Spielstands, 14,7 MB):** Der Browser bekommt den ganzen Spielstand als Blob (`GET /api/singleplayer-state`, einziger Filter heute `spielstandFuerBrowser` nur für `ausruestung`). Fremde exakte Kassenwerte stehen dort in: `teams[].cash` und `teams[].budget` (alle 32), `seasonState.seasonSnapshots[].finalStandings[]/teamSnapshots[]` (`cashEnd`, `cashFc`, `cashTotal`, `cashSeasonEnd`, `cashCarryOver`, `cashEntry`), `spieltagFinanzen[].cashDelta` (Kassenverlauf je Team), `marketingStand.<team>.ansKasse`, `ligaDraft.teams.<team>.startKasse`, Sponsor-/Kredit-/Apron-Logs (`cashDelta`, `borrowerCashDelta`, `lenderCashDelta`, `rewardCash`). Dazu `GET /api/season/standings-overview` (`cash`, `cashFc`, `cashTotal` je Team, Zeilen 220/417/455/491/528). Die Sponsoren-Seite ist sauber, weil sie einen eigenen Slice (`baueSponsorUebersicht`) hat; die Teams-Seiten (`kasseSpanne`, `gehaltsSpanne10`) vergröbern nur in der Anzeige.

**Warum nicht „mal eben“:** (1) Der Client rechnet lokal mit den Werten (rund 200 Dateien lesen `cash`/`budget`, u. a. Finanzen-Vergleich, Vorstand, Marktvorschauen); vergröberte Werte im Blob ändern dort still Zahlen. (2) `PUT /api/singleplayer-state` schreibt den Client-Blob zurück; vergröberte Fremdkassen würden auf dem Server landen, wenn der Schreibweg sie nicht wie bei `ausruestung` (`uebernehmeServerAusruestung`) vom Serverstand zurückholt. Ein Teilfilter nur an `teams[].cash` brächte keine Sicherheit, solange Snapshots und Spieltag-Finanzen dieselben Zahlen tragen.

**Plan (Aufwand grob 2 bis 3 Tage, drei Schritte):**
1. Slices statt Blob-Felder: `baueFinanzVergleich(gameState, viewerOwnerId)` (Muster `baueSponsorUebersicht`) liefert je Team entweder exakt (eigen über `canOwnerManageTeam`, oder `isScoutingNebelAus`) oder die Nebel-Stufe (`kasseSpanne`, `gehaltsSpanne10`, Rang). Alle Fremd-Anzeigen (Teams-Liste, Liga, Finanzen-Vergleich, Standings-Overview) lesen nur noch diesen Slice.
2. Auslieferung filtern: `spielstandFuerBrowser` entfernt für fremde Teams `teams[].cash/budget` (auf eine feste Stufe setzen, nie „~Zahl“ um den Wert), kürzt die Snapshot-Felder und löscht `spieltagFinanzen`, `marketingStand.ansKasse`, `ligaDraft.startKasse` und Fremd-Logs; `standings-overview` vergröbert `cash*` je Team mit derselben Funktion.
3. Schreibweg absichern: `PUT` und die Teilschreib-Routen übernehmen für nicht verwaltete Teams die Finanzfelder immer vom Server; Tests: Antwort an Manager A ohne exakte Kasse von B, Fog aus exakt, eigene Kasse exakt, zwei Menschen, Round-Trip GET→PUT lässt Serverkassen unverändert, KI und Buchung unverändert (Fingerabdruck der Wertung).
Vorher klären: welche Client-Rechnungen echte Fremdkassen brauchen (KI-Vorschauen im Browser gehören auf den Server oder bekommen die Stufe).

### PixelLab (wartet auf Chris: Account wieder aktivieren)

Requisiten/Kulissen, keine neuen Charaktere oder Animationen:

| Wofür | Was | Quelle |
|---|---|---|
| Climbing, Gebiete 2 und 3 | eigenes Gelände für Eisfall und Halle (heute Canyon-Aufbau auf anderer Wand), Sprites für Seilbrücke und Abseilstelle | `docs/design/climbing-lange-route-30-11.md` |
| Takeshi, Burghof | Brunnen, Galerie, Fackeln, echtes Doppelflügel-Tor, Hof-Boden | `docs/design/takeshi-langer-kurs-30-11.md` |
| I-Spy, zweite Halle | prüfen, ob die vorhandenen Hallen reichen oder eine eigene zweite Halle nötig ist | `docs/design/dauer-breaking-ispy-01-12.md` (Branch) |
| Breaking, Runde 2 | optional: Eskalations-Requisiten für den zweiten Kampf | Branch Breaking/I-Spy |

## Verbesserungen (Audit 02.12.)

Volle Liste mit Belegen, Aufwand, Risiko und erstem Schritt: `docs/design/verbesserungen-audit-02-12.md`. Empfohlene Reihenfolge:
1 → 2+4 → 3, danach nach Gelegenheit. Kein Punkt ändert die Wertung; 12 (Engine schneiden) nur bytegleich (Fingerabdruck unverändert).

| Punkt | Bereich | Aufwand | Stand |
|---|---|---|---|
| 1. `docs/` (1,8 GB, ~4.000 Abnahme-Bilder) aus dem Server-Image: `.dockerignore` schließt `docs` nicht aus, `COPY . .` nimmt alles mit (nachgeprüft 02.12.) | Deploy, Platte | S | offen |
| 2. CLAUDE.md kürzen (108 KB, 29 % Fingerabdruck-Verlauf), Details in Doku/Unterordner-CLAUDE.md | Kosten je Auftrag | S | offen |
| 3. Seiten-Wächter: ein Skript über alle Ansichten am Spielstand-Abbild (Scroll, abgeschnittener Text, ungefärbtes Plus/Minus, rohe IDs) | Qualitätssicherung | M | offen |
| 4. Fingerabdruck als Soll-Datei je Disziplin statt Prosa in CLAUDE.md | Konflikte | S | offen |
| 5. Disziplin-/Klassen-/Rassen-Icons verkleinern (82 PNGs, 69 MB, bis 1382 px) | Ladezeit | S | offen |
| 6. Plus/Minus und Zahlen aus einem Baustein | UX | S | offen |
| 7. Vorlage für Regel-Stempel (30 Stempel, 24 Build-Args je dreifach) | Entwicklungstempo | M | offen |
| 8. CI: nur betroffene Tests, Spiel-Smoke (~16 min) entlasten | Entwicklungstempo | M | offen |
| 9. Navigation: einheitliche Namen, Testwerkzeuge raus | UX | S | offen |
| 10. Rückfragen im neuen Stil statt 23 Browser-Dialogen | UX | M | offen |
| 11. `globals.css` (1,7 MB, auf jeder Seite) entrümpeln, ~900 tote `.nl-`-Klassen | Ladezeit | M | offen |
| 12. Arena-Engine (80.000 Zeilen) in Abschnitte schneiden, bytegleich zusammensetzen | Konflikte | L | Phase 1 + 1b erledigt (06.12., 161 Module je Disziplin, `--liste`); Umsortieren (Weg b) offen |
| 13. Shell entlasten: neue Seiten holen ihre Daten selbst (eine Funktion mit 12.700 Zeilen) | Konflikte, Tempo | L | offen |
| 14. Tabellen über `BcTable` (Regel „alle sortierbar“) | UX | M | offen |
| 15. Spielstand schlank halten | Serverlast | S | offen |

### PM-Nachmessung 02.12. (zusätzlich zum Audit)

| Punkt | Beleg | Aufwand | Stand |
|---|---|---|---|
| 16. **Spielstand-Blob zerlegen:** `season_states.payload_json` ist je Spielstand **ein** JSON von bis zu **17 MB** und wird bei jedem Schreiben komplett neu geschrieben (`lib/persistence/save-repository.ts:1864`, `replaceSingleton`). Größte Teile: `persistedSeasonDerivations` 3,5–5,8 MB (abgeleitet, prüfen ob nachrechenbar/Cache statt Speicher), `seasonSnapshots` 2,9–6,2 MB (Historie → eigene Tabelle je Saison, nur bei Bedarf laden), `injuryEvents` 1,5–2,4 MB, `playerDisciplinePerformances` bis 1,7 MB. Nutzen: jeder Klick/Spieltag schneller, kleineres Abbild, weniger RAM. Prüfen, ob der Browser den ganzen Blob bekommt. Erweitert Audit-Punkt 15. | Abbild 02.12., 6 Spielstände, `season_states` 69,6 MB | M–L | offen |
| 17. **Spielerdaten im Browser-Paket:** `lib/data/mediaAssets.ts` wird von **44** Client-Komponenten importiert und zieht `oly-player-attributes.json` (1,9 MB, über `playerAttributeSheetData.ts`) und `player-portrait-map.json` (0,4 MB) mit ins Browser-Paket. Porträt-Pfad-Funktion in ein kleines eigenes Modul ohne Attribut-Tabelle schneiden. | `lib/data/mediaAssets.ts:1-7` | S–M | offen (mit 18 nachmessen) |
| 18. **Einmal messen, was jede Seite lädt:** `@next/bundle-analyzer` einbauen und je Seite die Paketgröße festhalten (Grundlage für 11, 17, Engine). | – | S | offen |
| 19. **Toter Code finden:** `knip` (oder `ts-prune`) über `app/ lib/ components/` laufen lassen; alte Seiten (`*-v2`, `*NewLook`, `LegacyLineupLabClient` 6.648 Zeilen, `ai-needs-picks-compare-service` 9.822 Zeilen) sind noch verdrahtet und haben viele Tests. Nach jedem Seiten-Umbau die alte Fassung samt ihrer Tests entfernen – senkt auch die CI-Zeit (1.376 Testdateien). | Zählung 02.12. | S (Werkzeug), dann Wellen | offen |
| 20. **Alte Szenen-HTMLs** `public/szenen/` (87 MB) noch von `DisciplinePixelScene.tsx`/`discipline-scenes.ts` genutzt – fallen mit der PixelLab-Umstellung weg, dann löschen. | `du public/szenen` | S | wartet auf PixelLab |
| 21. **Regeln als Lint-Regeln statt Prosa:** CLAUDE.md-Regeln, die sich prüfen lassen, in `eslint.config.mjs` gießen (z. B. `process.env.OLY_*` nur in `lib/resolve/*` – heute lesen **86** Dateien in `app/`/`lib/` direkt; kein `teams[0]`/`"user_local"`/`=== "online_4v4"` (Mehrspieler); keine eigene Schrift/Farbe außerhalb der Tokens; kein `window.confirm`). Fehler fallen beim Schreiben auf, CLAUDE.md wird kürzer. | `git grep process.env.OLY_` | S–M | offen |
| 22. **Server-Stand prüfen:** Deploy blieb schon mehrfach tagelang stehen, Spiegel standen 5 Tage – gemerkt hat es keiner. Push-Alarm verworfen (Chris 05.12.), stattdessen prüft die PM per HTTPS; Healthcheck meldet Commit (`scripts/pruefe-server-stand.ts`, im SessionStart-Hook). | CLAUDE.md Abschnitte Deploy/Spiegel | S | gebaut (05.12., `docs/regeln/server-betrieb.md`) |
| 23. **Fehler-Protokoll aus der App:** kein Fehler-Monitoring (kein Sentry o. ä.). Unerwartete Server- und Browserfehler automatisch als Meldung in `bug-reports` (gleiche Mechanik wie die Flagge), mit Seite und Spielstand – Agenten sehen Fehler, die Chris nie meldet. | `package.json` | S–M | **gebaut** (05.12., `claude/fehlerprotokoll-05-12`) |
| 24. **Messergebnisse zwischenspeichern:** rho-/Pp-/Fingerabdruck-Messungen laufen bei jedem Auftrag neu (Minuten bis Stunden). Ergebnis je Disziplin unter dem Hash von Engine-Abschnitt + Kader ablegen und nur neu messen, wenn sich der Hash ändert – passt zur Engine-Aufteilung (12); Grundlage seit 06.12.: `moduleFuerDisziplin()` in `scripts/lib/engine-module.mjs` liefert je Disziplin die Module (EIGEN + CHASSIS + KERN), deren Hash den Cache-Schlüssel bilden kann. **Gebaut 06.12. (`claude/messcache-06-12`):** `scripts/lib/messcache.mjs`, eingebaut in `miss-alle-disziplinen.mjs` (rho) und `messe-arena-einfluss.mjs` (Pp, je Saatversatz); der Fingerabdruck bleibt bewusst ungecacht; Anleitung `docs/regeln/abnahme-arena.md` Abschnitt „Messcache“. | – | M | gebaut |
| 25. **Spieltag-Auflösung parallel:** Die Disziplinen eines Spieltags laufen im Node-Motor; unter Last war `OLY_ARENA_NODE_TIMEOUT_MS=400000` nötig. Prüfen, ob sie nacheinander laufen, und auf mehrere Worker verteilen. | Auflösung messen | M | offen (erst messen) |
| 26. **Alte Spielstände und Sicherungen aufräumen:** Abbild 240 MB bei 6 Spielständen; `/root/oly-save-sicherungen/` wächst ohne Grenze. Aufbewahrungsregel (z. B. letzte 10 Sicherungen + je Saisonende eine) und Archiv-Knopf für alte Spielstände. | Abbild 02.12. | S | gebaut, wartet auf Einrichtung durch Chris (05.12., `docs/regeln/server-betrieb.md`) |
| 27. **Probe-Server vor dem Live-Deploy:** Jeder Merge geht sofort live. Ein zweiter Container (`oly-probe`) auf dem Server baut `main` zuerst gegen eine Kopie des Spielstands und fährt einen kurzen Spieltag-Smoke; erst grün → live. Fängt Fehler ab, die nur mit echtem Spielstand auftreten. RAM des Servers vorher prüfen. | – | M | verworfen (Chris 02.12.) |
| 28. **Abhängigkeiten aktuell halten:** Renovate/Dependabot für Sicherheits-Updates (Next 16, React 19, Vitest 4), gebündelt einmal je Woche, damit kein großer Versionssprung auf einmal anfällt. | `package.json` | S | gebaut, wartet auf Einrichtung durch Chris (05.12., `docs/regeln/server-betrieb.md`) |
| 29. **Gewichtheben: weitere kg-Anzeigen auf Sinclair prüfen:** Bühne zeigt sonst weiter kg der Größe (Versuchstafel, Ticker „braucht 145 kg“), die Duell-Kachel Sinclair; nur die Zweikampf-Zeile nennt beide Zahlen (`docs/design/heben-kg-anzeige-06-12.md`). | `arena-engine/46-05` | S | offen |
