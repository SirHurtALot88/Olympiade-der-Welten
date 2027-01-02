/**
 * FENSTER_UEBERHANG, die Pruefung: wessen Kader ist fuer den Fensterschluss zu voll? Rein und ohne Schreibwege, laeuft auch im Browser
 * (die Winterpause-Seite und `kalender-halt.ts` fragen hier). Verkauft und aufgeloest wird in `fenster-ueberhang-schluss.ts`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { entwicklungsKaderVon } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { KADER_UEBERHANG, kaderUeberhangText } from "@/lib/market/fenster-ueberhang-lage";
import { istMittelFensterOffen } from "@/lib/market/transfer-mitte-fenster";
import { fensterUeberhangAktivFuer } from "@/lib/resolve/fenster-ueberhang";

export const ueberMax = (gs: GameState, teamId: string) => entwicklungsKaderVon(gs, teamId).ueberMax;

export function verkauftSelbst(gs: GameState, teamId: string): boolean {
  const s = getTeamControlSettings(gs, teamId);
  return s?.controlMode === "manual" && !isBereichDelegiert(s, "transfers");
}

/** Sperrgruende am Fensterschluss: je selbst verkaufendem Team `kader_ueberhang:<teamId>:<anzahl>`. */
export function kaderUeberhangSperrgruende(gs: GameState): string[] {
  if (!fensterUeberhangAktivFuer(gs)) return [];
  return gs.teams
    .filter((team) => verkauftSelbst(gs, team.teamId) && ueberMax(gs, team.teamId) > 0)
    .map((team) => `${KADER_UEBERHANG}:${team.teamId}:${ueberMax(gs, team.teamId)}`);
}

/** Haelt der volle Kader eines dieser Teams das Fenster zur Saisonmitte auf? Der fertige Satz, sonst `null`. */
export function kaderZuVollText(gs: GameState, teamIds: readonly string[]): string | null {
  if (!istMittelFensterOffen(gs)) return null;
  const grund = kaderUeberhangSperrgruende(gs).find((code) => teamIds.includes(code.split(":")[1]!));
  return grund ? kaderUeberhangText(gs, grund) : null;
}
