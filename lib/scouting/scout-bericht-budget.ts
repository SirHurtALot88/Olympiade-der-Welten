/**
 * WIE VIEL GEHALT DER KADER TRAGEN SOLL (Scout-Bericht, 24.12.): DIE EINE Stelle für „Restgehalt“ und „offene Plätze“ im Scout-Bericht.
 *
 * UMHÄNGEN: Sobald das empfohlene Gehalt aus „Geldverteilung der Liga vor dem Draft zeigen“ auf main ist, wird nur `empfohlenesKaderGehaltFuer`
 * durch dessen Zahl ersetzt. Bis dahin: im Startdraft die kleinere aus haltbarer Grenze des Vorstands und erster Apron-Linie, sonst der normale
 * Gehaltsrahmen. Reine Anzeige, keine Sperre.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gehaltsgeldFuer } from "@/lib/finance/gehaltsgeld";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { resolveSeasonApronLinesForTeam } from "@/lib/season/apron-service";

export type ScoutBerichtBudget = {
  /** Jahresgehalt, das der ganze Kader tragen soll. */
  empfohlen: number;
  /** Was die laufenden Verträge davon schon binden. */
  gebunden: number;
  /** `empfohlen − gebunden`; negativ heißt: schon darüber. */
  rest: number;
  /** Plätze bis zum Wunschkader (mindestens 1, denn er würde ja dazukommen). */
  offen: number;
};

const cent = (v: number) => Math.round(v * 100) / 100;

function empfohlenesKaderGehaltFuer(gameState: GameState, teamId: string, budget: number): number {
  const draft = gameState.seasonState?.ligaDraft;
  if (!draft || draft.status === "fertig") return budget;
  const haltbar = kaufRahmen(gameState, teamId).stand.gehalt.haltbarFeste ?? budget;
  const linie = resolveSeasonApronLinesForTeam(gameState, teamId).line1;
  return linie > 0 ? Math.min(haltbar, linie) : haltbar;
}

/** `null`, wenn es keinen Gehaltsrahmen gibt (dann zeigt die Seite keinen Balken und fällt kein Urteil übers Geld). */
export function scoutBerichtBudgetFuer(gameState: GameState, teamId: string): ScoutBerichtBudget | null {
  const geld = gehaltsgeldFuer(gameState, teamId);
  if (!geld.gedeckelt) return null;
  const empfohlen = cent(empfohlenesKaderGehaltFuer(gameState, teamId, geld.budget));
  return { empfohlen, gebunden: cent(geld.gebunden), rest: cent(empfohlen - geld.gebunden), offen: Math.max(1, geld.wunsch - geld.kader) };
}
