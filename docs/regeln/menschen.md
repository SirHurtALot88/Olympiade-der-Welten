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

## Vereinschronik (M13, Teil `chronik`, `lib/chronik/vereins-chronik.ts`)

- Kein Bildschirm (lesbare Chronik: Etappe 4). `seasonState.vereinsChronik[teamId]`, nur Kennungen, keine Texte.
- Je Klub und Saison bleiben die 12 schwersten Einträge (Speicherrahmen, keine Spielregel).
- Titel, Aufstieg und Karriereende werden am ersten Spieltag der Folgesaison nachgetragen.
- `freundschaft_bund` und `bewaehrung` haben noch keine Quelle: M5 und M12 tragen sie über `chronikFortschreiben` ein.

## Ansprache (M7a, Teil `gespraech`)

Chris, 26.12.: Ja zu „Gespräch: Loben, Klartext oder Ruhe geben“ (löst sein Nein vom 09.12. ab). Ein Klick, kein Dialogfenster.

- Höchstens **eine je Spieltag und Klub**. Wirkung nach Wesenszügen, der falsche Ton schadet; derselbe Ton an denselben Spieler
  wirkt halb, dann ein Viertel (je Saison, nur die guten Anteile). Ohne Ansprache ändert sich nichts.
- **Moral** sofort (verblasst mit dem 55-%-Übertrag des Spieltags), **Formziel** am Ende des Spieltags (30 % davon, Posten `g` im
  Form-Verlauf). Zahlen in `lib/morale/ansprache.ts`, alle ungemessen.
- KI-Klubs sprechen gleich oft mit gleichen Folgen; delegierte Menschen (Bereich „Ereignis-Briefe“) nur, wenn sie selbst nichts
  gesagt haben. Schreibweg `POST /api/ansprache`. Noch keine Anzeige (M7b, erst nach Skizze).

## Gebaute Pakete

- **M3 Zusammenwachsen** (`beziehungen`): `docs/design/zusammenwachsen-26-12.md`.
