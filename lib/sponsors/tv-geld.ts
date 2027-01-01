/**
 * TV-GELDER ALS EIGENER POSTEN (20.12., Chris: "Sponsoren wären jetzt zukünftig TV-Gelder, und dann kommen die Sponsoren noch on top").
 * Reine Anzeige-Zerlegung: das Ligageld (Sockel + Preisgeld) steckt schon in der Sponsor-Einnahme der Saison (`getSeasonSponsorCashByTeam`); hier wird es
 * nur sichtbar herausgeschnitten. Die Summe bleibt je Team gleich, keine Rechenaenderung, kein Stempel. Ohne Ligageld (`ligageldAktiv`) ist alles `null`.
 *
 * Liegt in einer eigenen Datei, weil `ligageld-spielstand.ts` von `sponsor-topf-buchung.ts` gelesen wird (ein Import in die Gegenrichtung waere ein Kreis).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { spieltageDerSaison, tvGeldBuchungsStand } from "@/lib/finance/finanzen-je-spieltag";
import { tvGeldSpieltagAktivFuer } from "@/lib/resolve/tv-geld-spieltag";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-service";
import { ligageldGesamt } from "@/lib/sponsors/ligageld-modell";
import { ligageldAktiv, ligageldHatWertung, ligageldLaufendAktiv, ligageldLaufendJahr, ligageldPreisgeldFuer, ligageldSockelJahr, ligageldTeam, ligageldWertungAktiv, ligageldWertungsRang } from "@/lib/sponsors/ligageld-spielstand";
import { ligageldPlatzFuer } from "@/lib/sponsors/sponsor-topf-buchung";

export type TvGeldDerSaison = {
  /** Sockel der Saison (C), je Spieltag zu 1/N gezahlt. */
  sockel: number;
  /**
   * Der Teil nach Platz (C). Stempel `neu`: das Preisgeld, gebucht (Log) oder Hochrechnung auf den heutigen Platz bzw. die Ligamitte.
   * Stempel `wertung` (Bundesliga pur): die LEISTUNG nach der Fuenfjahreswertung, je Spieltag gezahlt, steht vor der Saison fest.
   * Stempel `laufend`: die Leistung nach laufender Saison plus vier Vorjahren, je Spieltag nach der Tabelle von heute (aendert sich mit jedem Spieltag).
   */
  preisgeld: number;
  /** Sockel + Preisgeld (bzw. Sockel + Leistung). */
  gesamt: number;
  /** Platz in der eigenen Liga, auf den der Teil nach Platz gerechnet ist; `null` = Ligamitte (noch keine Tabelle bzw. keine abgeschlossene Saison). Mit `wertung` der Rang in der Fuenfjahreswertung. */
  rang: number | null;
  /** `true`, wenn der Teil nach Platz schon gebucht ist (`neu`: Saisonabrechnung gelaufen; `wertung`: immer, er laeuft je Spieltag und ist keine Hochrechnung). */
  gebucht: boolean;
  /** `neu` = Preisgeld am Saisonende, `wertung` = Leistung nach der Fuenfjahreswertung je Spieltag, `laufend` = dasselbe, aber die laufende Saison zaehlt mit (aktuelle plus vier letzte). */
  modus: "neu" | "wertung" | "laufend";
  /** TV-GELD JE SPIELTAG (Stempel `tvGeldSpieltag`): Stand der Korrektur am letzten Spieltag; `null` ohne die Regel. */
  korrektur: TvKorrekturStand | null;
  /** Vor dem ersten Spieltag ohne Vorjahre: `gesamt` ist nur die Ligamitte, moeglich ist diese Spanne (Sockel sicher). Reine Anzeige. */
  spanne?: { min: number; max: number } | null;
};

export type TvKorrekturStand = {
  /** Spieltage, fuer die TV-Geld gezahlt ist. */
  spieltage: number;
  spieltageGesamt: number;
  /** Bisher gezahlt (C), ohne die Korrektur. */
  bisher: number;
  /** Nach der Tabelle von heute stuende dem Klub fuer diese Spieltage zu (C). */
  anspruch: number;
  /** `anspruch - bisher`: plus = es kommt noch etwas, minus = es wird abgebucht. Gebucht: der gebuchte Betrag. */
  betrag: number;
  /** `true`, sobald die Korrektur am letzten Spieltag gebucht ist. */
  gebucht: boolean;
};

/**
 * Die EINE Rechnung fuer "Korrektur, Stand heute" (Reiter TV-Gelder, GuV-Posten, Finanzseite): Anspruch nach heutiger Tabelle fuer die gezahlten Spieltage minus bisher gezahlt.
 * Nach dem letzten Spieltag die gebuchte Korrektur. `null` ohne die Regel `tvGeldSpieltag` oder ohne TV-Geld nach der Wertung.
 */
