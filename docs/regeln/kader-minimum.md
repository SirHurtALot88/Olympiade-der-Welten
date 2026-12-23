# Mindestkader 12 (Chris, 22.12.)

„Hebe bitte das absolute Minimum von Spielern ÜBERALL auf 12 an! Dann haben wir in der Regel auch eine volle Aufstellung, egal bei welcher Diszi-Kombination.“ Dazu: Der Spielerschnitt der Teams liegt am besten bei 14 bis 15. (Ersetzt den Mindestkader 11 vom 21.12. und „kein KI-Team unter 11“ vom Morgen des 22.12.)

Ein Spieltag braucht höchstens **12 Plätze** (zwei 6er-Disziplinen; der Spielplan deckelt nicht).

## Wie
- Eine Zahl: `MINDESTKADER = 12` (`lib/resolve/kader-regel.ts`). Sie gilt für unsere Ligen und das Ausland, für Mensch und KI.
- Stempelfeld `seasonState.kaderRegel.minExtra` (jetzt 2: 8 + 2 `plus2` + 2 = 12). Neue Spiele tragen es ab Saison 1. **Laufende Spiele** behalten die laufende Saison und bekommen die 12 zum nächsten Saisonwechsel; wer darunter liegt, wird nicht gesperrt, sondern füllt im Wechselfenster auf (Käufe bis zum Pflichtkader sind nie gesperrt).
- Eine Abfrage: `kaderMinExtraFuer(gameState)`, daraus `kaderMinPlusFuer` für jede Rechnung `8 + plus` auf ein Minimum: Pflichtkader des Vorstands, Liga-Draft-Minimum, Team-Minimum der Identitäten, KI-Kaderplan, Käufer-Verfügbarkeit, Angebots-Preis, GM-Opt-Klammer, Auffüllen vor dem Spieltag, Notverkauf der KI.
- **KI-Ziel:** Opt nie unter 14 (`KI_KADER_ZIEL_UNTEN`, `kaderOptUntergrenze`), höchstens 16. Mit den Blattwerten sind das 14 bis 16, im Schnitt rund 14,5.
- **Geld:** Der zwölfte Platz rechnet in der Vorstands-Kaderpflicht zum billigen Vertragslosen (unteres Zehntel der freien Spieler), nicht zum Marktmedian, damit die Gehälter dort nicht wieder über die Einnahmen steigen.
- **Ausland** (ohne Stempel): Mindestkader, Notverkauf-Grenze, Abgabe an den Pool und an uns, Pflichtkader der Erstverteilung und Verkaufs-Warnung stehen auf 12.
- Rückweg `OLY_KADER_MIN=alt` (neue Spiele und neue Saisons ohne Zusatz, Minimum 10), Notbremse `OLY_KADER_MIN=aus-sofort`. Nur Server.

- **Wann das Minimum gilt:** am Tag, an dem die Wechsel vollzogen werden, nicht am Tag der Zusage (`kader-am-wechsel.md`).

## Offen
- Ausland auffüllen, auch wenn Geld oder Pool knapp sind, baut der Entwurf #2964 (`kaderSicherung` im Ausland).
