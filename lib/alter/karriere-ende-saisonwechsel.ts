/**
 * WIEDERGEBURT ZUM SAISONWECHSEL MIT NEUBERECHNUNG (Scheibe A4, 21.12.). Die reine Rechnung steht in `lib/alter/karriere-ende.ts` (`gebeWiedergeburten`); die Disziplinwerte
 * sind aber Raenge ueber die ganze Liga (`finalizeSeasonEndProgressionLeagueEconomy`), also rechnet dieser Hilfsschritt sie nach den neuen Attributen neu, setzt die Marktwerte
 * und nimmt das neue Leben aus der Veraenderungsspalte (kein Absturz „-40“ im Vergleich zum alten Leben). Ohne Wiedergeburten (Regel aus, nichts zu tun) kommt DIESELBE Referenz zurueck.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ordneNeueFigurEin } from "@/lib/training/klassen-saisonwechsel";
import { gebeWiedergeburten } from "@/lib/alter/karriere-ende";
import { machNachfolger } from "@/lib/alter/nachfolger";
import { aktiveFreigaben, leseFreigaben } from "@/lib/werkstatt/freigabe-ablage";
import { finalizeSeasonEndProgressionLeagueEconomy } from "@/lib/progression/season-end-xp-apply-service";

export function gebeWiedergeburtenMitNeuberechnung<T extends GameState>(saveId: string, gameState: T): T {
  const wiedergeburt = gebeWiedergeburten(saveId, gameState);
  if (wiedergeburt.ids.length === 0) return wiedergeburt.gameState;
  // NACHFOLGER (Teil `nachfolger`): statt desselben Spielers mit 18 ein eigener, der Alte wird Akte.
  const werkstatt = aktiveFreigaben(leseFreigaben()).map((f) => f.name);
  const ergebnis = machNachfolger(saveId, gameState, wiedergeburt.gameState, wiedergeburt.ids, werkstatt);
  if (ergebnis.ids.length === 0) return ergebnis.gameState;
  const abgeschlossen = ergebnis.gameState.seasonState.karriereBuch?.seasonId ?? gameState.season.id;
  const neu = finalizeSeasonEndProgressionLeagueEconomy({
    gameState: ergebnis.gameState,
    seasonId: abgeschlossen,
    progressedPlayerIds: ergebnis.ids,
    disciplineBaselinesBefore: new Map(),
  });
  const ids = new Set(ergebnis.ids);
  // KLASSEN-AUSGLEICH: das neue Leben bekommt seine Klasse aus den neuen Werten (bei engem Rennen eine schwach besetzte) und einen neuen Anker.
  return {
    ...neu,
    players: neu.players.map((p) =>
      ids.has(p.id) ? { ...ordneNeueFigurEin(neu, p), previousDisciplineRatings: p.disciplineRatings, lastSeasonDisciplineValues: p.disciplineRatings, disciplineDelta: {} } : p,
    ),
  } as T;
}
