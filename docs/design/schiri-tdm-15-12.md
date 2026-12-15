# Schiris im TDM (Baustein P10, 15.12.)

Draft-PR, kein Auto-Merge, wartet auf PM-Sichtung. Baut auf dem Schiri-Kern (PR #2344), den Schiri-Figuren (PR #2350) und den Beziehungen (PR #2348) auf. Solange #2344 und #2348 nicht gemergt sind, steckt ihr Inhalt im Diff.

## Was jetzt im TDM passiert

- **Schalter:** Stempel `seasonState.schiriRegel` (Standard aus, Server `OLY_SCHIRI=an`, Rückweg alt). Der Kader-Umschlag trägt `formatByDisciplineId.schiri = "an"` nur für neue Regel, der Eingabe-Hash `schiri:"an"` nur für TDM unter „an“. Messhebel im Browser: `window.__arena.tdmSchiri("an"|"aus"|null)`. Ohne Stempel rechnet das Gefecht Zeichen für Zeichen wie vorher (Fingerabdruck GESAMT 77c1b8dc47e0 unverändert).
- **Wer pfeift:** Okto Binde (blind, Sehschärfe 0,4) oder Brando Bizeps (ausgewogen, 0,75), gewählt deterministisch aus der Saat. Nur diese zwei haben Figuren (`SCHIRI_POOL_TDM` im Kern); der 7er-Pool bleibt für andere Disziplinen.
- **Was geprüft wird (nur im Respawn-Format, nur Nähe ≤ 2,0 m = 88 Punkte):** Rempler, Block (Fehlschlag Nah gegen Nah) und Nahkampf-Treffer, bei Treffern nur Wucht ≥ 20 % des Startlebens oder Schwachstelle. Heilen und Abfangen sind nie Foul. Das Urteil kommt aus `bewerteInteraktion`, im Engine-Modul `82-05-tdm-schiri.js` als JS-Port; `tests/tdm-schiri-p10.test.ts` prüft Parität zum TS-Kern (80 Ereignisse, beide Schiris).
- **Sicht:** Der Schiri steht am Rand (y = 424 (Stehplatz nach Pfiff höchstens 410)), folgt dem Schwerpunkt der Stehenden (höchstens 600 Punkte je Takt); steht eine Figur nahe seiner Sichtlinie, sinkt seine Sicht um 18 % je Figur (mindestens 35 %). Übersehene Fouls laufen nur im Protokoll, nie im Bild.
- **Strafen, kein Punktabzug:** Verwarnung = Karte plus Eintrag, Wiederholung eskaliert. Zeitstrafe = 15 s (nicht 30 s wie im Kern, das Spiel dauert nur 4 Minuten): Figur verlässt das Feld, kehrt am Tor zurück, kein Schutz, kein Heilen; fällt sie im selben Takt, verlängert sich die Strafe. Platzverweis = nicht zurück ins Spiel. Zeitstrafe und Platzverweis zählen nicht als Ausschaltung.
- **Würfel:** eigener Strom `tdmSchWurf`, nie der Gefechtswürfel, damit nichts im Gefecht verrutscht.

## Bild

Der Schiri steht sichtbar am Rand, läuft zur Szene (Gehen), pfeift (Pfiff-Animation), zeigt kurz die Karte (gelb, orange „Z“, rot); ein Einblender je Moment mit der Platzwahl aus B4 (nie auf Figuren). Eine bestrafte Figur steht nicht mehr auf dem Feld, in der Wartemarke steht „Zeitstrafe“ statt „↻“. Regie: Foul-Ereignisse haben Wichtigkeit gelb 5, Zeit 7, rot 9; die Kamera nimmt Akteur, Ziel und den Schiri-Standort in den Ausschnitt (`sx, sy` im Ereignis). Sonden: `tdmSchiri`, `tdmSchiriStand`, `tdmSchiriKern`.

## Nachbesserung nach PM-Sichtung (15.12.)

- Der Bestrafte bleibt im Foul-Moment sichtbar: Ring in der Kartenfarbe, kleine Karte und das Wort (Gelb, Zeitstrafe, Platzverweis) genau an ihm, das Opfer bekommt einen hellen gestrichelten Ring. Erst 1,7 s später verlässt er das Feld (`tdmSchAnz.aus`).
- Bestrafter und Opfer werden im Foul-Moment ein zweites Mal halbtransparent über Wand und Säulen gezeichnet (Geist wie im Zeitfahren); die Karte über dem Bestraften sitzt hoch und klein, damit sie das Gesicht nicht verdeckt.
- Der Schiri steht auf dem Feld (Rand y = 424, nach dem Pfiff höchstens y = 410, fünf Kandidaten rund um die Szene), sein Name steht neben der Figur, nicht darunter.
- Eine Meldung je Moment: während die Karte steht (1,8 s) weichen alle Schwebetexte ohne Zahl (`schwebeT`, `tdmSchStumm`), bereits stehende Texte werden entfernt, die B4-Einblender (Freunde, Rivalen) werden ausgeblendet und neue entstehen nicht; Schadenszahlen und Fäden bleiben.
- Hebel `tdmSchiriErzwinge(true)` (nur für Bilder): der erste geprüfte Kontakt wird voll gewertet, es gibt einen Platzverweis. Aufnahme mit `AV_ERZWINGE=1`.
- Aufnahme-Falle: im Skript erst `kaderSetzen`, dann `setDisc("tdm")`; umgekehrt läuft das Gefecht mit dem Kader des Spieltags (kahle Figuren wie JACK-BOT).

## Zahlen (Startwerte, nicht gemessen)

Probe im Node-Motor, 30 Gefechte aus der Kaderfamilie, keine Messung: 66 Gelb, 55 Zeitstrafen, 8 Platzverweise (rund 4,3 Pfiffe je Spiel), 141 nicht gesehen, 3 ohne Nähe. Block führt praktisch nie zum Foul. Alle Härten stehen in `TDM_SCHIRI.haerte` (82-05).

## Fallen

- Anzeige-Zustand der bestraften Figur in `tdmStrafeAus` (WeakSet), nie am Kämpfer; sonst bewegt sich der Fingerabdruck.
- Ohne Umschlag ist `SCH = null`; neue Felder am Takt (`s`) nur mit Schiri.
- Port und Kern haben dieselben Texte, der Port mit Umlauten; der Test vergleicht ohne Umlaut-Unterschied.

## Nicht in diesem Baustein

Beziehungs-Buchung der Fouls (Revanche), Kommentar, Einsatzlisten-Anzeige (wer pfeift), Zeitfahren und Mini-DM, Schiris ohne Figur, Bestechung als Zug, Messung. Zahlen wollen eine Messung nach Chris' Ja.
