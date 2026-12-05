# Verbesserungen: UX, Performance, Wartbarkeit, Qualitätssicherung (02.12.)

Externer Blick, nur lesend. Gemessen am Stand `origin/claude/backlog-samstag-05-12` (02.12.), nicht am lokalen `main`
(der liegt 167 Commits zurück). Die Spielstand-Zahlen stammen aus der lokalen Kopie vom 26.11. Was schon in
`docs/design/offene-punkte-backlog.md` steht (Arena-Scroll, Verträge-Ansicht, Plus/Minus auf der Team-Seite, alte
Restseiten), ist hier nicht noch einmal aufgeführt; wo ein Punkt die Ursache dahinter trifft, steht es dabei.

Sortiert nach Nutzen pro Aufwand. Aufwand: S = Stunden, M = ein bis zwei Tage, L = mehrere Tage in Etappen.

## Empfehlung: diese drei zuerst

1. **Punkt 1, Bilder aus dem Server-Image** – eine Zeile, entlastet sofort Platte und Deploy.
2. **Punkt 2, CLAUDE.md kürzen und Fingerabdruck in eine Datei** (mit Punkt 4) – jeder weitere Auftrag wird billiger
   und zwei Dauerkonflikte fallen weg.
3. **Punkt 3, der Seiten-Wächter** – der einzige Punkt, der Fehler wie die zerbrochene Verträge-Ansicht findet, bevor
   Chris sie sieht. Er ist außerdem die Absicherung für die Aufräumarbeiten in den Punkten 11 bis 13.

## Bewertung der Beobachtungen der Projektleitung

| Beobachtung | Befund |
|---|---|
| Engine-Datei 60.000+ Zeilen | Stimmt, inzwischen 80.307 Zeilen, 5,56 MB. Sie wird aber **nicht** auf jeder Seite geladen, nur in der Arena. Ein Wartungsproblem, kein Ladeproblem (Punkt 12). |
| `globals.css` riesig | Stimmt: 1,71 MB, wird auf jeder Seite geladen, auch beim Login (Punkt 11). |
| Shell-Dateien sehr groß | Stimmt: eine einzige Funktion mit 12.700 Zeilen (Punkt 13). |
| CI 35 bis 40 Minuten | Passt zu den Deckeln in `ci.yml`. Der Hebel ist die Testauswahl (Punkt 8). |
| CLAUDE.md zu lang | Stimmt: 107,8 KB, davon 29 % allein der Fingerabdruck-Verlauf (Punkt 2). |
| Regel-Stempel, 10 Handgriffe | Stimmt, die Resolver sind fast wortgleiche Kopien (Punkt 7). |
| Sichtprüfungen übersehen Fehler | Es gibt 107 Aufnahme-Skripte, aber keinen einzigen automatischen Vergleich (Punkt 3). |
| Arena-Seite scrollt | Steht im Backlog. Punkt 3 würde es künftig selbst melden. |

Neu gefunden und nicht auf der Liste der Projektleitung: Punkte 1, 4, 5, 6, 9, 10, 14 und 15.

---

## 1. Abnahme-Bilder aus dem Server-Image nehmen (Performance, Deploy) – Aufwand S

- **Was:** Im Repo liegen unter `docs/design` 4.021 Bildschirmfotos mit zusammen 1,86 GB. Sie werden bei jedem Deploy
  in das Server-Image kopiert, obwohl die App sie nie liest.
- **Beleg:** `git ls-tree -r -l` über `docs`: 1.886 MB, davon 1.857 MB Bilder. `.dockerignore` schließt `docs` nicht
  aus, `Dockerfile:92` kopiert alles (`COPY . .`), `Dockerfile:209` kopiert den ganzen Ordner in das laufende Image.
  Einziger Treffer für `docs/` im App-Code ist eine Namensliste (`lib/foundation/feature-audit-matrix.ts:635`), kein
  Lesezugriff. Jeder Agenten-Arbeitsbaum belegt dadurch 2,3 bis 3,2 GB (fünf liegen unter `.claude/worktrees`).
- **Warum:** Der Server hatte mehrfach „no space left on device“ und baut mit knappem Speicher. Jeder Build schleppt
  knapp 2 GB unnötig mit.
