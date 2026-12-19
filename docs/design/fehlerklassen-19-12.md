# Fehlerklassen aus Chris' Meldungen vom 19.12. und wie wir sie künftig verhindern

Stand 19.12.2026. Grundlage: Chris' 48 Rückmeldungen im Projekt-Chat von 09:21 bis 14:50 (Berliner Zeit ca. 10:21 bis 15:50), mit Screenshots. Nur Lesearbeit am Code, nichts gebaut, keine Messläufe. Wo etwas nicht sicher belegt ist, steht **Vermutung**.

Die Frage dahinter (Chris, 19.12.): Sind das nur Einzelfehler oder kommen die gleichen Fehlerarten an mehreren Stellen vor, und wie sorgen wir dafür, dass sie in neuen Konzepten nicht wieder auftauchen?

## 1. Kurzfassung

- Die 48 Meldungen sind rund **70 einzelne Punkte**. Sie fallen in **11 Fehlerklassen**. Fast jede Klasse hat dieselbe Wurzel: **Es gibt oft schon einen zentralen Baustein, aber er wird nicht überall benutzt.** Beispiele: eine Standardreihenfolge der 20 Disziplinen (wird im Training nicht benutzt), ein Bild-Baustein mit Ersatzbild (194 von 224 Bildern laufen ohne), eine Rangfunktion für den Saisonstand (sechs Stellen sortieren selbst).
- Zwei Klassen haben **gar keinen** zentralen Baustein: die Stapelreihenfolge von Fenstern (z-index, rund 290 Einzelwerte, keine Skala) und die Frage „Was darf eine Etappe/ein Teilrennen im Schnelldurchlauf?“.
- Die dringendste Klasse sind die **Hänger** (Quicksim, Draft). Sie blockieren Chris beim Spielen.
- Die wirksamste Vorbeugung ist **nicht** „besser aufpassen“, sondern drei Dinge: (1) eine Prüfliste für jedes neue Konzept (Abschnitt 5), (2) automatische Wächter, die neue Verstöße in der CI rot machen (Abschnitt 4), (3) bei jedem Fix gleich alle Stellen mit demselben Muster mitnehmen, nicht nur die gezeigte.
- Eine Sache ist keine Fehlerklasse, sondern eine **Entscheidung für Chris**: Die Ligazuordnung der 40 Teams steht fest im Code und widerspricht Chris' Liste (Klasse 8, Punkt 8.5).

## 2. Der Katalog: welche Meldung gehört in welche Klasse

Die Nummer vorn ist die Reihenfolge der Meldungen. Eine Meldung kann in mehrere Klassen fallen.

| Nr. | Uhrzeit (UTC) | Kern der Meldung | Klassen |
|---|---|---|---|
| 1 | 09:21 | Forderung klickbar mit Hover; CA/PO absolute Zahlen; Prüfungen kompakter; Moral stärker in die Eignung; „A28,8“ unklar, Eignung soll die große Zahl sein; Ausrufezeichen bei Forderung; Training: Disziplinen immer gleiche Reihenfolge; Hinweis „Decke“ nur bei großer Wirkung; Kaderrang und Forecast | 3, 7, 8, 9, 10 |
| 2 | 09:23 | Belastung: ist „gehört ins Lineup“ im Forecast drin? | 10 |
| 3 | 09:28 | Überflüssige Texte, Overlap oben; „ST10 Ruhe“ in einem statt ST10, PAUSE, ST11 | 6, 9 |
| 4 | 09:29 | Training: Doppelklick öffnet Drawer; Einsatzzähler je Spieler | 9 |
| 5 | 09:31 | Fortschritt: Bereich „on top“; Gesamtgewinn links; Hover Training gegen Spiel; Layout | 9 |
| 6 | 09:32 | Disziplinen im Training in Standardsortierung | 3 |
| 7 | 09:38 | Vorlieben wechseln je Saison; Eignungs-Kästchen im FM-Stil (Mockup); Home ohne Kacheln | 4, 5, 10 |
| 8 | 09:40 | Zum Ladescreen / Neues Spiel ohne Aus- und Einloggen | 8 |
| 9 | 09:40 | Screenshot „nun sind es 40“ (ohne Text, vermutlich Teamzahl) | 8 |
| 10 | 09:45 | Neue Ligazuordnung falsch (W-L, V-D in Liga 2) | 8 |
| 11 | 09:46 | Im Setup Infos zum Team | 9 |
| 12 | 09:58 | Spielstart wild; Vorstand +/- Balance; Civ-Paket; Vertrauen; Transfertopf gegen Gehalt; Spielerzahl-Wunsch | 8, 10 |
| 13 | 10:01 | Draft hängt bei den Giants, keine 3 Vorschläge | 1 |
| 14 | 10:07 | Drafts für den Spieler per API (nicht für Franky als Gastgeber) | 8 |
| 15 | 10:11 | Spielerprofil: hochauflösende Bilder und Kacheln fehlen | 5 |
| 16 | 10:19 | Draft: Kartenfarben übersichtlich zeigen | 9 |
| 17 | 10:23 | Gehaltsbudget neben der Kasse | 9 |
| 18 | 10:28 | Ränge pow/spe links, men/soc rechts; Disziplin-Kästchen abheben; Liga-Teams rechts besser färben | 3, 4 |
| 19 | 10:30 | Wartende Liste nach Gesamtstärke; OVR-Filter; Standard beim Gegner-Pick | 3, 11 |
| 20 | 10:41 | Farblogik umgekehrt | 4 |
| 21 | 10:44 | Bilder fehlen öfters | 5 |
| 22 | 10:53 | Logo fehlt | 5 |
| 23 | 10:54 | Logo fehlt | 5 |
| 24 | 10:55 | Saison 1: geführter Durchlauf durch Training, Gebäude usw. fehlt | 8 |
| 25 | 10:56 | GuV ohne Hover (Zusammensetzung) | 9 |
| 26 | 10:57 | Budget Transfer/Gehalt in der Saison schiebbar | 8, 10 |
| 27 | 10:58 | Budget auch für Gebäude (Schieberegler) | 8, 10 |
| 28 | 11:00 | Prognose-Grafik: Heimspielbonus, Endwert +14,5 statt +8,9, Kasse doppelt | 7 |
| 29 | 11:03 | Saisonstand-Zahlen gegen Finanzen; Liga 1/2 trennen; eigene Fremdteam-Ansicht (Konzept und Mockup) | 7, 12 |
| 30 | 11:14 | Vorstand-Bitte als Blocker, für ein paar Spieltage fixiert, keine doppelte Strafe | 8, 10 |
| 31 | 13:07 | Aufschlüsselung liegt HINTER dem Fenster; Platz für saubere Aufschlüsselung und Gegnerkarten | 6, 9 |
| 32 | 13:11 | Impact-Liste: nur der erste Spieler mit Graph, die anderen nicht | 9 (noch nicht untersucht) |
| 33 | 13:14 | Gleiche Plätze trotz Diff und Punkten; 9:5 gewonnen, aber Diff +1 statt +2, „9:7“ fehlt | 7 |
| 34 | 13:36 | Overlap links | 6 |
| 35 | 13:37 | Scouting ändert sich nach dem 1. Spieltag nicht | 1 oder 8 (Vermutung) |
| 36 | 13:38 | Sterne durch CA/PO-Zahlen ersetzen | 7 |
| 37 | 13:41 | Mehrere Filter kombinierbar, Filter „Alle“ | 11 |
| 38 | 13:44 | Filter besser; ein Auftrag dauert „143 Spieltage“ | 10, 11 |
| 39 | 14:07 | Basketball: ist der Impact aus echten Spielwerten? | Abschnitt 6 |
| 40 | 14:11 | Basketball: 18 Punkte, aber Rating nur 1,4; Rebounds eines kleinen Spielers; ist die Basketball-Ansicht aktuell? | Abschnitt 6 |
| 41 | 14:20 | TM-Tabelle sortierbar, Standard nach Disziplin-Reihenfolge | 3 |
| 42 | 14:28 | Zeitfahren: Ruckeln, Kamera hinterher, Zoom zu stark, Minimap nicht auf der Strecke | 2 |
| 43 | 14:28 | Mausrad und Strg+Mausrad zoomen nicht; kein Knopf zurück zur geführten Kamera | 2 |
| 44 | 14:31 | Quicksim soll nur 1 Etappe rechnen, nicht die ganze Rundfahrt | 1 |
| 45 | 14:31 | Quicksim hängt | 1 |
| 46 | 14:34 | Alle 3 Etappen enden mit denselben Platzierungen | 10 |
| 47 | 14:36 | Zeitfahren hängt 3-mal gegen Ende der 3. Runde | 1 |
| 48 | 14:50 | Auftrag: kategorisieren und vorbeugen | dieses Dokument |

