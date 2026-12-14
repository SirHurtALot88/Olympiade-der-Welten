# Fachregeln: Verzeichnis

Vollständiges Verzeichnis der Fachregeln (aus der Wurzel-`CLAUDE.md` hierher verschoben am 14.12., wörtlich). Die Wurzel hat nur eine Kurztabelle. Neue Fachdatei hier und in der Wurzel-Tabelle eintragen. Nur die Datei zum Thema lesen.

## Fachregeln (nur lesen, wenn das Thema dran ist)

| Thema | Datei | Wann lesen |
|---|---|---|
| Abnahme (rho, Pp), Matrix-Sperre, Spieldauer, Format-Varianten, Breaking, Fingerabdruck und Rückwege | `docs/regeln/abnahme-arena.md` | jede Änderung an Wertung, Mechanik, Rezept, Format, Dauer, Arena-Engine |
| Form, Moral, Formkarten, Verletzung, PP-Skala, Training, Entwicklung, Vorlieben | `docs/regeln/wertung-spieler.md` | alles, was Spielerwerte, Form oder Training berührt |
| Finanzen, KI-Kauf, Verträge, Sponsoren, Marketing, Arena-Einnahmen, Medaillen, Feier, Scouting-Nebel | `docs/regeln/wirtschaft.md` | alles mit Geld, Transfers, Verträgen, Sponsoren |
| PixelLab: Figuren, Animationen, Assets, Bestellregeln, Reserve | `docs/regeln/pixellab.md` | jede Bestellung, jedes neue Bildasset |
| Stil, Mockup-Abgleich, Sichtprüfung, Zielbildschirme, Schrift, Rangregel | `docs/regeln/ui-stil.md` | jeder Seiten-, HUD- oder Arena-Bau |
| Sicht-Wächter (Bild = Wertung): Nähe, Blick, Kamera, Weg, Spur, neue Disziplin anschließen | `docs/regeln/sicht-waechter.md` | jede Disziplin-Abnahme, jede Änderung an Kontakt, Kamera, Blickrichtung |
| Server, Spielstände, Meldungen, Spiegel, Deploy, Volumes, Zurückspielen, Kader auffüllen | `docs/regeln/server-betrieb.md` | jeder Zugriff auf Server, Spielstände, Deploy |
| Modelle, Mehrspieler, PR/Merge, CI-Weiche | `docs/regeln/arbeitsweise.md` | Mehrspieler-Bezug, Mergen, neuer CI-Job |
| ESLint-Regeln aus dieser Datei (Altlastliste, Job `oly-lint`) | `docs/regeln/lint-regeln.md` | wenn `oly/*` meldet oder eine Altlast abgebaut wird |
| Vorlage für neue Regel-Stempel | `docs/regeln/regel-stempel-vorlage.md` | jede neue Spielregel |
| Bereichs-Steckbriefe (Ziel, Leitplanken, Verbote je Bereich); Auftrag bauen: `node scripts/agent-auftrag.mjs <bereich> "<aufgabe>"`, Grundregeln `docs/regeln/agent-grundregeln.md` | `docs/bereiche/README.md` | vor jedem Agentenauftrag; Agenten lesen nur ihren Steckbrief |
| Sicherungskopie in der Dropbox (täglich, Mirror, Spielstand, Konfig, Wiederherstellen) | `docs/regeln/backup.md` | Backup-Skript, Wiederherstellung, Dropbox-Platz |
| Verlauf, Überholtes, Herleitungen (nie automatisch geladen) | `docs/CLAUDE-ALT.md` | nur zum Nachschlagen |

Unterordner-`CLAUDE.md` (automatisch geladen, sobald dort gelesen wird) verweisen auf dieselben Dateien: `public/mockups/`, `lib/foundation/battle-arena/`, `app/foundation/discipline-stage/`, `app/foundation/`, `lib/resolve/`, `lib/finance/`, `lib/ai/`, `lib/contracts/`, `lib/sponsors/`, `deploy/hetzner/`, `scripts/`.