- **Risiko:** niedrig. Vorher einmal prüfen, ob ein Skript im Container `docs/` liest.
- **Erster Schritt:** `docs` in `.dockerignore` eintragen. Danach als eigene Entscheidung: alte Abnahme-Bilder
  verkleinern oder auslagern, damit auch Checkouts und CI leichter werden.

## 2. CLAUDE.md auf das Nötige kürzen (Kosten je Auftrag) – Aufwand S

- **Was:** Die Datei, die jeder Agent bei jedem Auftrag liest, hat 1.141 Zeilen und 107,8 KB. Das sind grob 27.000
  bis 30.000 Token je Auftrag (Schätzung aus der Dateigröße).
- **Beleg:** `wc`: 1.141 Zeilen, 107.767 Bytes. Der Abschnitt „Wertungs-Fingerabdruck“ allein hat 31.262 Zeichen
  (29 %), danach Finanzen (8.918) und Deploy (5.144). 9 der letzten 50 Commits ändern die Datei. Es gibt keine
  Unterordner-CLAUDE.md und keine Skills (`.claude` enthält nur `hooks`, `settings.json`, `worktrees`).
- **Warum:** Ein Agent, der eine Finanzseite baut, bezahlt jedes Mal den Arena-Verlauf und die Server-Platten mit.
- **Risiko:** Eine Regel geht beim Verschieben verloren. Abhilfe: oben bleibt je Thema eine Zeile mit Verweis.
- **Erster Schritt:** Den Fingerabdruck-Verlauf nach `docs/design/wertung-fingerabdruck-verlauf.md` verschieben,
  in CLAUDE.md bleiben drei Zeilen. Arena-Regeln nach `public/mockups/CLAUDE.md`, Server-Themen nach
  `deploy/hetzner/CLAUDE.md`; die werden nur geladen, wenn ein Agent dort arbeitet.

## 3. Ein Seiten-Wächter, der alle Seiten am Spielstand-Abbild prüft (Qualitätssicherung) – Aufwand M

- **Was:** Ein Skript, das jede Seite der App am aktuellen Spielstand öffnet und selbst meldet, was kaputt aussieht,
  statt dass ein Agent Bilder anschaut und es übersieht.
- **Beleg:** 107 Aufnahme-Skripte unter `scripts/`, 53 davon messen Scrollhöhe je für sich. Kein Treffer für
  Bildvergleich (`toHaveScreenshot`, `pixelmatch`). `playwright.config.ts` kennt genau einen Test. Die App hat 48
  Ansichten (`lib/foundation/foundation-view-routing.ts`), eine gemeinsame Schleife darüber gibt es nicht.
- **Warum:** Verträge-Ansicht, ungefärbtes Plus/Minus, rohe IDs („matchday-20“) und der Arena-Scroll wären mit vier
  einfachen Regeln automatisch aufgefallen.
- **Prüfregeln für den Start:** Seite höher oder breiter als das Fenster; Text abgeschnitten; eine Tabellenzeile
  höher als ein Drittel des Fensters; Text mit „+“ oder „−“ davor ohne Grün/Rot (gerechnete Farbe); sichtbarer Text
  mit `undefined`, `NaN`, `matchday-`, `player-`; Bilder mit 404; Konsolenfehler.
- **Risiko:** Fehlalarme am Anfang. Deshalb erst als Bericht laufen lassen, nicht als Sperre.
- **Erster Schritt:** `scripts/pruefe-alle-seiten.ts` neu, Schleife über `FOUNDATION_VIEW_IDS` bei 1920×1080 und
  2560×1440 gegen `OLY_APP_SQLITE_PATH` (Kopie), Ergebnis als JSON und Übersichtsbild. Die Scroll-Messung steht
  schon in `scripts/dauer-tdm-app-aufnahmen.mjs` und kann übernommen werden.

## 4. Fingerabdruck als Datei statt als Fließtext (weniger Konflikte) – Aufwand S

- **Was:** Die erwarteten Prüfsummen der Arena-Wertung stehen als Prosa in CLAUDE.md und in Kommentaren. Zwei
  Arena-PRs gleichzeitig ändern deshalb immer dieselben Textzeilen.
