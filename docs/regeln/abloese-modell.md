# Ablöse-Modell, Scheiben P1a und P1b: Richtpreis als Anzeige (19.12.2026)

Konzept: `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitte 8 und 8a, Bau-Reihenfolge Abschnitt 18 (Punkt 6). Gerüst: `docs/regeln/verhandlung.md` (Oberschalter V0).

## Was es ist

Der **Marktwert bleibt eine Rechenstelle** (`getPlayerDisplayMarketValue`) und schwankt nie. Die Dynamik steckt im **Richtpreis der Ablöse**:

`Richtpreis = Marktwert × Nachfrage × Vertrag × Bracket-Faktor (halbe Spreizung) × Abgabedruck × Wechselwunsch`

**Stand P1b (19.12.): PM-Beschluss N12** aus dem Schnellmodell W1b (`docs/design/wirtschafts-modell-w1b-abloese-19-12.md` aus PR #2564, Tabellen `/mnt/project-files/wirtschafts-modell/w1b/`, Modellzahlen, keine Messung am Spiel). Die Zahlen von P1a (Vertrag 0 / 0,35 / 0,55 / 0,85 / 1,0, voller Bracket, Druck aus allen Gründen) sind ersetzt.

- **Vertrag** (Chris 19.12.): wirkt erst unter einer Saison Rest. Ab 1 Saison 1,00, ein halbes Jahr 0,80, nichts mehr 0 (ablösefrei), dazwischen gerade Linien (`abloeseVertragFaktor`, Spieltage gezählt über `restSaisonenMitBruchteil`). Kein Abschlag für Laufzeit darüber.
- **Bracket-Faktor** = der heutige Verkaufsfaktor (`buildTransfermarktSaleFactorBreakdown`, Stufe plus Leistungsrang, `lib/market/verkaufsfaktor-kern.ts`), in der Ablöse mit **halber Spreizung**: `1 + 0,5 × (Faktor − 1)`, also 0,83 bis 1,33. Grund: Verkauft werden meist die Schwächeren ihrer Stufe; mit vollem Bracket liegt das Mittelfeld nicht im Band. Der **Verkaufswert (VK)** (Vertragsende, Draft-Vorrecht) bleibt MW × voller Faktor, Marktwert und VK-Anzeige sind unverändert.
- **Abgabedruck nur für Überzählige** (`abgabedruckImKader`, `abgabedruckUeberzaehlig`): Rang im Kader nach `rating` (dann Marktwert), Wunschkader und Maximum aus `deriveRosterTargets`. Die besten 6 und alle Spieler innerhalb des Wunschkaders haben A = 0; ab dem Wunschkader steigt A (0,7, dann 1,0), ab dem Maximum 1,0. Abschlag `0,90 − 0,40 × A`, Untergrenze mit Druck 0,25 × Marktwert. **Letztes Vertragsjahr, Wechselwunsch und knappe Kasse drücken den Preis nicht** (sie dürfen den Spieler nur auf die Transferliste bringen). **Die Transferliste hat keinen Grundabschlag** (Faktor 1,00); sie gibt es als Spielmechanik erst mit TL1.
- **Wechselwunsch** × 0,75 und **Nachfrage** (0,90 bis 1,40) sind Eingänge der Funktion, im Spiel gibt es dafür noch keine Daten (neutral 1,00; der Hover sagt es offen).
- **Untergrenze** 35 % der Restgehälter; **Deckel** 2,0 × Marktwert; ohne Druck bei zwei und mehr Saisons Rest Untergrenze 0,5 × Marktwert, darunter 0,10 × Marktwert.
- **Zielbänder (Chris/PM 19.12.):** Formel-Ebene (ab 1 Saison Rest, ohne Druck und Wechselwunsch) etwa **0,96 × MW**; tatsächlich Verkaufte **0,7 bis 0,9 × MW** (Schnellmodell N12: 0,76, Mittelfeld 0,6 bis 1,5 × MW zu 99 %); Richtpreis eines Durchschnitts-Spielers 0,95 bis 1,0. Latte „Ablöse ÷ Richtpreis 1,05 bis 1,20“ erst mit der echten Käufer-Rechnung.
- **Tabelle am Abbild** (`npx tsx scripts/abloese-tabelle.ts --abbild /tmp/abbild.sqlite`, CF1, Spieltag 8, 439 Kaderspieler): Richtpreis ÷ MW bei Rest 0,25 / 0,5 / 0,75 / 1 / 2 / 3 Saisons = **0,39 / 0,79 / 0,88 / 0,98 / 0,98 / 0,98** (Stufe 1 bis 3, 4 bis 6, 7 bis 9 liegen höchstens 0,01 auseinander, weil der halbe Bracket die Stufen eng hält). Die echten Restlaufzeiten (Ø 0,56 Saisons, alle Startverträge) geben Ø 0,81. **Befund:** Im Abbild hat kein Spieler Abgabedruck, weil die KI ihre Kader auf dem Wunschkader hält (0 von 439 über `playerOpt`); der Druck greift erst bei einem Kader über dem Wunschkader (Draft-Auffüllung, Käufe, Ausland-Abgänge im Modell).

## Was es nicht ist

**Nur Anzeige.** Kauf, Verkauf, Vertragsende, KI-Budget und Wertung lesen die Zahl nicht; der Fingerabdruck der Wertung bleibt unverändert. Der Verkaufswert (VK) beim späteren Draft-Vorrecht bleibt MW × voller Bracket-Faktor. Auch P1b ändert nur die Formel hinter der Anzeige: **kein neuer Stempel**, der Richtpreis erscheint weiter nur, wenn `verhandlungNeuFuer` wahr UND `abloeseModell` „neu“ ist (`alt` = kein Effekt, nichts sichtbar).

## Wo es steht

- Kern und Spielstand-Funktion: `lib/market/abloese-modell.ts` (`abloeseKern` rein, `abloeseFuer(gameState, player, rosterEntry)` für alle Anzeigen, `abloeseHoverText`, `abloeseAnzeige`).
- Stempel `seasonState.abloeseModell` (`lib/resolve/abloese-modell.ts`, Rückweg `OLY_ABLOESE_MODELL=alt`). **Die Anzeige erscheint nur, wenn der Oberschalter `verhandlungNeuFuer` wahr ist UND dieser Stempel „neu“ ist** (Unterstempel-Regel aus V0). Standard heute: Oberschalter `alt`, also nirgends sichtbar. Zum Ansehen auf dem Server `OLY_VERHANDLUNG=neu` setzen.
- Anzeigen, nur für den **eigenen** Spieler (wie der Verkaufswert; Fremde zeigen nur den Marktwert): Spielerprofil (Tab Vertrag, Überblick, Kurzprofil) als Zeile „Richtpreis Ablöse“ (`app/foundation/spielerprofil/RichtpreisAbloese.tsx`, Faktoren im Hover) und Verkaufs-Ansicht im Transfermarkt (`KaderAnsichten.tsx`, Zeile unter „gegen Kaufpreis“, Vorschau-Antwort `abloese`).
- Tests: `tests/abloese-modell-kern.test.ts`, `tests/abloese-modell-anzeige.test.ts`, `tests/abloese-modell-stempel.test.ts`. Tabelle: `scripts/abloese-tabelle.ts`.

## Offen danach

Nachfrage aus echten Interessenten, Wechselwunsch aus dem Spieler-Zustand, Gebotsrunden im Spiel (das Modell braucht acht, damit 30 und mehr Geschäfte zwischen Teams bleiben), Messung am Spiel gegen die Zielbänder, Richtpreis für fremde Spieler im Angebotsablauf (V1), KI-Budgetplan mit der Ablöse statt dem Marktwert, Stempelwert „scharf“.
