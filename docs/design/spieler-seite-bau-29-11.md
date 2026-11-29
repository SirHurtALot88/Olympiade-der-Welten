# Spieler-Seite im neuen Stil: Bau und Abgleich (29.11.2026)

Vorlage: `public/mockups/spieler-modern-24-11.html` (Baukasten `public/mockups/modern-24-11/`), Erklärung `docs/design/spieler-teams-modern-24-11.md`
(Abschnitt 6a gilt vor allem anderen). Chris hat die Mockups am 24.11. freigegeben, gebaut wird seit 28.11.

| | |
|---|---|
| Branch | `claude/spieler-seite-bau-29-11` (von `origin/main`) |
| Neue Dateien | `app/foundation/spieler-modern/SpielerModern.tsx`, `spieler-modell.ts`, `spieler-modern.css` |
| Entfernt | der ganze Ordner `app/foundation/players-table/` (Tabelle, Vergleichs-Overlay, Podium, Query-Chips, Streudiagramm-Kachel, Ridgeline, Spalten-Vorgaben, Nebel-Hilfe) |
| Verdrahtung | `FoundationShellRouterBody.tsx` (`SpielerModern` statt `FoundationPlayersTableNewLook`), `use-foundation-shell-router-body-scope.tsx` (`foundationSpielerModernProps`: Betrachter-Team, Besitzer der Merkliste, `setGameState`), `foundation-panel-prefetch.ts` |
| Tests | neu `tests/spieler-seite-modern.test.ts` (26 Prüfungen), 14 Altsuiten umgestellt, 2 entfernt (siehe unten) |
| Aufnahmen | `scripts/screenshot-spieler-seite-bau.ts` (echte App, Kopie des Live-Abbilds, Auto-Export aus), Bilder unter `docs/design/spieler-seite-bau-29-11/` |

## 1. Was gebaut ist

- **Kopfzeile ohne zweiten Titel** (29.11. nachgezogen: das Mockup hat nur EINEN Kopf, der Titel „Spieler“ steht schon in der Shell-Kopfzeile): eine Zeile unter der Shell mit Dachzeile, Umfang als Reiter (eigene Liga, andere Liga, Alle, Mein Kader, Freie, Merkliste mit Zähler), rechts vier Kennzahlen der
  Auswahl, ohne zweites Wappen und ohne zweites „Spieler“ (spart rund 90 px Höhe: 15 statt 14 Zeilen bei 1920, 18 statt 17 bei 1710) (Anzahl, exakt bekannt, Ø Marktwert, verletzt).
- **Filter links** (einklappbar, „zurücksetzen“): Schnellfilter, Klasse (Klassenfarbe, Icon), Rasse, Team (32 Wappen, oben Liga 1, unten Liga 2),
  Disziplin-Eignung mit Schwelle, Preis-Histogramm (Balken klickbar), Vertrag, Attribut-Schwellen, Nebel-Hinweis. Die Zähler der Chips rechnen die
  übrigen Filter mit.
- **Drei Ansichten:** Tabelle, Streudiagramm, Vergleich (2 bis 4 Spieler, Haken je Zeile, Knopf „Vergleichen n / 4“).
- **Sechs feste Spalten-Sätze:** Überblick, Leistung, Eignung, Vertrag & Geld, Training & Entwicklung, Attribute (Entscheidung 1). Dazu Suche und
  der Zeitraum Saison / All-Time.
- **Feste Spalten:** Vergleichs-Haken, Stern (Merkliste je Manager), Bild, Name mit Klasse in Klassenfarbe samt Icon und Rasse mit Icon, Team (Wappen).
  Der eigene Kader hat die orange Kante, Verletzte eine rote. Klick auf die Zeile öffnet das Spielerprofil, Klick auf das Wappen das Team.
- **Traits in eigener Spalte, gestapelt** (Entscheidung 3): Überblick und Training & Entwicklung, bis drei Zeilen, der Rest als „+n“ und im Tooltip.
- **Alle Tabellen sortierbar, Rang 1 ist der beste:** jeder Spaltenkopf, auch jede der vier Achsen, der 20 Disziplinen und der 12 Attribute einzeln. Zahlen
  zuerst absteigend, Namen und Kosten (Gehalt, Forderung, Kaufpreis) aufsteigend, ein zweiter Klick dreht. Fehlende Werte stehen immer am Ende.
- **Blattgröße nach der Höhe:** so viele Zeilen, wie in die Tafel passen (`ResizeObserver`), die Zeilen füllen die Höhe. Kein Seitenscroll, die Seite
  nutzt Breite und Höhe voll (Einheit `--spu` wie bei der Team-Seite).
