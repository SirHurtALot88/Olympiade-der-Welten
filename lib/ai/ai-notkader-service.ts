import { kiAbrechnungAmSaisonende, kreditSperrGrund } from "@/lib/ai/schulden-lage";
import { getTransferControlSettings as getTeamControlSettings } from "@/lib/ai/ki-delegierte-transfers";
import { grundGehaltFuer } from "@/lib/contracts/grund-gehalt";
import { saisonKreditAktivFuer } from "@/lib/resolve/saison-kredit";
import { ganzeMillionen } from "@/lib/finance/kredit-konditionen-rein";
import { PRESEASON_REPAIR_MARKET_VALUE_CAP } from "@/lib/ai/chunked-redraft-topup-service";
import type { GameState } from "@/lib/data/olyDataTypes";
import { resolvePlayerEconomyContract } from "@/lib/foundation/player-economy-contract";
import { getTeamSalarySum } from "@/lib/ai/ai-cash-salary-target-service";
import { calculateFacilityUpkeep, getTeamFacilityState } from "@/lib/facilities/facility-effects";
import { auffuellKreditBetrag } from "@/lib/finance/auffuell-kredit";
import { festeEinnahmenFuer } from "@/lib/finance/gehalt-nach-einnahmen";
import { pruefeKreditAufnahme } from "@/lib/finance/kredit-pruefung";
import { buildLoanOffers, getTeamAnnualLoanInstallment, INSOLVENCY_BACKSTOP_TERM_SEASONS, originateLoan, stockeSaisonKreditAuf } from "@/lib/finance/loan-service";
import { laufenderSaisonKredit } from "@/lib/finance/saison-kredit";
import { pflichtKaderFuer } from "@/lib/finance/vorstand-budgetfreigabe";
import { executeLocalTransfermarktBuy, previewLocalTransfermarktBuy } from "@/lib/market/transfermarkt-local-service";
import { vereinslosKaufpreis } from "@/lib/market/vereinslos-kaufpreis";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import type { PersistenceService } from "@/lib/persistence/types";
import { kaderSicherungAktivFuer, kaderSicherungZiel } from "@/lib/resolve/kader-sicherung";
import { kiNotkaderAktivFuer } from "@/lib/resolve/ki-notkader";
import { klubWissenFuer } from "@/lib/scouting/klub-wissen";
import { schattenSpielerIds } from "@/lib/schatten/schatten-spielstand";

/**
 * KI-NOTKADER (22.12., Stempel `kiNotkader`, Rueckweg `OLY_KI_NOTKADER=alt`, Doku `docs/regeln/ki-notkader.md`).
 *
 * Hat ein KI-Team vor einem Spieltag weniger als den Pflichtkader (11) Spieler, fuellt es SOFORT auf 11 auf, auch ausserhalb des Fensters
 * (Vorbild Football Manager: Vereinslose gehen immer). Gekauft wird nur ueber den normalen Kaufweg (`previewLocalTransfermarktBuy` / `executeLocalTransfermarktBuy`),
 * nur Vereinslose (nie ein Auslandsspieler), guenstigstes Gehalt zuerst. Im Notstand muss die Kasse nicht das ganze Jahresgehalt tragen, nur die ersten
 * `NOTKADER_RATEN` Spieltagsraten (Gehalt / Spieltage der Saison); ins Minus geht kein Team. Die Grenze von 4 Kaeufen je Lauf des Fenster-Auffuellens gilt hier nicht.
 * Kein Mensch-Team und keines mit delegiertem Bereich: es fasst nur Teams mit `controlMode === "ai"` an.
 *
 * KADER_SICHERUNG (22.12., Stempel `kaderSicherung`, Doku `docs/regeln/kader-sicherung.md`): Ziel ist mindestens 11; reicht die Kasse nicht, nimmt das Team
 * fuer das Auffuellen (und die Gehaltsluecke der restlichen Saison) einen Kredit (`originateLoan`: zuerst der freiwillige mit Kapazitaets- und 20-%-Pruefung, sonst der Notkredit mit Zinsen).
 */
export const AI_NOTKADER_TRANSFER_SOURCE = "ai_mindestkader_ersatz";
/** So viele Spieltagsraten des Gehalts muss die Kasse im Notstand tragen. */
export const NOTKADER_RATEN = 5;
/** Spieltage je Saison fuer die Rate (20 im Spielplan). */
export const NOTKADER_SPIELTAGE = 20;
/** So viele Kandidaten (guenstigstes Gehalt zuerst) probiert der Kaufweg je Platz. */
export const NOTKADER_MAX_VERSUCHE_JE_PLATZ = 60;

