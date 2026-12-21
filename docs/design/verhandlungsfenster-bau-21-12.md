# Verhandlungsfenster: Stand Bau (21.12.)

Vorlage: `docs/design/verhandlungsfenster-fm-21-12.md` und Mockup `public/mockups/verhandlungsfenster-fm-21-12.html` (PR #2877).

Gebaut: `VerhandlungsFenster.tsx` (Fenster über dem Profil, drei Spalten, Esc schließt) mit Einstieg `VerhandlungsStart` im Vertrag-Tab (ersetzt dort den kleinen Kasten, öffnet auf „Verhandeln“),
linke Spalte `VerhandlungUeberblick.tsx` (nur lesen, Nebel als Spanne, „Bei uns“ gegen das aktive Team) mit Rechnung `lib/market/verhandlung-ueberblick.ts`, CSS `verhandlungsfenster.css` (aus dem Mockup, Maße über `--u`).
Mitte: das heutige `AngebotMachen` unverändert (Klausel-PRs #2864/#2869/#2872 waren nicht auf main, daher kein Klub-/Spieler-Block). Rechts: Verlauf der eigenen Gebote als Zeilen; Paket steht noch im Angebot.
Team-Fit ist ein Wort aus der Zahl der Disziplinen, in denen er sicher unter unsere besten sechs käme (nicht die Fit-Zahl des Wechselwillens). Harness: `scripts/aufnahme-verhandlungsfenster.mjs`.
Offen: Scheiben 3 bis 7.
