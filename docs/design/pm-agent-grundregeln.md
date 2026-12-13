# Agent-Grundregeln (PM-Vorlage, an jeden Agenten-Auftrag anhängen bzw. verlinken)

> Pfade: Der Scratchpad-Pfad `/tmp/claude-0/…/scratchpad` gehört zur jeweiligen PM-Sitzung; eine neue Sitzung setzt ihren eigenen Scratchpad-Pfad ein. Ergänzungen 12.12.: Sichtprüfung vor „fertig“; Bilder bzw. Hörproben selbst ansehen; nur Figuren mit echter PixelLab-Figur in Aufnahmen; Fish/PixelLab nur mit Platzhalter-Header (`Authorization: Bearer platzhalter`), jeder POST einmal.

## Grundregeln für diesen Auftrag (PM, 12.12.)

- **Zuerst lesen:**
  - `CLAUDE.md` komplett.
  - `docs/regeln/arbeitsweise.md`, mit Abschnitt „Regel-Wächter“.
  - Die Fachregel zu deinem Thema (Tabelle unten in `CLAUDE.md`).
- **Phase „bau“ (seit 12.12. abends):** Konzepte stehen, gebaut wird disziplinweise (Pilot Zeitfahren). Messläufe nur, wenn der Auftrag sie verlangt (ein Saatstamm, kleines n, im Hintergrund).
- **Arbeite NICHT im Haupt-Checkout `/home/user/Olympiade-der-Welten`.** Lege dir einen eigenen Worktree an, mit Sparse-Checkout ohne den schweren `docs/`-Ordner (2,5 GB, die Platte ist knapp):
  ```
  W=/tmp/claude-0/-home-user-Olympiade-der-Welten/e6571a3e-fed1-521c-a49f-0f3b2e7cb9a4/scratchpad/wt-<kurzname>
  git -C /home/user/Olympiade-der-Welten worktree add --no-checkout $W <branch>
  cd $W && git sparse-checkout set --no-cone '/*' '!/docs/' '/docs/regeln/' '/docs/design/*.md'
  git checkout
  ln -s /home/user/Olympiade-der-Welten/node_modules node_modules
  ```
  Immer zuerst `sparse-checkout set`, dann `checkout`.
- **Branch auf den Stand von main bringen:** `git fetch origin main && git merge origin/main`. Kein Rebase, kein Force-Push.
  - Konflikte in Stempelketten (`save-repository.ts`, `legacy-matchday-result-apply-service.ts`, `neues-spiel-regelstand.ts`, `olyDataTypes.ts`, compose, `.env.example`): beide Seiten behalten. Den fehlenden Wrapper hinter seinem Vorgänger einfügen, Klammern zählen.
  - `tests/fixtures/arena-sonden-schluessel.json`: `anzahl` = Länge der Liste.
- **Speicher und Platte sind knapp:**
  - Kein `tsc` und keine volle Testsuite lokal. Nur gezielt: `npx vitest run <datei> --pool=forks --maxWorkers=2`.
  - Schwere Schritte (Build, Dev-Server) unter `flock -w 3600 /tmp/oly-schwer.lock`, Aufnahmen unter `flock -w 3600 /tmp/oly-aufnahme.lock`.
  - Nach den Aufnahmen Dev-Server beenden und `.next` löschen.
  - Keine weiteren Agenten starten.
- **Sichtprüfung am echten Spielstand:**
  - Abbild aus `live-save` holen (siehe `CLAUDE.md`), `OLY_APP_SQLITE_PATH` auf eine Kopie richten.
  - App nur mit `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0` starten.
  - Als aktives Team bei 1920×1080 und 2560×1440 aufnehmen (deviceScaleFactor 1).
  - Bilder nach `/tmp/claude-0/-home-user-Olympiade-der-Welten/e6571a3e-fed1-521c-a49f-0f3b2e7cb9a4/scratchpad/aufnahmen-<kurzname>/`.
  - Liste: drin / angepasst / fehlt.
- **Wertung:**
  - Reine Anzeige darf den Fingerabdruck nicht bewegen.
  - Eine absichtliche Wertungsänderung heißt: `--soll-schreiben` und die Zeilen im PR nennen. Der Fingerabdruck läuft mehrere Minuten, im Hintergrund unter dem Schwer-Lock.
- **Mehrspieler:** nie hart Chris, `teams[0]` oder `user_local`. Regeln stehen als Stempel im Spielstand, nie `process.env` im Rechenweg.
- **Commit-Trailer genau so:**
  ```
  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01UYLNtXkprKr1XK4c3X2xQq
  ```
- **Push und PR:**
  - Push auf den eigenen Branch.
  - PR als Draft per `gh api repos/SirHurtALot88/Olympiade-der-Welten/pulls` (nur REST, `gh pr` geht nicht).
  - Body mit Zusammenfassung, geänderten Wertungs-Zeilen (falls welche) und Aufnahme-Pfaden, Ende:
    ```
    🤖 Generated with [Claude Code](https://claude.com/claude-code)

    https://claude.ai/code/session_01UYLNtXkprKr1XK4c3X2xQq
    ```
  - Nicht mergen, das macht der PM.
- **Schlussbericht kurz:**
  - PR-Nummer
  - was erledigt ist und was offen bleibt
  - Aufnahme-Pfade
  - ob die Wertung berührt ist
- **Am Ende:** Worktree mit `git worktree remove --force $W` entfernen.