export type AiNotkaderKredit = { art: "kredit" | "notkredit"; betrag: number };
export type AiNotkaderTeamResult = {
  teamId: string;
  rosterBefore: number;
  ziel: number;
  boughtPlayerIds: string[];
  skipReason: string | null;
  kredit: AiNotkaderKredit | null;
};
export type AiNotkaderSummary = { teams: AiNotkaderTeamResult[]; playersBoughtTotal: number };

export { auffuellKreditBetrag };

/** Die Kasse traegt im Notstand die ersten Raten des Gehalts (rein, damit der Test die Zahl prueft). */
export function notkaderKasseReicht(cash: number, salary: number): boolean {
  return cash - (Math.max(0, salary) * NOTKADER_RATEN) / NOTKADER_SPIELTAGE >= 0;
}

/** Laufzeit des freiwilligen Auffuell-Kredits in Saisons. */
const AUFFUELL_KREDIT_SAISONS = 4;
/** Luft je Platz beim Kreditbetrag (Rundung). */
const AUFFUELL_KREDIT_LUFT_JE_PLATZ = 0.2;

/**
 * Die Vereinslosen, billigstes Gehalt zuerst (nie ein Auslandsspieler). Bei gleichem Gehalt der staerkere; mit `teamId` und KI_KLUB_WISSEN so,
 * wie dieses Team die Staerke sieht.
 */
export function vereinsloseNachGehalt(state: GameState, ohne: ReadonlySet<string>, teamId?: string) {
  const wissen = teamId ? klubWissenFuer(state, teamId) : null;
  const vergeben = new Set<string>([...state.rosters.map((entry) => entry.playerId), ...schattenSpielerIds(state)]);
  return state.players
    .filter((player) => !vergeben.has(player.id) && !ohne.has(player.id))
    .map((player) => ({
      player,
      marketValue: resolvePlayerEconomyContract({ player }).marketValue ?? 0,
      salary: grundGehaltFuer(state, player) ?? player.displaySalary ?? 0,
      staerke: wissen ? wissen.staerke(player) : (player.rating ?? 0),
    }))
    .filter((entry) => entry.marketValue > 0 && entry.marketValue <= PRESEASON_REPAIR_MARKET_VALUE_CAP && entry.salary > 0)
    .sort((links, rechts) => links.salary - rechts.salary || rechts.staerke - links.staerke);
}

/** Was die billigsten `plaetze` Vereinslosen kosten (Abloese, Handgeld, erste Raten) und an Jahresgehalt bringen, nach derselben Vorschau wie der Kauf. */
function auffuellBedarf(input: { saveId: string; seasonId: string; teamId: string; state: GameState; plaetze: number }): { kosten: number; gehalt: number } {
  let kosten = 0;
  let gehalt = 0;
  let gefunden = 0;
  for (const kandidat of vereinsloseNachGehalt(input.state, new Set(), input.teamId).slice(0, NOTKADER_MAX_VERSUCHE_JE_PLATZ)) {
    if (gefunden >= input.plaetze) break;
    const vorschau = previewLocalTransfermarktBuy({
      saveId: input.saveId,
      seasonId: input.seasonId,
      teamId: input.teamId,
      playerId: kandidat.player.id,
      transferSource: AI_NOTKADER_TRANSFER_SOURCE,
    });
    // Nur die Kasse darf im Weg stehen; alle anderen Sperren schliessen den Kandidaten aus.
    if (vorschau.blockingReasons.some((grund) => !grund.startsWith("insufficient_cash"))) continue;
    kosten +=
      (vorschau.purchasePrice ?? kandidat.marketValue) +
      (vorschau.handgeld?.betrag ?? 0) +
      (kandidat.salary * NOTKADER_RATEN) / NOTKADER_SPIELTAGE +
      AUFFUELL_KREDIT_LUFT_JE_PLATZ;
    gehalt += vorschau.salary ?? kandidat.salary;
    gefunden += 1;
  }
  return { kosten, gehalt };
}

/** Anteil der Saison, der noch vor dem Team liegt (1 vor dem ersten Spieltag). */
function restSaisonAnteil(state: GameState): number {
  const spieltage = state.season.matchdayIds ?? [];
  const index = spieltage.indexOf(state.matchdayState?.matchdayId ?? "");
  return index <= 0 ? 1 : (spieltage.length - index) / spieltage.length;
}

/**
 * Leiht genau den Betrag fuers Auffuellen. Zuerst das guenstigste normale Angebot (Kapazitaet, Schuldendienst hoechstens 20 %, Vorstand), sonst der
 * Notkredit der Bank (dieselbe Zinsrechnung, umgeht die Sperren, weil er unfreiwillig ist).
 */
