/**
 * SPONSOR-VERTRAGSFORM: AUS DEM SPIELSTAND (24.12., Doku `docs/regeln/sponsor-vertragsform.md`). Ob die Regel gilt, der Basiswert je Klub (3 Sterne) und der
 * festzuschreibende „Bonus bis zu“. Formeln: `sponsor-vertragsform-modell.ts`.
 *
 * Die Regel haengt an der Geldregel (`geldRest`): von dort kommt der Basiswert. Ohne sie gibt es keine Vertragsformen.
 */
import type { GameState, TeamSponsorContract } from "@/lib/data/olyDataTypes";
import { eigeneSponsorenAktivFuer } from "@/lib/resolve/eigene-sponsoren";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { gueltigerSponsorStempel, sponsorSterneAktiv } from "@/lib/resolve/sponsor-regel";
import { SPONSOR_MIX, sponsorMixAktivFuer } from "@/lib/resolve/sponsor-mix";
import { sponsorSternGewichtFuer } from "@/lib/resolve/sponsor-sterne-gewicht";
import { sponsorVertragsformAktivFuer } from "@/lib/resolve/sponsor-vertragsform";
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import { ligageldAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { sponsorOhneRangGilt } from "@/lib/sponsors/sponsor-ohne-rang";
import type { SponsorSterneProfil } from "@/lib/sponsors/sponsor-topf-typen";
import { vertragsformZahlen } from "@/lib/sponsors/sponsor-vertragsform-modell";

/** Gelten die Vertragsformen in diesem Spielstand? */
export function vertragsformGilt(gameState: GameState): boolean {
  return (
    sponsorVertragsformAktivFuer(gameState) &&
    sponsorSterneAktiv(gameState) &&
    sponsorOhneRangGilt(gameState) &&
    geldRestFuer(gameState) === "neu" &&
    ligageldAktiv(gameState) &&
    eigeneSponsorenAktivFuer(gameState)
  );
}

/** Basiswert des Klubs (Sponsorwert bei 3 Sternen): Stand der Geldregel, vor dem Draft die Vorab-Zusage; `null`, wenn noch keiner gerechnet ist. */
export function vertragsformBasis(gameState: GameState, teamId: string): number | null {
  return geldRestStandVon(gameState)?.grundJeTeam[teamId] ?? gueltigerSponsorStempel(gameState)?.vorlaeufig?.grund[teamId] ?? null;
}

/** Das Profil mit dem „Bonus bis zu“ aus dem Basiswert (`zielMax`). Ohne Vertragsform oder ohne Basis unveraendert. */
export function profilMitBetraegen(gameState: GameState, teamId: string, profil: SponsorSterneProfil, basis?: number): SponsorSterneProfil {
  if (!profil.form) return profil;
  const w = basis ?? vertragsformBasis(gameState, teamId);
  if (w == null) return profil;
  const mix = sponsorMixAktivFuer(gameState);
  const gewicht = mix ? sponsorSternGewichtFuer(gameState) : SPONSOR_MIX.sternGewicht;
  // Am Angebot steht das Gewicht nur, wenn es vom alten abweicht.
  const sternGewicht = gewicht === SPONSOR_MIX.sternGewicht ? undefined : gewicht;
  const zielMax = Math.round(vertragsformZahlen(w, profil.sterne, profil.form, mix, profil.typWerte, sternGewicht).bonusMax * 10) / 10;
  if (zielMax === profil.zielMax && Boolean(profil.mix) === mix && profil.sternGewicht === sternGewicht) return profil;
  const neu: SponsorSterneProfil = { ...profil, zielMax, ...(mix ? { mix: true } : {}), sternGewicht };
  if (sternGewicht == null) delete neu.sternGewicht;
  return neu;
}

/**
 * Laufende Verträge mit Vertragsform, die in dieser Saison NICHT neu unterschrieben sind (Mehrjahresvertrag, Auto-Fuellung): der „Bonus bis zu“ folgt dem
 * Basiswert der Saison. Frisch Unterschriebene behalten den gezeigten Betrag. Ohne Aenderung dieselbe Referenz.
 */
export function vertraegeMitNeuemBonus(gameState: GameState, basisJeTeam: Record<string, number>): GameState {
  const vertraege = gameState.seasonState.sponsorContractsByTeamId ?? {};
  const saison = gameState.seasonState.seasonId;
  let geaendert = false;
  const neu: Record<string, TeamSponsorContract> = { ...vertraege };
  for (const [teamId, vertrag] of Object.entries(vertraege)) {
    const topf = vertrag?.sponsorTopf;
    const profil = topf?.sterne;
    if (!vertrag || !topf || !profil?.form || topf.zugesagt?.seasonId === saison) continue;
    const mit = profilMitBetraegen(gameState, teamId, profil, basisJeTeam[teamId]);
    if (mit === profil) continue;
    geaendert = true;
    neu[teamId] = { ...vertrag, sponsorTopf: { ...topf, sterne: mit } };
  }
  return geaendert ? { ...gameState, seasonState: { ...gameState.seasonState, sponsorContractsByTeamId: neu } } : gameState;
}
