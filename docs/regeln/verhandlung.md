# Transfer-Neubau und Verhandlungen (Stempel-Gerüst V0, 18.12.2026)

Anlass (Chris 18.12.): Verhandlungen und Transfers sollen ein großer Teil der Olympiade werden (Football-Manager-Vorbild). Der Projektmanager hat den Neubau übernommen und baut in **kleinen Scheiben, je Scheibe ein PR mit eigenem Stempel und Rückweg**. Konzept (eine gültige Fassung): `/mnt/project-files/transferwelt/gesamtkonzept.md`, Bau-Reihenfolge Abschnitt 18.

## Was V0 ist

Nur Gerüst, **keine Spielwirkung**; nichts im Spiel ändert sich.

- **Oberschalter** `OLY_VERHANDLUNG` (Server, compose + `deploy/hetzner/.env`), Stempel `seasonState.verhandlungRegel`, Modul `lib/resolve/verhandlung-regel.ts` auf dem Kern `regel-stempel-kern.ts`.
  - leer, `alt`, `aus`: alt (**Standard**). `neu`/`an`: neu (wirkt erst, wenn Folge-Scheiben die Frage `verhandlungNeuFuer(gameState, matchdayId)` stellen).
  - `alt-sofort`: Notbremse, sofort und für jeden Spielstand alt (`verhandlungNotbremse()`).
  - Stempel in den drei Ketten (neues Spiel, Laden, Saisonwechsel) und in `scripts/pruefe-saisonwechsel-stempel.ts`.
- **Anbieterart** (`lib/market/angebot-anbieterart.ts`): `mensch`, `ki-team`, `schatten-klub`; Alt-Daten lesen sich als `ki-team`. Das Angebot als Vorgang gibt es erst mit V1, dort wird das Feld gesetzt.
- Tests: `tests/verhandlung-regel-stempel.test.ts`, `tests/angebot-anbieterart.test.ts`.

## Regeln für alle Folge-Scheiben

- Jede Scheibe hat **einen eigenen Unterstempel** (Namen und Rückweg-Variablen: Konzept Abschnitt 13, z. B. `angebotVorgang` / `OLY_ANGEBOT_VORGANG=alt`, `abloeseModell` / `OLY_ABLOESE_MODELL=alt`) und gilt nur, wenn `verhandlungNeuFuer` wahr ist **und** der eigene Stempel auf neu steht. Unterstempel werden mit `node scripts/neue-regel.mjs <name> --env OLY_…` angelegt, nicht vorab auf Vorrat.
- Wertungs- und Wirtschaftsänderungen starten erst nach der Modell-Rechnung W0 und zuerst als reine Anzeige; Messläufe nur nach Chris' Ja.
- Fingerabdruck der Wertung muss unverändert bleiben.

## Scheiben

- **P1a Ablöse-Modell als Anzeige** (19.12.): `docs/regeln/abloese-modell.md`, Unterstempel `abloeseModell`, Rückweg `OLY_ABLOESE_MODELL=alt`. **P1b** (19.12.): gleiche Anzeige, Formel auf N12 umgestellt (Vertrag erst unter 1 Saison, Bracket halb, Abgabedruck nur Überzählige), kein neuer Stempel.
- **TL1 Transferliste und Spalte Schnäppchen** (19.12.): `docs/regeln/transferliste.md`, Unterstempel `transferlisteRegel`, Rückweg `OLY_TRANSFERLISTE=alt`.
- **H1 Handgeld und Wunschlaufzeit je Stärke** (19.12.): `docs/regeln/handgeld.md`, Unterstempel `handgeldRegel`, Rückweg `OLY_HANDGELD=alt`.
- **KB1a Käufer-Bewertung der KI-Teams** (19.12.): `docs/regeln/kaeufer-gebot.md`, Unterstempel `kaeuferGebot` (Standard alt), Rückweg `OLY_KAEUFER_GEBOT=alt`.
- **G0/G1 Gehalt aus der Lage** (19.12., nur Rechenstellen, kein Spielcode): `docs/regeln/gehalts-modell.md`, Unterstempel `gehaltsModell` (Standard alt), Rückweg `OLY_GEHALTSMODELL=alt`/`alt-sofort`.
- **V4 Forderungs-Aufschläge und L2 Leistung bei Verlängerung** (19.12.): `docs/regeln/forderung-aufschlag.md`, Unterstempel `forderungAufschlag` (`OLY_FORDERUNG_AUFSCHLAG`) und `verlaengerungLeistung` (`OLY_VERLAENGERUNG_LEISTUNG`), Standard alt.
- **T1 Schatten-Welt** (19.12.): `docs/regeln/schatten-welt.md`, Stempel `schattenWelt` (`OLY_SCHATTEN_WELT`, Standard AN, `alt` löst die Welt am Saisonwechsel auf), eigener Schalter, nicht an `OLY_VERHANDLUNG` gebunden (keine Verhandlungswirkung, nur Daten, Wirtschaft und Entwicklung).
