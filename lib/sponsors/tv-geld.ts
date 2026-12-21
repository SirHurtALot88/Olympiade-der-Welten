/**
 * TV-GELDER ALS EIGENER POSTEN (20.12., Chris: "Sponsoren wären jetzt zukünftig TV-Gelder, und dann kommen die Sponsoren noch on top").
 * Reine Anzeige-Zerlegung: das Ligageld (Sockel + Preisgeld) steckt schon in der Sponsor-Einnahme der Saison (`getSeasonSponsorCashByTeam`); hier wird es
 * nur sichtbar herausgeschnitten. Die Summe bleibt je Team gleich, keine Rechenaenderung, kein Stempel. Ohne Ligageld (`ligageldAktiv`) ist alles `null`.
 *
 * Liegt in einer eigenen Datei, weil `ligageld-spielstand.ts` von `sponsor-topf-buchung.ts` gelesen wird (ein Import in die Gegenrichtung waere ein Kreis).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import { ligageldAktiv, ligageldLaufendJahr, ligageldPreisgeldFuer, ligageldSockelJahr, ligageldWertungAktiv, ligageldWertungsRang } from "@/lib/sponsors/ligageld-spielstand";
import { ligageldPlatzFuer } from "@/lib/sponsors/sponsor-topf-buchung";

export type TvGeldDerSaison = {
  /** Sockel der Saison (C), je Spieltag zu 1/N gezahlt. */
  sockel: number;
  /**
   * Der Teil nach Platz (C). Stempel `neu`: das Preisgeld, gebucht (Log) oder Hochrechnung auf den heutigen Platz bzw. die Ligamitte.
   * Stempel `wertung` (Bundesliga pur): die LEISTUNG nach der Fuenfjahreswertung, je Spieltag gezahlt, steht vor der Saison fest.
   */
  preisgeld: number;
  /** Sockel + Preisgeld (bzw. Sockel + Leistung). */
  gesamt: number;
  /** Platz in der eigenen Liga, auf den der Teil nach Platz gerechnet ist; `null` = Ligamitte (noch keine Tabelle bzw. keine abgeschlossene Saison). Mit `wertung` der Rang in der Fuenfjahreswertung. */
  rang: number | null;
  /** `true`, wenn der Teil nach Platz schon gebucht ist (`neu`: Saisonabrechnung gelaufen; `wertung`: immer, er laeuft je Spieltag und ist keine Hochrechnung). */
  gebucht: boolean;
  /** `neu` = Preisgeld am Saisonende, `wertung` = Leistung nach der Fuenfjahreswertung je Spieltag. */
  modus: "neu" | "wertung";
};

function runde2(v: number): number {
  return Number(v.toFixed(2));
}

/**
 * Das TV-Geld (Ligageld) eines Teams in dieser Saison; `null` ohne Ligageld.
 * Der Sockel zaehlt nur mit Sponsorvertrag: er wird ueber den Grundbetrag des Vertrags gebucht und steckt nur dann in der Sponsor-Einnahme
 * (das Preisgeld dagegen steht jedem Klub zu, auch ohne Vertrag). So bleibt `tvGeld + Rest-Sponsor` genau die alte Sponsor-Zahl.
 * `ohneVertragVorschau` (nur Anzeige der Sponsoren-Seite vor der Unterschrift): rechnet den Sockel schon mit, wie er mit Vertrag gebucht wird.
 */
export function tvGeldDerSaison(gameState: GameState, teamId: string, ohneVertragVorschau = false): TvGeldDerSaison | null {
  if (!ligageldAktiv(gameState)) return null;
  if (ligageldWertungAktiv(gameState)) {
    const vertrag = ohneVertragVorschau || getTeamSponsorContract(gameState, teamId) != null;
    const sockelW = vertrag ? ligageldSockelJahr(gameState, teamId) : 0;
    const laufend = vertrag ? ligageldLaufendJahr(gameState, teamId) : 0;
    const wertungsRang = ligageldWertungsRang(gameState, teamId);
    // Die Mitte ohne abgeschlossene Saison (erste Saison) ist KEIN echter Platz: dann zeigt die Anzeige "Ligamitte".
    const hatWertung = (gameState.seasonState?.foundationSeasonHistory?.length ?? 0) + (gameState.seasonState?.seasonSnapshots?.length ?? 0) > 0;
    return { sockel: runde2(sockelW), preisgeld: runde2(laufend - sockelW), gesamt: runde2(laufend), rang: hatWertung ? wertungsRang : null, gebucht: true, modus: "wertung" };
  }
  const sockel = ohneVertragVorschau || getTeamSponsorContract(gameState, teamId) ? ligageldSockelJahr(gameState, teamId) : 0;
  const logId = `ligageld:${gameState.season.id}:preisgeld`;
  const log = (gameState.seasonState.sponsorPayoutLogs ?? []).find((l) => l.teamId === teamId && l.seasonId === gameState.season.id && l.componentId === logId);
  const rang = ligageldPlatzFuer(gameState, teamId);
  const gebucht = log != null;
  const preisgeld = gebucht ? log.cashDelta : Math.round(ligageldPreisgeldFuer(gameState, teamId, rang) * 10) / 10;
  return { sockel: runde2(sockel), preisgeld: runde2(preisgeld), gesamt: runde2(sockel + preisgeld), rang, gebucht, modus: "neu" };
}

/** Hover-/Notiztext des Postens "TV-Gelder": Sockel, Preisgeld (bzw. Leistung), Platz, gebucht oder Hochrechnung. */
export function tvGeldNotiz(tv: TvGeldDerSaison): string {
  const komma = (v: number) => (Math.round(v * 10) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (tv.modus === "wertung") {
    const rang = tv.rang == null ? "Ligamitte, noch keine abgeschlossene Saison" : `Rang ${komma(tv.rang)} in der Fünfjahreswertung`;
    return `Sockel ${komma(tv.sockel)} + Leistung ${komma(tv.preisgeld)} (${rang}), je Spieltag gezahlt`;
  }
  const platz = tv.rang == null ? "bei Ligamitte" : `bei Platz ${tv.rang}`;
  const zustand = tv.gebucht ? "gebucht" : "Hochrechnung";
  return `Sockel ${komma(tv.sockel)} + Preisgeld ${komma(tv.preisgeld)} ${platz} (${zustand})`;
}
