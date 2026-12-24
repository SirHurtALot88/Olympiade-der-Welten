# Arena und Fans zum Start: Spreizung (24.12.)

**Chris, 24.12.:** größere Unterschiede bei Arenagröße und Fanbasis zum Start (Gesamtpaket Wirtschaft, Scheibe 7). Vorgabe des Koordinators dazu: spürbare Unterschiede, keine Klone.

## Was gilt

- Werte: `data/source/team-arena-start.json`, je Team unter `weit` (`steh`, `sitz`, `loge`, `fanbasis`). Die Werte daneben sind der Stand vom 18.12. (`docs/design/arena-start-18-12.md`) und der Rückweg. Zum Nachstellen nur diese Datei ändern.
- Liga 1: 7.000 bis 16.000 Plätze, 3.000 bis 14.000 Fans. Liga 2: 3.000 bis 7.000 Plätze, 1.500 bis 8.500 Fans.
- Fanbasis-Summe: Liga 1 höchstens 3 % neben dem 18.12., Liga 2 bis 8 % darunter.
- Je Liga keine zwei gleichen Fanbasen, höchstens zwei gleiche Stadiongrößen.
- Regeln vom 18.12. bleiben: Traditionsteams größer als ihre Fans, Hostile Takeover 7.000 Plätze bei 2.500 Fans, Royal Court 5 % Logen, Black Panthers am größten.
- Wächter: `tests/arena-start-tabelle.test.ts`.

## Stempel und Rückweg

- Stempel `seasonState.arenaSpreizung` (`lib/resolve/arena-spreizung.ts`), **nur neue Spiele** (`ursprung: "neu"`). Laufende Spielstände bleiben auch nach dem Saisonwechsel auf der alten Spalte; ein gespeicherter Arena-Stand ändert sich nie.
- `OLY_ARENA_SPREIZUNG=alt`: neue Spiele nehmen wieder die Tabelle vom 18.12. `OLY_ARENA_START=alt` schaltet wie bisher ganz auf die Formel.

## Anzeige

Finanzen, „Arena & Fans“, Ausbau-Leiter: Spalte „Bei heutiger Nachfrage“ neben „Volles Haus je Schritt“ (mehr Tageskasse je Saison durch einen Schritt, gleiche Rechnung wie der Planer, gilt für alle Spielstände).

## Nicht gemessen

Kein Saisonlauf. Die erwarteten Tickets (10 Heimspiele, Stimmung 50, mittlerer Sponsor und Platz) sind gerechnet: Liga 1 4,5 bis 20,9 C, Liga 2 1,8 bis 10,4 C.
