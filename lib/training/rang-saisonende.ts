/**
 * RANG AM SAISONENDE (Chris, 25.12.): „die anderen trainieren auch“. Die Trainingsseite zeigte den künftigen Platz so, als blieben alle
 * anderen Spieler stehen; im Mittelfeld lag das um rund 11 Ligaplätze daneben. Hier wird jeder Kaderspieler der Welt EINZELN mit
 * derselben Prognose wie die Trainingsseite bis Saisonende vorausgerechnet (KI-Teams mit dem Plan, den sie tatsächlich haben), und erst
 * daraus entstehen Eignung und Rang. Spieler ohne Kader trainieren während der Saison nicht, sie bleiben bis Saisonende, wie sie sind.
 *
 * NUR SERVER: der Browser hat die fremden Attributbögen nicht und darf fremde Trainingspläne nie sehen. Heraus gehen nur Eignung und
 * Rang der Spieler DES ANGEFRAGTEN TEAMS. Reine Anzeige, schreibt nichts.
 *
 * Kosten: rund 600 Prognosen (mehrere Sekunden). Zwischengespeichert je Spielstand und Team; neu gerechnet wird nur ein Team, dessen
 * Plan oder Werte sich geändert haben. Zwischen zwei Teams wird dem Server Luft gelassen (`pause`), damit andere Anfragen laufen.
 */
import type { GameState, Player, PlayerGeneratorAttributes, PlayerTrainingsZiel } from "@/lib/data/olyDataTypes";
import { buildLeagueDisciplineRatingsWithAttributeOverrides } from "@/lib/player-formulas/discipline-rating-engine";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { prognostiziereSaisonEntwicklung } from "@/lib/training/saison-entwicklung-prognose";
import {
  baueTrainingsZielKontext,
  bestimmeAusfallSpielerFuerSpieltag,
  bestimmeTrainingsZiel,
  type TrainingsZielKontext,
} from "@/lib/training/spieltag-training";
import { ligaMitspieler, ligaRang } from "@/lib/training/training-heatmap";
import type { PlayerTrainingMode } from "@/lib/training/training-plan-types";
import { matrixStandFuer } from "@/lib/player-generator/matrix-stand";

/** `rang` = Ligaplatz am Saisonende (Prognose), `rangHeute` = Ligaplatz heute, beide 1 = bester. */
export type SaisonendeZelle = { eignung: number; rang: number | null; rangHeute: number | null };
export type RangAmSaisonende = {
  seasonId: string;
  matchdayId: string | null;
  ligaGroesse: number | null;
  /** Je Spieler des angefragten Teams, je Disziplin. */
  spieler: Record<string, Record<string, SaisonendeZelle>>;
};

/** Noch nicht gespeicherte Planänderungen des EIGENEN Teams, wie sie der Browser gerade zeigt. */
export type PlanStand = Record<string, { modus?: PlayerTrainingMode; ziel?: PlayerTrainingsZiel | null }>;

type Attribute = Map<string, PlayerGeneratorAttributes>;
/** Vorausgerechnete Werte je Team samt dem Stand, aus dem sie kommen (geht an den Kindprozess und zurück). */
export type TeamStaende = Map<string, { signatur: string; attribute: Attribute }>;
type Merker = {
  teams: TeamStaende;
  welt: { schluessel: string; ende: Map<string, Record<string, number>> } | null;
  /** Ein Lauf je Spielstand: gleichzeitige Anfragen rechnen nicht doppelt. */
  lauf: Promise<unknown>;
};

const MERKER = new Map<string, Merker>();
const MERKER_MAX = 4;

function merkerFuer(schluessel: string): Merker {
  const da = MERKER.get(schluessel);
  if (da) {
    MERKER.delete(schluessel);
    MERKER.set(schluessel, da);
    return da;
  }
  const neu: Merker = { teams: new Map(), welt: null, lauf: Promise.resolve() };
  MERKER.set(schluessel, neu);
  while (MERKER.size > MERKER_MAX) MERKER.delete(MERKER.keys().next().value!);
  return neu;
}