- **Beleg:** „GESAMT“ kommt 55-mal in CLAUDE.md vor; `scripts/pruefe-wertung-fingerabdruck.mjs` Zeilen 14 bis 28 sind
  Verlaufskommentare; unter `data/generated/` liegt keine Fingerabdruck-Datei.
- **Warum:** Mit einer Zeile je Disziplin und Saat stoßen zwei PRs nur noch zusammen, wenn sie dieselbe Disziplin
  ändern. Das Skript kann dann selbst „passt“ oder „weicht ab in Zeile X“ sagen.
- **Risiko:** niedrig, reine Ablage. Die Wertung selbst wird nicht berührt.
- **Erster Schritt:** `data/generated/wertung-fingerabdruck.json` anlegen (ein Eintrag je Zeile, sortiert), dem
  Skript einen Prüf- und einen Schreib-Modus geben. Dieselbe Regel für die Kalibrier-Dateien: eine Zeile je Disziplin.

## 5. Icons verkleinern (Ladezeit) – Aufwand S

- **Was:** Die kleinen Disziplin-, Klassen- und Rassen-Icons sind Bilddateien in Postergröße.
- **Beleg:** `public/discipline-icons/Basketball.png` 1254×1254 px, 1,96 MB; `race-icons/Orc.png` 1350×1350, 1,6 MB;
  `class-icons/Warlord.png` 1382×1382, 1,64 MB. Zusammen 82 Dateien, 69 MB, keine einzige als WebP. Eingebunden als
  rohes `<img>` ohne Verkleinerung (`app/foundation/DisciplineIcon.tsx:81`, `ClassIcon.tsx:28`, `RaceIcon.tsx:52`).
- **Warum:** Eine Tabelle mit zwanzig Disziplin-Icons lädt bis zu 40 MB, um Bildchen von 20 bis 40 Pixeln zu zeigen.
  Das merkt Chris als zähes erstes Laden.
- **Risiko:** niedrig. Wo ein Icon groß gezeigt wird, bleibt das Original.
- **Erster Schritt:** Skript mit `sharp` (steht in `package.json:164`), das je Icon 96 und 256 px als WebP erzeugt;
  die drei Komponenten zeigen auf die kleine Fassung.

## 6. Plus/Minus und Zahlen aus einer Hand (UX, Konsistenz) – Aufwand S

- **Was:** Ob eine Zahl grün oder rot ist, regelt jede Seite selbst. Das Backlog nennt den Fall Team-Seite; die
  Ursache betrifft alle Seiten.
- **Beleg:** Zehn verschiedene Klassennamen für „Plus“ (`bc-plus`, `hm-plus`, `sm-plus`, `sfe-plus`, `ibx-plus`,
  `hi-plus`, `is-plus`, `is-pos`, `is-gut` und weitere). `.bc-plus` ist eine einzelne Klasse
  (`components/foundation/broadcast/broadcast.css:143`) und verliert gegen jede Seitenregel der Form
  `.seite em { color }`. 36 eigene Zahlen-Formatierer in den neuen Seiten, allein `function zahl(` fünfmal.
- **Warum:** Ein Baustein entscheidet Vorzeichen, Farbe und Sonderfall „bei Kosten ist weniger gut“. Der Fehler kann
  dann nicht je Seite neu entstehen.
- **Risiko:** niedrig.
- **Erster Schritt:** `BcVorzeichen` in `components/foundation/broadcast/BcBits.tsx` (Wert, Einheit, Schalter
  „Kosten“), auf der Team-Seite einsetzen (`TeamModern.tsx:518` und `:624`). In `scripts/lint-design-tokens.ts` eine
  Regel ergänzen, die neue `*-plus`/`*-minus`-Klassen ablehnt.

## 7. Eine Vorlage für Regel-Stempel (Entwicklungstempo) – Aufwand M

