# Werte sichtbar machen (Schild, Zeiger, Abstand, Haltung)

Chris 30.12.: „alle Disziplinen, alle Stats auch nutzen“ und man soll sehen, welcher Wert gerade entscheidet. Baustein:
`arena-engine/45-18-buehne-werte-sichtbar.js`. Vorbild für den Anschluss: Speed-Schach (`46-13`).

## Grundregeln

- Nur Werte zeigen, die schon wirken (reine Anzeige, Fingerabdruck gleich Soll). Neue Wirkungen sind ein eigener Auftrag.
- Zuerst Haltung und Kamera an der Figur, dazu höchstens **ein** Schild zur gleichen Zeit (etwa alle 14 s, `WSI`). Andere Sprechblasen und Rufe schweigen solange.
- `wsiMelde(kandidaten)` sammelt `{u, attr, gut, satz, prio, key}`; nur über Figuren melden, die im Bild sind. `wsiAktiv()` liefert die laufende Aussage.

## Schild

- Zwei Zeilen: „✓/✗ WERT“ in Grün bzw. Rot, darunter „**Name**: Satz“. Ohne Namen ist im Gedränge nicht klar, wer gemeint ist.
- Attributnamen wie in der Spielerakte (Charisma, Awareness, Determination, Will, Health, Stamina, Dexterity …), aus `WSI_NAMEN`, das ein Test an `PROGRESSION_ATTRIBUTE_LABEL` bindet. Die Sätze bleiben deutsch.
- `wsiSchild(ax, ay, m, k, F, sperr, breit)` in Bildschirm-Pixeln nach allem anderen zeichnen (Kamera herausrechnen).

## Zeiger

- `(ax, ay)` ist der **gemessene** Scheitel der Figur (nicht ein fester Abstand), mit Haltungs-Kippung umgerechnet.
- Eine Linie in der Schildfarbe führt vom Schildrand bis an den Kopf. `breit` = halbe Figurenbreite, damit ein seitliches Schild die Figur nicht zudeckt.

## Abstand

- `F` ist die freie Fläche der Disziplin (ohne Seitenleisten und Tafeln unten).
- `sperr`: Spielstand mit Uhr (`wsiSperren()`), Namensschilder, Zahlen und das Spielgerät (im Schach das Brett, `sciSperrBrett`). Ist neben oder über der Figur Platz, steht das Schild dort und nicht auf dem Spielfeld. Ein Schild ragt nie hinein; es wandert über, neben oder unter die Figur.
- Die Kamera muss bei der Figur bleiben, solange das Schild steht (Muster Wettessen in `weGbKamera`), sonst blitzt es nur kurz auf.

## Haltung

- Nur mit vorhandenen Bildern: `wsiKippe(m, richtung)` kippt die Figur um ihre Füße. Gelungen: vorbeugen und federn. Misslungen: zurücksacken und kleiner werden. Nerven: zittern und Kopf schütteln.

## Abnahme

Aufnahme aus der echten App bei 1920×1080 am aktuellen Spielstand (`npm run build`, `server.ts`, Testarena), 60 bis 90 s je Disziplin mit mindestens drei Schildern. Prüfen: Wem gehört das Schild? Verdeckt es eine Zahl? Sieht man die Haltung?