- **Gehalt** groß je Saison, klein je Spieltag. **MW-Anzeige** über `resolveMwVkAnzeige` (eigene Spieler: VK, Klammer VK minus MW; fremde: Marktwert, immer
  exakt). **Form** als Pfeil plus Zahl, **Moral** als Gesicht (`BcMoralGesicht`) über `baueFormMoralAnzeige`. **Verletzt** = rote Marke „verletzt · n ST“,
  Tooltip „nicht einsetzbar, in seiner Verletzungs-Disziplin nur 50 %“.
- **MW-Hover** (Chris’ Punkt 6, unverändert aus der alten Tabelle übernommen): bei fremden Spielern die Zerlegung des Marktwerts (fünf größte
  Disziplin-Ränge plus Rest), bei eigenen die Posten des Verkaufspreises (Saison-MW, Faktor, Rangbonus), der Zellen-Tooltip nennt Rest-Buyout, Netto und
  den Vergleich mit dem Kaufpreis.
- **Scouting-Nebel** (Abschnitt 2), **Mehrspieler** (Abschnitt 3).

## 2. Scouting-Nebel

Feste Stufen, nie „~Zahl“: unbekannt = 10er-Stufe, beobachtet = 5er-Stufe, gescoutet (eigener Kader) exakt. Eine Einstellung schaltet den Nebel ganz ab
(`isScoutingNebelAus`, die Seite zeigt dann „Nebel ist ausgeschaltet“ und alles exakt).

| Größe | Fremder Spieler |
|---|---|
| Marktwert, Player Points (Saison und Rang), Einsätze, Form, Verletzung, Vertragsrest, Kaufpreis, Traits | öffentlich, exakt |
| Gesamt, vier Achsen, 20 Eignungen | Stufe („90–99“ im Kopf, „40+“ in den Feldern); „beste Disziplinen“: unbekannt nichts, beobachtet eine mit Stufe, gescoutet drei |
| Moral | unbekannt „?“, beobachtet nur das Gesicht, gescoutet mit Zahl |
| Gehalt | Vierer-Stufe („4–8“, je Spieltag „0,2–0,4“), gescoutet exakt; freie Spieler: Forderung exakt |
| Potenzial, Forderung, Vertragsform, Belastung, Werbewert, Werbegeld, Entwicklung, Trainingsziel | „verdeckt“ |
| Trainingsvorlieben | unbekannt verdeckt, beobachtet ein Liebling, gescoutet alle drei (`vorliebenSichtFuerStufe`) |

- **Sortieren:** der Sortierschlüssel ist die untere Stufengrenze (`nebelSortWert`), die Zeilen liegen vorher nach Name geordnet, die Sortierung ist stabil.
  Bei Gleichstand der Stufe entscheidet also der Name, nie ein verdeckter Wert. Die Fußzeile sagt es („im Nebel nach Stufe sortiert“).
- **Filtern:** Schwellen („ab 60“, „Speed ≥ 70“) rechnen mit der sichtbaren Stufe (`stufeAb`). Marktwert- und Vertragsfilter kennen keinen Nebel.
- **Streudiagramm:** ein verdeckter Wert steht als gestrichelter Balken über seine Stufe, nie als Punkt.
- **Vergleich:** Gold nur, wenn der beste Wert feststeht; überschneiden sich zwei Stufen, gibt es keinen Sieger.
- Der Finanzwert eines Teams kommt auf der Seite nirgends vor (Test).

## 3. Mehrspieler

- Das aktive Team ist `activeManagerTeamId` (Prop `viewerTeamId`), nie „das erste menschliche Team“; „Mein Kader“, die orange Kante, der Nebel und die
  VK-Anzeige hängen daran (Test sperrt `humanControlled`, `teams[0]`, `user_local`).
- Die Merkliste gilt je Manager: Besitzer ist `activeOwnerId`, normalisiert (`normalisiereMerklistenBesitzer`), geschrieben über `schalteMerkliste`
  ohne Netzaufruf (der Autosave nimmt es mit, wie in der Team-Ansicht). Franky schreibt nie in Chris’ Liste.
- Die Seite verwaltet keine Käufe; Verkaufen und Verlängern bleiben Aktionen der Team-Seite.

## 4. Abgleich Mockup | App (drin / angepasst / fehlt)

