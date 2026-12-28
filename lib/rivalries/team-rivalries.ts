import { gemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState, Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { ligaZuordnungDerSaison } from "@/lib/season/liga-raenge";
import { kalenderFuer } from "@/lib/season/saison-kalender";

type CoreAxis = "pow" | "spe" | "men" | "soc";

export type TeamRelationshipRecord = {
  fromTeamId: string;
  toTeamId: string;
  value: number;
  source: "team_relationship_sheet";
};

export type TeamRivalryLedgerEntry = {
  rivalryId: string;
  teamAId: string;
  teamBId: string;
  teamAValue: number;
  teamBValue: number;
  intensity: number;
  isMutual: boolean;
  theme: "overall" | "power" | "speed" | "mental" | "social";
  label: string;
  status: "active" | "dormant";
  source: "team_relationship_sheet";
};

const TEAM_RELATIONSHIP_CSV = `Team,Kürzel,A-A,B-P,B-B,C-C,C-S,D-L,D-P,G-G,H-R,L-R,P-S,L-K,M-M,M-S,N-W,N-N,P-C,R-L,R-R,R-C,S-S,S-C,T-T,T-C,T-G,U-A,V-D,V-W,V-V,W-W,W-L,Z-H,L-D,C-K,C-D,L-B,H-T,P-I,W-D,S-E
Armageddon Aftermath,A-A,X,-1,-1,-2,-1,-5,-2,-2,-3,-3,-1,-3,-1,-1,-1,-1,-1,-1,-1,-1,2,-1,-1,-1,-1,-1,-1,-2,-1,-5,0,-1,-1,-1,-1,-1,-1,-1,-1,-1
Black Panthers,B-P,-1,X,0,0,1,0,0,0,0,0,0,0,1,0,-1,-5,-2,0,0,0,0,0,-1,0,1,3,0,2,0,-1,1,0,0,0,0,0,-1,0,0,0
Blazing Beasts,B-B,-1,0,X,0,0,0,0,0,0,0,-2,0,1,0,3,0,0,5,3,0,0,0,0,0,-5,0,2,0,0,0,-2,0,0,0,1,0,-1,0,-3,0
Cash Creators,C-C,-2,0,0,X,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,5,0,0,0,3,0,0,0,0,0,0,0,5,-4,-3,0,0,-1,1,1,0
Cold Steel,C-S,-1,1,0,0,X,-1,0,0,-1,-1,0,-1,0,0,0,-1,-2,0,0,1,0,1,0,0,0,0,0,-1,-1,0,0,-1,-2,0,0,2,-2,0,0,-3
Dire Legion,D-L,-5,0,0,0,-1,X,1,-3,-1,-1,-1,-1,0,0,-2,0,0,0,0,-1,0,0,0,-4,0,-2,0,-3,0,-1,-4,0,0,0,0,0,-5,0,0,0
Death Peaches,D-P,-2,0,0,3,0,1,X,2,1,0,-1,0,0,0,0,0,-1,0,0,1,0,0,1,0,0,0,-2,4,0,2,-2,0,0,0,0,0,-1,0,0,0
Golden Gladiators,G-G,-2,0,0,0,0,-3,2,X,-3,-5,0,-4,0,0,0,0,0,0,0,3,0,1,0,5,0,0,0,0,-2,0,-1,-2,-3,-2,0,0,-5,0,0,-3
Hell Raisers,H-R,-3,0,0,0,-1,-1,1,-3,X,2,0,0,0,0,-1,0,0,0,0,-2,0,-1,-1,-4,0,0,0,-2,0,0,0,0,0,2,-1,-2,2,0,2,0
Last Ride,L-R,-3,0,0,0,-1,-1,0,-5,3,X,0,-3,-1,-2,0,0,0,0,0,0,0,0,-3,-2,-3,0,0,0,0,0,0,-3,0,0,-1,0,-1,0,0,0
Project Suicide,P-S,-1,0,-2,0,0,-1,-1,0,0,0,X,0,0,0,0,0,-1,0,0,1,0,0,0,0,-4,0,-1,-2,0,0,-4,,0,0,0,0,-1,2,0,2
Lost Kingdom,L-K,-3,0,0,0,-1,-1,0,-4,0,-3,0,X,0,-2,-1,0,0,0,0,-5,0,-1,0,-2,0,0,0,0,0,2,0,0,0,3,0,0,-1,0,0,0
Mayhem Mavericks,M-M,-1,1,1,0,0,0,0,0,0,-1,0,0,X,0,0,0,0,0,0,0,0,0,0,0,0,-1,-1,0,-1,0,0,-3,0,0,0,-1,1,0,0,0
Mortal Sin,M-S,-1,0,0,0,0,0,0,0,0,0,0,-2,0,X,1,0,2,0,0,0,0,0,1,0,0,0,0,0,0,0,-2,0,2,0,0,0,-1,0,0,0
Natures Wrath,N-W,-1,-2,3,0,0,-2,0,0,-1,-1,0,-1,0,1,X,0,-1,2,4,0,-2,0,0,0,5,0,2,0,0,0,0,-1,0,0,4,2,-5,0,-5,-5
Nunchuck Ninjas,N-N,-1,-5,0,0,-2,0,0,0,0,0,0,0,0,-1,0,X,2,0,0,-1,0,0,-1,0,-1,3,-1,-4,0,0,-1,1,0,0,0,0,-1,0,0,0
Pirate Crew,P-C,-1,-2,0,0,-2,0,-1,0,0,0,-1,0,0,2,-1,2,X,0,-4,-1,0,0,0,-1,0,-1,0,-2,4,0,-2,0,3,0,2,0,-1,2,0,0
Raging Lunatics,R-L,-1,0,5,0,0,0,0,0,0,0,0,0,0,0,2,0,0,X,2,0,-2,0,0,0,2,0,1,0,0,-3,0,0,0,0,-1,-1,-1,0,0,0
Riptide Rivers,R-R,-1,0,3,0,0,0,0,0,0,0,0,0,0,0,4,0,-4,2,X,0,-1,0,0,0,1,0,0,0,-2,0,0,0,0,0,3,0,-1,0,-4,0
Royal Court,R-C,-1,0,0,5,1,-1,1,3,-2,0,1,-5,0,0,0,-1,-1,0,0,X,0,3,0,5,0,-2,0,-1,-1,0,1,-2,0,-3,0,0,-2,-2,2,0
Silver Soldiers,S-S,2,0,0,0,0,0,0,0,0,0,0,0,0,0,-1,0,0,-3,-1,0,X,0,0,0,2,2,-1,0,0,2,1,0,0,0,0,0,-1,0,0,2
Stronghold Crusaders,S-C,-1,0,0,0,1,0,0,1,-1,0,0,-1,0,0,0,0,0,0,0,3,0,X,0,3,0,0,0,0,-3,-5,-2,0,0,-2,0,0,-4,0,0,0
Terrible Teachers,T-T,-1,-1,0,0,0,0,1,0,-1,0,0,0,0,1,0,0,0,0,0,0,0,0,X,0,0,0,0,4,0,0,0,0,0,-1,0,0,-1,0,0,-1
The Chantry,T-C,-1,0,0,3,0,-4,0,5,-4,-2,0,-2,0,0,0,0,-1,0,0,5,0,0,0,X,0,1,0,-3,-2,3,-1,-2,-3,-1,0,3,-3,0,-1,-3
The Giants,T-G,-1,1,-5,0,0,0,0,0,0,-3,-4,0,0,0,5,-1,0,2,1,0,2,0,0,0,X,0,1,0,0,2,0,0,0,0,0,0,-1,0,2,0
Undercover Agents,U-A,-1,3,0,0,0,-2,0,0,0,0,-1,0,-1,0,0,3,-1,0,0,-2,2,0,0,1,0,X,0,3,0,0,-4,0,-3,0,0,0,-3,-2,0,-2
Vicious & Delicious,V-D,-1,0,2,0,2,0,-2,0,0,-1,0,0,0,0,2,-1,0,1,0,0,-1,0,0,0,1,0,X,0,2,0,-1,0,0,0,-2,0,-1,0,4,0
Vigilante Wranglers,V-W,-2,2,0,0,-1,-3,4,0,-2,0,-1,0,0,0,0,-4,-2,0,0,-1,0,0,4,-3,0,3,0,X,-1,0,1,-1,-2,0,0,0,-4,0,0,0
Vigorous Vikings,V-V,-1,0,0,0,-1,0,0,-2,0,0,-2,0,-1,0,0,0,4,0,-2,-1,0,-3,0,-2,0,0,2,-1,X,-2,0,0,0,0,0,0,-1,3,0,0
Wicked Wizards,W-W,-5,-1,0,0,0,-1,2,0,0,0,0,2,0,0,0,0,0,-1,0,0,2,-5,0,3,2,0,0,0,-2,X,0,-1,0,0,0,0,-1,0,0,1
Wrecking Legionnaires,W-L,0,1,-2,0,0,-4,-2,-1,0,0,0,0,0,0,0,-1,-2,0,0,1,1,-2,0,-1,0,-4,-1,1,0,0,X,0,1,0,0,0,1,-2,0,0
Zero Heroes,Z-H,-1,0,0,5,-1,0,0,-2,0,-2,-4,0,-5,0,-1,1,0,0,0,-2,0,0,0,-2,0,0,0,-1,0,-4,0,X,2,1,0,0,2,2,0,2
Loaded Dice,L-D,-1,0,0,-4,-2,0,0,-3,0,0,0,0,0,2,0,0,3,0,0,0,0,0,0,-3,0,-2,0,-2,0,0,1,2,X,1,0,-2,1,-2,1,2
Crownless Kings,C-K,-1,0,0,-2,0,0,0,-2,2,0,0,3,0,0,0,0,0,0,0,-5,0,-1,-1,-2,0,0,0,0,0,0,0,1,-1,X,0,-1,-3,-4,2,0
Catch of the Day,C-D,-1,0,-1,0,0,0,0,0,-3,-2,0,0,0,0,4,0,2,-2,3,0,0,0,0,0,-1,0,-5,0,0,0,0,0,0,-1,X,3,-2,2,-5,-2
Late Bloomers,L-B,-5,0,-2,0,2,0,0,0,-4,0,0,0,-2,0,4,0,0,-3,0,0,-2,0,0,3,-2,0,0,0,0,0,0,0,-2,-1,3,X,-5,1,-2,-3
Hostile Takeover,H-T,-1,-1,-1,-1,-2,-5,-1,-5,2,-1,-1,-1,1,-1,-5,-1,-1,-1,-1,-2,-1,-3,-1,-4,-1,-3,-1,-4,-1,-1,1,2,-1,-3,-1,-4,X,-3,-1,1
Pitch Invaders,P-I,-1,0,0,-3,0,0,0,0,0,0,3,0,0,0,0,0,2,0,0,-2,0,0,0,0,0,-2,0,0,3,0,-5,-2,-2,-4,2,2,-3,X,2,-2
Well Done,W-D,-1,0,-2,1,0,0,0,0,2,0,0,0,0,0,-4,0,0,0,-3,2,0,0,0,-1,2,0,4,0,0,0,0,0,1,1,-5,-2,-1,2,X,-2
Side Effects,S-E,-1,0,0,0,-3,0,0,-3,0,0,2,0,0,0,-5,0,0,0,0,0,2,0,-1,-3,0,-2,0,0,0,3,0,2,2,0,-1,-3,1,-2,-2,X`;

function parseRelationshipCsv(): TeamRelationshipRecord[] {
  const [headerLine, ...lines] = TEAM_RELATIONSHIP_CSV.trim().split(/\r?\n/);
  const headers = headerLine.split(",").slice(2);
  const records: TeamRelationshipRecord[] = [];
  for (const line of lines) {
    const cells = line.split(",");
    const fromTeamId = cells[1];
    if (!fromTeamId) continue;
    headers.forEach((toTeamId, index) => {
      if (toTeamId === fromTeamId) return;
      const value = Number(cells[index + 2]);
      if (!Number.isFinite(value)) return;
      records.push({ fromTeamId, toTeamId, value, source: "team_relationship_sheet" });
    });
  }
  return records;
}

const RELATIONSHIPS = parseRelationshipCsv();
const RELATIONSHIP_BY_PAIR = new Map(RELATIONSHIPS.map((entry) => [`${entry.fromTeamId}->${entry.toTeamId}`, entry] as const));

function getRelationshipValue(fromTeamId: string, toTeamId: string) {
  return RELATIONSHIP_BY_PAIR.get(`${fromTeamId}->${toTeamId}`)?.value ?? 0;
}

function strongestIdentityAxis(identity: TeamIdentity | null): CoreAxis {
  if (!identity) return "pow";
  return (["pow", "spe", "men", "soc"] as const).reduce((best, axis) => (identity[axis] > identity[best] ? axis : best), "pow");
}

function axisToTheme(axis: CoreAxis): TeamRivalryLedgerEntry["theme"] {
  if (axis === "pow") return "power";
  if (axis === "spe") return "speed";
  if (axis === "men") return "mental";
  return "social";
}

function getTeamLabel(teams: Team[], teamId: string) {
  return teams.find((team) => team.teamId === teamId)?.name ?? teamId;
}

export function getTeamRelationshipRecords() {
  return RELATIONSHIPS;
}

export function getTeamRelationship(fromTeamId: string, toTeamId: string) {
  return RELATIONSHIP_BY_PAIR.get(`${fromTeamId}->${toTeamId}`) ?? null;
}

function baueRivalitaet(
  teams: Team[],
  identitiesByTeamId: Map<string, TeamIdentity>,
  teamAId: string,
  teamBId: string,
): TeamRivalryLedgerEntry {
  const teamAValue = getRelationshipValue(teamAId, teamBId);
  const teamBValue = getRelationshipValue(teamBId, teamAId);
  const axisA = strongestIdentityAxis(identitiesByTeamId.get(teamAId) ?? null);
  const axisB = strongestIdentityAxis(identitiesByTeamId.get(teamBId) ?? null);
  return {
    rivalryId: [teamAId, teamBId].sort().join("__"),
    teamAId,
    teamBId,
    teamAValue,
    teamBValue,
    intensity: Math.max(Math.abs(Math.min(teamAValue, 0)), Math.abs(Math.min(teamBValue, 0))),
    isMutual: teamAValue <= -2 && teamBValue <= -2,
    theme: axisA === axisB ? axisToTheme(axisA) : "overall",
    label: `${getTeamLabel(teams, teamAId)} vs. ${getTeamLabel(teams, teamBId)}`,
    status: "active",
    source: "team_relationship_sheet",
  };
}

export function buildTeamRivalryLedger(gameState: Pick<GameState, "teams" | "teamIdentities">): TeamRivalryLedgerEntry[] {
  const identitiesByTeamId = new Map(gameState.teamIdentities.map((identity) => [identity.teamId, identity] as const));
  const teamIds = gameState.teams.map((team) => team.teamId);
  const rivalries: TeamRivalryLedgerEntry[] = [];

  for (let leftIndex = 0; leftIndex < teamIds.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < teamIds.length; rightIndex += 1) {
      const eintrag = baueRivalitaet(gameState.teams, identitiesByTeamId, teamIds[leftIndex], teamIds[rightIndex]);
      const qualifies = eintrag.intensity >= 4 || eintrag.isMutual || eintrag.teamAValue + eintrag.teamBValue <= -5;
      if (qualifies) rivalries.push(eintrag);
    }
  }

  return rivalries.sort((left, right) => right.intensity - left.intensity || left.label.localeCompare(right.label, "de"));
}

