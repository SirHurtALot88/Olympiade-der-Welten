/**
 * ABFINDUNGSRATEN (22.12., Stempel `vertragAufloesen`, Doku `docs/regeln/vertrag-aufloesen.md`).
 *
 * Reicht die Kasse beim Aufloesen eines Vertrags nicht, laeuft die Abfindung in Raten je Spieltag: je Spielzeit der Betrag, der in dieser Spielzeit faellig ist, gleichmaessig auf ihre
 * noch offenen Spieltage. Damit kostet ein Spieltag nie mehr, als das Gehalt gekostet haette. Der Plan steht in `seasonState.abfindungsRaten` und wird mit der Spieltagsbuchung
 * (`finanzen-je-spieltag-buchung.ts`, Feld `abfindungRate`) bezahlt; die Kasse darf dabei ins Minus gehen (wie beim Gehalt).
 *
 * DIESE DATEI IST CLIENT-SICHER (keine Dienste).
 */
import type { AbfindungsPlan, GameState } from "@/lib/data/olyDataTypes";
import { istJeSpieltagSaison, spieltageDerSaison, summeSpieltagBuchungen } from "@/lib/finance/finanzen-je-spieltag";

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

export type AufloesungsZahlung = {
  /** Sofort aus der Kasse (die ganze Abfindung, wenn sie reicht, sonst 0). */
  sofort: number;
  /** Raten je Spielzeit (erste = die laufende, falls noch Spieltage offen sind); `null` = alles sofort. */
  raten: number[] | null;
};

/** Noch nicht gebuchte Spieltage dieses Teams in der laufenden Saison. */
export function offeneSpieltageFuer(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): number {
  return Math.max(0, spieltageDerSaison(gameState) - summeSpieltagBuchungen(gameState, teamId).anzahl);
}

/** Sofort oder in Raten: reicht die Kasse, wird alles gezahlt, sonst laeuft die ganze Summe je Spieltag. Ohne Spieltagsbuchung gibt es keine Raten. */
export function zahlungFuer(gameState: Pick<GameState, "season" | "seasonState">, kasse: number, jahre: readonly number[]): AufloesungsZahlung {
  const summe = r2(jahre.reduce((a, x) => a + x, 0));
  if (summe <= 0 || kasse >= summe || !istJeSpieltagSaison(gameState)) return { sofort: summe, raten: null };
  return { sofort: 0, raten: [...jahre] };
}

/** Die erste Rate eines neuen Plans (naechster Spieltag) und wie viele Spieltage dieser Saison sie laeuft. */
export function ersteRateFuer(gameState: Pick<GameState, "season" | "seasonState">, teamId: string, raten: readonly number[]): { jeSpieltag: number; spieltage: number; spaeter: number } {
  const n = spieltageDerSaison(gameState);
  const offen = offeneSpieltageFuer(gameState, teamId);
  const spieltage = offen > 0 ? offen : n;
  const erste = raten[0] ?? 0;
  return { jeSpieltag: spieltage > 0 ? r2(erste / spieltage) : 0, spieltage, spaeter: r2(raten.slice(1).reduce((a, x) => a + x, 0)) };
}

export function abfindungsPlaene(gameState: Pick<GameState, "seasonState">, teamId?: string): AbfindungsPlan[] {
  const alle = gameState.seasonState?.abfindungsRaten ?? [];
  return teamId == null ? alle : alle.filter((plan) => plan.teamId === teamId);
}

export function legeAbfindungsPlanAn<T extends Pick<GameState, "seasonState">>(gameState: T, plan: Omit<AbfindungsPlan, "gesamt">): T {
  const gesamt = r2(plan.jahre.reduce((a, x) => a + x, 0));
  if (gesamt <= 0) return gameState;
  const bisher = gameState.seasonState.abfindungsRaten ?? [];
  if (bisher.some((p) => p.id === plan.id)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, abfindungsRaten: [...bisher, { ...plan, gesamt }] } };
}

/** Rate eines Plans am Spieltag `index` (1-basiert) von `n` und der Plan danach (`null`: abbezahlt). */
function rateUndRest(plan: AbfindungsPlan, index: number, n: number): { rate: number; rest: AbfindungsPlan | null } {
  const kopf = plan.jahre[0] ?? 0;
  const letzter = index >= n;
  const rate = letzter ? r1(kopf) : Math.min(r1(kopf / (n - index + 1)), r1(kopf));
  const offen = Math.max(0, r2(kopf - rate));
  const jahre = letzter ? plan.jahre.slice(1) : [offen, ...plan.jahre.slice(1)];
  return { rate, rest: jahre.some((x) => x > 0.004) ? { ...plan, jahre } : null };
}

/** Die Raten eines Spieltags fuer die Teams, die gebucht werden (positive Betraege je Team) und die Plaene danach. */
export function bucheAbfindungsRaten(
  gameState: Pick<GameState, "seasonState">,
  teamIds: ReadonlySet<string>,
  index: number,
  n: number,
): { jeTeam: Map<string, number>; plaene: AbfindungsPlan[] | null } {
  const bisher = gameState.seasonState.abfindungsRaten ?? [];
  const jeTeam = new Map<string, number>();
  if (bisher.length === 0) return { jeTeam, plaene: null };
  const plaene: AbfindungsPlan[] = [];
  for (const plan of bisher) {
    if (!teamIds.has(plan.teamId)) {
      plaene.push(plan);
      continue;
    }
    const { rate, rest } = rateUndRest(plan, index, n);
    if (rate > 0) jeTeam.set(plan.teamId, r1((jeTeam.get(plan.teamId) ?? 0) + rate));
    if (rest) plaene.push(rest);
  }
  return { jeTeam, plaene };
}

/** Die Rate des naechsten Spieltags eines Teams (positiv). */
export function erwarteteAbfindungsRate(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): number {
  const n = spieltageDerSaison(gameState);
  const offen = offeneSpieltageFuer(gameState, teamId);
  if (n <= 0 || offen <= 0) return 0;
  return r1(abfindungsPlaene(gameState, teamId).reduce((a, plan) => a + rateUndRest(plan, n - offen + 1, n).rate, 0));
}

/** Was in der laufenden Saison noch an Raten aussteht (positiv); nach dem letzten Spieltag die Raten der naechsten. */
export function offeneAbfindungsRaten(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): number {
  return r2(abfindungsPlaene(gameState, teamId).reduce((a, plan) => a + (plan.jahre[0] ?? 0), 0));
}

/** Alle Raten der laufenden Saison eines Teams: schon gebucht plus noch offen (positiv), fuer die Saison-Prognose. */
export function abfindungsRatenDerSaison(gameState: Pick<GameState, "season" | "seasonState">, teamId: string): number {
  const gebucht = -summeSpieltagBuchungen(gameState, teamId).abfindungRate;
  const offen = offeneSpieltageFuer(gameState, teamId) > 0 ? offeneAbfindungsRaten(gameState, teamId) : 0;
  return r2(gebucht + offen);
}
