/**
 * LIGA-DRAFT IM EINZELSCHRITT — der Dienst: Draft anlegen, KI-Picks fahren, Mensch-Picks buchen, Auslassen, Fertig,
 * Ueberspringen (A/B), Auto-Pick. Draft-Neubau, Stufe Kern (18.11.); Schnittstelle in
 * docs/design/draft-neubau-kern-18-11.md.
 *
 * KEINE ZWEITE KAUFLOGIK. Jeder Pick laeuft ueber `executeLocalTransfermarktBuy` — die KI mit derselben Quelle
 * `ai_roster_fill` wie der Blocklauf (`runOrganicTeamDraftExecute`), der Mensch mit `manual_transfermarkt_buy` wie die
 * Kauf-Route. Die KI-Bewertung ist die organische aus dem Blocklauf (`liga-draft-ki.ts`). Neu ist nur die Reihenfolge.
 *
 * SCHREIBEN: jede Aktion liest den Spielstand frisch, rechnet synchron (keine Unterbrechung zwischen Lesen und
 * Schreiben im selben Prozess) und schreibt Kauf UND Draft-Zustand in EINEM Schreibvorgang
 * (`flushLocalTransfermarktRunContext`). Trifft ein Schreibvorgang den Koop-Riegel, gilt dieselbe Antwort wie im
 * Blocklauf: frisch lesen, nochmal.
 *
 * Seit der Abnahme 19.11. ist dieser Draft der Standard fuer neue Ligen; `OLY_LIGA_DRAFT_MODUS=block` ist der Rueckweg.
 */
import { wendeVertragsPunkteAn } from "@/lib/contracts/vertrags-punkte-rechnung";
import type { VertragsPunkteWahl } from "@/lib/contracts/vertrags-punkte";
import { draftKlauselBis } from "@/lib/draft/draft-vertragspunkte";
import { stempleGeldRestVorabMitZusage } from "@/lib/sponsors/sponsor-topf-stichtag";
import { waehleSponsorenNachDraft } from "@/lib/sponsors/sponsor-nach-draft-wahl";
import { mitPreisMerker } from "@/lib/foundation/rechen-merker";
import { fuehreKiBudgetGespraecheAus } from "@/lib/finance/vorstand-budget-gespraech";
import { friereDraftGehaltBodenEin, verwerfeDraftUmschichtung } from "@/lib/finance/draft-gehalt-boden-einfrieren";
import { schliesseTransfersNachDraftAb } from "@/lib/draft/draft-transfer-abschluss";
import { kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { stempleDraftPicksS1 } from "@/lib/contracts/draft-pick-markierung";
import { legeSchattenWeltBeiStart } from "@/lib/schatten/schatten-spielstand";
import { meldeHintergrundArbeit } from "@/lib/hintergrund/hintergrund-arbeit";
import { istKaderplanAktiv } from "@/lib/ai/organic-squad/draft-adapter";
import { mitZielwertSpeicher, preisWertFuer } from "@/lib/marktwert/marktwert-spielstand";
import { istFavorit, setzeFavorit } from "@/lib/merkliste/spieler-favoriten";
import type {
  ContractShape,
  Player,
  TransferWishlistEntry,
  GameState,
  LeagueSetupTeamWarning,
  LigaDraftFertigGrund,
  LigaDraftTeamZustand,
  LigaDraftWunschHalt,
  LigaDraftWunschLauf,
  LigaDraftZustand,
} from "@/lib/data/olyDataTypes";
import type { PersistedSaveGame, PersistenceService } from "@/lib/persistence/types";
import type { TransfermarktBuyExecuteResult } from "@/lib/market/transfermarkt-buy-service";
import {
  createLocalTransfermarktRunContext,
  executeLocalTransfermarktBuy,
  flushLocalTransfermarktRunContext,
} from "@/lib/market/transfermarkt-local-service";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { evaluateGamePhaseAction } from "@/lib/foundation/game-phase-action-policy";
import { getTransferWindowStatus } from "@/lib/market/transfer-window-policy";
import { ROSTER_MAX } from "@/lib/ai/organic-squad/types";
import { kaderGrenzenFuer, kaderPlusFuer } from "@/lib/resolve/kader-regel";
import { istKoopSchreibkonflikt } from "@/lib/persistence/koop-schreibkonflikt";
import {
  bricheLigaDraftAb,
  bucheAuslassen,
  bucheAusstieg,
  bucheDraftPick,
  bucheUeberspringen,
  darfAuslassen,
  erzeugeLigaDraft,
  ligaDraftDieserSaison,
  setzeAutoPick,
  waehleKiPlatz,
  werIstDran,
  wartetAufStartWahl,
} from "@/lib/draft/liga-draft-modell";
import { bewerteKiPick, freieSpieler, superstarLizenzZuDraftBeginn, type LigaDraftKiBewertung } from "@/lib/draft/liga-draft-ki";
import {
  bereiteClaudeImHintergrundVor,
  bereiteClaudeVor,
  braucheNeuFrage,
  claudeDraftStatus,
  claudeDraftErstellerGesperrt,
  neuerClaudeDraftHinweis,
  waehleClaudePick,
} from "@/lib/draft/claude-draft";
import { bauKiNachStartdraft } from "@/lib/ai/ki-draft-bau";
import { draftLaufzeitAngebot, draftLaufzeitStandard, gueltigeDraftLaufzeit, type DraftLaufzeitAngebot } from "@/lib/draft/draft-laufzeit";
import { vergibDraftLaufzeiten } from "@/lib/draft/draft-laufzeit-nachlauf";
import { draftLaufzeitAktivFuer } from "@/lib/resolve/draft-laufzeit";
import { draftAbgesagteSpieler } from "@/lib/draft/draft-verhandlung";
import { draftVerhandlungAktivFuer } from "@/lib/resolve/draft-verhandlung";
import { laufUebernahmeAktiv, uebernehmeVorgerechnetenLauf, type VorgerechneterLauf } from "@/lib/draft/draft-lauf-uebernahme";
import { draftVorrechnungStand } from "@/lib/draft/draft-vorrechnen-stand";
import { draftKaufSchluessel, mitVorrechnungsKette, verbraucheVorgerechnetenLauf, type DraftAuftrag, type DraftBewerten } from "@/lib/draft/draft-vorrechnen-speicher";

/**
 * DRAFT-VERTRAG: genau 1 Saison (Chris 19.11.: „im DRAFT also NUR im draft mode, werden alle spieler 1 jahres verträge bekommen
 * und werden direkt gepickt zu den konditionen die angegeben sind, also gehalt und marktwert“). Gilt fuer JEDEN Pick des
 * Liga-Drafts (Mensch, KI, Auto-Pick, Nachzug) und wird NUR hier gesetzt — normale Transfermarkt-Kaeufe, auch „Selbst kaufen“
 * nach dem Draft und spaetere Transferfenster, behalten ihre Laufzeit. Gehalt = angezeigte Forderung, Abloese = Marktwert.
 */
export const LIGA_DRAFT_VERTRAGSLAUFZEIT = 1;

type RunContext = ReturnType<typeof createLocalTransfermarktRunContext>;

/** Laufkontexte des Vorrechnens (`draft-vorrechnen.ts`): sie werden nie gespeichert, der Abschluss des Drafts lohnt darin nicht. */
const nurProbe = new WeakSet<RunContext>();

export { istEinzelschrittDraftAktiv, ligaDraftLaeuft, ligaDraftSperrtMarktkauf } from "@/lib/draft/liga-draft-modell";

export class LigaDraftFehler extends Error {
  constructor(
    readonly code: string,
    readonly status: 400 | 403 | 404 | 409 = 409,
  ) {
    super(code);
  }
}

function jetztIso(): string {
  return new Date().toISOString();
}

function ladeSave(persistence: PersistenceService, saveId: string): PersistedSaveGame {
  const save = persistence.getSaveById(saveId);
  if (!save) throw new LigaDraftFehler("save_not_found", 404);
  return save;
}

function kaderGroesse(gameState: Pick<GameState, "rosters">, teamId: string): number {
  return gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).length;
}

function rosterMaxFuer(gameState: GameState, teamId: string): number {
  const team = gameState.teams.find((eintrag) => eintrag.teamId === teamId);
  // KADER-REGEL (29.11.): Maximum 14, mit "plus2" 16 (`team.rosterLimit` bleibt die Basis 14, die Verschiebung kommt aus dem Stempel).
  const plus = kaderPlusFuer(gameState);
  return Math.min(ROSTER_MAX + plus, (team?.rosterLimit ?? ROSTER_MAX) + plus);
}

// MARKTWERT-MODELL (M9, Chris 21.12.: der Draft zahlt nach dem EINEN Marktwert): im neuen Modell der Marktwert, sonst wie bisher der Leistungswert.
function preisVon(gameState: GameState, spieler: Player): number {
  return preisWertFuer(gameState, spieler);
}

/**
 * Ist fuer dieses Team nichts mehr leistbar? Kader voll, oder kein freier Spieler mit Ablöse ≤ Kasse (ab dem Pflichtkader ≤ Vorstands-Freigabe). Grundlage fuer die
 * Ausnahmen der Mindestkader-Regel (Auslassen, „Ich bin fertig“; Review #1619, A5).
 */
export function nichtsLeistbar(gameState: GameState, teamId: string, abgesagt?: ReadonlySet<string>): boolean {
  if (kaderGroesse(gameState, teamId) >= rosterMaxFuer(gameState, teamId)) return true;
  const kasse = gameState.teams.find((eintrag) => eintrag.teamId === teamId)?.cash ?? 0;
  // Ab dem Pflichtkader zaehlt auch die Vorstands-Freigabe (07.12.): sonst hiesse es „leistbar“, obwohl der Kauf gesperrt ist.
  const kader = kaderGroesse(gameState, teamId);
  const rahmen = kaufRahmen(gameState, teamId);
  const vorstand = !rahmen.gedeckelt || kader < rahmen.pflichtKader ? Number.POSITIVE_INFINITY : Math.max(rahmen.abloeseFrei, rahmen.grenzeFuer(kader, 0, 0).fee);
  const grenze = Math.min(kasse, vorstand);
  return !freieSpieler(gameState).some((spieler) => {
    // Wer gerade abgesagt hat, ist für dieses Team nicht leistbar: sonst gäbe es im Nachzug weder Kauf noch „fertig“ (24.12.).
    if (abgesagt?.has(spieler.id)) return false;
    const preis = preisVon(gameState, spieler);
    return preis > 0 && preis <= grenze;
  });
}

/** Schutz vor Doppelklick/Wettlauf: jede schreibende Aktion nennt den Verlaufsstand, den sie gesehen hat. */
function pruefeStand(draft: LigaDraftZustand, erwarteteNr: number | null | undefined): void {
  if (erwarteteNr != null && draft.verlauf.length !== erwarteteNr) throw new LigaDraftFehler("draft_stand_veraltet");
}

/** Teams unter dem Mindestkader — dieselbe Warnung, die der Blocklauf in `leagueSetupWarnings` schreibt. */
export function ligaDraftWarnungen(gameState: GameState, draft: LigaDraftZustand): LeagueSetupTeamWarning[] {
  return gameState.teams
    .filter((team) => draft.teams[team.teamId] && kaderGroesse(gameState, team.teamId) < draft.regeln.minKader)
    .map((team) => ({
      teamId: team.teamId,
      teamName: team.name,
      rosterAfter: kaderGroesse(gameState, team.teamId),
      targetMin: draft.regeln.minKader,
      status: draft.teams[team.teamId]?.fertigGrund === "nichts_leistbar" ? "blocked" : "below_min",
    }));
}