| Mockup-Feature | Stand | Anmerkung |
|---|---|---|
| Umfang als Reiter (eigene Liga, andere, Alle, Mein Kader, Freie, Merkliste mit Zähler) | drin | Liga-Reiter nur bei aktivem Liga-Split |
| Kennzahlen: Anzahl, exakt bekannt, Ø Marktwert, verletzt | drin | |
| Filter links, einklappbar, „zurücksetzen“ | drin | wird der Platz knapp, scrollt nur das Filterfeld |
| Schnellfilter (verletzt, einsetzbar, Form ▲/▼, zufrieden, unzufrieden, mit Pixel-Figur, Schnäppchen) | drin | „zufrieden“ und „unzufrieden“ rechnen über die Nebel-Stufe der Moral |
| Klasse (13 Icons in Klassenfarbe), Rasse, Team (32 Wappen) | drin | |
| Disziplin-Eignung (20 Kürzel plus Schwelle ab 50/60/70/80) | drin | wählt zugleich die Sortierung nach dieser Disziplin |
| Preis-Histogramm, Balken klickbar | drin | |
| Vertrag (läuft aus, +1, +2, später, mit Zähler) | angepasst | „läuft aus“ ist die App-Regel `vertragLaeuftAus` (Restlaufzeit 0); das Mockup zählte die 1 dazu |
| Attribut-Schwellen als Chips | angepasst | wirkt nur auf Spieler, deren Attribute im Client liegen (eigener Kader, siehe Abschnitt 5) |
| Nebel-Hinweis unten im Filter | drin | |
| Suche, Zeitraum Saison / All-Time | drin | All-Time aus `careerLeagueStats` (PP und Einsätze über alle Saisons) |
| Sechs Spalten-Sätze, Umschalter Tabelle / Streudiagramm, „Vergleichen n / 4“, aktive Filter als Marken | drin | |
| Feste Spalten (Haken, Stern, Bild, Name mit Klasse und Rasse, Team), orange Kante, Klick auf Zeile / Wappen | drin | |
| Satz Überblick: Gesamt, POW/SPE/MEN/SOC, beste Disziplinen, PP mit Liga-Rang, PP je Einsatz, Einsätze, Form, Moral, Zustand, MW, Gehalt, Vertrag | drin | plus Traits (Entscheidung 3); die höchste Achse ist farbig hinterlegt |
| Satz Leistung: Einsätze, PP, PP-Balken bis 5, Form, Form-Verlauf, Moral, Belastung, Zustand | drin | |
| Leistung: Bestwert je Einsatz | fehlt | die PP je Einsatz stehen nicht im Client-Payload (siehe Abschnitt 5) |
| Leistung: „Stärkste Einsätze“ | angepasst | „Meiste PP in“: die drei Disziplinen mit den meisten Saison-PP (Summe je Disziplin aus dem Directory-Slice) |
| Satz Eignung: Gesamt, 20 Disziplinen als Wärmefeld (gewählte umrandet), PP | drin | |
| Satz Vertrag & Geld: MW, Kaufpreis, Wertänderung, Gehalt, Forderung, Vertrag, Vertragsform, PP je 10 C, Werbewert, Werbegeld | drin | Werbewert und -geld sind die echte Marketing-Rechnung (`marketingTeamUebersicht`), nur eigener Kader und gescoutete Spieler, nur wenn die Regel im Spielstand aktiv ist |
| Satz Training & Entwicklung: Gesamt, Potenzial, Entwicklung, Trainingsziel mit ×1,30/×1,00/×0,50, Vorlieben, Belastung, Form, Moral, Zustand | angepasst | Entwicklung = gebuchte Attributpunkte der Saison (`baueSaisonFortschritt`), nicht die Änderung des Gesamtwerts mit Wort; Trainingsziel = gesetztes bzw. zuletzt gebuchtes Ziel (der KI-Vorschlag braucht den teuren Kontext und fehlt); Vorlieben zeigt „–“, solange die Regel im Spielstand noch nicht gilt |
| Satz Attribute: 12 Attribute als Wärmefeld, Potenzial, PP | angepasst | fremde Spieler „?“ (Attribute werden erst im Profil geladen) |
| Vergleich: Figur/Porträt, Klasse, Team, Scouting-Stand; Werte, Attribute, 20 Säulen, Leistung, Vertrag und Geld, Vorlieben | drin | die Attribut-Zeilen entfallen, wenn kein Spieler Attribute im Client hat (ein Hinweis steht dafür da); Gold nur bei feststehendem Sieger |
| Streudiagramm: Marktwert (exakt), Hochachse wählbar, Klassenfarbe, orange Ring, Median, bestes Preis-Leistungs-Verhältnis, Balken für verdeckte Werte | drin | Namen nur an den bis zu acht höchsten Punkten und nur ohne Überdeckung |
| Rang gegen die Liga des Spielers | drin | PP-Rang je Liga (freie Spieler: gegen alle), Rang 1 ist der beste |
| Entfällt laut Mockup: Spalten-Menü, gespeicherte Ansichten, CSV/TSV, Ridgeline, Podium, aufklappbare Zeilen, Ø Gesamt | entfällt | wie in Abschnitt 1.4 der Erklärung |
| Beispielwerte im Mockup (Scouting-Stand, Vorlieben, Ziel, Entwicklung, Werbewert, Werbegeld) | ersetzt | siehe die Zeilen oben: echte Rechenstelle oder ehrlich ausgeblendet |
| Graue Mockup-Leiste mit URL-Schaltern | entfällt | gehört nicht zum UI; Ansicht und Satz sind Zustand der Seite |