## 3. Die Fehlerklassen: Ursache, andere betroffene Stellen, Vorbeugung

### Klasse 1: Hänger und Abstürze (zuerst beheben)

**Meldungen:** 13, 44, 45, 47 (und evtl. 35).

**Ursachen im Code:**
- **Quicksim rechnet die ganze Rundfahrt (44), belegt.** `schnellDurch()` in `arena-engine/90-03-sonden-export-bootstrap.js` (ab Zeile 29) läuft, bis `done` wahr ist. Am Ende von Etappe 1 und 2 baut `zfRfEtappenEnde()` (61-12, Aufruf aus 64-02) das nächste Rennen und setzt `done` wieder zurück. Die Schleife kennt keine Etappen und hört erst nach Etappe 3 auf.
- **Quicksim hängt (45, 47), drei Kandidaten, keiner reproduziert.** (A) Der Tick-Lauf in `schnellDurch` steckt nicht in einem `try/catch`. Wirft ein Tick (Endstand-Anzeige, Rundfahrt-Anzeige) einen Fehler, wird das Versprechen nie aufgelöst, der Knopf bleibt auf „Spult vor …“ gesperrt. (B) Zwischen den Etappen warten Etappentafel und Lade-Pause nach der Wanduhr (zusammen bis etwa 26 s), während die Tick-Schleife weiterzählt und den Notzähler `GRENZE = 600000` verbraucht; bei Überschreitung endet der Quicksim mitten im Rennen. (C) Pro Tick läuft noch Anzeige-Arbeit (`viSchnappschuss`, `updateHudBahn`), bei drei Etappen sehr viel. A passt am besten zu „hängt für immer“.
- **Draft hängt bei den Giants (13), Vermutung.** `lib/draft/liga-draft-dienst.ts`: Die KI-Züge laufen im Hintergrund mit einer Sperre je Spielstand (`laufendeHintergrundLaeufe`, Zeile ca. 1039). Bleibt ein Lauf offen oder bricht er ab, zeigt `LigaDraftSeite.tsx:296` dauerhaft „KI pickt fertig …“ und neue Läufe werden mit `laeuft_schon` abgewiesen. Dazu kommen die Ausstiegszweige `kader_voll`, `nichts_leistbar`, `kauf_blockiert` (Zeilen ca. 430–540), die eine Antwort ohne Spielerliste liefern. Es braucht den Stand der Draft-Datei am Giants-Zug, um zu entscheiden.
- **Scouting ändert sich nicht (35), Vermutung.** Der Spieltagsabschluss ruft den Scouting-Lauf (`matchday-progress-service.ts:355`). Der Lauf bricht still ab, wenn der Stempel `scoutAuftragRegel` fehlt, wenn es keine Aufträge gibt oder wenn „Bedarf“ ohne Lücke nichts sucht. Fehler werden nur per `console.warn` geschluckt.

**Andere betroffene Stellen:** Jede Disziplin mit mehrteiligem Ende läuft durch dieselbe `schnellDurch`-Funktion (z. B. TDM Best of 3, `82-02`; Mini-DM ist als Sonderfall behandelt). Jede andere Stelle mit „Versprechen ohne Fehlerweg“ (Draft-Hintergrundlauf, Scouting-Lauf, Arena-Host `FoundationBattleArenaHost.tsx:1327`).

**Vorbeugung:**
1. Hang-Wächter `tests/quicksim-endet.test.ts`: Für jede Disziplin und jedes Teilformat (Etappe, Satz, Runde) muss der Schnelldurchlauf in begrenzter Zeit enden und genau **ein** Teilstück rechnen. Neue Disziplin heißt neuer Eintrag in der Liste, sonst Test rot (gleiches Muster wie der Sicht-Wächter).
2. Regel für den Motor: **Jede Schleife mit „bis fertig“ hat einen Deckel und ein `try/catch/finally`, das den Zustand zurücksetzt.** Jedes Versprechen hat einen Fehlerweg. Wanduhr-Wartezeiten dürfen nie in einer Tick-Schleife stecken (im Schnelldurchlauf überspringen).
3. Hintergrundläufe (Draft, Scouting) bekommen eine **Aufräumzeit**: Eine Sperre, die älter als N Sekunden ist, gilt als verwaist.
4. Fehler im Spieltagsabschluss nicht nur per `console.warn` schlucken, sondern im Spielstand als „letzter Fehler“ vermerken, damit die Anzeige sagen kann „Scouting heute nicht gelaufen: Grund …“.

### Klasse 2: Kamera, Bewegung, Eingabe (Zeitfahren)

**Meldungen:** 42, 43.

**Ursachen im Code:**
- **Kamera hängt hinterher, belegt:** `61-09-zeitfahren-iso-welt.js` (ca. Zeile 590) glättet mit `Math.min(1, dt*4)`, also einer Nachführzeit von etwa 1 s. Gleichzeitig läuft die Simulation im Zeitfahren nur etwa 14-mal pro Sekunde (`ZEIT_DEHNUNG` 4,38 in 70-01).
- **Ruckeln, sehr wahrscheinlich:** Die Bild-Zwischenrechnung `viMische` (70-01, ab Zeile 2331) mischt zwischen zwei Rechenständen `cam`, `camR`, `rennT`, `pos` und `bahnZ`, aber **nicht die Iso-Kamera `zfIsoK.x/y`**. Die Figuren laufen glatt, die Kamera springt im 14-Hz-Takt. Das wirkt wie Wackeln.
- **Zoom zu stark:** feste Stufen 24, 48, 72, 96 (61-09:33), Standard „mittel“, „nah“ schon unter 7 m Abstand zum Vordermann.
- **Minimap, Vermutung:** Punkte kommen aus der Fußposition mit Querversatz (`zfIsoFuss(u,-1)`), das Hintergrundbild ist ein eigenes Kartenbild, beide passen nicht pixelgenau.
- **Mausrad, belegt:** Der einzige Wheel-Handler der Engine (61-09:663–668) verschiebt die Kamera, er zoomt nicht und wertet Strg nicht aus.
- **Kein Zurück-Knopf, belegt:** Die freie Kamera endet nur nach 6 s ohne Eingriff (zählt nur in Sim-Ticks, bei Pause nie) oder durch Klick ins Leere. `ArenaHudZeitfahren.tsx` hat keinen Knopf.

**Andere betroffene Stellen:** Die Kameras von Climbing und Staffel (62-09), die Feldspiele (`viMischeKF`) und die Takeshi-Iso-Welt (61-15 bis 61-17) wurden nicht geprüft (**Vermutung**: gleiches Muster). Mausrad-Zoom gibt es **in keiner** Disziplin.

