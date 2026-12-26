/**
 * MARKETING-AKTIONEN, Lesezugriffe aufs Ereignisbuch (26.12., Doku `docs/regeln/marketing-aktionen.md`). Ohne schwere Abhaengigkeiten:
 * die Gehaltsforderung (`lib/contracts/forderung-aufschlag.ts`) darf hier lesen, ohne Import-Ringe zu bilden.
 *
 * Kennungen: Wahl `<saison>:ma:<block>:<team>`, Ausgleich `<saison>:ma-topf:<block>:<team>`.
 */
import { aktuelleSaisonId, ereignisEintraege } from "@/lib/ereignisse/buch";
import type { EreignisEintrag } from "@/lib/ereignisse/typen";

/** So viele Spieltage hat ein Block. */
export const AKTIONS_BLOCK_LAENGE = 4;
/** Aufschlag auf die naechste Verlaengerung nach einem Sondertrikot. */
export const TRIKOT_GEHALT_AUFSCHLAG = 0.1;

export type MarketingAktionId = "gesicht" | "familientag" | "sponsorenabend" | "schulen" | "trikot" | "derbyfest";

export const blockVon = (spieltag: number) => Math.max(1, Math.ceil(spieltag / AKTIONS_BLOCK_LAENGE));
export const blockStart = (block: number) => (block - 1) * AKTIONS_BLOCK_LAENGE + 1;
export const blockEnde = (block: number, laenge: number) => Math.min(laenge, block * AKTIONS_BLOCK_LAENGE);

export const wahlId = (seasonId: string, block: number, teamId: string) => `${seasonId}:ma:${block}:${teamId}`;
export const topfId = (seasonId: string, block: number, teamId: string) => `${seasonId}:ma-topf:${block}:${teamId}`;

type Quelle = Parameters<typeof ereignisEintraege>[0] & {
  seasonState?: { seasonId?: string; matchdayResults?: ReadonlyArray<{ seasonId?: string }> | null } | null;
};

/** Die Aktions-Wahlen (ohne Ausgleich), auf Wunsch nur ein Team. */
export function aktionsWahlen(gameState: Quelle, teamId?: string): EreignisEintrag[] {
  return ereignisEintraege(gameState).filter((e) => e.katalogNr.startsWith("MA-") && e.katalogNr !== "MA-topf" && (!teamId || e.teamId === teamId));
}

export function aktionDesBlocks(gameState: Quelle, teamId: string, block: number): EreignisEintrag | null {
  const id = wahlId(aktuelleSaisonId(gameState as never), block, teamId);
  return ereignisEintraege(gameState).find((e) => e.id === id) ?? null;
}

export const aktionVon = (eintrag: EreignisEintrag) => eintrag.katalogNr.slice(3) as MarketingAktionId;

/** Block eines Wahl- oder Ausgleichs-Eintrags (aus der Kennung). */
export const blockDesEintrags = (eintrag: EreignisEintrag) => Number(eintrag.id.split(":")[2]) || 1;

/**
 * GEHALTS-AUFSCHLAG NACH DEM SONDERTRIKOT: bis Saisonende, inklusive der Verlaengerungen im Saisonwechsel danach (neue Saison, noch kein
 * Spieltag gebucht). Nur bei einem neuen Vertrag mit dem Klub, der das Trikot verkauft hat. 0 ohne Trikot.
 */
export function trikotAufschlagFuer(gameState: Quelle | null | undefined, teamId: string | null | undefined, playerId: string): number {
  if (!gameState || !teamId) return 0;
  const saison = aktuelleSaisonId(gameState as never);
  const neueSaisonUnbespielt = !(gameState.seasonState?.matchdayResults ?? []).some((r) => r.seasonId === saison);
  const trifft = ereignisEintraege(gameState).some(
    (e) => e.katalogNr === "MA-trikot" && e.teamId === teamId && e.spielerId === playerId && (e.seasonId === saison || neueSaisonUnbespielt),
  );
  return trifft ? TRIKOT_GEHALT_AUFSCHLAG : 0;
}
