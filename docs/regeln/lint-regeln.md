# Lint-Regeln aus der CLAUDE.md (Effizienz-Auftrag 05.12., Audit-Punkt 21)

Maschinell prüfbare Regeln der CLAUDE.md sind ESLint-Regeln. Verstöße fallen beim Schreiben auf
(`npx eslint <datei>`), niemand muss die Regel erst lesen.

- Regeln: `eslint-regeln/oly-regeln.mjs` (lokales Plugin `oly`), eingebunden in `eslint.config.mjs`.
- Altlasten: `eslint-altlasten.mjs`, je Regel die Dateien, die heute schon verstoßen. Dort ist die Regel aus,
  überall sonst `error`. Die Liste darf nur schrumpfen: `tests/eslint-altlasten-waechter.test.ts` vergleicht gegen
  die Zahlen vom 05.12.
- Neu aufbauen (nur im Notfall): `ESLINT_OHNE_ALTLASTEN=1 npx eslint app lib components -f json -o /tmp/lint.json --quiet`,
  dann `node scripts/eslint-altlasten-erzeuge.mjs /tmp/lint.json`.
- Speicher: `NODE_OPTIONS=--max-old-space-size=4096`.

| Regel | Gilt in | Grund | Altlast (Dateien) |
|---|---|---|---:|
| `oly/spielregel-env` | `app/**`, `lib/**`, `components/**` außer `lib/resolve/**`, Tests, Skripte | Spielregeln stehen im Spielstand-Stempel, jeder Rechenweg fragt `…Fuer(gameState)`, nie `process.env` | 3 |
| `oly/kein-teams-null` | `app/**`, `lib/**` | Bis zu drei Menschen; aktives Team aus `activeManagerTeamId`, nie `teams[0]` | 16 |
| `oly/kein-user-local` | `app/**`, `lib/**` (außer `team-control-settings.ts`) | Besitz aus `ownerId`, nicht hart `user_local` | 0 |
| `oly/kein-online-4v4-vergleich` | `app/**`, `lib/**` (außer `foundation-save-mode.ts`) | `isOnlineSaveMode()` statt `=== "online_4v4"` | 4 |
| `oly/kein-browser-dialog` | `app/**`, `components/**` | Rückfragen im neuen Stil, kein `confirm/alert/prompt` | 6 Dateien (25 Stellen) |
| `oly/determinismus` | `lib/resolve/**` | Kein `new Date()` / `Math.random()`, Wertung muss reproduzierbar sein | 2 |
| Schrift in CSS (Vitest-Wächter, kein Stylelint) | `app/**/*.css`, `components/**/*.css` außer `app/globals.css` | Kein Georgia/`system-ui` als eigene Familie, nur die Tokens `--schrift-haus`/`--schrift-zahl` (auch mit Rückfall im `var()` erlaubt) | 0 (`broadcast.css` erledigt 16.12.) |

## Welche Variablen unter `spielregel-env` fallen

Abgeleitet beim Laden der Config: jedes `OLY_*`, das in `lib/resolve/**` vorkommt (das sind die Stempel-Resolver),
dazu `OLY_ARENA`, `OLY_MEDAILLEN`, `OLY_MARKETING`, `OLY_FORM_MORAL(_DOSIS)`, `OLY_FORMKARTEN_FARBREGEL`,
`OLY_MUTATOR_ALS_FORM`. Ausgenommen (Infrastruktur/Messung, obwohl in `lib/resolve` gelesen): `OLY_ARENA_TIER_PARALLEL*`,
`OLY_MESS_KADER_*`. Alle übrigen `OLY_*` (Pfade, Auth, Export, Timeouts, `OLY_DEBUG_*`, `OLY_LONG_RUN_*`, KI-Feinjustage
wie `OLY_SALCEIL_*`, `OLY_ORGANIC_*`, `OLY_UPGRADE_SWAP_*`) sind nicht erfasst. Die Erkennung kennt nur
`process.env.NAME` und `process.env["NAME"]`, nicht `process.env[variable]`.

## Altlast abbauen

1. Datei aus `eslint-altlasten.mjs` streichen, `npx eslint <datei>` zeigt die Stellen.
2. Stelle umbauen: Spielregel über `…Fuer(gameState)` aus `lib/resolve/`, Team über `activeManagerTeamId`,
   Online-Modus über `isOnlineSaveMode()`, Dialog über den App-Dialog, Schrift über das Token.
3. Konstante in `tests/eslint-altlasten-waechter.test.ts` senken.

## Nicht erfasst

- CI führt `eslint .` heute nicht für das ganze Repo aus (nur Kartenschmiede). Neun bestehende Fehler anderer Regeln
  (`react-hooks/purity`/`immutability` in `apps/LEC`, `FoundationBattleArenaHost.tsx`, `vendor/html-to-image.js`)
  lassen `npx eslint . --quiet` rot, unabhängig von diesen Regeln.
- `oly/spielregel-env` und die Mehrspieler-Regeln sind erst wirksam, wenn der Lauf in CI oder als Hook läuft.
