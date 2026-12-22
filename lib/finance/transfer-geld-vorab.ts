/**
 * TRANSFERGELD SOFORT, Buchungsteil (Stempel `transferGeldSofort`, Doku `docs/regeln/transfer-geld-sofort.md`). Nur reine Lese- und Schreibfunktionen.
 *
 * Geld, das schon mit der Bestaetigung fliesst, steht als sofort gebuchte „Rate“ in `seasonState.abloeseRatenPlaene` (Marke `vorab`). Damit kennen es alle,
 * die Raten schon lesen: Kontoauszug, GuV, Audit, Vorstandsbudget. Beim Wechsel wird nur noch der Rest gebucht (`verrechneVorab`); platzt der Wechsel,
 * laeuft dieselbe Summe als Gegenbuchung zurueck (`bucheVorabZurueck`), die erste Zeile bleibt stehen.
 */
import type { AbloeseRate, AbloeseRatenPlan, GameState } from "@/lib/data/olyDataTypes";
import { abloeseSaisonNr } from "@/lib/finance/abloese-raten";
import { mitAuslandKasse } from "@/lib/market/ausland-direktkauf";

export type VorabArt = "angebot" | "ausland";

export const SCHON_VERKAUFT_GRUND = "schon_verkauft";

const r2 = (wert: number) => Math.round(wert * 100) / 100;

export const vorabPlanId = (art: VorabArt, seasonId: string, dealId: string) => `abloese-vorab:${art}:${seasonId}:${dealId}`;

function plaene(gameState: Pick<GameState, "seasonState">): AbloeseRatenPlan[] {
  return gameState.seasonState?.abloeseRatenPlaene ?? [];
}

/** Die Vorab-Zahlungen, deren Wechsel noch aussteht. */
export function offeneVorabPlaene(gameState: Pick<GameState, "seasonState">): AbloeseRatenPlan[] {
  return plaene(gameState).filter((p) => p.vorab?.status === "offen");
}

/** Wurde fuer diesen Vorgang (in der laufenden Saison) je vorab gezahlt, egal ob verrechnet oder zurueck? */
export function vorabSchonGebucht(gameState: Pick<GameState, "seasonState" | "season">, art: VorabArt, dealId: string): boolean {
  const id = vorabPlanId(art, gameState.season.id, dealId);
  return plaene(gameState).some((p) => p.id === id);
}

/** Schon gezahlter Betrag eines Vorgangs, dessen Wechsel noch aussteht (sonst 0). */
export function vorabOffen(gameState: Pick<GameState, "seasonState">, art: VorabArt, dealId: string): number {
  const plan = offeneVorabPlaene(gameState).find((p) => p.vorab!.art === art && p.vorab!.dealId === dealId);
  return plan ? r2(plan.raten.reduce((summe, rate) => summe + rate.betrag, 0)) : 0;
}

/** Vermittlergebuehr, die bei der Einigung schon abging (sie wird beim Wechsel nicht noch einmal abgezogen). */
export function vorabGebuehr(gameState: Pick<GameState, "seasonState">, art: VorabArt, dealId: string): number {
  return offeneVorabPlaene(gameState).find((p) => p.vorab!.art === art && p.vorab!.dealId === dealId)?.vorab!.gebuehr ?? 0;
}

/** Ist fuer diesen Spieler schon Geld geflossen? Dann ist er vergeben: niemand sonst kann ihn mehr bekommen. */
export function spielerSchonBezahlt(gameState: Pick<GameState, "seasonState">, playerId: string): boolean {
  return offeneVorabPlaene(gameState).some((p) => p.playerId === playerId);
}

function mitKasse(gameState: GameState, delta: ReadonlyMap<string, number>): GameState {
  return mitAuslandKasse(
    { ...gameState, teams: gameState.teams.map((t) => (delta.has(t.teamId) ? { ...t, cash: r2(t.cash + (delta.get(t.teamId) ?? 0)) } : t)) },
    delta,
  );
}

function gebuchtJetzt(gameState: GameState, betrag: number, jetzt: string): AbloeseRate[] {
  return [
    {
      saison: abloeseSaisonNr(gameState.season.id),
      betrag,
      gebucht: { seasonId: gameState.season.id, matchdayId: gameState.matchdayState?.matchdayId ?? `${gameState.season.id}-matchday-0`, createdAt: jetzt },
    },
  ];
}

export type VorabZahlung = {
  art: VorabArt;
  dealId: string;
  playerId: string;
  playerName?: string | null;
  kaeuferTeamId: string;
  verkaeuferTeamId: string;
  betrag: number;
  /** VERKAUFSWEGE: Vermittlergebuehr; der Verkaeufer bekommt Betrag minus Gebuehr, der Kaeufer zahlt voll. */
  gebuehr?: number;
  /** Was der Kaeufer bis zum Wechsel noch festhaelt: Rest der Abloese dieser Saison, Handgeld, Gehalt, Kaderplatz. */
  gebunden?: { abloese: number; handgeld: number; gehalt: number; kader: 0 | 1 };
};

