/**
 * PROFIL UND TEAMSEITE öffnen (02.01., Chris: „wieso keine links zum profil?“). Wie `oeffneKlubGespraech`: die Spielhülle
 * hört EINMAL zu, jede Seite ruft nur die Funktion, keine `onOpenPlayer`-Props durchreichen. Bausteine dazu:
 * `components/foundation/broadcast/ProfilLinks.tsx`. Nebel prüfen Profil und Teamseite selbst. Nur Anzeige.
 */
export const SPIELER_PROFIL_EREIGNIS = "oly:spieler-profil";
export const TEAM_SEITE_EREIGNIS = "oly:team-seite";

export function oeffneSpielerProfil(playerId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<{ playerId: string }>(SPIELER_PROFIL_EREIGNIS, { detail: { playerId } }));
}

export function oeffneTeamSeite(teamId: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<{ teamId: string }>(TEAM_SEITE_EREIGNIS, { detail: { teamId } }));
}
