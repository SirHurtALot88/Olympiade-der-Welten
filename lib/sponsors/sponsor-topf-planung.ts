/**
 * SPONSOR-TOPF: PLANWERT FUER DIE KI-PLANUNG (24.11.). Eigene, reine Datei (kein Persistenz-, kein Angebots-Import), weil Vorstand-Freigabe und
 * Kreditpruefung ueber `sponsor-erwartung.ts` auch im Client-Bundle landen.
 */
import { geldRestStandVon } from "@/lib/sponsors/geld-rest-stand";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gueltigerSponsorStempel, istTopfVersion, sponsorAnkerFuer } from "@/lib/resolve/sponsor-regel";
import { aufAbsteigerPlaetze } from "@/lib/resolve/erwartungsrang-aufsteiger";
import { ligageldAktiv, ligageldLaufendJahr, ligageldPlanungsJahr, ligageldPreisgeldFuer, ligageldWertungAktiv } from "@/lib/sponsors/ligageld-spielstand";
import { getTeamSponsorContract } from "@/lib/sponsor/sponsor-offer-read";
import { SPONSOR_TOPF, runde1 } from "@/lib/sponsors/sponsor-topf-modell";
import { istErsteSaison, ligaGroesseVon, sponsorLigaVon, teamPlanPosten } from "@/lib/sponsors/sponsor-topf-eingaben";
import { grundMitSockelPlus, sterneGarantie, sterneKonditionen, treueBonusSterne } from "@/lib/sponsors/sponsor-sterne-modell";
import type { SponsorRegelStempel } from "@/lib/sponsors/sponsor-topf-typen";

/**
 * Was die KI-Kaufplanung als Sponsoreinnahme ansetzt (Konzept 7): die Vorab-Zusage (90 % des vorlaeufigen Grundbetrags) plus Treuebonus,
 * Leistungsteil 0. Nach dem Stichtag der eingefrorene Grundbetrag. `null`, wenn der Topf nicht gilt oder noch nichts berechnet ist.
 */
export function topfPlanungSponsor(gameState: GameState, teamId: string, opts: { mitVerdraengtem?: boolean } = {}): number | null {
  const eigen = topfPlanungSponsorEigen(gameState, teamId, opts);
  if (eigen == null) return null;
  return runde1(eigen + ligageldPlanung(gameState, teamId));
}

/**
 * Der TV-Anteil (Ligageld) INNERHALB des Planwerts `topfPlanungSponsor`, fuer die getrennte Anzeige "TV-Gelder" / "Sponsor" im Budget-Gespraech und bei den
 * Budgets. Dieselbe Rechnung wie im Planwert selbst, die beiden Teile ergeben zusammen wieder den Planwert. 0 ohne Ligageld oder ohne Topf.
 */
export function topfPlanungTvAnteil(gameState: GameState, teamId: string): number {
  return topfPlanungSponsorEigen(gameState, teamId) == null ? 0 : runde1(ligageldPlanung(gameState, teamId));
}

/**
 * LIGAGELD in der Planung (Vorstand, Kredit, KI-Kauf). Stempel `wertung` (Bundesliga pur): der FESTE Betrag der Saison (Sockel plus Platzgeld nach der Mehrjahreswertung, steht vor
 * dem ersten Spieltag fest), keine Schaetzung und keine Sonderregel fuer Aufsteiger. Stempel `laufend`: Sockel plus Platzgeld nach den VORJAHREN allein (ohne die laufende Tabelle,
 * `ligageldPlanungsJahr`), also ueber die ganze Saison stabil, damit der Vorstand nicht mit jedem Spieltag umplant. Stempel `neu` (Preisgeld): Sockel plus das erwartete Preisgeld; Neulinge (Auf- und Absteiger)
 * planen mit der Ligamitte, alle anderen mit ihrem Erwartungsrang (derselbe Anker wie der Vorstand), ohne Anker mit der Mitte (Konzept 15.7).
 */