- **Was:** Jede schaltbare Regel wird von Hand an rund zehn Stellen eingetragen. Die Dateien sind Kopien voneinander.
- **Beleg:** 30 Stempel-Felder in `lib/data/olyDataTypes.ts` (ab Zeile 4325). 32 von 51 Dateien in `lib/resolve/`
  tragen das Wechsel-Muster, 29 lesen eine Umgebungsvariable. `basketball-puste.ts` und `hockey-torwart.ts`
  unterscheiden sich nach Abzug der Namen in 21 von 140 Zeilen. 24 Build-Argumente stehen je dreimal (`Dockerfile`,
  `.github/workflows/oly-image.yml`, `deploy/hetzner/docker-compose.yml`). Der Typ des Arena-Umschlags ist dreimal
  ausgeschrieben (`lib/battle/arena-headless-runner.ts:500`, `:698`, `:739`). 22 Testdateien hängen an
  `formatByDisciplineId`.
- **Warum:** Eine neue Regel wird ein Eintrag in einer Liste statt zehn Handgriffe, und Tests brechen nicht mehr,
  weil ein Feld dazukam.
- **Risiko:** mittel, weil die Resolver die Wertung steuern. Der Fingerabdruck sichert das ab; Umstellung je Regel.
- **Erster Schritt:** `lib/resolve/regel-stempel.ts` mit einer Fabrik (Name, Varianten, Standard, Variable, „ab wann“)
  und einem Register. Als Probe Puste und Torwart umstellen. Danach die 24 Build-Argumente durch eine aus dem
  Register erzeugte Liste ersetzen und Umschlag-Tests auf `expect.objectContaining` umstellen.

## 8. CI: nur testen, was betroffen ist (Entwicklungstempo) – Aufwand M

- **Was:** Jeder PR fährt alle Tests, auch wenn nur eine Seite umgefärbt wurde.
- **Beleg:** 1.323 Testdateien mit 264.518 Zeilen. Vier Shards mit Deckel 35 Minuten (`ci.yml:374`), Shard 1 fährt
  zusätzlich vier schwere Dateien einzeln (`arena-eingabe-stabil` allein 207 s). Der Spiel-Smoke kostet laut
  `ci.yml:122` allein 15:43 bis 16:02 Minuten. `npm ci` läuft in sieben Jobs. Kein Treffer für `vitest related` oder
  `--changed`. 362 Testdateien lesen Quelltext als Text ein, 96 davon `.tsx`, CSS oder die Engine; solche Tests
  brechen bei jeder Umformulierung.
- **Warum:** Zehn bis fünfzehn Minuten statt vierzig je PR, weniger Zeitüberschreitungen, weniger Wartezeit.
- **Risiko:** Ein Fehler rutscht bis zum Volllauf durch. Deshalb der volle Lauf weiter auf `main` und nachts
  (`ci-nightly.yml` gibt es schon).
- **Erster Schritt:** In `ci.yml` nach dem Muster der Kartenschmiede-Weiche eine zweite Weiche „nur Seite/CSS/Doku“,
  die den Spiel-Smoke und die Arena-Jobs auslässt. Danach `vitest related` für PRs erproben und eine Woche lang
  gegen den Volllauf vergleichen.

## 9. Navigation: einheitliche Namen, Testwerkzeuge raus (UX) – Aufwand S

- **Was:** Die Seitenleiste mischt Deutsch und Englisch und zeigt Werkzeuge neben Spielseiten.
- **Beleg:** `lib/foundation/foundation-nav-config.ts`: „Home“ und „Inbox“ (Zeilen 31, 32), „Ranks“ (89), „Leaders“
  (96), „Changelog“ (118) neben „Saisonstand“ und „Spielplan“. Die Einsatzliste heißt in der Leiste „Taktik“ (42).
  „Battle Arena“ mit Marke „Test“ steht direkt unter „Arena“ (48). „Sponsoren“ liegt unter „Welt“ (97), „Finanzen“
  und „Kredite“ unter „Markt“ (80, 82). „Generator“ steht in der Hauptleiste (105).
- **Warum:** Franky und Ramona finden sich schneller zurecht, wenn alles, was Geld betrifft, an einer Stelle steht
  und Begriffe überall gleich heißen.
- **Risiko:** niedrig, nur Beschriftung und Reihenfolge. Die Namen entscheidet Chris.
- **Erster Schritt:** Vorschlagsliste alt/neu an Chris (z. B. Start, Postfach, Einsatzliste, Ranglisten,
  Bestenliste; Sponsoren zu Finanzen; Battle Arena und Generator in „Verwaltung“), dann die Labels in der Datei.