/** Schreibt den Draft-Zustand in den Spielstand des Laufkontexts (ohne zu speichern). */
function setzeDraftImKontext(ctx: RunContext, draft: LigaDraftZustand): void {
  const warFertig = ctx.save.gameState.seasonState.ligaDraft?.status === "fertig";
  const gameStateOhneWelt = stempleDraftPicksS1(ctx.save.gameState);
  const geordneterTeilVorbei = draft.status !== "laeuft";
  // SCHATTEN-WELT (20.12.): ist der Startdraft ganz fertig (KI und Menschen), entsteht die Welt aus dem uebrigen Pool, nie vorher.
  // DRAFT_GEHALT_BODEN (22.12.): mit dem Ende des Drafts stehen je Team die Gehaelter und der Kaderplatz-Zuschlag fest (einmal).
  // DRAFT_LAUFZEIT (23.12.): erst bekommen KI- und Auto-Picks ihre Längen (Nachlauf, ändert auch den Verlauf), dann frieren die Gehälter ein.
  const abschliessen = draft.status === "fertig" && !nurProbe.has(ctx);
  const gameStateNachDraft = abschliessen ? stempleGeldRestVorabMitZusage(friereDraftGehaltBodenEin(verwerfeDraftUmschichtung(vergibDraftLaufzeiten(legeSchattenWeltBeiStart({ ...gameStateOhneWelt, seasonState: { ...gameStateOhneWelt.seasonState, ligaDraft: draft, leagueSetupStatus: "ready" } }))))) : gameStateOhneWelt;
  // SPONSOR_NACH_DRAFT (24.12.): mit dem Draft-Ende stehen die Kader, jetzt entstehen die Angebote; KI und delegierte Teams waehlen sofort.
  const gameState = abschliessen && !warFertig ? waehleSponsorenNachDraft(gameStateNachDraft) : gameStateNachDraft;
  const draftNachher = draft.status === "fertig" ? (gameState.seasonState.ligaDraft ?? draft) : draft;
  ctx.save = {
    ...ctx.save,
    gameState: {
      ...gameState,
      seasonState: {
        ...gameState.seasonState,
        ligaDraft: draftNachher,
        // Der Draft sperrt die Liga wie der Blocklauf ("in_progress"); sind die KI-Kader fertig (geordnete Phase vorbei,
        // ggf. Nachzug der Menschen), ist die Liga bereit — genau der Punkt, an dem der Blocklauf "ready" schreibt.
        leagueSetupStatus: geordneterTeilVorbei ? "ready" : "in_progress",
        ...(geordneterTeilVorbei ? { leagueSetupWarnings: ligaDraftWarnungen(gameState, draft) } : {}),
      },
    },
  };
  // KI_GELD_NUTZEN: was der Vorstand für Gebäude gebunden hat, verbauen die KI-Klubs gleich nach dem Draft.
  if (abschliessen && !warFertig) {
    ctx.save = bauKiNachStartdraft(ctx.save);
    // Zuletzt: mit dem Draft-Ende sind auch die Transfers der Menschen-Teams abgeschlossen, ohne eigenen Klick.
    ctx.save = { ...ctx.save, gameState: schliesseTransfersNachDraftAb(ctx.save.gameState, ctx.save.saveId) };
  }
  ctx.deferredWrites += 1;
}

function draftAusKontext(ctx: RunContext): LigaDraftZustand {
  const draft = ctx.save.gameState.seasonState.ligaDraft;
  if (!draft) throw new LigaDraftFehler("liga_draft_fehlt", 404);
  return draft;
}

/**
 * Liest frisch, rechnet `arbeit` auf einem Laufkontext und schreibt einmal. Bei Koop-Schreibkonflikt bis zu drei
 * Anlaeufe mit frischem Stand (die Arbeit ist synchron und idempotent gegen den neu gelesenen Stand).
 */
