/**
 * GELD ZWISCHEN UNSEREM GELDVERLEIHER UND DEN AUSLANDSKLUBS (22.12., Stempel `geldverleiher`, Doku `docs/regeln/geldverleiher.md`).
 *
 * Die Welt fuehrt die Schuld beim Klub (`SchattenKredit.geber`) und sammelt jede Zahlung (`darlehenBuchungen`); hier wird dieselbe Zahlung bei unserem Team
 * gebucht (Kasse und `seasonState.klubDarlehen`, daraus der Kontoauszug). So stehen auf beiden Seiten dieselben Betraege.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { GELDVERLEIHER, GELDVERLEIHER_TEAM_ID, istGeldverleiher, verleihRahmenFuer, verliehenOffen } from "@/lib/finance/geldverleiher";
import { roundCash } from "@/lib/finance/kredit-konditionen-rein";
import { computeTeamLoanRate, getLendableCash, getTeamHighestDebtRate } from "@/lib/finance/loan-service";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { getTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";

import type { AuslandsGeldgeber } from "./schatten-kader-sicherung";
import type { SchattenWeltDaten } from "./schatten-typen";

/** Wer den Auslandsklubs ausser der Bank leiht; `null` ohne Regel, im Startdraft oder ohne eigenen Kader. */
export function auslandsGeldgeberFuer(gameState: GameState, welt: SchattenWeltDaten): AuslandsGeldgeber | null {
  const teamId = GELDVERLEIHER_TEAM_ID;
  if (!istGeldverleiher(gameState, teamId) || gameState.seasonState.leagueSetupStatus === "in_progress") return null;
  if (!gameState.rosters.some((r) => r.teamId === teamId)) return null;
  const stand: GameState = { ...gameState, schattenWelt: welt };
  const rahmen = verleihRahmenFuer(stand, teamId);
  // Nie mehr, als die eigene Vorschau bis Saisonende uebrig laesst: Ausfaelle und Flauten treffen ihn nicht.
  const frei = Math.floor(Math.min(getLendableCash(stand, teamId), rahmen.gesamt - verliehenOffen(stand, teamId), Math.max(0, kassenPrognose(stand, teamId).tief)));
  if (frei < 1) return null;
  const finances = stand.teamIdentities.find((t) => t.teamId === teamId)?.finances ?? 5;
  return {
    teamId,
    frei,
    jeSchuldner: rahmen.jeSchuldner,
    zins: (bankZins) =>
      computeTeamLoanRate({
        bankRate: bankZins,
        relationshipValue: GELDVERLEIHER.auslandBeziehung,
        lenderFinances: finances,
        lenderCashPriority: getTeamStrategyProfile(stand, teamId)?.bias.cashPriority ?? 5,
        lenderHighestDebtRate: getTeamHighestDebtRate(stand, teamId),
        rabatt: GELDVERLEIHER.zinsRabatt,
      }),
  };
}

/** Bucht die offenen Darlehens-Zahlungen der Welt bei unserem Team und raeumt sie ab. Ohne offene Zahlungen dieselbe Referenz. */
export function verbucheKlubDarlehen(gameState: GameState): GameState {
  const offen = gameState.schattenWelt?.darlehenBuchungen;
  if (!offen?.length) return gameState;
  const delta = new Map<string, number>();
  for (const b of offen) delta.set(b.geber, (delta.get(b.geber) ?? 0) + (b.art === "vergabe" ? -b.betrag : b.betrag));
  const createdAt = new Date().toISOString();
  const { darlehenBuchungen: _erledigt, ...welt } = gameState.schattenWelt!;
  return {
    ...gameState,
    schattenWelt: welt,
    teams: gameState.teams.map((t) => (delta.has(t.teamId) ? { ...t, cash: roundCash(t.cash + delta.get(t.teamId)!) } : t)),
    seasonState: {
      ...gameState.seasonState,
      klubDarlehen: [...(gameState.seasonState.klubDarlehen ?? []), ...offen.map((b) => ({ seasonId: gameState.season.id, geber: b.geber, klub: b.klub, art: b.art, betrag: b.betrag, createdAt }))],
    },
  };
}
