# Gespräch der Kommentatoren (Team Deathmatch zuerst)

Ton und Sprache: `docs/design/kommentar-stil-12-12.md`. Stimmen-Dienst: `docs/design/kommentar-stimmen-dienst.md`.

Chris, 31.12.: „so dynamisch ist das was ich mir wirklich vorstelle“, „wenn das so ist dass auf die dinge eingegangen wird macht das viel mehr her!“,
und zum Zahlen-Sprecher: „aber der soll RELEVANTE stats bringen die auch was bedeuten und helfen nicht so larifari stats wo dann dumme sprüche drauf kommen“.

## Aufbau

- `arena-engine/70-06-gespraech-regie.js`: disziplinfrei. Zeitachse, Blöcke mit Antworten, Fassungswahl.
- `arena-engine/70-07-gespraech-tdm.js`: Satzbank, Drehbuch aus dem Takt-Protokoll (`window.__arena.tdmDrehbuch`), Planung fürs TDM.
- `lib/foundation/battle-arena/kommentar-weltfakten.ts`: Fakten aus dem Spielstand (Tabelle, letztes Duell, wer fehlt, Bilanz).
- Protokolle zum Gegenlesen: `scripts/kommentar-protokoll.ts`.
- Noch nicht angeschlossen: Abspielen in der Arena, Einlauf, Kamera.

## Regeln

- Vex führt und bleibt ruhig, Gorrak poltert, der Kobold bringt höchstens drei Zahlen mit Folgerung.
- Alles Gesagte stimmt mit Protokoll oder Spielstand überein; nie den Ausgang vorwegnehmen.
- Ein Satz zu einem Ereignis beginnt höchstens rund 2 Sekunden danach, sonst fällt er weg. Niemand redet ins Wort.
- Keine KI-Texte zur Laufzeit, kein Zufall: alle Zuschauer hören dasselbe, `spielNr` dreht die Fassungen weiter.
- Keine Stärkewerte, nichts zum Karriereende, Teamnamen nie gebeugt, Personen ohne „er“ oder „sie“.
- Stand immer mit den Führenden zuerst und mit Namen.
