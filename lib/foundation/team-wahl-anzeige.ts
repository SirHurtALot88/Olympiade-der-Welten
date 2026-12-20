import type { Team, TeamIdentity } from "@/lib/data/olyDataTypes";
import { createDefaultTeamStrategyProfile } from "@/lib/foundation/team-strategy-profiles";

/**
 * TEAMWAHL (20.12., Chris): bei „Neues Spiel“ soll man sehen, auf welche Attribute ein Klub geht (Power, Speed, Mental, Social)
 * und was er will. Reine Anzeige: liest nur `team-identities.json` (ueber die Identitaeten des Spielstands) und die Strategie-Beschreibung.
 */
export type TeamWahlAnzeige = {
  ausrichtung?: { pow: number; spe: number; men: number; soc: number };
  schwerpunkt?: string;
};

/** Erster Satz einer Beschreibung, hoechstens `max` Zeichen. */
export function ersterSatz(text: string, max = 150): string {
  const satz = text.trim().split(/(?<=[.!?])\s+/)[0] ?? "";
  return satz.length <= max ? satz : `${satz.slice(0, max - 1).trimEnd()}…`;
}

export function teamWahlAnzeige(team: Team, identitaeten: ReadonlyArray<TeamIdentity> | undefined): TeamWahlAnzeige {
  const identitaet = identitaeten?.find((i) => i.teamId === team.teamId) ?? null;
  const aus: TeamWahlAnzeige = {};
  if (identitaet) aus.ausrichtung = { pow: identitaet.pow, spe: identitaet.spe, men: identitaet.men, soc: identitaet.soc };
  const zusammenfassung = createDefaultTeamStrategyProfile(team, identitaet).strategySummary;
  // Ohne eigene Beschreibung steht dort nur der Platzhalter „Default strategy profile …“: den zeigen wir nicht.
  if (zusammenfassung && !/^Default strategy profile/i.test(zusammenfassung)) aus.schwerpunkt = ersterSatz(zusammenfassung);
  return aus;
}
