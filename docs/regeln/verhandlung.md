# Transfer-Neubau und Verhandlungen (Stempel-Gerüst V0, 18.12.2026)

Anlass (Chris 18.12.): Verhandlungen und Transfers sollen ein großer Teil der Olympiade werden (Football-Manager-Vorbild). Der Projektmanager hat den Neubau übernommen und baut in **kleinen Scheiben, je Scheibe ein PR mit eigenem Stempel und Rückweg**. Konzept (eine gültige Fassung): `/mnt/project-files/transferwelt/gesamtkonzept.md`, Bau-Reihenfolge Abschnitt 18.

## Was V0 ist

Nur Gerüst, **keine Spielwirkung**; nichts im Spiel ändert sich.

- **Oberschalter** `OLY_VERHANDLUNG` (Server, compose + `deploy/hetzner/.env`), Stempel `seasonState.verhandlungRegel`, Modul `lib/resolve/verhandlung-regel.ts` auf dem Kern `regel-stempel-kern.ts`.
  - leer, `neu`, `an`: neu (**Standard seit 19.12.**, Chris will testen). `alt`/`aus`: alt (Rückweg). Die Folge-Scheiben stellen die Frage `verhandlungNeuFuer(gameState, matchdayId)`.
  - `alt-sofort`: Notbremse, sofort und für jeden Spielstand alt (`verhandlungNotbremse()`).
  - Stempel in den drei Ketten (neues Spiel, Laden, Saisonwechsel) und in `scripts/pruefe-saisonwechsel-stempel.ts`.
- **Anbieterart** (`lib/market/angebot-anbieterart.ts`): `mensch`, `ki-team`, `schatten-klub`; Alt-Daten lesen sich als `ki-team`. Das Angebot als Vorgang gibt es erst mit V1, dort wird das Feld gesetzt. Seit 20.12.: Vorgang V1 in `docs/regeln/angebote.md` (Stempel `angebotVorgang`).
- Tests: `tests/verhandlung-regel-stempel.test.ts`, `tests/angebot-anbieterart.test.ts`.

## Regeln für alle Folge-Scheiben

- Jede Scheibe hat **einen eigenen Unterstempel** (Namen und Rückweg-Variablen: Konzept Abschnitt 13, z. B. `angebotVorgang` / `OLY_ANGEBOT_VORGANG=alt`, `abloeseModell` / `OLY_ABLOESE_MODELL=alt`) und gilt nur, wenn `verhandlungNeuFuer` wahr ist **und** der eigene Stempel auf neu steht. Unterstempel werden mit `node scripts/neue-regel.mjs <name> --env OLY_…` angelegt, nicht vorab auf Vorrat.
- Wertungs- und Wirtschaftsänderungen starten erst nach der Modell-Rechnung W0 und zuerst als reine Anzeige; Messläufe nur nach Chris' Ja.
- Fingerabdruck der Wertung muss unverändert bleiben.

## Scheiben

- **P1a Ablöse-Modell als Anzeige** (19.12.): `docs/regeln/abloese-modell.md`, Unterstempel `abloeseModell`, Rückweg `OLY_ABLOESE_MODELL=alt`. **P1b** (19.12.): gleiche Anzeige, Formel auf N12 umgestellt (Vertrag erst unter 1 Saison, Bracket halb, Abgabedruck nur Überzählige), kein neuer Stempel.
- **TL1 Transferliste und Spalte Schnäppchen** (19.12.): `docs/regeln/transferliste.md`, Unterstempel `transferlisteRegel`, Rückweg `OLY_TRANSFERLISTE=alt`.
- **H1 Handgeld und Wunschlaufzeit je Stärke** (19.12.): `docs/regeln/handgeld.md`, Unterstempel `handgeldRegel`, Standard neu seit 19.12., Rückweg `OLY_HANDGELD=alt`.
- **Laufzeit als Tendenz** (20.12.): `docs/regeln/laufzeit-tendenz.md`, Unterstempel `laufzeitTendenz` (Standard neu seit 20.12.), Rückweg `OLY_LAUFZEIT_TENDENZ=alt`. Keine harte Ablehnung durch die Laufzeit mehr, Fit und Teamruf wirken als Hebel.
- **KB1a Käufer-Bewertung der KI-Teams** (19.12.): `docs/regeln/kaeufer-gebot.md`, Unterstempel `kaeuferGebot` (Standard neu seit 19.12.), Rückweg `OLY_KAEUFER_GEBOT=alt`.
- **V4 Forderungs-Aufschläge und L2 Leistung bei Verlängerung** (19.12.): `docs/regeln/forderung-aufschlag.md`, Unterstempel `forderungAufschlag` (`OLY_FORDERUNG_AUFSCHLAG`) und `verlaengerungLeistung` (`OLY_VERLAENGERUNG_LEISTUNG`), Standard neu seit 19.12.
- **G0/G1 Gehalt aus der Lage** (19.12., nur Rechenstellen, kein Spielcode): `docs/regeln/gehalts-modell.md`, Unterstempel `gehaltsModell` (Standard alt), Rückweg `OLY_GEHALTSMODELL=alt`/`alt-sofort`.
- **T1 Schatten-Welt** (19.12.): `docs/regeln/schatten-welt.md`, Stempel `schattenWelt` (`OLY_SCHATTEN_WELT`, Standard AN, `alt` löst die Welt am Saisonwechsel auf), eigener Schalter, nicht an `OLY_VERHANDLUNG` gebunden (keine Verhandlungswirkung, nur Daten, Wirtschaft und Entwicklung).

