# Ersatz-Deckel neu (PM-Entscheidung 22.12., Chris-Vorgabe 18.12. 23:19)

Stempel `seasonState.ersatzDeckel` (`lib/resolve/ersatz-deckel.ts`), nur neue Spiele, Rückweg `OLY_ERSATZ_DECKEL=alt` (nächster gewerteter Spieltag) oder `alt-sofort`. Abfrage nur `ersatzDeckelAktivFuer(gameState)`.

**Vorgabe (Chris 18.12. 23:19, Gesamtkonzept Abschnitt 8c):** nichts „völlig außerhalb der Sinnhaftigkeit“. Wer für einen von vielen ähnlichen Spielern das Doppelte bietet, obwohl er einen gleichwertigen billiger holen könnte, handelt unsinnig.

**Alt:** `ZB = Preis(Alternative) + 0,5 × (N − N(Alternative))` für jede Alternative mit Nutzen ≥ 80 % von N. Messung 22.12. (Saison 2, Spieltag 8, 40 Teams): von 110 geprüften Zielen fielen 101 auf Zahlungsbereitschaft null, 9 Gebote je Fenster; die Zahlen des Deckels (Anteil, Faktor) bewegten nichts.

**Neu:** `ZB ≤ 2 × Preis(Alternative)` (Konstante `KV_ERSATZ_DOPPELT`), sonst unverändert (N voll ohne gleichwertige Alternative). Stufen-Deckel (2,5 / 1,8 / 1,5 × MW), Richtpreis-Deckel und Budget (Kasse minus Rücklage, reserviert) gelten weiter.

**Messung (gleicher Stand):** 15 Gebote statt 9 (ganz ohne Deckel: 15), Betrag ÷ Marktwert Ø 1,12 (vorher 1,06), Median 1,25, höchstes 1,54, keines über 2,0. Strenger (×1,5): 13 Gebote, höchstens 1,46.