## 10. Rückfragen und Rückmeldungen im neuen Stil (UX) – Aufwand M

- **Was:** Wichtige Rückfragen erscheinen als graues Browser-Fenster, und jede Seite meldet Erfolg oder Fehler anders.
- **Beleg:** 23 `window.confirm`, darunter „Neue Saison starten?“ (`app/foundation/FoundationShellRouterBody.tsx:2771`),
  Spieler freigeben (`:727`) und Spielstand löschen (`app/start-modern/SpielstaendeSicht.tsx:108`). Vier
  Meldungsmuster nebeneinander: `setMeldung` 42-mal in 12 Dateien, `setFehler` 24-mal, `setHinweis` 6-mal, `setToast`
  2-mal. Die gemeinsame Bauchbinde `app/foundation/shell/FoundationMeldungen.tsx` zeigt nur Postfach-Meldungen.
- **Warum:** Bei unumkehrbaren Aktionen sollte stehen, was genau passiert (Betrag, Spieler, Folgen). Ein Klick
  sollte überall gleich bestätigt werden.
- **Risiko:** niedrig.
- **Erster Schritt:** `BcBestaetigung` (auf Basis von `BcSheet.tsx`) und ein gemeinsamer Meldungs-Hook, der in die
  Bauchbinde schreibt. Zuerst die drei genannten Stellen umstellen; die 11 Treffer in `cockpit-v2` sind Werkzeug.

## 11. `globals.css` entrümpeln (Ladezeit, Konflikte) – Aufwand M

- **Was:** Das alte Gesamt-Stylesheet wird auf jeder Seite geladen und besteht zu großen Teilen aus toten Regeln.
- **Beleg:** 71.574 Zeilen, 1,71 MB (301 KB komprimiert), eingebunden in `app/layout.tsx:3`, also auch beim Login.
  2.258 verschiedene `.nl-`-Klassen, 910 davon kommen in `app`, `lib` und `components` nirgends vor. Von 2.979
  Klassen am Zeilenanfang haben 2.072 keinen Treffer im Code (Näherung: zusammengesetzte Namen zählt sie nicht).
  Die neuen Seiten haben eigenes CSS: 51 Dateien, die größte 52 KB.
- **Warum:** Schnellerer Seitenaufbau und weniger Überraschungen, weil alte kurze Namen neue Seiten umfärben
  (Hinweis darauf in `app/foundation/home-v2/home-modern.css:3`).
- **Risiko:** mittel, eine Regel wird fälschlich gelöscht. Deshalb erst nach Punkt 3 und in Paketen.
- **Erster Schritt:** `scripts/css-tote-klassen.ts` als Bericht. Dann die 910 sicher toten `.nl-`-Klassen in zwei
  bis drei PRs entfernen, jeweils mit Seiten-Wächter davor und danach.

## 12. Arena-Engine in Abschnitte schneiden, zusammengesetzt wird beim Bauen (Konflikte) – Aufwand L

- **Was:** Die Engine ist eine Datei mit einer einzigen umschließenden Funktion. Der Vorschlag ändert keinen Code,
  nur die Ablage: je Disziplin ein Abschnitt, ein Skript fügt sie Byte für Byte zur selben Datei zusammen.
- **Beleg:** 80.307 Zeilen, 5,56 MB (1,93 MB komprimiert), 1.427 Funktionen, eine umschließende Funktion von Zeile 1
  bis 80.307. Die eingebetteten Bilder sind schon ausgelagert (kein base64 mehr, 76 Dateien in `engine-bilder`).
  Geladen wird sie nur in der Arena (`lib/foundation/battle-arena/arena-vorladen.ts`), nicht auf jeder Seite.
- **Warum:** Zwei Agenten an Hockey und Climbing ändern dann verschiedene Dateien. Reviews zeigen nur die betroffene
  Disziplin, und ein Agent muss nicht 5 MB durchsuchen.
- **Risiko:** niedrig bis mittel. Solange das Zusammengesetzte bytegleich ist, bleibt der Fingerabdruck gleich. Der
  Node-Motor liest weiter die eine Datei (`lib/battle/arena-node-motor.mjs:771`).
