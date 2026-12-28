# Alter im Startdraft (Stempel `kiDraftAlter`)

Anlass (28.12.): Die Topspieler unserer Ligen waren beim Start eines neuen Spiels im Schnitt 32 Jahre alt, im Ausland 30 (Auswertung `abnahme/topspieler-28-12`). Die Draft-Bewertung sah das Alter gar nicht.

Nur neue Spiele (`ursprung: "neu"`). Rückweg `OLY_KI_DRAFT_ALTER=alt`, Notbremse `alt-sofort`. Abfrage nur `kiDraftAlterAktivFuer(gameState)`. Wirkt nur im Startdraft (KI-Wahl und die Vorschläge für Menschen), nicht in Merkliste, Chefscout oder späteren Fenstern.

## Was die Bewertung anders macht

Code: `lib/ai/organic-squad/draft-alter.ts`. Gelesen werden nur das sichtbare Alter und das Potenzial, wie der Klub es sieht; der verdeckte Lebenslauf (Abbaustart, Karriereende) nie. Kein Verbot, keine Quote.

- Der Stärke-Nutzen eines Kandidaten wird mit dem Alter gewichtet: bis 22 Jahre +6 %, 26 +4 %, 29 neutral, 31 −4 %, 33 −10 %, ab 35 −14 % (mal Klub-Gewicht).
- Junge bis 26 mit Luft zum Potenzial bekommen kleine Zusatzpunkte.
- Klub-Gewicht 0,35 bis 1,6: Star-Jäger und ehrgeizige Klubs schauen weniger auf das Alter, Händler und Lang-Binder mehr.

Die Werte sind klein, weil sie über viele Picks wirken: mit dem Doppelten waren unsere Topspieler im Schnitt 28 Jahre alt, mit dem Achtfachen unter 26.

## Messung (ein Draft ohne Saison, 3 Saaten, gleiche Saat alt gegen neu; `scripts/miss-draft-alter.ts`)

| | alt | neu |
|---|---|---|
| Alter unserer Spieler unter den besten 300 | 32,4 | 29,8 |
| davon 33 oder älter | 22,7 | 9,7 |
| Anzahl unter den besten 300 | 43 | 35 |
| Alter der Auslandsspieler unter den besten 300 | 29,6 | 30,0 |
| Stärke der besten 6, Liga 1 / 2 | 65,1 / 61,3 | 64,5 / 60,8 |
| Spreizung zwischen den Klubs, Liga 1 / 2 | 2,0 / 2,6 | 1,9 / 2,6 |

Nicht gemessen: Saisonläufe (wie viele der jungen Topspieler nach Saison 1 noch unter den besten 300 sind).
