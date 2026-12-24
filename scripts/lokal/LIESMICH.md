# Olympiade auf dem eigenen PC (Probe)

1. `Olympiade-lokal.cmd` speichern und doppelklicken. Meldet Windows „Der Computer wurde durch Windows geschützt“: **Weitere Informationen**, dann **Trotzdem ausführen**.
2. Beim ersten Mal dauert es (Download rund 1 GB, dann Bauen). Rund 8 GB freier Platz.
3. Auswahl: **Enter** spielen, **Z** spielen mit Stoppuhr, **W** Stoppuhr auf der Website, **M** automatisch messen.

Gespielt wird mit einer **Kopie** des Spielstands. Nichts geht zurück auf den Server, die Website bleibt wie sie ist.
Alles liegt in `%LOCALAPPDATA%\OlyLokal` (Ordner löschen = weg). Messergebnisse: Unterordner `messung`.

**Stoppuhr:** je Klick `gesamt = Server + Übertragung + Anzeige`. Server = der Spielserver rechnet, Übertragung = Daten unterwegs, Anzeige = der Browser baut das Bild.
**Ruckeln in der Arena:** dort gibt es den Aufzeichner (Knopf oder **Umschalt+P**), die Datei in den Chat legen.

Technik: `lokal.ps1` holt Node und Git (tragbar), `start.mjs` baut und startet, Schalter wie in `deploy/hetzner/docker-compose.yml` (`server-schalter.mjs`).
Werte, die nur in der `.env` auf dem Server stehen, kennt die lokale Fassung nicht. Unter Linux: `node scripts/lokal/start.mjs --ordner /tmp/oly --modus messen`.
