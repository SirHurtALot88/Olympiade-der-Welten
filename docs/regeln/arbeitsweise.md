# Arbeitsweise: Modelle, Mehrspieler, PRs, CI-Weiche

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei jedem Auftrag mit Mehrspieler-Bezug, vor dem Mergen oder wenn ein CI-Job angelegt wird.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

## Rollenverteilung der Modelle: Opus führt und entwirft, Sonnet baut

**Stand 24.12.** Chris, wörtlich: „ok dann nur noch opus nutzen für den moment bis n neues fable modell koommt“.
Fable wird nicht mehr eingesetzt, bis ein neues Fable-Modell da ist. Design, Mockups, Konzepte und
Asset-Bestellungen macht Opus. Zur Arbeitsphase: „ja wir bringen das zu ende und dann ist nur noch
balancing und bugfixes wenn ich dir was sage“ (Chris, 24.12.).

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
- **Entwerfen = Opus** (seit 24.12., vorher Fable): Design-/UX-Entwürfe, Mockups, Konzepte,
  Asset-Bestellungen (Kulissen/Requisiten/VFX). Das Ausbauen fertiger Entwürfe macht Sonnet.
- **Opus als Agent** nur für Konzepte und Mockups sowie dort, wo es das Risiko rechtfertigt:
  unabhängige Reviews von Wertungsänderungen und heikle Eingriffe in die Arena-Engine.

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
- **Neue Features gleich mitregeln (Chris, 31.12.):** „Wichtig ist natürlich auch bei der Halbautomatik, dass die neuen
  Features auch geregelt werden. […] automatisch geregelt werden durch die KI oder durch den eigenen GM quasi.“ Jede neue
  Entscheidung braucht einen Bereich in `DELEGATION_BEREICHE`; die KI nutzt die Entscheidung der KI-Klubs, und was sie
  getan hat, steht als Information im Postfach (`lib/foundation/gm-bericht.ts`). Stand 31.12.: Ansage hängt an „Kabine,
  Presse und Briefe“, Reparaturen an Gebäude (nur im Verwaltungsfenster), Auflösungs-Wünsche und Saison-Kredit an
  Käufe/Verkäufe/Verträge. Offen: Leih-Kaufoption (KI-Klubs ziehen sie auch nicht).
- **Abgegebene Transfers heißen voller Markt (Chris, 01.01.):** „wenn es mein team ist was ich abgebe sollen sie das ja trotzdem
  machen sie sind ja dann verantwortlich für transfers usw“. Wer den Bereich `transfers` abgibt, bietet, listet, merkt vor und hat
  dieselben Geldbremsen wie ein KI-Klub. Neue Marktfunktionen fragen `fuehrtKiTransfers` (`lib/ai/ki-delegierte-transfers.ts`);
  `istReinerKiKlub` nur, wo wirklich „kein Mensch“ gemeint ist (Meldungen, Bremsen gegen Ausnutzen, andere Bereiche). Ausgenommen
  bleiben Leihen und Klub-Gespräche.

Konzept, Lückenliste und offene Fragen: `docs/design/mehrspieler-delegation-18-11.md`. Ramonas Passwort steht nur auf
dem Server (`OLY_USER_RAMONA_PASSWORD` in `deploy/hetzner/.env`), nie im Repo.

## Bibel aktuell halten (30.12.)

Jeder PR, der eine Spielregel neu einführt oder ändert, ändert im selben PR den passenden Abschnitt in `docs/design/spiel-bibel.md`: was gilt, warum, welche Zahl, ob nur in neuen Spielen. Altes wird ersetzt, nicht danebengestellt. Was noch nicht auf `main` ist, steht dort als „im Bau“.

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

**Vorerst nur Squash (29.12.):** kein Merge-Commit nach `main`, bis der Server den `--first-parent`-Fix hat
(`server-betrieb.md`, „Deploy“).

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

## Regel-Wächter (12.12.)

Anlass: Am 07.12. liefen bis zu 18 Agenten gleichzeitig, viele davon Opus, obwohl Umsetzung immer Sonnet macht. Speicher und Kontingent waren nach zwei Tagen weg.

**Regeln (Chris, 08.12.), wörtlich übernommen:**
1. Höchstens 5 Agenten gleichzeitig. Chris: „So ein paar ist okay, aber mehr als 5 sollten das vielleicht nicht sein.“
2. Umsetzung immer Sonnet. Opus nur für unabhängige Reviews, Wertungsänderungen und heikle Arena-Engine-Eingriffe. Konzepte und Mockups macht Opus (seit 24.12., vorher Fable). Chris: „die ganzen Umsetzungen sollte doch eigentlich immer Sonnet machen und die Anweisung hast du auch schon sehr lange.“
3. Simulationen und Messläufe deutlich kürzer.
4. Warnung ab 15 % bzw. 20 % Tagesverbrauch (keine harte Sperre).
5. Verstöße gehen sofort an den PM, damit er eingreift.

