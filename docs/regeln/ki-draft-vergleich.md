# KI-Draft-Vergleich: Code allein gegen Code + Claude

Messwerkzeug, kein Spielteil: `scripts/vergleiche-ki-draft.ts` (xlsx-Schreiber `scripts/ki-draft-vergleich-xlsx.ts`). Es ändert nichts am Spiel, braucht keinen Stempel und fasst nie den Live-Spielstand an (Arbeitsordner mit Wegwerf-SQLites, der Live-Pfad wird hart abgelehnt).

## Was verglichen wird

Der Liga-Draft (`lib/draft/`) läuft nur im frischen Saison-1-Aufbau. Beide Läufe starten deshalb aus derselben frisch angelegten 32-Team-Liga (feste `--save-id`, Kopie derselben SQLite).

- **Lauf A** ist der heutige Draft (`laufeKiZuege`): organische KI, gewichtete Wahl unter den Top 3. Zusätzlich wird je Pick die Favoritenliste (Top 10) mitgeschrieben, damit man sieht, welchen Platz der Code nimmt.
- **Lauf B**: gleiche Reihenfolge und Regeln, aber je Pick berechnet der Code die Favoritenliste (Top 10, `bewerteKiPick`), und Claude Sonnet 5.5 (`claude-sonnet-5-5`, Standard; mit `--modell claude-haiku-5-5` billiger, aber laut Chris-Vergleich schlechter) wählt daraus anhand von Team-Story (`strategySummary`, Kaufstil, gern/nicht gepickte Rassen, Klassen, Eigenschaften, harte No-Gos), Team-Fit-Matrix (Themen-Ziel des Teams und Treffer je Kandidat), Stärken, Preis, bisherigem Kader und, wenn vorhanden, Optik. Der Kauf läuft über den Menschen-Weg (`bucheMenschPick`, gleiche Festkonditionen, 1-Jahres-Vertrag). **Wann ein Team aufhört, entscheidet weiter der Code**; Claude wählt nur den Pick. Lehnt der Kaufweg Claudes Wahl ab, rückt der nächste der Code-Liste nach (als „Fallback“ gezählt).

## Optik

`data/generated/spieler-optik.json` fehlte beim Bau (entsteht im Thread „Alle Spielerbilder detailliert beschreiben“). Das Skript liest sie, sobald sie da ist (Objekt `playerId → Text` oder Liste mit `playerId`/`id`; Textfeld `beschreibung`, `optik`, `text` oder `description`), sonst läuft es ohne und vermerkt das auf dem Blatt „Info“. Sieht das Format anders aus, nur `ladeOptik` im Skript anpassen.

## Ausgabe

`ki-draft-vergleich.xlsx` mit den Blättern Zusammenfassung, Teams, Picks A vs B (je Team der n-te Pick nebeneinander mit Claudes Kurzbegründung), Claude-Entscheidungen (Reihenfolge, Top-10-Liste, Token), Kader, Info. Dazu `.md` und `.json`.

Kennzahlen: Kaderstärke (Ø der besten sechs je Disziplin, wie die Draft-Reihenfolge sie misst), Marktwert- und Gehaltssumme, Kasse, **Passung zur Story** (Anteil Spieler mit Themen-Treffer der Team-Fit-Matrix oder gern gepickter Rasse/Klasse/Eigenschaft; Verstoß = „Nicht gepickt“, No-Go oder Meiden-Tag), Übereinstimmung der Spieler A/B, gewählter Platz in der Code-Liste, Token und Kosten in Dollar (Preistabelle im Skript je Modell; Sonnet 5.5: 2 $ Eingabe, 10 $ Ausgabe je Million Token, Haiku 5.5: 0,10 und 0,50; mit `OLY_DRAFT_PREIS_EIN`/`OLY_DRAFT_PREIS_AUS` änderbar).

Lauf A ist wiederholbar (gleiche feste `--save-id` ergibt dieselben 382 Picks, zweimal nachgemessen), also vergleichen sich Cloud und Server auf derselben Ausgangslage.

Grenze: ein Spiel, eine Liga. Die Zahlen geben ein Gefühl, keinen Beweis. Für mehr Sicherheit mit anderen `--save-id` wiederholen (jeder Lauf B kostet Cent-Beträge).

## Lauf auf dem Server (im Hintergrund, wiederaufnehmbar)

Der Schlüssel liegt nur in `deploy/hetzner/.env` als `ANTHROPIC_API_KEY` und gelangt nicht in den Container; der Start reicht ihn nur für diesen Prozess durch. Arbeitsordner ist `/app/data/ki-draft-vergleich` (Volume `oly-data`, überlebt Deploys; `/tmp` im Container nicht).

