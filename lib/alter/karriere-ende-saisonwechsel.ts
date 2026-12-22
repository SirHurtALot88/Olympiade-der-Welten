/**
 * WIEDERGEBURT ZUM SAISONWECHSEL MIT NEUBERECHNUNG (Scheibe A4, 21.12.). Die reine Rechnung steht in `lib/alter/karriere-ende.ts` (`gebeWiedergeburten`); die Disziplinwerte
 * sind aber Raenge ueber die ganze Liga (`finalizeSeasonEndProgressionLeagueEconomy`), also rechnet dieser Hilfsschritt sie nach den neuen Attributen neu, setzt die Marktwerte
 * und nimmt das neue Leben aus der Veraenderungsspalte (kein Absturz „-40“ im Vergleich zum alten Leben). Ohne Wiedergeburten (Regel aus, nichts zu tun) kommt DIESELBE Referenz zurueck.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gebeWiedergeburten } from "@/lib/alter/karriere-ende";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";

export function gebeWiedergeburtenMitNeuberechnung<T extends GameState>(saveId: string, gameState: T): T {
  const ergebnis = gebeWiedergeburten(saveId, gameState);
  if (ergebnis.ids.length === 0) return ergebnis.gameState;
  return berechneNeueLebenEin(ergebnis.gameState, ergebnis.ids, ergebnis.gameState.seasonState.karriereBuch?.seasonId ?? gameState.season.id);
}

/**
 * Disziplinwerte und Marktwerte (Raenge ueber die ganze Liga) neu rechnen und die Figuren mit neuem Leben aus der Veraenderungsspalte nehmen. Auch fuer neue Figuren der
 * Nachwuchs-Reserve (`lib/nachwuchs/nachwuchs-reserve.ts`).
 */
export function berechneNeueLebenEin<T extends GameState>(gameState: T, neueIds: string[], abgeschlosseneSaisonId: string): T {
  const neu = finalizeSeasonEndProgressionLeagueEconomy({
    gameState,
    seasonId: abgeschlosseneSaisonId,
    progressedPlayerIds: neueIds,
    disciplineBaselinesBefore: new Map(),
  });
  const ids = new Set(neueIds);
  return {
    ...neu,
    players: neu.players.map((p) =>
      ids.has(p.id) ? { ...p, previousDisciplineRatings: p.disciplineRatings, lastSeasonDisciplineValues: p.disciplineRatings, disciplineDelta: {} } : p,
    ),
  } as T;
}