Ergänzend: ein Agent je Bereich; Kontaktbogen vor „fertig“; `tsc` und volle Tests nur in der CI; kleine PRs; fertige Agenten stoppen; **Konzepte zuerst, Balancing einmal am Ende** (Chris, 09.12.).

**Was der Wächter prüft** (deterministisch, ohne LLM; Logik in `.claude/hooks/waechter-kern.mjs`, Test `tests/agent-waechter.test.ts`):
- `PreToolUse` auf `Agent|Task` (`.claude/hooks/agent-waechter.mjs`) verweigert den Start, wenn (a) in derselben Sitzung schon 5 Agenten aktiv sind (Start ohne Ende; Einträge ohne Ende älter als 6 h oder aus einer erkennbar nicht mehr laufenden Sitzung gelten als verwaist und zählen nicht), (b) `model` opus oder fable ist und im Prompt keine Zeile `Modell-Grund: …` steht, (c) `model` fable ist oder **Beschreibung und Abschnitt „## Aufgabe“** des Prompts nach Konzept, Mockup oder Disziplin-Design klingen (ganze Wörter; eingebettete Steckbriefe und Regelvorlagen vor der Aufgabe, „Konzeptwörter“ oder „Mockup-Abgleich“ zählen nicht; ohne Aufgaben-Abschnitt gelten die ersten 600 Zeichen) und der Prompt `docs/design/spiel-bibel.md` nicht nennt (Ausnahme: „Bugfix“ oder „Fix:“ in der Beschreibung). Ohne `model` wird nichts blockiert, nur „Sonnet empfohlen“ als Hinweis ausgegeben.
- Optional im Prompt: Zeile `Bereich: …` (sonst zählt das erste Wort der Beschreibung als Bereich).
- **Ende und Tokens** (`.claude/hooks/pm-hook.mjs ende`, Hintergrund-Agenten brauchen beides): `PostToolUse(Agent|Task)` meldet bei `run_in_background` nur den **Start** (`isAsync`, `agentId`, `outputFile`) und legt die Zuordnung Start-ID <-> Agent-ID samt Ausgabedatei an. Das Ende kommt von `SubagentStop`, zugeordnet **nur** über die Agent-ID (Feld `agent_id`, sonst Dateiname `agent-<id>.jsonl` des Agenten-Transkripts). `SubagentStop` mit anderer Kennung (Hilfsagenten der Sitzung, die nie registriert wurden) beendet nichts; ein Fallback auf „ältesten offenen Start“ gibt es nicht. Meldet `SubagentStop` noch laufende Hintergrundarbeit (`background_tasks` nicht leer), steht nur ein Beleg `stop-offen` im Register.
- **Abgleich über das Transkript** (`abgleichOffene` in `pm-io.mjs`; läuft vor jedem Agentenstart, bei jedem Prompt, nach jedem Ende und bei `pm-status`): Für offene Starts mit bekannter Agent-ID wird die Task-Ausgabedatei bzw. `<sitzung>/subagents/agent-<id>.jsonl` gelesen. Endet sie mit Hand-back (`SubagentHandback`) oder mit Text ohne Werkzeugaufruf und ist 30 s bzw. 90 s unverändert, oder ist sie 60 min unverändert, schreibt der Wächter ein Ende (`quelle: "Abgleich"`, Tokens aus dem Transkript). Das fängt alle Enden, die der Hook nie geliefert hat.
- **Sitzungen:** jeder Start trägt `session_id` (und `transcript_pfad`). Zählung „aktiv“, die 5er-Grenze, Verstoß „agent-zu-lang“ und der Verstoß-Kontext je Prompt gelten **je Sitzung**; Tokens und Tageskontingent zählen alle Sitzungen. **Verwaist** (ohne Ende und älter als 6 h oder Sitzung seit 60 min ohne Schreibzugriff auf ihr Transkript) wird nicht mitgezählt und in `pm-status` getrennt gezeigt; nichts wird still gelöscht.
- Automatische Verstöße: Tageswarnung 15 %/20 % (einmal je Stufe und Tag), Agent über 120 min ohne Ende, Opus/Fable ohne Grund, Messlauf in der Konzeptphase (`PreToolUse` auf Bash: `miss-alle-disziplinen`, `messe-arena-einfluss`, `miss-spieldauer`, `pruefe-rangtreue`, solange `phase` in `.claude/pm/config.json` `"konzept"` ist; meldet nur, blockiert nie).