**Warum der erste Serverlauf nach 60 Picks still endete** (18.12.): Der Container setzt `--max-old-space-size=3072` bei 3,7 GB RAM; V8 räumt dann spät auf, der Prozess wächst, und der Kernel schießt ihn ohne Meldung ab (`docker exec` zeigt nur den Prompt). Dazu kommt, dass jeder Deploy den Container neu anlegt und damit jeden laufenden Prozess und `/tmp` beendet. Darum jetzt: Kindprozesse mit `--max-old-space-size=1400` und gezieltem `gc()` (gemessen etwa 500 MB statt über 1 GB), laute Meldung bei Abschuss durch ein Signal, Zwischenstand nach jedem Pick (`lauf-b-zwischen.json` plus die SQLite), automatischer Neustart (bis 8 Mal, 30 s Pause) und Weitermachen dort, wo es stand; wird der Prozess beim Deploy beendet, genügt derselbe Startbefehl noch einmal. Ein zweiter Start bei laufendem Prozess wird abgelehnt (Exit 6).

Ablauf: Skripte und Optik-Datei in den Container kopieren, detached starten (`exec -d`, Ausgabe in `lauf.log`), Fortschritt mit `tail`, am Ende die Ergebnisse herausholen. Die genauen Einzeiler stehen im Thread „KI-Draft mit und ohne Claude vergleichen“; Bausteine:

- Start: `$C exec -d -u root -e ANTHROPIC_API_KEY=… oly-app sh -c "npx tsx scripts/vergleiche-ki-draft.ts --optik-pflicht --optik /app/data/ki-draft-vergleich/spieler-optik.json --modell claude-sonnet-5-5 --arbeit /app/data/ki-draft-vergleich --out /app/data/ki-draft-vergleich/ergebnis >> /app/data/ki-draft-vergleich/lauf.log 2>&1"`
- Fortschritt: `lauf.log` ansehen; Zeilen „Lauf B: n Eintraege … Speicher … MB“ alle 20 Picks, Meldungen mit `!!!` sind Abbrüche oder Neustarts.
- Ergebnis: `docker compose … cp oly-app:/app/data/ki-draft-vergleich/ergebnis /root/ki-draft-ergebnis`.

Laufzeit etwa 3 bis 5 Minuten für Lauf A plus 25 bis 35 Minuten für Lauf B (ein Claude-Aufruf je Pick, nacheinander, rund 380 Picks). Kosten mit Sonnet 5.5 etwa 2,50 bis 4 $ (60 Picks kosteten 0,48 $); die echte Zahl steht in der Zusammenfassung. Vor Lauf B prüft ein Probeaufruf Schlüssel und Modell; fünf API-Fehler hintereinander beenden den Versuch laut (Exit 5, danach Neustart mit Weitermachen), `--optik-pflicht` verhindert einen Lauf ohne Optik-Datei (Exit 4). Exit 2, 3 und 4 sind endgültig (kein Schlüssel, API-Probe fehlgeschlagen, Optik fehlt), dort gibt es keinen Neustart.

Optionen: `--lauf a|b|beide`, `--top 10`, `--modell <id>`, `--save-id <name>`, `--max-picks <n>` (Test), `--ohne-codeliste` (Lauf A schneller), `--neu` (alles neu), `--heap-mb 1400`, `--max-neustarts 8`, `--optik <pfad>`, `--mock` (Platzhalter statt Claude, ohne Schlüssel).

## Warum `fetch` statt SDK

Das Repo hat kein `@anthropic-ai/sdk`, und der laufende Container kann keine Pakete nachladen; das Skript ruft die Messages-API deshalb direkt mit `fetch` auf (nur dieses Werkzeug, kein Spielcode, keine neue Abhängigkeit).

## Lernschleife (20.12.)

- `scripts/lernmass-draft-claude.ts <arbeitsordner>`: wie oft wählt die aktuelle Story-Regel denselben Spieler wie Claude (Lauf B), in Sekunden und ohne API. Details in `docs/regeln/ki-draft-story.md` (Abschnitt Lore).
- `scripts/auswerte-draft-lauf-ab.mjs <arbeitsordner> [--team C-S,...]`: Code gegen Claude je Team, mit Merkmalen aus der Bildbeschreibung.
- Der Schlüssel kommt aus `ANTHROPIC_API_KEY` oder `OLY_CLAUDE_KEY`; ein Claude-Lauf für 40 Teams kostet etwa 5 $ und dauert gut 17 Minuten, auch aus der Cloud.