/** Kaeufer zahlt, Verkaeufer bekommt, im selben Moment. Rein; je Vorgang und Saison nur einmal. */
export function bucheVorab(gameState: GameState, zahlung: VorabZahlung, jetzt: string): GameState {
  const betrag = r2(zahlung.betrag);
  if (betrag <= 0 || vorabSchonGebucht(gameState, zahlung.art, zahlung.dealId)) return gameState;
  const gebuehr = r2(Math.min(betrag, Math.max(0, zahlung.gebuehr ?? 0)));
  const plan: AbloeseRatenPlan = {
    id: vorabPlanId(zahlung.art, gameState.season.id, zahlung.dealId),
    playerId: zahlung.playerId,
    ...(zahlung.playerName ? { playerName: zahlung.playerName } : {}),
    kaeuferTeamId: zahlung.kaeuferTeamId,
    verkaeuferTeamId: zahlung.verkaeuferTeamId,
    kaufSeasonId: gameState.season.id,
    kaufSaison: abloeseSaisonNr(gameState.season.id),
    gesamt: betrag,
    sofort: 0,
    raten: gebuchtJetzt(gameState, betrag, jetzt),
    vorab: { art: zahlung.art, dealId: zahlung.dealId, status: "offen", ...(zahlung.gebunden ? { gebunden: zahlung.gebunden } : {}), ...(gebuehr > 0 ? { gebuehr } : {}) },
  };
  const stand = mitKasse(gameState, new Map([[zahlung.kaeuferTeamId, -betrag], [zahlung.verkaeuferTeamId, r2(betrag - gebuehr)]]));
  return { ...stand, seasonState: { ...stand.seasonState, abloeseRatenPlaene: [...plaene(stand), plan] } };
}

/** Der Wechsel ist geplatzt: dieselbe Summe geht zurueck, als eigene Gegenbuchung. Rein. */
export function bucheVorabZurueck(gameState: GameState, planId: string, jetzt: string): GameState {
  const plan = plaene(gameState).find((p) => p.id === planId);
  if (!plan || plan.vorab?.status !== "offen") return gameState;
  const betrag = r2(plan.raten.reduce((summe, rate) => summe + rate.betrag, 0));
  const gegen: AbloeseRatenPlan = {
    ...plan,
    id: `${plan.id}:zurueck`,
    kaeuferTeamId: plan.verkaeuferTeamId,
    verkaeuferTeamId: plan.kaeuferTeamId,
    kaufSeasonId: gameState.season.id,
    kaufSaison: abloeseSaisonNr(gameState.season.id),
    raten: gebuchtJetzt(gameState, betrag, jetzt),
    vorab: { ...plan.vorab, status: "zurueck", gegenbuchung: true },
  };
  const stand = mitKasse(gameState, new Map([[plan.verkaeuferTeamId, -r2(betrag - (plan.vorab.gebuehr ?? 0))], [plan.kaeuferTeamId, betrag]]));
  return {
    ...stand,
    seasonState: {
      ...stand.seasonState,
      abloeseRatenPlaene: [...plaene(stand).map((p) => (p.id === plan.id ? { ...p, vorab: { ...p.vorab!, status: "zurueck" as const } } : p)), gegen],
    },
  };
}

/**
 * Was beim Wechsel noch zu buchen ist: das Vorab-Geld zaehlt zuerst gegen den Sofortbetrag, dann gegen die Raten in ihrer Reihenfolge.
 * `saisonAnteil` = was vom Transferbudget dieser Saison noch abgeht (das Vorab-Geld zaehlt dort schon als gezahlte Rate).
 */
export function verrechneVorab(
  zerlegung: { sofort: number; raten: readonly AbloeseRate[] },
  dieseSaison: number,
  vorab: number,
): { sofort: number; raten: AbloeseRate[]; saisonAnteil: number } {
  let rest = r2(Math.max(0, vorab));
  const vomSofort = Math.min(rest, zerlegung.sofort);
  rest = r2(rest - vomSofort);
  const raten: AbloeseRate[] = [];
  for (const rate of zerlegung.raten) {
    const ab = Math.min(rest, rate.betrag);
    rest = r2(rest - ab);
    if (r2(rate.betrag - ab) > 0) raten.push({ ...rate, betrag: r2(rate.betrag - ab) });
  }
  return { sofort: r2(zerlegung.sofort - vomSofort), raten, saisonAnteil: r2(Math.max(0, dieseSaison - vorab)) };
}

/** Der Wechsel ist gebucht: die Vorab-Zahlung ist verbraucht, die Verlaufszeilen nennen sie. Rein. */
export function vorabVerrechnet(gameState: GameState, art: VorabArt, dealId: string, historyIds: readonly string[]): GameState {
  const betrag = vorabOffen(gameState, art, dealId);
  if (betrag <= 0) return gameState;
  const ids = new Set(historyIds);
  const gebuehr = vorabGebuehr(gameState, art, dealId);
  return {
    ...gameState,
    transferHistory: (gameState.transferHistory ?? []).map((h) =>
      ids.has(h.id) ? { ...h, vorabBezahlt: betrag, ...(gebuehr > 0 && h.transferType === "sell" ? { vermittlerGebuehr: r2((h.vermittlerGebuehr ?? 0) + gebuehr) } : {}) } : h,
    ),
    seasonState: {
      ...gameState.seasonState,
      abloeseRatenPlaene: plaene(gameState).map((p) =>
        p.vorab?.status === "offen" && p.vorab.art === art && p.vorab.dealId === dealId ? { ...p, vorab: { ...p.vorab, status: "verrechnet" as const } } : p,
      ),
    },
  };
}

/** Handgeld schon bezahlter, noch nicht gebuchter Wechsel: faellig erst im Fenster, beim Kaeufer bis dahin festgehalten. */
export function vorabHandgeldReserviert(gameState: Parameters<typeof offeneVorabPlaene>[0], teamId: string): number {
  return offeneVorabPlaene(gameState).reduce((summe, plan) => summe + (plan.kaeuferTeamId === teamId ? (plan.vorab?.gebunden?.handgeld ?? 0) : 0), 0);
}
