# Draft am Stück mit Wunschliste

**Wunsch von Chris (24.12., über den Koordinator):** im Draft wenig warten, ohne dass die KI die eigene Merkliste wegpickt. Die Merkliste lässt sich in eine Reihenfolge bringen; beim Durchlauf wird am eigenen Zug zuerst von oben genommen, was noch frei und bezahlbar ist.

## Was passiert

- Reiter „Wunschliste“ im Draft-Brett: die gemerkten Spieler (★), Reihenfolge per Ziehen oder ▲▼. Gemerkt je Team in `seasonState.ligaDraft.teams[<team>].wunschReihenfolge`; neu Gemerkte hängen hinten an.
- Je Zeile Alter, Stärke, Potenzial (dieselben Zahlen und Farben wie in der Scout-Mappe, `scoutPlanKurzFuer`), Scout-Note (nur mit Scout-Kraft) und Fit.
- „Draft am Stück mit Wunschliste“: die KI pickt wie sonst. Am eigenen Zug wird der oberste freie genommen, zum Wunsch des Spielers bei Laufzeit (und mit Verhandlung bei Gehalt und Vertragsform; nennt er ein Gegenangebot, gilt das).
- Übersprungen wird: zu teuer, Reserve für die Pflichtplätze verletzt, Gehalt passt nicht in den Rahmen (einschließlich der billigsten Spieler für noch fehlende Pflichtplätze), abgesagt, sagt ab.
- Der Lauf hält an, wenn die Liste leer oder nichts bezahlbar ist, der Kader voll oder der Draft in Reihenfolge vorbei ist, oder beim Klick auf „Anhalten“. Danach eine kurze Schlussliste: bekommen, weg (an wen), noch frei mit Grund.
- Gilt ohne Stempel auch für laufende Drafts: es ändert nur, wer am eigenen Zug klickt. KI-Picks sind unverändert.
- Mehrspieler: je Team getrennt. Ist ein Mitspieler dran, wartet der Lauf und geht nach dessen Pick weiter. Nach einem Server-Neustart setzt die nächste Abfrage ihn fort.
- Nicht im Nachzug (ohne Reihenfolge gibt es keinen „eigenen Zug“).

Code: `lib/draft/wunsch-reihenfolge.ts`, `lib/draft/draft-wunschlauf.ts`, `app/foundation/draft-modern/DraftWunschliste.tsx`, `DraftWunschBericht.tsx`. Test: `tests/draft-wunschlauf.test.ts`.
