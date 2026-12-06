# Arbeitsweise: Modelle, Mehrspieler, PRs, CI-Weiche

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei jedem Auftrag mit Mehrspieler-Bezug, vor dem Mergen oder wenn ein CI-Job angelegt wird.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

## Rollenverteilung der Modelle: Opus führt, Sonnet baut, Fable berät

Chris am 17.11., wörtlich: „du bist nun der Projektmanager und managed das. Für so Design-Fragen gerne
Fable als teuren externen Berater sehen, für günstiges Building nutzt du Sonnet. und du selber managed
das, kümmerst dich um Rückfragen etc. solange du das Ziel kennst, kannst du darauf hin arbeiten, kleine
Fragen selber beantworten, Bugs fixen etc."

- **Hauptsitzung (Opus) = Projektmanagement:** Ziele kennen und darauf hinarbeiten, kleine Fragen selbst
  entscheiden (Empfehlung umsetzen, Entscheidung dokumentieren), Bugs fixen, Agenten beauftragen und
  ihre Ergebnisse prüfen (Fingerabdruck, Tests, Review), committen, PRs bis grün führen und mergen. Nur
  echte Grundsatzfragen gehen an Chris.
- **Sonnet = Bauen:** Umsetzung nach fertigem Entwurf, Konfiguration, Doku, Tests, Screenshots,
  mechanische Merges. Standard für Bau-Agenten.
- **Fable = teurer externer Berater:** Design-/UX-Entwürfe, Mockups, Konzepte, Asset-Bestellungen
  (Kulissen/Requisiten/VFX). Nicht für das Ausbauen fertiger Entwürfe.
- **Opus als Agent** nur, wo es das Risiko rechtfertigt: unabhängige Reviews von Wertungsänderungen
  und heikle Eingriffe in die Arena-Engine.

Priorität laut Chris (17.11.): Assets und HUD/UI zuerst, neue Posen/Animationen später. Seine Idee dazu:
Modelle/Animationen später nur für die tatsächlich gepickten Spieler erzeugen, wenn wirklich gespielt
wird, damit sich die Kosten verteilen. Günstige Kombinationen vorhandener Animationen sind ausdrücklich
erwünscht; neue Animationen bleiben ohne Einzelfreigabe gesperrt.

## Parallel arbeiten: Agenten hier, Cloud-Sitzungen für Messlast (Chris, 06.12.)

Chris am 06.12., wörtlich: „Mach das, was effizienter ist. Wir müssen lernen, effizient zu arbeiten und trotzdem
voranzukommen.“ Bedingung: „Ich will nur, dass du das steuerst und am Ende auch weißt, was passiert ist und mir das wieder
zusammenführen kannst.“

- **Disziplinen parallel:** Jede Disziplin bekommt einen eigenen Auftrag und Branch und fasst nur ihre Module unter
  `arena-engine/` an (Leseliste: `node scripts/engine-zusammensetzen.mjs --liste <disziplin>`, Block EIGEN; seit 06.12.
  hat jede Disziplin eigene Module, auch für ihren Eintrag in `FELDSPIEL_ART`/`BUEHNE_ART`/`BAHN_ART`). Konflikte im Monolithen und in `wertung-fingerabdruck-soll.json` werden per Skript gelöst (neu
  zusammensetzen, `--soll-schreiben` nach dem Merge), nie von Hand.
- **Wohin:** Der Rechner der Hauptsitzung hat 4 Kerne. Bis etwa vier Agenten laufen hier im Chat. Weitere messintensive
  Aufträge (rho/Pp, eine Pp-Messung belegt einen Kern ~50 min) laufen als eigene Cloud-Sitzung (`create_session`, Tag
  `olympiade`), sonst warten sie in der Schlange.
- **Steuerung bleibt in der Hauptsitzung:** Jeder Auftrag steht mit Sitzung, Branch und Stand in
  `docs/design/laufende-auftraege.md`. Aufträge legen keine PR an und pushen nicht auf `main`; die Hauptsitzung prüft
  Ergebnis, Fingerabdruck und Bilder, legt die PR an und merged. Cloud-Sitzungen melden sich nicht von selbst: die
  Hauptsitzung schaut per Check-in nach.

## Mehrspieler ist Pflicht (Chris, 18.11.)

Wörtlich: „wichtig ist auch, dass ALL das weiterhin im Multiplayer möglich ist, wenn ich Franky als Spieler noch
hinzufüge und ggf. Ramona auch mal mitmachen möchte.“ Es spielen bis zu **drei Menschen**: Chris, Franky, Ramona (eigener
Login, Besitzer `ramona_local`). **Jede neue Seite und jede neue Mechanik** muss deshalb:

- **mit mehreren menschlichen Managern funktionieren:** das aktive Team kommt aus `activeManagerTeamId`, Besitz aus
  `ownerId` (`canOwnerManageTeam`), nie hart „Chris“, `user_local`, „das erste menschliche Team“ oder `teams[0]`;
  Online-Abfragen über `isOnlineSaveMode()`, nicht `=== "online_4v4"`. Jeder Schreibweg läuft durch
  `authorizeServerRoomWrite` mit `resolveAuthoritativeWriteOwnerId` und liest frisch vom Server.
- **je Team bzw. je Manager getrennte Zustände haben:** Merkliste, Scouting, Fog of War, Vorstands-Freigabe,
  Trainingsplan, Formkarten-Plan. Chris sieht in Taktgeber, Inbox und Startseite nur seine Teams; Vorfälle in fremden
  Teams halten seine Leertaste nicht an.
- **delegierbar sein:** je Bereich (Einsatzliste/Formkarten, Draft, Käufe/Verkäufe/Verträge, Training, Gebäude,
  Sponsor) kann ein Mensch selbst entscheiden oder an die KI geben (`TeamControlSettings.delegation`,
  `isBereichDelegiert` in `lib/foundation/team-delegation.ts`). Drei Stufen: **Voll selbst** (Chris, Franky),
  **Halbautomatik** (Ramona: KI stellt auf und trainiert, Käufe/Verkäufe macht sie selbst), **Voll KI**. Die delegierte
  KI nutzt dieselben Regeln und Funktionen wie für KI-Teams, **füllt nur, was der Mensch nicht selbst gesetzt hat**
  („Mensch überschreibt, KI respektiert das“) und hält die Vorstands-Freigabe ein. Ein Spieltag wartet nie auf einen
  abwesenden Menschen, dessen Bereich delegiert ist.

Konzept, Lückenliste und offene Fragen: `docs/design/mehrspieler-delegation-18-11.md`. Ramonas Passwort steht nur auf
dem Server (`OLY_USER_RAMONA_PASSWORD` in `deploy/hetzner/.env`), nie im Repo.

## PRs mergen — Agenten dürfen das jetzt selbst

Chris am 10.11., wörtlich, nachdem ich noch dachte das Mergen bliebe sein Schritt: „ne das ist
nicht mein schritt, du lässt doch eh CI laufen etc. wenn sachen fertig sind und ready sollst du
auto mergen!" Das kehrt die bis dahin gelebte Praxis um — Draft-PR erstellen und auf Chris'
eigenen Merge warten.

**Ab jetzt gilt:** sobald eine PR grün ist (CI durchgelaufen, `mergeable_state: clean`, keine
offenen Findings/Reviews, die eine Entscheidung brauchen), aus dem Draft-Status nehmen und selbst
mergen — nicht mehr auf Chris warten. Das löst automatisch `auto-deploy.sh` auf dem Server aus
(s. unten), der neue Commits auf `main` baut und ausrollt — das ist beabsichtigt, kein Nebeneffekt
zum Vermeiden.

## CI-Weiche für Moosgrab / Kartenschmiede

Chris am 18.10.: Moosgrab soll nicht jedes Mal die Oly-CI fahren. Ein Push oder PR, der **nur**
Kartenschmiede-Dateien ändert (`apps/kartenschmiede/`, `lib/kartenschmiede/`,
`tests/kartenschmiede*.test.ts`, `scripts/kartenschmiede-*`, `docs/design/moosgrab-*.md`), fährt
statt Build, Browser-Smokes, voller Suite, Persistenz-Suiten und Rangtreue-Schranke nur den Job
`kartenschmiede` (Vitest, eslint, Typen der Kartenschmiede, Seitenbau). Die Liste steht in
`scripts/ci-nur-kartenschmiede.sh`; liegt auch nur eine Datei außerhalb (auch die Routen unter
`app/`), läuft die volle CI. Website und Deploy bleiben unverändert: der Server baut jeden neuen
`main`-Commit wie bisher.

**LEC-Cockpit (apps/LEC, docs/enterich-cards) hängt an derselben Weiche** (Chris, 11.11.): ein Push, der nur dort etwas ändert, fährt
statt der Oly-CI nur den Job `lec` (Prisma, Typen, Vitest). Berührt ein Push `apps/LEC`, läuft `lec` immer mit, auch neben der
Oly-CI. `scripts/ci-beruehrt.sh` sagt, welches Nebenprojekt angefasst wurde.

**Jeder neue CI-Job braucht die Weiche** (`needs: weiche` und `if: ${{ !cancelled() && needs.weiche.outputs.nur_kartenschmiede != 'true' }}`).
Sonst läuft er bei jedem Moosgrab-PR mit; `tests/kartenschmiede.test.ts` („CI-Weiche“) wird dann rot.
