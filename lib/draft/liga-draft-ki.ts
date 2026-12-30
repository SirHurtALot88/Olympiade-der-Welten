/**
 * LIGA-DRAFT IM EINZELSCHRITT — die KI-Entscheidung eines Teams für EINEN Pick, plus seine Top 3.
 *
 * Keine zweite Kauflogik: die Bewertung ist die organische KI aus dem Blocklauf (`buildOrganicDraftFrame` +
 * `organicBuyStep`, also `buyUtility`/`stopUtility` unverändert). Der Unterschied zum Blocklauf ist nur, WANN ein Team
 * entscheidet: nicht mehr den ganzen Kader am Stück, sondern einen Pick, wenn es an der Reihe ist.
 *
 * WIE DER ZUSTAND DES BLOCKLAUFS NACHGEBAUT WIRD. Der Blocklauf rechnet seinen Planrahmen (Rücklage, Puffer,
 * Komposition, Themen-Kontext, Vorstand) EINMAL zu Beginn des Teams und führt danach nur Kader, Kasse und Ausgaben
 * fort. Genau das passiert hier: der Rahmen wird aus dem Spielstand ZU DRAFT-BEGINN gebaut (Kader und Kasse aus
 * `startKaderIds`/`startKasse`, die eigenen Draft-Transfers ausgeblendet, Superstar-Lizenz festgehalten), und die
 * bisherigen Draft-Picks des Teams werden als Käufe dieses Plans eingespielt (`applyOrganicBuyStep`). Danach sieht der
 * Schritt denselben Zustand, den die Schleife an dieser Stelle hätte — nur mit dem Pool, den die anderen Teams
 * übriggelassen haben. Das ist der gewollte Unterschied.
 *
 * Kandidaten: alle Spieler ohne Kader in `gameState.players`-Reihenfolge. Das ist im frischen Saison-1-Stand genau der
 * Feed `listLocalTransfermarktFreeAgents({ fullPool: true })` des Blocklaufs (gemessen 18.11.: 2983 Spieler, gleiche
 * Reihenfolge; Test `liga-draft-kern.test.ts`), aber ohne dessen 0,5–0,8 s je Aufruf.
 */
