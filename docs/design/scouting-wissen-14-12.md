# Scouting-Wissen für alle Gesichteten (14.12.)

Chris, 14.12.: „Ein Spieler kann nicht passen, dann ist er kein Fund, aber ich weiß trotzdem x % von ihm.“ „Wissen bleibt erhalten, verschwimmt nur wieder über die Seasons.“ „Eigene Spieler, die man verkauft, kennt man erstmal zu 100 %.“

## Was sich ändert (gilt nur mit Stempel `scoutAuftragRegel` „neu“, Rückweg `OLY_SCOUT_AUFTRAEGE=aus`)

- **Jede Sichtung bringt den Kurzbericht** (25 Sicherheit, 5er-Bereiche statt 10er), auch wenn der Spieler nicht passt. Der Record trägt dann `grund` (`art:schluessel:schwelle` des verfehlten Ziels). Nur Funde reifen weiter (bis 50). Das Wissen hängt am Spieler und zählt für alle Aufträge, die Wunschliste, die Anzeige und die KI-Sicht (`lib/ai/ki-nebel.ts`).
- **Kein Neustart zur Saison.** Funde, „knapp daneben“, „Passt nicht“ und Records bleiben. Aus `gesichtet` fallen nur Spieler, die ganz vergessen sind (dann kann der Scout sie neu sichten).
- **Verblassen** (`lib/scouting/scout-wissen.ts`, Zahlen in `scout-auftrag-tabelle.ts`): je 0,8 Saison ohne neue Sichtung geht eine Wissensstufe (25 Sicherheit) verloren, stufenweise breitere Bereiche. Funde in der Fundliste werden vom Auftrag gepflegt (Stempel frisch beim Reifen). Gilt für Mensch und KI gleich.
- **Verkaufte eigene Spieler** (Verkauf oder Vertragsende laut `transferHistory`) kennt man zunächst exakt (Stufe 5), die Stufe verblasst wie oben. Abgeleitet, kein neuer Zustand im Spielstand (`scoutEhemaligenStufe`).
- **Speicher:** Kurzberichte höchstens `SCOUT_KURZBERICHT_MAX` (60) je Team, ganz Verblasstes fällt weg; neue Felder am Record nur `sichtJahr`, `sichtSpieltag`, `grund`.
- **Beenden, Ändern, „Passt nicht“, Verdrängen** nehmen den Spieler aus der Fundliste, nie sein Wissen.
- **Seite „Aufträge“:** Gruppe „Weitere Gesichtete“ unter den Funden (Spalte „Gesucht“ zeigt den Grund).

## Messung (32 Teams, je ein offener Auftrag, Büro wie im Abbild, 3 Saisons à 20 Spieltage): `scripts/miss-scout-wissen.ts`

Records je Team: 20 nach Saison 1, rund 33 nach Saison 2, rund 28 nach Saison 3 (Gleichgewicht aus Sichtung und Verblassen), alle Teams zusammen etwa 250 bis 290 KB Roh-JSON. Büro 5 (Tempo 3, vier Aufträge) stößt an die Obergrenze von 60 je Team.
