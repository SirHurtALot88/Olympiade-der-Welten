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

## Derbys mit Wirkung (M4, Teil `derby`, Chris 26.12.)

- Derby = dieselbe Erkennung wie beim Zuschauerfaktor (`lib/rivalries/derby.ts`, Intensität ab 2). Ausgang = Tagespunkte beider Klubs.
- Fan-Stimmung: der Ergebnis-Anteil zählt ×1,5 (nicht beim Remis, und nie gegen die Richtung des Derbys).
- Moral des Kaders: Sieg +2, Niederlage −2, verblasst über 4 Spieltage (Grund „Derby“). Keine Extrapunkte, alle Klubs gleich.
- `seasonState.derbyBuch` hält die Derbys der laufenden Saison (auch Remis).
- Ankündigung: Teamprofil zeigt jeden Derby-Gegner mit Schild „Derby“, die Taktik zeigt das Schild beim nächsten Gegner.