import type { GameState, LigaDraftZustand, Player, Team } from "@/lib/data/olyDataTypes";
import {
  buildOrganicDraftFrame,
  istKaderplanAktiv,
  kaderplanPlatzPreise,
  eigenerSpielerView,
  type KaderplanOptEntscheidung,
} from "@/lib/ai/organic-squad/draft-adapter";
import { computeDisciplineNeeds } from "@/lib/ai/organic-squad/discipline-need";
import { SOLIDE_THRESHOLD, type OrganicPlayerView } from "@/lib/ai/organic-squad/types";
import { buildLeagueMarketBrackets, type LeagueMarketBrackets } from "@/lib/ai/market-pick-engine/market-brackets";
import { neigeZumStartZiel } from "@/lib/draft/start-ziel-draft-neigung";
import { startZielFuer } from "@/lib/board/start-ziele-stand";
import { lesBudgetVereinbarung } from "@/lib/finance/vorstand-budget-gespraech";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { preisWertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { draftRestgeldAktivFuer } from "@/lib/resolve/draft-restgeld";
import {
  applyOrganicBuyStep,
  createOrganicPlanStepState,
  istKaderplanStartpoolAktiv,
  kaderplanProtokoll,
  organicBuyStep,
  type KaderplanNotweg,
  type KaderplanProtokoll,
  type OrganicBuyStepResult,
} from "@/lib/ai/organic-squad/draft-builder";

/**
 * Anzeige-Grund einer Top-3-Karte (Mockup: „Star, Bedarf an einer Disziplin, Preis-Leistung, Kadertiefe“). Nur fuer die
 * Anzeige abgeleitet, die Entscheidung trifft allein die Bewertung. `bedarf` nennt eine Disziplin, in der das Team noch
 * keinen soliden Spieler hat und der Kandidat solide ist — das ist ein Marktsignal wie die Top 3 selbst.
 */
export type LigaDraftPickGrund =
  | { art: "star" }
  | { art: "bedarf"; disziplinId: string }
  | { art: "preis_leistung" }
  | { art: "kadertiefe" };

function pickGrund(
  spieler: OrganicPlayerView,
  offeneDisziplinen: readonly string[],
  brackets: LeagueMarketBrackets,
): LigaDraftPickGrund {
  if (spieler.marketValue >= brackets.star.floorMw) return { art: "star" };
  const bedarf = offeneDisziplinen.find((id) => (spieler.disciplineRatings[id] ?? 0) > SOLIDE_THRESHOLD);
  if (bedarf) return { art: "bedarf", disziplinId: bedarf };
  if (spieler.marketValue < brackets.core.floorMw) return { art: "preis_leistung" };
  return { art: "kadertiefe" };
}

export type LigaDraftKiBewertung = {
  teamId: string;
  kind: OrganicBuyStepResult["kind"];
  /** Bester Kandidat (die KI nimmt immer Platz 1). */
  bestPlayerId: string | null;
  top: Array<{
    playerId: string;
    nutzen: number;
    marketValue: number;
    salary: number;
    grund: LigaDraftPickGrund;
    /** Disziplinwerte so, wie das Team sie SIEHT (KI-Nebel: verrauscht, im Bereich des wahren Wertes; eigene und voll gescoutete exakt). */
    sicht: Record<string, number>;
  }>;
  stopNutzen: number | null;
  /** Die Rücklage, mit der das Team plant (Saison 1: halb), und sein Zielkader. */
  ruecklage: number;
  optTarget: number;
  /**
   * KADERPLAN: Grund der Kadergroesse beim Stand VOR diesem Schritt (nur mit Kaderplan). Gilt fuer jeden Ausstieg: den, den die
   * KI waehlt (`kind !== "buy"`), und den, bei dem der Kauf selbst scheitert (Review S4).
   */
  kaderplan?: KaderplanProtokoll & { optEntscheidung?: KaderplanOptEntscheidung };
  /** KADERPLAN: Rueckfall, der Platz 1 geliefert hat (soll nie vorkommen; im Verlauf als `notweg:` gezaehlt). Ohne Kaderplan nie. */
  notweg?: KaderplanNotweg;
};

/** KADERPLAN: Platzpreise aus dem Pool zu DRAFT-BEGINN (alle Spieler ohne Startkader eines Draft-Teams). */
function platzPreiseZuDraftBeginn(gameState: GameState, draft: LigaDraftZustand): number[] {
  const startKader = new Set<string>();
  for (const team of Object.values(draft.teams)) for (const id of team.startKaderIds) startKader.add(id);
  return kaderplanPlatzPreise((gameState.players ?? []).filter((spieler) => !startKader.has(spieler.id)), gameState);
}

/** Spieler ohne Kader in Spielstand-Reihenfolge (= Feed des Blocklaufs im frischen Saison-1-Stand). */
export function freieSpieler(gameState: Pick<GameState, "players" | "rosters">): Player[] {
  const vergeben = new Set((gameState.rosters ?? []).map((eintrag) => eintrag.playerId));
  return (gameState.players ?? []).filter((spieler) => !vergeben.has(spieler.id));
}

/** Die Draft-Picks eines Teams in Pick-Reihenfolge (nur gebuchte, noch im Kader). */
function draftPickIdsDesTeams(draft: LigaDraftZustand, teamId: string): { playerIds: string[]; transferIds: Set<string> } {
  const playerIds: string[] = [];
  const transferIds = new Set<string>();
  for (const eintrag of draft.verlauf) {
    if (eintrag.teamId !== teamId || eintrag.art !== "pick" || !eintrag.playerId) continue;
    playerIds.push(eintrag.playerId);
    if (eintrag.transferId) transferIds.add(eintrag.transferId);
  }
  return { playerIds, transferIds };
}

/**
 * Der Spielstand, wie er für dieses Team zu Draft-Beginn aussah: eigener Kader = Startkader, Kasse = Startkasse, die
 * eigenen Draft-Transfers nicht in der Historie (sonst zählte der Vorstand sie doppelt). Alle anderen Teams bleiben,
 * wie sie JETZT sind — genau wie im Blocklauf, wo ein späteres Team die Käufe der früheren sah.
 */
function spielstandZuDraftBeginn(gameState: GameState, draft: LigaDraftZustand, teamId: string): GameState {
  const team = draft.teams[teamId]!;
  const startIds = new Set(team.startKaderIds);
  const { transferIds } = draftPickIdsDesTeams(draft, teamId);
  return {
    ...gameState,
    rosters: gameState.rosters.filter((eintrag) => eintrag.teamId !== teamId || startIds.has(eintrag.playerId)),
    teams: gameState.teams.map((eintrag) => (eintrag.teamId === teamId ? { ...eintrag, cash: team.startKasse } : eintrag)),
    transferHistory: (gameState.transferHistory ?? []).filter((eintrag) => !transferIds.has(eintrag.id)),
  };
}

/** KADERPLAN: die Notwege, die die bisherigen Picks des Teams im Verlauf gemeldet haben (`notweg:<art>`). */
function bisherigeNotwege(draft: LigaDraftZustand, teamId: string): KaderplanNotweg[] {
  const notwege: KaderplanNotweg[] = [];
  for (const eintrag of draft.verlauf) {
    if (eintrag.teamId !== teamId || eintrag.art !== "pick") continue;
    const treffer = /^notweg:([a-z_]+)$/.exec(eintrag.grund ?? "");
    if (treffer) notwege.push(treffer[1] as KaderplanNotweg);
  }
  return notwege;
}

/**
 * Die Zahlen eines Menschen-Klubs ändern sich nicht dadurch, dass sein GM für ihn pickt (Stempel `draftRestgeld`, 30.12.): mit Auto-Pick rechnete der Vorstand mit
 * der kleinen GM-Rücklage, „Transfer frei“ sprang beim Einschalten nach oben. Nur die Anzeige; womit der GM plant, bleibt unberührt.
 */
export function standFuerAnzeige(gameState: GameState, teamId: string): GameState {
  const draft = gameState.seasonState.ligaDraft;
  const team = draft?.teams[teamId];
  if (!draft || !team || team.art !== "mensch" || !team.autoPick || !draftRestgeldAktivFuer(gameState)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ligaDraft: { ...draft, teams: { ...draft.teams, [teamId]: { ...team, autoPick: false } } } } };
}