function mitFrischemStand<T>(persistence: PersistenceService, saveId: string, arbeit: (ctx: RunContext) => T): T {
  for (let versuch = 1; ; versuch += 1) {
    const ctx = createLocalTransfermarktRunContext({ save: ladeSave(persistence, saveId), persistence });
    const ergebnis = arbeit(ctx);
    if (ctx.deferredWrites === 0) return ergebnis;
    // 23.12.: Auto-Pick, schon waehrend des KI-Laufs eingeschaltet, wirkt, sobald der Draft in den Nachzug geht.
    fuelleNachzugAutoPick(ctx, saveId);
    try {
      flushLocalTransfermarktRunContext(ctx);
      return ergebnis;
    } catch (error) {
      if (!istKoopSchreibkonflikt(error) || versuch >= 3) throw error;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Anlegen
// ---------------------------------------------------------------------------------------------------------------

export type LigaDraftStartEingabe = {
  persistence: PersistenceService;
  saveId: string;
  /**
   * Menschliche Teams (Sitz `mensch`). Dieselbe Liste, die der Blocklauf als `excludeTeamIds` bekommt; dazu zaehlt jedes
   * Team mit `controlMode: "manual"`. Auto-Pick bekommt ein menschliches Team NUR, wenn sein Draft an die KI delegiert
   * ist (`draft: "ki"`); sonst pickt es selbst — auch Ramonas Halbautomatik (`draft: "selbst"`, PR #1620).
   */
  selbstPickendeTeamIds?: readonly string[] | null;
  seed?: string;
  regeln?: Partial<LigaDraftZustand["regeln"]>;
  /**
   * Menschen ohne Auto-Pick bekommen die Startwahl `offen` (19.11.): der Draft steht bei Pick 1, bis jeder von ihnen
   * „Draft spielen“ oder „Selbst kaufen“ gewaehlt hat. Standard `false` (alter Ablauf).
   */
  wahlOffen?: boolean;
};

/** Baut den Startzustand (Sitze, Anker, Runde 1) aus einem Spielstand. Rein bis auf die Uhrzeit. */
export function baueLigaDraftStart(input: {
  gameState: GameState;
  saveId: string;
  selbstPickendeTeamIds?: readonly string[] | null;
  seed?: string;
  regeln?: Partial<LigaDraftZustand["regeln"]>;
  jetzt?: string;
  wahlOffen?: boolean;
}): LigaDraftZustand {
  const { gameState } = input;
  const selbst = new Set(input.selbstPickendeTeamIds ?? []);
  const settings = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings);
  const pool = freieSpieler(gameState);
  const teams: LigaDraftTeamZustand[] = gameState.teams.map((team) => {
    const eintrag = settings[team.teamId];
    const mensch = eintrag?.controlMode === "manual" || selbst.has(team.teamId);
    // Auto-Pick: KI-Teams immer; ein Mensch NUR mit delegiertem Draft (`draft: "ki"`). Ein Mensch mit `draft: "selbst"`
    // pickt selbst, egal ob er in der Ausschlussliste steht (Review #1619, S1: sonst pickte beim `starten` ueber die
    // Route die KI fuer jeden Menschen). Auto-Pick laesst sich jederzeit umschalten.
    const autoPick = mensch ? isBereichDelegiert(eintrag, "draft") : true;
    return {
      teamId: team.teamId,
      art: mensch ? "mensch" : "ki",
      ownerId: mensch ? eintrag?.ownerId ?? null : null,
      autoPick,
      status: "aktiv",
      fertigGrund: null,
      picks: 0,
      auslassungen: 0,
      startKaderIds: gameState.rosters.filter((r) => r.teamId === team.teamId).map((r) => r.playerId),
      startKasse: team.cash ?? 0,
      superstarLizenz: superstarLizenzZuDraftBeginn({ gameState, saveId: input.saveId, teamId: team.teamId, freiePool: pool }),
      ...(input.wahlOffen && mensch && !autoPick ? { startWahl: "offen" as const } : {}),
    };
  });
  return erzeugeLigaDraft({
    gameState,
    teams,
    seed: input.seed ?? `${input.saveId}:${gameState.season.id}:liga-draft`,
    jetzt: input.jetzt ?? jetztIso(),
    // KADER-REGEL (29.11.): Runden, Picks und Mindestkader des Drafts folgen dem Stempel des Spielstands (gezeigt = gebucht, sie stehen im Draft-Zustand).
    regeln: {
      maxRunden: kaderGrenzenFuer(gameState).ligaDraftRunden,
      maxPicksJeTeam: kaderGrenzenFuer(gameState).ligaDraftPicks,
      minKader: kaderGrenzenFuer(gameState).ligaDraftMin,
      ...input.regeln,
    },
  });
}

/**
 * Darf in diesem Spielstand ein Liga-Draft ANGELEGT werden? Nur im frischen Saison-1-Aufbau: Saison 1, noch kein
 * Spieltagsergebnis dieser Saison, und die Phase ist der Aufbau — `preseason_management` oder das Saisonstart-Setup
 * (`season_active`, Spieltag 1 offen). Letzteres ist die Phase, in der ein neues Spiel tatsaechlich startet
 * (`new-game-setup-service.ts`: `gamePhase: "season_active"`) und in der allein gekauft werden darf
 * (`transfer-window-policy.ts`). Gibt den Ablehnungsgrund zurueck oder `null`.
 */
export function ligaDraftAnlegenVerboten(gameState: GameState): string | null {
  if (gameState.season.id !== "season-1") return "nur_saison_1";
  if ((gameState.seasonState.matchdayResults ?? []).some((ergebnis) => ergebnis.seasonId === gameState.season.id)) {
    return "saison_laeuft_schon";
  }
  const phase = gameState.gamePhase ?? "season_active";
  if (phase !== "preseason_management" && !getTransferWindowStatus(gameState).isSeasonStartSetup) {
    return "nur_im_saisonaufbau";
  }
  return null;
}

/**
 * Legt den Draft im Spielstand an. Ein laufender Draft (geordnete Phase oder Nachzug) wird zurueckgegeben, ein
 * `fertig`er NIE neu angelegt (sonst zoege ein zweiter Draft ueber fertige Kader). Nur im frischen Saison-1-Aufbau
 * (`ligaDraftAnlegenVerboten`).
 */
export function starteLigaDraft(input: LigaDraftStartEingabe): LigaDraftZustand {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const vorhanden = ctx.save.gameState.seasonState.ligaDraft;
    if (vorhanden && vorhanden.saisonId === ctx.save.gameState.season.id) {
      if (vorhanden.status !== "fertig") return vorhanden;
      throw new LigaDraftFehler("draft_schon_fertig");
    }
    const verboten = ligaDraftAnlegenVerboten(ctx.save.gameState);
    if (verboten) throw new LigaDraftFehler(verboten);
    // Rechen-Merker: die Superstar-Lizenz bewertet je Team den ganzen freien Pool; was nur vom Spieler abhängt, wird einmal gerechnet.
    const draft = mitPreisMerker(() =>
      baueLigaDraftStart({
        gameState: ctx.save.gameState,
        saveId: input.saveId,
        selbstPickendeTeamIds: input.selbstPickendeTeamIds,
        seed: input.seed,
        regeln: input.regeln,
        wahlOffen: input.wahlOffen,
      }),
    );
    setzeDraftImKontext(ctx, draft);
    // Budget-Gespraech (23.11.): wer nicht selbst verhandelt (KI, delegierter Vorstand), hat seine Vereinbarung vor dem ersten Pick.
    ctx.save = { ...ctx.save, gameState: fuehreKiBudgetGespraecheAus(ctx.save.gameState) };
    return draft;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// KI-Picks
// ---------------------------------------------------------------------------------------------------------------

export type LigaDraftKiSchrittErgebnis = {
  /** Gebuchte Eintraege dieses Aufrufs (Picks und Ausstiege). */
  eintraege: LigaDraftZustand["verlauf"];
  draft: LigaDraftZustand;
  /** Warum der Lauf stoppte: ein Mensch ist dran, Pick-Grenze des Aufrufs, Draft vorbei. */
  halt: "mensch_am_zug" | "max_picks" | "draft_vorbei" | "wartet_auf_start";
};

function fertigGrundAusKind(kind: string): LigaDraftFertigGrund {
  if (kind === "stop") return "ki_stop";
  if (kind === "roster_full") return "kader_voll";
  return "nichts_leistbar";
}

/** Kaufversuch fuer `kaufeMitNachruecken`: gekauft (mit Ergebnis) oder gescheitert (mit Grund des Kaufwegs). */
export type LigaDraftKaufVersuch<T> = { ok: true; ergebnis: T } | { ok: false; grund: string | null };

/** Hoechstens so viele gescheiterte Kaufversuche je Zug — danach `kauf_blockiert` (Schutz vor einem Lauf ueber ~3000). */
export const LIGA_DRAFT_KI_MAX_KAUFVERSUCHE = 40;
/** Wie weit die Rangliste der KI nach einem gescheiterten Kauf aufgeweitet wird (Top 3, dann 20, dann 200). */
export const LIGA_DRAFT_KI_TOPN_STUFEN: readonly number[] = [3, 20, 200];

/** Gruende des Kaufwegs, die fuer JEDEN Spieler gelten (Team-Ebene) — dann bringt der naechste Kandidat nichts. */
function istTeamweiterKaufgrund(grund: string | null): boolean {
  return grund === "roster_limit_reached" || grund === "team_not_found" || Boolean(grund?.startsWith("phase_blocked:"));
}

/**
 * KI-KAUF MIT NACHRUECKEN (Review #1619, A4). Vorher gab die KI nach drei gescheiterten Kaeufen (ihren Top 3) auf und
 * stieg mit `kauf_blockiert` aus — auch unter dem Mindestkader, obwohl noch Leistbares frei war. Jetzt:
 *  1. die Rangliste der KI der Reihe nach, gescheiterte Spieler ausgeschlossen, Stufe fuer Stufe aufgeweitet
 *     (`LIGA_DRAFT_KI_TOPN_STUFEN`); ist eine Stufe kuerzer als verlangt, ist die Rangliste erschoepft;
 *  2. unter dem Mindestkader danach die `notfall`-Liste (billigste leistbare freie Spieler) — die KI hoert unter 8 nicht
 *     auf, solange noch etwas Leistbares kaufbar ist;
 *  3. erst dann aufgeben: `erschoepft` (wirklich nichts kaufbar) oder `blockiert` (teamweiter Grund des Kaufwegs bzw.
 *     `LIGA_DRAFT_KI_MAX_KAUFVERSUCHE` erreicht).
 * Rein bis auf die Rueckrufe — `kaufe` macht den echten Kauf, deshalb ohne Spielstand testbar.
 */
export function kaufeMitNachruecken<T>(input: {
  rangliste: (topN: number) => readonly string[];
  notfall: () => readonly string[];
  kaufe: (playerId: string) => LigaDraftKaufVersuch<T>;
  maxVersuche?: number;
  topNStufen?: readonly number[];
}):
  | { ok: true; playerId: string; ergebnis: T; ausNotfall: boolean; fehlgeschlagen: string[] }
  | { ok: false; grund: "erschoepft" | "blockiert"; letzterKaufgrund: string | null; fehlgeschlagen: string[] } {
  const maxVersuche = input.maxVersuche ?? LIGA_DRAFT_KI_MAX_KAUFVERSUCHE;
  const versucht = new Set<string>();
  const fehlgeschlagen: string[] = [];
  let letzterKaufgrund: string | null = null;
  type Schritt = { ok: true; playerId: string; ergebnis: T } | { ok: false; abbruch: boolean } | null;
  const probiere = (playerId: string): Schritt => {
    if (versucht.has(playerId)) return null;
    if (fehlgeschlagen.length >= maxVersuche) return { ok: false, abbruch: true };
    versucht.add(playerId);
    const versuch = input.kaufe(playerId);
    if (versuch.ok) return { ok: true, playerId, ergebnis: versuch.ergebnis };
    fehlgeschlagen.push(playerId);
    letzterKaufgrund = versuch.grund;
    return istTeamweiterKaufgrund(versuch.grund) ? { ok: false, abbruch: true } : null;
  };
  const durchlaufe = (ids: readonly string[], ausNotfall: boolean) => {
    for (const playerId of ids) {
      const schritt = probiere(playerId);
      if (!schritt) continue;
      if (schritt.ok) return { ok: true as const, playerId: schritt.playerId, ergebnis: schritt.ergebnis, ausNotfall, fehlgeschlagen };
      return { ok: false as const, grund: "blockiert" as const, letzterKaufgrund, fehlgeschlagen };
    }
    return null;
  };
  for (const topN of input.topNStufen ?? LIGA_DRAFT_KI_TOPN_STUFEN) {
    const ids = input.rangliste(topN);
    const ergebnis = durchlaufe(ids, false);
    if (ergebnis) return ergebnis;
    if (ids.length < topN) break;
  }
  const notfall = durchlaufe(input.notfall(), true);
  if (notfall) return notfall;
  return { ok: false, grund: "erschoepft", letzterKaufgrund, fehlgeschlagen };
}

/**
 * KADERPLAN: den Grund der Kadergroesse an den Ausstieg im Verlauf haengen (Chris: weniger als Opt nur bewusst und begruendet).
 * `fertigGrund` des Teams bleibt der typisierte Grund; nur der Kurzgrund des Verlaufseintrags bekommt den Zusatz, mit den
 * Notwegen des Protokolls (`kaderplan_notwege:a,b`, z. B. `unter_minimum`) und einem Zusatz des Aufrufers (`kauf_gescheitert:…`).
 */
function mitKaderplanGrund(draft: LigaDraftZustand, kaderplan: LigaDraftKiBewertung["kaderplan"], zusatz?: string): LigaDraftZustand {
  if (!kaderplan || draft.verlauf.length === 0) return draft;
  const verlauf = [...draft.verlauf];
  const letzter = verlauf[verlauf.length - 1]!;
  const gm = kaderplan.optEntscheidung?.grund ? `; ${kaderplan.optEntscheidung.grund}` : "";
  const notwege = kaderplan.notwege.length > 0 ? ` kaderplan_notwege:${kaderplan.notwege.join(",")}` : "";
  const extra = zusatz ? ` ${zusatz}` : "";
  verlauf[verlauf.length - 1] = {
    ...letzter,
    grund: `${letzter.grund ?? ""}; kaderplan:${kaderplan.grund}${notwege}${extra} (${kaderplan.text}${gm})`,
  };
  return { ...draft, verlauf };
}

/** Ein Zug des Vorrechnens: nur im Speicher, nie gespeichert. `false`: ein Mensch ist dran oder die geordnete Phase ist vorbei. */
export function rechneDraftZugImSpeicher(ctx: RunContext, saveId: string, bewerten: DraftBewerten): boolean {
  nurProbe.add(ctx);
  return fuehreAutomatischenZugAus(ctx, saveId, bewerten) != null;
}

/** Ein automatischer Zug (KI-Team oder Mensch mit Auto-Pick) auf dem Laufkontext. */
function fuehreAutomatischenZugAus(ctx: RunContext, saveId: string, bewerten: DraftBewerten = bewerteKiPick): LigaDraftZustand["verlauf"][number] | null {
  const draft = draftAusKontext(ctx);
  const zug = werIstDran(draft);
  if (!zug || !zug.automatisch) return null;
  const team = draft.teams[zug.teamId]!;
  const quelle = team.art === "ki" ? "ki" : "auto";
  const gameState = ctx.save.gameState;
  const jetzt = jetztIso();

  if (kaderGroesse(gameState, zug.teamId) >= rosterMaxFuer(gameState, zug.teamId)) {
    // KADERPLAN: auch der Ausstieg am Kader-Maximum traegt das Protokoll (Grund, Fueller unter Opt als Notweg).
    const kaderplan = istKaderplanAktiv(gameState) ? bewerten({ gameState, saveId, draft, teamId: zug.teamId, topN: 1 }).kaderplan : undefined;
    const naechster = mitKaderplanGrund(
      bucheAusstieg({ draft, gameState, teamId: zug.teamId, grund: "kader_voll", quelle, jetzt }),
      kaderplan,
    );
    setzeDraftImKontext(ctx, naechster);
    return naechster.verlauf[naechster.verlauf.length - 1]!;
  }

  // Die Bewertung liest nur: je Stand einmal rechnen, was sie mehrfach fragt (Schalter, Preise, Gehaltskurve).
  const bewertung = mitPreisMerker(() => bewerten({ gameState, saveId, draft, teamId: zug.teamId, topN: 3 }));
  const top3 = bewertung.top.map((eintrag) => ({ playerId: eintrag.playerId, nutzen: eintrag.nutzen }));
  if (bewertung.kind !== "buy") {
    const naechster = mitKaderplanGrund(
      bucheAusstieg({
        draft,
        gameState,
        teamId: zug.teamId,
        grund: fertigGrundAusKind(bewertung.kind),
        quelle,
        top3,
        jetzt,
      }),
      bewertung.kaderplan,
    );
    setzeDraftImKontext(ctx, naechster);
    return naechster.verlauf[naechster.verlauf.length - 1]!;
  }

  // KI-WAHL (19.11.): die KI waehlt unter ihren Top 3 gewichtet nach dem Bewertungsabstand (`waehleKiPlatz`, deterministisch aus
  // Saat und Pick-Nummer); die Anzeige bleibt nach Bewertung sortiert. Scheitert der Kauf (Rennen, Validierung, Vorstand), rueckt der naechste Kandidat nach — erst
  // aus der Rangliste der KI, unter dem Mindestkader zuletzt der billigste leistbare freie Spieler (`kaufeMitNachruecken`).
  const kasse = gameState.teams.find((eintrag) => eintrag.teamId === zug.teamId)?.cash ?? 0;
  const unterMinimum = kaderGroesse(gameState, zug.teamId) < draft.regeln.minKader;
  const spielerById = new Map(gameState.players.map((spieler) => [spieler.id, spieler]));
  // KADERPLAN (Standard im Saison-1-Draft, docs/design/ki-pick-analyse-18-11.md): kein Notweg „billigster Spieler".
  // Scheitert ein Kauf, geht es in der Rangliste der KI weiter — bis ueber den ganzen Pool —, nie nach Preis sortiert.
  const kaderplan = istKaderplanAktiv(gameState);
  // CLAUDE-DRAFT (Stempel kiDraftClaude, Standard aus): liegt fuer dieses Team eine Antwort im Zwischenspeicher, waehlt Claudes
  // Rangliste (sonst der beste freie der Code-Favoriten). Kein Eintrag, Zeitlimit, Fehler, Deckel: die heutige gewichtete Wahl.
  const claudePick = waehleClaudePick({ gameState, saveId, draft, teamId: zug.teamId });
  const wahlIndex = claudePick
    ? -1
    : waehleKiPlatz(
        bewertung.top.map((eintrag) => eintrag.nutzen),
        `${draft.seed}:${saveId}:ki-wahl:${draft.verlauf.length}:${zug.teamId}`,
      );
  const gewaehlt = claudePick ? claudePick.playerId : wahlIndex > 0 ? bewertung.top[wahlIndex]?.playerId ?? null : null;
  const kauf = kaufeMitNachruecken({
    topNStufen: kaderplan ? [...LIGA_DRAFT_KI_TOPN_STUFEN, Number.MAX_SAFE_INTEGER] : undefined,
    rangliste: (topN) => {
      const roh =
        topN <= bewertung.top.length || bewertung.top.length < 3
          ? bewertung.top.slice(0, topN).map((eintrag) => eintrag.playerId)
          : bewerten({ gameState, saveId, draft, teamId: zug.teamId, topN }).top.map((eintrag) => eintrag.playerId);
      // Der gewaehlte Platz steht vorn, der Rest in Bewertungsreihenfolge (Nachruecken wie bisher).
      return gewaehlt ? [gewaehlt, ...roh.filter((id) => id !== gewaehlt)] : roh;
    },
    notfall: () =>
      unterMinimum && !kaderplan
        ? freieSpieler(gameState)
            .filter((spieler) => preisVon(gameState, spieler) > 0 && preisVon(gameState, spieler) <= kasse)
            .sort((a, b) => preisVon(gameState, a) - preisVon(gameState, b))
            .map((spieler) => spieler.id)
        : [],
    kaufe: (playerId) => {
      const ergebnis = mitPreisMerker(() => executeLocalTransfermarktBuy({
        saveId,
        seasonId: gameState.season.id,
        teamId: zug.teamId,
        playerId,
        transferSource: "ai_roster_fill",
        contractLength: LIGA_DRAFT_VERTRAGSLAUFZEIT,
        draftFestkonditionen: true,
        localRunContext: ctx,
        deferPersist: true,
      }));
      return ergebnis.transferCreated && ergebnis.transferId
        ? { ok: true, ergebnis }
        : { ok: false, grund: ergebnis.blockingReasons[0] ?? null };
    },
  });
  if (kauf.ok) {
    const spieler = spielerById.get(kauf.playerId);
    const kandidat = bewertung.top.find((eintrag) => eintrag.playerId === kauf.playerId);
    const naechster = bucheDraftPick({
      draft: draftAusKontext(ctx),
      gameState: ctx.save.gameState,
      teamId: zug.teamId,
      playerId: kauf.playerId,
      quelle,
      abloese: kauf.ergebnis.purchasePrice ?? kandidat?.marketValue ?? (spieler ? preisVon(gameState, spieler) : null),
      gehalt: kauf.ergebnis.offeredSalary ?? kauf.ergebnis.salary ?? kandidat?.salary ?? null,
      transferId: kauf.ergebnis.transferId!,
      top3,
      grund:
        claudePick && kauf.playerId === claudePick.playerId && !(kauf.playerId === bewertung.bestPlayerId && bewertung.notweg)
          ? `claude_${claudePick.quelle === "claude" ? "platz" : "favorit"}_${claudePick.platz}`
          : kauf.playerId === bewertung.bestPlayerId
          ? bewertung.notweg
            ? `notweg:${bewertung.notweg}`
            : null
          : kauf.ausNotfall
            ? "notkauf_mindestkader"
            : kauf.playerId === gewaehlt
              ? `wahl_platz_${wahlIndex + 1}`
              : "platz_1_nicht_kaufbar",
      jetzt,
    });
    setzeDraftImKontext(ctx, naechster);
    return naechster.verlauf[naechster.verlauf.length - 1]!;
  }
  // Review S4: auch dieser Ausstieg (Kauf gescheitert: 40 Fehlversuche oder ein teamweiter Grund) bekommt das Protokoll, und laut.
  const zusatz = `kauf_gescheitert:${kauf.grund}${kauf.letzterKaufgrund ? `/${kauf.letzterKaufgrund}` : ""}`;
  const naechster = mitKaderplanGrund(
    bucheAusstieg({
      draft,
      gameState,
      teamId: zug.teamId,
      grund: kauf.grund === "erschoepft" ? "nichts_leistbar" : "kauf_blockiert",
      quelle,
      top3,
      jetzt,
    }),
    bewertung.kaderplan,
    zusatz,
  );
  if (bewertung.kaderplan) {
    console.warn(
      `[kaderplan] AUSSTIEG ${zug.teamId} nach gescheitertem Kauf (${zusatz}) bei Kader ${kaderGroesse(gameState, zug.teamId)} ` +
        `(Opt ${bewertung.kaderplan.optTarget}, Notwege ${bewertung.kaderplan.notwege.join(",") || "keine"})`,
    );
  }
  setzeDraftImKontext(ctx, naechster);
  return naechster.verlauf[naechster.verlauf.length - 1]!;
}

/**
 * AUTO-PICK IM NACHZUG (23.12., Generalprobe zu zweit): im Nachzug gibt es keine Reihenfolge und damit keinen Zug, an dem der
 * GM „dran“ waere — der Schalter stand auf „an“ und nichts passierte. Hier fuellt der GM deshalb die fehlenden
 * Pflichtplaetze in einem Zug und schaltet sich danach ab; weiter picken oder „fertig“ melden bleibt beim Menschen.
 * Anders als beim KI-Team endet der Nachzug nie von selbst: findet der GM nichts Kaufbares, bleibt das Team stehen.
 */
function fuelleNachzugAutoPick(ctx: RunContext, saveId: string): void {
  const start = ctx.save.gameState.seasonState.ligaDraft;
  if (!start || start.status !== "nachzug") return;
  const offen = Object.values(start.teams).filter((team) => team.status === "nachzug" && team.autoPick);
  for (const { teamId } of offen) {
    while (fuehreNachzugAutoZug(ctx, saveId, teamId)) {
      // ein Pflichtplatz je Durchlauf
    }
    setzeDraftImKontext(ctx, setzeAutoPick(draftAusKontext(ctx), teamId, false, jetztIso()));
  }
}

/** Ein Pflichtplatz-Kauf des GM im Nachzug. `false`: Mindestkader erreicht oder nichts kaufbar. */
function fuehreNachzugAutoZug(ctx: RunContext, saveId: string, teamId: string): boolean {
  const draft = draftAusKontext(ctx);
  const gameState = ctx.save.gameState;
  const kader = kaderGroesse(gameState, teamId);
  if (kader >= draft.regeln.minKader || kader >= rosterMaxFuer(gameState, teamId)) return false;

  const kasse = gameState.teams.find((eintrag) => eintrag.teamId === teamId)?.cash ?? 0;
  const spielerById = new Map(gameState.players.map((spieler) => [spieler.id, spieler]));
  const frei = freieSpieler(gameState)
    .map((spieler) => ({ id: spieler.id, preis: preisWertFuer(gameState, spieler) }))
    .filter((eintrag) => eintrag.preis > 0)
    .sort((a, b) => a.preis - b.preis);
  const billigster = frei[0]?.preis ?? 0;
  // Dieselbe Pflichtplatz-Reserve wie beim Pick von Hand (`bucheMenschPick`/`pflichtReserve`), aus der einmal sortierten Liste: je
  // Kandidat neu gerechnet (alle freien Preise sortieren) dauerte das Fuellen fast eine Minute.
  const preisJeId = new Map(frei.map((eintrag) => [eintrag.id, eintrag.preis] as const));
  const fehlenNachPick = Math.max(0, draft.regeln.minKader - (kader + 1));
  const guenstigste = frei.slice(0, fehlenNachPick + 1);
  const bezahlbar = (playerId: string) => {
    const preis = preisJeId.get(playerId);
    if (preis == null) return false;
    if (preis <= billigster) return preis <= kasse;
    const reserve = guenstigste
      .filter((eintrag) => eintrag.id !== playerId)
      .slice(0, fehlenNachPick)
      .reduce((summe, eintrag) => summe + eintrag.preis, 0);
    return kasse - preis >= reserve;
  };

  // Eine Bewertung je Kauf: ihre Rangliste traegt die Top 3 (Protokoll) und die Nachruecker.
  const bewertung = bewerteKiPick({ gameState, saveId, draft, teamId, topN: 200 });
  const kauf = kaufeMitNachruecken({
    topNStufen: [200],
    rangliste: () => bewertung.top.map((eintrag) => eintrag.playerId).filter(bezahlbar),
    notfall: () => frei.map((eintrag) => eintrag.id).filter(bezahlbar),
    kaufe: (playerId) => {
      const ergebnis = executeLocalTransfermarktBuy({
        saveId,
        seasonId: gameState.season.id,
        teamId,
        playerId,
        transferSource: "ai_roster_fill",
        contractLength: LIGA_DRAFT_VERTRAGSLAUFZEIT,
        draftFestkonditionen: true,
        localRunContext: ctx,
        deferPersist: true,
      });
      return ergebnis.transferCreated && ergebnis.transferId
        ? { ok: true, ergebnis }
        : { ok: false, grund: ergebnis.blockingReasons[0] ?? null };
    },
  });
  if (!kauf.ok) return false;
  const spieler = spielerById.get(kauf.playerId);
  const naechster = bucheDraftPick({
    draft: draftAusKontext(ctx),
    gameState: ctx.save.gameState,
    teamId,
    playerId: kauf.playerId,
    // `auto` (nicht `nachzug`): die Vertragslaenge hat der GM zu vergeben, der Nachlauf am Draft-Ende tut das.
    quelle: "auto",
    abloese: kauf.ergebnis.purchasePrice ?? (spieler ? preisVon(gameState, spieler) : null),
    gehalt: kauf.ergebnis.offeredSalary ?? kauf.ergebnis.salary ?? null,
    transferId: kauf.ergebnis.transferId!,
    top3: bewertung.top.slice(0, 3).map((eintrag) => ({ playerId: eintrag.playerId, nutzen: eintrag.nutzen })),
    jetzt: jetztIso(),
  });
  setzeDraftImKontext(ctx, naechster);
  return true;
}

/**
 * Den vorgerechneten KI-Block auf den Laufkontext setzen (`draft-lauf-uebernahme.ts`). Leer: nicht übernommen, es wird wie immer gebucht.
 * Die Grenzen des Aufrufs gelten: passt der Block nicht ganz hinein, wird nichts übernommen.
 */
function uebernimmVorgerechnet(
  ctx: RunContext,
  lauf: VorgerechneterLauf,
  grenzen: { maxPicks: number; rundeZuBeginn: number; hinweis: boolean; bisRundenEnde?: boolean; nurRunde?: number; vorZugUnterbrechen?: unknown },
): LigaDraftZustand["verlauf"] {
  const lasse = (grund: string) => {
    lauf.bericht = `0 Züge übernommen (${grund})`;
    return [];
  };
  if (!laufUebernahmeAktiv()) return lasse("schalter_aus");
  const gameState = ctx.save.gameState;
  if (grenzen.hinweis || grenzen.nurRunde != null || grenzen.vorZugUnterbrechen || claudeDraftStatus(gameState) === "an") return lasse("claude_draft");
  if (lauf.zuege > grenzen.maxPicks) return lasse("mehr_als_max_picks");
  const uebernahme = uebernehmeVorgerechnetenLauf(gameState, lauf, jetztIso());
  if (!uebernahme.ok) return lasse(uebernahme.grund);
  if (grenzen.bisRundenEnde && uebernahme.eintraege.some((eintrag) => eintrag.runde !== grenzen.rundeZuBeginn)) return lasse("ueber_das_rundenende");
  ctx.save = { ...ctx.save, gameState: uebernahme.gameState };
  ctx.deferredWrites += lauf.deferredWrites;
  ctx.pendingDerivationPlayerIds = [...new Set([...ctx.pendingDerivationPlayerIds, ...lauf.pendingDerivationPlayerIds])];
  lauf.bericht = `${uebernahme.eintraege.length} Züge übernommen`;
  return [...uebernahme.eintraege];
}

/**
 * Faehrt automatische Zuege, bis ein Mensch ohne Auto-Pick dran ist, `maxPicks` Zuege gemacht sind oder die geordnete
 * Phase vorbei ist. `erwarteteNr` (Laenge des Verlaufs, die der Aufrufer sah) schuetzt vor doppeltem Vorspulen.
 */
export function laufeKiZuege(input: {
  persistence: PersistenceService;
  saveId: string;
  maxPicks?: number;
  erwarteteNr?: number | null;
  /**
   * Hoechstens so lange (ms) rechnen, dann den Happen beenden (mindestens ein Pick). Der Hintergrundlauf setzt es, damit er die
   * Event-Loop nie laenger als etwa einen Pick blockiert — s. `laufeKiImHintergrund`.
   */
  zeitBudgetMs?: number;
  /**
   * CLAUDE-DRAFT: nur Zuege dieser Runde (die Antworten liegen nur fuer sie im Zwischenspeicher); in der naechsten Runde endet der Happen
   * mit `max_picks`, und der Aufrufer rechnet die neue Runde vor.
   */
  nurRunde?: number;
  /** Endet den Happen am Ende der Runde, in der er begann: der Hintergrundlauf speichert so einmal je Runde. */
  bisRundenEnde?: boolean;
  /** CLAUDE-DRAFT: endet den Happen vor dem Zug eines Teams, fuer das erst neu gefragt werden muss (`braucheNeuFrage`). */
  vorZugUnterbrechen?: (gameState: GameState, draft: LigaDraftZustand, teamId: string) => boolean;
}): LigaDraftKiSchrittErgebnis {
  const maxPicks = Math.max(1, Math.floor(input.maxPicks ?? 1));
  const frist = input.zeitBudgetMs != null ? Date.now() + Math.max(0, input.zeitBudgetMs) : null;
  const ergebnis = mitZielwertSpeicher(() => mitVorrechnungsKette(input.saveId, (bewerten, vorgerechnet) => mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    pruefeStand(draftAusKontext(ctx), input.erwarteteNr);
    // CLAUDE-DRAFT: ist der Monatsdeckel erreicht, traegt der Spielstand den Hinweis (Postfach-Meldung fuer die Menschen).
    const hinweis = neuerClaudeDraftHinweis(ctx.save.gameState);
    if (hinweis) {
      ctx.save = { ...ctx.save, gameState: { ...ctx.save.gameState, seasonState: { ...ctx.save.gameState.seasonState, kiDraftClaudeHinweis: hinweis } } };
      ctx.deferredWrites += 1;
    }
    const eintraege: LigaDraftZustand["verlauf"] = [];
    // Startwahl offen: der Draft steht bei Pick 1, bis jeder Mensch gewaehlt hat (19.11.).
    if (wartetAufStartWahl(draftAusKontext(ctx))) return { eintraege, draft: draftAusKontext(ctx), halt: "wartet_auf_start" as const };
    let halt: LigaDraftKiSchrittErgebnis["halt"] = "max_picks";
    const rundeZuBeginn = draftAusKontext(ctx).runde;
    // Vor dem Neubuchen: passt der vorgerechnete Block, tritt er an seine Stelle (bei Schreibkonflikt wird hier neu geprüft).
    if (vorgerechnet) {
      eintraege.push(...uebernimmVorgerechnet(ctx, vorgerechnet, { ...input, maxPicks, rundeZuBeginn, hinweis: hinweis != null }));
      uebernommenIn.set(eintraege, eintraege.length);
    }
    while (eintraege.length < maxPicks && (frist == null || eintraege.length === 0 || Date.now() < frist)) {
      const draft = draftAusKontext(ctx);
      const zug = werIstDran(draft);
      if (!zug) {
        halt = "draft_vorbei";
        break;
      }
      if (!zug.automatisch) {
        halt = "mensch_am_zug";
        break;
      }
      if (input.nurRunde != null && draft.runde !== input.nurRunde) break;
      if (input.bisRundenEnde && draft.runde !== rundeZuBeginn) break;
      if (input.vorZugUnterbrechen?.(ctx.save.gameState, draft, zug.teamId)) break;
      const eintrag = fuehreAutomatischenZugAus(ctx, input.saveId, bewerten);
      if (!eintrag) break;
      eintraege.push(eintrag);
    }
    const ende = draftAusKontext(ctx);
    if (halt === "max_picks") {
      const zug = werIstDran(ende);
      if (!zug) halt = "draft_vorbei";
      else if (!zug.automatisch) halt = "mensch_am_zug";
    }
    return { eintraege, draft: ende, halt };
  })));
  verbraucheVorgerechnetenLauf(input.saveId);
  if (uebernommenIn.has(ergebnis.eintraege)) draftVorrechnungStand.uebernommen += uebernommenIn.get(ergebnis.eintraege)!;
  return ergebnis;
}

/** Wie viele der Einträge eines Aufrufs übernommen waren: gezählt erst, wenn geschrieben ist. */
const uebernommenIn = new WeakMap<LigaDraftZustand["verlauf"], number>();

/**
 * KI-Zuege MIT dem Claude-Draft (Stempel `kiDraftClaude`): rechnet vor jedem Happen die laufende Runde vor (alle KI-Teams gleichzeitig,
 * hoechstens so lange wie ein Zeitlimit), faehrt dann Zuege nur bis zum Ende dieser Runde (oder bis ein Team neu gefragt werden muss)
 * und rechnet, sobald ein Mensch dran ist, die restliche Runde im Hintergrund vor, waehrend er ueberlegt. Ist der Claude-Draft aus,
 * ohne Schluessel oder der Deckel erreicht, ist das genau `laufeKiZuege` (kein Warten, kein Netz).
 */
export async function laufeKiZuegeMitClaude(input: Parameters<typeof laufeKiZuege>[0]): Promise<LigaDraftKiSchrittErgebnis> {
  // Ohne Schluessel in der Server-Umgebung ist alles beim Alten: kein Laden, kein Warten (Standard der Cloud und der Tests).
  if (!(process.env.ANTHROPIC_API_KEY ?? "").trim()) return laufeKiZuege(input);
  const vorher = ladeSave(input.persistence, input.saveId).gameState;
  if (claudeDraftStatus(vorher) !== "an" || !vorher.seasonState.ligaDraft || claudeDraftErstellerGesperrt(input.persistence, input.saveId)) return laufeKiZuege(input);
  const vorrechnen = await bereiteClaudeVor({ persistence: input.persistence, saveId: input.saveId, gameState: vorher });
  const ergebnis = laufeKiZuege({
    ...input,
    nurRunde: vorrechnen.status === "an" ? vorher.seasonState.ligaDraft.runde : undefined,
    vorZugUnterbrechen: (gameState, draft, teamId) => braucheNeuFrage({ gameState, saveId: input.saveId, draft, teamId }),
  });
  if (ergebnis.halt === "mensch_am_zug") bereiteClaudeImHintergrundVor({ persistence: input.persistence, saveId: input.saveId });
  return ergebnis;
}

// ---------------------------------------------------------------------------------------------------------------
// Mensch
// ---------------------------------------------------------------------------------------------------------------

/** Was ein Mensch fuer diesen Pick hoechstens ausgeben darf: Kasse minus Reserve fuer die noch fehlenden Pflichtplaetze. */
export function pflichtReserve(gameState: GameState, teamId: string, minKader: number, ohnePlayerId?: string | null, abgesagt?: ReadonlySet<string>): number {
  const fehlenNachPick = Math.max(0, minKader - (kaderGroesse(gameState, teamId) + 1));
  if (fehlenNachPick === 0) return 0;
  const preise = freieSpieler(gameState)
    .filter((spieler) => spieler.id !== ohnePlayerId && !abgesagt?.has(spieler.id))
    .map((spieler) => preisWertFuer(gameState, spieler))
    .filter((preis) => preis > 0)
    .sort((a, b) => a - b);
  return preise.slice(0, fehlenNachPick).reduce((summe, preis) => summe + preis, 0);
}

function pruefeMenschTeam(draft: LigaDraftZustand, teamId: string): LigaDraftTeamZustand {
  const team = draft.teams[teamId];
  if (!team) throw new LigaDraftFehler("team_nicht_im_draft", 404);
  if (team.art !== "mensch") throw new LigaDraftFehler("team_ist_ki", 403);
  return team;
}

export type LigaDraftMenschPickErgebnis = {
  draft: LigaDraftZustand;
  transferId: string;
  abloese: number | null;
  gehalt: number | null;
  /** Gebuchte Vertragslänge in Saisons. */
  laufzeit: number;
  /** Das Kaufergebnis (ohne Spielstand), damit die Markt-Route dem Verhandlungstisch dieselbe Antwort geben kann. */
  kauf: Omit<TransfermarktBuyExecuteResult, "gameStateAfter">;
};

/**
 * Preisauskunft vor dem Pick: unter dem Marktwert-Nebel sieht ein Mensch die Ablöse nur als Spanne. Bevor er verbindlich pickt, nennt ihm
 * der Verkäufer den genauen Preis und die Kasse danach; die Auskunft bleibt für dieses Team sichtbar. Nur wer gerade picken darf, fragt.
 */
export function frageDraftPreis(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  playerId: string;
}): { preis: number; kasseDanach: number } {
  // Die Auskunft ist der letzte Schritt vor dem Pick und ändert nichts, was die KI liest: das Vorgerechnete bleibt gültig.
  return mitVorrechnungsKette(input.saveId, () => mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    if (wartetAufStartWahl(draft)) throw new LigaDraftFehler("draft_wartet_auf_start");
    const team = pruefeMenschTeam(draft, input.teamId);
    const gameState = ctx.save.gameState;
    pruefeDarfPicken(draft, team, input.teamId);
    const spieler = gameState.players.find((eintrag) => eintrag.id === input.playerId);
    if (!spieler) throw new LigaDraftFehler("spieler_unbekannt", 404);
    if (gameState.rosters.some((eintrag) => eintrag.playerId === input.playerId)) throw new LigaDraftFehler("spieler_vergeben");
    const preis = preisWertFuer(gameState, spieler);
    const kasse = gameState.teams.find((eintrag) => eintrag.teamId === input.teamId)?.cash ?? 0;
    const bekannt = team.preisAuskunft ?? [];
    if (!bekannt.includes(input.playerId)) {
      setzeDraftImKontext(ctx, { ...draft, teams: { ...draft.teams, [input.teamId]: { ...team, preisAuskunft: [...bekannt, input.playerId] } } });
    }
    return { preis: Math.round(preis * 100) / 100, kasseDanach: Math.round((kasse - preis) * 100) / 100 };
  }), true);
}