export function tvKorrekturStand(gameState: GameState, teamId: string): TvKorrekturStand | null {
  if (!ligageldWertungAktiv(gameState)) return null;
  const gebucht = tvGeldBuchungsStand(gameState, teamId);
  // Die gebuchte Korrektur zeigt sich auch nach einem Rueckweg; die Vorschau nur, solange die Regel gilt.
  if (gebucht.korrektur == null && (!tvGeldSpieltagAktivFuer(gameState) || !gebucht.vollstaendig)) return null;
  const n = spieltageDerSaison(gameState);
  if (!(n > 0)) return null;
  const jahr = ligageldLaufendJahr(gameState, teamId);
  if (gebucht.korrektur != null) {
    return { spieltage: gebucht.spieltage, spieltageGesamt: n, bisher: gebucht.summe, anspruch: runde2(gebucht.summe + gebucht.korrektur), betrag: gebucht.korrektur, gebucht: true };
  }
  const anspruch = Math.round(((jahr * gebucht.spieltage) / n) * 10) / 10;
  return { spieltage: gebucht.spieltage, spieltageGesamt: n, bisher: gebucht.summe, anspruch, betrag: Math.round((anspruch - gebucht.summe) * 10) / 10, gebucht: false };
}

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
    // Die Mitte ohne Wertung (erste Saison vor dem ersten Spieltag) ist KEIN echter Platz: dann zeigt die Anzeige "Ligamitte".
    const hatWertung = ligageldHatWertung(gameState);
    const t = vertrag && !hatWertung && ligageldLaufendAktiv(gameState) ? ligageldTeam(gameState, teamId) : null;
    const spanne = t ? { min: ligageldGesamt(t.mitte, t.ligaGroesse, t.ligaGroesse), max: ligageldGesamt(t.mitte, 1, t.ligaGroesse) } : null;
    return { sockel: runde2(sockelW), preisgeld: runde2(laufend - sockelW), gesamt: runde2(laufend), rang: hatWertung ? wertungsRang : null, gebucht: true, modus: ligageldLaufendAktiv(gameState) ? "laufend" : "wertung", korrektur: vertrag ? tvKorrekturStand(gameState, teamId) : null, spanne };
  }
  const sockel = ohneVertragVorschau || getTeamSponsorContract(gameState, teamId) ? ligageldSockelJahr(gameState, teamId) : 0;
  const logId = `ligageld:${gameState.season.id}:preisgeld`;
  const log = (gameState.seasonState.sponsorPayoutLogs ?? []).find((l) => l.teamId === teamId && l.seasonId === gameState.season.id && l.componentId === logId);
  const rang = ligageldPlatzFuer(gameState, teamId);
  const gebucht = log != null;
  const preisgeld = gebucht ? log.cashDelta : Math.round(ligageldPreisgeldFuer(gameState, teamId, rang) * 10) / 10;
  return { sockel: runde2(sockel), preisgeld: runde2(preisgeld), gesamt: runde2(sockel + preisgeld), rang, gebucht, modus: "neu", korrektur: null };
}

/** Zusatz zur Notiz: die Korrektur am letzten Spieltag (Stand heute bzw. gebucht); leer ohne die Regel oder vor dem ersten Spieltag. */
export function tvKorrekturText(k: TvKorrekturStand | null | undefined): string {
  if (!k || (!k.gebucht && k.spieltage === 0)) return "";
  const vorzeichen = k.betrag > 0 ? "+" : k.betrag < 0 ? "−" : "±";
  const zahl = Math.abs(k.betrag).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return k.gebucht ? `. Korrektur am letzten Spieltag gebucht: ${vorzeichen}${zahl} C` : `. Korrektur am letzten Spieltag, Stand heute: ${vorzeichen}${zahl} C`;
}

/** Hover-/Notiztext des Postens "TV-Gelder": Sockel, Preisgeld (bzw. Leistung), Platz, gebucht oder Hochrechnung. */
export function tvGeldNotiz(tv: TvGeldDerSaison): string {
  const komma = (v: number) => (Math.round(v * 10) / 10).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (tv.modus === "laufend") {
    const rang = tv.rang == null ? "Ligamitte, noch keine Wertung" : `Rang ${Number.isInteger(tv.rang) ? tv.rang : komma(tv.rang)} in der Wertung aus laufender Saison und vier Vorjahren`;
    return `Sockel ${komma(tv.sockel)} + Leistung ${komma(tv.preisgeld)} (${rang}), je Spieltag gezahlt${tvKorrekturText(tv.korrektur)}`;
  }
  if (tv.modus === "wertung") {
    const rang = tv.rang == null ? "Ligamitte, noch keine abgeschlossene Saison" : `Rang ${komma(tv.rang)} in der Fünfjahreswertung`;
    return `Sockel ${komma(tv.sockel)} + Leistung ${komma(tv.preisgeld)} (${rang}), je Spieltag gezahlt`;
  }
  const platz = tv.rang == null ? "bei Ligamitte" : `bei Platz ${tv.rang}`;
  const zustand = tv.gebucht ? "gebucht" : "Hochrechnung";
  return `Sockel ${komma(tv.sockel)} + Preisgeld ${komma(tv.preisgeld)} ${platz} (${zustand})`;
}
