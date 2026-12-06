# Gezeigt = gebucht auch im Replay (06.12.)

Auftrag der Projektleitung, Branch `claude/replay-gebucht-06-12`. Backlog-Zeile „Gezeigt = gebucht im echten Spielstand prüfen“.

## 1. Befund

Diagnose am echten Spielstand (06.12., Node-Motor): Die Buchung selbst ist stimmig. Im vorgesehenen Ablauf (Arena vor bzw. nach
dem D1-Commit, D2 danach) zeigt die Arena das gebuchte Spiel. Eine bereits gebuchte Seite lässt sich aber erneut abspielen, und
dann baute der Host die Motor-Nutzlast aus dem **heutigen** Spielstand: Training je Spieltag hebt Attribute (gebucht mit dem
D2-Commit), neue Verletzungen kosten 50 %, Aufstellungsentwürfe werden aufgelöst. Gemessen kippten danach Sieger in
Breaking/I-Spy/Climbing, nach dem Spieltagswechsel waren alle 32 Spiele anders. Die Endtafel zeigte trotzdem das gebuchte E1
aus dem Snapshot (`ArenaHudErlebnis.tsx`, `kontext.paarungen`), das Spiel ein anderes Ergebnis (Fall: Hockey 0:0 im Replay,
gebucht 2:4).

## 2. Lösung

**Beim Buchen werden die Team-Eingaben des gebuchten Laufs abgelegt, und ein Replay der gebuchten Seite speist den Motor damit.**

- **Was abgelegt wird** (`lib/foundation/battle-arena/arena-replay-umschlag.ts`, Typ `ArenaReplayDisziplin`): je motor-gebuchter
  Disziplin und je Team `kader` (= `buildArenaTeam` mit dem Verletzungsstand des Spieltags), `aufstellung`
  (= `buildArenaAufstellung` des Spieltags) und, nur mit Vorlagen-Flagge, `strategie`. Dazu Disziplin, Seite, Eingabe-Hash,
  Zeitpunkt und die Spielgruppen (Fixture-Paar bzw. Pod). Das sind genau die Teile des Eingabe-Hashes
  (`lib/battle/arena-eingabe-hash.ts`), die sich nach der Buchung noch bewegen können.
- **Was bewusst nicht mitreist:** Saat, Kulisse, Format/Regel-Stempel, Mutatoren, Pod-Zusammensetzung, k und der Motor-Datei-Hash.
  Sie hängen an Spielstand-IDs und Regel-Stempeln, die für einen gebuchten Spieltag stehen bleiben („gebuchte Spieltage behalten
  ihr Format“), und der Host rechnet sie mit denselben Funktionen wie die Buchung.
- **Wann und von wem** (`lib/foundation/battle-arena/arena-replay-ablage.ts`, `baueArenaReplayAblage`): im Apply
  (`legacy-matchday-result-apply-service.ts`), für die Seiten, die dieser Commit neu schreibt, auf dem Stand **vor** dem Apply.
  Zwei Sicherungen: nur Disziplinen mit `arenaVorlauf.disziplinen[d].status === "arena"`, und der Eingabe-Hash wird auf diesem
  Stand neu gerechnet (`berechneAktuellenArenaEingabeHash`, aus `findeArenaEingabeHashDivergenz` herausgezogen) und muss dem des
  Vorlaufs gleichen. Weicht er ab, wird nichts abgelegt. Der Stempel `markMatchdayResolveSnapshotAsBooked` hängt die Ablage an
  den gebuchten Snapshot-Datensatz (`MatchdayResolveSnapshotRecord.arenaReplay`); Einträge bereits gebuchter Seiten (D1 beim
  D2-Commit) bleiben, ein Re-Apply ersetzt die Einträge seiner Seiten. Ein Fehler beim Bauen der Ablage lässt die Buchung nie
  scheitern (nur Log).
- **Lesen** (Arena-Basis-Route, nur lesend): `GET /api/matchday/arena-base?...&replayDisciplineId=<d>` gibt über
  `leseArenaReplayAntwort` nur die Gruppe des anfragenden Teams zurück (`status: "da"` mit Kadern) oder `status: "fehlt"`.
  Kein neuer Schreibweg, keine neue Route; der einzige Schreibweg ist der vorhandene, autorisierte Buchungsweg.
