# Ablöse-Modell, Scheibe P1a: Richtpreis als Anzeige (19.12.2026)

Konzept: `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitte 8 und 8a, Bau-Reihenfolge Abschnitt 18 (Punkt 6). Gerüst: `docs/regeln/verhandlung.md` (Oberschalter V0).

## Was es ist

Der **Marktwert bleibt eine Rechenstelle** (`getPlayerDisplayMarketValue`) und schwankt nie. Die Dynamik steckt im **Richtpreis der Ablöse**:

`Richtpreis = Marktwert × Nachfrage × Vertrag × Bracket-Faktor × Wechselwunsch`

- **Bracket-Faktor** = der heutige Verkaufsfaktor (`buildTransfermarktSaleFactorBreakdown`, Stufe plus Leistungsrang, Konstanten in `lib/market/verkaufsfaktor-kern.ts`), unverändert.
- **Vertrag** (Chris 19.12.: nicht starr pauschal, eher wie im Football Manager): stetig in der Restlaufzeit, in Spieltagen gerechnet. Stützpunkte 3 Saisons und mehr 1,00, 2 Saisons 0,85, 1 Saison 0,55, ein halbes Jahr 0,35, nichts mehr 0 (ablösefrei); dazwischen gerade Linien (`abloeseVertragFaktor`).
- **Nachfrage** (0,90 bis 1,40) und **Wechselwunsch** (× 0,75) sind Eingänge der Funktion, im Spiel gibt es dafür noch keine Daten. Bis dahin gelten die neutralen 1,00; die Hover-Anzeige sagt das offen.
- **Untergrenze** 35 % der Restgehälter; **Deckel** 2,0 × Marktwert; bei zwei und mehr Saisons Rest Untergrenze 0,5 × Marktwert, darunter 0,10 × Marktwert.
- **Normierung** (8a): Mit neutraler Nachfrage und langem Vertrag ist der Richtpreis gleich dem heutigen Verkaufswert (MW × Bracket-Faktor), das Liga-Gleichgewicht (Ø 0,95 bis 0,98 × MW) bleibt also erhalten. Die Nachfrage-Spanne wird erst in P1b mit dem Schnellmodell W0 auf Ø 0,97 × MW eingestellt.

## Was es nicht ist

**Nur Anzeige.** Kauf, Verkauf, Vertragsende, KI-Budget und Wertung lesen die Zahl nicht; der Fingerabdruck der Wertung bleibt unverändert. Der Verkaufswert (VK) beim späteren Draft-Vorrecht bleibt MW × Bracket-Faktor.

## Wo es steht

- Kern und Spielstand-Funktion: `lib/market/abloese-modell.ts` (`abloeseKern` rein, `abloeseFuer(gameState, player, rosterEntry)` für alle Anzeigen, `abloeseHoverText`, `abloeseAnzeige`).
- Stempel `seasonState.abloeseModell` (`lib/resolve/abloese-modell.ts`, Rückweg `OLY_ABLOESE_MODELL=alt`). **Die Anzeige erscheint nur, wenn der Oberschalter `verhandlungNeuFuer` wahr ist UND dieser Stempel „neu“ ist** (Unterstempel-Regel aus V0). Standard heute: Oberschalter `alt`, also nirgends sichtbar. Zum Ansehen auf dem Server `OLY_VERHANDLUNG=neu` setzen.
- Anzeigen, nur für den **eigenen** Spieler (wie der Verkaufswert; Fremde zeigen nur den Marktwert): Spielerprofil (Tab Vertrag, Überblick, Kurzprofil) als Zeile „Richtpreis Ablöse“ (`app/foundation/spielerprofil/RichtpreisAbloese.tsx`, Faktoren im Hover) und Verkaufs-Ansicht im Transfermarkt (`KaderAnsichten.tsx`, Zeile unter „gegen Kaufpreis“, Vorschau-Antwort `abloese`).
- Tests: `tests/abloese-modell-kern.test.ts`, `tests/abloese-modell-stempel.test.ts`.

## Offen für P1b und danach

Nachfrage aus echten Interessenten, Wechselwunsch aus dem Spieler-Zustand, Normierung per Schnellmodell, Richtpreis für fremde Spieler im Angebotsablauf (V1), KI-Budgetplan mit der Ablöse statt dem Marktwert, Stempelwert „scharf“.