/**
 * Reusable selector for the "rival highlight" feature: liefert die Team-IDs aller
 * Rivalen des aktiven Teams als Set (ein Team kann mehr als einen Rivalen haben).
 * Graceful: ohne aktives Team oder ohne Rivalitäten kommt ein leeres Set zurück.
 * Bewusst additiv/presentational — verändert keine bestehende Ranks-/Standings-Logik.
 */
export function getActiveTeamRivalTeamIds(
  gameState: Pick<GameState, "teams" | "teamIdentities">,
  activeTeamId: string | null | undefined,
): Set<string> {
  const rivalTeamIds = new Set<string>();
  if (!activeTeamId) return rivalTeamIds;
  // Je Team und Seite gefragt: im Rechen-Merker-Block einmal je Spielstand.
  for (const entry of gemerkt("rivalen-ledger", gameState, () => buildTeamRivalryLedger(gameState))) {
    if (entry.teamAId === activeTeamId) {
      rivalTeamIds.add(entry.teamBId);
    } else if (entry.teamBId === activeTeamId) {
      rivalTeamIds.add(entry.teamAId);
    }
  }
  return rivalTeamIds;
}

/**
 * Ally-Schwelle im Beziehungs-Sheet: identisch zur "Verbündete"-Karte in
 * `buildTeamRelationshipCards` (`value >= 4` ⇒ ally). Bewusst dieselbe
 * Datenquelle wie die Rivalen, damit Freund/Feind aus demselben Sheet lesen.
 */
