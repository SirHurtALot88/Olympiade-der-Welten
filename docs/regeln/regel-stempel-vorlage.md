# Neue Spielregel in einem Schritt (05.12., Audit-Punkt 7)

Fast jede Regel mit Rueckweg trug dieselben rund 120 Zeilen Resolver (Wechselliste im Spielstand, Schalter, Lade-Migration,
Lesefunktion je Spieltag) und rund zehn Handgriffe drumherum. Der Resolver-Teil steht jetzt einmal in
`lib/resolve/regel-stempel-kern.ts`, der Rest laeuft ueber einen Generator.

## Aufruf

```sh
node scripts/neue-regel.mjs <regel-name> --env OLY_XYZ [--umschlag] [--build-arg] [--trocken]
```

`--trocken` zeigt nur an. Der Lauf ist idempotent: Vorhandenes wird uebersprungen.

## Was automatisch laeuft

| Schritt | Ort |
|---|---|
| Resolver auf dem Kern (`Schalter`, `StempelNachLaden`, `stemple<Regel>`, `<regel>Fuer`) | `lib/resolve/<regel>.ts` |
| Test (Schalter, neues Spiel, laufender Spielstand, Rueckweg, Manager-Spielstand) | `tests/<regel>-stempel.test.ts` |
| Feld im `SeasonState` | `lib/data/olyDataTypes.ts` |
| Server-Variable | `deploy/hetzner/docker-compose.yml` (environment), `deploy/hetzner/.env.example` |
| mit `--build-arg` zusaetzlich | `Dockerfile` (ARG/ENV), `.github/workflows/oly-image.yml`, compose-Build-Arg (Waechter `tests/server-wartung-deploy-retry.test.ts` bleibt gruen) |

## Was als Checkliste bleibt (Datei:Zeile gibt der Generator aus)

Diese Stellen sind verschachtelte Ketten oder Entscheidungen, die sich nicht sicher automatisch einfuegen lassen:

- Stempel-Ketten: `lib/game/neues-spiel-regelstand.ts` (neues Spiel), `lib/persistence/save-repository.ts` (Laden),
  `lib/resolve/legacy-matchday-result-apply-service.ts` (Saisonwechsel); dazu `scripts/pruefe-saisonwechsel-stempel.ts`.
- Mit `--umschlag`: `arenaFormatByDisciplineId` und Typ in `lib/resolve/climbing-format.ts`, Eingabe-Hash in
  `lib/battle/arena-eingabe-hash.ts`, Lesen im Motor (`public/mockups/battle-mode.engine.js`), Paritaetstest.
- Bewegt die Regel die Wertung: `rhoJeSpiel` in `data/generated/disziplin-abnahme.json`, `HUD_RANGTREUE_JE_SPIEL`,
  Fingerabdruck (alte Regel als eigene Zeilen ausserhalb GESAMT).
- Der Regel-Kommentar (Anlass, Chris-Wortlaut) im neuen Resolver.

## Schalter-Semantik des Kerns

Leer = `vorgabe`; `alt`, `aus`, `0`, `false`, `nein`, `off`, `standard` (plus `zusatzAltWoerter`) = alter Wert; alles andere =
neuer Wert. Browser-Variable `NEXT_PUBLIC_<env>` gilt vor der Server-Variable. Regeln mit eigener Notbremse (`aus-sofort`),
Mehr-Werte-Formaten (Climbing, Breaking mit Format-Varianten) oder Sonderfaellen im Stempel bleiben bei ihrem eigenen Resolver.

## Umgestellt

`basketball-puste.ts` und `hockey-torwart.ts` (Exporte und Verhalten unveraendert, Wertung bit-gleich). Weitere nur, wenn ihr
Verhalten nachweislich dasselbe ist.

## Tests robuster

Tests, die den Kader-Umschlag (`arenaFormatByDisciplineId`) mit `toEqual` auf das ganze Objekt verglichen, brachen bei jedem
neuen Feld. Sie pruefen jetzt mit `toMatchObject` die Felder, um die es dem Test geht. Bewusst exakt geblieben:
`tests/hockey-shootout-29-11.test.ts` (dort ist das Fehlen von `hockeyModus` der Testzweck).

## Aus der Wurzel-CLAUDE.md (wörtlich verschoben 14.12.): Regel-Stempel-Muster (gilt für jede neue Regel)

- **Die Regel steht im Spielstand (`seasonState.<regel>`), nie in einer Prozessvariable.** Jeder Rechenweg fragt die `…Fuer(gameState)`-Funktion des Moduls in `lib/resolve/`, nie `process.env`.
- Neues Spiel: ab Saison 1; laufender Spielstand: ab dem nächsten Saisonwechsel (bzw. Spieltag, wie im Modul dokumentiert); gebuchte Spieltage behalten ihre Regel.
- **Rückweg-Schalter `OLY_…=alt` bzw. `=aus`, Notbremse `=aus-sofort`/`…-sofort`**, nur Server (compose + `deploy/hetzner/.env`; `NEXT_PUBLIC_*` nur wo nötig, dann auch Dockerfile und GHCR-Workflow).
- **Ligaregeln nur befristet** (wenige Spieltage bis höchstens eine Saison) als Stempel, nie dauerhaft im Code; ligaweite Ereignisse treffen alle Teams gleich. Ligaformat vorerst 2×16.
- Gezeigt = gebucht: Anzeige und Buchung lesen dieselbe Funktion.
- **Neue Regel anlegen:** `node scripts/neue-regel.mjs <name> --env OLY_… [--umschlag] [--build-arg] [--trocken]` (Kern `lib/resolve/regel-stempel-kern.ts`); er druckt die verbleibenden Handstellen als Checkliste (`docs/regeln/regel-stempel-vorlage.md`).
