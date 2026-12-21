/**
 * TV-GELDER ALS EIGENER POSTEN (20.12., Chris: "Sponsoren wären jetzt zukünftig TV-Gelder, und dann kommen die Sponsoren noch on top").
 * Reine Anzeige-Zerlegung: das Ligageld (Sockel + Preisgeld) steckt schon in der Sponsor-Einnahme der Saison (`getSeasonSponsorCashByTeam`); hier wird es
 * nur sichtbar herausgeschnitten. Die Summe bleibt je Team gleich, keine Rechenaenderung, kein Stempel. Ohne Ligageld (`ligageldAktiv`) ist alles `null`.
 *
 * Liegt in einer eigenen Datei, weil `ligageld-spielstand.ts` von `sponsor-topf-buchung.ts` gelesen wird (ein Import in die Gegenrichtung waere ein Kreis).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import { ligageldAktiv, ligageldPreisgeldFuer, ligageldSockelJahr } from "@/lib/sponsors/ligageld-spielstand";
import { ligageldPlatzFuer } from "@/lib/sponsors/sponsor-topf-buchung";

export type TvGeldDerSaison = {
  /** Sockel der Saison (C), je Spieltag zu 1/N gezahlt. */
  sockel: number;
  /** Preisgeld (C): gebucht (Log) oder Hochrechnung auf den heutigen Platz bzw. die Ligamitte. */
  preisgeld: number;
  /** Sockel + Preisgeld. */
  gesamt: number;
  /** Platz in der eigenen Liga, auf den das Preisgeld gerechnet ist; `null` = Ligamitte (noch keine Tabelle). */
  rang: number | null;
  /** `true`, wenn das Preisgeld schon gebucht ist (Saisonabrechnung gelaufen). */
  gebucht: boolean;
};

function runde2(v: number): number {
  return Number(v.toFixed(2));
}

/**
 * Das TV-Geld (Ligageld) eines Teams in dieser Saison; `null` ohne Ligageld.
 * Der Sockel zaehlt nur mit Sponsorvertrag: er wird ueber den Grundbetrag des Vertrags gebucht und steckt nur dann in der Sponsor-Einnahme
 * (das Preisgeld dagegen steht jedem Klub zu, auch ohne Vertrag). So bleibt `tvGeld + Rest-Sponsor` genau die alte Sponsor-Zahl.
 */
export function tvGeldDerSaison(gameState: GameState, teamId: string): TvGeldDerSaison | null {
  if (!ligageldAktiv(gameState)) return null;
  const sockel = getTeamSponsorContract(gameState, teamId) ? ligageldSockelJahr(gameState, teamId) : 0;
  const logId = `ligageld:${gameState.season.id}:preisgeld`;
  const log = (gameState.seasonState.sponsorPayoutLogs ?? []).find((l) => l.teamId === teamId && l.seasonId === gameState.season.id && l.componentId === logId);
  const rang = ligageldPlatzFuer(gameState, teamId);
  const gebucht = log != null;
  const preisgeld = gebucht ? log.cashDelta : Math.round(ligageldPreisgeldFuer(gameState, teamId, rang) * 10) / 10;
  return { sockel: runde2(sockel), preisgeld: runde2(preisgeld), gesamt: runde2(sockel + preisgeld), rang, gebucht };
}

/** Hover-/Notiztext des Postens "TV-Gelder": Sockel, Preisgeld, Platz, gebucht oder Hochrechnung. */
export function tvGeldNotiz(tv: TvGeldDerSaison): string {
  const platz = tv.rang == null ? "bei Ligamitte" : `bei Platz ${tv.rang}`;
  const zustand = tv.gebucht ? "gebucht" : "Hochrechnung";
  const komma = (v: number) => (Math.round(v * 10) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `Sockel ${komma(tv.sockel)} + Preisgeld ${komma(tv.preisgeld)} ${platz} (${zustand})`;
}
