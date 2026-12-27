# Gespräch der Kommentatoren (Gorrak und Vex)

Gilt für alle zwanzig Disziplinen. Ton und Sprache: `docs/design/kommentar-stil-12-12.md`. Gebaut für die Climbing-Kurzfassung
(`docs/design/climbing-kurzfassung-26-12.md`) und I Spy (`docs/design/ispy-kurzfassung-27-12.md`). Zählt eine Anzeige laufend weiter, nennt kein
Satz eine Zahl daraus.

Chris, 26.12.: „die kommentatoren müssen noch besser und sinnvoller kommentieren zu dem was sie dort sehen und nicht nur belanglos brabbeln, wie
gesagt auch gerne mit infos aus der welt ergänzen was geerade passiert, welche spieler gerade top sind oder aufholen, mvp race was passiert auf dem feld usw“

## Regeln

- **G1 Jeder Satz hat einen Anlass.** `bild` (gerade zu sehen), `stand` (Spielstand, Vorsprung, was noch fehlt), `welt` (echter Fakt aus dem Spielstand)
  oder `wette` (nur an ihren vier Stellen, G7). Jede Zeile trägt `anlass` und `quelle`. Gibt es keinen Anlass, ist kurz Ruhe. Keine Füllsätze. Ein genannter Duellstand verschwindet sofort nach seiner Dauer, damit er nie gegen die Anzeige oben steht.
- **G2 Das Bild geht vor.** Ein Ereignis wird 0,2 bis 1,6 s danach angesprochen, nie davor. Kommt es zu spät dran, fällt es weg.
- **G3 Über Personen nur, wenn sie im Bild sind.** Ausnahmen: Vorsprung der Wettfiguren und die Spitze im MVP-Rennen.
- **G4 Höchstens ein Weltfakt je Szene, jeder Fakt einmal je Spiel**, je Person höchstens zwei. Ein Team-Fakt darf später einmal eingelöst werden
  („noch ohne Sieg“, dann „der erste Saisonsieg“). Wen die Kamera zeigt, hat Vorrang. Nur gebuchte Spieltage vor diesem Spiel zählen.
- **G5 Nie den Ausgang verraten.** Der Planer liest je Szene nur, was bis zum Satzbeginn geschehen ist.
- **G6 Wechselrede.** Die Antwort bezieht sich auf den Satz davor. Gorrak sieht, was an der Wand passiert, Vex kennt Tabelle und Zahlen.
- **G7 Die Wette** trägt den Abend, redet aber nur mit: beim Einsatz, bei einem Zwischenstand der beiden Wettfiguren, bei der Auflösung und am Schluss.
- **G8 Nie:** Karriereende, Witze über Verletzungen, Werte oder Stärke als Zahl (Scouting-Nebel), Aussagen über den Tabellenplatz nach diesem Spiel.
- **G9 Zahlen:** bis zwölf als Wort, höchstens zwei je Zeile, und sie stimmen mit der Anzeige und dem Spielstand überein.
- **G10 Lesbar:** höchstens neun Wörter ohne Namen, Dauer `max(1,8; 0,8 + 0,33 × Wörter)` s, 0,25 s Pause, nichts läuft über den Schnitt.
- **G11 Alle lesen dasselbe:** keine Zufallszahl, kein eigenes Team, Auswahl nur aus der Kennung des Drehbuchs.
- **G12 Namen und Teams nur als eigener Ruf am Satzrand**, nie gebeugt, nie „er“ oder „sie“.

## Aufbau

1. **Weltfakten** `lib/foundation/battle-arena/kommentar-weltfakten.ts`: reine Funktion über den Spielstand, für jede Disziplin gleich.
   Übergabe an die Arena in `__olyArenaKader.meta.weltfakten` (nicht Teil der Signatur).
2. **Kern** `arena-engine/70-04-gespraech-kern.js`: Planer, Welt-, Stand- und Wettsätze. Kennt keine Disziplin.
3. **Je Disziplin** ein Satzmodul (Climbing: `70-03`): Sätze zum Bild und ein „Blatt“, das je Szene Momente und Stand liefert.

Eine neue Disziplin braucht nur Punkt 3. Ein Moment ist `{art, rel, von, bis, a, b, team, w, gewicht, quelle}`; `rel` steht nur bei Ereignissen,
`von`/`bis` ist das Fenster, in dem der Satz beginnen darf und stimmt.

## Woher die Fakten kommen

| Fakt | Quelle |
|---|---|
| Tabelle, Abstand zur Spitze, Serien, letzte Begegnung | `lib/zeitung/lage.ts`, `lib/zeitung/baustein.ts` |
| Derby | `lib/rivalries/derby.ts` |
| MVP-Rennen, Teambester, Form, Plätze je Disziplin | `lib/medaillen/medaillen-modell.ts`, `lib/awards/awards-vergabe.ts` (Rang über beide Ligen) |
| Wer am schnellsten wächst | `lib/foundation/bestenlisten/entwicklung-modell.ts` |
| Rückkehr, Debüt, neu geholt | Verletzungen, Einsätze, Transfers im Spielstand |
| Vorsprung, Duelle, Stürze, Ankunft | stummer Mitschnitt des Spiels |
| Punkte für den Sieg | `ArenaHudKontext.siegPunkte` |
