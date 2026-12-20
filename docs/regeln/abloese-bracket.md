# Ablöse ohne Bracket (Stempel `abloeseBracket`, 19.12.)

Chris 19.12.: Der Marktwert ist grob das, was andere Teams zahlen würden. Keine Brackets und Vielfachen im Preis, sonst verkauft man zur Saisonmitte Spieler zum x-Fachen und holt gleich starke billiger (Arbitrage).

- **Regel:** `abloeseFuer` (`lib/market/abloese-modell.ts`) rechnet im neuen Spiel ohne Bracket-Faktor: Richtpreis = MW × Nachfrage × Vertrag × Abgabedruck × Wechselwunsch. Vorher halbe Spreizung (N12, 0,83 bis 1,33). Verkaufswert (VK, Vertragsende, Draft-Vorrecht) und Marktwert-Anzeige bleiben unverändert.
- **Stempel:** `seasonState.abloeseBracket` (`lib/resolve/abloese-bracket.ts`), Unterstempel unter `verhandlungRegel` (`abloeseBracketAktivFuer`). Neues Spiel ab Saison 1, laufender Spielstand ab nächstem Saisonwechsel. Rückweg `OLY_ABLOESE_BRACKET=alt`.
- **Wer liest es:** Anzeige (Spielerprofil, Verkaufs-Ansicht) und die Käufer-Gebote KB1a (`seasonState.kiGebote`). Gebucht wird heute nichts davon (Kette #2562/#2600/#2604 nicht auf main).
- **Noch nicht ohne Bracket (Folge-Arbeit):** der Verkauf an den „Markt“ (`transfermarkt-sell-pricing-policy`, VK = MW × Faktor, bis 1,65), die Auslands-Angebote T5 bis T7 (#2619, Aufschlag auf VK) und das Mittelfenster der KI (Verkauf ~1,4 × MW). Erst wenn auch sie auf der Ablöse-Formel stehen, ist die Arbitrage zu.
- **Modellzahlen** (`/mnt/project-files/transferwelt/preis-modell-19-12/bericht.md`, `scripts/wirtschafts-modell/preis-szenarien.ts`): Bracket 0 allein senkt die Abschlüsse zwischen Teams (35 → 22), erst mehr Gebotsrunden (12) und eine höhere Zahlungsbereitschaft (×1,3 bei Richtpreis ×0,85) bringen sie auf 59, ohne dass die Wirtschaft kippt. Diese Käufer-Seite gibt es erst mit der Buchung (V1/V3).
