# Kartenschmiede

Karten-Generator für Age of Fantasy Quest: Artwork hochladen, Werte eintragen, Karte erzeugen.
Läuft in der App unter **`/kartenschmiede`** (hinter demselben Login wie das Spiel).

| Datei | Inhalt |
|---|---|
| `seite.html` | Aufbau und Aussehen der Seite, sechs Seltenheitsrahmen |
| `regeln.js` | Seltenheiten, Schmiede-Formel (Punkte) und Duell-Simulator, ohne DOM, getestet in `tests/kartenschmiede.test.ts` |
| `katalog.js` | Tags, Fraktionen und Grundbestand der Datenbank (Fähigkeiten, Zauber, Gegenstände, Waffen); eigene Einträge liegen auf dem Server |
| `generator.js` | Würfelt Waffen, Gegenstände, Fähigkeiten und Zauber passend zur Seltenheit, bepreist nach der Formel |
| `datenbank.js` | Reiter „Datenbank“: Suche, Typ- und Tag-Filter, Generator, eigene Einträge |
| `app.js` | Reiter „Karten“: Werkstatt, Baukasten, Fähigkeiten-Datenbank, Simulator, Speichern, Karte als Text |
| `gruppe.js` | Reiter „Gruppe“: Helden-Lineups mit Budget, Fähigkeiten je Mitglied, Wellengröße, Druck |
| `szenarien.js` | Reiter „Szenarien“: Kampagne Moosgrab (Map 1–5 mit Tischskizze, Spielleiter-Blatt, Folgen), Zusatzmissionen aus Schauplatz × Ziel × Komplikation mit Alarmstufe, Gelände nach OPR, Tische bis 120 × 80 cm. Ohne DOM, getestet |
| `szenarien-ui.js` | Oberfläche dazu: Spieler- und Spielleiter-Ansicht (ohne Spoiler), Tischkarte als SVG, Wellenpunkte aus einer Gruppe, A4-Druckbogen, Speichern unter `kartenschmiede/szenarien/` |
| `spiel-motor.js` | Motor des Reiters „Spielen“: spielt eine Map als Schrittgraph ab (Bedingungen, Flags, Leisten, Runden, Ereignisse, Antwortwahl, Gegner mit verdeckten Zustandsstufen, Rückgängig; „Was bisher geschah“ aus `rueckblick.saetze` der Map: Sätze in „ihr“-Form mit `wenn`-Bedingung, wandert über `uebernahme.bisher` in die nächste Map). Ohne DOM, getestet |
| `spiel.js` | Reiter „Spielen“: Spielleiter-Schirm mit Schrittkarte, Vorlesetexten, NPC-Fenster, Audio-Cues (Upload unter `kartenschmiede/audio/`), Gegnerspalte mit +1/+2 und Spielstand unter `kartenschmiede/spielstaende/`. Tasten: Leertaste weiter, Backspace zurück, 1–4 Antwort, R Runde, A Cue, Tab/+/− Gegner |
| `kampagnen/<kampagne>/mapN.json` | Spieldaten je Map für den Reiter „Spielen“ (Moosgrab Map 1 und 2). Felder neben Schritten und Ereignissen: `probe` (Stufen ab 3/5 nach dem Wurf), Leisten-`schwellen`, Gegner-`tod`/`zusatz`/`info`, `lage` (Ziele, Flucht, Sonderregeln), `rundenwurf`, `tischplan`; Entfernungen in Kartenbreiten und Kartenlängen statt Zoll. Neue Maps in `lib/kartenschmiede/seite.ts` unter `SPIELMODUS_MAPS` eintragen. Konzept: `docs/design/moosgrab-spielmodus-konzept.md` |
| `spieler.html` | Spieleransicht für Handy und Tablet unter `/kartenschmiede/spieler`: Heldenkarte, LP-Zähler, vier Aktionswürfel (W6-Wurf, „Einsetzen“ nimmt den schwächsten Würfel, der für die Stufe 3+/5+/6 reicht), Fähigkeiten. Zustand nur lokal im Gerät. Ohne Kampagnentext |
| `sammlung.js`, `sammlung/` | Reiter „Sammlung“: jede Mini mit Foto, Malstatus (unbemalt, grundiert, bemalt), Rolle, Maps und Karte, dazu Bedarf je Map. Startbestand und Fotos im Repo (`sammlung/bestand.json`, `sammlung/fotos/<id>.jpg`, gepflegt mit `scripts/sammlung-eintrag.mjs`), Änderungen im Browser liegen im Volume und gewinnen je Id. Liste mit ETag, Fotos einzeln und lange zwischengespeichert. Maps nur als Nummern, keine Rollen (Spoiler). Code `lib/kartenschmiede/sammlung.ts`, Test `tests/kartenschmiede-sammlung.test.ts` |
| `charaktere.js` | Tabelle „Fertige Charaktere“ unter dem Erstellen: Vorlagen und gespeicherte Karten, sortier- und filterbar |
| `assets/`, `fonts/` | Beispielbilder aus Chris' Einheiten-Tabelle, Schriften (SIL OFL, über Fontsource) |
| `vendor/html-to-image.js` | PNG-Export (MIT, Version 1.11.11) |
| `comfyui/` | Workflows und Skript, um aus einem Mini-Foto lokal ein Artwork zu machen |

