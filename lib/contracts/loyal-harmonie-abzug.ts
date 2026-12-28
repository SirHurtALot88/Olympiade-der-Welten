/**
 * Die Gehaltsabzüge für Loyalität und Teamharmonie, die die Vorschau (`contract-negotiation-preview.ts`) ohnehin gewährt.
 * Eigene Datei, damit die Treue Seele (`lib/wechsel/herz.ts`) sie anrechnen kann, statt noch einmal zu schenken.
 */
import type { TeamIdentity } from "@/lib/data/olyDataTypes";

/** Trait „loyal“ bei Harmony ab 7. */
export const LOYAL_HARMONIE_ABZUG = 0.05;
export const loyalHarmonieGilt = (identity: TeamIdentity | null | undefined) => (identity?.harmony ?? 0) >= 7;
/** Jeder Spieler bei Harmony ab 8 und Cooperation ab 7. */
export const TEAM_HARMONIE_ABZUG = 0.03;
export const teamHarmonieGilt = (identity: TeamIdentity | null | undefined) => (identity?.harmony ?? 5) >= 8 && (identity?.cooperation ?? 5) >= 7;

export function loyalHarmonieAbzug(loyal: boolean, identity: TeamIdentity | null | undefined): number {
  return (loyal && loyalHarmonieGilt(identity) ? LOYAL_HARMONIE_ABZUG : 0) + (teamHarmonieGilt(identity) ? TEAM_HARMONIE_ABZUG : 0);
}