/**
 * Die Vertragslängen mit ihrem Preis für diesen Spieler (Regel `draftLaufzeit`), `null` ohne die Regel. Liest nur, schreibt nichts.
 */
export function frageDraftLaufzeit(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  playerId: string;
}): DraftLaufzeitAngebot | null {
  const gameState = ladeSave(input.persistence, input.saveId).gameState;
  const draft = gameState.seasonState.ligaDraft;
  if (!draft) throw new LigaDraftFehler("liga_draft_fehlt", 404);
  pruefeMenschTeam(draft, input.teamId);
  const spieler = gameState.players.find((eintrag) => eintrag.id === input.playerId);
  if (!spieler) throw new LigaDraftFehler("spieler_unbekannt", 404);
  return draftLaufzeitAngebot(gameState, input.teamId, spieler);
}

/** Am eigenen Platz (geordnete Phase, ohne Auto-Pick) oder im Nachzug. */
function pruefeDarfPicken(draft: LigaDraftZustand, team: LigaDraftTeamZustand, teamId: string): void {
  if (team.status === "nachzug") {
    if (draft.status !== "nachzug") throw new LigaDraftFehler("nachzug_erst_nach_dem_draft");
    return;
  }
  const zug = werIstDran(draft);
  if (!zug || zug.teamId !== teamId) throw new LigaDraftFehler("nicht_am_zug");
  if (team.autoPick) throw new LigaDraftFehler("auto_pick_ist_an");
}