export const TEAM_ALLY_MIN_VALUE = 4;

/**
 * Ally-Pendant zu `getActiveTeamRivalTeamIds`: liefert die Team-IDs, denen das
 * aktive Team im statischen Beziehungs-Sheet stark positiv (>= `TEAM_ALLY_MIN_VALUE`)
 * gegenübersteht — dieselbe Schwelle/Quelle wie die "Verbündete"-Karten. Graceful:
 * ohne aktives Team ein leeres Set. Rein presentational; verändert keine Wertung.
 * Hinweis: Es gibt KEIN Besitz-/Fraktions-Ally-Modell mehr (die `Alliance`-Tabelle
 * wurde entfernt) — "verbündet" meint hier ausschliesslich die Sheet-Affinität.
 */
export function getActiveTeamAllyTeamIds(
  gameState: Pick<GameState, "teams">,
  activeTeamId: string | null | undefined,
): Set<string> {
  const allyTeamIds = new Set<string>();
  if (!activeTeamId) return allyTeamIds;
  for (const team of gameState.teams) {
    if (team.teamId === activeTeamId) continue;
    const relation = getTeamRelationship(activeTeamId, team.teamId);
    if (relation && relation.value >= TEAM_ALLY_MIN_VALUE) {
      allyTeamIds.add(team.teamId);
    }
  }
  return allyTeamIds;
}