function nimmAuffuellKredit(saveId: string, teamId: string, betrag: number): AiNotkaderKredit | null {
  const persistence = createPersistenceService();
  const state = persistence.getSaveById(saveId)?.gameState;
  if (!state) return null;
  // SCHULDEN_VERKAUF (29.12.): gesperrt heisst hier nur noch Kaufpreis (Aufrufer rechnet ohne Gehaltsluecke); der Mindestkader bleibt voll.
  if (kiAbrechnungAmSaisonende(state, teamId) && kreditSperrGrund(state, teamId, betrag)) {
    const klein = originateLoan(state, { borrowerTeamId: teamId, principal: betrag, termSeasons: AUFFUELL_KREDIT_SAISONS, lenderType: "bank" }, { execute: true, emergency: true });
    if (!klein.ok) return null;
    persistence.saveSingleplayerState(saveId, klein.gameState);
    return { art: "notkredit", betrag };
  }
  // SAISON_KREDIT (22.12.): Kader und Gehaelter sperrt kein Rahmen; die Bank leiht in ganzen C, ueber dem Rahmen teurer.
  if (saisonKreditAktivFuer(state)) {
    const ganz = ganzeMillionen(betrag);
    // Hoechstens ein Saison-Kredit je Saison: laeuft schon einer, wird er aufgestockt.
    const laufend = laufenderSaisonKredit(state, teamId);
    if (laufend) {
      const mehr = stockeSaisonKreditAuf(state, laufend.loanId, ganz);
      if (!mehr.ok) return null;
      persistence.saveSingleplayerState(saveId, mehr.gameState);
      return { art: "kredit", betrag: ganz };
    }
    const saison = originateLoan(state, { borrowerTeamId: teamId, principal: ganz, termSeasons: AUFFUELL_KREDIT_SAISONS, lenderType: "bank" }, { execute: true, saison: true });
    if (!saison.ok) return null;
    persistence.saveSingleplayerState(saveId, saison.gameState);
    return { art: "kredit", betrag: ganz };
  }
  const angebot = buildLoanOffers(state, teamId, betrag, AUFFUELL_KREDIT_SAISONS)[0] ?? null;
  if (angebot && pruefeKreditAufnahme(state, teamId, angebot.installmentPerSeason).ok) {
    const normal = originateLoan(
      state,
      {
        borrowerTeamId: teamId,
        principal: betrag,
        termSeasons: AUFFUELL_KREDIT_SAISONS,
        lenderType: angebot.lenderType,
        lenderTeamId: angebot.lenderTeamId ?? undefined,
      },
      { execute: true },
    );
    if (normal.ok) {
      persistence.saveSingleplayerState(saveId, normal.gameState);
      return { art: "kredit", betrag };
    }
  }
  const not = originateLoan(
    state,
    { borrowerTeamId: teamId, principal: betrag, termSeasons: INSOLVENCY_BACKSTOP_TERM_SEASONS, lenderType: "bank" },
    { execute: true, emergency: true },
  );
  if (!not.ok) return null;
  persistence.saveSingleplayerState(saveId, not.gameState);
  return { art: "notkredit", betrag };
}