**Vorbeugung:**
1. **Eine gemeinsame Arena-Kamera-Regel** in `docs/regeln/ui-stil.md`: jede Arena hat Mausrad-Zoom (auch Strg), einen sichtbaren Knopf „Geführte Kamera“, und die Kamera wird im Bildtakt (nicht im Rechentakt) geglättet. Alles, was die Kamera bewegt, steht in der Bild-Zwischenrechnung.
2. Der bestehende Sicht-Wächter (`tests/arena-sicht-waechter.test.ts`) bekommt einen Punkt „Kamera-Ruck“: größter Kamerasprung zwischen zwei Bildern unter einem Grenzwert.
3. Prüfliste (Abschnitt 5) Frage „Eingabe“: Maus, Rad, Tastatur, Rückweg aus jedem Sondermodus.

### Klasse 3: Sortierung und Standardreihenfolge

**Meldungen:** 1 (Training), 6, 18, 19, 41.

**Ursachen im Code:**
- Es **gibt** die eine geordnete Liste der 20 Disziplinen: `DISZIPLINEN_GEORDNET` und `ACHSEN_REIHENFOLGE` in `lib/market/disziplin-reihenfolge.ts`. Sie wird nur von Transfermarkt, Draft-Brett und wenigen Rechenstellen benutzt.
- **Training:** Die Heatmap `app/foundation/training-modern/PlanR2.tsx:645–652` sortiert die Disziplinzeilen je Bereich **nach dem höchsten Zellenwert des gewählten Maßes** (Skillpunkte, Eignung, Decke). Deshalb wandern die Zeilen beim Umschalten. Weitere Wertsortierungen: `PlanR2.tsx:981`, `training-compact/TrainingCompactNewLook.tsx:231–243`.
- Daneben gibt es eine **zweite, andere Reihenfolge** `displayOrder` im Seed (`lib/data/foundationSeedDisciplines.ts`, TDM steht dort auf 17, Mini-DM auf 1), benutzt vom Spielplan (`sortDisciplinesForSeasonSchedule`). Wer aus Versehen diese nimmt, bekommt eine falsche Reihenfolge.
- **Tabellen:** Es gibt den Baustein `lib/ui/tabellen-sortierung.ts` (`useTabellenSortierung`, 14 Nutzer). Eigene Sortierungen statt des Bausteins: `TransfermarktModern.tsx:272–401`, `ScoutingModern.tsx:195` (Standard „rang“, nicht OVR), `DraftLive.tsx:571`, `DraftLiga.tsx`, `DraftErgebnis.tsx`, `ScoutAuftraegeSeite.tsx`, `FormBilanzModern.tsx`, `SeasonStandingsNewLook.tsx`, `EinsatzlisteModern.tsx`.
- **Achsenreihenfolge pow, spe, men, soc:** zentral `ACHSEN_REIHENFOLGE` und `ACHSEN_SPALTEN` (`stufen-farbe.ts:34`), daneben mindestens 8 handgeschriebene Listen `["pow","spe","men","soc"]` (z. B. `SeasonStandingsModern.tsx:490,512`, `SpielerModern.tsx:672`, `LineupNewLook.tsx:1408,2829,2870`, `LeistungsDetails.tsx:9`). Welche davon bei Meldung 18 die falsche war, ist nicht geprüft (**Vermutung**: Ranktafel in `components/foundation/RanksRankCell.tsx`).

**Vorbeugung:**
1. **Eine Regel:** Disziplinen erscheinen immer in `DISZIPLINEN_GEORDNET`. Hervorheben (der beste Wert) ja, umsortieren nein, außer der Nutzer klickt auf eine Spaltenüberschrift. Das gilt für Training, Scouting, Draft, Transfermarkt, Saisonstand.
2. **Eine Regel:** Jede Tabelle nutzt `useTabellenSortierung`, Standardrichtung ist eine Spalte, die der Nutzer sieht, und die Kopfzeile ist klickbar (steht schon in der Designregel „Alle Tabellen sortierbar“).
3. Seiten-Wächter (`scripts/lib/seiten-regeln.mjs`) um zwei Arten erweitern: `eigene-sortierung` (`.sort(` in Dateien unter `app/foundation` mit Disziplin-Bezug, ohne Import von `disziplin-reihenfolge`) und `achsen-liste-roh` (Literal `["pow","spe","men","soc"]`). Bestehende Treffer kommen in die Altlastenliste, neue machen den Test rot.

### Klasse 4: Farblogik

**Meldungen:** 7 (Eignungs-Kästchen), 18, 20 (umgekehrt).

**Ursachen im Code:**
- Es gibt eine zentrale Farbfunktion: `lib/foundation/stufen-farbe.ts` (`stufenFarbe`, `stufenKlasse`, `absoluteStufenKlasse` mit Schwellen 30/45/60/80, Anteile 10/20/40/20/10), dazu `quartile-tone.ts`, `player-league-heat.ts`, `ligaFarbe`. 17 Dateien nutzen sie.
- **Abweichler:** `TeamProfileNewLook.tsx:201` mit eigener Funktion `getDepthRatingTone` und festen Grenzen 80/60/45 (benutzt an den Zeilen 1220, 2091, 2155). Die Training-Heatmap `PlanR2.tsx` importiert gar keinen Farbbaustein, deshalb hat sie keine Eignungs-Kästchen. `lib/market/disziplin-reihenfolge.ts:18` hat eigene Hex-Werte für die Achsenfarben, und laut Bestand in `farben-schriften-bestand` stehen Bereichsfarben als Hex in über 12 Dateien.
- **„Farblogik umgekehrt“ (20):** Die Stelle ist **nicht gefunden** (Screenshot nicht im Code zuzuordnen). Das Muster, das fast immer dahintersteckt: **Rang** (1 ist der beste, kleine Zahl) und **Wert** (hoch ist gut) werden verwechselt. Verdächtig sind `TeamTransfers.tsx`, `teams-v2/FoundationTeamsNewLook.tsx` und die Liga-Teams-Spalte. Die Rangregel steht schon in CLAUDE.md.

**Vorbeugung:**
1. **Eine Regel:** Jede Farbe, die „gut oder schlecht“ ausdrückt, kommt aus `stufen-farbe.ts` (mit einer Richtungsangabe `groesserIstBesser` oder `kleinerIstBesser`). Kein Vergleich `wert > 60` in einer Seitendatei.
2. **Unit-Test der Richtung:** Für jede Funktion der Farbfamilie ein Test „bester Wert gibt grün, schlechtester gibt rot“, einmal für Wert und einmal für Rang.
3. Der Seiten-Wächter bekommt `farb-hex-roh` (Hex-Farbe in TSX/CSS außerhalb der Variablen-Dateien) mit Altlastenliste.
4. Für die FM-Kästchen zuerst **Mockup** (Chris hat das ausdrücklich verlangt, CLAUDE.md: größere Konzepte immer zuerst Mockup).

### Klasse 5: Fehlende Bilder und Logos

**Meldungen:** 7 (Home-Kacheln), 15, 21, 22, 23.

**Ursachen im Code:**
- Es gibt zentrale Bausteine: URLs in `lib/data/mediaAssets.ts` (`getPlayerPortraitBrowserUrl`, `getTeamLogoBrowserUrl`, `getTeamLogoModel` mit `initials`, `getGrossePortraetUrl`) und Bild-Komponenten mit Kürzel-Ersatz (`app/foundation/OptimizedMediaImage.tsx`, `components/foundation/BudgetedMediaImage.tsx`, `arena/TeamMark.tsx`).
- Benutzt werden sie nur an 18 Dateien. Es gibt **224 rohe `<img>`-Tags, nur 30 mit `onError`**, dazu 4 CSS-Stellen mit `background:url`. Beispiele ohne Ersatz: `TransfermarktModern.tsx:769,1089`, `KaderAnsichten.tsx:337`, `MeinKaderPanel.tsx:83`, `FormBilanzModern.tsx:426`, `LeadersModern.tsx` (sieben Stellen, bei `logoSrc == null` wird **gar nichts** gezeichnet), `SponsorenLigaRechnung.tsx:165`, `spielerprofil/bausteine.tsx:282,323,339`.
- Eigener, schlechter Ersatz: `TeamLiga.tsx:185`, `TeamDepthChart.tsx:66`, `TeamModern.tsx:472` blenden das Bild bei Fehler nur aus (`visibility:hidden`), also eine leere Fläche.
- Der Text „logo fehlt“ steht nirgends im Code. Chris meint leere Flächen, wo der Ersatz fehlt.
- **Profil 1024 (15):** `getGrossePortraetUrl` wird laut Notiz nur vom großen Porträt im Kurzprofil benutzt (2.984 Dateien unter `public/portraits-1024/`). `spielerprofil/bausteine.tsx:282` nimmt `data.portraitUrl` (400 px). „Kacheln“ im Profil und auf Home: **nicht belegt**.

