# Parallele Draft-Züge für Menschen (Befund und Bauplan, 23.12.)

**Stand: nur geplant, nicht gebaut.** Chris hat das am 23.12. hinter die Draft-Verhandlung (Vertragslänge) gestellt.
Erst darauf aufsetzen, wenn jene gemergt ist.

Chris: „wenn ich mit Frankie spiele, fände ich es wirklich cool, wenn sein Pick und mein Pick immer parallel laufen,
damit wir nicht doppelt warten […] dann steht da, warte noch auf Frankie“.

## Befund (Stand `claude/project-thread-yoi5ig`, 6c9b61e4)

- Reihenfolge: `lib/draft/liga-draft-modell.ts` (`werIstDran` kennt genau einen Zug, `draft.platz`).
- Buchen: `lib/draft/liga-draft-dienst.ts` (`bucheMenschPick`, `bucheMenschAuslassen`, `pruefeDarfPicken`);
  KI und Auto-Pick: `fuehreAutomatischenZugAus`.
- Sicht: `lib/draft/liga-draft-ansicht.ts`; Route: `app/api/draft/route.ts`; Seite: `app/foundation/draft-modern/`
  (`LigaDraftSeite`, `DraftLive`, `draft-daten`, `DraftHinweis`).
- Doppelklick-Schutz: `erwarteteNr` = Länge des Verlaufs. Eine nur vorgemerkte Wahl ändert sie nicht.
- `GET /api/singleplayer-state` schickt `seasonState` an den Browser. Eine verdeckte Wahl im Spielstand muss dort für
  fremde Besitzer herausgefiltert werden (Muster `spielstandFuerBrowser` / `nebelKasseFuerBrowser`, auch in
  `lib/persistence/foundation-browser-state-cache.ts`).

## Bauplan

1. **Schalter:** neue Drafts bekommen `regeln.parallel = true` im Draft-Zustand; laufende bleiben wie bisher.
   Rückweg `OLY_DRAFT_PARALLEL=aus` (Compose).
2. **Nur bei mindestens zwei verschiedenen Besitzern** unter den Menschen ohne Auto-Pick. Allein ändert sich nichts.
3. **Fenster:** Ist der erste Mensch der Runde dran, dürfen alle Menschen dieser Runde wählen. Die Wahl (Spieler oder
   Auslassen) wird nur vorgemerkt: `draft.parallel = { runde, wahlen: { teamId: … } }`. Neuladen und
   Verbindungsabbruch verlieren nichts.
4. **Auflösen,** sobald alle gewählt haben: in Reihenfolge. Doppelter Spieler geht an den vorderen; die Wahl des
   hinteren wird gelöscht, mit Grund („X steht vor dir“), er wählt neu. Aufgelöste Wahlen sind fest. Vorher wird kein
   Konflikt gemeldet, sonst ließe sich die Wahl des anderen ausforschen.
5. **KI dazwischen:** Gebucht wird jede Menschen-Wahl erst an ihrem Platz. KI-Klubs (auch Auto-Pick, Notkauf,
   Claude-Draft) bekommen die vorgemerkten Spieler nicht angeboten (ein Filter auf den freien Pool). Die KI-Vorschau
   der Sicht darf das nicht verraten.
6. **Sicht:** `mein.darfPicken` im Fenster auch für den hinteren Menschen; nach der Wahl „Warte auf <Name>“. Fremde
   sehen nur „hat gewählt“, nie wen.
7. **Aussteigen:** „Fertig“, Überspringen, Auto-Pick (auch durch den Gastgeber bei Abwesenden) nehmen den Menschen aus
   der Wartemenge; danach neu auflösen.

## Mit der Vertragslänge zusammen

Die Vormerkung muss alles tragen, was der Pick bucht (Spieler, Laufzeit, ausgehandeltes Gehalt). Scheitert die Buchung
am Platz, fällt die Vormerkung weg und der Mensch ist normal am Zug.

## Prüfen

Zwei angemeldete Spieler im Browser (`npm run build`, `npx tsx server.ts` mit eigener DB, je Mensch ein
Playwright-Kontext). Der Online-Raum legt Manager-Modus an (Kader 8 bis 14), „Neues Spiel“ wählt Battle vor.
