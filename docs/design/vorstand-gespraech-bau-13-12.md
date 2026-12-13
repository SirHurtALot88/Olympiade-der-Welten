# Vorstandsgespräch-Umbau (Bau, 13.12.)

Vorlage: Mockup `public/mockups/vorstand-gespraech-13-12.html`, Konzept `vorstand-ziel-tausch-07-12.md`. Chris, 13.12.: „ok passt für mich dann bitte so einbauen“.

- **Stempel** `seasonState.vorstandGespraechRegel` (Modul `lib/resolve/vorstand-gespraech-regel.ts`, Abfrage `vorstandGespraechNeuFuer(gameState)`). Neues Spiel: ab Saison 1; laufender Spielstand: ab dem nächsten Saisonwechsel. Rückweg `OLY_VORSTAND_GESPRAECH=alt`, Notbremse `=alt-sofort`. Im Alt-Zweig ist alles bitgleich wie vorher.
- **Rechnung** nur in `lib/finance/vorstand-gespraech.ts` (`beurteileGespraech`, `stelleGespraechAntrag`); die Oberfläche `app/foundation/office/VorstandGespraech.tsx` simuliert damit (gezeigt = gebucht). Zustimmung und angenommener Gegenvorschlag verbrauchen ein Gespräch, Ablehnung und Sperre nicht (#2150 bleibt).
- **Ziel tauschen** (`lib/board/ziel-tausch-angebote.ts`, `lib/board/ziel-latte.ts`): immer drei Ersatzangebote, nie „kein Ersatz“; die geänderte Latte steht dauerhaft am Ziel (`lattenTausch`).
- **Neue Gegenleistungen:** Zusatzziel übernehmen, Zweites Gespräch abgeben. **Weich:** Gehaltsbudget einfrieren (Bruch −0,3 Vertrauen).
- **Nicht gebaut:** KI-Tausch (Konzept §7), Marketing-Termin des Stars, die zwei Budget-Gespräch-Gegenleistungen aus dem Mockup (`vorstand-budget-gespraech.ts` ist in Arbeit, PR #2170).
- Aufnahmen: `docs/design/vorstand-gespraech-bau-13-12/` (Skript `scripts/aufnahme-vorstand-gespraech-13-12.mjs`, Sichtkopie des Live-Abbilds mit Stempel „neu“).
