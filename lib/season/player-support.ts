import type { GameState } from "@/lib/data/olyDataTypes";
import { buildPlayerDisciplineLaufbahn } from "@/lib/season/player-discipline-laufbahn";

/**
 * SUPPORT in der Spielerakte (Teamhilfe, 13.12.; TDM 16.12.): Hilfen des Spielers in der laufenden Saison und in der Karriere, summiert ueber alle
 * Disziplinen. Gelesen aus der Disziplin-Laufbahn (`lib/season/player-discipline-laufbahn.ts`), also dieselbe Quelle wie der Rest der
 * Akte. `null`, solange der Spieler nie geholfen hat und nie Hilfe bekam. Reine Anzeige.
 */
export type SupportZeile = { hilfen: number; hilfenBekommen: number; hochgezogen: number; angeschoben: number; opferSek: number; heilungen: number; geheilt: number; abgefangen: number; abgefangenSchaden: number };
export type PlayerSupportSicht = { saison: SupportZeile | null; karriere: SupportZeile };

const leer = (): SupportZeile => ({ hilfen: 0, hilfenBekommen: 0, hochgezogen: 0, angeschoben: 0, opferSek: 0, heilungen: 0, geheilt: 0, abgefangen: 0, abgefangenSchaden: 0 });

function addiere(a: SupportZeile, c: Record<string, number> | undefined): SupportZeile {
  if (!c) return a;
  return {
    hilfen: a.hilfen + (c.hilfen ?? 0),
    hilfenBekommen: a.hilfenBekommen + (c.hilfenBekommen ?? 0),
    hochgezogen: a.hochgezogen + (c.hochgezogen ?? 0),
    angeschoben: a.angeschoben + (c.angeschoben ?? 0),
    opferSek: Math.round((a.opferSek + (c.opferSek ?? 0)) * 10) / 10,
    heilungen: a.heilungen + (c.heilungen ?? 0),
    geheilt: Math.round((a.geheilt + (c.geheilt ?? 0)) * 10) / 10,
    abgefangen: a.abgefangen + (c.abgefangen ?? 0),
    abgefangenSchaden: Math.round((a.abgefangenSchaden + (c.abgefangenSchaden ?? 0)) * 10) / 10,
  };
}

const hatDaten = (z: SupportZeile) => z.hilfen > 0 || z.hilfenBekommen > 0;

export function buildPlayerSupport(gameState: GameState, playerId: string): PlayerSupportSicht | null {
  let saison = leer();
  let karriere = leer();
  for (const laufbahn of buildPlayerDisciplineLaufbahn(gameState, playerId).values()) {
    karriere = addiere(karriere, laufbahn.career);
    for (const s of laufbahn.seasons) if (s.isActiveSeason) saison = addiere(saison, s.counters);
  }
  if (!hatDaten(karriere)) return null;
  return { saison: hatDaten(saison) ? saison : null, karriere };
}