export const DRAFT_RESTGELD_ANTEIL = 0.1;

/**
 * Womit der GM eines Menschen beim Auto-Draft plant (`planKasse`) und was er dabei liegen lassen soll (`rest`). `null`: keine Grenze (KI-Team, oder
 * nichts unterschrieben und keine Regel). Wer von Hand waehlt, ist davon nicht beruehrt; der Kaufweg bleibt wie er ist.
 *
 * UNTERSCHRIEBENER TRANSFERTOPF (Generalprobe 23.12.: Auto-Draft 404 C bei einem Topf von 395 C): hoechstens der Betrag aus dem Budget-Gespraech.
 * RESTGELD (Stempel `draftRestgeld`, Chris 30.12.): davon plant der GM 10 % nicht ein, fuer spaetere Kaeufe. Der Mindestkader geht vor
 * (`bewerteKiPick`). Ohne Budget-Gespraech zaehlt, was der Vorstand zu Draft-Beginn fuer Abloesen freigibt, hoechstens die Startkasse.
 */
export function autoDraftPlanFuer(gameState: GameState, draft: LigaDraftZustand, teamId: string): { planKasse: number; rest: number } | null {
  const draftTeam = draft.teams[teamId];
  if (!draftTeam || draftTeam.art !== "mensch") return null;
  const restAktiv = draftRestgeldAktivFuer(gameState);
  let topf = lesBudgetVereinbarung(gameState, teamId)?.transferTopf;
  if (topf == null || !Number.isFinite(topf)) {
    if (!restAktiv) return null;
    const rahmen = kaufRahmen(standFuerAnzeige(spielstandZuDraftBeginn({ ...gameState, seasonState: { ...gameState.seasonState, ligaDraft: draft } }, draft, teamId), teamId), teamId);
    topf = Number.isFinite(rahmen.abloeseFrei) ? rahmen.abloeseFrei : draftTeam.startKasse;
  }
  const basis = Math.min(draftTeam.startKasse, Math.max(0, topf));
  const rest = restAktiv ? Math.round(basis * DRAFT_RESTGELD_ANTEIL * 100) / 100 : 0;
  return { planKasse: basis - rest, rest };
}

