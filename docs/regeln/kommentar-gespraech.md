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
- Keine Stärkewerte, nichts zum Karriereende, Teamnamen in der richtigen Zahl (Chris 31.12.: „Hell Raisers treffen“; `{T:hat/haben}`, `{die_T}`, Liste `RG_TEAMS`, neue Teams dort eintragen), Personen ohne „er“ oder „sie“.
- Stand immer mit den Führenden zuerst und mit Namen.
- Keine Stille (31.12.): in der Schlussphase höchstens 3 s, sonst höchstens 6 s (Test über `tests/fixtures/kommentar-tdm-30-spiele.json`).

## Anschluss an die Arena (Übergabe 31.12.)

1. Beim Anpfiff einmal: `drehbuch = tdmDrehbuch(saat)` mit derselben Saat wie das sichtbare Gefecht (`seedByDisciplineId.tdm`). `null` = kein Respawn-Format, dann kein Gespräch.
2. Aus dem Spielstand dazu: `baueKommentarWeltfakten` (`fakten`) und `baueKommentarRahmen` (`vorn`, `raenge`, `abstand`, `duell`, `fehlt`, `anderswo`, `kopf`, `bilanz`; mit `aufstellung` und `disciplineId` aufrufen), außerdem `siegPunkte`, `teams`, `saat`, `spielNr`. Vorbild: `scripts/kommentar-protokoll.ts`.
3. `spielNr` = wievieltes TDM-Spiel dieses Teams in der Saison (ab 0). Nur dann wiederholen sich die Fassungen beim Team nicht. Bei zwei menschlichen Teams zählt das Heimteam, damit alle dasselbe hören.
4. `tgPlane(eingabe)` liefert `zeilen` `{t, sprecher, stimmung, text, dauer, figur, anlass, verfaellt}`; `t` = Zuschauer-Sekunde ab Beginn der Wiedergabe. Aufgerufen wird es in `arena-engine/70-08` (`tgaStarten`).
5. Abspielen: laufend `stimmeVorausladen(zeilen, jetztS)`, zur Zeit `t` `stimmeHolen`. Nie zwei gleichzeitig (Start frühestens 0,2 s nach Ende des vorigen); `verfaellt` und mehr als 1,5 s zu spät (Sätze zum Bild: 4 s): weglassen. Abbruch: `stimmeAbbrechen`.
6. Kamera: `figur` nennt die Figur, um die es geht (`regieFrei`, gut 1 s vorher).

**Stand 01.01.: angeschlossen** (`arena-engine/70-08`, Fakten `tdmGespraechMetaFuer`). Das Gespräch beginnt mit dem Einlauf, die Einzelsätze (70-02) schweigen solange; ist der Dienst aus, das Limit erreicht oder dreimal kein Ton gekommen, übernehmen sie. Ab Tempo 2 nur Sätze zu Bild, Einstieg und Ende, darüber Stille; Schnellsimulation und Zurücksetzen brechen ab.
