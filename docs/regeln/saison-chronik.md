# Saison-Chronik (31.12.)

Chris, 31.12.: „Wenn ich 20 Seasons spiele, dann will ich genau sehen, wann welcher Spieler wohin gewechselt ist, was er gemacht hat, was für ein Furz der in welcher Disziplin hinterlassen hat. Wer sind pro Disziplin die besten Spieler auf All-Time und sowas.“ Regel: **packen und bei Bedarf laden, nie löschen.**

## Wie
- Tabelle `saison_chronik`, eine Zeile je Saison und Art, Brotli-gepackt (`lib/persistence/saison-chronik.ts`). Sie steht neben dem `GameState` und wird nie mit ihm geladen.
- Geschrieben in der Speicher-Transaktion (`fuelleSaisonChronik`), bevor der neue Stand den alten ersetzt. Zusammenführen, nie ersetzen. Gesammeltes Speichern trägt Weggefallenes als `chronikNachtrag` bis zum echten Schreiben mit. Beim Saisonwechsel und beim ersten Mal wird auch der gespeicherte Stand gelesen. Ausrüstungsverlauf liegt ohne Saison unter `gesamt`.
- **Wer eine Liste im Spielstand kappt, leert oder verdichtet, trägt sie in `SAISON_ARTEN` bzw. `LAUFENDE_ARTEN` ein**, wenn man das Verlorene nachschlagen könnte.
- Lesen: `leseSaisonChronik(db, saveId, { art, seasonId?, playerId?, teamId?, disciplineId? })`; im Browser `GET /api/saison-chronik?saveId=…&art=…` (nur `OEFFENTLICHE_ARTEN`, andere brauchen eine eigene Sichtbarkeitsregel). Ewige Bestenlisten: Art `summen`. Die laufende Saison steht im `GameState`.
- Reist mit: Kopie, Löschen, PC-Abgleich, Zurückspielen (`overwrite-save-from-source-db.ts`), Sicherung (ganze Datenbank). **Ein JSON-Export eines Spielstands enthält sie nicht.**
- Rückweg `OLY_SAISON_CHRONIK=aus` (nichts Neues wird abgelegt, Vorhandenes bleibt).

## Grenzen
- Was vor dem Einbau geleert oder verdichtet wurde, ist nur noch in alten Sicherungen.
- Nicht abgelegt: Verhandlungs-Zwischenstände (`angebotVersuche`, `verhandlungsStaende`, `transferErwartungen`, `marketingStand`).
- Was innerhalb EINES Rechenschritts entsteht und im selben wieder gekappt wird, fehlt.
- Ein PC mit älterem Stand der App kennt die Tabelle nicht: erst den PC aktualisieren, dann weiterspielen.

## Messung (Lauf 5, Ende Saison 5)
Eine Saison: 27 MB roh, 2,3 MB gepackt, 20 Saisons also rund 50 MB auf der Platte. Alle 6398 Auftritte, 806 Aufstellungen, 1498 Formkarten, 733 Trainingsstände nach dem Saisonwechsel Zeile für Zeile gleich. Der Saisonwechsel dauert rund 2 s länger, sonst unverändert; einen Spieler lesen 25 ms.

## Offen
`live-save` schiebt die ganze Datenbank nach GitHub (Grenze 100 MB je Datei). Mit 20 Saisons rechnerisch 50 bis 70 MB; vorher nachsehen.