**`pm-status` benutzen:**
- `node scripts/pm-status.mjs`: standardmäßig die **eigene Sitzung** (`CLAUDE_CODE_SESSION_ID`, bzw. `--sitzung <id>`; `--alle` zeigt alle Sitzungen): aktive Agenten x/5, verwaiste Einträge getrennt, Opus/Fable heute mit Grund, Tokens heute/Woche je Bereich und je Agent, offene Verstöße.
- `--kurz` (eine Zeile, wird beim SessionStart ausgegeben), `--nachtrag <agent-id|beschreibung> <tokens>` (z. B. `120k`), `--verstoss "<text>"`, `--erledigt <id> "<was getan>"`, `--sync`, `--verwerfen-alt` (schließt verwaiste Einträge als beendet ohne Tokens ab, Quelle `verwaist`, über alle Sitzungen; das Register bleibt vollständig).
- Offene Verstöße gibt der `UserPromptSubmit`-Hook bei jeder Runde als Kontext aus (höchstens etwa 10 Zeilen), bis sie mit `--erledigt` abgehakt sind. Der PM greift ein (Agent stoppen, Prompt korrigieren) und hakt dann ab.
- Das Tageskontingent steht in `.claude/pm/config.json` (`tageskontingent_tokens`, „legt Chris fest“; 0 = Warnung aus). `phase` steht zu Beginn auf `"konzept"`, für die Balancing-Phase auf `"balancing"` setzen.

**Speicher:** lokal `.claude/pm/` (gitignored: `register.jsonl`, `verstoesse.jsonl`, `config.json`, `hook-felder.jsonl` mit Feldnamen und unkritischen Kennungen der ersten acht Hook-Eingaben je Ereignis (`werte`: Agent-ID, Typ, Anzahl `background_tasks`, Dateinamen; nie Texte)). Dauerhaft auf dem Branch `pm-waechter` (Muster `bug-reports`); `--sync` holt ihn, führt die Zeilen zusammen (Duplikate raus, nach Zeit sortiert) und pusht nur diesen Branch, ohne Arbeitsbaum und nie erzwungen. Läuft beim SessionStart und nach jedem 5. Registereintrag.

**Fail-open:** Jeder interne Fehler (kaputtes Hook-JSON, Register nicht les-/schreibbar, kein Netz beim Sync) führt zu „erlauben“ plus einer Warnzeile. Der Wächter legt keine Sitzung lahm. Notausgang: die Hook-Einträge in `.claude/settings.json` entfernen.

## Sichtprüfung vor „fertig“ (Chris, 12.12.)

Wörtlich: „wenn du zb assets erstellst etc bitte erst sichtprüfung machen bevor du sie als fertig meldest damit wir wissen sie funktionieren und sind im game auch sauber“.

- **Assets und jede sichtbare Änderung gelten erst als fertig, wenn der Agent selbst eine Aufnahme bzw. die Darstellung im Spiel angesehen hat.** Bild bestellt, Datei da oder Test grün genügt nicht.
- Im Bericht steht, was angesehen wurde (Pfad der Aufnahme) und was dabei auffiel; Mängel werden vor der Fertigmeldung behoben oder offen genannt.
- Ergänzt die Kontaktbogen-Pflicht (`docs/regeln/ui-stil.md`) und die Sichtprüfung am echten Spielstand; ersetzt sie nicht.

## CI-Laufzeit und Wartezeit (19.12., Auftrag Chris)

- **Engpass ist die Warteschlange, nicht die Testdauer:** GitHub gibt dem Konto 20 gleichzeitige Runner. Ein voller PR-Lauf startet bis zu 20 Jobs (rund 110 Job-Minuten), bei vielen offenen PRs wartet ein Job im Schnitt 19 Minuten (Spitzen über 50) auf einen freien Platz. Messwerte vom 17. bis 19.12.: 300 Läufe, 164 abgebrochen (neuer Push), 43 rote PR-Läufe.
- **Schlanker Checkout:** jeder Oly-Job in `ci.yml` lässt per Sparse-Checkout nur die Abnahme-Bilder unter `docs/design` weg (2,8 GB von 3,4 GB; kein Code liest sie). Neue Jobs bekommen denselben `with:`-Block (`tests/ci-umfang-pr.test.ts` prüft ihn). Die Docker-Probe bleibt beim vollen Checkout.
- **Geschlossene PRs räumen ihre Läufe weg:** `closed` ist ein Auslöser, der `concurrency`-Gruppe verdrängt der Lauf den alten und führt selbst keinen Job aus (jeder Job fragt `github.event.action != 'closed'`; neue Jobs ebenfalls).
- **Nur bei Bedarf auf PRs:** `pps-referenz-frische` (informativ) nur bei berührter Arena/Motor (`arena_laufen`), `lockfile-libc-waechter` nur bei Paket-/CI-Änderung (`volle_suite`). main fährt beides immer.
- **Persistenz-Suiten auf PRs nur als Auswahl (Koordinator-Freigabe 19.12.):** auf PRs ohne `volle_suite` laufen nur die Persistenz-Dateien, die laut Modulgraph betroffen oder Wächter sind (`scripts/ci-pr-testauswahl.ts --persistenz`, `fahre-persistenz-suiten.ts --auswahl=`), in zwei statt vier Shards. main, Dispatch, Label `volle-ci` und Änderungen an Paketen/Testgerüst/CI fahren weiter alle 256 in vier. Rückweg: Label `volle-ci` am PR.
- Pflicht-Check im Regelwerk des Repos ist nur `test-and-smoke`. Seit 22.12. ist das der Sammel-Check, der auf alle Jobs wartet (siehe unten), Auto-Merge ist damit wieder sicher.

