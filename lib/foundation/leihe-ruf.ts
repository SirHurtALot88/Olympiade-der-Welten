/**
 * LEIHE oeffnen (KM6, Doku `docs/regeln/leihe.md`). Das Fenster haengt einmal in der Spielhuelle; jede Seite ruft
 * `oeffneLeihe(teamId)`. Der Server prueft die Regeln noch einmal.
 */
export const LEIHE_EREIGNIS = "oly:leihe";

export function oeffneLeihe(gegenTeamId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<{ gegenTeamId: string }>(LEIHE_EREIGNIS, { detail: { gegenTeamId } }));
}
