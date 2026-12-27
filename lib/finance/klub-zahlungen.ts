/**
 * KLUBZAHLUNGEN (Klubgespräch, Leihe): Geld von Kasse zu Kasse, das in keinem anderen Verlauf steht. Geschrieben an der Buchungsstelle,
 * gelesen von Kontoauszug und Vorstands-Topf. Rückkauf und Kauf selbst stehen im Transferverlauf. Rein, ohne schwere Importe.
 */
import type { GameState, KlubZahlung } from "@/lib/data/olyDataTypes";

const saisonNr = (seasonId: string) => Number(/(\d+)\s*$/.exec(seasonId)?.[1] ?? 1) || 1;

/** Hängt eine Zahlung an (nur laufende und letzte Saison bleiben stehen). Ändert keine Kasse. */
export function merkeKlubZahlung(gameState: GameState, zahlung: Pick<KlubZahlung, "vonTeamId" | "anTeamId" | "betrag" | "art" | "playerId">): GameState {
  if (!(zahlung.betrag > 0)) return gameState;
  const seasonId = gameState.season.id;
  const liste = (gameState.seasonState.klubZahlungen ?? []).filter((z) => saisonNr(z.seasonId) >= saisonNr(seasonId) - 1);
  const gewertet = (gameState.seasonState.matchdayResults ?? []).some((r) => r.seasonId === seasonId);
  const eintrag: KlubZahlung = {
    ...zahlung,
    betrag: Math.round(zahlung.betrag * 100) / 100,
    id: `klubzahlung-${seasonId}-${liste.length + 1}`,
    seasonId,
    matchdayId: gewertet ? (gameState.matchdayState?.matchdayId ?? null) : null,
  };
  return { ...gameState, seasonState: { ...gameState.seasonState, klubZahlungen: [...liste, eintrag] } };
}
