/**
 * KI_STUFEN, ZURUFE (31.12., `docs/regeln/ki-stufen.md`): wie oft der Co-Trainer danebenliegt, je Seite der Begegnung.
 * Leer (beide Seiten „Blutzoll“ oder keine Zurufe): Umschlag und Eingabe-Hash bleiben Zeichen für Zeichen die alten.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { kiStufenProfilFuer } from "@/lib/ai/ki-stufe-werte";
import { eingriffeUmschlag } from "@/lib/resolve/eingriffe-regel";

/** Der heutige Wert des Motors (`ZF_ZW.kiFehler` in arena-engine/61-12b-zeitfahren-zurufe.js). */
export const ZURUF_KI_FEHLER_BLUTZOLL = 0.4;

export function zurufKiFehlerUmschlag(
  gameState: GameState,
  disziplin: string | null | undefined,
  matchdayId: string | null | undefined,
  heimTeamId: string,
  gastTeamId: string,
): { zurufKiFehler?: [number, number] } {
  if (!eingriffeUmschlag(gameState, disziplin, matchdayId).zurufWirkung) return {};
  const [heim, gast] = [heimTeamId, gastTeamId].map((teamId) => kiStufenProfilFuer(gameState, teamId)?.zurufFehler ?? null);
  if (heim == null && gast == null) return {};
  return { zurufKiFehler: [heim ?? ZURUF_KI_FEHLER_BLUTZOLL, gast ?? ZURUF_KI_FEHLER_BLUTZOLL] };
}