export function draftSaatFuerTeam(saveId: string, teamId: string): string {
  // Dieselbe Saat wie im Blocklauf (`runOrganicTeamDraftExecute`: `${saveId}:${teamId}`) — gleicher Jitter je Spieler.
  return `${saveId}:${teamId}`;
}

/**
 * Bewertet den nächsten Pick eines Teams: Top-N der Kandidaten und die Entscheidung (kaufen / aufhören). Rein lesend.
 * `freiePool` kann übergeben werden, wenn mehrere Teams gegen denselben Stand bewertet werden.
 */
export function bewerteKiPick(input: {
  gameState: GameState;
  saveId: string;
  draft: LigaDraftZustand;
  teamId: string;
  topN?: number;
  freiePool?: Player[];
}): LigaDraftKiBewertung {
  const { gameState, draft, teamId } = input;
  const kaderplanAn = istKaderplanAktiv(gameState);
  const draftTeam = draft.teams[teamId];
  if (!draftTeam) throw new Error(`liga_draft_team_unbekannt:${teamId}`);
  const beginn = spielstandZuDraftBeginn(gameState, draft, teamId);
  const startTeam = beginn.teams.find((eintrag) => eintrag.teamId === teamId) as Team | undefined;
  if (!startTeam) throw new Error(`liga_draft_team_nicht_im_spielstand:${teamId}`);
  const autoPlan = autoDraftPlanFuer(gameState, draft, teamId);
  const planKasse = autoPlan?.planKasse ?? null;
  const spielerById = new Map(gameState.players.map((spieler) => [spieler.id, spieler]));
  const startKader = draftTeam.startKaderIds
    .map((id) => spielerById.get(id))
    .filter((spieler): spieler is Player => spieler != null);

  const rahmenMit = (kasse: number | null) => {
    const team: Team = kasse == null ? startTeam : { ...startTeam, cash: kasse };
    const startStand = kasse == null ? beginn : { ...beginn, teams: beginn.teams.map((eintrag) => (eintrag.teamId === teamId ? team : eintrag)) };
    return buildOrganicDraftFrame({
      gameState: startStand,
      team,
      identity: startStand.teamIdentities.find((eintrag) => eintrag.teamId === teamId),
      startingSquad: startKader,
      candidates: input.freiePool ?? freieSpieler(gameState),
      draftSeed: draftSaatFuerTeam(input.saveId, teamId),
      superstarLizenz: draftTeam.superstarLizenz ?? undefined,
      platzPreise: kaderplanAn && istKaderplanStartpoolAktiv() ? platzPreiseZuDraftBeginn(gameState, draft) : undefined,
      // Wettbewerb um die billigen Plaetze: alle Teams, die noch in der Reihenfolge picken (ohne Nachzug und fertige).
      platzWettbewerb: kaderplanAn
        ? Math.max(1, Object.values(draft.teams).filter((eintrag) => eintrag.status === "aktiv").length)
        : undefined,
    });
  };
  let frame = rahmenMit(planKasse);
  // RESTGELD: das Budget hat die Rücklage schon abgezogen. Der Rahmen zog sie von dieser Kasse ein zweites Mal ab (im Transferdeckel und als Notrücklage für
  // Plätze über dem Mindestkader); so blieben statt 10 % oft 20 bis 30 % liegen. Deshalb: den Abzug im Deckel obendrauf (nie mehr als die Startkasse) und keine
  // zweite Notrücklage. Ausgegeben wird trotzdem höchstens `planKasse`.
  if (planKasse != null && (autoPlan?.rest ?? 0) > 0) {
    const deckel = frame.planInput.economy.feeCap;
    if (deckel != null && deckel < planKasse - 0.5) frame = rahmenMit(Math.min(startTeam.cash ?? planKasse, planKasse + (planKasse - deckel)));
    frame.planInput.economy.notruecklage = 0;
  }

  // Bisherige Draft-Picks als Käufe dieses Plans einspielen (gleiche Sicht wie im Rahmen: ohne Theme-Fit, mit Potenzial).
  const schritt = createOrganicPlanStepState(frame.planInput);
  const kaderIds = new Set(gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).map((eintrag) => eintrag.playerId));
  for (const playerId of draftPickIdsDesTeams(draft, teamId).playerIds) {
    const spieler = spielerById.get(playerId);
    if (!spieler || !kaderIds.has(playerId)) continue;
    applyOrganicBuyStep(frame.planInput, schritt, eigenerSpielerView(gameState, teamId, spieler));
  }
  // Die echte Kasse gilt (Ablöse = Marktwert beim Kauf; weicht sie ab, zählt das Konto, nicht die Rechnung).
  schritt.cash = gameState.teams.find((eintrag) => eintrag.teamId === teamId)?.cash ?? schritt.cash;
  // Ab dem Mindestkader zaehlt nur noch, was vom Topf uebrig ist. Darunter gilt die Kasse: der Kader muss voll werden.
  if (planKasse != null && kaderIds.size >= draft.regeln.minKader) {
    const ausgegeben = (startTeam.cash ?? 0) - schritt.cash;
    schritt.cash = Math.min(schritt.cash, Math.max(0, planKasse - ausgegeben));
  }

  // START-ZIELE: mit Bereichsziel etwas mehr Kandidaten holen, leicht zum Ziel neigen, dann wieder auf die gewuenschte Zahl kuerzen.
  const topN = Math.max(1, input.topN ?? 3);
  const zielBereich = startZielFuer(gameState, teamId)?.bereich ?? null;
  const roh = organicBuyStep(frame.planInput, schritt, { topN: zielBereich ? Math.max(8, topN) : topN });
  let top = neigeZumStartZiel(roh.top, zielBereich).slice(0, topN);
  let best = zielBereich && roh.best && top[0] ? top[0].player : roh.best;
  // RESTGELD: was über den 10 % liegt, gibt der letzte Pick bis zum Zielkader aus.
  if (planKasse != null && (autoPlan?.rest ?? 0) > 0 && roh.kind === "buy" && best) {
    // Gerechnet wird mit dem echten Kaufpreis (die Planersicht liegt bei teuren Spielern oft darunter).
    const mitPreis = <T extends { playerId: string; marketValue: number }>(view: T): T => {
      const spieler = spielerById.get(view.playerId);
      return spieler ? { ...view, marketValue: preisWertFuer(gameState, spieler) } : view;
    };
    const pool = schritt.pool.map(mitPreis);
    const teurer = teurererSchlusspick({
      best: mitPreis(best),
      pool,
      offenePlaetze: frame.optTarget - kaderIds.size,
      // Nie ueber das, was die Kaufsperre fuer diesen einen Kauf freigibt.
      frei: Math.min(
        planKasse - ((startTeam.cash ?? 0) - (gameState.teams.find((eintrag) => eintrag.teamId === teamId)?.cash ?? 0)),
        kaufRahmen(gameState, teamId).grenzeFuer(kaderIds.size, 0, 0).fee,
      ),
      gehaltFrei: (frame.planInput.economy.gehaltsGrenze ?? Number.POSITIVE_INFINITY) - schritt.salaryTotal,
    });
    const gewaehlt = teurer ? schritt.pool.find((view) => view.playerId === teurer.playerId) : undefined;
    if (gewaehlt) {
      const teurer = gewaehlt;
      best = teurer;
      top = [{ playerId: teurer.playerId, utility: roh.bestUtility, player: teurer }, ...top.filter((eintrag) => eintrag.playerId !== teurer.playerId)].slice(0, topN);
    }
  }
  const ergebnis = { ...roh, top, best };
  // Review S4: das Protokoll auch beim Kauf, denn scheitert der Kauf im Dienst (`kaufeMitNachruecken`), ist DAS der Ausstieg.
  // Die Notwege der bisherigen Picks dieses Teams (im Verlauf als `notweg:` gebucht) zaehlen ins Protokoll, damit es dieselbe Liste
  // fuehrt wie der Blocklauf und einen gemeldeten Fueller nicht doppelt zaehlt.
  const kaderplan = kaderplanAn
    ? {
        ...kaderplanProtokoll(frame.planInput, createOrganicPlanStepState(frame.planInput), schritt, bisherigeNotwege(draft, teamId)),
        optEntscheidung: frame.optEntscheidung,
      }
    : undefined;
  const offeneDisziplinen = computeDisciplineNeeds(schritt.squad, frame.planInput.identityAxisWeights, frame.planInput.disciplines)
    .filter((bedarf) => bedarf.coveredCount === 0)
    .sort((a, b) => b.needWeight - a.needWeight)
    .map((bedarf) => bedarf.disciplineId);
  const brackets =
    frame.planInput.composition?.brackets ?? buildLeagueMarketBrackets(frame.planInput.candidates.map((view) => view.marketValue));
  return {
    teamId,
    kind: ergebnis.kind,
    bestPlayerId: ergebnis.best?.playerId ?? null,
    top: ergebnis.top.map((eintrag) => ({
      playerId: eintrag.playerId,
      nutzen: Math.round(eintrag.utility * 100) / 100,
      marketValue: eintrag.player.marketValue,
      salary: eintrag.player.salary,
      grund: pickGrund(eintrag.player, offeneDisziplinen, brackets),
      sicht: eintrag.player.disciplineRatings,
    })),
    stopNutzen: ergebnis.stopUtility == null ? null : Math.round(ergebnis.stopUtility * 100) / 100,
    ruecklage: frame.ruecklage,
    optTarget: frame.optTarget,
    kaderplan,
    // Review K3: nur mit Kaderplan (der Builder setzt `notweg` ohnehin nur dann).
    notweg: kaderplanAn && ergebnis.kind === "buy" ? ergebnis.notweg : undefined,
  };
}

