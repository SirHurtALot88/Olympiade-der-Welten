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

## Befehl auf dem Server (ohne Schlüssel im Chat)

Der Schlüssel liegt nur in `deploy/hetzner/.env` als `ANTHROPIC_API_KEY` und gelangt nicht in den Container; der Befehl reicht ihn nur für diesen einen Aufruf durch. Im Repo-Ordner auf dem Server (`/root/Olympiade-der-Welten`):

    docker compose -f deploy/hetzner/docker-compose.yml --env-file deploy/hetzner/.env exec -T -e ANTHROPIC_API_KEY="$(grep '^ANTHROPIC_API_KEY=' deploy/hetzner/.env | cut -d= -f2-)" oly-app npx tsx scripts/vergleiche-ki-draft.ts --arbeit /tmp/ki-draft-vergleich --out /tmp/ki-draft-vergleich/ergebnis

Das Skript muss im Container liegen: entweder nach dem nächsten Deploy (PR gemergt, `auto-deploy.sh` hat ausgerollt) oder sofort per `git pull` im Repo-Ordner und dann `docker compose -f deploy/hetzner/docker-compose.yml --env-file deploy/hetzner/.env cp scripts/vergleiche-ki-draft.ts oly-app:/app/scripts/` sowie dasselbe für `scripts/ki-draft-vergleich-xlsx.ts`. Anderes Modell: `--modell <id>`. Ohne Schlüssel zum Probieren: `--mock` (Lauf B mit Platzhalter statt Claude). Die Datei holen:

    docker compose -f deploy/hetzner/docker-compose.yml --env-file deploy/hetzner/.env cp oly-app:/tmp/ki-draft-vergleich/ergebnis /root/ki-draft-ergebnis

Laufzeit etwa 3 Minuten für Lauf A plus 15 bis 25 Minuten für Lauf B (ein Claude-Aufruf je Pick, nacheinander, rund 380 Picks). Erwartete Kosten für Lauf B: rund 2 000 Eingabe- und wenige hundert Ausgabe-Token je Pick, also mit Sonnet 5.5 grob 2 bis 4 $ je Draft (mit Haiku etwa 0,10 bis 0,30 $); die echte Zahl steht danach in der Zusammenfassung. Das Skript prüft vor dem Start mit einem Probeaufruf Schlüssel und Modell und bricht ab, wenn die API fünfmal hintereinander scheitert (kein stiller Code-Lauf). `--neu` rechnet alles neu, sonst werden fertige Phasen übersprungen (Wiederaufnahme nach Abbruch von Lauf A). Optionen: `--lauf a|b|beide`, `--top 10`, `--modell claude-sonnet-5-5`, `--save-id <name>`, `--max-picks <n>` (Test), `--ohne-codeliste` (Lauf A schneller).

## Warum `fetch` statt SDK

Das Repo hat kein `@anthropic-ai/sdk`, und der laufende Container kann keine Pakete nachladen; das Skript ruft die Messages-API deshalb direkt mit `fetch` auf (nur dieses Werkzeug, kein Spielcode, keine neue Abhängigkeit).