/** Fuellt ein Team auf den Pflichtkader auf. Ohne Stempelpruefung (die macht `fuelleKiNotkader`); fuer Messsonden. `mitKredit`: Kadersicherung. */
export function fuelleNotkaderFuerTeam(input: { saveId: string; seasonId: string; teamId: string; mitKredit?: boolean }): AiNotkaderTeamResult {
  const { saveId, seasonId, teamId, mitKredit = false } = input;
  const start = createPersistenceService().getSaveById(saveId);
  const pflicht = start ? pflichtKaderFuer(start.gameState) : 0;
  // SCHULDEN_VERKAUF (29.12.): ein KI-Klub ohne Kredit fuellt nur bis zum Pflichtkader und leiht nur den Kaufpreis.
  const gesperrt = !!start && kiAbrechnungAmSaisonende(start.gameState, teamId) && !!kreditSperrGrund(start.gameState, teamId, 1);
  const ziel = mitKredit && !gesperrt ? kaderSicherungZiel(pflicht) : pflicht;
  const rosterBefore = start ? start.gameState.rosters.filter((entry) => entry.teamId === teamId).length : 0;
  const boughtPlayerIds: string[] = [];
  let skipReason: string | null = null;
  let kredit: AiNotkaderKredit | null = null;

  if (mitKredit && start && rosterBefore < ziel) {
    const state = start.gameState;
    const bedarf = auffuellBedarf({ saveId, seasonId, teamId, state, plaetze: ziel - rosterBefore });
    let betrag = auffuellKreditBetrag({
      kasse: state.teams.find((entry) => entry.teamId === teamId)?.cash ?? 0,
      auffuellKosten: bedarf.kosten,
      gehaltSumme: getTeamSalarySum(state, teamId) + bedarf.gehalt,
      unterhalt: calculateFacilityUpkeep(getTeamFacilityState(state, teamId)),
      kreditRaten: getTeamAnnualLoanInstallment(state, teamId),
      festeEinnahmen: festeEinnahmenFuer(state, teamId),
      restAnteil: restSaisonAnteil(state),
    });
    if (gesperrt) betrag = Math.max(0, Math.ceil(bedarf.kosten - (state.teams.find((entry) => entry.teamId === teamId)?.cash ?? 0)));
    if (betrag > 0) kredit = nimmAuffuellKredit(saveId, teamId, betrag);
  }

  const abgelehnt = new Set<string>();
  for (let platz = rosterBefore; platz < ziel; platz += 1) {
    const frisch = createPersistenceService().getSaveById(saveId);
    const state: GameState | undefined = frisch?.gameState;
    const team = state?.teams.find((entry) => entry.teamId === teamId);
    if (!state || !team) {
      skipReason = "team_not_found";
      break;
    }
    const cash = team.cash ?? 0;
    const kandidaten = vereinsloseNachGehalt(state, abgelehnt, teamId).filter(
      (entry) =>
        (mitKredit ? vereinslosKaufpreis(state, entry.marketValue) ?? entry.marketValue : entry.marketValue) +
          (entry.salary * NOTKADER_RATEN) / NOTKADER_SPIELTAGE <=
        cash,
    );
    if (kandidaten.length === 0) {
      skipReason = "no_affordable_candidate";
      break;
    }
    let gekauft = false;
    for (const kandidat of kandidaten.slice(0, NOTKADER_MAX_VERSUCHE_JE_PLATZ)) {
      const params = { saveId, seasonId, teamId, playerId: kandidat.player.id, transferSource: AI_NOTKADER_TRANSFER_SOURCE };
      const vorschau = previewLocalTransfermarktBuy(params);
      if (!vorschau.canBuy) {
        skipReason = vorschau.blockingReasons[0] ?? "buy_preview_blocked";
        abgelehnt.add(kandidat.player.id);
        continue;
      }
      const ergebnis = executeLocalTransfermarktBuy(params);
      if (!ergebnis.canBuy || !ergebnis.transferCreated) {
        skipReason = ergebnis.blockingReasons?.[0] ?? "buy_execute_failed";
        abgelehnt.add(kandidat.player.id);
        continue;
      }
      boughtPlayerIds.push(kandidat.player.id);
      skipReason = null;
      gekauft = true;
      break;
    }
    if (!gekauft) break;
  }
  return { teamId, rosterBefore, ziel, boughtPlayerIds, skipReason, kredit };
}

/** Vor einem Spieltag: jedes KI-Team unter dem Minimum wird aufgefuellt. Ohne Stempel `neu` ein Nichtstun. */
export function fuelleKiNotkader(input: { saveId: string; persistence?: PersistenceService }): AiNotkaderSummary {
  const teams: AiNotkaderTeamResult[] = [];
  const start = (input.persistence ?? createPersistenceService()).getSaveById(input.saveId);
  if (!start) return { teams, playersBoughtTotal: 0 };
  const mitKredit = kaderSicherungAktivFuer(start.gameState);
  if (!mitKredit && !kiNotkaderAktivFuer(start.gameState)) return { teams, playersBoughtTotal: 0 };
  const seasonId = start.gameState.season.id;
  const pflicht = pflichtKaderFuer(start.gameState);
  const ziel = mitKredit ? kaderSicherungZiel(pflicht) : pflicht;
  for (const team of start.gameState.teams) {
    const rosterBefore = start.gameState.rosters.filter((entry) => entry.teamId === team.teamId).length;
    if (rosterBefore >= ziel) continue;
    if (getTeamControlSettings(start.gameState, team.teamId)?.controlMode !== "ai") continue;
    teams.push(fuelleNotkaderFuerTeam({ saveId: input.saveId, seasonId, teamId: team.teamId, mitKredit }));
  }
  return { teams, playersBoughtTotal: teams.reduce((summe, eintrag) => summe + eintrag.boughtPlayerIds.length, 0) };
}