/**
 * RESTGELD: beim letzten Platz bis zum Zielkader der teuerste freie Spieler, der noch hineinpasst (Geld und Gehalt). Früher aufzustocken machte den
 * Kader kleiner, weil danach das Gehalt fehlte. `null` = bei der Wahl des Planers bleiben.
 */
export function teurererSchlusspick<T extends { playerId: string; marketValue: number; salary: number }>(input: {
  best: T;
  pool: readonly T[];
  offenePlaetze: number;
  frei: number;
  gehaltFrei: number;
}): T | null {
  const { best, pool, offenePlaetze, frei, gehaltFrei } = input;
  if (offenePlaetze !== 1) return null;
  const gehaltGrenze = Math.max(best.salary, gehaltFrei);
  let wahl: T | null = null;
  for (const spieler of pool) {
    if (spieler.marketValue <= best.marketValue || spieler.marketValue > frei || spieler.salary > gehaltGrenze) continue;
    if (!wahl || spieler.marketValue > wahl.marketValue) wahl = spieler;
  }
  return wahl;
}

/** Superstar-Lizenzen zu Draft-Beginn (je Team einmal, s. `OrganicDraftPlanInput.superstarLizenz`). */
export function superstarLizenzZuDraftBeginn(input: { gameState: GameState; saveId: string; teamId: string; freiePool: Player[] }): boolean | null {
  const team = input.gameState.teams.find((eintrag) => eintrag.teamId === input.teamId);
  if (!team) return null;
  const spielerById = new Map(input.gameState.players.map((spieler) => [spieler.id, spieler]));
  const startKader = input.gameState.rosters
    .filter((eintrag) => eintrag.teamId === input.teamId)
    .map((eintrag) => spielerById.get(eintrag.playerId))
    .filter((spieler): spieler is Player => spieler != null);
  return buildOrganicDraftFrame({
    gameState: input.gameState,
    team,
    identity: input.gameState.teamIdentities.find((eintrag) => eintrag.teamId === input.teamId),
    startingSquad: startKader,
    candidates: input.freiePool,
    draftSeed: draftSaatFuerTeam(input.saveId, input.teamId),
  }).superstarLizenz;
}
