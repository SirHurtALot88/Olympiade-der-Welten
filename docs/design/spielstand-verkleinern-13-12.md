# Spielstand verkleinern (O25), Messung und Plan, 13.12.

Auftrag (Chris, 13.12.): Der Spielstand wächst je Saison um etwa 9 MB. Wachstum deutlich senken, ohne Daten zu verlieren,
Chris' laufenden Spielstand sicher mitnehmen. Gemessen am Live-Abbild (Branch `live-save`, Stand 09.12.), nur an Kopien.
Messwerkzeug: `node scripts/messe-spielstand-blob.mjs <abbild.sqlite> [saveId]`.

## Messung

- Datenbank 240 MB, 7 Spielstände. **Chris' aktiver Stand CF1** (Saison 1, Spieltag 6) macht davon rund 20 MB aus:
  `season_states` 9,5 MB, `game_metadata` 2,4 MB, `players` 8,5 MB. Die anderen sechs sind alte Test- und Probespiele
  (zusammen etwa 220 MB, vier davon in Saison 2 mit 14,5 bis 17 MB je `season_states`).
- Der große Blob ist `season_states` (ein JSON je Spielstand). Er wird bei **jedem** Speichern ganz neu geschrieben
  (`replaceSingleton`), das Laden und Speichern kostet je etwa 0,5 bis 0,8 s.
- **Was wächst** (Saison-2-Stand, 17,0 MB): `persistedSeasonDerivations` 5,8 MB (Punkteliste `ledger` 1,9), `seasonSnapshots` 3,5
  (darin die Leistungsliste `playerPerformances` **doppelt**, 0,66 MB je Kopie), `injuryEvents` 2,4 (5032 Einträge, **99 % „gesund“**),
  `playerDisciplinePerformances` 1,7, `lineupDrafts` 0,7. `game_metadata` wächst um etwa 2 MB je Saison, `players` bleibt bei 8,5 MB.
- **Das JSON ist extrem wiederholend** (lange Ids, gleiche Feldnamen): gepackt (gzip) wird 17,0 MB zu 1,6 MB und 9,5 MB zu 1,1 MB,
  also etwa ein Zehntel. Packen kostet 0,1 s, Entpacken 0,03 s.

## Plan in kleinen Schritten

1. **Gepackte Ablage von `season_states`** (dieser PR). Lesen versteht Text und gepackt, Schreiben packt nur bei Schalter
   `OLY_BLOB_ABLAGE=gz`, **Standard bleibt Text**. Am echten Abbild (CF1 und der 17-MB-Stand) geprüft: Speichern, frisch Laden,
   Spielstand unverändert (Tests und `scripts/pruefe-blob-ablage-am-abbild.ts`).
2. **Standard auf gepackt stellen** (**erledigt 14.12.**, `blobAblageModus`: leer = gepackt, nur `OLY_BLOB_ABLAGE=text` schreibt Text; kleiner Folge-PR, erst wenn Schritt 1 auf dem Server läuft). Chris' Stand wandert beim
   nächsten normalen Speichern von selbst, ohne Handgriff und ohne Spielstand zurückzuspielen. Wachstum der Zeile: etwa 1 MB je Saison statt 9.
3. **`game_metadata` packen** (etwa minus 2 MB je Spielstand): vorher `json_extract` in `save-retention.ts`, `save-backup.ts`,
   `overwrite-save-from-source-db.ts` auf ein Lesen über den Codec umstellen.
4. **Optional, nur wenn Speicher oder Netz noch drücken:** den Inhalt selbst verschlanken (doppelte Leistungsliste, gesunde
   Verletzungswürfe, `seasonSnapshots` in eine eigene Tabelle je Saison). Das ändert die Form des Spielstands, berührt Leser (Rekordbuch, Saisonrückblick)
   und gehört deshalb in eigene PRs mit Fingerabdruck-Prüfung. Im Arbeitsspeicher und im Netz bleibt der Blob bis dahin so groß wie heute
   (das Netz ist schon per gzip auf etwa ein Zehntel gepackt, `stabilitaet-07-12.md` Abschnitt 6).

**Alte Spielstände löschen (Chris, 13.12.: „alles außer CF1 kann weg“):** `scripts/loesche-alte-spielstaende.ts` über
`deploy/hetzner/alte-spielstaende-loeschen.sh` (Liste, `--apply`, `--zurueck`). An einer Kopie des Abbilds: 6 Spiele gelöscht, Datei 240 MB → 33 MB,
`integrity_check` ok, `getActiveSave` für Chris und Franky liefert danach CF1. Der alte Zeiger von Franky auf sein Spiel vom 30.7. wird entfernt.
Die Datei schrumpft nur durch `VACUUM`, freie Seiten werden sonst nur wiederverwendet.

## Sicherheit und Rückweg

- Jede Zeile trägt ihre Form selbst (gzip-Kopf `1f 8b`), es gibt keinen Stempel im Spielstand und keine Umstellung per Hand.
- **Reihenfolge ist wichtig:** erst ein Image ausrollen, das gepackt **lesen** kann (Schritt 1), erst danach das Schreiben einschalten (Schritt 2).
  Ein Image von vor Schritt 1 kann gepackte Zeilen nicht lesen; nach Schritt 2 darf man also nicht auf ein älteres Image als Schritt 1 zurückgehen.
  Wer es doch muss: erst `OLY_BLOB_ABLAGE=text` setzen und einmal speichern lassen.
- Rückweg des Schreibens: `OLY_BLOB_ABLAGE=text` in `deploy/hetzner/.env`, der nächste Speichervorgang schreibt wieder Text.
- Der Fingerabdruck der Wertung bleibt, `GameState` ändert sich nicht (Probe: ganzer Spielstand nach Text-Speichern und nach gepacktem Speichern gleich, bis auf den Zähler `saveVersion`).
- Werkzeuge, die `season_states` selbst lesen (Skripte), verstehen jetzt beides. Eigene SQL-Abfragen auf `season_states.payload_json` brauchen
  `lib/persistence/blob-ablage.ts` (Python: `gzip.decompress`, wenn der Wert `bytes` ist).
