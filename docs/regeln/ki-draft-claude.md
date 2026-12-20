# KI-Draft mit Claude (Stempel `kiDraftClaude`)

Stand 18.12. Chris: „das kannst du eigentlich dann wie vorgeschlagen schon mal umsetzen“. **Standard AUS im Code und seit 20.12. auch auf dem Server** (`docker-compose.yml`: `${OLY_KI_DRAFT_CLAUDE:-alt}`). Chris 20.12.: Claude nimmt nicht mehr am Live-Draft teil, er dient nur als Lehrer (`docs/regeln/ki-draft-story.md`). Frueher AN (19.12.), wirksam erst mit `ANTHROPIC_API_KEY` in `deploy/hetzner/.env`. Messwerkzeug dazu: `docs/regeln/ki-draft-vergleich.md`.

## Was es tut

Die KI-Teams des Liga-Drafts (`lib/draft/`) lassen **Claude Sonnet 5.5** ihre drei besten Spieler aus der Favoritenliste des Codes wählen (Top 10 aus `bewerteKiPick`). Der Code behält: die Favoritenliste, **wann ein Team aufhört**, den Kauf (gleicher Kaufweg und gleiche Festkonditionen wie die Code-KI, `kaufeMitNachruecken`). Claude liefert nur die Reihenfolge der besten drei; **gezogen wird gewichtet** (etwa 65/25/10 Prozent, mit der Draft-Saat), damit derselbe Draft nicht immer dieselben Picks liefert.

Modul `lib/draft/claude-draft.ts` (API, Zwischenspeicher, Vorrechnen, gewichtete Wahl), `claude-auftrag.ts` (der Auftrag selbst, **wiederverwendbar für Kaufen/Verkaufen ab Saisonwechsel**), `claude-draft-budget.ts` (Monatszähler), `claude-draft-rollen.ts` (Rollentexte je Team), Anschluss in `liga-draft-dienst.ts` (`laufeKiZuegeMitClaude`, `laufeKiImHintergrund`, Route `ki_schritt`).

## Ablauf je Runde

1. **Vorrechnen:** vor jedem Happen fragt `bereiteClaudeVor` alle KI-Teams, die in dieser Runde noch nicht dran waren, **gleichzeitig**. Jede Antwort ist eine Rangliste Top 3 im Zwischenspeicher des Prozesses. Ist ein Mensch am Zug, läuft das im Hintergrund weiter, während er überlegt.
2. **Pick:** gewichtete Wahl unter den noch freien Plätzen von Claudes Rangliste (Saat `Draft-Saat:Spielstand:claude-wahl:Verlauf:Team`); sind alle drei weg, der beste noch freie der Code-Favoritenliste (Top 10 der Anfrage); ist auch die leer, fragt der Hintergrundlauf **einmal neu** (`braucheNeuFrage`), dann Code-KI. Verlaufs-Grund `claude_platz_N` bzw. `claude_favorit_N`.
3. **Rückfall sofort auf die heutige Code-KI** (gewichtete Wahl unter den Top 3), nie ein Warten: kein Schlüssel, Stempel aus, Zeitlimit, API-Fehler, nicht lesbare Antwort, Deckel erreicht. Ein Happen läuft nie über das Ende der Runde hinaus (die Antworten gelten nur für die Runde), danach wird die nächste vorgerechnet.

## Einstellungen (Server, `deploy/hetzner/.env`)

| Variable | Standard | Wirkung |
|---|---|---|
| `OLY_KI_DRAFT_CLAUDE` | leer = aus (Server-Compose seit 20.12.: `alt`) | `an` = Claude wählt wieder (Stempel `kiDraftClaude`, neues Spiel; laufender Spielstand ab dem nächsten Saisonwechsel; Rückweg `alt`/`aus`) |
| `ANTHROPIC_API_KEY` | leer | Schlüssel, nur hier. Ohne Schlüssel immer Code-KI |
| `OLY_KI_DRAFT_CLAUDE_TEAMS` | `alle` | `alle` = jedes KI-Team fragt Claude (Chris: der Gewinn zeigt sich auch bei leichten Teams); `schwach` = nur Teams mit schlechter Code-Passung |
| `OLY_KI_DRAFT_CLAUDE_SCHWELLE` | 70 | Prozent; nur mit `schwach`: Teams **unter** dieser Passung werden gefragt |
| `OLY_KI_DRAFT_CLAUDE_DECKEL_USD` | 100 | Monatsdeckel |
| `OLY_KI_DRAFT_CLAUDE_ZEIT_MS` | 4000 | Zeitlimit je Anfrage |
| `OLY_KI_DRAFT_CLAUDE_MODELL` | `claude-sonnet-5-5` | Modell |