**Vorbeugung:**
1. **Eine Regel:** Spielerbild und Teamlogo werden nur über `OptimizedMediaImage` oder `getTeamLogoModel` gezeichnet. Rohes `<img src=…portraits…>` ist verboten.
2. Seiten-Wächter-Art `img-ohne-ersatz` (JSX `<img` mit Quelle aus Porträt- oder Logo-Pfad ohne `onError`/Baustein), 194 Altlasten werden in den Altlasten-Abschnitt geschrieben, jede neue ist rot, jede behobene ein Hinweis (so wie bei den bestehenden Arten).
3. **Bilder-Vollständigkeits-Test:** ein Test, der für alle Spieler und Teams des Standardspiels prüft, dass die Bilddatei existiert (400er und 1024er). Fehlende Dateien stehen dann in einer Liste, nicht erst in Chris' Screenshot.

### Klasse 6: Überlagerung und Platz

**Meldungen:** 3, 31, 34.

**Ursachen im Code:**
- **Keine Stapelskala**: 0 Treffer für `--z-*` oder `--layer`. Es gibt rund 270 `z-index:`-Angaben in CSS (von 1 bis 2147483001, 16 mit vier und mehr Stellen) und 19 `zIndex:` in TSX. Beispiele: Spielerprofil-Drawer 900/901 (`spielerprofil.css:334`), Overlays 1200, Tutorial 2000/2050/2100, Draft-Hinweis 9000, Vorschau 3000, ganz oben 2147483000.
- **„Aufschlüsselung liegt hinter dem Fenster“ (31), wahrscheinlich:** Die Eignungs-Aufschlüsselung der Arena (`battle-arena/ArenaOverlayBlaetter.tsx:497,722`) öffnet über `.aw-pop` mit `z-index: 30` (`arena-vorstellung.css:213`, `ArenaVorraum.tsx:835`). Das ist niedriger als Drawer (901) und Overlays (1200). Ein zweites Vorkommen: `TeamsNewLook.tsx:2354`. Der Disziplin-Drawer hat inline `zIndex: 60` (`DisciplineStageDrawer.tsx:1317`) und liegt damit unter dem Spielerprofil-Drawer.
- Portale (`createPortal`, 15 Dateien) haben uneinheitliche Zielknoten.
- Die Overlaps in 3 und 34: **nicht belegt**, die Seiten sind noch nicht zugeordnet (Training oben; „links“ vermutlich die Vorstand-Seitenleiste; es gibt schon einen Fix für Namen und Etiketten am Transfermarkt in #2572).

**Vorbeugung:**
1. **Stapelskala einführen:** CSS-Variablen `--z-seite`, `--z-drawer`, `--z-popover`, `--z-dialog`, `--z-tutorial`, `--z-hinweis` in einer Datei. Popover (Aufschlüsselung, Hover) liegen **immer** über Drawern.
2. Seiten-Wächter-Art `z-index-roh`: jede Zahl über 10 außerhalb der Skala-Datei ist rot, mit Altlastenliste (die 270 Altlasten werden schrittweise abgebaut).
3. Der Browser-Wächter (`scripts/seiten-waechter.mjs`) meldet Überlappung und Abschneiden schon; Prüfliste-Frage „Was liegt über was?“ ergänzen.

### Klasse 7: Zahlen-Konsistenz zwischen Seiten und Rechenfehler in der Anzeige

**Meldungen:** 1 (CA/PO), 28, 29, 33, 36.

**Ursachen im Code:**
- **Gleiche Plätze (33):** Die zentrale Rangfunktion ist `lib/standings/standings-tiebreaker-policy.ts`. Ihre Kette lautet: Punkte, Verhältnis (die ±D-Summe, in der Anzeige „Diff“), totalScore, Spieltagsrang, alter Rang, Name. Im Standardmodus `block_on_tie` gibt sie bei völligem Gleichstand den Rang `null` zurück, und `app/api/season/standings-overview/route.ts:417/448` fällt dann auf den **Startplatz** zurück. Das erklärt „diverse Teams bekommen denselben Platz“. **Vermutung:** W-D und V-D (+4, 9 Punkte) sind nach dieser Kette wirklich gleich; Chris erwartet eine weitere Stufe („mehr erzielte Punkte“).
- **Diff +1 statt +2, „9:7“ fehlt (33):** Das Verhältnis wird aus gebuchten Zeilen summiert (`lib/standings/standings-verhaeltnis.ts:17`), und zwar nur die ±D-Summe. Die **Summe der Seitenstände** (0+9 gegen 2+5 = 9:7) wird nirgends gebildet, deshalb taucht 9:7 nie auf. Warum +1 statt +2: **nicht sicher belegt**; Verdacht auf die nachträgliche Skalierung (`lib/resolve/ergebnis-skala.ts:288–312`, `margeFaktor`) und auf die Live-Neuableitung alter Zeilen (`season-matchday-fixtures-overview.ts:350–368`). Ergebnis und Diff kommen aus verschiedenen Pfaden.
- **Sechs Stellen sortieren Ränge selbst:** `lib/arena/arena-stand.ts:127` (Punkte, Verhältnis, Team), `lib/foundation/battle-arena/arena-hud-kontext.ts:154` (ohne Verhältnis!), `lib/foundation/tabs/saisonstand-zeilen-quelle.ts:155` (Punkte, Rang, Kasse), `use-foundation-shell-router-body-scope.tsx:9810` und `matchday-arena-base-service.ts:40` (nur Punkte und Name), dazu der Startrang aus dem Budget in `route.ts:296`. Schon zentral genutzt wird `resolveProjectedRankWithTiePolicy` (sechs Nutzer).
- **Saisonstand gegen Finanzen (29):** Die GuV ist schon vereinheitlicht (`resolveSeasonGuvByTeam`). Es weichen ab: Transfers (die Route summiert `transferHistory` selbst, die Finanzseite nutzt `baueBuchungsKontext` und trennt in Saison 1 „Kaderaufbau“ ab), Sponsor (`route.ts:486`), Kasse (die Route gibt `baueFinanzVergleich` die Kasse aus der Standings-Zeile, nicht aus `team.cash`, mögliche Zwischenspeicher-Verzögerung), Gebäude/Gehalt/Marktwert. Zentral vorhanden und nicht überall genutzt: `lib/finance/finanzseite-modell.ts`, `kontoauszug.ts`, `finanz-vergleich.ts`, `season-end-guv.ts`. In `SeasonStandingsNewLook.tsx:2266` gibt es zudem eine zweite Kassenanzeige.
- **Prognose-Grafik (28), belegt:** `buildFinanzSeiteModell` setzt jeden offenen Spieltag flach auf `kasse + erwartetJeSpieltag * n` (`finanzseite-modell.ts` ca. Z. 160). Die Heim-/Auswärts-Unterscheidung (`heimSpieltage`, `erwartungJeHeimspiel`) existiert schon und wird bei der Buchung benutzt, aber nicht in der Prognose. Die „+8,9“ sind sehr wahrscheinlich der Rest bis Saisonende (`ende.bewegung`), nicht die Gesamtbilanz; richtig wäre `prognoseEnde − Start`. Die doppelte Kasse (56,2) ist nicht sicher zugeordnet (Vermutung: „Kasse jetzt“ in `Uebersicht` plus Startwert im Diagramm).
- **Sterne statt Zahlen (36, 1):** Die Fundliste im Scouting zeigt Sterne (`ScoutingModern.tsx:613–620, 736–741`, Text aus `player-axis-star-rating.ts`, `player-star-scouting-bridge.ts`). Die Aufträge-Seite zeigt dagegen schon Zahlen (`scout-potenzial.ts`, `potenzialText`). Zwei Seiten, zwei Schreibweisen für dieselbe Größe.

**Vorbeugung:**
1. **Eine Zahl, eine Funktion.** Für Rang (mit Gleichstand), Diff/Bilanz, Kasse, GuV, Marktwert, OVR, CA/PO gibt es **genau eine** Funktion; die Seiten rufen nur sie auf. (Für Marktwert, OVR, Kasse existiert die Regel schon: `eine-rechenstelle-mw-ovr-kasse`; sie wird um Rang, Bilanz und CA/PO erweitert.)
2. **Konsistenz-Test am Abbild:** ein Test, der für ein Testspiel die Kasse, GuV, Punkte, Diff und den Rang auf Saisonstand, Finanzen, Team-Seite, Home und Arena-HUD vergleicht. Weicht eine Seite ab, ist er rot. Die Wirkung ist groß, weil er genau Chris' Beobachtung „Saisonstand sagt etwas anderes als Finanzen“ automatisch findet.
3. Jede Rangsortierung außer in `standings-tiebreaker-policy.ts` und `rangJeLiga` wird per Seiten-Wächter gemeldet (`rang-eigene-sortierung`).
4. **Regel für Prognose-Grafiken:** Der Endwert ist immer „Ende minus Start“, jede Zwischenstation hat Heim- oder Auswärtsfaktor, jeder Wert hat einen Hover mit der Zusammensetzung (`buildSeasonGuvHoverText` gibt es schon, benutzt nur an einer Stelle).

### Klasse 8: Abläufe, Blocker und Wegweiser

**Meldungen:** 1 (Forderung), 8, 9, 10, 12, 14, 24, 26, 27, 30.

**Ursachen im Code:**
- **Ausloggen-Zwang (8), Vermutung:** `/` (Startseite mit Spielstandliste) ist nur über „Spielstände“ in der Seitenleiste (`FoundationSidebar.tsx:232`) erreichbar, und in der eingeklappten Schiene steckt der Link im Menü am Wappen. Der einzige sichtbare Weg zurück ist „Abmelden“ (`HomePageClient.tsx:286`). Nicht im Browser geprüft.
- **Ligazuordnung (10), belegt durch Vergleich mit Chris' Liste:** `lib/season/liga-format.ts` hat die feste Tabelle `LIGA_40_TABELLE` für **alle 40** Teams. Darin stehen Wrecking Legionnaires (W-L), Terrible Teachers (T-T) und Vicious & Delicious (V-D) in Liga 2, dafür Royal Court (R-C), Stronghold Crusaders (S-C) und Blazing Beasts (B-B) in Liga 1. In Chris' Liste (Spalte „Liga vorher“) ist es genau umgekehrt. Die acht neuen Teams passen zu Chris' Liste. **Die Tabelle überschreibt also die bisherige Zuordnung der 32 Bestandsteams** (vermutlich nach Startkasse gebildet). Das ist ein Entwurfsfehler (bestehende Zuordnung überschrieben), kein Zufall.
- **Spielstart (12) und Saison-1-Durchlauf (24), Vermutung:** `lib/foundation/game-flow-controller.ts` setzt in Saison 1 (`isFirstSeason`, Zeilen ca. 200, 227) die Schritte `cashApplied` und `player_development` auf „abgeschlossen“. Wenn `set_training` oder `training_facilities` als abgeschlossen gelten, springt die Leertaste direkt zur Taktik (ca. Zeilen 277–281, 543). Die Reihenfolge Saison-Info, Draft, Tutorial ist Teil derselben Abläufe (`foundation-takt-plan.ts`, `TutorialHost.tsx`).
- **Draft per API (14):** `lib/draft/claude-draft.ts:64` (`claudeDraftStatus`) ist ein Server-Schalter (`OLY_KI_DRAFT_CLAUDE`, Standard aus) und kennt keinen Unterschied zwischen dem Spieler und Franky als Gastgeber. Das braucht eine kleine Regel (wer das Spiel hostet, wer drafted).
- **Forderung, Vorstand-Bitte (1, 30):** Diese Dinge sind Anzeige statt Handlung. Eine Forderung ist ein Text ohne Klick, eine Vorstand-Bitte lässt sich übergehen. Welche Stellen betroffen sind, ist noch nicht gesammelt; bekannt sind Spielerprofil, Kaderansicht, Training und Vertragsverhandlung (Chris nennt sie selbst).
- **Budget schieben (26, 27):** Das Verschieben zwischen Transfer- und Gehaltstopf gibt es beim Start, nicht während der Saison; für Gebäude fehlt ein Regler.

**Vorbeugung:**
1. **Regel „Jede Meldung führt zu einer Handlung“:** Jede Warnung, Forderung oder Bitte ist ein klickbares Ziel (Seite plus markiertes Element) und hat einen Hover mit dem Inhalt. Ein einziger Baustein `MeldungsZiel` (Quelle, Wichtigkeit, Ziel-Seite), den Inbox, Profil, Kaderansicht und Vorstand benutzen.
2. **Regel „Blocker“:** Alles, was den Spieltag blockiert, steht in **einer** Liste (`blocker` im Spielfluss), und die Leertaste führt zum ersten offenen Blocker. Fixierte Entscheidungen (Chris, 30) bekommen eine Laufzeit im Spielstand (Stempel mit Spieltag bis wann).
3. **Regel „Bestand schützen“:** Eine neue Zuordnungstabelle darf bestehende Zuordnungen nicht überschreiben. Sie ergänzt nur fehlende. Test: Für ein Spiel mit 32 Teams, das auf 40 erweitert wird, bleibt jede alte Liga gleich.
4. Jeder neue Spielstart-Schritt wird in einer **Ablaufliste** mit Reihenfolge geführt (Tabelle in `docs/regeln/`), und ein Test spielt den Ablauf eines neuen Spiels bis Spieltag 1 durch.
5. **Entschieden (Chris, 19.12.):** Die 32 Bestandsteams behalten ihre Liga, die Tabelle gilt nur für die 8 neuen Teams.

### Klasse 9: Fehlende Information, Erklärung, Hover

**Meldungen:** 1, 3, 4, 5, 11, 16, 17, 25, 31, 32.

**Ursachen im Code (Auswahl, alles nur gelesen):**
- Hover für die GuV: `buildSeasonGuvHoverText` (`lib/finance/season-end-guv.ts:553`) und `buildOperatingGuvHoverText` (`guv-breakdown.ts:207`) **existieren**, werden aber nur an einer Stelle benutzt (`FinanzenModern.tsx:1008`). Die Kachel „GuV Saison (Prognose)“ (Z. 267) und die Diagramm-Stationen (Z. 176) haben nur Kurzhinweise.
- Gehaltsbudget neben der Kasse: `DraftLive.tsx:235,1005` und `KasseBlock` zeigen nur „Kasse“.
- Training: der Forecast (`training-modern-modell.ts` ca. 702–741, `baueDisziplinKarten`) rechnet den Kaderrang nur aus der Eignung, ohne Belastung und ohne „gehört standardmäßig ins Lineup“ (zu Meldung 2: **nein, das ist bisher nicht einkalkuliert**; die Belastungslogik steht in Z. 98–121 und `belastungs-forecast.ts:88`).
- Impact-Liste (32): nicht untersucht.

**Vorbeugung:**
1. **Regel „Jede Summe hat einen Hover“:** Jede Zahl, die aus Bestandteilen entsteht (GuV, Eignung, Gehalt, Marktwert, Fortschritt), zeigt per Hover ihre Bestandteile über **dieselbe** Funktion, die sie rechnet (gezeigt gleich gebucht). Die Rechenfunktion liefert dafür neben der Zahl die Zerlegung mit zurück (`{ wert, teile }`).
2. **Regel „Kompakt vor Text“:** Prüfungen und Hinweise haben Bereich, Wichtigkeit und höchstens einen Satz; Langtext nur im Hover. Das steht schon in `ui-stil.md` (Fließtext über 140 Zeichen ist Altlast im Seiten-Wächter; 102 Altlasten). Diese Altlasten werden bei jedem Seiten-Umbau abgebaut.
3. Prüfliste-Frage „Was fehlt dem Spieler zur Entscheidung?“ (Abschnitt 5).

### Klasse 10: Balance und Spielregeln, die sich falsch anfühlen

**Meldungen:** 1 (Moral), 2, 7 (Vorlieben), 12, 26, 27, 30, 38, 46.

**Ursachen im Code:**
- **Alle drei Etappen enden gleich (46), Vermutung, nicht gemessen:** Die Saat je Etappe ist verschieden (`zfRfSaatEtappe`, 61-12:59), das ist nicht die Ursache. Die Rennstärke `eig` (63-02:245) und die Skills sind in allen Etappen dieselben, die Gewichte kommen aus `BASIS_JE_DISC[d]` je Disziplin, nicht je Etappentyp. Die Rechnung ist laut 61-11 „stetig und ohne Zufallswurf“, die Etappentypen verschieben nur Kosten über einzelne Skills (`bergKosten`, `pflasterSkill`, `dirtSkill`). Dazu verkleinert die Tempo-Angleichung im Hauptfeld (R7, 61-12:606) die Abstände. Die Rangfolge folgt damit fast immer der Gesamtstärke. Messbar mit `scripts/miss-zeitfahren-typen.mjs`; das ist ein teurer Lauf und braucht Chris' Ja (Mess-Regel).
- **Auftrag dauert 143 Spieltage (38), belegt:** `ScoutAuftragFormular.tsx:76` und `ScoutAuftraegeSeite.tsx:312` rechnen `ceil(Suchfeld / Tempo)`. Die Saison hat 20 Spieltage, der Wert ist nicht gedeckelt. Das Suchfeld kommt aus `scoutSuchfeldGroesse` (`scout-auftraege.ts:372`). Ein Auftrag, der länger als eine Saison dauert, ist ein Fehler der Anzeige **und** der Auftragsgröße.
- **Moral/Eignung (1):** Chris will bei einem zufriedenen Spieler etwa 3 bis 5 % Plus, bei einem unzufriedenen entsprechend Minus. Das ist eine Wertungsänderung (Stempel, Messung, neuer Fingerabdruck).
- **Vorstand +/- und Vertrauen (12, 30):** Preise und Gewichte stehen in `docs/design/vorstand-verhandlung-13-12.md` (Vertrauen ×1,25, Preis je Typ). Chris' Punkte (Sparsam bringt 1 Punkt, Gehaltstopf −5/−10 viel zu teuer; kleine Verluste von 0,2 sind nach 1–2 Spieltagen wieder drin; doppelte Strafe vermeiden) sind **Balance-Fragen**, die nur mit einer Zahlentabelle zu beantworten sind.

**Vorbeugung:**
1. Jede neue Regel mit Zahlen bekommt in der Konzeptphase eine **Spielbarkeits-Tabelle** („Was kostet das in Spieltagen Erholung, in Vertrauen, in Geld, relativ zu den anderen Optionen?“). Chris' Beobachtung „1 Punkt gegen −10“ wäre dort sofort aufgefallen.
2. **Plausibilitätsgrenzen als Test:** Anzeigezeiten für Aufträge nie größer als die Saisonlänge, Wirkungen nie größer als ein Vielfaches der Nachbarn (zwei Zeilen im Rechenmodell reichen).
3. **Disziplinen mit Teilrennen:** Pflicht-Messung „Rangkorrelation zwischen den Etappen“ in der Abnahme (zu hoch heißt, die Etappen sind keine echten Varianten). Das gehört in die Abnahme-Prüfliste jeder Disziplin mit mehreren Teilrennen (Zeitfahren, Staffel, Climbing).

### Klasse 11: Filter und Bedienung

**Meldungen:** 19, 37, 38.

**Ursachen im Code:**
- `ScoutAuftragFormular.tsx:37–43` (`BEREICHE`) macht Achse, Disziplin, Klasse, Rasse und „Offen“ zu **einer** Auswahl (`bereichArt`). Der `ScoutAuftragFilter` (`lib/data/olyDataTypes.ts:2109`) kennt nur Marktwert, Gehalt und `auchAndereTeams`, kein Klasse und keine Rasse. „Offen“ (alle Spieler) gibt es, aber als Bereich, nicht als Filter „Alle“. Chris sagt selbst, dass dafür schon ein Rework geplant ist.
- Scouting-Liste und Draft-Liste haben keinen OVR-Standard und keinen OVR-Filter (`ScoutingModern.tsx:195`, `DraftLive.tsx:571`).

**Vorbeugung:**
1. **Ein Filterbaustein** für Listen mit Spielern: mehrere Filter gleichzeitig (UND), je Filter „Alle“ als Standard, Zurücksetzen mit einem Klick, Zustand je Team. Scouting, Draft, Transfermarkt und Kaderansichten benutzen ihn. Standardsortierung nach OVR bei allen Spielerlisten ohne gewählte Disziplin.
2. Prüfliste-Frage „Kann man Filter kombinieren, und gibt es ‚Alle‘?“.

### Klasse 12: Wunsch nach neuen Konzepten (keine Fehler, aber im Katalog)

- **Fremdteam-Ansicht (29):** Heute ist `TeamModern.tsx` für eigene und fremde Teams dieselbe Komponente, nur einzelne Felder schaltet `eigenesTeam` um (Z. 212–327). Chris will ein **Konzept mit Mockup** (kompakt, Rang-Entwicklung über Saisons, Transferchronik, Finanzentwicklung, auch für Teams außerhalb der eigenen Liga). Nach der Regel „Größere Konzepte immer zuerst Mockup“ ist das ein eigener Fable-Auftrag.
- **Eignungs-Kästchen im FM-Stil (7):** zuerst Mockup (siehe Klasse 4).
- **Training: Layout, Fortschrittsbereich, Doppelklick-Drawer, Einsatzzähler (4, 5):** ein gemeinsames Seitenpaket „Training Runde 2“.

## 4. Zentrale Vorbeugung: was wir bauen

| Nr. | Was | Wo | Wirkung |
|---|---|---|---|
| V1 | Seiten-Wächter um sechs Arten erweitern: `eigene-sortierung`, `achsen-liste-roh`, `farb-hex-roh`, `img-ohne-ersatz`, `z-index-roh`, `rang-eigene-sortierung` (mit Altlastenliste wie die bestehenden Arten) | `scripts/lib/seiten-regeln.mjs`, `tests/seiten-regeln-waechter.test.ts` | Neue Verstöße machen die CI rot; Altlasten werden sichtbar und abgebaut. Der Wächter mit Altlasten existiert schon und läuft in der CI (PR #2465). |
| V2 | Stapelskala `--z-*` | eine CSS-Datei | Aufschlüsselung und Hover liegen immer vorn |
| V3 | Quicksim-Wächter: jede Disziplin und jedes Teilformat, Ende in begrenzter Zeit, genau ein Teilstück | `tests/quicksim-endet.test.ts` | Hänger werden in der CI gefunden |
| V4 | Konsistenz-Test am Testspiel: Kasse, GuV, Punkte, Diff, Rang, OVR, CA/PO auf allen Seiten gleich | `tests/zahlen-konsistenz.test.ts` | findet „Saisonstand gegen Finanzen“ automatisch |
| V5 | Richtungs-Test der Farbfunktionen (Wert und Rang) | neben `stufen-farbe.ts` | findet „Farblogik umgekehrt“ |
| V6 | Bilder-Vollständigkeits-Test für Spieler und Teams | `tests/bilder-vollstaendig.test.ts` | findet fehlende Bilder vor Chris |
| V7 | Baustein `MeldungsZiel` (klickbar mit Hover) und Blocker-Liste im Spielfluss | `lib/foundation/` | Forderungen, Vorstand-Bitten, Prüfungen führen immer zur Handlung |
| V8 | Neuer Ligazuordnungs-Test „Bestand bleibt“ | `tests/liga-format-40.test.ts` | schützt die Zuordnung beim Erweitern |
| V9 | Prüfliste für neue Konzepte (Abschnitt 5) als `docs/regeln/neues-konzept-pruefliste.md`, eine Zeile in `CLAUDE.md`, in jeden Konzept- und Bauauftrag kopiert | Doku | gilt für Fable-Konzepte und Sonnet-Bau |

Hinweis: V1 bis V6 sind Tests und Prüfungen, sie ändern kein Spielverhalten und damit auch nicht den Fingerabdruck der Wertung.

## 5. Prüfliste für jedes neue Konzept und jeden Bau (Entwurf, 12 Fragen)

Wer ein Konzept oder eine Seite baut, beantwortet das **vorher** schriftlich im Konzept. Ein Mockup gilt erst als abgenommen, wenn jede Frage eine Antwort hat.

1. **Reihenfolge:** In welcher Reihenfolge stehen Disziplinen, Achsen, Spalten? (Antwort: `DISZIPLINEN_GEORDNET`, `ACHSEN_REIHENFOLGE`, `useTabellenSortierung`. Springt etwas beim Umschalten?)
2. **Zahlen:** Welche Zahl wird gezeigt, und welche Funktion rechnet sie? Zeigt eine andere Seite dieselbe Zahl? Wenn ja, ruft sie dieselbe Funktion auf? (Rang, Diff, Kasse, GuV, OVR, CA/PO, Marktwert.)
3. **Zerlegung:** Hat jede Summe einen Hover mit den Bestandteilen aus derselben Funktion?
4. **Farbe:** Woher kommt jede Farbe, und was heißt „gut“ (großer Wert oder kleiner Rang)?
5. **Bilder:** Hat jedes Bild (Spieler, Logo) einen Ersatz, und stammt es aus dem Baustein?
6. **Stapel:** Was liegt über was? Welche Stufe der `--z-*`-Skala?
7. **Handlung:** Was kann der Spieler tun, wenn er die Meldung sieht? Ist sie klickbar und führt zum richtigen Ort?
8. **Blocker:** Blockiert diese Sache den Spieltag? Wenn ja, steht sie in der Blocker-Liste?
9. **Ablauf:** Wo im Spielstart und in Saison 1 taucht es zuerst auf? Kommt man ohne Ausloggen wieder heraus?
10. **Mehrere Menschen, mehrere Teams:** Funktioniert es für Franky und Ramona und für Fremdteams (nicht nur für Chris' aktives Team)?
11. **Zahlenfeeling:** Was kostet jede Option in Spieltagen, Vertrauen und Geld im Vergleich zu den Nachbarn? Gibt es eine Spielbarkeits-Tabelle? Keine Anzeige über der Saisonlänge.
12. **Hänger:** Gibt es eine Schleife „bis fertig“ oder ein Versprechen ohne Fehlerweg? Hat es Deckel, `try/catch` und eine Quicksim-Variante, die ein Teilstück rechnet?

Für Arena-Disziplinen kommen die Fragen aus der Bibel (Kontakt-Check, 9 Fragen) und der Kamera-Regel (Klasse 2) dazu.

## 6. Basketball: kommt der Impact aus echten Spielwerten oder aus der Eignung?

**Antwort: Er kommt aus den echten Spielwerten des Spiels (Box-Score). Die Eignung wirkt nur indirekt, weil sie die Wahrscheinlichkeiten im Spiel steuert.** Belege:

1. **Der Spielerwert ist eine Formel über die gezählten Spielwerte.** `arena-engine/31-05-basketball-puste-defense.js`, Funktion `feldspielWertBasketball(u)`: Feldkorb-Punkte (zur Hälfte als Erwartungswert), Freiwürfe, Assists ×1,0, Rebounds ×1,2, Steals und Blocks ×1,5, Ballverluste ×−0,8, dazu die Defense-Regel (verhinderte Punkte). Aufgerufen aus `feldspielWert()` in `33-01-feldspiel-wert-torwart-bully.js:98`. Es steht keine Eignung in der Formel.
2. **Impact ist die Hochrechnung dieses Rohwerts auf die Punkteskala der Saison.** `lib/foundation/battle-arena/arena-hud-erlebnis.ts` (Kopfkommentar): „IMPACT = Live-Hochrechnung der PP dieses Spielers … über DIESELBE Rechenstelle wie die Buchung (`ppFuerArenaBoxscoreEintrag`) … Am Ende ist die Hochrechnung der Rohwert selbst.“ Die gezeigte Zahl ist also gleich der gebuchten.
3. **Die Eignung ist nur die Erwartung zum Vergleich.** Im selben Kopfkommentar: „ERWARTUNG = der Impact, den die reine Eignung im Mittel bringt“. Die Klammer „−0,3“ in Chris' Beispiel ist der Abstand zu dieser Erwartung, nicht ein Teil des Impacts.
4. **Rebounds hängen an der Zweitchance, nicht an der Körpergröße.** `34-03-feldspiel-live-bewegung-schritt.js` (ca. 950–1000): Wer den Ball holt, wird gelost mit dem Gewicht `losGewicht(ZWEITCHANCE)` (Exponent 5 in der Regel „rang“), mal ein Vorteil für die Verteidigung (Ausboxen, ca. 74:26 wie in der NBA), mal Wettlauf-Term, mal Puste. Die Zweitchance setzt sich laut `public/mockups/battle-mode.rezepte.js` (Basketball, ca. Z. 310) aus **torment 20, intelligence 24, spirit 23, speed 9, awareness 22, stamina 2** zusammen. **Es gibt keine Größe und keine Kraft.** Ein kleiner, kluger, wacher Spieler kann also viele Rebounds holen. Das ist eine Eigenschaft des Rezepts (es wurde absichtlich für die Genauigkeit der Rangtreue und der Pp-Abweichung kalibriert, Notizen 25.10.), aber sie fühlt sich für Basketball-Kenner komisch an. Chris hat am 19.12. entschieden, dass die Zweitchance künftig auch von Kraft (Power, Health) abhängen soll (PR F16, Stempel, ohne Messlauf). Die Gewichte der Eignungsmatrix bleiben dabei gesperrt, es ändert sich nur das Rezept darunter.
5. **Ein einzelnes Spiel streut.** Der Motor ist ein echter Live-Ablauf mit Zufall. Chris' Beispiel (Medic 14 Rebounds, Golok 18 Punkte bei Rating 1,4) kann ein Ausreißer sein oder ein Rezeptproblem. **Das lässt sich aus dem Code nicht entscheiden**, dafür braucht es eine Messung über viele Spiele (Rohwert, Impact und Eignung je Spieler). Die Sonden dafür gibt es (`scripts/miss-feldspiel-rangtreue.mjs`, `scripts/miss-rangtreue-nach-rolle.mjs`), sie sind aber teure Läufe und brauchen Chris' Ja.

**Zu „ist das die neueste Version?“:** Der Motor ist aktuell. Die Regel „rang“ (Defense plus Rangtreue-Paket) ist seit 07.12. Standard (`basketball-regel.ts`, `BASKETBALL_REGEL_VORGABE = "rang"`). Ein **neues** Spiel bekommt sie ab Saison 1, ein **laufender** Spielstand behält die ältere Regel bis zum nächsten Saisonwechsel. Welchen Stempel Chris' Spielstand hat, ist nicht geprüft. **Die Bühne ist dagegen noch die flache alte Ansicht.** Die isometrische Basketball-Ansicht ist bisher nur als Varianten-Mockup (PR #2315, drei Varianten, Entwurf) vorhanden und nicht gebaut, die Arbeit lief zuletzt bei TDM und Zeitfahren. Das ist eine reine Anzeigefrage und ändert die Wertung nicht.

## 7. Vorschlag für kleine Fix-PRs (Reihenfolge)

Jeder PR ist klein, hat einen Wächter-Test, und nimmt die **ganze Klasse** mit, nicht nur die gezeigte Stelle. Neue Threads sind frisch und lesen nur die genannten Dateien.

| Rang | PR | Inhalt | Art | Braucht Chris? |
|---|---|---|---|---|
| 1 | **F1 Quicksim-Hänger** | Etappenende beendet den Schnelldurchlauf, `try/catch/finally`, Wanduhr-Wartezeiten im Schnelldurchlauf überspringen, Quicksim-Wächter V3 | Engine (Modul ändern, `engine-zusammensetzen`) | nein |
| 2 | **F2 Draft-Hänger** | Giants-Zug nachstellen, verwaiste Sperre aufräumen, Zustand nach „zu meinem Pick“ immer neu aufbauen; Draft-API für jeden Draft, den Chris als Spieler macht, nicht für Spiele, die Franky hostet oder erstellt | Server und Anzeige | entschieden |
| 3 | **F3 Ligazuordnung** | Bestand behalten, Tabelle nur für neue Teams, Test V8 | Regel | entschieden |
| 4 | **F4 Zeitfahren-Kamera** | Kamera im Bildtakt mischen, Mausrad-/Strg-Zoom, Knopf „Geführte Kamera“, Zoom-Standard weiter weg, Minimap an die Strecke, Ruck-Wächter | Anzeige, Fingerabdruck unberührt | nein |
| 5 | **F5 Saisonstand-Zahlen** | Rang mit Gleichstand an einer Stelle (alle sechs Sortierer umstellen): Punkte, dann Diff, dann mehr erzielte Punkte, erst dann geteilter Platz; Diff und Seitenstände (9:7), Geld aus Finanzmodell, Konsistenz-Test V4 | Anzeige und Rechenstelle, Wertung unberührt | entschieden |
| 6 | **F6 Finanzen-Prognose** | Heimspiel-Faktor, Endwert Ende minus Start, Kasse nur einmal, GuV-Hover überall | Anzeige | nein |
| 7 | **F7 Bilder und Logos** | Ersatzbild-Baustein überall, Profil mit 1024er, Bilder-Test V6, Wächter `img-ohne-ersatz` | Anzeige | nein |
| 8 | **F8 Stapel und Überlagerung** | Skala V2, Aufschlüsselung vorn, zwei Overlaps nach Zuordnung | Anzeige | nein |
| 9 | **F9 Sortier- und Farb-Paket** | Training in Standardreihenfolge, TM-Tabelle sortierbar, OVR-Standard und -Filter, pow/spe/men/soc, Farbumkehr gefunden und behoben, Wächter V1, V5 | Anzeige | Farbumkehr: Chris soll sagen, welche Seite |
| 10 | **F10 Scouting** | Tick und Fehlerweg sichtbar, Auftragsdauer gedeckelt, Zahlen statt Sterne, kombinierbare Filter und „Alle“ | Anzeige und Regel | nein (Rework war schon freigegeben) |
| 11 | **F11 Forderung und Vorstand-Bitte** | `MeldungsZiel` mit Hover, Blocker-Liste, Fixierung, keine Doppelstrafe | Konzept-Mockup, dann Bau | Ja: Mockup zuerst |
| 12 | **F12 Zeitfahren Etappen unterscheiden** | Messen, wie ähnlich die Etappen enden; Etappentyp wirkt auf die Gewichte; Stempel | Wertung | Ja: Mess-Regel und Stempel |
| 13 | **F13 Training Runde 2** | Doppelklick-Drawer, Einsatzzähler, Fortschritt „on top“, Hover Training gegen Spiel, Forecast mit Belastung und Lineup, Vorlieben-Wechsel prüfen | Anzeige und Regel | teilweise |
| 14 | **F14 Spielstart und Saison 1** | Reihenfolge Saison-Info, Draft, Tutorial; geführter Durchlauf; Ladescreen ohne Ausloggen; Teaminfos im Setup | Ablauf | Ja: Ablaufskizze |
| 15 | **F15 Budget schieben** | Transfer/Gehalt in der Saison, Regler für Gebäude, Vorstand-Preise ausgleichen | Wirtschaft, Stempel, Messung | Ja: Zahlentabelle zuerst |
| 16 | **F16 Basketball-Rebounds mit Kraft (gebaut 19.12., `basketball-rebound-kraft-19-12.md`, Größe 10 % dazu)** | Rezept der Zweitchance um Power und Health ergänzen (`public/mockups/battle-mode.rezepte.js`), Stempel mit Rückweg, Fingerabdruck-Soll neu schreiben und Zeilen im PR nennen | Wertung | entschieden |

Eigene Fable-Aufträge (Konzept und Mockup, noch kein Bau): **Fremdteam-Ansicht**, **Eignungs-Kästchen im FM-Stil**, **Vorstand-Paket im Civ-Stil** (Chris, 12).

Wertungsrelevant und deshalb mit Stempel und Rückweg: Moral gegen Eignung (1), Etappen unterscheiden (F12), Budget und Vorstand-Preise (F15) und **Basketball-Rebounds (F16, entschieden: die Zweitchance hängt künftig auch von Kraft ab, Power und Health, Stempel, ohne Messlauf)**. Messläufe nur nach Chris' Ja.

## 8. Entscheidungen und offene Fragen

**Entschieden von Chris am 19.12.:**
1. Ligazuordnung: Die 32 Bestandsteams behalten ihre Liga, die Tabelle gilt nur für die 8 neuen Teams (F3).
2. Gleichstand im Saisonstand: bei gleichen Punkten entscheidet die Diff, danach die mehr erzielten Punkte („+4 und 9 bei W-D“), erst dann wird der Platz geteilt (F5).
3. Basketball-Rebounds: Die Zweitchance soll auch von Kraft (Power, Health) abhängen. Wertungswirksam mit Stempel und Rückweg, ohne Messlauf (neuer PR F16). Die Matrix bleibt gesperrt, geändert wird nur das Rezept darunter.
4. Draft per API: für jeden Draft, den Chris als Spieler macht; nicht für Spiele, die Franky hostet oder erstellt (F2).

**Noch offen:**
- Farbumkehr (Meldung 20): auf welcher Seite war es? Der Screenshot ist nicht zuordenbar. Die Koordination fragt Chris.
- Messläufe für F12 (Etappen) nur nach Chris' Ja.

## 9. Verbrauch

Dieser Thread: Hauptsitzung Sonnet 5.5 plus drei Lese-Helfer (Sonnet) für die Codesuche, kein Fable, kein Opus. Grobe Aufteilung der Tokens: Sonnet 100 % (Selbstschätzung, die tatsächlichen Zahlen sieht Chris in der App; die Selbstschätzungen der Threads lagen bisher 5 bis 10-fach zu tief).