## CI-Stufen (22.12., Auftrag Chris: kleine Änderungen in 5 Minuten)

- **Schnelle Stufe** (PR ohne `volle-ci`, ohne Kern- und Infrastruktur-Dateien): Bau mit Typprüfung und kurzem Starttest, Lint der geänderten Dateien, flow-smoke, betroffene Tests plus Wächter. Ein Wächter über 20 s (`scripts/ci-testdauern.json`), den die Änderung nicht berührt, läuft erst auf `main`. Arena-Pfade fahren zusätzlich Arena und Browser-Smokes, Oberflächen-Pfade den Seiten-Wächter.
- **Volle Stufe** (Label `volle-ci`, `package*.json`, `.github/`, Testgerüst, `lib/persistence/`, Stempel-Kette; Muster `INFRA` und `KERN` in `scripts/ci-umfang.sh`): alles, jede Testdatei genau einmal (`scripts/ci-testgruppen.ts`).
- **Entwürfe** (22.12.) fahren ohne Label `volle-ci` höchstens die schnelle Stufe. Wäre die volle fällig, heißt der Sammel-Check `entwurf-schnell-geprueft` und `test-and-smoke` fehlt; er kommt mit dem Lauf beim Wechsel auf „bereit“. Wer die volle Prüfung schon im Entwurf braucht (Bündel-PR), setzt das Label.
- **Fertige PRs gehen gesammelt durch** (Chris, 23.12.: „wieso muss alles denn die lange prüfung machen? anstatt dass du sammelst und alle durch eine jagst?“): fertige PRs warten als Entwurf, ein Sammel-PR mit Label `volle-ci` prüft sie in einem Lauf.
- **„Bereit“ prüft nicht doppelt** (23.12.): war derselbe Commit im jüngsten früheren Lauf schon mit der jetzt fälligen Stufe ganz grün, fallen beim Wechsel auf „bereit“ die Test-Jobs weg; Bau und Lint laufen (`scripts/ci-pr-schon-gruen.sh`, im Zweifel wird alles gefahren). „Bereit“ geht jederzeit, der neue Lauf wartet auf den Entwurfs-Lauf und nutzt dessen Ergebnis.
- **Abgebrochene Läufe** dürfen keinen Runner mehr brauchen: kein Job mit `always()` in seiner `if`-Bedingung, sonst wartet der Nachfolger desselben PR hinter der ganzen Schlange.
- **`main`** fährt alles, außer der Stand ist Datei für Datei derselbe wie ein voll grün geprüfter PR-Kopf (`scripts/ci-schon-geprueft.sh`, Merkzeichen `volle-pruefung-bestanden`); dann nur Bau und Lint.
- **`test-and-smoke` ist der Sammel-Check:** er wartet auf alle Jobs. Wer einen Job dazulegt, trägt ihn in beide `needs`-Listen am Ende der `ci.yml` ein (`tests/ci-stufen.test.ts`).
- **Nach dem Merge eines schnell geprüften PR die `main`-CI ansehen:** ein dort roter Wächter ist der des Mergenden.

## Zu zweit und zu dritt Spiele schauen (Chris, 28.12.)

„… was passiert dann, wenn ich meins quick simuliere, aber er seins gucken will? Das muss ja auch abgefangen werden.“

- Quick-Sim gilt nur für die eigene Ansicht.
- Ein Gast wird nicht aus seinem laufenden Spiel gezogen; er folgt über den Knopf im Spielende (`darfRaumDisziplinFolgen`).
- Der Spieltag geht erst weiter, wenn alle Anwesenden „Bereit“ sind; nach 30 s darf der Host ohne sie weiter (`namenDieDenAbschlussAufhalten`, auch serverseitig in `/api/season/advance-matchday`).
- Wer noch zuschaut, sieht nichts vorab: Sein Browser lädt den neuen Stand erst nach Spielende, andere Seiten zeigen „Ergebnisse folgen nach deinem Spiel“ mit „Trotzdem anzeigen“, nach Neuladen steht die Tabelle auf dem Stand vor dem Spieltag (`lib/room/zuschauen.ts`, nur Anzeige). Wer nicht zuschaut, sieht alles sofort.