## Standard seit 19.12. (Chris: „Wirtschaft an“, zum Testen)

Auf `neu` stehen jetzt (Code-Vorgabe **und** compose-Standard, Rückweg je Schalter `=alt`): Oberschalter `OLY_VERHANDLUNG`, `OLY_KAEUFER_GEBOT`, `OLY_GEHALTSKURVE`, `OLY_FORDERUNG_AUFSCHLAG`, `OLY_VERLAENGERUNG_LEISTUNG`, `OLY_HANDGELD`. Schon vorher `neu`: `OLY_ABLOESE_MODELL`, `OLY_TRANSFERLISTE`, `OLY_TRANSFER_MITTE`. Notbremse für alles: `OLY_VERHANDLUNG=alt-sofort`.
- **Wann greift es:** neues Spiel ab Saison 1; laufender Spielstand ab dem nächsten gewerteten Spieltag (gebuchte Spieltage behalten `alt`); Gehaltskurve und Forderungs-Aufschläge nur für NEUE Verträge und Verlängerungen.
- **Noch nicht an (nicht auf main):** `transferWechsel` (#2562), `transferImmer` (#2600), `kiVormerken` (#2604), `kaeuferVerfuegbarkeit` (#2573), `gehaltsModell` (#2598, Draft), Spielervermittler (#2601), Markt-Monitor (#2608), Ruf (#2566). Sie bekommen den Standard `neu`, wenn sie gemergt sind.
- Eine nicht leere Zeile in `deploy/hetzner/.env` auf dem Server überstimmt den compose-Standard.
- **KB1b Verfügbarkeit, Ersatz-Deckel, Gelegenheitskauf, Abgabedruck** (19.12.): `docs/regeln/kaeufer-gebot.md` (Teil KB1b), Unterstempel `kaeuferVerfuegbarkeit` (Standard neu seit 19.12.), Rückweg `OLY_KAEUFER_VERFUEGBARKEIT=alt`.

## Obergrenze der Forderung (28.12., Stempel `forderungsGrenze`, Rückweg `OLY_FORDERUNGS_GRENZE=alt`)

Chris 28.12. wörtlich: „Und ja, die KI soll nicht über das Zweifache verlangen. Bei teuren Spielern ist ja das 1,6-fache schon super viel. Und guck mal, wenn jemand 50 Millionen kostet und ich soll 80 zahlen, das ist sehr unwahrscheinlich, aber kann schon passieren. Aber wenn jemand 50 kostet und ich soll, nicht 120 zahlen, will ich das eher nicht machen.“

- Eine KI (Ligaklub, Auslandsklub, delegiertes Team) verlangt und gegenfordert mit allen Zuschlägen zusammen nie mehr als 2 × Marktwert; ab 25 C gleitet die Grenze herunter, ab 50 C sind es 1,6 × (`lib/market/forderungs-obergrenze.ts`). Das ist ausdrücklich eine harte Grenze.
- Leistungsträger: der Aufschlag folgt jetzt auch dem Vertrag (letztes Jahr rund 1,9 ×, Winter rund 1,6 ×).
- Ausnahmen: Wunschpreis und Gegenforderung eines Menschen; Ausstiegsklausel und Rückkaufrecht (vertraglich vereinbarte Beträge, keine Forderung).
- Wann es greift: neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten gewerteten Spieltag.
