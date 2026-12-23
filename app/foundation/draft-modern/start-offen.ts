/**
 * WAS FEHLT VOR DEM DRAFT (23.12.): Der Startdraft wartet auf ALLE Menschen-Teams (Budget, dann Sponsor). Wer mehrere Teams steuert,
 * muss wissen, bei welchem noch etwas fehlt. Liest dieselben Funktionen wie `POST /api/draft`; keine eigene Regel. Rein, ohne Schreibwege.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { teamsOhneStartSponsor } from "@/lib/board/start-schritte";
import { teamsOhneVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { canOwnerManageTeam, getTeamControlSettings, getTeamOwner } from "@/lib/foundation/team-control-settings";

import { sitzName } from "./draft-format";

export type StartSchrittOffen = "vorstand" | "sponsor";

export type TeamOffen = {
  teamId: string;
  name: string;
  kuerzel: string;
  ownerId: string | null;
  /** In der Reihenfolge, in der sie erledigt werden; nie leer. */
  fehlt: StartSchrittOffen[];
};

export type StartOffen = {
  /** Eigene Teams mit offener Unterschrift, beginnend beim aktiven Team (danach in Liga-Reihenfolge). */
  eigene: TeamOffen[];
  /** Teams anderer Menschen mit offener Unterschrift. */
  fremde: TeamOffen[];
};

const LEER: StartOffen = { eigene: [], fremde: [] };

const SCHRITT_WORT: Record<StartSchrittOffen, string> = { vorstand: "Budget", sponsor: "Sponsor" };
export const SCHRITT_KNOPF: Record<StartSchrittOffen, string> = { vorstand: "Zum Vorstand", sponsor: "Sponsor wählen" };
export const SCHRITT_NAME: Record<StartSchrittOffen, string> = { vorstand: "Vorstand", sponsor: "Sponsor" };

export function startOffen(gameState: GameState, ownerId: string | null | undefined, aktivTeamId: string | null | undefined): StartOffen {
  if (gameState.season.id !== "season-1" || (gameState.seasonState.ligaDraft?.verlauf?.length ?? 0) > 0) return LEER;
  const ohneBudget = new Set(teamsOhneVereinbarung(gameState));
  const ohneSponsor = new Set(teamsOhneStartSponsor(gameState));
  if (ohneBudget.size === 0 && ohneSponsor.size === 0) return LEER;
  const start = Math.max(0, gameState.teams.findIndex((team) => team.teamId === aktivTeamId));
  const reihe = [...gameState.teams.slice(start), ...gameState.teams.slice(0, start)];
  const eigene: TeamOffen[] = [];
  const fremde: TeamOffen[] = [];
  for (const team of reihe) {
    const fehlt: StartSchrittOffen[] = [];
    if (ohneBudget.has(team.teamId)) fehlt.push("vorstand");
    if (ohneSponsor.has(team.teamId)) fehlt.push("sponsor");
    if (fehlt.length === 0) continue;
    const einstellung = getTeamControlSettings(gameState, team.teamId);
    const zeile = { teamId: team.teamId, name: team.name, kuerzel: team.shortCode, ownerId: getTeamOwner(einstellung), fehlt };
    (ownerId && canOwnerManageTeam(einstellung, ownerId) ? eigene : fremde).push(zeile);
  }
  return { eigene, fremde };
}

/** Das naechste eigene Team, das NICHT das aktive ist — nur dann, wenn beim aktiven nichts mehr fehlt. */
export function anderesOffenesTeam(offen: StartOffen, aktivTeamId: string | null | undefined): TeamOffen | null {
  const erstes = offen.eigene[0];
  return erstes && erstes.teamId !== aktivTeamId ? erstes : null;
}

const teamText = (team: TeamOffen) => `${team.name} (${team.fehlt.map((f) => SCHRITT_WORT[f]).join(" und ")})`;

export function eigeneOffenText(offen: StartOffen): string {
  return `Noch offen bei deinen Teams: ${offen.eigene.map(teamText).join(", ")}.`;
}

/** „Der Draft wartet auf Franky: …“ — je Mensch ein Abschnitt. */
export function wartetAufText(offen: StartOffen): string {
  const jeMensch = new Map<string, TeamOffen[]>();
  for (const team of offen.fremde) {
    const name = team.ownerId ? sitzName(team.ownerId) : "Mitspieler";
    jeMensch.set(name, [...(jeMensch.get(name) ?? []), team]);
  }
  return `Der Draft wartet auf ${[...jeMensch].map(([name, teams]) => `${name}: ${teams.map(teamText).join(", ")}`).join(" · auf ")}.`;
}
