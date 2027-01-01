/**
 * KI BAUT GELDGEBÄUDE, DIE SICH RECHNEN (24.12., Wirtschafts-Gesamtpaket Scheibe 6, Punkte 1 und 5; Stempel `gebaeudeWerte`, Regel `docs/regeln/gebaeude-werte.md`).
 *
 *  1. Fanshop und Marketing-Zentrale werden gebaut, wenn sich DIE NÄCHSTE STUFE mit den eigenen Fans und Stars in höchstens vier Saisons bezahlt. Das ist kein Luxus:
 *     gebaut wird, sobald die Kasse über der Notreserve liegt (Kader mindestens 12, mit offenem Saison-Kredit nicht).
 *  5. Nie die alte Arena, das Lagezentrum höchstens Stufe 1 (`kiBauGesperrt`, wirkt auf den Gebäude-Plan und damit auf Baufreigabe, Überschuss und Saisonplan).
 *
 * Läuft nach dem Startdraft und an jedem Spieltagsabschluss, höchstens ein Bau je Klub und Aufruf. Menschen ohne delegierten Bereich „Gebäude“ bleiben unberührt.
 */
import { gehaltsFalleAktivFuer } from "@/lib/ai/gehalts-falle";
import { kaderSparkurs } from "@/lib/contracts/kader-ersatz";
import { KI_GELD_BAU_MAX_SAISONS, KI_GELD_GEBAEUDE, KI_GELD_MINDESTKADER as MINDESTKADER } from "@/lib/ai/ki-geld-bau-aussicht";
import { kiBauKreditGrenze } from "@/lib/ai/ki-kredit-sperre";
import { kaderVorGebaeudeReserve } from "@/lib/market/klub-haltung";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { freiesGeldNachRuecklage } from "@/lib/arena/arena-ki-bewertung";
import type { GameState } from "@/lib/data/olyDataTypes";
import { bauzeitAktiv, bauzeitFuerStufe, bauzeitPasstInSaison, leseGebaeudeBau } from "@/lib/facilities/facility-bauzeit";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { GELD_EINSTIEG_BAU, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { applyFacilityUpgrade, previewFacilityUpgrade } from "@/lib/facilities/facility-upgrade-service";
import { gebaeudeErtrag } from "@/lib/facilities/gebaeude-ertrag";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { createCaptureBatchPersistence } from "@/lib/persistence/capture-batch-persistence";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import { gebaeudeWerteAktivFuer } from "@/lib/resolve/gebaeude-werte";

export { KI_GELD_BAU_MAX_SAISONS, KI_GELD_GEBAEUDE };

/** Rechnet sich der Schritt auf `stufe` für diesen Klub schnell genug? */
export function geldBauLohnt(gameState: GameState, teamId: string, facilityId: FacilityId, stufe: number): { lohnt: boolean; saisons: number | null } {
  const e = gebaeudeErtrag(gameState, teamId, facilityId, stufe);
  return { lohnt: e.saisonsSchritt != null && e.saisonsSchritt <= KI_GELD_BAU_MAX_SAISONS, saisons: e.saisonsSchritt };
}

/** Was die KI unter diesen Regeln nie baut: die alte Arena (wo die neue gilt) und das Lagezentrum über Stufe 1. */
export function kiBauGesperrt(gameState: GameState, facilityId: FacilityId, aktuelleStufe: number): boolean {
  if (!gebaeudeWerteAktivFuer(gameState)) return false; // laufende Saison ohne die Regel: der Bauplan bleibt, wie er ist
  if (facilityId === "arena_upgrade") return arenaAktiv(gameState);
  return facilityId === "analytics_room" && aktuelleStufe >= 1;
}

export type KiGeldBauWahl = { facilityId: FacilityId; stufe: number; kosten: number; saisons: number };

/** Welche Geldgebäude-Stufe baut der Klub als Nächstes? Die, die sich am schnellsten bezahlt. Rein, schreibt nichts. */
export function waehleKiGeldBau(gameState: GameState, teamId: string): KiGeldBauWahl | null {
  const sammlung = getTeamFacilityState(gameState, teamId);
  // KADER_ERSATZ, Notbremse: im Sparkurs wird nicht gebaut.
  if (kaderSparkurs(gameState, teamId)) return null;
  if (!sammlung.gebaeudeWerte?.geld) return null;
  if (gameState.rosters.filter((r) => r.teamId === teamId).length < MINDESTKADER) return null;
  const kandidaten: KiGeldBauWahl[] = [];
  for (const facilityId of KI_GELD_GEBAEUDE) {
    const stufe = sammlung.facilities[facilityId]?.level ?? 0;
    if (stufe >= 5 || leseGebaeudeBau(gameState, teamId, facilityId) != null) continue;
    if (bauzeitAktiv(gameState) && !bauzeitPasstInSaison(gameState, bauzeitFuerStufe(stufe + 1))) continue;
    const e = gebaeudeErtrag(gameState, teamId, facilityId, stufe + 1);
    if (e.saisonsSchritt == null || e.saisonsSchritt > KI_GELD_BAU_MAX_SAISONS) continue;
    kandidaten.push({ facilityId, stufe: stufe + 1, kosten: e.schrittKosten, saisons: e.saisonsSchritt });
  }
  // Das Geld zuletzt: die Kreditpruefung rechnet die ganze Kassenprognose des Klubs, sie lohnt nur, wenn es etwas zu bauen gibt.
  if (kandidaten.length === 0) return null;
  // KLUB_HALTUNG: erst der Kader, dann bauen. GEHALTS_FALLE: die billige Einstiegsstufe ist davon ausgenommen.
  const ruecklage = freiesGeldNachRuecklage(gameState, teamId);
  const reserve = kaderVorGebaeudeReserve(gameState, teamId);
  const nachRuecklage = (k: KiGeldBauWahl) => ruecklage - (gehaltsFalleAktivFuer(gameState) && k.stufe === 1 && k.kosten <= GELD_EINSTIEG_BAU ? 0 : reserve);
  const passend = kandidaten.filter((k) => k.kosten <= nachRuecklage(k) + 1e-9);
  if (passend.length === 0) return null;
  const kredit = kiBauKreditGrenze(gameState, teamId) ?? Number.POSITIVE_INFINITY;
  let beste: KiGeldBauWahl | null = null;
  for (const k of passend) {
    if (k.kosten <= Math.min(nachRuecklage(k), kredit) + 1e-9 && (!beste || k.saisons < beste.saisons)) beste = k;
  }
  return beste;
}

/** Baut für jeden KI-Klub (und jeden Menschen mit delegiertem Bereich „Gebäude“) höchstens `jeKlub` Stufen auf `save`; gibt den neuen Stand zurück. */
export function bauKiGeldGebaeude(save: PersistedSaveGame, persistence: PersistenceService, jeKlub = 1): PersistedSaveGame {
  if (!gebaeudeWerteAktivFuer(save.gameState)) return save;
  let stand = save;
  const kontrolle = buildTeamControlSettingsMap(save.gameState.teams, save.gameState.seasonState.teamControlSettings);
  let offen = save.gameState.teams.filter((team) => {
    const einstellung = kontrolle[team.teamId];
    const modus = einstellung?.controlMode ?? "manual";
    return modus === "ai" || (modus === "manual" && isBereichDelegiert(einstellung, "gebaeude"));
  });
  for (let runde = 0; runde < jeKlub && offen.length > 0; runde += 1) {
    // Erst fuer alle Klubs waehlen, dann bauen: ein Bau aendert nur den eigenen Klub, die Liga-Zahlen (Fans, Marketing) werden so je Runde nur einmal gerechnet.
    const basis = stand.gameState;
    const wahlen = offen.flatMap((team) => {
      const wahl = waehleKiGeldBau(basis, team.teamId);
      return wahl ? [{ team, wahl }] : [];
    });
    offen = [];
    for (const { team, wahl } of wahlen) {
      const marke = { ausUeberschuss: wahl.facilityId === "fan_shop" ? ("fanshop" as const) : ("marketing" as const) };
      const vorschau = previewFacilityUpgrade(stand, team.teamId, wahl.facilityId, null, "upgrade", marke);
      if (!vorschau.ok || !vorschau.confirmToken) continue;
      const angewendet = applyFacilityUpgrade(stand, team.teamId, wahl.facilityId, vorschau.confirmToken, null, persistence, undefined, marke);
      if (!angewendet.applied) continue;
      stand = angewendet.save ?? persistence.getSaveById?.(stand.saveId) ?? stand;
      offen.push(team);
    }
  }
  return stand;
}

/** Spieltagsabschluss: gebündelt schreiben, ohne Regel oder Bau ein No-Op. */
export function bauKiGeldBeiSpieltagsabschluss(input: { saveId: string; persistence?: PersistenceService }): void {
  const basis = input.persistence ?? createPersistenceService();
  const seed = basis.getSaveById(input.saveId);
  if (!seed || !gebaeudeWerteAktivFuer(seed.gameState)) return;
  const deferred = createCaptureBatchPersistence({ delegate: basis, saveId: input.saveId, seed });
  bauKiGeldGebaeude(seed, deferred.persistence);
  deferred.flush();
}