`lib/kartenschmiede/seite.ts` setzt alles zu einer HTML-Seite zusammen. Gespeicherte Karten liegen als JSON
in `kartenschmiede/` neben der SQLite, auf Hetzner also im Volume `oly-data`.

Eigenständige Datei ohne Server: `npx tsx scripts/kartenschmiede-eigenstaendig.ts kartenschmiede.html`

## Server-Technik (Stand 18.12.)

- **Maps** kommen im Server-Betrieb nicht mehr in der Seite, sondern erst beim Öffnen des Reiters „Spielen“ über `GET /api/kartenschmiede/maps` (ETag). Die eigenständige Datei bettet sie weiter ein.
- **Seite und Maps** antworten mit ETag, ohne Änderung kommt 304.
- **Überschreibschutz:** `PUT` auf Karten, Gruppen, Szenarien und Spielstände nimmt optional `basis` (den Zeitstempel vom Laden). Weicht er ab, antwortet der Server 409 mit `von` und `um`, nichts wird überschrieben. Karten und Gruppen zeigen dazu eine Wahl im Browser.
- **Papierkorb:** Löschen verschiebt nach `<art>/_papierkorb/<id>.<zeit>.json`; Wiederherstellen = Datei zurückkopieren.

## Spoilerschutz (Spielleitung und Mitspielende)

- **Franky und Ramona sind Spieler** (`rolleVon` in `lib/kartenschmiede/besitzer.ts`), alle anderen Spielleitung. Der Server sperrt Spielern Maps, Szenarien, Gruppen, Spielstände, Audio, Sammlung und die Beispielbilder (403), liefert nur Heldenkarten samt Vorschaubild (Gegner- und Gefährtenkarten: 404) und lässt sie nur Heldenkarten speichern oder löschen. `/kartenschmiede` liefert Spielern eine eigene Fassung ohne Szenarien, Gruppen, Spielmodus, Sammlung, Gegner-Vorlagen und Moosgrab-Fähigkeiten (Blöcke `// @spoiler-anfang`/`@spoiler-ende` und Zeilen `// @spoiler-zeile` in `app.js` und `katalog.js` werden herausgeschnitten, `ohneSpoiler` in `seite.ts`); der Seiten-Zwischenspeicher und der ETag sind je Fassung getrennt. Neue Moosgrab-Inhalte im Kartenbauer gehören in solche Blöcke. Test: `tests/kartenschmiede-spieler.test.ts`.

- **Leichtgewicht (Stand 28.12.):** Die Seite ist im Server-Betrieb rund 1 MB statt 2,4 MB: Beispielbilder kommen einzeln über `GET /api/kartenschmiede/bild/<schluessel>` (dauerhaft zwischengespeichert), die eigenständige Datei bettet sie weiter ein. Die Seite wird einmal gebaut und gehasht, danach nur ausgeliefert; komprimiert (gzip) wird von Next. Eine selbst vorab gepackte Fassung (Brotli) kam im Dev-Server doppelt komprimiert beim Browser an (Zeichensalat) und wurde am 29.12. entfernt. Die Kartenliste trägt statt des Vorschaubilds nur dessen Adresse (`…/karten/<id>/vorschau?v=<Speicherzeit>`), die Listen aller Arten merken sich je Datei Änderungszeit und Größe und lesen nur geänderte Dateien neu.