export function leereRangSaisonendeMerker() {
  MERKER.clear();
}

export function teamStaendeVon(saveKey: string): TeamStaende {
  return merkerFuer(saveKey).teams;
}

export function merkeTeamStaende(saveKey: string, staende: TeamStaende) {
  merkerFuer(saveKey).teams = staende;
}

const modusVon = (player: Player): PlayerTrainingMode =>
  player.trainingMode === "leicht" || player.trainingMode === "hart" ? player.trainingMode : "mittel";

/** Alles, was die Prognose eines Teams ändern kann: Spieltag, Pläne, Werte, Müdigkeit, Ausfälle, Gebäude, Aufstellungen. */
function teamSignatur(gameState: GameState, teamId: string, kader: Player[]): string {
  const ids = new Set(kader.map((p) => p.id));
  return JSON.stringify([
    gameState.season.id,
    gameState.matchdayState?.matchdayId ?? null,
    kader.map((p) => [
      p.id,
      p.trainingMode ?? null,
      p.trainingsZiel ?? null,
      p.fatigue ?? 0,
      PROGRESSION_ATTRIBUTE_ORDER.reduce((s, a) => s + (p.attributeSheetStats?.[a] ?? 0), 0),
      p.seasonTrainingAccumulator?.verlauf?.length ?? 0,
    ]),
    (gameState.seasonState.playerAvailabilityState ?? []).filter((e) => ids.has(e.playerId)),
    gameState.seasonState.teamFacilities?.[teamId] ?? null,
    // Regel `kiTrainingLage`: die KI-Ziele haengen an den Schwaechen aus dem Klub-Plan.
    gameState.seasonState.klubPlan?.[teamId]?.schwaechen ?? null,
    (gameState.seasonState.lineupDrafts ?? []).filter((d) => d.teamId === teamId),
  ]);
}

function kaderJeTeamVon(gameState: GameState): Map<string, Player[]> {
  const spieler = new Map(gameState.players.map((p) => [p.id, p] as const));
  const kaderJeTeam = new Map<string, Player[]>();
  for (const r of gameState.rosters) {
    const p = spieler.get(r.playerId);
    if (!p) continue;
    const kader = kaderJeTeam.get(r.teamId);
    if (kader) kader.push(p);
    else kaderJeTeam.set(r.teamId, [p]);
  }
  return kaderJeTeam;
}

/** Kennung der ganzen Rechnung (billig): gleich heißt, das letzte Ergebnis für dieses Team gilt noch. */
export function rangSaisonendeSignatur(gameState: GameState, teamId: string, plaene?: PlanStand): string {
  const stand = mitPlanStand(gameState, teamId, plaene);
  return [teamId, ...[...kaderJeTeamVon(stand)].flatMap(([id, kader]) => [id, teamSignatur(stand, id, kader)])].join("\u0001");
}

function prognoseFuerTeam(gameState: GameState, kader: Player[], kontext: TrainingsZielKontext): Attribute {
  const attribute: Attribute = new Map();
  for (const player of kader) {
    const bestimmt = bestimmeTrainingsZiel(kontext, player);
    const saison = prognostiziereSaisonEntwicklung({
      gameState,
      player,
      ziel: bestimmt?.ziel ?? null,
      quelle: bestimmt?.quelle ?? "ki",
      modus: modusVon(player),
    });
    const werte = saison?.spielerNachher.attributeSheetStats;
    if (werte) attribute.set(player.id, werte as PlayerGeneratorAttributes);
  }
  return attribute;
}

function mitPlanStand(gameState: GameState, teamId: string, plaene: PlanStand | undefined): GameState {
  if (!plaene || Object.keys(plaene).length === 0) return gameState;
  const eigene = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  return {
    ...gameState,
    players: gameState.players.map((p) => {
      const plan = eigene.has(p.id) ? plaene[p.id] : undefined;
      if (!plan) return p;
      return {
        ...p,
        ...(plan.modus ? { trainingMode: plan.modus } : {}),
        ...(plan.ziel !== undefined ? { trainingsZiel: plan.ziel ?? undefined } : {}),
      };
    }),
  };
}

