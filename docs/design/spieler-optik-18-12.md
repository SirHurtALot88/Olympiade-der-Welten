# Spieler-Optik: Beschreibung aller Porträts (18.12.)

**Was:** `data/generated/spieler-optik.json` (Objekt: Spieler-id → Felder) beschreibt die Optik von 2.983 Spielern nach ihrem Repo-Porträt (`public/portraits/`). Gedacht als Datengrundlage für DB, KI-Draft, Kommentar und Marketing. Am Spiel ändert das nichts, es liest niemand im Spiel.

**Felder je Spieler:** strukturiert (wesen, wesenFrei, geschlecht, koerperbau, groesse, gesicht, mimik, haareKopf, ruestung{art,gewicht,details}, waffen[], kleidung, farben, pose, wirkung, hintergrund, besonderheiten, schlagworte, sicherheit, alter, bildstil, wiedererkennung, fanWirkung) plus `detail` mit 12 Fließtext-Abschnitten (gesamteindruck, stil, groesseStatur, gesicht, haareKopfschmuck, mimik, gestikPose, ruestung, kleidung, waffenGegenstaende, farbenLichtHintergrund, ausstrahlungCharakter). Format und kontrolliertes Vokabular: `docs/design/spieler-optik-anleitung-18-12.md`.

**Regeln der Beschreibung:** nur beschreiben, was im Bild zu sehen ist (nicht aus dem Namen raten); keine Spielrolle, Kampfweise, Stärke oder Schwäche (die echten Werte stehen anderswo); Deutungen nur als Vermutung; keine Leerfloskeln.

**Entstehung:** 120 Stapel zu 25 Spielern (der letzte mit 8), je ein Sonnet-Subagent, der jedes Bild einzeln angesehen hat; danach Prüfer (Felder, Vokabular, Vollständigkeit, `detail` 250 bis 450 Wörter). Geprüft: 2.983 von 2.983 Einträgen, keine Doppelten, alle Vokabularfelder gültig. `detail` im Schnitt 337 Wörter.

**Güte:** `sicherheit` hoch 2.464, mittel 518, niedrig 1 (Morak). Bei mittel ist meist das Gesicht verdeckt oder das Wesen unklar.

**Lücken und Auffälligkeiten:**
- `player-2676-peacock` hat kein Repo-Porträt (nur ein Mac-Pfad in `playerPortraitOverrides.ts`) und ist **nicht** enthalten.
- `king-cern.jpg` und `empress-kaela.jpg` sind byte-identisch (das Bild zeigt einen Mann); beide Einträge nach dem Bild beschrieben, das Kaela-Bild müsste ersetzt werden.
- `player-0115-hydra` hat 243 Wörter `detail` (unter 250), `player-0402-thorgara` 480 (über 450); sonst innerhalb der Grenzen.
- „Jade Skull“ zeigt eine weißhaarige Priesterin, keinen Schädel; beschrieben ist das Bild.

**Nutzung:** Die Datei ist 10 MB und wird zur Laufzeit nirgends geladen. Wer sie braucht, liest sie in Skripten (z. B. KI-Draft-Lauf), nicht im Client-Bundle.

**In der Datenbank (21.12.):** Tabelle `player_optik` (Schlüssel Spieler-ID, `payload_json` = Eintrag aus der Datei), globaler Katalog wie `player_baseline_catalog`, gilt für alle Spielstände. Geladen beim Serverstart (`server.ts` → `lib/persistence/spieler-optik-db.ts`, `ladeSpielerOptikInDb`), nur wenn sich die Datei geändert hat (Hash in `player_optik_quelle`); Abfrage `holeSpielerOptik(db, playerId)`. Die JSON-Datei bleibt die einzige Quelle: neue oder geänderte Beschreibungen nur dort eintragen, der nächste Serverstart übernimmt sie.
