/**
 * DER ASSISTENT ARBEITET (26.12., P12). Laeuft nach jedem gewerteten Spieltag und nach jeder Woche ohne Spiel, nie beim Klick
 * auf eine Vorgabe (Reparieren und Verlaengern sind nicht umkehrbar).
 *
 * KEINE EIGENE RECHNUNG UND KEIN EIGENES WISSEN: er ruft dieselben Dienste wie der Mensch (`previewFacilityMaintenance`,
 * `previewContractRenewalAction`), unter denselben Phasen-Riegeln, und entscheidet nur nach dem, was der Dialog auch dem Menschen
 * zeigt. Alles, was nicht glatt innerhalb der Grenzen liegt, bleibt beim Menschen (`offen`).
 */
import type { AssistentTeamStand, AssistentWoche, GameState, RosterEntry } from "@/lib/data/olyDataTypes";
import {
  assistentFuer,
  assistentWocheNr,
  berichtDerWoche,
  mitAssistentStand,
  wendeSchonungAn,
} from "@/lib/assistent/assistent-stand";
import { unterDerGrenze } from "@/lib/assistent/vorausschau";
import { antworteAlsVerkaeufer } from "@/lib/market/angebot-vorgang";
import { applyContractRenewalAction, previewContractRenewalAction, type ContractActionPreview } from "@/lib/contracts/contract-renewal-service";
import { istFreigegeben } from "@/lib/contracts/vertrag-freigeben";
import { istVerlaengerungVorgemerkt } from "@/lib/contracts/verlaengerung-vormerkung";
import { sprengtGehaltsbudget, verkaufVereinbart } from "@/lib/contracts/vertrags-mitte";
import { FACILITY_CONDITION_WARNING } from "@/lib/facilities/facility-condition";
import { getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { applyFacilityMaintenance, previewFacilityMaintenance } from "@/lib/facilities/facility-maintenance-service";
import type { FacilityId } from "@/lib/facilities/facility-catalog";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { apronKaufWarnung } from "@/lib/market/apron-warnung";
import { istGelistet } from "@/lib/market/transferliste";
import { vorvertragOffeneAngebote, vorvertragZugesagt } from "@/lib/market/vorvertrag-lesen";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";

const runde = (wert: number) => Math.round(wert * 100) / 100;

function leererBericht(gameState: GameState, wocheNr: number): AssistentWoche {
  return { seasonId: gameState.season.id, wocheNr, repariert: [], verlaengert: [], offen: [] };
}

type Lauf = { save: PersistedSaveGame; persistence: PersistenceService };

function neuLesen(lauf: Lauf): void {
  lauf.save = lauf.persistence.getSaveById(lauf.save.saveId) ?? lauf.save;
}

/** Gebaeude unter der Wirkschwelle reparieren, das schlechteste zuerst, bis die Wochengrenze erreicht ist. */
function repariere(lauf: Lauf, teamId: string, grenzeC: number, bericht: AssistentWoche): void {
  if (!evaluateGamePhaseAction(lauf.save.gameState, "facility_apply").allowed) return;
  const bauten = Object.keys(getTeamFacilityState(lauf.save.gameState, teamId).facilities) as FacilityId[];
  const faellig = bauten
    .map((facilityId) => previewFacilityMaintenance(lauf.save, teamId, facilityId))
    .filter((vorschau) => vorschau.level > 0 && vorschau.conditionPct < FACILITY_CONDITION_WARNING)
    .sort((a, b) => a.conditionPct - b.conditionPct);
  let ausgegeben = bericht.repariert.reduce((summe, zeile) => summe + zeile.kostenC, 0);
  for (const { facility } of faellig) {
    if (!facility) continue;
    const vorschau = previewFacilityMaintenance(lauf.save, teamId, facility.facilityId);
    if (runde(ausgegeben + vorschau.maintenanceCost) > grenzeC) {
      bericht.offen.push({ art: "gebaeude", id: facility.facilityId, grund: "Reparatur über deiner Grenze" });
      continue;
    }
    if (!vorschau.ok) {
      bericht.offen.push({ art: "gebaeude", id: facility.facilityId, grund: "Dafür reicht die Kasse nicht" });
      continue;
    }
    const ergebnis = applyFacilityMaintenance(lauf.save, teamId, facility.facilityId, vorschau.confirmToken, lauf.persistence);
    if (!ergebnis.applied) continue;
    ausgegeben = runde(ausgegeben + vorschau.maintenanceCost);
    bericht.repariert.push({ facilityId: facility.facilityId, kostenC: vorschau.maintenanceCost });
    neuLesen(lauf);
  }
}

/** Das Gehalt, das unterschrieben wuerde (mit Werbeklausel), so wie der Dialog es zeigt. */
function neuesGehalt(vorschau: ContractActionPreview): number | null {
  return vorschau.klausel?.gehalt ?? vorschau.moraleAdjustedExpectedSalary ?? vorschau.negotiationPreview?.expectedSalary ?? null;
}

/** Laeuft der Vertrag aus und hat der Mensch noch nichts anderes damit vor? */
function stehtZurVerlaengerung(gameState: GameState, entry: RosterEntry): boolean {
  if ((entry.contractLength ?? 0) > 1) return false;
  if (entry.inSaisonVerlaengerung?.seasonId === gameState.season.id) return false;
  if (istFreigegeben(gameState, entry)) return false;
  // Verkaufen, Liste, Vormerkung und ein Vorvertrag anderswo sind Entscheidungen, die schon gefallen sind.
  if (verkaufVereinbart(gameState, entry.playerId) || istGelistet(gameState, entry.teamId, entry.id)) return false;
  if (istVerlaengerungVorgemerkt(gameState, entry.teamId, entry.id)) return false;
  return !vorvertragZugesagt(gameState, entry.playerId);
}

/** Warum der Assistent diese Unterschrift nicht selbst leistet; `null` = er darf. */
function grenzfall(gameState: GameState, entry: RosterEntry, vorschau: ContractActionPreview, gehalt: number, bisC: number): string | null {
  if (gehalt > bisC + 0.005) return "Gehalt über deiner Grenze";
  if (vorvertragOffeneAngebote(gameState, entry.playerId).length > 0) return "Andere Klubs werben um diesen Vertrag";
  if (vorschau.morale?.contractIntent === "considering_exit") return "Denkt an Abschied";
  if (!vorschau.ok) {
    const gruende = vorschau.blockingReasons;
    if (gruende.includes("morale_refuses_extension")) return "Will nicht verlängern";
    if (gruende.includes("morale_contract_length_limited")) return "Will nicht so lange unterschreiben";
    return "Braucht ein Gespräch mit dir";
  }
  if (sprengtGehaltsbudget(gameState, entry.teamId, entry.salary ?? 0, gehalt)) return "Sprengt dein Gehaltsbudget";
  if (apronKaufWarnung(gameState, entry.teamId, { playerId: entry.playerId, gehalt })) return "Würde Apron-Abgabe kosten";
  if (vorschau.vertragswertUrteil && !vorschau.vertragswertUrteil.lohnt) return "Lohnt sich laut Rechnung nicht";
  return null;
}

/** Kleine auslaufende Vertraege verlaengern, die guenstigsten zuerst. */
function verlaengere(lauf: Lauf, teamId: string, bisC: number, saisons: number, bericht: AssistentWoche): void {
  if (!evaluateGamePhaseAction(lauf.save.gameState, "renew_contract").allowed) return;
  const vorschau = (playerId: string) =>
    previewContractRenewalAction({ save: lauf.save, teamId, playerId, action: "renew", contractLength: saisons });
  const faellig = lauf.save.gameState.rosters
    .filter((entry) => entry.teamId === teamId && stehtZurVerlaengerung(lauf.save.gameState, entry))
    .map((entry) => ({ playerId: entry.playerId, gehalt: neuesGehalt(vorschau(entry.playerId)) ?? Number.POSITIVE_INFINITY }))
    .sort((a, b) => a.gehalt - b.gehalt || (a.playerId < b.playerId ? -1 : 1));
  for (const { playerId } of faellig) {
    const gameState = lauf.save.gameState;
    const entry = gameState.rosters.find((r) => r.teamId === teamId && r.playerId === playerId);
    if (!entry) continue;
    // Neu rechnen: die vorige Unterschrift hat Budget und Kasse veraendert.
    const jetzt = vorschau(playerId);
    const gehalt = neuesGehalt(jetzt);
    // Saison 1: Draft-Picks werden erst am Saisonende verhandelt, das ist kein Fall fuer den Menschen.
    if (gehalt == null || jetzt.blockingReasons.some((g) => g === "in_season_renewal_draft_s1" || g === "renewal_only_allowed_at_contract_end")) continue;
    const grund = grenzfall(gameState, entry, jetzt, gehalt, bisC);
    if (grund) {
      bericht.offen.push({ art: "vertrag", id: playerId, grund });
      continue;
    }
    const ergebnis = applyContractRenewalAction({
      save: lauf.save,
      teamId,
      playerId,
      action: "renew",
      contractLength: saisons,
      confirmToken: jetzt.confirmToken,
      persistence: lauf.persistence,
      source: "ai_contract_renewal",
    });
    if (!("applied" in ergebnis) || !ergebnis.applied) continue;
    bericht.verlaengert.push({ playerId, gehaltC: runde(gehalt), saisons });
    neuLesen(lauf);
  }
}

/** Anfragen unter der Grenze des Menschen absagen; sie bleiben mit dem Grund „klein_abgesagt“ einsehbar. */
function sageAb(lauf: Lauf, teamId: string, prozent: number): void {
  let stand = lauf.save.gameState;
  for (const angebot of stand.seasonState.angebote ?? []) {
    if (!unterDerGrenze(stand, teamId, angebot.id, prozent)) continue;
    const ergebnis = antworteAlsVerkaeufer(stand, teamId, angebot.id, { art: "ablehnen" });
    if (!ergebnis.ok) continue;
    stand = {
      ...ergebnis.gameState,
      seasonState: {
        ...ergebnis.gameState.seasonState,
        angebote: (ergebnis.gameState.seasonState.angebote ?? []).map((a) => (a.id === angebot.id ? { ...a, grund: "klein_abgesagt" } : a)),
      },
    };
  }
  if (stand === lauf.save.gameState) return;
  lauf.persistence.saveSingleplayerState(lauf.save.saveId, stand, { status: lauf.save.status });
  neuLesen(lauf);
}

export type AssistentLaufErgebnis = { teams: number; repariert: number; verlaengert: number };

/** Ein Lauf fuer alle Menschen-Teams (oder nur `teamIds`) des Spielstands. Ohne Vorgaben ein No-Op. */
export function fuehreAssistentAus(input: { saveId: string; teamIds?: readonly string[]; persistence?: PersistenceService }): AssistentLaufErgebnis {
  const ergebnis: AssistentLaufErgebnis = { teams: 0, repariert: 0, verlaengert: 0 };
  const persistence = input.persistence ?? createPersistenceService();
  const seed = persistence.getSaveById(input.saveId);
  if (!seed) return ergebnis;
  const lauf: Lauf = { save: seed, persistence };

  for (const teamId of input.teamIds ?? seed.gameState.teams.map((team) => team.teamId)) {
    const assistent = assistentFuer(lauf.save.gameState, teamId);
    if (!assistent || !lauf.save.gameState.seasonState.assistent?.[teamId]) continue;
    const { vorgaben } = assistent.stand;
    const wocheNr = assistentWocheNr(lauf.save.gameState)!;
    const geschont = wendeSchonungAn(lauf.save.gameState, teamId);
    if (geschont !== lauf.save.gameState) {
      persistence.saveSingleplayerState(input.saveId, geschont, { status: lauf.save.status });
      neuLesen(lauf);
    }

    // Was in dieser Woche schon getan wurde, bleibt stehen; die offenen Faelle werden frisch bestimmt.
    const bisher = berichtDerWoche(lauf.save.gameState, assistent.stand);
    const bericht: AssistentWoche = bisher
      ? { ...bisher, repariert: [...bisher.repariert], verlaengert: [...bisher.verlaengert], offen: [] }
      : leererBericht(lauf.save.gameState, wocheNr);
    if (assistent.bereich.gebaeude && vorgaben.reparierenBisC > 0) repariere(lauf, teamId, vorgaben.reparierenBisC, bericht);
    if (assistent.bereich.vertraege && vorgaben.vertragBisC > 0) verlaengere(lauf, teamId, vorgaben.vertragBisC, vorgaben.vertragSaisons, bericht);

    if (assistent.bereich.vertraege && vorgaben.anfragenAbProzent > 0) sageAb(lauf, teamId, vorgaben.anfragenAbProzent);

    const stand: AssistentTeamStand = { ...assistentFuer(lauf.save.gameState, teamId)!.stand, woche: bericht };
    persistence.saveSingleplayerState(input.saveId, mitAssistentStand(lauf.save.gameState, teamId, stand), { status: lauf.save.status });
    neuLesen(lauf);
    ergebnis.teams += 1;
    ergebnis.repariert += bericht.repariert.length;
    ergebnis.verlaengert += bericht.verlaengert.length;
  }
  return ergebnis;
}
