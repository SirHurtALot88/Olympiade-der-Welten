/**
 * KREDITGELD IST KEIN BAUGELD UND KAUFT NICHTS TEURES (22.12., Stempel `saisonKredit`, Doku `docs/regeln/saison-kredit.md`; Chris 22.12. nach den
 * Testspielen: Teams bauten nach ihrem Kredit noch für 120 bis 173 C, Zero Heroes nahm vier Kredite in einer Saison).
 *
 *   Bauen: mit offenem Saison-Kredit gar nicht; sonst höchstens so viel, wie die Vorschau bis Saisonende nicht braucht, abzüglich frisch geliehenem Geld.
 *   Kaufen (mit Ablöse, ab dem Mindestkader): nur, wenn die Vorschau den Vertrag ohne weiteren Kredit trägt. Vertragslose und der Pflichtkader bleiben frei.
 *
 * Keine Prozentgrenze beim Gehalt, kein Deckel: je mehr Geld liegt, desto mehr geht. Nur KI-Teams.
 */
import type { GameState, LoanRecord } from "@/lib/data/olyDataTypes";
import { geldplanGilt, klubGeldplan } from "@/lib/finance/klub-geldplan";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { kassenPrognose } from "@/lib/finance/saison-kredit";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";

/** Offene Saison-Kredite eines Teams (auch aus früheren Saisons, solange sie laufen). */
export function offeneSaisonKredite(gameState: GameState, teamId: string): LoanRecord[] {
  return (gameState.seasonState.loans ?? []).filter(
    (loan) => loan.borrowerTeamId === teamId && loan.zweck === "saison" && loan.status !== "paid" && loan.principalOutstanding > 0.004,
  );
}

/** Höchstes Baugeld unter der Regel; `null` = Regel aus. */
export function kiBauKreditGrenze(gameState: GameState, teamId: string): number | null {
  if (!saisonKreditAktivFuer(gameState)) return null;
  if (offeneSaisonKredite(gameState, teamId).length > 0) return 0;
  const planDeckel = geldplanGilt(gameState) ? klubGeldplan(gameState, teamId).kaufGeld : Number.POSITIVE_INFINITY;
  // Frisch geliehenes Geld (Kaufkredit dieser Saison), das noch in der Kasse liegt, wird nicht verbaut.
  const frischGeliehen = (gameState.seasonState.loans ?? [])
    .filter((loan) => loan.borrowerTeamId === teamId && loan.originatedSeasonId === gameState.season.id && loan.status !== "paid")
    .reduce((summe, loan) => summe + loan.principalOutstanding, 0);
  return Math.max(0, Math.min(planDeckel, kassenPrognose(gameState, teamId).tief - frischGeliehen));
}

/** Anteil der Saison, der noch vor dem Team liegt (1 vor dem ersten Spieltag). */
function restSaisonAnteil(gameState: GameState): number {
  const spieltage = gameState.season.matchdayIds ?? [];
  const index = spieltage.indexOf(gameState.matchdayState?.matchdayId ?? "");
  return index <= 0 ? 1 : (spieltage.length - index) / spieltage.length;
}

/**
 * Sperrt einen KI-Kauf, den die Vorschau nur mit einem weiteren Kredit tragen würde. `fee` ist, was sofort bzw. in dieser Saison abgeht,
 * `gehalt` das Jahresgehalt (zählt mit dem Rest der Saison).
 */
export function kiKaufOhneKreditTragbar(
  gameState: GameState,
  teamId: string,
  input: { fee: number; gehalt: number; kaderVorher: number; vertragslos: boolean },
): boolean {
  // SCHULDEN_VERKAUF (29.12.): wer verkaufen muss, holt ueber dem Pflichtkader niemanden dazu, auch keinen Vertragslosen.
  // KLUB_GELDPLAN: wer verkaufen muss, hat dort 0 Kaufgeld; ueber dem Pflichtkader gibt der Plan das Geld, auch fuer Vertragslose (Handgeld).
  if (input.kaderVorher >= pflichtKaderFuer(gameState) && geldplanGilt(gameState) && getTeamControlSettings(gameState, teamId)?.controlMode === "ai") {
    const plan = klubGeldplan(gameState, teamId);
    if (plan.verkaufen.muss) return false;
    if (!input.vertragslos && input.fee > plan.kaufGeld + 0.05) return false;
  }
  if (!saisonKreditAktivFuer(gameState)) return true;
  if (gameState.seasonState.leagueSetupStatus === "in_progress" || /(^|-)1$/.test(gameState.season.id)) return true;
  if (getTeamControlSettings(gameState, teamId)?.controlMode !== "ai") return true;
  // Kein Team darf unter den Mindestkader rutschen, Vertragslose sind nie gesperrt (Chris 22.12.).
  if (input.vertragslos || input.kaderVorher < pflichtKaderFuer(gameState)) return true;
  const kosten = Math.max(0, input.fee) + Math.max(0, input.gehalt) * restSaisonAnteil(gameState);
  return kosten <= 0 || kassenPrognose(gameState, teamId).tief - kosten >= -0.049;
}
