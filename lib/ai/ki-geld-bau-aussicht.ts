/**
 * GELDREGEL-PLANUNG: Fanshop und Marketing-Zentrale, die erst während der Saison begonnen werden (24.12., Regel `docs/regeln/geld-rest.md`). Rein (kein Speichern), damit die Planung
 * der Geldregel sie lesen kann; gebaut wird weiter in `lib/ai/ki-geld-bau.ts`, das dieselben Grenzen von hier liest.
 */
import { offeneSaisonKredite } from "@/lib/ai/ki-kredit-sperre";
import { freiesGeldNachRuecklage } from "@/lib/arena/arena-ki-bewertung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { bauPosition, bauSpieltageJeSaison, bauzeitAktiv, bauzeitFuerStufe, gebuchteSpieltage, leseGebaeudeBau } from "@/lib/facilities/facility-bauzeit";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { gebaeudeErtrag } from "@/lib/facilities/gebaeude-ertrag";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";

/** Bezahlt sich eine Stufe erst später als so viele Saisons, baut die KI sie nicht. */
export const KI_GELD_BAU_MAX_SAISONS = 4;
export const KI_GELD_MINDESTKADER = 12;
export const KI_GELD_GEBAEUDE = ["fan_shop", "marketing_center"] as const;

/**
 * GELDREGEL-PLANUNG (24.12.): was die Geldgebäude bringen und kosten, die die KI (oder ein delegierter Bereich „Gebäude“) WÄHREND dieser Saison erst noch beginnen wird.
 * Nachgestellt wird `waehleKiGeldBau`: höchstens ein Bau je Spieltagsabschluss, die nächste Stufe, die sich am schnellsten bezahlt, solange das Geld nach Rücklage von HEUTE
 * reicht und der Bau noch in die Saison passt. Gezählt wird der Anteil der Saison ab der Fertigstellung. Menschen, die selbst bauen, werden nicht geraten (0). Rein, schreibt nichts.
 */
export function erwarteteKiGeldBauten(gameState: GameState, teamId: string): { einnahme: number; unterhalt: number } {
  const aus = { einnahme: 0, unterhalt: 0 };
  const sammlung = getTeamFacilityState(gameState, teamId);
  if (!sammlung.gebaeudeWerte?.geld) return aus;
  const einstellung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  const modus = einstellung?.controlMode ?? "manual";
  if (modus !== "ai" && !(modus === "manual" && isBereichDelegiert(einstellung, "gebaeude"))) return aus;
  if (gameState.rosters.filter((r) => r.teamId === teamId).length < KI_GELD_MINDESTKADER) return aus;
  const spieltage = bauSpieltageJeSaison(gameState);
  const gebucht = gebuchteSpieltage(gameState);
  const saisonstart = bauPosition(gameState) - gebucht;
  const stufen = KI_GELD_GEBAEUDE.map((facilityId) => {
    const bau = leseGebaeudeBau(gameState, teamId, facilityId);
    return { facilityId, stufe: bau ? bau.zielStufe : (sammlung.facilities[facilityId]?.level ?? 0), freiAb: bau ? bau.fertigPos - saisonstart : gebucht };
  });
  // Mit offenem Saison-Kredit baut die KI nicht. Die teure Kassenprognose der Buchung spart sich die Planung (sie ist eine Schaetzung).
  if (offeneSaisonKredite(gameState, teamId).length > 0) return aus;
  // Ertrag je Stufe nur einmal rechnen (Fans und Beliebtheit sind teuer und aendern sich in dieser Schaetzung nicht).
  const gerechnet = new Map<string, ReturnType<typeof gebaeudeErtrag>>();
  const ertragVon = (facilityId: (typeof KI_GELD_GEBAEUDE)[number], stufe: number) => {
    const schluessel = `${facilityId}:${stufe}`;
    let e = gerechnet.get(schluessel);
    if (!e) gerechnet.set(schluessel, (e = gebaeudeErtrag(gameState, teamId, facilityId, stufe)));
    return e;
  };
  let frei: number | null = null;
  // Der erste neue Bau kann mit dem Abschluss des naechsten Spieltags beginnen.
  for (let tag = gebucht + 1; tag < spieltage; tag += 1) {
    let beste: { eintrag: (typeof stufen)[number]; kosten: number; saisons: number; dauer: number; einnahme: number; unterhalt: number } | null = null;
    for (const eintrag of stufen) {
      if (eintrag.stufe >= 5 || eintrag.freiAb > tag) continue;
      const dauer = bauzeitAktiv(gameState) ? bauzeitFuerStufe(eintrag.stufe + 1) : 0;
      if (tag + dauer >= spieltage) continue;
      const ziel = ertragVon(eintrag.facilityId, eintrag.stufe + 1);
      if (ziel.saisonsSchritt == null || ziel.saisonsSchritt > KI_GELD_BAU_MAX_SAISONS) continue;
      frei ??= freiesGeldNachRuecklage(gameState, teamId);
      if (ziel.schrittKosten > frei + 1e-9 || (beste && ziel.saisonsSchritt >= beste.saisons)) continue;
      const davor = ertragVon(eintrag.facilityId, eintrag.stufe);
      beste = { eintrag, kosten: ziel.schrittKosten, saisons: ziel.saisonsSchritt, dauer, einnahme: ziel.ertrag - davor.ertrag, unterhalt: ziel.unterhalt - davor.unterhalt };
    }
    if (!beste) continue;
    const anteil = (spieltage - tag - beste.dauer) / spieltage;
    aus.einnahme += anteil * beste.einnahme;
    aus.unterhalt += anteil * beste.unterhalt;
    beste.eintrag.stufe += 1;
    beste.eintrag.freiAb = tag + beste.dauer;
    frei! -= beste.kosten;
  }
  return aus;
}