/**
 * DRAFT_VERHANDLUNG (24.12.): darf dieses Menschen-Team im laufenden Draft verhandeln, und was stuende dem Pick dieses Spielers im Weg?
 * `null` = die Regel gilt hier nicht (dann bleibt die Kauf-Route beim bisherigen Weg).
 */
export function draftVerhandlungsLage(gameState: GameState, teamId: string, playerId: string, extraHandgeld = 0): { darfPicken: boolean; sperren: string[] } | null {
  if (!draftVerhandlungAktivFuer(gameState)) return null;
  const draft = ligaDraftDieserSaison(gameState);
  if (!draft || draft.status === "fertig") return null;
  const team = draft.teams[teamId];
  if (!team || team.art !== "mensch") return null;
  const zug = werIstDran(draft);
  const darfPicken = !wartetAufStartWahl(draft) && (team.status === "nachzug" ? draft.status === "nachzug" : zug?.teamId === teamId && !team.autoPick);
  const sperren: string[] = darfPicken ? [] : ["nicht_am_zug"];
  const abgesagt = draftAbgesagteSpieler(draft, teamId);
  if (abgesagt.has(playerId)) sperren.push("spieler_abgesagt");
  const spieler = gameState.players.find((eintrag) => eintrag.id === playerId);
  if (spieler && reserveFuerPflichtplaetzeVerletzt(gameState, draft, teamId, spieler, abgesagt, extraHandgeld)) sperren.push("reserve_fuer_pflichtplaetze");
  return { darfPicken, sperren };
}