- **Arena** (`DisciplineStageArena.tsx`): ist die gezeigte Seite gebucht (`bereitsGewertet`), holt sie die Ablage und reicht sie
  als `spieltag.gebucht` an den Host. Solange sie lädt (`laedt`), hängt der Host keinen Motor ein (sonst liefe kurz das Spiel von
  heute).
- **Host** (`FoundationBattleArenaHost.tsx`, reine Funktion `wendeArenaReplayAn` in `arena-replay-nutzlast.ts`): überlagert für
  die gebuchte Disziplin Heim-/Gast-Kader, Aufstellung und Strategie (Duell) bzw. Pod-Kader und Pod-Aufstellungen (Mini-DM,
  Battlefield, Bahn-Pod), nur wenn die Ablage alle Teams des Spiels deckt — nie halb gebucht, halb heute. Die Verletzt-Marke kommt
  dann ebenfalls aus der Ablage.
- **Runner** (`bereiteFixturesVor`, `bereiteMiniDmPodsVor`, `bereiteBahnPodsVor`, `bereiteBattlefieldPodsVor`): neue Option
  `gebucht` mit denselben Zugriffsfunktionen. Kein Buchungslauf setzt sie (ohne Option byte-gleich wie vorher); sie dient dem
  Wächter-Test und Nachrechnungen.
- **Endtafel** (`ArenaHudErlebnis.tsx`, Prop `wiedergabe`): der Host merkt sich je Instanz, womit sie gebaut wurde.
  `null` = Live-Lauf (ist die Buchung), `"gebucht"` = Replay mit Ablage (Untertitel „Endstand · gebuchtes Spiel“, gebuchtes E1
  und gebuchte PP wie bisher), `"heute"` = Replay einer gebuchten Seite ohne Ablage: das gebuchte E1 und die gebuchten PP stehen
  **nicht** mehr neben dem anderen Spiel; stattdessen Untertitel „Wiederholung · heutiger Spielstand“ und im Maß-Band
  „Wiederholung auf dem heutigen Spielstand – gebucht war X : Y“ (Farbe `--acht`, Tooltip mit Begründung).

## 3. Speicher

Die Ablage liegt im Spielstand-Blob am Snapshot-Datensatz (`seasonState.matchdayResolveSnapshots`), nicht in einer eigenen Tabelle.
Der Grund: der Datensatz hält ohnehin nur den **aktuellen** Spieltag (`writeMatchdayResolveSnapshot` ersetzt ihn), und die Arena
zeigt nur den aktuellen Spieltag. Die Ablage wächst deshalb über die Saison **nicht** an; sie wird mit dem Snapshot des nächsten
Spieltags ersetzt. Die kompakte Initial-Payload streift `matchdayResolveSnapshots` ohnehin (`foundation-initial-compact-state.ts`),
der Browser bekommt nur die Gruppe seines Spiels über die Route.

Sparsam: abgelegt werden nur Spielgruppen mit einem menschlich geführten Team (`getManualControlTeamIds`). Die Spieltags-Arena zeigt
immer das Spiel des aktiven Managers.

Gemessen am Live-Abbild (06.12., `new-game-1795114260527-nzr0z9`, ein Mensch-Team D-P, alle 40 Seiten der Saison 2 durchgerechnet):

| | je Seite | gz (live-save-Spiegel) |
|---|---:|---:|
| Duell, ein Mensch (2 Teams) | 16–19 KB (Mittel 19 KB) | ~5 KB |
| Pod, ein Mensch (4 Teams) | ~35 KB | ~10 KB |
| alle 32 Teams (nur zum Vergleich, nicht gebaut) | 243–270 KB | ~58 KB |
| echter Buchungslauf auf der Kopie (Spieltag 2, Gewichtheben + Speed-Schach) | 17,4 KB je Seite | |

Je Spieltag höchstens zwei Seiten, also heute ~35–40 KB im Spielstand (Spielstand `seasonState` 14,7 MB, bestehender
Snapshot-Datensatz 0,95 MB). Mit drei Menschen in Pods höchstens etwa 3 × 35 = 105 KB je Seite, ~210 KB je Spieltag.
**Zuwachs je Saison: 0** (konstant ein Spieltag). Würde man jede Seite der Saison behalten, wären es 40 × 19 KB ≈ 0,8 MB je Saison
(ein Mensch); das ist bewusst nicht gebaut.

## 4. Was nicht abgedeckt ist

