# VK und Preis-Brackets entfallen (Stempel `vkWeg`, Chris 21.12.)

**Anlass, Chris 21.12. wörtlich (sinngemäß):** Der VK fällt weg. Brackets gibt es nicht mehr. Ein Spieler mit höherem VK als Marktwert darf es gar nicht mehr geben, weil sich der Marktwert jetzt aus anderen Faktoren entwickelt (`docs/regeln/marktwert.md`). Der Marktwert bleibt: er ist der Wert zwischen den Klubs.

## Regel

- **Stempel** `seasonState.vkWeg` (`lib/resolve/vk-weg.ts`, Abfrage nur `vkWegAktivFuer(gameState)`), **nur neue Spiele** (Marke `ursprung: "neu"`, Muster `abgabeAufloesung`); Laden, Saisonwechsel und Spieltag schalten nie von `alt` auf `neu`. Rückweg `OLY_VK_WEG=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.
- **Logik (eine Rechenstelle):** `buildTransfermarktSaleFactorBreakdown` liefert mit Stempel Faktor 1, kein Bracket, keinen Rang (`factorSource: "vk_weg"`); Preis = Marktwert (im Freeze-Fenster der eingefrorene Saison-MW). Damit lesen alle Rechenwege ohne eigene Änderung den Marktwert: Verkaufs-Vorschau und Buchung, Vertragsende des ersten Draft-Vertrags, Auslands-Angebote (Grundlage), Vertragswert W, Laufzeit-Forderung, Draft-Adapter, Vermittler, Ablöse-Richtpreis (`bracketFaktor` = 1).
- **Preisstufe** (`applySellPricingPolicyToBreakdown`): mit Stempel hebt auch ein starker Team-Fit den Preis nie über den Marktwert (`identityFitMultiplier` höchstens 1). Zeitpunkt, Kaderdruck und Liquidität (nur nach unten) bleiben.
- **Käufer-Gebot (KB1a):** der Deckel nach Marktwert-Stufe (2,5 / 1,8 / 1,5 × MW) entfällt mit Stempel, weil es keine Stufe mehr gibt (`stufe` = null → Deckel 1,8 × MW für alle, `kbDeckelFaktor`).
- **Anzeige:** mit Stempel steht nirgends mehr „VK“, „Verkaufswert“, „Verkaufsfaktor“, „Netto bei Verkauf“: Team (Kopfkachel Kaderwert nur Summe der Marktwerte, Kader-Karten und Liste zeigen MW ohne Klammer, Sortier-Chips ohne „VK − MW“), Verträge (Spalten Verkaufspreis und Netto weg), Spielerliste (Spalte „MW“, Spalte „Wertänderung“ weg), Spielerprofil (Zeile „Verkaufswert (erwartet)“ weg, Profil und Seitenfenster), Transfermarkt Verkaufs-Ansicht (Zeile Verkaufsfaktor weg, „Preis“ statt „Verkaufspreis“, „Aktueller VK“ weg), Verhandlungstisch („Ziehen lassen“, „Abgang“), Postfach (Auslands-Angebot zeigt den Marktwert), Freigabe-Texte („ablösefrei“). Wo ein Preis gebraucht wird, steht der Marktwert bzw. die Ablöse (Richtpreis, Forderung). Ohne Stempel (alte Spiele) bleibt alles wie bisher.
- **Immer (auch ohne Stempel):** „VK vormerken / VK vorgemerkt“ heißt jetzt „Verkauf vormerken / Verkauf vorgemerkt“ (gemeint war nie der Verkaufswert).

## Nicht angefasst, Entscheidung offen

- **Auslands-Angebote mit Preis `auslandsPreis`** (`lib/schatten/auslands-preis.ts`): der Aufschlag über dem Marktwert richtet sich nach der alten Bracket-Tabelle (`getBracketRange`, billige Spieler größerer Aufschlag). Das ist ein anderer Klub, der zahlt, also bleibt es; ob die Tabelle ebenfalls weg soll, entscheidet Chris.
- **OVR-Rechnung** (`lib/foundation/player-rating-contract.ts`, `bracketPerfComp`): die Bewertung enthält eine Leistungs-Komponente gegen Spieler ähnlichen Marktwerts (neun Marktwert-Klassen). Das ist Spielerbewertung, kein Preis.
- **Preisklassen-Filter** (`playerBracketFilter`, `marketBracketFilter`, Zähler in `use-foundation-cross-tab-player-directory.ts`): kein sichtbares Bedienelement mehr, nur Zustand und Rechnung, nicht ausgebaut.
- **Handgeld-Staffel** nach Marktklasse (`MARKET_BRACKET_DEFINITIONS`, `lib/contracts/handgeld.ts`): Perzentil des Marktwerts, kein Preis-Faktor, bleibt.
- **Alte Ansichten, nicht mehr im Pfad:** `teams-v2/FoundationTeamsDetailPanel.tsx`, `FoundationTeamsNewLook.tsx`, `team-profile/TeamProfileNewLook.tsx` (nur die Beschriftung „VK vormerken“ geändert); `PlayerDrawerHistoryTable` (Spalten „Verkaufswert“ und „Faktor“ im Karriere-Archiv des Arena-Drawers).
- **Anzeigefeld `expectedSellValue` / `grossSalePrice`** bleibt im Datenmodell (Verkaufs-Vorschau, Buchung); mit Stempel gleich Marktwert × Preisstufe, nur nicht mehr als „VK“ beschriftet.
- **Verkaufen-Knopf** in Kader-Karten und Verträgen bleibt (Verkauf im Fenster oder vormerken); ob er in „Vormerken“ umbenannt wird, ist offen.

## Prüfen

`tests/vk-weg-stempel.test.ts` (Schalter, nur neue Spiele, Rückweg, Notbremse), `tests/vk-weg-logik.test.ts` (Faktor 1 mit Stempel, Bracket-Rang ohne Stempel unverändert, Preis nie über Marktwert, Notbremse). Der Fingerabdruck der Wertung ist nicht berührt (Wirtschaft, keine Arena).

**Tutorial-Satz:** kein Tutorial-Satz betroffen (Wächter `tests/tutorial-touren.test.ts` prüft nur Anker; Lexikon `lib/ui/game-encyclopedia.ts` nennt „Verkaufspreis“ noch in zwei Erklärtexten, nicht angepasst).
