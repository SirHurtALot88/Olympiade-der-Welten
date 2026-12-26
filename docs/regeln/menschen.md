# Spur Menschen (Fundament M1, 26.12.)

Chris, 26.12.: alle acht Lücken „Ja, so bauen“, Lücke 7 „Bewährung ohne Rauswurf“.

## Regeln für jedes Paket

- **Nur neue Spiele, ein Stempel:** `seasonState.menschenRegel` mit `teile`. Ein Paket trägt seinen Namen in `MENSCHEN_TEILE`
  (`lib/resolve/menschen-regel.ts`) ein, sobald es fertig ist; laufende Spiele bekommen ihn nicht.
- **Abfrage nur über `menschenTeilAktiv(gameState, "<teil>")`.** Rückweg `OLY_MENSCHEN=alt` (Notbremse `aus-sofort`),
  einzelne Teile `OLY_MENSCHEN_AUS=derby,kabine`. M10 (Stärke) bekommt einen eigenen Stempel.
- **Nach dem Spieltag** nur im eigenen Schritt unter `lib/season/menschen/` (Reihenfolge in
  `lib/season/menschen-nach-spieltag.ts`). Die Felder für M3 bis M13 stehen schon in `lib/data/olyDataTypes.ts`.
- **Prüffrage in jeder PR:** Auslöser, Entscheidung, Folge, Echo in einem anderen System, KI spielt mit.
- **Vor der Wahl** nur Tat, Versprechen und ein Charakterhinweis in Worten; Folgen erst nach der Wahl.
- **Nichts wird Pflicht:** wer nichts tut, bekommt den normalen Verlauf. Neue Anzeigen erst nach Skizze und Chris' Ja.
- Private Vorgänge nie in den Arenaboten, verdeckte Werte (Karriereende, Potenzial, fremde Moral) nie verraten.

## Teil „form“ (M9a, 26.12.)

Zahlen sind Vorschläge und ungemessen (Rechnung über zehn Spieltage: `tests/form-lenken.test.ts`). Form-Punkte 0..100, eine Stufe = 15.

- **Lieblingsdisziplin gespielt:** Formziel +8 (kommt je Spieltag mit 2,4 an). **Frisch** (Erschöpfung nach dem Einsatz ≤ 20): Formziel +6 (1,8).
- **Pause:** gesund, nicht eingesetzt, Form unter 50: Rückkehr zur Mitte 35 % statt 15 % je Spieltag.
- **Formwoche:** höchstens zwei Spieler je Team und Spieltag, gesetzt vor der Wertung; +12 Form (über 50 weich weniger, bei 75 noch 6), dafür an
  diesem Spieltag nur der halbe Trainingszuwachs. Schreibweg `POST /api/training/formwoche`, noch ohne Bildschirm.
- **Gewöhnung:** dieselbe Formwoche beim selben Spieler wirkt halb, ab der dritten ein Viertel (Training kostet weiter halb). Nach drei
  Spieltagen ohne Formwoche wirkt sie wieder voll. Gilt für Mensch und KI; die KI setzt nur Spieler, bei denen sie voll wirkt.
- **KI** (auch passive Klubs und delegiertes Training): Lieblingsdisziplin, Frische und Pause gelten von selbst; Formwoche für die zwei tiefsten
  gesunden Spieler mit Form ≤ 30, nach dem Spieltag für den nächsten. Der Mensch überschreibt.
- Module `lib/morale/form-lenken.ts`, `lib/morale/formwoche.ts`, Schritt `lib/season/menschen/form.ts`. Jeder Anteil steht im Form-Verlauf (`s`).
