/**
 * KREDIT AUS DEM AUSLAND (KM8, Stempel `kreditGespraech`, Doku `docs/regeln/klub-kredit.md`). Chris 27.12.: Auslandsklubs dürfen auch verleihen,
 * „aber nicht zu krass“. Bewusst zahm: nur von Klubs, mit denen man schon ein Geschäft gemacht hat, ohne Nachlass zwei Punkte über dem Leitzins, ein Kredit
 * gleichzeitig, höchstens ein Viertel der festen Einnahmen. Nur für von Menschen geführte Klubs; die KI hat Bank und Klubs.
 *
 * Das Geld kommt aus der Kasse des Auslandsklubs und fließt mit den Raten dorthin zurück (`mitAuslandKasse`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { erwarteteEinnahmenFuer } from "@/lib/finance/sponsor-erwartung";
import { kreditLaeuft, ratenJeSaisonFuer } from "@/lib/finance/kredit-raten";
import { ZINSEN } from "@/lib/finance/zinsen";
import { zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";
import { getTeamControlSettings } from "@/lib/foundation/team-control-settings";
import { istAuslandKlubId } from "@/lib/market/ausland-direktkauf";
import { kreditGespraechAktivFuer } from "@/lib/resolve/kredit-gespraech";
import type { SchattenTeam } from "@/lib/schatten/schatten-typen";

/** `@stellschraube` */
export const AUSLAND_KREDIT = {
  /** Aufschlag auf den Leitzins, ohne jeden Nachlass. */
  aufschlag: 0.02,
  /** Höchstens dieser Anteil der festen Einnahmen. */
  einnahmenAnteil: 0.25,
  /** Ein Klub verleiht höchstens diesen Anteil seiner Kasse. */
  kasseAnteil: 0.5,
  /** So viele Auslandsklubs stehen höchstens im Angebot (die mit der größten Kasse). */
  angebote: 3,
} as const;

/** Zins eines Auslandskredits, `null` ohne die Regel. Nie unter der Untergrenze eines Klubkredits. */
export function auslandKreditZins(gameState: GameState, termSeasons: number): number | null {
  const saetze = zinsSaetzeFuer(gameState);
  if (!saetze) return null;
  const boden = saetze.guthaben + ZINSEN.klubKreditUeberGuthaben + ZINSEN.klubKreditJeWeitereSaison * Math.max(0, Math.round(termSeasons) - 1);
  return Math.round(Math.max(saetze.leitzins + AUSLAND_KREDIT.aufschlag, boden) * 10000) / 10000;
}

/** Hat dieser Klub schon einmal mit dem Auslandsklub gehandelt (gekauft oder verkauft)? */
export function hatGeschaeftMit(gameState: Pick<GameState, "transferHistory">, teamId: string, klubId: string): boolean {
  return (gameState.transferHistory ?? []).some((e) => (e.fromTeamId === teamId && (e.zielKlubId === klubId || e.toTeamId === klubId)) || (e.toTeamId === teamId && e.fromTeamId === klubId));
}

/** Was aus dem Ausland noch geht (ganze C); 0 = gesperrt (Regel, KI-Klub, schon ein Auslandskredit offen). */
export function auslandKreditRahmen(gameState: GameState, borrowerTeamId: string): number {
  if (!kreditGespraechAktivFuer(gameState) || !gameState.schattenWelt || ratenJeSaisonFuer(gameState) == null) return 0;
  if ((getTeamControlSettings(gameState, borrowerTeamId)?.controlMode ?? "ai") !== "manual") return 0;
  const offen = (gameState.seasonState.loans ?? []).some((l) => l.borrowerTeamId === borrowerTeamId && istAuslandKlubId(l.lenderTeamId) && kreditLaeuft(l));
  if (offen) return 0;
  return Math.max(0, Math.floor(erwarteteEinnahmenFuer(gameState, borrowerTeamId) * AUSLAND_KREDIT.einnahmenAnteil));
}

/** Die Auslandsklubs, die diesen Betrag geben würden, die reichsten zuerst. */
export function auslandKreditGeber(gameState: GameState, borrowerTeamId: string, betrag: number): SchattenTeam[] {
  if (!(betrag > 0) || betrag > auslandKreditRahmen(gameState, borrowerTeamId)) return [];
  return (gameState.schattenWelt?.teams ?? [])
    .filter((klub) => klub.kasse * AUSLAND_KREDIT.kasseAnteil >= betrag && hatGeschaeftMit(gameState, borrowerTeamId, klub.id))
    .sort((a, b) => b.kasse - a.kasse)
    .slice(0, AUSLAND_KREDIT.angebote);
}
