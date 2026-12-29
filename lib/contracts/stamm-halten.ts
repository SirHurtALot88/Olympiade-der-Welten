/**
 * STAMM HALTEN (Stempel `stammHalten`, 29.12., Doku `docs/regeln/stamm-halten.md`).
 *
 * Befund am Fünf-Saisons-Lauf: die ablösefreien Abgänge waren meist KEIN Nein des Spielers, sondern das Kassen-Tor der KI (es verlangt eine Rücklage auf dem
 * Konto, obwohl das neue Gehalt aus den Einnahmen der nächsten Saison kommt). Dazu „hielt“ der Klub den Spieler zurück, statt ihn anzubieten, und ein anderer
 * Klub holte ihn zur Saisonmitte per Vorvertrag.
 */
import { sprengtEinnahmen, istWichtig } from "@/lib/contracts/gehaltsmasse";
import type { GameState } from "@/lib/data/olyDataTypes";
import { marktwertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { kiVertragsMassFuer } from "@/lib/resolve/ki-vertrags-mass";
import { stammHaltenAktivFuer } from "@/lib/resolve/stamm-halten";

export const STAMM_HALTEN_ZAHLEN = {
  /** Bis zu diesem Kaderrang ist ein Spieler Stammspieler. `@stellschraube` */
  stammRang: 9,
  /** Ab diesem Marktwert ist er auch ohne Stammplatz wertvoll. `@stellschraube` */
  wertvollAbMw: 25,
} as const;

/** Stammspieler oder wertvoll (nur mit der Regel). */
export function istHaltenswert(gameState: GameState, teamId: string, playerId: string): boolean {
  if (!stammHaltenAktivFuer(gameState)) return false;
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const eigener = marktwertFuer(gameState, spieler.get(playerId));
  if (eigener >= STAMM_HALTEN_ZAHLEN.wertvollAbMw) return true;
  const besser = gameState.rosters.filter((r) => r.teamId === teamId && r.playerId !== playerId && marktwertFuer(gameState, spieler.get(r.playerId)) > eigener);
  return besser.length < STAMM_HALTEN_ZAHLEN.stammRang;
}

/**
 * Darf das Kassen-Tor bei diesem Spieler übergangen werden? Nur wenn die Gehaltssumme der nächsten Saison mit dem neuen Gehalt in die festen Einnahmen passt
 * (`sprengtEinnahmen`, deshalb nur zusammen mit `kiVertragsMass`). Vorstandsbudget und Nein des Spielers gelten unverändert.
 */
export function gehaltTraegtSich(gameState: GameState, teamId: string, playerId: string, neuesGehalt: number): boolean {
  if (kiVertragsMassFuer(gameState) !== "neu" || !istHaltenswert(gameState, teamId, playerId)) return false;
  return !sprengtEinnahmen(gameState, { teamId, playerId, neuesGehalt, wichtig: istWichtig(gameState, teamId, playerId) });
}
