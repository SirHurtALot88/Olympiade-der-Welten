/**
 * TRAIT-TIPPFEHLER IM SPIELSTAND (07.12., Kapitaen-Bau, docs/design/kapitaen-bau-07-12.md Abschnitt 6).
 *
 * Ein Spieler im Pool trug „Maniupulative“ statt „Manipulative“ (Devlish im Spielstand „CF1“). Die Quelle
 * (`data/generated/oly-player-stats.json`) ist korrigiert; Spielstaende tragen die Traits aber je Spieler im `gameState.players` und
 * behalten den Tippfehler. Diese Lade-Migration schreibt die korrekte Schreibweise. Rein und idempotent: ohne Treffer bleibt der
 * Spielstand dieselbe Referenz.
 *
 * Wirkung: der Trait zaehlt danach ueberall, wo „Manipulative“ gelesen wird (Kapitaens-Profil Kabinenfrieden −1, Marketing, Training,
 * Arena-Traits). Vorher fiel er in der Arena still unter den Tisch.
 */
import type { GameState } from "@/lib/data/olyDataTypes";

export const TRAIT_TIPPFEHLER: Readonly<Record<string, string>> = { Maniupulative: "Manipulative" };

function korrigiereListe(liste: string[] | null | undefined): string[] | null | undefined {
  if (!Array.isArray(liste) || !liste.some((t) => t in TRAIT_TIPPFEHLER)) return liste;
  return liste.map((t) => TRAIT_TIPPFEHLER[t] ?? t);
}

export function korrigiereTraitTippfehler<T extends Pick<GameState, "players">>(gameState: T): T {
  if (!Array.isArray(gameState?.players)) return gameState;
  let geaendert = false;
  const players = gameState.players.map((p) => {
    const pos = korrigiereListe(p.traitsPositive);
    const neg = korrigiereListe(p.traitsNegative);
    if (pos === p.traitsPositive && neg === p.traitsNegative) return p;
    geaendert = true;
    return { ...p, traitsPositive: pos ?? [], traitsNegative: neg ?? [] };
  });
  return geaendert ? { ...gameState, players } : gameState;
}