async function rechne(
  merker: Merker,
  input: { gameState: GameState; teamId: string; plaene?: PlanStand; pause?: () => Promise<void> },
): Promise<RangAmSaisonende> {
  const gameState = mitPlanStand(input.gameState, input.teamId, input.plaene);
  const matchdayId = gameState.matchdayState?.matchdayId ?? null;
  const kaderJeTeam = kaderJeTeamVon(gameState);

  let kontext: TrainingsZielKontext | null = null;
  const signaturen: string[] = [];
  const projiziert: Attribute = new Map();
  for (const [teamId, kader] of kaderJeTeam) {
    const signatur = teamSignatur(gameState, teamId, kader);
    let stand = merker.teams.get(teamId);
    if (stand?.signatur !== signatur) {
      kontext ??= baueTrainingsZielKontext(gameState, matchdayId, matchdayId ? bestimmeAusfallSpielerFuerSpieltag(gameState, matchdayId) : new Set());
      stand = { signatur, attribute: prognoseFuerTeam(gameState, kader, kontext) };
      merker.teams.set(teamId, stand);
      await input.pause?.();
    }
    signaturen.push(teamId, signatur);
    for (const [id, werte] of stand.attribute) projiziert.set(id, werte);
  }

  const schluessel = signaturen.join("\u0001");
  if (merker.welt?.schluessel !== schluessel) {
    // Eignung ist ein Rang über ALLE Spieler: heute und am Saisonende mit derselben Engine, nur die Änderung auf den gespeicherten Wert.
    const heute = buildLeagueDisciplineRatingsWithAttributeOverrides(gameState.players, matrixStandFuer(gameState), {});
    await input.pause?.();
    const spaeter = buildLeagueDisciplineRatingsWithAttributeOverrides(gameState.players, matrixStandFuer(gameState), projiziert);
    const ende = new Map<string, Record<string, number>>();
    for (const p of gameState.players) {
      const nachher = spaeter.get(p.id);
      if (!nachher) continue;
      const vorher = heute.get(p.id) ?? {};
      const werte: Record<string, number> = {};
      for (const [d, wert] of Object.entries(nachher)) {
        const gespeichert = p.disciplineRatings?.[d];
        const roh = typeof gespeichert === "number" ? gespeichert + (wert - (vorher[d] ?? wert)) : wert;
        werte[d] = Math.max(0, Math.min(100, Number(roh.toFixed(2))));
      }
      ende.set(p.id, werte);
    }
    merker.welt = { schluessel, ende };
  }
  const { ende } = merker.welt;

  const ergebnis: RangAmSaisonende["spieler"] = {};
  let ligaGroesse: number | null = null;
  const kader = kaderJeTeam.get(input.teamId) ?? [];
  if (kader.length > 0) {
    const ligaHeute = ligaMitspieler(gameState, kader[0]!.id);
    const liga = ligaHeute.map((p) => ({ ...p, disciplineRatings: ende.get(p.id) ?? p.disciplineRatings }));
    ligaGroesse = liga.length;
    for (const p of kader) {
      const zellen: Record<string, SaisonendeZelle> = {};
      for (const [d, eignung] of Object.entries(ende.get(p.id) ?? {})) {
        zellen[d] = { eignung, rang: ligaRang(liga, p.id, d, eignung).rangLiga, rangHeute: ligaRang(ligaHeute, p.id, d, p.disciplineRatings?.[d]).rangLiga };
      }
      ergebnis[p.id] = zellen;
    }
  }
  return { seasonId: gameState.season.id, matchdayId, ligaGroesse, spieler: ergebnis };
}

export function berechneRangAmSaisonende(input: {
  gameState: GameState;
  teamId: string;
  /** Kennung des Spielstands für den Zwischenspeicher. */
  saveKey: string;
  plaene?: PlanStand;
  pause?: () => Promise<void>;
}): Promise<RangAmSaisonende> {
  const merker = merkerFuer(input.saveKey);
  const lauf = merker.lauf.then(() => rechne(merker, input));
  merker.lauf = lauf.catch(() => undefined);
  return lauf;
}
