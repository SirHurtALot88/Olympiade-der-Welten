# Stimmen-Dienst für den Arena-Kommentar (31.12.)

Der Server spricht einen fertigen Satz mit Fish Audio (`s3-pro`) und liefert den Ton. Welcher Satz wann kommt,
entscheidet die Gesprächsregie; dieser Baustein weiß davon nichts.

## Schnittstelle für Regie und Einlauf (in der Arena-Engine, `arena-engine/70-05-kommentar-stimme.js`)
- Satz: `{sprecher:"gorrak"|"vex"|"kobold", stimmung:"neutral"|"begeistert"|"wuetend"|"trocken"|"ruhig", text, tSpiel}`
  (`stimmung` auch `""`, `excited`, `angry`, `deadpan`, `calm`; `abS` statt `tSpiel` geht auch)
- `stimmeVorausladen(saetze, jetztS)`: fordert nur an, was in den nächsten 30 s dran ist. Regelmäßig rufen.
- `await stimmeHolen(satz)`: `{url, dauerMs}` oder `null`. Bei `null` still weiter oder alte Aufnahme.
- `stimmeAbbrechen()`: offene Anforderungen beenden (Abbruch, Stumm und Kommentar aus rufen es schon).
- Abspielen mit `bkPegel(x,"kommentar")`. Text höchstens 220 Zeichen, Regie-Marken setzt der Dienst.

## Server
`POST /api/kommentar/stimme` (nur angemeldete Mitspieler) → WAV oder 204 mit `X-Stimme-Grund`
(`aus`, `grenze`, `tonhoehe`, `fehler`, `abgebrochen`). `GET` liefert den Zähler.
Ton und Zähler liegen neben dem Spielstand im Ordner `kommentar-stimme/` (Volume `oly-data`).

## Kostenbremse
- Gebucht wird vor dem Aufruf, 15 $ je Million Bytes. Grenzen: 0,40 $ je Tag (Berlin), 2 $ in 7 Tagen.
- Derselbe Satz wird einmal bezahlt (zweites Ansehen, zu zweit). Speicher höchstens 200 MB und 60 Tage.
- Vex über 230 Hz: einmal neu, sonst Satz weglassen (wird gemerkt). Nach einem Fehler 60 s Pause.
- Nichts wird angefordert bei Kommentar aus, „Alles stumm“, Regler 0 oder Schnellsimulation.

## Einschalten
In `deploy/hetzner/.env`: `FISH_API_KEY=…` und `OLY_KOMMENTAR_STIMME=an`. Rückweg: Variable leeren.
Ohne Schlüssel oder ohne Login (PC-Start, Tests) bleibt alles still wie bisher.