**Code-Passung** (Näherung, gemessen wird sie erst am fertigen Kader): Anteil der Spieler, die zur Team-Story passen (gern gepickt oder Themen-Treffer, kein Verstoß), unter den bisherigen Draft-Picks des Teams und den drei Favoriten, die der Code jetzt vorn hat.

## Wer darf (19.12.)

Maßgeblich ist der **Ersteller des Spielstands** (`saves.created_by`, ändert sich nie). Spielstände, deren Ersteller mit einem Eintrag aus `OLY_KI_DRAFT_CLAUDE_NICHT_FUER` beginnt (Standard `franky`, Kleinschreibung, Kommaliste, `-` = keine Sperre), fragen nie Claude: `bereiteClaudeVor` liefert `ersteller_gesperrt`, `laufeKiZuegeMitClaude` fällt auf die Code-KI zurück. Chris' Spiele (`user_local`) und Solo ohne Login sind frei. Test `tests/claude-draft-ersteller.test.ts`. Franky als Mitspieler in Chris' Spiel sperrt nichts (zählt nur der Ersteller).

## Monatsdeckel

Zähler in `<Ordner der SQLite>/ki-draft-claude-verbrauch.json` (Volume `oly-data`, überlebt Deploys): Monat (UTC), Dollar, Aufrufe, Fehler, Token. Preise Sonnet 5.5: 2 $ / 10 $ je Million Token. Ein wegen Zeitlimit abgebrochener Aufruf wird mit seiner geschätzten Eingabe mitgezählt (meist wird er trotzdem berechnet). Bei Erreichen: kein Aufruf mehr, Rückfall auf Code-KI, `seasonState.kiDraftClaudeHinweis` und eine Postfach-Meldung („Claude-Draft: Monatsdeckel erreicht“, `lib/foundation/inbox-ki-draft-claude.ts`) für die menschlichen Teams, einmal je Monat. Eine Runde mit vielen gleichzeitigen Anfragen kann den Deckel um ihre eigenen Kosten (wenige Cent) überschreiten.

## Auftrag an Claude (`claude-auftrag.ts`)

**Nebel (Chris, 18.12.): „Er darf nicht mehr wissen als der Spieler zum gleichen Zeitpunkt.“** Claude sieht je Kandidat nur, was das Team durch Scouting weiß: Bereiche statt Zahlen (Breite nach Wissensstufe wie `lib/ai/ki-nebel.ts`), **kein OVR, kein Potenzial, keinen genauen Code-Nutzen** (nur die Reihenfolge der Code-Favoriten), Eigenschaften nur bei voll gescoutetem Spieler (sonst „unbekannt“), Marktwert exakt. Der eigene Kader steht exakt da. „Gern gepickt“ und Themen-Treffer sind nur ein schwacher Hinweis, Stärke und Bedarf kommen zuerst. Test: `tests/claude-draft.test.ts` (Nebel/kein Leck).

**Lage des Teams** (wie beim Menschen): Kasse und Rücklage, Wunschkader, Vorstandsziele und Vertrauen, Team-Story, Ambition. Der Baustein `baueTeamBlock` ist für Kaufen/Verkaufen gedacht, nur die Kandidatenliste und die Aufgabe ändern sich.


Prompt und Kandidatenzeile gehen auf `scripts/vergleiche-ki-draft.ts` zurück (dort mit wahren Werten, hier gefiltert) (Story, Vorlieben, Team-Fit-Matrix, Stärken, Eigenschaften, Optik, bisheriger Kader). Neu: Rangliste Top 3, die **Stärke des Kaders ausdrücklich gleich wichtig wie die Passung**, und je Team ein Absatz „Rolle des Teams“ aus `claude-draft-rollen.ts` (Chris' Worte: Black Panthers, Armageddon Aftermath, Terrible Teachers; weitere Teams dort eintragen, später auch für Kaufen/Verkaufen).

## Tests (Fake-API, kein Netz)

`tests/claude-draft.test.ts`, `claude-draft-budget.test.ts`, `ki-draft-claude-stempel.test.ts`. Gepinnt: gewichtete Wahl, Nebel, gleichzeitiges Fragen einer Runde, Zeitlimit und HTTP-500 liefern **genau die Picks der Code-KI**, Deckel, Hinweis und Postfach-Meldung, Auswahl bei weggepickten Spielern, Neufrage nur einmal, Rollentext nur bei Teams mit Rolle.

## Offen / nicht gemessen

Kein echter API-Lauf aus der Cloud (Schlüssel nur auf dem Server). Wirkung auf Kaderstärke und Story im Spiel selbst nicht gemessen (Vergleichslauf: Stärke −0,5, Passung +15 Punkte). Standard-Zeitlimit 4 s (gemessen ca. 2,5 s je Pick); bei Bedarf per Variable ändern.

`lib/draft/draft-story` (PR #2514, Zusatz für die Code-KI) ist hier nicht eingebaut; Streichung oder Zusammenführung entscheidet Chris nach dem Merge von #2514.
