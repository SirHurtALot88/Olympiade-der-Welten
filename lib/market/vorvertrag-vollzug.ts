/**
 * VORVERTRAG, VOLLZUG (22.12., Doku `docs/regeln/vorvertrag.md`): im Saisonende-Tick der Vertragsalterung wechselt wer zugesagt hat direkt zum Ziel. Keine
 * Abloese, kein Geld an den alten Klub, Handgeld beim neuen Klub. Rein (Spielstand rein, Bausteine raus), damit der Tick in einem Schritt bleibt.
 */
import { beginneVorgemerkt } from "@/lib/contracts/abstiegs-klausel";
import { heimkehrMarke } from "@/lib/wechsel/herz";
import { mitAbgangsGrund } from "@/lib/morale/abgangs-grund";
import type { ContractEventRecord, GameState, RosterEntry, TransferHistoryEntry, VorvertragRecord } from "@/lib/data/olyDataTypes";
import { endSaisonFuerNeuenVertrag, planBeschriftungsBasis } from "@/lib/contracts/vertragslaufzeit";
import { getCurrentSeasonNumber } from "@/lib/foundation/season-history-clamp";
import { gehaltAusJahresplan } from "@/lib/foundation/player-economy-contract";
import { buildContractSalarySchedule } from "@/lib/market/contract-negotiation-preview";
import { vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { bucheKauf } from "@/lib/schatten/auslands-kern";
import { getCanonicalSeasonLabel } from "@/lib/season/season-label";

export type VorvertragVollzug = {
  record: VorvertragRecord;
  /** Neuer Kadereintrag; `null` bei einem Auslandsklub. */
  eintrag: RosterEntry | null;
  history: TransferHistoryEntry[];
  event: ContractEventRecord;
};

/** Fuer diesen auslaufenden Eintrag: die Bausteine des Wechsels, oder `null` (dann laeuft das normale Vertragsende). */
export function vorvertragVollzug(gameState: GameState, entry: RosterEntry, event: { eventId: string; timestamp: string; controlMode: string | null }): VorvertragVollzug | null {
  const record = vorvertragZugesagt(gameState, entry.playerId);
  // ABSCHLUSS_BESTAETIGUNG: ohne „Akzeptieren“ laeuft das normale Vertragsende.
  if (!record || record.vonTeamId !== entry.teamId || record.bestaetigungOffen === true) return null;
  const zielTeam = record.ausland ? null : gameState.teams.find((t) => t.teamId === record.zielTeamId);
  const zielWelt = record.ausland ? gameState.schattenWelt?.teams.find((t) => t.id === record.zielTeamId) : null;
  if (!zielTeam && !zielWelt) return null;

  const player = gameState.players.find((p) => p.id === entry.playerId) ?? null;
  const seasonId = gameState.season.id;
  const matchdayId = gameState.matchdayState.matchdayId ?? null;
  const basis = {
    playerId: entry.playerId,
    seasonId,
    matchdayId,
    phase: "season_end_management",
    source: "vorvertrag",
    seasonLabel: getCanonicalSeasonLabel({ seasonId, seasonName: gameState.season.name }),
    happenedAt: event.timestamp,
  };
  const history: TransferHistoryEntry[] = [
    {
      ...basis,
      id: `history-vorvertrag-ende-${record.id}`,
      transferType: "contract_exit",
      fromTeamId: entry.teamId,
      toTeamId: record.ausland ? null : record.zielTeamId,
      fee: 0,
      netCashImpact: 0,
      salary: entry.salary,
      marketValue: player ? marktwertFuer(gameState, player) : null,
      remainingContractLength: 0,
    } as TransferHistoryEntry,
  ].map((eintrag) => mitAbgangsGrund(gameState, eintrag));

  let eintrag: RosterEntry | null = null;
  if (zielTeam) {
    const schedule = buildContractSalarySchedule({
      annualSalary: record.gehalt,
      contractLength: record.laufzeit,
      shape: "balanced",
      ...planBeschriftungsBasis(gameState),
    }).yearlySalarySchedule;
    const saison = getCurrentSeasonNumber(gameState);
    eintrag = {
      id: `roster-vorvertrag-${record.id}`,
      teamId: record.zielTeamId,
      playerId: entry.playerId,
      contractLength: record.laufzeit,
      contractShape: "balanced",
      contractStatus: record.laufzeit === 1 ? "expiring" : "active",
      contractEndSeasonNumber: endSaisonFuerNeuenVertrag(gameState, record.laufzeit) ?? undefined,
      yearlySalarySchedule: schedule,
      salary: gehaltAusJahresplan(schedule, record.gehalt),
      upkeep: gehaltAusJahresplan(schedule, record.gehalt),
      negotiatedAnnualSalary: record.gehalt,
      ...(record.handgeld ? { handgeld: record.handgeld } : {}),
      purchasePrice: 0,
      currentValue: player ? marktwertFuer(gameState, player) : entry.currentValue,
      promisedRole: null,
      joinedSeasonId: saison != null ? `season-${saison + 1}` : seasonId,
    } as RosterEntry;
    // LIGAKLAUSEL: vor dem Auf-/Abstieg unterschrieben, der Vertrag beginnt mit dem Gehalt der neuen Liga.
    if (record.klauselHeimLiga) eintrag = beginneVorgemerkt(gameState, eintrag, record.klauselHeimLiga);
    history.push({
      ...basis,
      id: `history-vorvertrag-${record.id}`,
      transferType: "buy",
      fromTeamId: null,
      toTeamId: record.zielTeamId,
      ...heimkehrMarke(gameState, entry.playerId, record.zielTeamId),
      fee: 0,
      salary: record.gehalt,
      ...(record.handgeld ? { handgeld: record.handgeld.betrag } : {}),
      marketValue: player ? marktwertFuer(gameState, player) : null,
      remainingContractLength: record.laufzeit,
    } as TransferHistoryEntry);
  }

  return {
    record,
    eintrag,
    history,
    event: {
      eventId: event.eventId,
      timestamp: event.timestamp,
      seasonId,
      teamId: entry.teamId,
      playerId: entry.playerId,
      eventType: "contract_expired_exit",
      exitValue: 0,
      oldSalary: entry.salary,
      newSalary: null,
      oldLength: entry.contractLength,
      newLength: 0,
      source: event.controlMode === "ai" ? "ai_contract_expiry" : "manual_contract_expiry",
      decisionReason: "vorvertrag",
    },
  };
}

/** Auslands-Ziele in die Welt buchen und alle vollzogenen Zusagen als `vollzogen` markieren. */
export function vorvertraegeAbschliessen(gameState: GameState, vollzogen: readonly VorvertragVollzug[]): GameState {
  if (vollzogen.length === 0) return gameState;
  let welt = gameState.schattenWelt;
  const saison = getCurrentSeasonNumber(gameState) ?? 1;
  const mwVon = new Map(gameState.players.map((p) => [p.id, marktwertFuer(gameState, p)] as const));
  for (const { record } of vollzogen) {
    if (!record.ausland || !welt) continue;
    const team = welt.teams.find((t) => t.id === record.zielTeamId);
    if (!team) continue;
    const gebucht = bucheKauf({ team, spielerId: record.playerId, mw: record.ausland.mw, preis: 0, ersetzt: null, vertragsEnde: saison + record.laufzeit, mwVon: (id) => mwVon.get(id) });
    const neu = { ...gebucht.team, spieler: gebucht.team.spieler.map((v) => (v.p === record.playerId ? { ...v, fest: 1 as const } : v)) };
    welt = { ...welt, teams: welt.teams.map((t) => (t.id === team.id ? neu : t)) };
  }
  const ids = new Set(vollzogen.map((v) => v.record.id));
  return {
    ...gameState,
    ...(welt ? { schattenWelt: welt } : {}),
    seasonState: {
      ...gameState.seasonState,
      vorvertraege: (gameState.seasonState.vorvertraege ?? []).map((v) => (ids.has(v.id) ? { ...v, status: "vollzogen" as const } : v)),
      // Wer gegangen ist, hat beim alten Klub keinen Wechselwunsch mehr (W12).
      ...(gameState.seasonState.wechselWuensche
        ? { wechselWuensche: gameState.seasonState.wechselWuensche.filter((w) => !vollzogen.some((v) => v.record.playerId === w.playerId && v.record.vonTeamId === w.teamId)) }
        : {}),
    },
  };
}
