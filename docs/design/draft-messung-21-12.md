# Startdraft im neuen Spiel: Messung 21.12. (Werkzeug `scripts/miss-draft-verlauf-21-12.ts`)

Anlass: Der Befund „nach dem Startdraft nur 10 billige Spieler, danach vertragslose Stars“ (`gehaltsspirale-21-12.md`). Gemessen wurde ein echtes neues Spiel (`applyNewGameSetup` + Liga-Draft), Stand main nach #2819, je Lauf ein Stempel auf `alt`.

## Ergebnis
- **Battle-Modus (Chris' Spiele sind Battle)**: der Draft füllt die Kader (Ø 13,8 bis 13,9, im Live-Stand „CF new“ 13,4). Die KI pickt nicht nur das Minimum.
- **Manager-Modus** (Testweg der Analyse): `kaderRegel` gilt nur im Battle, dort sind Minimum 8 und höchstens 14 Picks. Ø Kader nach dem Draft 11,7, einzelne Teams bei 8 bis 10; die Lücke füllt die KI danach mit Vertragslosen. Das ist alte Regel (#1808, 29.11.), kein neuer Fehler, und mit allen Stempeln auf `alt` identisch (11,8).
- **Einzige Draft-Änderung der letzten Tage mit Wirkung**: Marktwert M9 (#2810, `preisWertFuer`). Der Draft zahlt nach dem Marktwert; der liegt im Schnitt unter dem Leistungswert, also sind Stars billiger: Stars (Leistungswert über 40) je Team 0,9 → 1,9, Top-6-Schnitt 29,5 → 33,3, Gehalt je Team 80 → 87 (32 Teams) bzw. 82 → 88,5 (40 Teams). Ligageld (#2813) und Lohnklassen ändern die Picks nicht (0,9 bzw. 1,9 Stars, gleiche Kader).
- Live-Stand vor den Marktwert-PRs („CF new“, 40 Teams): Stars je Team 0,95, Ø Leistungswert der Picks 21,3, Gehalt je Team 77, Restkasse 58.

## Aufruf
`OLY_APP_SQLITE_PATH=/tmp/x.sqlite [MESS_MODE=manager] [OLY_LIGA_FORMAT=40] [OLY_MARKTWERT=alt …] npx tsx scripts/miss-draft-verlauf-21-12.ts` (ca. 5 Minuten, schreibt nur in die genannte SQLite).