- **Erster Schritt:** `scripts/baue-engine.mjs` und ein Ordner `public/mockups/engine-teile/`. Zuerst nur zwei
  Schnitte an vorhandenen Trennkommentaren (z. B. Zeile 786 und 981). Ein CI-Schritt prüft, dass Teile und Datei
  übereinstimmen.

## 13. Shell entlasten: neue Seiten holen ihre Daten selbst (Konflikte, Tempo der App) – Aufwand L

- **Was:** Fast alles läuft durch eine zentrale Funktion. Jede Änderung trifft sie, und jede Zustandsänderung
  rechnet sie neu durch.
- **Beleg:** `lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx`: eine Funktion von Zeile 1.022 bis
  13.732, darin 63 `useEffect`, 146 `useMemo`/`useCallback`, vier Dauer-Timer (Zeilen 5261, 10171, 10242, 10288).
  Der Seitenzustand darf laut Test bis zu 243 `useState` haben (`tests/foundation-performance-architecture.test.ts:906`).
  `FoundationShellRouterBody.tsx` hat 3.016 Zeilen und 232 Importe. Beide Dateien stecken in je 11 der letzten 50
  Commits, mehr als jede andere außer den Datentypen.
- **Warum:** Weniger Merge-Konflikte und flüssigere Bedienung, weil ein Klick im Training nicht die
  Transfermarkt-Rechnung mit anstößt.
- **Risiko:** hoch bei einem großen Umbau, niedrig in kleinen Schritten.
- **Erster Schritt:** Als Regel festhalten: neue Seiten bekommen einen eigenen Daten-Hook (Muster
  `app/foundation/draft-modern/draft-daten.ts`) und keine neuen Shell-Props. Dann je Sitzung einen Block
  herauslösen, der nur einer Seite dient, angefangen bei den vier Timern.

## 14. Tabellen über den gemeinsamen Baustein (UX-Regel „alle Tabellen sortierbar“) – Aufwand M

- **Was:** Es gibt einen gemeinsamen Tabellen-Baustein, aber fast jede Seite baut ihre Tabelle selbst.
- **Beleg:** `components/foundation/broadcast/BcTable.tsx` wird von 3 Dateien benutzt, 32 Dateien unter
  `app/foundation` haben ein eigenes `<table>`. Ohne jede Sortierung sind unter den neuen Seiten
  `app/foundation/team-modern/TeamProfil.tsx`, `app/foundation/finances/ArenaAnsicht.tsx` und
  `app/foundation/merkliste-v2/MerklisteClient.tsx`.
- **Warum:** Sortieren, Rang-1-Regel, Scouting-Nebel beim Sortieren und Zeilenhöhe verhalten sich überall gleich.
  Fehler wie die übergroße Laufzeit-Zelle bei den Verträgen entstehen im gemeinsamen Baustein nur einmal.
- **Risiko:** niedrig je Seite.
- **Erster Schritt:** `TeamProfil.tsx` und `ArenaAnsicht.tsx` auf `BcTable` umstellen. Dazu ein Wächter-Test: neue
  Datei mit `<table>` ohne `BcTable` wird gemeldet.

## 15. Spielstand schlank halten (Serverlast) – Aufwand S

- **Was:** Der Saisonteil eines Spielstands wird als ein Textblock gespeichert und wächst jede Saison.
- **Beleg:** Größter Block in `season_states.payload_json`: 17,05 MB. Davon `persistedSeasonDerivations` 6,2 MB,
  `seasonSnapshots` 3,8 MB, `injuryEvents` 2,6 MB. In `injuryEvents` stehen 5.032 Einträge, davon 4.988 „gesund“
  und 44 echte Verletzungen. Das erste Laden im Browser ist schon gekürzt
  (`lib/persistence/foundation-initial-compact-state.ts`), der Server liest und schreibt den Block aber ganz.
- **Warum:** Jeder Schreibvorgang und jede Sicherung wird mit jeder Saison langsamer, auch das `live-save`-Abbild.
- **Risiko:** niedrig bis mittel. Vorher klären, ob eine Auswertung die „gesund“-Würfe braucht.
- **Erster Schritt:** Leser von `injuryEvents` zählen. Wenn keiner die Gesund-Würfe braucht, beim Saisonwechsel nur
  die echten Verletzungen und eine Summe behalten.