**Zusätzlich gegenüber dem Mockup:** Hover-Tafel an der MW-Zelle (Herleitung / Verkaufspreis, siehe Abschnitt 1).

## 5. Was fehlt und warum

- **Bestwert je Einsatz:** der Client bekommt den kompakten Spielstand, in dem `matchdayResults` auf den aktiven Spieltag beschnitten sind. Die PP je Einsatz
  lassen sich dort nicht lesen (`baueMatchdayPpReihe` braucht den vollen Ledger), und ein Serverweg dafür gehört nicht in diesen Bau. Ein Eintrag im
  Directory-Slice (`bestwert` je Spieler) wäre die saubere Lösung.
- **Attribute fremder Spieler:** `compactFoundationInitialGameState` entfernt `attributeSheetStats` aller Spieler außer dem eigenen Kader und lädt sie erst im
  Profil nach (Nebel und Payload). Der Satz Attribute, die Attribut-Schwellen und die Attribut-Zeilen im Vergleich arbeiten deshalb nur für den eigenen Kader
  voll; bei fremden Spielern steht „?“. Mit einem Slice-Feld „Attribut-Stufen“ (10er/5er je Attribut, serverseitig vergröbert) ließe sich das Mockup ganz einlösen.
- **Entwicklung als Änderung des Gesamtwerts mit Wort** („etwas besser“): braucht den Gesamtwert zum Saisonstart je Spieler, der nirgends gespeichert wird.
  Gezeigt wird die gebuchte Änderung der Attributpunkte.
- **KI-Vorschlag als Trainingsziel:** fehlt, solange der Manager kein Ziel gesetzt hat und noch kein Trainingstag gebucht ist.
- **Pixel-Figur-Filter** rechnet über `getFigurSpriteForPlayer`; er zeigt, wer eine Figur im Index hat, nicht, wer sie gerade geladen hat.
- **Toter Block `.nl-players` in `app/globals.css`** (465 Zeilen) bleibt stehen: `FoundationTeamsDetailPanel` benutzt einzelne `players-table-*`/`nl-players-*`-Klassen,
  und zwei Kontrast-Suiten lesen ihn. Aufräumen ist ein eigener, kleiner Auftrag (Teams-Seite wird ohnehin neu gebaut).

## 6. Tests

Neu: `tests/spieler-seite-modern.test.ts` (Nebel-Stufen, Sortieren und Filtern nach Stufe mit Namens-Gleichstand, Gehalts- und Moralstufe, Streu-Balken,
Vertrags-Auslaufregel, sechs Sätze, Traits-Spalte, drei Ansichten, Sortierregeln, Klassenfarbe, Gehalt groß/klein, MW/Form/Moral-Quellen, Nebel von
Trainingsziel und Vorlieben, kein Finanzwert, Mehrspieler, Verletzt, Schrift-Tokens, Bildschirmnutzung).

Umgestellt, ohne Prüfungen zu verlieren: `foundation-shell-ui-contract`, `foundation-performance-architecture` (Prefetch), `gameplay-flow-scan-contract` (Blättern statt
Virtualisieren), `league-leaders-full-ranking`, `laeuft-aus-eine-regel` (die neue Seite ruft `vertragLaeuftAus`), `herleitungen-werden-nicht-mehr-weggeworfen`,
`marktwert-hover-kommt-vom-server`, `marktwert-hover-wird-wirklich-gerendert` (rendert jetzt `SpielerModern`), `verkaufswert-nennt-den-saison-mw`,
`foundation-sellvalue-mutator-top3-ui-contract`, `players-table-sell-value-gross`, `spielerliste-vk-wert-chip`, `players-table-axis-pps`,
`player-star-tier` (die neue Seite rahmt Porträts bewusst NICHT nach OVR-Rang, weil der OVR im Nebel steht), `players-table-axis-column-layout` und
`foundation-players-axis-columns-ui-contract` (nur die Rechenstellen-Prüfungen bleiben).

