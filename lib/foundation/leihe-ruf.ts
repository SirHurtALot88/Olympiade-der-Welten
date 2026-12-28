/**
 * LEIHE oeffnen (KM6, Doku `docs/regeln/leihe.md`). Das Fenster haengt einmal in der Spielhuelle; jede Seite ruft
 * `oeffneLeihe(teamId)`. Der Server prueft die Regeln noch einmal.
 */
export const LEIHE_EREIGNIS = "oly:leihe";

export type LeiheRufDaten = { gegenTeamId: string; playerId?: string; richtung?: "leihen" | "verleihen" };

/** `gegenTeamId` = "ausland": der Server sucht einen Auslandsklub, bei dem der genannte eigene Spieler spielen würde. */
export function oeffneLeihe(gegenTeamId: string, wunsch: Omit<LeiheRufDaten, "gegenTeamId"> = {}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<LeiheRufDaten>(LEIHE_EREIGNIS, { detail: { gegenTeamId, ...wunsch } }));
}