/**
 * Pflichtplaetze: nach dem Pick muss die Kasse die billigsten Spieler fuer die noch fehlenden Pflichtplaetze tragen. Unter dem Minimum
 * bleibt der billigste freie Spieler immer pickbar (Mockup, Abschnitt 3). Wer abgesagt hat, zaehlt nicht als billigste Moeglichkeit.
 * Freiwilliges Extra-Handgeld darf die Reserve nie anbrechen, auch nicht beim billigsten Spieler.
 */
export function reserveFuerPflichtplaetzeVerletzt(gameState: GameState, draft: LigaDraftZustand, teamId: string, spieler: GameState["players"][number], abgesagt: ReadonlySet<string>, extraHandgeld = 0): boolean {
  const preis = preisWertFuer(gameState, spieler);
  const kasse = gameState.teams.find((eintrag) => eintrag.teamId === teamId)?.cash ?? 0;
  const reserve = pflichtReserve(gameState, teamId, draft.regeln.minKader, spieler.id, abgesagt);
  const billigster = Math.min(...freieSpieler(gameState).filter((eintrag) => !abgesagt.has(eintrag.id)).map((eintrag) => preisWertFuer(gameState, eintrag)));
  return kasse - preis - extraHandgeld < reserve && (preis > billigster || extraHandgeld > 0);
}

/** Mensch-Pick: am eigenen Platz (geordnete Phase) oder im Nachzug. Kauf ueber den Produktionsweg der Kauf-Route. */
export function bucheMenschPick(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  playerId: string;
  erwarteteNr?: number | null;
  idempotencyKey?: string;
  /** DRAFT_LAUFZEIT: gewählte Vertragslänge 1 bis 5; ohne Angabe die Wunschlänge des Spielers. Ohne die Regel immer 1. */
  contractLength?: number | null;
  /** DRAFT_VERHANDLUNG: die am Tisch vereinbarten Konditionen; ohne Angabe der Pick zu Festkonditionen. */
  verhandelt?: {
    contractShape?: ContractShape;
    offeredSalary?: number;
    marketingKlausel?: -1 | 0 | 1 | null;
    handgeldAufschlag?: number;
    /** VERTRAGS_PUNKTE: Rolle, Ausstiegsklausel, Einsatzprämie; `null` = seine Forderung, `undefined` = ohne. */
    vertragsPunkte?: VertragsPunkteWahl | null;
  } | null;
  /** Kurzgrund im Verlauf, z. B. `wunschliste` (Pick des Drafts am Stück). */
  grund?: string | null;
  /** Nur das Vorrechnen: auf diesem Kontext rechnen, nichts speichern. */
  kontext?: RunContext;
}): LigaDraftMenschPickErgebnis {
  if (input.kontext) nurProbe.add(input.kontext);
  // Genau der angenommene Pick: das Vorrechnen darf weiterlaufen, bis der KI-Lauf beginnt.
  const wieVorgerechnet = (auftrag: DraftAuftrag, pick: LigaDraftMenschPickErgebnis) =>
    auftrag.teamId === input.teamId && auftrag.playerId === input.playerId && auftrag.ergebnis === draftKaufSchluessel(pick.kauf);
  return aufStand(input, (ctx) => {
    const draft = draftAusKontext(ctx);
    pruefeStand(draft, input.erwarteteNr);
    if (wartetAufStartWahl(draft)) throw new LigaDraftFehler("draft_wartet_auf_start");
    const team = pruefeMenschTeam(draft, input.teamId);
    const gameState = ctx.save.gameState;
    const imNachzug = team.status === "nachzug";
    pruefeDarfPicken(draft, team, input.teamId);
    if (kaderGroesse(gameState, input.teamId) >= rosterMaxFuer(gameState, input.teamId)) {
      throw new LigaDraftFehler("kader_voll");
    }
    const phase = evaluateGamePhaseAction(gameState, "buy_players");
    if (!phase.allowed) throw new LigaDraftFehler(phase.reason ?? "phase_gesperrt");
    const spieler = gameState.players.find((eintrag) => eintrag.id === input.playerId);
    if (!spieler) throw new LigaDraftFehler("spieler_unbekannt", 404);
    if (gameState.rosters.some((eintrag) => eintrag.playerId === input.playerId)) {
      throw new LigaDraftFehler("spieler_vergeben");
    }
    const mitVerhandlung = draftVerhandlungAktivFuer(gameState);
    const abgesagt = mitVerhandlung ? draftAbgesagteSpieler(draft, input.teamId) : new Set<string>();
    if (abgesagt.has(input.playerId)) throw new LigaDraftFehler("spieler_abgesagt");
    const preis = preisWertFuer(gameState, spieler);
    const verhandelt = mitVerhandlung ? (input.verhandelt ?? null) : null;
    if (reserveFuerPflichtplaetzeVerletzt(gameState, draft, input.teamId, spieler, abgesagt, verhandelt?.handgeldAufschlag ?? 0)) throw new LigaDraftFehler("reserve_fuer_pflichtplaetze");

    const kauf = executeLocalTransfermarktBuy({
      saveId: input.saveId,
      seasonId: gameState.season.id,
      teamId: input.teamId,
      playerId: input.playerId,
      transferSource: "manual_transfermarkt_buy",
      idempotencyKey: input.idempotencyKey,
      // Im Draft wird nicht gefeilscht: jeder Pick ist ein Vertrag zu Festkonditionen. Seit DRAFT_LAUFZEIT (23.12.) wählt der Mensch die
      // Länge (Standard: Wunsch des Spielers), ohne die Regel bleibt es bei 1 Saison (Chris 21.11.).
      ...(draftLaufzeitAktivFuer(gameState)
        ? {
            contractLength: gueltigeDraftLaufzeit(input.contractLength) ?? draftLaufzeitStandard(gameState, input.teamId, spieler),
            draftLaufzeitPreis: true,
          }
        : { contractLength: LIGA_DRAFT_VERTRAGSLAUFZEIT }),
      // DRAFT_VERHANDLUNG (24.12.): dieselben Eingaben wie die Vorschau am Tisch, gezeigt = gebucht.
      ...(verhandelt
        ? { draftVerhandlung: true, contractShape: verhandelt.contractShape, offeredSalary: verhandelt.offeredSalary, marketingKlausel: verhandelt.marketingKlausel, handgeldAufschlag: verhandelt.handgeldAufschlag, vertragsPunkte: verhandelt.vertragsPunkte }
        : {}),
      draftFestkonditionen: true,
      localRunContext: ctx,
      deferPersist: true,
    });
    if (!kauf.transferCreated || !kauf.transferId) {
      throw new LigaDraftFehler(kauf.blockingReasons[0] ?? "kauf_nicht_moeglich");
    }
    const { gameStateAfter: _ohneStand, ...kaufOhneStand } = kauf;
    // VERTRAGS_PUNKTE (24.12.): Rollenversprechen, Ausstiegsklausel und Einsatzprämie zum gebuchten Vertrag, im selben Schreibvorgang.
    if (kauf.vertragsPunkte) {
      ctx.save = {
        ...ctx.save,
        gameState: wendeVertragsPunkteAn(ctx.save.gameState, {
          playerId: input.playerId,
          teamId: input.teamId,
          ansicht: kauf.vertragsPunkte,
          gehalt: kauf.gehaltMitKlausel ?? kauf.offeredSalary ?? kauf.salary ?? 0,
          bisSaisonNr: draftKlauselBis(gameState, kauf.contractLength),
          praemieId: `praemie:draft-${gameState.season.id}-${input.teamId}-${input.playerId}`,
        }),
      };
    }
    const naechster = bucheDraftPick({
      draft,
      gameState: ctx.save.gameState,
      teamId: input.teamId,
      playerId: input.playerId,
      quelle: imNachzug ? "nachzug" : "mensch",
      abloese: kauf.purchasePrice ?? preis,
      gehalt: kauf.offeredSalary ?? kauf.salary ?? null,
      transferId: kauf.transferId,
      top3: null,
      grund: input.grund ?? null,
      jetzt: jetztIso(),
    });
    setzeDraftImKontext(ctx, naechster);
    return {
      draft: naechster,
      transferId: kauf.transferId,
      abloese: kauf.purchasePrice ?? preis,
      gehalt: kauf.offeredSalary ?? kauf.salary ?? null,
      laufzeit: kauf.contractLength,
      kauf: kaufOhneStand,
    };
  }, wieVorgerechnet);
}

/** Der Zug eines Menschen: auf dem Spielstand (und in der Kette des Vorrechnens) oder auf dem Kontext des Vorrechnens. */
function aufStand<T>(
  input: { persistence: PersistenceService; saveId: string; kontext?: RunContext },
  arbeit: (ctx: RunContext) => T,
  weiterrechnen?: (auftrag: DraftAuftrag, ergebnis: T) => boolean,
): T {
  if (input.kontext) return arbeit(input.kontext);
  return mitVorrechnungsKette(input.saveId, () => mitFrischemStand(input.persistence, input.saveId, arbeit), weiterrechnen);
}

/**
 * Auslassen am eigenen Zug. Je Pick erlaubt, aber nicht bis unter den Mindestkader (Review #1619, A5): die restlichen
 * Runden muessen noch fuer die fehlenden Pflichtplaetze reichen (`darfAuslassen`), ausser es ist nichts mehr leistbar.
 * Mit Auto-Pick an pickt der GM — Auslassen ist dann nicht moeglich.
 */
export function bucheMenschAuslassen(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  erwarteteNr?: number | null;
}): LigaDraftZustand {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    pruefeStand(draft, input.erwarteteNr);
    const team = pruefeMenschTeam(draft, input.teamId);
    if (wartetAufStartWahl(draft)) throw new LigaDraftFehler("draft_wartet_auf_start");
    const zug = werIstDran(draft);
    if (!zug || zug.teamId !== input.teamId) throw new LigaDraftFehler("nicht_am_zug");
    if (team.autoPick) throw new LigaDraftFehler("auto_pick_ist_an");
    const gameState = ctx.save.gameState;
    const leer = nichtsLeistbar(gameState, input.teamId, draftAbgesagteSpieler(draft, input.teamId));
    if (!darfAuslassen(draft, kaderGroesse(gameState, input.teamId), leer)) {
      throw new LigaDraftFehler("auslassen_unter_mindestkader");
    }
    const naechster = bucheAuslassen({ draft, gameState, teamId: input.teamId, nichtsLeistbar: leer, jetzt: jetztIso() });
    setzeDraftImKontext(ctx, naechster);
    return naechster;
  });
}