Entfernt, weil sie nur Eigenheiten der alten Oberfläche festhielten: `spielerliste-filter-neben-brackets` (Query-Chips und Bracket-Raster) und
`spielerliste-sticky-und-saison-spalten` (Sticky-Spalten, Spalten-Menü, Preset „Saison“, Legende). Ihre Anliegen sind in der neuen Seite eingebaut: feste
Spalten und Blättern statt horizontalem Scroll, ein leerer Saisonstart zeigt „–“ statt lauter Akzentfläche, die Legende steht in der Fußzeile.

## 7. Aufnahmen

Alle aus der **echten App** (Dev-Server, `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0`, Kopie des Live-Abbilds vom 28.11., Saison 2 Spieltag 2, aktives
Team Death Peaches), unter `flock /tmp/oly-aufnahme.lock`; je Aufnahme misst das Skript Seitenscroll, Zeilenzahl und überbreite Zeilen (alle: kein Seitenscroll,
keine überbreite Zeile, 0 JS-Fehler).

| Ansicht | 1920×1080 | 2560×1440 | 1710×1112 |
|---|---|---|---|
| Überblick | `app-ueber-1920.png` | `app-ueber-2560.png` | `app-ueber-1710.png` |
| Leistung | `app-leist-1920.png` | `app-leist-2560.png` | `app-leist-1710.png` |
| Eignung | `app-eig-1920.png` | `app-eig-2560.png` | `app-eig-1710.png` |
| Vertrag & Geld | `app-geld-1920.png` | `app-geld-2560.png` | `app-geld-1710.png` |
| Training & Entwicklung | `app-train-1920.png` | `app-train-2560.png` | `app-train-1710.png` |
| Attribute | `app-attr-1920.png` | `app-attr-2560.png` | `app-attr-1710.png` |
| Nebel-Sortierung mit Filtern (TDM ab 60) | `app-nebel-1920.png` | `app-nebel-2560.png` | `app-nebel-1710.png` |
| Mein Kader | `app-kader-1920.png` | `app-kader-2560.png` | `app-kader-1710.png` |
| MW-Hover | `app-mw-hover-1920.png` | `app-mw-hover-2560.png` | `app-mw-hover-1710.png` |
| Vergleich | `app-vergleich-1920.png` | `app-vergleich-2560.png` | `app-vergleich-1710.png` |
| Streudiagramm | `app-streu-1920.png` | `app-streu-2560.png` | `app-streu-1710.png` |

Bildpaare „Mockup | App“ (oben das Mockup aus `docs/design/spieler-teams-modern-24-11/`, unten die App; das Mockup hat 2560 nur für Liste, Vergleich und
Streudiagramm): `paar-<ansicht>-<breite>.png` mit den Ansichten `ueber`, `leist`, `eig`, `geld`, `train`, `attr`, `nebel`, `vergleich`, `streu`.

## 8. Korrekturschleife (was beim Ansehen auffiel und behoben wurde)

1. Zähler-Marke „Merkliste n“ schwebte mitten im Reiter statt auf der Grundlinie: ausgerichtet.
2. Nebel-Hinweis im Filter wurde unten abgeschnitten: Abstände enger, Filterfeld scrollt notfalls selbst.
3. Reihe der Filter-Chips ohne `key` (React-Warnung): behoben.
4. „Läuft aus“ zählte die Restlaufzeit 1 mit, die App-Regel ist 0: auf `vertragLaeuftAus` umgestellt (Filter, Zähler, Pips).
5. Spalten „Potenzial“, „Forderung“, „Werbewert“, „Werbegeld“, „Entwicklung“ zu schmal für „verdeckt“: verbreitert.
6. Fremde Attribute zeigten „–“ (Daten fehlen im Client): jetzt „?“ mit Erklärung, im Vergleich ein Hinweis statt zwölf leerer Zeilen.
7. Streudiagramm: Achsenwerte (2,5 wurde 3) und Namen übereinander: gerade Teiler, Namen nur ohne Überdeckung.
8. Eigene Farbwerte (`#fff`, `#e8695c` …) im Quelltext: auf Tokens (`var(--bc-tinte)`, `var(--spm-a0..3)`) umgestellt (Design-Token-Wächter).

9. Doppelter Titel „Spieler“ (Shell-Kopfzeile plus eigener Seitenkopf): eigener Kopf zu einer Zeile ohne Titel und Wappen zusammengelegt; die Tafel gewinnt eine Zeile. Danach `origin/main` (#1785, #1786) hereingemerged, alle Aufnahmen und Bildpaare neu.
10. Traits-Spalte im Überblick entfällt unter 1800 px Fensterbreite (1710 war sonst überbreit).
