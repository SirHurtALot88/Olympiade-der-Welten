/**
 * KLUBGESPRÄCH öffnen (KM5, Doku `docs/regeln/klub-gespraech.md`). Das Fenster hängt einmal in der Spielhülle;
 * jede Seite ruft `oeffneKlubGespraech(teamId)`. Der Server prüft die Regeln noch einmal.
 */
export const KLUB_GESPRAECH_EREIGNIS = "oly:klub-gespraech";

export function oeffneKlubGespraech(gegenTeamId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<{ gegenTeamId: string }>(KLUB_GESPRAECH_EREIGNIS, { detail: { gegenTeamId } }));
}
