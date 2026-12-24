/**
 * WAS BRINGT EIN GEBÄUDE AUF EINER STUFE? (24.12., Scheibe 3) EINE Rechenstelle für die Karten (Scheibe 5) und die KI (Scheibe 6), dieselben Funktionen wie Buchung und GuV
 * (gezeigt = gebucht). Gerechnet bei Zustand 100 %, mit den Faktoren des Klubs von heute. Liest nur den Spielstand, rein.
 */
import { computeTeamBeliebtheitFromGameState } from "@/lib/economy/team-beliebtheit";
import type { GameState, TeamFacilityCollection } from "@/lib/data/olyDataTypes";
import { bauPosition, bauSpieltageJeSaison, gebuchteSpieltage, leseTeamBauten } from "@/lib/facilities/facility-bauzeit";
import { FACILITY_CATALOG_BY_ID, type FacilityId } from "@/lib/facilities/facility-catalog";
import { calculateFacilitySeasonUpkeep, facilityBaseIncome, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { berechneAusbauKosten } from "@/lib/facilities/facility-upgrade-kosten";
import { resolveFacilityIncomeFaktor } from "@/lib/facilities/gebaeude-saisonbetraege";
import { einnahmeBeliebtheitSkaliert } from "@/lib/resolve/gebaeude-arten";

export type GebaeudeErtrag = {
  stufe: number;
  /** Einnahme je Saison auf dieser Stufe (C). */
  ertrag: number;
  /** Unterhalt je Saison auf dieser Stufe (C). */
  unterhalt: number;
  /** Ertrag minus Unterhalt je Saison. */
  netto: number;
  /** Baukosten von Stufe 1 bis hierher (C). */
  baukosten: number;
  /** Saisons, bis sich alle Stufen bis hierher bezahlt haben; `null`, wenn das Gebäude kein Geld bringt. */
  saisonsBisBezahlt: number | null;
  /** Nur der Schritt von der Vorstufe: seine Kosten, sein Mehr an Netto und in wie vielen Saisons er sich bezahlt (so entscheidet die KI). */
  schrittKosten: number;
  schrittNetto: number;
  saisonsSchritt: number | null;
};

const runde = (x: number) => Math.round(x * 100) / 100;

function mitStufe(sammlung: TeamFacilityCollection, facilityId: FacilityId, stufe: number): TeamFacilityCollection {
  const alt = sammlung.facilities[facilityId];
  return {
    ...sammlung,
    facilities: {
      ...sammlung.facilities,
      [facilityId]: { ...alt, level: stufe, enabled: stufe > 0, conditionPct: 100, disabledReason: stufe > 0 ? undefined : "not_built" },
    },
  };
}

export function gebaeudeErtrag(gameState: GameState, teamId: string, facilityId: FacilityId, stufe: number): GebaeudeErtrag {
  const maxStufe = FACILITY_CATALOG_BY_ID[facilityId]?.maxLevel ?? 5;
  const s = Math.max(0, Math.min(maxStufe, Math.round(stufe)));
  const sammlung = getTeamFacilityState(gameState, teamId);
  const beliebtheit = computeTeamBeliebtheitFromGameState(gameState, teamId).value;
  const liga = resolveFacilityIncomeFaktor(gameState, teamId);

  const jeStufe = (n: number) => {
    if (n <= 0) return { ertrag: 0, unterhalt: 0 };
    const probe = mitStufe(sammlung, facilityId, n);
    const popularitaet = einnahmeBeliebtheitSkaliert(facilityId, probe) ? beliebtheit : 1;
    const rabatt = probe.gebaeudeWerte?.geld && (facilityId === "fan_shop" || facilityId === "marketing_center") ? 1 : liga;
    return { ertrag: facilityBaseIncome(probe, facilityId, n) * popularitaet * rabatt, unterhalt: calculateFacilitySeasonUpkeep(facilityId, probe) };
  };

  let baukosten = 0;
  for (let n = 1; n <= s; n += 1) baukosten += berechneAusbauKosten(gameState, teamId, facilityId, n) ?? 0;
  const jetzt = jeStufe(s);
  const davor = jeStufe(s - 1);
  const netto = jetzt.ertrag - jetzt.unterhalt;
  const schrittNetto = netto - (davor.ertrag - davor.unterhalt);
  const schrittKosten = s > 0 ? (berechneAusbauKosten(gameState, teamId, facilityId, s) ?? 0) : 0;
  return {
    stufe: s,
    ertrag: runde(jetzt.ertrag),
    unterhalt: runde(jetzt.unterhalt),
    netto: runde(netto),
    baukosten: runde(baukosten),
    saisonsBisBezahlt: s > 0 && netto > 0.001 ? runde(baukosten / netto) : null,
    schrittKosten: runde(schrittKosten),
    schrittNetto: runde(schrittNetto),
    saisonsSchritt: s > 0 && schrittNetto > 0.001 ? runde(schrittKosten / schrittNetto) : null,
  };
}

/**
 * GELDREGEL: was die Geldgebäude, die gerade im Bau sind, diese Saison noch bringen und kosten (C). Der Plan am ersten Spieltag kennt sie schon, die Buchung beginnt mit der
 * Fertigstellung. Ohne die neuen Geldgebäude (`gebaeudeWerte`) 0.
 */
export function geldGebaeudeImBau(gameState: GameState, teamId: string): { einnahme: number; unterhalt: number } {
  const aus = { einnahme: 0, unterhalt: 0 };
  const bauten = leseTeamBauten(gameState, teamId).filter((b) => b.facilityId === "fan_shop" || b.facilityId === "marketing_center");
  if (bauten.length === 0 || !getTeamFacilityState(gameState, teamId).gebaeudeWerte?.geld) return aus;
  const spieltage = bauSpieltageJeSaison(gameState);
  const saisonstart = bauPosition(gameState) - gebuchteSpieltage(gameState);
  for (const b of bauten) {
    const anteil = Math.max(0, Math.min(1, 1 - (b.fertigPos - saisonstart) / spieltage));
    const ziel = gebaeudeErtrag(gameState, teamId, b.facilityId as FacilityId, b.zielStufe);
    const jetzt = gebaeudeErtrag(gameState, teamId, b.facilityId as FacilityId, b.vonStufe);
    aus.einnahme += anteil * (ziel.ertrag - jetzt.ertrag);
    aus.unterhalt += anteil * (ziel.unterhalt - jetzt.unterhalt);
  }
  return aus;
}
