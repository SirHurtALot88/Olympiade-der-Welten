/**
 * SPONSOREN MIT STERNEN: VERLAUF DES SPONSORZIELS JE SPIELTAG (07.12., Konzept 6.4). Nach jedem gewerteten Spieltag schreibt der Server den Stand
 * der Messgroesse jedes Teams mit Sterne-Vertrag in den Stempel (`sponsorRegel.zielVerlauf`). Seite (Saeulen je Spieltag), Office-Kachel und
 * Postfach (50 %, erfuellt, Gefahr) lesen diesen Verlauf; der Stand selbst kommt immer aus `messeSterneZiel` (gezeigt = gebucht).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { gueltigerSponsorStempel, sponsorLeistungAktiv, sponsorSterneAktiv } from "@/lib/resolve/sponsor-regel";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { sterneZielStand } from "@/lib/sponsors/sponsor-topf-buchung";

/** Idempotent je Spieltag (derselbe Spieltag ersetzt seinen Eintrag). Ohne Sterne, vor dem Stichtag oder nach der Notbremse: dieselbe Referenz. */
export function zeichneZielVerlauf(gameState: GameState, spieltag: number): GameState {
  if (!(spieltag > 0) || !sponsorSterneAktiv(gameState) || !sponsorLeistungAktiv(gameState)) return gameState;
  const s = gueltigerSponsorStempel(gameState);
  if (!s?.eingefroren) return gameState;
  const verlauf: Record<string, Array<{ spieltag: number; wert: number }>> = { ...(s.zielVerlauf ?? {}) };
  let geaendert = false;
  for (const team of gameState.teams) {
    const c = getTeamSponsorContract(gameState, team.teamId);
    if (!c?.sponsorTopf?.sterne?.zielTyp) continue;
    const z = sterneZielStand(gameState, c);
    if (!z) continue;
    const alt = verlauf[team.teamId] ?? [];
    if (alt.some((e) => e.spieltag === spieltag && e.wert === z.stand)) continue;
    verlauf[team.teamId] = [...alt.filter((e) => e.spieltag !== spieltag), { spieltag, wert: z.stand }].sort((a, b) => a.spieltag - b.spieltag);
    geaendert = true;
  }
  if (!geaendert) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorRegel: { ...s, zielVerlauf: verlauf } } };
}