/**
 * „Ich bin fertig“: jederzeit (auch ausserhalb des eigenen Zugs) und im Nachzug — aber erst ab dem Mindestkader, oder
 * wenn nichts mehr leistbar ist (dann mit Grund `nichts_leistbar`). Kein Draft-Ende mit 0 Spielern (Review #1619, A5).
 */
export function bucheMenschFertig(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  erwarteteNr?: number | null;
}): LigaDraftZustand {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    pruefeStand(draft, input.erwarteteNr);
    const team = pruefeMenschTeam(draft, input.teamId);
    if (team.status === "fertig") return draft;
    const gameState = ctx.save.gameState;
    const unterMinimum = kaderGroesse(gameState, input.teamId) < draft.regeln.minKader;
    if (unterMinimum && !nichtsLeistbar(gameState, input.teamId, draftAbgesagteSpieler(draft, input.teamId))) {
      throw new LigaDraftFehler("kader_unter_minimum");
    }
    const naechster = bucheAusstieg({
      draft,
      gameState,
      teamId: input.teamId,
      grund: unterMinimum ? "nichts_leistbar" : "mensch_fertig",
      quelle: team.status === "nachzug" ? "nachzug" : "mensch",
      jetzt: jetztIso(),
    });
    setzeDraftImKontext(ctx, naechster);
    return naechster;
  });
}

/** Ueberspringen: A = Nachzug (KI pickt ohne mich fertig), B = eigener GM pickt mit (Auto-Pick an). */
export function bucheMenschUeberspringen(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  variante: "A" | "B";
  erwarteteNr?: number | null;
}): LigaDraftZustand {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    pruefeStand(draft, input.erwarteteNr);
    const team = pruefeMenschTeam(draft, input.teamId);
    if (draft.status !== "laeuft") throw new LigaDraftFehler("draft_laeuft_nicht");
    if (team.status !== "aktiv") throw new LigaDraftFehler("team_nicht_aktiv");
    const naechster = bucheUeberspringen({
      draft,
      gameState: ctx.save.gameState,
      teamId: input.teamId,
      variante: input.variante,
      jetzt: jetztIso(),
    });
    setzeDraftImKontext(ctx, naechster);
    return naechster;
  });
}

/**
 * STARTWAHL (19.11.): „Draft spielen“ (`spielen`) oder „Selbst kaufen“ (`selbst` = Ueberspringen Variante A, dieselbe
 * Buchung wie der Dialog: das Team geht in den Nachzug, die KI pickt ohne es fertig, danach kauft der Mensch aus dem
 * Rest). Je Sitz; solange ein Mensch noch `offen` hat, faehrt niemand einen Pick (`wartetAufStartWahl`).
 */
export function setzeMenschStartWahl(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  wahl: "spielen" | "selbst";
}): LigaDraftZustand {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    const team = pruefeMenschTeam(draft, input.teamId);
    if (team.startWahl !== "offen") return draft;
    if (draft.status !== "laeuft") throw new LigaDraftFehler("draft_laeuft_nicht");
    // Die Wahl gilt für alle eigenen Teams mit offener Wahl (30.12.): sonst wartete der Draft auf die übrigen Klubs desselben
    // Menschen, und die Seite bot keinen Weg dorthin („Warten auf Mitspieler“, gemessen mit drei Klubs).
    const eigene = Object.values(draft.teams).filter(
      (t) => t.teamId === input.teamId || (team.ownerId != null && t.art === "mensch" && t.ownerId === team.ownerId && t.startWahl === "offen"),
    );
    let naechster: LigaDraftZustand = {
      ...draft,
      teams: { ...draft.teams, ...Object.fromEntries(eigene.map((t) => [t.teamId, { ...t, startWahl: input.wahl }])) },
      aktualisiertAm: jetztIso(),
    };
    if (input.wahl === "selbst") {
      for (const t of eigene) {
        if (t.status !== "aktiv") continue;
        naechster = bucheUeberspringen({ draft: naechster, gameState: ctx.save.gameState, teamId: t.teamId, variante: "A", jetzt: jetztIso() });
      }
    }
    setzeDraftImKontext(ctx, naechster);
    return naechster;
  });
}

/** Spielt noch irgendein Mensch den geordneten Draft mit (aktiv, ohne Auto-Pick)? Sonst muss die KI selbst durchlaufen. */
export function spieltNochEinMensch(draft: LigaDraftZustand): boolean {
  return Object.values(draft.teams).some((team) => team.art === "mensch" && team.status === "aktiv" && !team.autoPick);
}

/**
 * WUNSCHLISTE IM DRAFT, schmal (19.11.): der Stern schreibt NICHT den ganzen Client-Stand. Der Client haelt waehrend des Drafts
 * einen Stand, den der Server mit jedem Pick ueberholt; sein Auto-Save lief deshalb in „Save-Konflikt erkannt“. Hier laeuft die
 * Aenderung wie jede andere Draft-Aktion: frisch lesen, nur die Wunschliste aendern, einmal schreiben.
 */
export function setzeDraftWunschliste(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  playerId: string;
  an: boolean;
  /** Anzeigewerte des Spielers aus dem Brett (Feed); fehlt er, nimmt der Dienst die Spielerdaten des Spielstands. */
  eintrag?: Partial<Pick<TransferWishlistEntry, "playerName" | "className" | "race" | "marketValue" | "salary" | "bracket" | "pow" | "spe" | "men" | "soc">> | null;
}): number {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const gameState = ctx.save.gameState;
    const anzahl = (stand: GameState) => (stand.seasonState.transferWishlist ?? []).filter((e) => e.teamId === input.teamId && !e.ki).length;
    const sicht = { teamId: input.teamId };
    const schonDrin = (gameState.seasonState.transferWishlist ?? []).some((e) => e.playerId === input.playerId && e.teamId === input.teamId);
    // Nichts zu tun: schon so auf der Wunschliste bzw. nirgends vorgemerkt.
    if (input.an ? schonDrin : !istFavorit(gameState, sicht, input.playerId)) return anzahl(gameState);
    if (input.an && !gameState.players.some((p) => p.id === input.playerId)) throw new LigaDraftFehler("spieler_unbekannt", 404);
    // EIN STERN, EINE LISTE (23.12.): Brett, Markt, Scout-Mappe und Profil schreiben ueber dieselbe Stelle.
    const naechster = setzeFavorit({ ...sicht, gameState, playerId: input.playerId, an: input.an, saveId: input.saveId, eintrag: input.eintrag });
    ctx.save = { ...ctx.save, gameState: naechster };
    ctx.deferredWrites += 1;
    return anzahl(naechster);
  });
}

/**
 * Schreibt nur Felder des eigenen Teams in den Draft-Zustand. Bewusst nicht `setzeDraftImKontext`: die Merkliste ändert nichts am
 * Draft selbst und darf auf einem fertigen Draft nicht noch einmal den Abschluss (Verträge, Welt, KI-Gebäude) auslösen.
 */
function setzeDraftTeamFelder(ctx: RunContext, teamId: string, felder: Partial<Pick<LigaDraftTeamZustand, "wunschReihenfolge" | "wunschLauf" | "autoPick">>): void {
  const draft = draftAusKontext(ctx);
  const naechster: LigaDraftZustand = { ...draft, teams: { ...draft.teams, [teamId]: { ...draft.teams[teamId]!, ...felder } } };
  ctx.save = { ...ctx.save, gameState: { ...ctx.save.gameState, seasonState: { ...ctx.save.gameState.seasonState, ligaDraft: naechster } } };
  ctx.deferredWrites += 1;
}

export function setzeWunschReihenfolge(input: { persistence: PersistenceService; saveId: string; teamId: string; reihenfolge: readonly string[] }): void {
  mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    pruefeMenschTeam(draftAusKontext(ctx), input.teamId);
    setzeDraftTeamFelder(ctx, input.teamId, { wunschReihenfolge: [...new Set(input.reihenfolge)].slice(0, 500) });
  });
}

/** „Draft am Stück mit Merkliste“ einschalten. Schaltet Auto-Pick aus: an diesem Platz nimmt jetzt die Merkliste. */
export function starteWunschLaufZustand(input: { persistence: PersistenceService; saveId: string; teamId: string }): void {
  mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    const team = pruefeMenschTeam(draft, input.teamId);
    if (draft.status !== "laeuft") throw new LigaDraftFehler("draft_laeuft_nicht");
    if (wartetAufStartWahl(draft)) throw new LigaDraftFehler("draft_wartet_auf_start");
    if (team.status !== "aktiv") throw new LigaDraftFehler("team_nicht_aktiv");
    const wunschLauf: LigaDraftWunschLauf = { an: true, ab: draft.verlauf.length, bis: null, halt: null, uebersprungen: [] };
    setzeDraftTeamFelder(ctx, input.teamId, { wunschLauf, autoPick: false });
  });
}

export function beendeWunschLauf(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  halt: LigaDraftWunschHalt;
  uebersprungen?: LigaDraftWunschLauf["uebersprungen"];
}): void {
  mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    const lauf = pruefeMenschTeam(draft, input.teamId).wunschLauf;
    if (!lauf?.an) return;
    setzeDraftTeamFelder(ctx, input.teamId, {
      wunschLauf: { ...lauf, an: false, halt: input.halt, bis: draft.verlauf.length, uebersprungen: input.uebersprungen ?? [] },
    });
  });
}

export function setzeMenschAutoPick(input: {
  persistence: PersistenceService;
  saveId: string;
  teamId: string;
  an: boolean;
  erwarteteNr?: number | null;
}): LigaDraftZustand {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    pruefeStand(draft, input.erwarteteNr);
    pruefeMenschTeam(draft, input.teamId);
    if (draft.status === "fertig") throw new LigaDraftFehler("draft_laeuft_nicht");
    const naechster = setzeAutoPick(draft, input.teamId, input.an, jetztIso());
    setzeDraftImKontext(ctx, naechster);
    fuelleNachzugAutoPick(ctx, input.saveId);
    return draftAusKontext(ctx);
  });
}

/**
 * Gastgeber bricht den Draft ab (Review #1619, A2). STANDUNABHAENGIG (21.11., Chris: „der Draft laesst sich egal auf welchem
 * Weg nicht abbrechen“): waehrend die KI im Hintergrund pickt, ist der Stand, den die Seite sah, beim Eintreffen des Klicks
 * schon ueberholt — mit `erwarteteNr` scheiterte der Abbruch still (die Seite verschluckt Stand-Konflikte). Der Abbruch haengt
 * nicht am Platz im Draft; die Route reicht `erwarteteNr` deshalb nicht mehr durch. Draft `fertig` (alle offenen Teams `abgebrochen`), damit
 * `leagueSetupStatus: "ready"` mit den Warnungen fuer Teams unter 8 und die Marktsperre aufgehoben. Ein laufender
 * Hintergrundlauf haelt beim naechsten Happen von selbst an (kein Zug mehr offen).
 */