/**
 * DER RIVALE AUS DER EIGENEN LIGA (27.12.; nur Spiele mit Saisonkalender und zwei Ligen, laufende Spielstände bleiben wie sie
 * waren). Gegen ihn geht es um Platz und Achse, das ist nur in derselben Tabelle sinnvoll. Zuerst zählt, wen DIESES Team am
 * wenigsten mag. Ohne echte Rivalität in der Liga der schlechteste Nachbar, sofern es überhaupt Abneigung gibt.
 */
function ligaRivale(
  gameState: Pick<GameState, "teams" | "teamIdentities">,
  teamId: string,
  ligaVonTeam: Record<string, string>,
): TeamRivalryLedgerEntry | null {
  const liga = ligaVonTeam[teamId];
  const nachbarn = gameState.teams.filter((team) => team.teamId !== teamId && ligaVonTeam[team.teamId] === liga);
  const identities = new Map(gameState.teamIdentities.map((identity) => [identity.teamId, identity] as const));
  const eigen = (entry: TeamRivalryLedgerEntry) => (entry.teamAId === teamId ? entry.teamAValue : entry.teamBValue);
  const nachAbneigung = (left: TeamRivalryLedgerEntry, right: TeamRivalryLedgerEntry) =>
    eigen(left) - eigen(right) || right.intensity - left.intensity || left.label.localeCompare(right.label, "de");
  const nachbarIds = new Set(nachbarn.map((team) => team.teamId));
  const echte = gemerkt("rivalitaeten", gameState, () => buildTeamRivalryLedger(gameState))
    .filter((e) => (e.teamAId === teamId && nachbarIds.has(e.teamBId)) || (e.teamBId === teamId && nachbarIds.has(e.teamAId)))
    .sort(nachAbneigung);
  if (echte[0]) return echte[0];
  const rest = nachbarn
    .map((team) => baueRivalitaet(gameState.teams, identities, teamId, team.teamId))
    .filter((e) => e.intensity > 0)
    .sort(nachAbneigung);
  return rest[0] ?? null;
}

export function getPrimaryTeamRivalry(
  gameState: Pick<GameState, "teams" | "teamIdentities"> & Partial<Pick<GameState, "seasonState" | "season" | "matchdayState">>,
  teamId: string,
) {
  if (gameState.seasonState && gameState.season && gameState.matchdayState && kalenderFuer(gameState as GameState)) {
    const ligaVonTeam = ligaZuordnungDerSaison(gameState);
    if (ligaVonTeam?.[teamId]) return ligaRivale(gameState, teamId, ligaVonTeam);
  }
  // Alle Paarungen der Liga: im Merker-Block einmal je Stand (`filter` kopiert, die Liste bleibt unsortiert).
  return gemerkt("rivalitaeten", gameState, () => buildTeamRivalryLedger(gameState))
    .filter((entry) => entry.teamAId === teamId || entry.teamBId === teamId)
    .sort((left, right) => {
      const leftOwnValue = left.teamAId === teamId ? left.teamAValue : left.teamBValue;
      const rightOwnValue = right.teamAId === teamId ? right.teamAValue : right.teamBValue;
      return Math.min(leftOwnValue, rightOwnValue) - Math.max(leftOwnValue, rightOwnValue) || right.intensity - left.intensity;
    })[0] ?? null;
}