- **Alte Buchungen** (vor diesem Stand) haben keine Ablage: Replay wie bisher auf dem heutigen Stand, Endtafel mit Hinweis.
- **Spiele ohne Mensch** und Seiten, deren Hash beim Buchen nicht passte: ebenfalls Hinweis statt gebuchter Zahl.
- **Nach dem Spieltagswechsel** zeigt die Arena den neuen Spieltag; der alte lässt sich in der App nicht mehr aufrufen. Sein
  Snapshot samt Ablage bleibt stehen, bis der Snapshot des neuen Spieltags geschrieben wird.

## 5. Prüfung

- **Wächter** `tests/arena-replay-gebucht.test.ts` (3 Tests, ~27 s):
  1. echter Buchungsweg (Apply D1, dann D2, In-Memory-Spielstand): D1 legt ab (Kader = Buchungsstand, nur die Gruppe mit dem
     Mensch-Team), D2 ohne Vorlauf legt nichts ab, D1 bleibt beim D2-Commit stehen; nach „Training + Verletzung“ liefert die
     Lese-Funktion weiter die Buchung (`da`), D2 und alte Buchungen `fehlt`.
  2. ohne Vorlauf, nur KI-Teams oder falscher Hash: keine Ablage; Re-Apply ersetzt die Ablage seiner Seite.
  3. Node-Motor: **Hockey (Feldspiel), Showcase (Bühne), Battlefield (Pod)** — Buchung, dann Spielstand verändern (Attribute +9
     für ein Team, je Team ein Spieler heute verletzt), dann Replay: mit Ablage `toEqual` Buchung, ohne Ablage anders; die
     Host-Überlagerung liefert dieselben Kader/Aufstellung wie der gebuchte Runner-Lauf; eine Ablage einer fremden Gruppe deckt
     den Pod nicht (keine Teilüberlagerung).
- **Live-Abbild-Kopie**, echter Buchungslauf (`runLocalMatchdayAutoRun`, Quick-Sim, Spieltag 2): Ablage für Gewichtheben und
  Speed-Schach (D-P gegen T-T). Replay mit Ablage: Gewichtheben 3 : 2 (gebucht 3 : 2), Speed-Schach 2,5 : 0,5 (gebucht 2,5 : 0,5).
- **Wertungs-Fingerabdruck** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`:
  „Fingerabdruck gleich Soll (GESAMT d5b9466877ec)“. Die Engine ist nicht angefasst.
- Typen (`tsc -p tsconfig.check.json`) grün; betroffene Suiten grün (Apply, Snapshot, Arena-Fluss, Eingabe-Hash stabil/instabil,
  beide Buchungswege, HUD, Motor-Neuaufbau, Quick-Sim-Vorlauf u. a., 145 Tests). Der Quelltext-Vertrag in
  `tests/arena-hud-erlebnis.test.ts` trägt jetzt die Bedingung `wiedergabe !== "heute"`.

## 6. App-Bilder (1920×1080, Produktions-Build auf einer Kopie des Live-Abbilds)

- `replay-gebucht-06-12/gebucht-d1-2-endtafel-1920x1080.jpg`: Spieltag 2 lokal gebucht (mit Ablage), D2 gebucht (Training
  gebucht), dann Gewichtheben (D1) erneut abgespielt. Endtafel „Endstand · gebuchtes Spiel“, 3 : 2, E1 4 : 2 = Buchung
  („Gewertet: Sieg gegen Terrible Teachers 3 : 2 · Solo-Duelle → 4 : 2“). Route: `status: "da"`, Teams D-P, T-T.
- `replay-gebucht-06-12/heute-d1-2-endtafel-1920x1080.jpg`: Spieltag 1 der Live-Saison (gebucht vor diesem Stand, ohne Ablage),
  Anzeige-Zeiger auf der Kopie zurück auf Spieltag 1 gestellt (Replay nach dem Spieltagswechsel). Das Spiel endet heute 92 : 63
  (E1 9 : 6), gebucht war 55 : 91 → 3 : 10 aus Sicht D-P; die Endtafel sagt „Wiederholung auf dem heutigen Spielstand – gebucht war
  10 : 3“ (Heim-Sicht) statt das gebuchte E1 neben das andere Spiel zu stellen. Kein Seitenscroll (1920 × 1080).

Nebenbefund (Backlog): in der Gewichtheben-Aufnahme zeigt die Duell-Leiste des HUD andere Paarungen als der Motor
(Leiste „Amarie – Executioner“, Motor „Amarie – Ivera“) und damit 4 : 1 statt 3 : 2 gewonnene Duelle; Ergebniszahl, Banner und
Buchung sagen 3 : 2.