export function brecheLigaDraftAb(input: {
  persistence: PersistenceService;
  saveId: string;
  erwarteteNr?: number | null;
}): LigaDraftZustand {
  return mitFrischemStand(input.persistence, input.saveId, (ctx) => {
    const draft = draftAusKontext(ctx);
    pruefeStand(draft, input.erwarteteNr);
    // Ein laufender Hintergrundlauf haelt nach seinem Happen an (kein Zug mehr offen); dieses Zeichen beendet ihn zusaetzlich,
    // falls ein Mensch vor dem Abbruch noch im Nachzug war.
    if (laufendeHintergrundLaeufe.has(input.saveId)) hintergrundAbbruch.add(input.saveId);
    if (draft.status === "fertig") return draft;
    const naechster = bricheLigaDraftAb(draft, jetztIso());
    setzeDraftImKontext(ctx, naechster);
    return naechster;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Hintergrundlauf (Ueberspringen A/B, reine KI-Liga)
// ---------------------------------------------------------------------------------------------------------------

const laufendeHintergrundLaeufe = new Set<string>();
/** Angeforderte Abbrueche laufender Hintergrundlaeufe (s. `meldeHintergrundArbeit`). */
const hintergrundAbbruch = new Set<string>();

/**
 * SPEICHERN JE RUNDE (Chris 22.12.: „nicht mehr nach jedem Draft speichern, sondern jede Runde“). Ein Happen des
 * Hintergrundlaufs ist eine Draft-Runde mit EINEM Schreiben des Spielstands. Er endet frueher, sobald ein Mensch dran ist oder
 * der Draft vorbei ist; Picks von Menschen werden wie bisher sofort gespeichert. Geht der Server mitten in der Runde aus, fehlen
 * nur die KI-Picks dieser Runde, und sie werden aus demselben Startwert gleich noch einmal gerechnet. Ein halb gespeicherter
 * Stand entsteht nicht (ein Schreibvorgang je Happen), und alle Mitspieler lesen denselben gespeicherten Stand.
 *
 * Dieses Zeitbudget ist nur die Sicherung: dauert eine Runde auf einer langsamen Maschine laenger, wird mitten in ihr gespeichert,
 * statt die Event-Loop noch laenger zu halten (lib/hintergrund/hintergrund-arbeit.ts).
 */
export const LIGA_DRAFT_HAPPEN_BUDGET_MS = 3000;
/**
 * „Vor zu meinem Pick“ und „Selbst kaufen“ (19.11./21.11., Chris: „die KI soll wirklich im Schnelldurchlauf sein … nur rechnen,
 * nichts anzeigen“): ALLE KI-Picks bis zum naechsten Menschen laufen in EINEM Happen mit EINEM Schreiben des Spielstands.
 * Gemessen (docs/design/draft-tempo-abbruch-21-11.md) kostet ein KI-Pick ~40 ms Rechnen, das Schreiben des ganzen Spielstands
 * aber ~0,6 s; je Pick geschrieben waren es 31 Schreibvorgaenge. Die Event-Loop steht dabei einmal ~2 s (31 Picks) — danach
 * ist der Spielstand fertig, und die Seite zeigt ihn. `LIGA_DRAFT_VOR_HAPPEN_BUDGET_MS` ist nur die Sicherung: eine sehr langsame
 * Maschine oder eine grosse Liga teilt den Lauf nach dieser Zeit in einen zweiten Happen, statt die Event-Loop minutenlang zu
 * halten. Nur fuer den ausdruecklich angeforderten Vorlauf; der Standard-Hintergrundlauf speichert je Runde.
 */
export const LIGA_DRAFT_VOR_HAPPEN_BUDGET_MS = 8000;
export const LIGA_DRAFT_VOR_JE_HAPPEN = 1000;
/**
 * SEITE BLEIBT ANSPRECHBAR (24.12., „Selbst kaufen“: die KI kauft rund 600 Spieler, mehrere Minuten). Spielt kein Mensch mehr mit,
 * laeuft der Rest in kurzen Happen mit einer echten Pause dazwischen. Vorher lag zwischen zwei 8-s-Happen nur ein `setImmediate`:
 * eine Anfrage braucht mehrere Durchlaeufe der Event-Loop und hing deshalb bis zu viereinhalb Minuten.
 */
export const LIGA_DRAFT_REST_HAPPEN_BUDGET_MS = 4000;
/** Pause nach jedem Happen: in ihr werden wartende Anfragen ganz abgearbeitet. */
export const LIGA_DRAFT_HAPPEN_PAUSE_MS = 200;

/** Stand eines laufenden Hintergrundlaufs, nur im Speicher: die Abfrage dazu liest den Spielstand nicht. */
export type LigaDraftFortschritt = {
  runde: number;
  maxRunden: number;
  kaeufe: number;
  letztesTeamId: string | null;
  kiTeams: number;
  /** Picks des Drafts am Stück mit Merkliste (öffentlich wie jeder Pick). */
  wunschPicks: Array<{ teamId: string; playerId: string }>;
};
const hintergrundFortschritt = new Map<string, LigaDraftFortschritt>();

export function liesHintergrundFortschritt(saveId: string): LigaDraftFortschritt | null {
  return hintergrundFortschritt.get(saveId) ?? null;
}

function fortschrittVon(draft: LigaDraftZustand): LigaDraftFortschritt {
  let kaeufe = 0;
  let letztesTeamId: string | null = null;
  const wunschPicks: LigaDraftFortschritt["wunschPicks"] = [];
  for (const eintrag of draft.verlauf) {
    if (eintrag.art !== "pick") continue;
    kaeufe += 1;
    letztesTeamId = eintrag.teamId;
    if (eintrag.grund === "wunschliste" && eintrag.playerId) wunschPicks.push({ teamId: eintrag.teamId, playerId: eintrag.playerId });
  }
  const kiTeams = Object.values(draft.teams).filter((team) => team.art !== "mensch").length;
  return { runde: draft.runde, maxRunden: draft.regeln.maxRunden, kaeufe, letztesTeamId, kiTeams, wunschPicks };
}

/** Der Verlaufsstand, zu dem zuletzt von selbst fortgesetzt wurde: ein dauerhaft scheiternder Lauf startet nicht in Schleife neu. */
const fortgesetztBei = new Map<string, number>();

/**
 * Liegengebliebener Lauf (Server-Neustart beim Ausrollen, abgebrochener Happen): die KI ist dran, kein Mensch spielt mehr mit,
 * und niemand rechnet. Dann setzt die naechste Abfrage den Draft fort, auch wenn keine Draft-Seite offen ist.
 */
export function setzeLiegengebliebenenLaufFort(input: { persistence: PersistenceService; saveId: string; gameState: GameState; logPrefix: string }): boolean {
  const draft = ligaDraftDieserSaison(input.gameState);
  if (!draft || draft.status !== "laeuft" || draft.verlauf.length === 0) return false;
  if (wartetAufStartWahl(draft) || spieltNochEinMensch(draft) || laufendeHintergrundLaeufe.has(input.saveId)) return false;
  if (fortgesetztBei.get(input.saveId) === draft.verlauf.length) return false;
  fortgesetztBei.set(input.saveId, draft.verlauf.length);
  void laufeKiImHintergrund({
    persistence: input.persistence,
    saveId: input.saveId,
    logPrefix: input.logPrefix,
    jeHappen: LIGA_DRAFT_VOR_JE_HAPPEN,
    happenBudgetMs: LIGA_DRAFT_REST_HAPPEN_BUDGET_MS,
  }).catch(() => undefined);
  return true;
}

/** Pause bzw. „Immer vorspulen“ aus: ein laufender Hintergrundlauf hört nach seinem aktuellen Schub auf. Ändert nichts am Spielstand. */
export function halteHintergrundLaufAn(saveId: string): void {
  if (laufendeHintergrundLaeufe.has(saveId)) hintergrundAbbruch.add(saveId);
}

export function istHintergrundLaufAktiv(saveId: string): boolean {
  return laufendeHintergrundLaeufe.has(saveId);
}

/**
 * Faehrt die KI-Zuege im Hintergrund, bis ein Mensch dran ist oder die geordnete Phase vorbei ist. In Haeppchen mit einer
 * echten Pause (`LIGA_DRAFT_HAPPEN_PAUSE_MS`) fuer die Event-Loop dazwischen (Statusabfragen und andere Routen kommen dran), je Happen ein Schreibvorgang. Ohne
 * Angabe ist ein Happen eine Draft-Runde; mit `jeHappen` sind es so viele Zuege, ueber Rundengrenzen hinweg (Vor-Modus).
 * Ein Lauf je Spielstand und Prozess.
 */
export async function laufeKiImHintergrund(input: {
  persistence: PersistenceService;
  saveId: string;
  logPrefix: string;
  jeHappen?: number;
  /** Zeitbudget je Happen in ms; Standard `LIGA_DRAFT_HAPPEN_BUDGET_MS`. Der Vor-Modus setzt `LIGA_DRAFT_VOR_HAPPEN_BUDGET_MS`. */
  happenBudgetMs?: number;
  /** Zusaetzliche Abbruchbedingung des Aufrufers (z. B. ein abgebrochener Anstoss), vor jedem Happen gefragt. */
  sollAbbrechen?: () => boolean;
  /** Ein Mensch ist dran: bucht der Aufrufer selbst einen Pick (Merkliste), läuft der Lauf weiter (`true`). */
  beiMenschAmZug?: () => boolean;
  /** Der Lauf endet von selbst (Mensch am Zug, Draft vorbei). */
  beiEnde?: (halt: LigaDraftKiSchrittErgebnis["halt"]) => void;
}): Promise<{ halt: LigaDraftKiSchrittErgebnis["halt"] | "laeuft_schon" | "abgebrochen"; picks: number }> {
  if (laufendeHintergrundLaeufe.has(input.saveId)) return { halt: "laeuft_schon", picks: 0 };
  laufendeHintergrundLaeufe.add(input.saveId);
  const lauf = (async () => {
    let picks = 0;
    try {
      for (let happen = 0; ; happen += 1) {
        // Auch VOR dem ersten Happen eine echte Pause (24.12., Zwei-Spieler-Test): mit `setImmediate` rechnete der erste Happen, bevor
        // die Antwort auf den Anstoß raus war. Die Seite stand bis zu 14 s ohne „KI rechnet …“ mit altem Brett da.
        await new Promise<void>((resolve) => setTimeout(resolve, LIGA_DRAFT_HAPPEN_PAUSE_MS));
        if (hintergrundAbbruch.has(input.saveId) || input.sollAbbrechen?.()) return { halt: "abgebrochen" as const, picks };
        const happenStart = Date.now();
        const ergebnis = await laufeKiZuegeMitClaude({
          persistence: input.persistence,
          saveId: input.saveId,
          maxPicks: input.jeHappen ?? LIGA_DRAFT_VOR_JE_HAPPEN,
          bisRundenEnde: input.jeHappen == null,
          zeitBudgetMs: input.happenBudgetMs ?? LIGA_DRAFT_HAPPEN_BUDGET_MS,
        });
        picks += ergebnis.eintraege.length;
        hintergrundFortschritt.set(input.saveId, fortschrittVon(ergebnis.draft));
        console.info(`${input.logPrefix} Liga-Draft Happen ${happen + 1}: ${ergebnis.eintraege.length} Zuege in ${Date.now() - happenStart} ms (Runde ${ergebnis.draft.runde})`);
        if (ergebnis.halt === "mensch_am_zug" && input.beiMenschAmZug?.()) {
          picks += 1;
          const stand = ladeSave(input.persistence, input.saveId).gameState.seasonState.ligaDraft;
          if (stand) hintergrundFortschritt.set(input.saveId, fortschrittVon(stand));
          continue;
        }
        if (ergebnis.halt !== "max_picks") {
          input.beiEnde?.(ergebnis.halt);
          return { halt: ergebnis.halt, picks };
        }
      }
    } catch (error) {
      console.error(`${input.logPrefix} Liga-Draft (Einzelschritt): Hintergrundlauf abgebrochen:`, error);
      throw error;
    } finally {
      laufendeHintergrundLaeufe.delete(input.saveId);
      hintergrundAbbruch.delete(input.saveId);
      hintergrundFortschritt.delete(input.saveId);
    }
  })();
  meldeHintergrundArbeit(lauf, () => hintergrundAbbruch.add(input.saveId));
  return lauf;
}
