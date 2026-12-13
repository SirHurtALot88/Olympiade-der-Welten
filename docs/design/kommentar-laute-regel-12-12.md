# Lacher und Laute (Chris, 12.12.)

Abschnitt zum Einfügen in `docs/design/kommentar-stil-12-12.md` (liegt auf PR #2129, noch nicht auf `main`; nach dem Merge dort unter „Lacher und Laute“ einfügen).

## Regel

- **Laute sind eigene Einwürfe zwischen Sätzen.** Sie werden nie an einen Namen oder an den Satzanfang geklebt und nie in eine Satz- oder Namensaufnahme hineinvertont.
- **Selten und abwechselnd:** Abklingzeit zwischen zwei Lauten (Vorschlag: mindestens 4 Sätze), nie zweimal derselbe Laut kurz hintereinander (mindestens 6 Laute Abstand, nie dieselbe Art zweimal in Folge), nie in Wechselreden mitten zwischen den beiden Zeilen.
- **Spott entsteht durch Text und Stimme, nicht durch Vor-Lacher.** Die Fish-Marke `(sarcastic)` soll für Namen und Sätze nicht mehr verwendet werden, Ersatz siehe Vorprobe `stimmtest/spott-neu/vorprobe.html` (Vorschlag `(deadpan)`, wartet auf Chris).
- **Lacher und Laute einzeln aufnehmen:** `public/audio/kommentar/laute/<gorrak|vex>/<art>-<n>.ogg`, Index `laute/index.json`. Arten: kichern, giggeln, haemisch, droehnend, derpig, prusten, schnauben, grunzen, schnalzen, pfff, ohhh, uff, autsch, seufzen, leise, losbruellen, lachanfall. Ein Laut passt zur Stimmung der Szene (spöttisch: kichern, haemisch, pfff, schnalzen; Pech: autsch, uff, seufzen).

## Messung Vor-Laut (12.12., 10 Namen und 10 Sätze je Stimme)

Prüfwege: Spracherkennung (Whisper small) auf Lachtoken vor dem ersten Wort, und Stimmaktivitätserkennung (Silero) für nicht sprachlichen Vorlauf von mindestens 0,15 s. Kein Lachtoken in keiner Aufnahme (heutige und neue). Nicht sprachlicher Vorlauf, Treffer je 20 Aufnahmen (10 Namen, 10 Sätze): Gorrak `(sarcastic)` 12, ruhig 6, `(deadpan)` 6. Vex `(sarcastic)` 7, ruhig 3, `(deadpan)` 2. Der Messweg ist grob (tiefe Stimme, Reibelaute am Wortanfang); ob Chris' Eindruck ein kurzes Schnauben oder Einatmen ist, bestätigt nur das Hören.
