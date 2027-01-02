# UI-Stil, Mockup-Abgleich, Sichtprüfung, Zielbildschirme

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei jedem Bau oder Umbau einer Seite, eines HUD oder einer Arena-Optik.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

## Jeder Bau: Abgleich mit dem Mockup und Korrekturschleife (Chris, 18.11.)

Wörtlich: „Wichtig: wenn du neue Dinge baust, IMMER einen Abgleich machen — Screenshot schauen und vergleichen mit dem
Mockup, dann Korrekturschleife, bis die Funktionen drin sind und die Optik so aussieht wie im Mockup.“ Ein Bau-PR ist erst
fertig, wenn (1) Aufnahmen aus der **echten App** bei 1920×1080 und 2560×1440 neben dem Mockup liegen, (2) der Agent sie
**selbst angesehen** und jede Abweichung behoben oder begründet hat (Liste drin / angepasst / fehlt), (3) kein
Seitenscroll, keine Überlappung, kein abgeschnittener Text, keine doppelten Knöpfe, kein Platzhaltertext bleibt, und
(4) bei Seiten je Disziplin **Stichproben über mehrere Disziplinen** (mindestens ein Feldspiel, eine Bahn, eine Bühne,
Mini-DM/Spurt) gemacht sind. Code mit grünen Tests ohne Abgleich-Bilder ist kein fertiger Bau.

**Auch für HUD und Spielerbewegung (Chris, 28.11.):** „Denk dran auch immer Sichtprüfung und Korrektur zu machen bei Mockups oder
so Dingen die das HUD betreffen oder Player Movement.“ Jede Änderung an HUD, Arena-Anzeige oder am Bewegungsverhalten von Figuren
(Laufwege, Rollen, Positionen, Animationswahl) braucht Bildfolgen aus der echten App oder – wenn kein Dev-Server möglich ist – aus der
Motor-Seite `public/mockups/battle-mode.html`, selbst angesehen, mit Korrekturschleife (keine Sprünge/Teleports, kein Zittern, kein
Stapeln, Rolle sichtbar, HUD verdeckt nichts). Befund und Korrekturen gehören in die Bau-Doku; ohne Sichtprüfung kein Merge. Aufnahmen laufen unter
`flock /tmp/oly-aufnahme.lock` (Rechner hat 15 GB RAM, ein Browser zugleich).

## Sichtprüfung immer am aktuellen Spielstand (Chris, 01.12.)

