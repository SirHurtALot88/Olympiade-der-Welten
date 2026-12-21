/**
 * LIGAGELD: LESEN AUS DEM SPIELSTAND (20.12., Doku `docs/regeln/ligageld.md`). Die Rechnung steht in `ligageld-modell.ts` (rein); hier kommen nur Liga, Klubzahl,
 * Weltfaktor und der Stempel `ligageld` dazu. Jeder Rechenweg (Buchung je Spieltag, Saisonende, Planung, Anzeige) fragt diese Datei: gezeigt = gebucht.
 * Ohne Stempel `neu` (oder ohne Sponsor-Topf) ist alles 0 bzw. 1 und das Verhalten bit-identisch zu vorher.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ligageldFuer } from "@/lib/resolve/ligageld";
import { einnahmenFaktorFuer, sponsorTopfAktiv } from "@/lib/resolve/sponsor-regel";
import { getLeagueOf } from "@/lib/season/league-split";
import { LIGAGELD, ligageldMitte, ligageldPreisgeld, ligageldSockel, type LigageldLiga } from "@/lib/sponsors/ligageld-modell";

/** Gilt das Ligageld in dieser Saison (Stempel `neu` und Sponsor-Topf)? */
export function ligageldAktiv(gameState: GameState): boolean {
  return sponsorTopfAktiv(gameState) && ligageldFuer(gameState) === "neu";
}

/** Der Anteil des alten Sponsor-Topfs, der als "eigener" Topf bleibt: 1 ohne Ligageld, sonst ein Drittel (Faktor des Topfs, wirkt auf alles, was am Faktor haengt). */
export function ligageldEigenAnteil(gameState: GameState): number {
  return ligageldAktiv(gameState) ? LIGAGELD.eigenAnteil : 1;
}

function ligaVon(gameState: GameState, teamId: string): LigageldLiga {
  return getLeagueOf(gameState, teamId) === "liga2" ? 2 : 1;
}

export type LigageldTeam = {
  liga: LigageldLiga;
  /** Klubs der eigenen Liga (Rangraum des Preisgelds). */
  ligaGroesse: number;
  /** Ligageld-Mitte je Klub und Saison (Weltfaktor und Geldkraft eingerechnet). */
  mitte: number;
  /** Sockel je Klub und Saison, je Spieltag zu 1/N gezahlt. */
  sockel: number;
};

/** Ligageld eines Teams (Liga, Mitte, Sockel); `null`, wenn das Ligageld nicht gilt. */
export function ligageldTeam(gameState: GameState, teamId: string): LigageldTeam | null {
  if (!ligageldAktiv(gameState)) return null;
  const liga = ligaVon(gameState, teamId);
  let n1 = 0;
  let n2 = 0;
  for (const t of gameState.teams) (ligaVon(gameState, t.teamId) === 2 ? (n2 += 1) : (n1 += 1));
  const mitte = ligageldMitte({ liga, n1, n2, faktor: einnahmenFaktorFuer(gameState) });
  return { liga, ligaGroesse: liga === 2 ? n2 : n1, mitte, sockel: ligageldSockel(mitte) };
}

/** Der Sockel des Teams fuer die ganze Saison (C), 0 ohne Ligageld. */
export function ligageldSockelJahr(gameState: GameState, teamId: string): number {
  return ligageldTeam(gameState, teamId)?.sockel ?? 0;
}

/** Das Preisgeld des Teams bei `platz` (Platz in der eigenen Liga; `null` = Ligamitte), 0 ohne Ligageld. */
export function ligageldPreisgeldFuer(gameState: GameState, teamId: string, platz: number | null): number {
  const t = ligageldTeam(gameState, teamId);
  if (!t) return 0;
  return ligageldPreisgeld(t.mitte, platz ?? (t.ligaGroesse + 1) / 2, t.ligaGroesse);
}
