/**
 * ZINSEN, der Stand im Spiel (Stempel `zinsen`). `seasonState.leitzins` schreibt nur die Spieltagsbuchung: Leitzins und Wirtschaftsfaktor der Saison. In einer
 * neuen Saison (noch ohne Buchung) folgt daraus der naechste Satz; innerhalb einer Saison bleibt er fest. Ohne die Regel `null` (alles wie vorher).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { naechsterLeitzins, ZINSEN, zinsSaetze, type ZinsSaetze } from "@/lib/finance/zinsen";
import { einnahmenFaktorFuer } from "@/lib/resolve/sponsor-regel";
import { zinsenAktivFuer } from "@/lib/resolve/zinsen";

export function zinsSaetzeFuer(gameState: GameState, matchdayId?: string | null): ZinsSaetze | null {
  if (!zinsenAktivFuer(gameState, matchdayId)) return null;
  const stand = gameState.seasonState.leitzins;
  const saison = gameState.seasonState.seasonId ?? gameState.season?.id;
  if (!stand) return zinsSaetze(ZINSEN.leitzinsStart);
  return zinsSaetze(stand.seasonId === saison ? stand.satz : naechsterLeitzins(stand.satz, stand.faktor));
}

/** Der Leitzins (normaler Kredit) oder `null` ohne die Regel: dann rechnet die Bank wie vorher. */
export function leitzinsFuer(gameState: GameState): number | null {
  return zinsSaetzeFuer(gameState)?.leitzins ?? null;
}

/** Was die Spieltagsbuchung in `seasonState.leitzins` festhaelt. */
export function leitzinsStandFuer(gameState: GameState, saetze: ZinsSaetze): NonNullable<GameState["seasonState"]["leitzins"]> {
  return { seasonId: gameState.season.id, satz: saetze.leitzins, faktor: einnahmenFaktorFuer(gameState) };
}

/**
 * KI: wie gern sie bei diesem Leitzins freiwillig leiht (1 beim Startsatz; billiges Geld etwas mehr, teures hoechstens halb so viel). `@stellschraube`
 */
export function zinsNeigung(gameState: GameState): number {
  const leitzins = leitzinsFuer(gameState);
  return leitzins == null ? 1 : Math.min(1.25, Math.max(0.5, ZINSEN.leitzinsStart / leitzins));
}