function ligageldPlanung(gameState: GameState, teamId: string): number {
  if (!ligageldAktiv(gameState)) return 0;
  if (ligageldWertungAktiv(gameState)) return ligageldPlanungsJahr(gameState, teamId);
  const neuling = aufAbsteigerPlaetze(gameState)?.[teamId] != null;
  const rang = neuling ? null : sponsorAnkerFuer(gameState, teamId);
  return ligageldLaufendJahr(gameState, teamId) + ligageldPreisgeldFuer(gameState, teamId, rang);
}

function topfPlanungSponsorEigen(gameState: GameState, teamId: string, opts: { mitVerdraengtem?: boolean } = {}): number | null {
  const stempel = gueltigerSponsorStempel(gameState);
  if (!stempel || !istTopfVersion(stempel.version)) return null;
  const vertrag = getTeamSponsorContract(gameState, teamId);
  const profil = stempel.version === "sterne" ? vertrag?.sponsorTopf?.sterne ?? null : null;
  const jahr = Math.min(3, Math.max(1, vertrag?.sponsorTopf?.jahr ?? 1));
  const treue = profil ? treueBonusSterne(profil, jahr, vertrag?.sponsorTopf?.treueSaisons) : vertrag?.sponsorTopf ? SPONSOR_TOPF.treueBonus[jahr - 1] ?? 0 : 0;
  const eingefroren = stempel.eingefroren?.teams[teamId];
  const verdraengt = opts.mitVerdraengtem ? verdraengteEinnahmenFuerPlanung(gameState, teamId, stempel) : 0;
  // STERNE (Konzept Frage 10): Vorstand, Kreditpruefung und KI-Kaufplanung planen nur mit der GARANTIE der Vertragsart (Fest: der ganze Betrag,
  // Praemie: 0,85 G), nie mit Platzgeld, Praemien-Marken oder Ziel. Dieselbe Zahl, die je Spieltag gebucht wird.
  if (eingefroren?.sterne) return runde1(eingefroren.sterne.garantie + eingefroren.treue + verdraengt);
  if (eingefroren) return runde1(eingefroren.grundbetrag + eingefroren.treue + verdraengt);
  // GELD_REST (24.12.): vor dem Stichtag gilt die Vorab-Schaetzung der Saison (fester Sponsor je Klub inklusive Treue), nicht die Vorab-Zusage zu 80 %.
  const rest = geldRestStandVon(gameState);
  if (rest && rest.festJeTeam[teamId] != null) return runde1(rest.festJeTeam[teamId]! + verdraengt);
  const vorl = stempel.vorlaeufig?.grund[teamId];
  if (vorl == null) return null;
  const zusage = stempel.einnahmenFaktor === "alle" ? SPONSOR_TOPF.zusageLigaFaktor : SPONSOR_TOPF.zusage;
  if (profil && vertrag?.sponsorTopf) {
    const g = grundMitSockelPlus(vorl * zusage, profil);
    const k = sterneKonditionen(g, (ligaGroesseVon(gameState, teamId) + 1) / 2, ligaGroesseVon(gameState, teamId), istErsteSaison(gameState));
    return runde1(sterneGarantie(k, vertrag.sponsorTopf.vertragsart) + treue + verdraengt);
  }
  return runde1(vorl * zusage + treue + verdraengt);
}

/**
 * Was der Topf den Sponsorgeldern der Teams "weggenommen" und als eigene Einnahme gegeben hat (Tickets samt Dauerkarten, Marketing, Medaillen)
 * plus der erwartete Farb-Anteil. Die KI-Planung zaehlt diese Posten sonst nirgends; ohne sie plante sie mit deutlich weniger Geld, als das Team
 * hat, und kaufte kleinere Kader als im alten System (gemessen: Lauf TOPF gegen BASIS, 24.11.).
 */
function verdraengteEinnahmenFuerPlanung(gameState: GameState, teamId: string, stempel: SponsorRegelStempel): number {
  const z = teamPlanPosten(gameState, teamId).zeilen;
  const liga = sponsorLigaVon(gameState, teamId);
  const faktor = stempel.eingefroren?.faktor ?? 1;
  const farbMittel = (4 * SPONSOR_TOPF.farbTopf[liga] * faktor) / ligaGroesseVon(gameState, teamId);
  return (z.tickets ?? 0) + (z.marketing ?? 0) + (z.medaillen ?? 0) + farbMittel;
}
