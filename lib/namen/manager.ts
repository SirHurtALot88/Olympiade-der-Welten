/**
 * MANAGER IN DEN TEXTEN (Chris, 02.01.: „ueberall, wo man draufklicken kann, will man auch draufklicken koennen“): alle
 * Manager, die heute im Amt sind oder im Spielstand als Entlassene stehen, mit Karte (Typ, Klub, Grund). Klick = Teamseite.
 */
import type { GameState, ManagerEntlassungsGrund } from "@/lib/data/olyDataTypes";
import { getTeamGeneralManagerProfile } from "@/lib/foundation/team-general-managers";
import type { NamenInfo } from "@/lib/zeitung/typen";

export type ManagerZiel = { art: "manager"; id: string; name: string; klubId: string; info: NamenInfo };

const GRUND: Record<ManagerEntlassungsGrund, string> = {
  board_objective_missed: "Saisonziel verfehlt",
  losing_streak: "Niederlagenserie",
  cash_crisis: "Finanzkrise",
  low_board_confidence: "kein Vertrauen mehr",
  high_board_pressure: "zu viel Druck",
};

const cache = new WeakMap<GameState["seasonState"], ManagerZiel[]>();

export function managerZiele(gs: GameState): ManagerZiel[] {
  if (!gs.seasonState) return [];
  const schon = cache.get(gs.seasonState);
  if (schon) return schon;
  const ziele = new Map<string, ManagerZiel>();
  const dazu = (gmId: string | null | undefined, klubId: string, zeile: (klub: string) => string) => {
    const p = getTeamGeneralManagerProfile(gmId);
    if (!p || ziele.has(p.name)) return;
    const klub = gs.teams.find((t) => t.teamId === klubId)?.name;
    if (!klub) return;
    const initialen = p.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    ziele.set(p.name, { art: "manager", id: p.gmId, name: p.name, klubId, info: { klasse: p.title, verein: zeile(klub), bild: null, initialen } });
  };
  // Erst die Amtierenden: wer entlassen wurde und anderswo weiterarbeitet, steht bei seinem heutigen Klub.
  for (const [klubId, a] of Object.entries(gs.seasonState?.teamGeneralManagers ?? {})) dazu(a.gmId, klubId, (k) => `Manager: ${k}`);
  const entlassen = (grund: ManagerEntlassungsGrund | null | undefined) => (klub: string) => `zuletzt ${klub}${grund ? `, entlassen: ${GRUND[grund]}` : ""}`;
  for (const w of [...(gs.seasonState?.managerWechsel ?? [])].reverse()) dazu(w.alterGmId, w.teamId, entlassen(w.grund));
  for (const [klubId, a] of Object.entries(gs.seasonState?.teamGeneralManagers ?? {})) dazu(a.previousGmId, klubId, entlassen(a.dismissalReason));
  const aus = [...ziele.values()];
  cache.set(gs.seasonState, aus);
  return aus;
}