Jede Abnahme einer Seite oder Arena-Änderung im Bild läuft auf dem **aktuellen echten Spielstand** (Chris' Spiel mit Death Peaches),
nicht auf einem frisch angelegten Testspiel: neuestes Abbild aus `live-save` holen (siehe „An die Spielstände kommen“), den
Code-Stand von `main` nach dem Merge bzw. Deploy darauf starten und die Seiten als Chris' aktives Team ansehen. Das Abbild ist
dieselbe Datenbank wie auf dem Server (Cron alle ~30 min), nur eben eine Kopie: so sieht man genau, was Chris sieht, ohne seinen
Spielstand anzufassen. Ein frisches Testspiel nur zusätzlich, wenn ein Zustand im echten Spielstand gerade nicht vorkommt.
Prüfliste je Seite: Layout hält mit den echten Daten (viele/wenige/leere Einträge), Platz genutzt, Plus grün / Minus rot /
Rang 1 = bester, kein abgeschnittener Text, kein Seitenscroll, Zahlen passen zur Legende, Knöpfe tun, was draufsteht.

### Seiten-Wächter: wie starten (06.12.)

`scripts/seiten-waechter.mjs` (`npm run seiten-waechter -- <Schalter>`) geht alle Schienen-Ansichten (aus `lib/foundation/foundation-nav-config.ts`
abgeleitet, nicht geraten) plus Unterseiten und die Reiter jeder Ansicht bei 1920×1080, 2560×1440 und 1710×1112 durch und meldet: Seitenscroll,
wirklich gekappten Text (Ellipsis/overflow/line-clamp), überlappende Karten, Plus/Minus ohne Farbklasse, rohe IDs/`undefined`/`NaN`, Konsolenfehler
und HTTP ≥ 400. Ausgabe `seiten-waechter.md` und `.json` plus ein Bild je Ansicht mit Fund (Fund rot umrandet) unter `--out`.
1. Abbild holen und auf die **Kopie** zeigen (Abschnitt oben); `PRAGMA quick_check` vor dem Start.
2. **Produktions-Build statt Dev-Server (07.12.):** `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run build`, dann `OLY_APP_SQLITE_PATH=<kopie> OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 OLY_AUSRUESTUNG=attribute NODE_ENV=production PORT=3377 npx tsx server.ts` (der Dev-Server zog bis 6 GB und stürzte den Browser ab; Prod: Server etwa 1,1 GB, Browser höchstens 1,9 GB, kein Absturz). `instrumentation.ts` muss nicht beiseite (lief im Prod-Start ohne Fehler). Nur EIN Server; beenden per PID.
3. Lauf (ein Browser zugleich, **Pflicht: Sperre mit Wartezeit und Zeitlimit**, ein Durchgang je Fenstergröße, rund 8 Minuten): `flock -w 900 /tmp/oly-aufnahme.lock timeout 1500 node scripts/seiten-waechter.mjs --save <saveId> --team <teamId> --vps 1920x1080 --out <ordner>`. **Nie Escape/Backspace im Browser drücken:** beides ist in der App „zurück“ (`use-foundation-keyboard-navigation.ts`); das hatte den Wächter auf die vorige Ansicht oder nach `about:blank` geworfen (der „Schienenklick kommt nicht an“ vom 06.12.). Der Schienenklick selbst kommt im Prod-Build bei allen Ansichten an.

Weitere Schalter: `--url`, `--vps 1920x1080,...`, `--nur homeV2,teams`, `--ohne-extras`, `--ohne-reiter`, `--warte <ms>`, `--alle-bilder`, `--anhaengen` (Ergebnisse im `--out` fortschreiben), `--max-ansicht <ms>` (Zeitlimit je Ansicht, Standard 420000). Ergebnisse werden nach jeder Ansicht geschrieben.
Hinter `/login` (Server): `SW_USER=<name> SW_PASSWORT=<pw>` (nie ins Repo). Der erste Lauf im Dev-Server dauert lang (jede Ansicht kompiliert).
**In der CI (O29, 13.12.):** Job `seiten-waechter` in `.github/workflows/ci.yml` (eigener Job: Prod-Build, Chromium, schreibgeschütztes CI-Smoke-Abbild, 1920×1080, rund 7 Minuten Lauf plus Build). Weiche `seiten_laufen` (`scripts/ci-umfang.sh`): auf PRs nur bei berührter Oberfläche (`app/`, `components/`, `lib/foundation/`, Schrift/Bilder/Mockups, der Wächter selbst) oder Infrastruktur, auf `main` immer. **Tor nach dem Muster `lint-regeln.md`:** `--altlasten scripts/seiten-waechter-altlasten.json`; Schlüssel `art|ansicht|selektor` (ohne Fenster und Reiter). Ein Fund, der nicht in der Liste steht, macht den Job rot (Exit 3); behobene Altlasten nennt der Lauf, sie werden gestrichen (Liste darf nur schrumpfen); neu aufbauen nur mit `--altlasten-schreiben`. Fehler des Wächters selbst (Ansicht nicht prüfbar) sind nur Warnung. Bericht und Bilder als Artefakt `seiten-waechter`. Die Saison-Info-Maske (`season-briefing-backdrop`) schließt der Wächter selbst (sie fing sonst jeden Schienenklick ab).

Ein Fund ist ein Hinweis, kein Urteil: Fehlalarme gegen das Bild prüfen; erster Lauf und Fundliste `docs/design/seiten-waechter-06-12.md`.

### Statische Seiten-Regeln (Chris, 16.12.)

Die UI-Regeln, die sich im **Quelltext** prüfen lassen, prüft ein zweiter Teil des Wächters ohne Browser: `scripts/lib/seiten-regeln.mjs` (liest alle `.tsx` unter `app/` und `components/foundation/` mit dem TypeScript-Parser), Test `tests/seiten-regeln-waechter.test.ts` (läuft bei jedem PR als Wächter, nicht nur bei berührter Oberfläche), von Hand `node scripts/seiten-regeln-waechter.mjs`. Drei Arten:
- `reiter-ebene`: **höchstens zwei Ebenen** (Navigation links + EINE Reiterzeile). Eine Datei mit mehr als einer Reiterleiste (`NlSubTabs` oder `role="tablist"`) ist ein Fund; Unter- und Kachel-Reiter gehören nicht darunter.
- `fliesstext`: **Erklärtexte nie offen, immer Hover.** Ein Element, dessen eigener Text ab 140 Zeichen reicht, ist ein Fund, außer es hängt in `title=`, einem Tooltip/Info-Fenster (`InfoSlot`, `SeitenInfo`, `Tooltip` …) oder einer Klasse mit tooltip/hover/hilfe/dialog/modal. Lösung: Text kürzen oder in den Hover (`title`, Info-Fenster) legen.
- `platzhalter`: **kein Entwickler- oder Platzhaltertext** für Spieler („sobald … live ist“, TODO, Lorem ipsum, „kommt bald/später“, „in Arbeit“, „noch nicht verdrahtet“).
Nicht statisch prüfbar (bleibt beim Browser-Wächter oben): abgeschnittener Text, Überlappung, Scroll; ebenso Reiterleisten, die erst über zwei verschiedene Dateien übereinander liegen (Seite in Seite).
**Altlasten** stehen im Abschnitt `statisch` von `scripts/seiten-waechter-altlasten.json` (Schlüssel `art|datei|Textanfang`, ohne Zeilennummer). Ein Fund, der nicht darin steht, macht den Test rot; behobene Altlasten nennt der Test, sie werden gestrichen (Liste darf nur schrumpfen). Neu schreiben nur mit `node scripts/seiten-regeln-waechter.mjs --altlasten-schreiben` und im PR nennen; der Browser-Wächter lässt den Abschnitt beim Neuschreiben stehen. Ausgenommen sind `debug`, `legacy-resolve-lab`, `transfermarkt-lab`, `tutorial` und Testdateien.

### Stapelskala (Chris, 19.12.)

Fenster und Aufschlüsselungen überlappten sich (Duell-Aufstellung: Aufschlüsselung lag hinter der Nachbarkarte). **Eine Skala in `app/z-skala.css`:** `--z-basis` 0, `--z-karte` 10, `--z-hover` 100 (Hover-Aufschlüsselungen, Popover: immer über allen Karten), `--z-drawer` 900, `--z-dialog` 1200, `--z-toast` 2000. Neue Stellen nehmen `z-index: var(--z-…)`, nie eine eigene Zahl über 10. Wächter `tests/z-index-skala-waechter.test.ts` (Zähler je Datei in `scripts/z-index-altlasten.json`; nach Abbau `node scripts/pruefe-z-index.mjs --schreiben`, nie um einen neuen Wert durchzuwinken). Weitere Regeln dazu: in der Arena-Vorstellung ist nur **eine** Aufschlüsselung offen (Kontext in `ArenaVorstellung`), im Duell klappt sie nach außen über die Teamtafel auf, kein `:has()` (kostet Bildrate). Größen-Einheiten eines Bereichs (`--vgu` im Vorstandsgespräch) rechnen aus der **echten** Höhe des Containers (`100cqh`), nie aus einer Schätzung über das Fenster. Gegner-Formkarten zeigt die Vorstellung erst, wenn die Einsatzliste des Gegners gesperrt ist (Chris 19.12.; davor bleibt sie verdeckt, Chris 22.11.).

## Neuer Stil überall — Seite für Seite neu konzipieren, nicht mischen (Chris, 18.11.)

Wörtlich: „ich denke wir haben nun einen sehr guten Style gefunden mit den neuen Mockups und genau so möchte ich das auch
umgesetzt haben, nicht nur integriert — das ist ganz wichtig. Der alte Stil darf dann nicht überall mit dem neuen gemixt
sein, sondern letztendlich müssen wir step by step die Seiten neu konzeptionieren und aufsetzen inkl. der neuen Mechaniken.“
Jede Seite wird nach dem Mockup **neu gebaut** (eigene Komponente, eigenes CSS im Mockup-Stil), nicht in die alte Seite
eingehängt; die alte Fassung fliegt danach raus. Reihenfolge und Stand je Seite: `docs/design/seiten-umbau-fahrplan-18-11.md`.

**Rangregel (Chris, 21.11.): Rang 1 ist immer der beste.** Bei Kosten (Gehalt, Ablöse, Schulden) ist das günstigste Team 1.,
nicht das teuerste; bei Kasse, Stärke, Punkten das höchste. Gilt für alle Ranglisten, Vergleiche und Rangbalken der App.
**Weitere Designregeln (21.11.):** alle Tabellen sortierbar; steht eine Zahl, keine Notenstufe daneben; Klassen immer in
Klassenfarbe, wo Platz ist mit Klassen-/Rassen-Icon (`docs/design/oly-seiten-modern-17-11.md`).

**Schriftregel (Chris, 18.11.):** **RaniraSeason für Überschriften und Namen, Barlow Condensed für Fließtext, Zahlen und
Labels — beide lokal** (`public/fonts/`, `@font-face` mit `font-display: swap` in `app/globals.css`, kein Google-CDN). Die App
hängt an zwei Tokens: `--schrift-haus` (RaniraSeason, Rückfall Georgia) und `--schrift-zahl` (Barlow Condensed, Rückfall
Roboto Condensed/Arial Narrow); `--nl-display` und `--nl-sans` zeigen darauf, in den Mockups heißen sie `--haus` und `--zahl`.
Seiten tragen keine eigene Schrift (kein Georgia, kein `system-ui`) ein, sondern nutzen die Tokens. **Seit 16.12. gilt das überall prüfbar:** alle Seiten-Namen (`--haus`, `--zahl`, `--bc-haus`, `--fb-zahl` …) sind nur Aliase `var(--schrift-haus)`/`var(--schrift-zahl)`, direkte Familiennamen (auch Mono) stehen nur im `@font-face`; Wächter `tests/schrift-nur-zwei-tokens.test.ts`. Ausgenommen ist die Arena
(Canvas/SVG-Beschriftungen in `battle-mode.engine.js` und `discipline-stage/arena/`).

## Größere Konzepte: immer zuerst Mockup + Erklärung, im neuen Stil

Chris am 17.11., wörtlich: „mach für das Finanzthema und Sponsoren dann auch erstmal ein Mockup +
Erklärung — das müssen wir jetzt sauber immer bei größeren Konzepten machen. jetzt hast du nen Style
gefunden, der modern ist und den ich richtig cool finde! jetzt können wir die ganze App damit über die
nächsten Wochen hardcore verbessern!!"

- **Ablauf für jedes größere Konzept** (neue Seite, Umbau einer Seite, neues System wie Finanzen,
  Form/Moral, Sponsoren): (1) klickbares Mockup + kurze Erklärung (Opus als Entwerfer, seit 24.12.), (2) Chris
  sagt „bau das“ oder korrigiert, (3) Bau mit Sonnet, (4) Prüfung/Merge durch die Hauptsitzung. Erst
  bauen, wenn Chris das Mockup gesehen hat.
- **Der verbindliche Stil** ist der der Mockups vom 17.11.: `public/mockups/basketball-ui-mockup-17-11.html`,
  `public/mockups/einsatzliste-modern-17-11.html`, `public/mockups/oly-start-modern-17-11.html`, Plan
  `docs/design/oly-seiten-modern-17-11.md` (Designsystem: Tokens, Barlow-Condensed-Zahlen lokal, Karten,
  Tabellen, Icon-Schiene, Blatt). Neue Mockups übernehmen dieses System exakt, damit die App aus einem
  Guss wird. Reine CSS/SVG-Gestaltung; PixelLab nur, wo ein Bild echten Mehrwert hat.
- **Nach dem Bau immer mit dem Mockup abgleichen** (Chris, 18.11.: „wichtig, dass die ganzen coolen
  Features und Optik, die man vorher sieht, dann auch im Spiel wiederfindet“). Pflicht zum Abschluss
  jedes Baus nach Mockup: je Ansicht ein Bildpaar „Mockup | App“ nebeneinander unter `docs/design/…`
  und eine Liste jedes sichtbaren Mockup-Features als **drin / angepasst (warum) / fehlt (warum)**.
  Was im Mockup erfunden war (z. B. Siegchancen ohne Datenquelle), wird ehrlich ersetzt, nicht
  stillschweigend weggelassen.

## Zielbildschirme: 15"-MacBook M4 und 32"-4K-Monitor

Chris, 18.11., wörtlich: „Bitte alle Layouts, Spiele etc. auf 16:9 optimiert, 15" MacBook und
Hauptscreen ist 32" OLED, bitte merken.“ Nachgeschärft: „MacBook M4 hat 'ne bessere Auflösung […]
und Rechner ist 4K-Monitor!“ Jede Seite, jede Arena und jedes HUD wird für diese zwei Geräte gebaut
und geprüft:

| Gerät | Viewport zum Prüfen (CSS-px) | Pixeldichte |
|---|---|---|
| MacBook Air 15" M4 (2880×1864 nativ, Standard-Skalierung) | 1710×1112 (16:10) | 2 |
| 32" 4K-Monitor (3840×2160) | 2560×1440 (150 %) und 1920×1080 (200 %) | 1,5 bzw. 2 |

**Hauptziel ist der 4K-Monitor in 16:9** (Chris, 18.11.: „hauptsächlich auf den 4K-Monitor
aussteuern, dass alles drauf passt — wäre doof, wenn du auf 16:10 skalierst und nur am MacBook die
Breite aufgeht, es sonst aber nicht passt“). Erst muss alles bei **2560×1440** (und 1920×1080) ohne
Scrollen und ohne leere Ränder passen, dann wird **1710×1112** (MacBook, 16:10) geprüft; 3840×2160
(100 %) und Phone (412 breit) sind Nebenproben.

**Jeder Screen nutzt so viel vom Bildschirm wie möglich** (Chris, 18.11.: „bau alle Screens so,
dass sie möglichst viel vom Bildschirm nutzen, und vor allem die Battle Arena … die braucht ja
wirklich jeden cm Breite und Höhe“). Keine zentrierte Schmalspalte mit leeren Rändern, keine
festen Pixelbreiten für Hauptinhalte; die Arena füllt Breite und Höhe des Fensters (abzüglich der
Icon-Schiene), HUD und Steuerelemente liegen darüber oder am Rand, nicht darüber/darunter im Fluss. Auf dem MacBook darf nichts gequetscht,
abgeschnitten oder unnötig scrollend sein; auf dem 4K-Monitor darf nichts verloren wirken (keine
leeren Riesenränder, Schrift und Tafeln wachsen mit). Wird die genaue Skalierung eines Geräts
bekannt, hier eintragen.

- **Scouting-Nebel:** Ungescoutete Spieler zeigen nur grobe Bereiche; Sortieren und Filtern dürfen keine verdeckten Werte
  verraten (Chris, 18.11.).
  Regeln (Chris, 18.11., Kader-&-Teams-Mockup #1595 Abschnitt 7a): feste Stufen (unbekannt 10er, beobachtet 5er, gescoutet
  exakt), nie „~Zahl“ um den wahren Wert; Sortieren nach Stufe, Gleichstand nach Name. **Marktwert ist immer exakt
  sichtbar.** Kaderstärke fremder Teams als grobe Stufe, exakt nur bei vollem Scouting. **Eine Einstellung schaltet den Fog
  of War ganz aus** (Testzwecke, Spielbeginn). Ränge gegen die eigene Liga, klein daneben gegen alle 32.

## Taktik-Seite (Einsatzliste), Mitte: Reihenfolge und Feldgröße (Chris, 07.12.)

Wörtlich: „meiner meinung nach muss die mitte immernoch größer werden und die Auswahl von Captain und Einsatz muss in den oberen bereich rücken -> die Zeile mit dem Vergleich + auffüllen und optimieren kommt zuerst, dann captain + einsatz und die statuszeile dort kann weg weil das sieht man ja auch oben schon“.
Reihenfolge der Mitte von oben: (1) Vergleichszeile mit Auffüllen/Optimieren/Rückgängig, (2) Zeile Einsatz + Captain (+ Team-Power, Spielweise, bei Breaking „Waffen je Gang“, Waffenblatt klappt unter der Zeile über dem Feld auf), (3) Feld (bekommt den frei werdenden Platz), (4) Formkarten. Die Pause-Statuszeile entfällt; der Text hängt als Tooltip an „Taktik · Spieltag N · Pause“ im Kopf. Bericht und Bilder: `docs/design/einsatzliste-mitte-07-12/`.

## Arena: eine Regel für alle 20 Disziplinen und jedes Format (Chris, 07.12.)

Chris, 07.12., wörtlich: „ob meine aussagen nun reichen die layouts bzw HUD etc in jeder diszi so zu fixen dass es beim nächsten mal sauber ist oder ich das noch 100x sagen muss und du immer einzelne diszis korrigierst?“

Was Chris an einer einzelnen Disziplin bemängelt, gilt ab sofort als Regel für **alle 20 Disziplinen und jede Format-Variante** (`FORMAT_VARIANTEN`: Duell, Vierergruppe/Pod, Solo/Team, Shootout, Goal-Line …). Wer eine Arena-Sache korrigiert, prüft und korrigiert sie in allen Disziplinen, nicht nur in der gemeldeten.

**Darstellung immer 2D-isometrisch (Chris, 13.12.):** „Das, was man hier sieht, ist doch gar nicht so richtig 2D isometrisch. Das ist einfach nur flach und die rennen immer noch von links nach rechts. Ohne Kamerabewegung … in isometrischer Ansicht kann man ja in 3D ausweichen.“ Regel: Iso-Raute mit Höhenstufen, Welt größer als der Schirm, Regie-Kamera mit Verfolgerfahrt, Schnitt und Zoom, Figuren nutzen die Tiefe zum Ausweichen und Überholen (`docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html`). Nie eine flache Seiten- oder Draufsicht, auch nicht im Mockup oder Variantenvergleich. Disziplinen, die im Iso-Fahrplan neu gebaut werden: an der alten flachen Bühne nichts verschönern (Beispiel: Etiketten im alten Takeshi, #2164), nur Blocker beheben.

**Verbindliche Anforderungen (Stand 07.12.):**

1. **Vollfläche und neues HUD sind die Vorgabe**, in jedem Spiel, nach jedem Disziplinwechsel und auch nach „Zur Seite“. Es gibt keinen alten Seitenmodus: kein grauer Kasten „Battle Arena · …“, keine Ticker- oder Wertungsspalte, keine alte Motor-Steuerleiste, keine Einlauf-Vollfläche vor dem Anpfiff.
2. **Die Overlays SPIELTAG, TABELLE, LEISTUNG und VERLAUF zeigen in jeder Art echten Live-Inhalt:**
   - Andere Spiele laufen ab 0 % proportional mit; am Ende steht exakt der gebuchte Wert.
   - Vierergruppen erscheinen als Gruppe mit Live-Platz, nie als falsche Zweier-Paarung.
   - Die Live-Tabelle zählt den eigenen Stand jetzt mit, auch in Pods und auf der Bahn.
   - LEISTUNG zeigt die disziplintypischen Kennzahlen (Bahn: Abschnitt und Vorsprung; Duell: Treffer; Feldspiel: Tore; Bühne: Noten; Kampf: Kills).
   - Leere Flächen oder Remis-Platzhalter vor der ersten Wertung sind verboten.
3. **Der Wertungsmodus ist vorher klar und im Score sichtbar:**
   - Die Einsatzliste sagt je Disziplin „Team-Score“ oder „Solo“.
   - Die Hauptzahl im Banner steht in der Einheit des Modus: Team als Summe (z. B. 85:57), Solo als Duelle (z. B. 5:0).
   - In die Tabelle geht beides über dieselbe Umrechnung in die Tabellen-Differenz ein.
4. **Sichtbare Handlung statt Stillstand:**
   - Wer sich duelliert, berührt sich: Ausfall, Treffer am Körper, Parade mit Klingenkontakt, Tackle, Block, Gerangel.
   - Figuren stehen nie nur voreinander.
   - Tempo zeigt sich in der Bewegung (Laufgeschwindigkeit aus demselben Wert wie die Wertung).
5. **Figuren:**
   - Die Blickrichtung folgt der tatsächlichen Bewegung, auch in Kurven, auf der Gegengeraden und in der Wartezone.
   - Laufen fällt nie auf Angriff, Treffer oder Tod zurück.
   - Echtes Porträt im Kreis, Pixelfigur klein dazu, wo vorhanden.
6. **Gezeigt = gebucht für jede Zahl:**
   - Jede Zahl auf einer Karte findet sich in der Aufschlüsselung wieder, mit derselben Funktion (Rollenpassung, Kapitän, Form, Moral, Karte, Verletzung, Mutator).
   - Bei Punktgleichheit gilt überall dieselbe Rangfolge wie in der Saisontabelle.
7. **Dauerhafte Erklärkästen gehören ins ⓘ-Infofenster** (`lib/foundation/seiten-info.ts`) oder ins Tutorial, nicht auf die Seite.

**Abnahme-Pflicht für jede Arena-Änderung:**
- Kontaktbogen aus der echten App am aktuellen Live-Abbild: je Disziplinart (Feldspiel, Bahn, Bahn-Pod, Bühne-Duell, Auftritt, Kampf-Duell, Kampf-Pod, Mini-DM/Spurt) und betroffenem Format ein Bild mitten im Spiel, dazu jedes Overlay.
- Selbst ansehen, gegen diese Liste abhaken, in den PR legen.
- „Überall fertig“ darf nur melden, wer diesen Kontaktbogen gesehen hat.

## Stufenfarbe für Werte und Nebel-Bereiche (Chris, 07.12.)

**Farbkonzept (Chris, 19.12., freigegeben):** `docs/regeln/farbkonzept.md` mit Mockup `public/mockups/farbkonzept-19-12.html` (Kästchen-Art FM, Absolut und Relativ, Plus/Minus, Kennfarben mit Icons, Liste der Abweichungen) gilt für jeden neuen Farb-Bau. Dieser Abschnitt beschreibt den Stand im Code, bis die Seiten umgestellt sind.

Wörtlich: „kannst du auch hier bei der vorschau das farblich markieren … top farbe ist blau -> dann grün -> gelb -> orange -> rot grob gesagt“.
**Eine Farbfunktion für alle Stellen** (Spielerliste, Transfermarkt, Draft, Vergleich): `lib/foundation/stufen-farbe.ts` (`stufenFarbe`, `stufenKlasseFuer`, Klassen `sf-blau` bis `sf-rot` in `app/globals.css`).
Maßgeblich ist die **Untergrenze des sichtbaren Bereichs** bzw. der exakte Wert, nie der wahre Wert hinter dem Nebel; die gestrichelte Kante verdeckter Werte bleibt (`sf-kante`). Skala je Spalte (OVR, POW/SPE/MEN/SOC, 20 Disziplinen, 12 Attribute) nach der **einen App-Regel 10/20/40/20/10 (Chris, 16.12.)** (oberste 10 % blau, 20 % grün, 40 % gelb, 20 % orange, unterste 10 % rot) aus der Verteilung des ganzen Spielerpools aller Ligen, für alle Teams gleich; Depth Chart und Team-Ansichten vergleichen mit der eigenen Liga (dieselben Anteile). Attribute behalten die feste Skala 0 bis 100. Neue Stellen mit Zahl oder Bereich nutzen dieselbe Funktion, keine eigene Farbskala.

## Tutorial (13.12.)

- Overlay und Touren: `lib/tutorial/`, `app/foundation/tutorial/`; Ziele sind stabile `data-testid`, nie Texte. Neue Seite oder Umbau: Ziel-IDs in `lib/tutorial/touren.ts` mitpflegen (Wächter `tests/tutorial-touren.test.ts` prüft, dass jede ID im Quelltext existiert).
- Reine Anzeige, Stand je Manager in `seasonState.tutorialStand[ownerId]`, Notbremse `OLY_TUTORIAL=aus`; berührt nie Wertung oder Taktgeber. Konzept und Abweichungen: `docs/design/tutorial-konzept-07-12.md`.

## Aufnahme-Kader: keine kahlen Figuren (Chris, 15.12.)

Gegner- und Demo-Kader von Aufnahmen und Abnahme-Paketen (TDM, Zeitfahren, Prüfaufbau) zeigen nie Spieler ohne PixelLab-Bild („Platzhalter“, z. B. JACK-BOT). Sie werden frei aus vorhandenen Figuren zusammengesetzt, nichts wird dafür bestellt: Heim ist Death Peaches (D-P), die Gegner stehen in `data/generated/kaderfamilie-mit-bild.json` (Bau `node scripts/baue-pruefkader-mit-bild.mjs`, Helfer `scripts/lib/pruefkader.mjs`: `pruefKader()`, `AV_FAMILIE=<n>` wählt die Paarung, `AV_KADER=spieltag` bewusst den Kader des Spieltags). Wächter `tests/pruefkader-mit-bild.test.ts` prüft Datei und alle `testKader`-Namenslisten gegen die Figurentabelle. Reine Aufnahmedaten, die Wertung bleibt unberührt.

## Spielerbilder und Teamlogos: nur über den Baustein (Chris, 19.12.)

Chris 19.12.: „hier fehlen öfters mal die Bilder“, „Logo fehlt“, „im Spielerprofil sind noch nicht die hochauflösenden Bilder“. Ursachen waren (1) eine zweite Kopie von `getTeamLogoModel` in `lib/foundation/tabs/use-foundation-shell-router-body-scope.tsx`, die nur `team.logoPath` kannte: die 8 neuen Teams (ohne `logoPath`) hatten auf Home, Saisonstand und Preisgeld nur Kürzel; (2) rohe `<img>` ohne Ersatz, mit `loading="lazy"` und einem `onError`, das nur versteckt; (3) das große Profilbild nahm das 400er statt des 1024ers.
- **Adressen** rechnet nur `lib/data/mediaAssets.ts` (`getTeamLogoModel`, `getTeamLogoBrowserUrl`, `getPlayerPortraitBrowserUrl`, `getPlayerPortraitMediaModel`); keine zweite Kopie.
- **Kleine Bilder** (Kachel, Zeile, Wappen): `OptimizedMediaImage` (`app/foundation/OptimizedMediaImage.tsx`), mit `fallback` oder `fallbackLabel` für das Kürzel; bei wenigen, oft wiederholten Bildern `loading="eager"`.
- **Großes Porträt** (Profil, Vollbild, alles über Kachelgröße): `GrossesPortraet` (`app/foundation/spielerprofil/GrossesPortraet.tsx`), 1024er, dann 400er, dann Kürzel-Kasten.
- **Wächter** `tests/bild-baustein-waechter.test.ts` (Regel `scripts/lib/bild-baustein.mjs`, von Hand `node scripts/bild-baustein-waechter.mjs`): neue rohe `<img>` mit Porträt-/Logo-Quelle und zweite Rechenstellen machen die CI rot; Altlasten je Datei in `scripts/bild-baustein-altlasten.json` (126 am 19.12., darf nur sinken); jedes der 40 Teams braucht seine Logo-Datei.

**Rassen- und Klassen-Icons (Chris, 21.12.):** flache SVG-Symbole statt gemalter PNG-Embleme, bei 16 bis 20 px lesbar. Rassen = Kreis-Abzeichen in der Rassenfarbe (`.race-icon-*`), Klassen = Schild in der Klassenfarbe (rot/grün/blau/gelb wie `.class-color-*`). Quelle ist das Skript `scripts/baue-rassen-klassen-icons.py` (schreibt `public/race-icons/*.svg`, `public/class-icons/*.svg`); neue Rasse oder Klasse dort ergänzen und in `RaceIcon.tsx` bzw. `classVisuals.ts` eintragen. Die alten PNGs bleiben nur für die Mockups in `public/mockups/` liegen.

## Einsatzliste: klare Wörter, eine Stärke-Zahl (Chris, 21.12.)

Chris 21.12.: „was ich da nicht brauche, ist diese Bezeichnung so D2RS, D2PA. Das ist viel zu technisch, das sagt einem überhaupt nichts.“ Freigabe des Konzepts mit „1 ja / 2 ja / 3 ja / 4 ganze team / 5 zahl“ (`docs/design/einsatzliste-neu-21-12.md`, Mockup `public/mockups/einsatzliste-neu-21-12.html`).
- **Wörter:** Stärke (früher Eig.), Widerstand (Res.), Ausdauer (Last; Chris 21.12. 18:34 statt „Kosten“), Echte Stärke (Platz), Erschöpfung (Ersch.). Wertungsart: „Team-Wertung“, „Einzel-Duelle“. Keine Kürzel aus Disziplin-Nummer und Rolle; die Rolle steht ausgeschrieben und deutsch (Glossar `docs/regeln/glossar-namen.md`).
- **Eine Zahl:** Liste, Platzkarte und Vergleich mit dem Gegner zeigen dieselbe echte Stärke, nämlich die, die in die Arena geht. Eine zweite Stärke-Rechnung auf der Seite ist ein Fehler.
- **So wird sie gerechnet** (22.12., `lib/lineups/echte-staerke.ts`, nutzt die Rechnung der Arena-Adapter): Stärke × (Form + Moral), ×0,5 bei gebuchter Verletzung, plus gelegte Formkarte, Kapitän (mit Ausgleich, überall dieselbe Zahl), Binde, Ausrüstung, Einsatzstufe (Schonen −2,5, Vollgas +4), Mutator und Rolle des Platzes. Wer auf der Bank sitzt, zählt so, als stünde er auf dem Platz. Eine noch nicht gelegte Karte zählt nicht. Der Vergleich mit dem Gegner steht auf beiden Seiten groß in reiner Stärke; die eigene Zahl mit Karten und Boni steht klein darunter.
- **Müdigkeit macht in der Arena nicht schwächer** (Chris, 22.12. auf die Frage „Soll Müdigkeit einen Spieler in der Arena auch schwächer machen?“: „nein“). Erschöpfung wird nirgends von der Stärke abgezogen; sie zeigt Ausdauer und Verletzungsrisiko. „Beste Aufstellung“, „Lücken füllen“, die Gold-Marke und die Vorschläge je Platz **wählen** trotzdem weiter mit Erschöpfungsabzug (Projektleitung, 22.12.).
- **„Wechsel bringt“** zeigt die Wirkung fürs ganze Team (Tausch eingerechnet). **Verletzungsrisiko** steht auf der Platzkarte immer als Zahl.
- **Farbe des Verletzungsrisikos** (Chris, 25.12.: „verletzung ab 5 würde ich gelb machen und ab 10% dann rot“): unter 5 % neutral; eine Stelle `verletzungsStufe` (`lib/lineups/einsatzliste-anzeige.ts`).
- **Einzel-Duelle ohne Scrollen** (Chris, 25.12.: „hier könnte man die 4 plätze doch sicherlich auch auf einen screen ohne scrollen bkeommen“): flache Reihen, Porträt links, Gegner in derselben Höhe.
- **Ziehen und Ablegen** (Chris, 21.12.: „wenn ich den so hochhebe, dass man dann sieht, wie wäre seine Stärke pro Slot“): Solange ein Spieler gehoben ist, zeigt jeder Platz seine echte Stärke dort und die Wirkung fürs Team.
- **Ansehen setzt nie** (Chris, 22.12.: „dabei will ich es nur aus Perspektive vom Spieler sehen“). Drei Zustände: nichts gewählt (Liste zeigt je Spieler den Wert seiner Karte, sonst den besten Platz), Spieler gewählt (jeder Platz zeigt Stärke und Ausdauer für ihn), Platz gewählt (Titelzeile oder leerer Platz; Liste zeigt alle für diesen Platz). Ein Klick auf einen Spieler setzt nie; gesetzt wird nur über „Hier einsetzen“, „Einsetzen“, leeren Platz bei gewähltem Spieler oder Ziehen (`lib/lineups/einsatzliste-auswahl.ts`). Werte sieht man auch dort, wo gerade nicht eingesetzt werden darf (Kapitän der anderen Disziplin).
- **Keine Spalte „Karte“ im Kader** (Chris, 22.12.: „die brauchen wir da gar nicht“). Rechts steht statt der Zahlen-Kästchen die Ausdauer-Vorschau (jetzt, nach diesem Einsatz, nächste zwei Spieltage mit Verletzungsrisiko; `baueErschoepfungsAusblick`); die Aufschlüsselung steht auf der Platzkarte. Ohne Auswahl stehen dort die fünf auffälligsten im Team (Verletzungsrisiko, dann Erschöpfung nach dem Spieltag), klickbar. In der Kaderliste gehören Stärke, Widerstand, Ausdauer und echte Stärke immer zum selben Platz.
- **Kader:** keine Spalte „Einsatz heute“ (Marke am Bild genügt); Ansichten in der Reihenfolge Aufstellen, Beide Disziplinen, Zustand. Die Farbe der Stärke folgt der Liga-Regel (16.12.), nie dem Rang im eigenen Kader.
- **Farben und Formkarten** (Chris, 21.12. 18:34): Disziplin-Kachel und Platzkarten in der Disziplinfarbe, die 20 Disziplin-Zeichen oben; Formkarten nach Farbe sortiert Power, Speed, Mental, Social, bei Pluskarten die Disziplinfarbe zuerst, bei Minuskarten ganz hinten.

## Kaderkarte, Achsenwerte, Hover (Chris, 21.12.)

- **POW/SPE/MEN/SOC:** siehe „Bereichswerte POW, SPE, MEN, SOC eines Spielers“ weiter unten (die Fassung „Schnitt der drei Attribute“ vom 21.12. ist zurückgenommen).
- **Kaderkarte ohne CA/PO-Sterne.** Auswahlliste „Sortieren“ dunkel mit heller Schrift (`color-scheme: dark`).
- **Hover kurz und tabellarisch:** Zeile je Wert, höchstens eine Zeile Regel (`Tipp` mit `tabelle` in `TrainingModern.tsx`); keine Absatz-Hover.
- **CSS-Klassen allgemein benannter Seiten immer unter der Seitenwurzel** (`.oly-vst …`); ein loses `.bank img` verkleinerte im Produktionsbau die Porträts der Depth-Chart-Bank (Wächter `tests/achsen-schnitt.test.ts`).

## Zeile wählt aus, nur der Name öffnet das Profil (Chris, 24.12.)

„wenn ich in die zeile klicke bitte zeile auswählen nur auf dem namen soll sich das profil öffnen! -> das ist auch sowas was überall gelten soll“

- Ein Klick irgendwo in eine Spielerzeile wählt nur aus (rechte Spalte, Hervorhebung), auch ein zweiter. Das Profil öffnet nur der Klick auf den Namen. Bild, Werte und Note in der Zeile öffnen nichts.
- Stern und Knöpfe in der Zeile behalten ihre Funktion und wählen nicht mit aus. Enter wählt aus.
- Umgesetzt: Draft-Brett (Freie Spieler, Wunschliste, Alle Picks, Am-Zug-Karten) und Scout-Mappe (`app/foundation/shared/klickregel.ts`). Andere Spielertabellen beim nächsten Anfassen angleichen.

## Tastatursteuerung (Chris, 21.12.)

„Tastatursteuerung überall: Pfeiltasten bewegen die Auswahl in Listen, Tab springt durch die sichtbaren Fenster einer Seite."

- Ein Baustein, keine Kopien je Seite: `lib/foundation/use-tastatur-steuerung.ts` (einmal in der Foundation-Schale). Eine neue Liste markiert nur ihr Fenster: `{...tastenListe(zeilenSelektor, { haupt: true })}`, Seitenspalte `{...tastenBereich()}`, Reiter `{...tastenReiter()}` (`lib/foundation/tastatur-fenster.ts`).
- ↑/↓ wirkt wie ein Klick auf die Zeile, Enter wie ein Klick auf den Namen (`NamenLink`). Die gewählte Zeile trägt `aria-selected`, `aria-current` oder `is-gewaehlt`.
- Eingabefelder, Auswahllisten und offene Dialoge behalten ihre Tasten. Leertaste („Weiter") und Esc bleiben, wie sie sind. Arena und Einsatzliste markieren keine Fenster.

## Ränge-Seite: Spaltenfolge nach Spielerzahl (Chris, 22.12.)

„bitte in der reihenfolge der spieleranzahl beider diszis innerhalb der kategorie sortieren also TDM wäre 1. mit 11 spielern“

- Die Bereiche bleiben in der Folge Power, Speed, Mental, Social. Innerhalb eines Bereichs steht die Disziplin mit den meisten Spielern der ganzen Saison (beide Vorkommen addiert) vorn; bei Gleichstand gilt die Katalogfolge.
- Modell: `lib/foundation/ranks-modern.ts` (`buildSeasonDisciplinePlayerCountsMap`). Der Spaltenkopf nennt die Zahlen im Tooltip („5 + 6 = 11 Spieler“).


## Flacher Seitenkopf und Seitenhöhe (22.12., Office-Mockup freigegeben)

- **Ein Kopf für alle Seiten** (`FoundationShell`): Titel, Reiter, die vier Teamwerte schmal (`fb-kz--kopf`), Spieltag, Suche, Weiter. Kein grauer Kasten um die Seite.
- **Feste Seitenhöhe nur über die gemessene Variable:** `height: max(Npx, var(--fb-seiten-h, …))`. Keine eigenen Abzüge für Kopfzeile oder Balken (Wächter `tests/seitenhoehe-unter-dem-kopf.test.ts`).

## Fremde Kader: Bilder zuerst, OVR nur ligaweit (Chris, 23.12.)

„beim Überblick, da fehlt mir ehrlicherweise so die Connection zu den Spielern. Da würde ich eher erwarten, dass in der Mitte zumindest es umschaltbar ist, wie es bei uns auch ist, dass da die Profilbilder von den Spielern stehen und dass man das umschalten kann in die Tabelle. Aber standardmäßig will ich erst die Bilder sehen. Und wir hatten uns ja darauf geeinigt, dass wir nur noch ligaweit die Relevanz zeigen. … bei sowas wie Overall Liga dann nur Liga zeigen mit der entsprechenden Farbe und nicht auch noch Welt irgendwie daneben.“

- Teamprofil fremder Teams, Überblick: Porträtkarten sind Standard, Umschalter „Bilder / Tabelle“, die Wahl bleibt je Browser gemerkt. Karte = dieselbe Hülle wie Team › Kader (`KaderKartenHuelle`), alle Karten ohne Scrollen (`ueberblickKartenRaster`).
- Mit Ligatrennung steht nur der OVR Liga in Ligafarbe, nie ein Weltwert daneben („W 98“) und keiner im Hover.

## Bereichswerte POW, SPE, MEN, SOC eines Spielers (Chris, 25.12.)

„hier waren übrigens nicht die AVGs der attribute sondern die der diszis das hast du falsch gefixt wir haben hier den schnitt der jeweils 5 diszis“

- Der Bereichswert ist der **Schnitt der jeweils fünf Disziplinen** des Bereichs (`coreStats`, gelesen über `achsenWert` in `lib/foundation/achsen-schnitt.ts`). Nicht der Schnitt der drei Attribute und nicht auf die Stärke-Skala umgerechnet: die Disziplinwerte sind schon Eignungen von 1 bis 100.
- Gilt auf Kaderkarte, Profil, Listen, Markt, Draft, Scouting, Rängen, Verhandlung und Arena; Fremde im Nebel zeigen die Spanne um genau diese Zahl (`sicht.achsen`). Scouting-Aufträge „POW ab X“ und KI rechnen mit derselben Zahl.
- Auch der Kopf über den Attributen im Profil-Kasten „Attribute“ zeigt den Disziplin-Schnitt (Entscheidung des Koordinators, 25.12., zurückdrehbar; löst „Kopf = Mittel der drei Attribute“ vom 20.12. ab); der Hover sagt das. Aus Attributen gerechnet bleiben nur „Potenzial“ und die Entwicklungstabelle, auf der Skala der Stärke (`bereichSkalaFuer`, `attributAchsen`).

**Farbe (Chris, 25.12.):** „Weil jetzt auf die ganze Welt gesehen ist ein 55er Wert vielleicht ja nicht relevant, aber jetzt zum Start in unserer Liga könnte das ja schon zu den besseren Spielern gehören. Ich würde es aufs Relative ändern.“ Die FARBE vergleicht mit der Liga (beste sechs je Kader, `bereichLigaFelder` / `bereichLigaGrenzen` in `lib/foundation/bereich-relativ.ts`): auf Markt, Draft, Scouting, Listen die Liga des Betrachters, im Profil und auf der Teamseite die dort gezeigte Liga. Solange die Kader fast leer sind (Draft-Beginn), gilt der bisherige Maßstab. Hover: „Farbe: Vergleich mit deiner Liga“.


## Best-of in jeder Disziplin (Chris, 30.12.)

Wörtlich: „eher 1-2 minuten bei allen diszis“ (ersetzt 2 bis 3 Minuten vom 29.12.). Kurze Formate, etwa ein Shootout, dürfen ganz laufen, „Ganzes Spiel“ bleibt wählbar. Nach jedem Schnitt müssen Zeit, Führung und Abstand klar sein; lieber weniger Szenen, die man versteht, als viele kurze. Baustein: `arena-engine/71-09-kern-bestof.js` (Anschluss: `docs/design/best-of-alle-30-12.md`).

## Sprung-Karte: ein Klick landet an der passenden Stelle (Chris, 02.01.)

Chris zum Konzept Spielfluss: „Ja, so bauen“, mit dem Wunsch, dass ein Klick auf Spielerpunkte, eine Disziplin oder den Marktwert genau die passende Stelle öffnet. Ein Baustein: Ziel und `springe` in `lib/foundation/sprung.ts`, Klickfläche per `sprungEigenschaften` (`components/foundation/broadcast/ProfilLinks.tsx`), gehört wird nur in der Spielhülle. Der Scouting-Nebel gilt am Ziel wie dort ohnehin; ein Sprung zeigt nie mehr.

## „Zurück“ (Menü-Konzept 2.1.)
Reiter, Filter, Liga und Sortierung einer Seite stehen in `useSeitenStand` statt `useState`, sonst sind sie nach „Zurück“ weg. Zurück-Knöpfe beschriftet `zurueckText()` (`lib/foundation/zurueck-ziel.ts`), was gerade zu sehen ist meldet die Seite mit `useSeitenName`. Nie `history.length` fragen (zählt Seiten vor dem Spiel), sondern `canFoundationNavigateBack()`.
