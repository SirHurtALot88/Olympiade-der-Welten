/**
 * KAPITAENS-FORM: SPIELPLAN UND NERVENSTAERKE IM FORMKANAL (07.12., docs/design/kapitaen-bau-07-12.md, Konzept Abschnitt 2 und 4).
 *
 * Die zwei Wirkungen, die in die Wertung gehen, als FORM im Aufstellungseintrag (`arena-aufstellung-adapter.ts`), nicht im Motor:
 *   SPIELPLAN     0,4 Form je Stufe fuer die Farbtraeger der KAPITAENS-KARTE (die erste gelegte Pluskarte des Spieltags: D1 vor D2,
 *                 erste Karte vor zweiter; Farbtraeger = Klassenfarbe gleich Kartenfarbe), nur auf der Seite, auf der sie liegt.
 *   NERVENSTAERKE 0,3 Form je Stufe fuer alle Aufgestellten im Duell gegen einen Rivalen (`lib/rivalries/team-rivalries.ts`; im Pod: ein
 *                 Rivale unter den Gegnern).
 * Deckel: zusammen −1,4 … +3,0 je Spieler und Disziplin. Voll nur, wenn der Traeger der Binde in dieser Disziplin selbst aufgestellt ist,
 * sonst halb (faellt der Traeger verletzt aus, mit Regel `kapitaenVerletzt` = neu gar nicht). Am ersten Spieltag nach einem Wechsel mitten in der Saison halbiert schon das Profil (`kapitaens-binde.ts`).
 * Kein Stapeln mit dem C der Einsatzliste: der C-Zuschlag bleibt, wie er ist; das hier ist ein eigener Posten.
 *
 * GEZEIGT = GEBUCHT: Adapter, Einsatzliste, Wert-Aufschluesselung, Vorstellungs-Tafel (Kapitaens-Moment) und die Kapitaens-Bilanz lesen
 * `kapitaensFormSeite` (bzw. `kapitaensFormFuer`). Mit Regel "alt" ist alles 0 und der Aufstellungseintrag Zeichen fuer Zeichen der alte.
 */
import formFaktoren from "@/data/generated/kapitaens-form-faktoren.json";
import type { GameState, LineupDisciplineSide } from "@/lib/data/olyDataTypes";
import { ermittleVerletzungsgesperrteAmSpieltag } from "@/lib/fatigue/fatigue-injury-service";
import {
  getModifierSelectionForSide,
  getPlayerClassColor,
  getTeamFormCardOptions,
  resolveEffectiveLineupModifiers,
} from "@/lib/lineups/legacy-lineup-modifiers";
import { kapitaensBindeFuer, type KapitaensBinde } from "@/lib/morale/kapitaens-binde";
import { deckleKapitaensForm, kapitaensWirkungsWert } from "@/lib/morale/kapitaens-profil-rechner";
import { kapitaenVerletztFuer } from "@/lib/resolve/kapitaen-verletzt";
import { getActiveTeamRivalTeamIds } from "@/lib/rivalries/team-rivalries";
import { getSpieltagsGegnerFuerTeam } from "@/lib/season/mini-dm-pod-schedule";

const runde1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Faktor je Disziplin (`data/generated/kapitaens-form-faktoren.json`, Muster `kapitaen-arena-faktoren.json`): Disziplinen, in denen +3,0 Form
 * die Siegquote um mehr als 3 Prozentpunkte verschiebt, bekommen den halben Wert je Stufe (Konzept 07.12. Abschnitt 4).
 */
export function kapitaensFormFaktor(disciplineId: string | null | undefined): number {
  const je = disciplineId ? (formFaktoren.jeDisziplin as Record<string, number>)[disciplineId] : undefined;
  return typeof je === "number" ? je : formFaktoren.standard;
}

export type KapitaensFormEintrag = { plan: number; nerven: number; roh: number; summe: number; gedeckelt: boolean; farbtraeger: boolean };

export type KapitaensKarte = { side: LineupDisciplineSide; farbe: string; wert: number };

export type KapitaensFormSeite = {
  binde: KapitaensBinde;
  teamId: string;
  matchdayId: string;
  disciplineId: string;
  side: LineupDisciplineSide;
  gegnerTeamIds: string[];
  rivale: boolean;
  /** Der Traeger der Binde steht in dieser Disziplin selbst auf dem Platz (volle Wirkung), sonst halb. */
  kapitaenAufgestellt: boolean;
  faktor: number;
  /** Die Kapitaens-Karte des Spieltags (egal auf welcher Seite) und ob sie auf dieser Seite liegt. */
  karte: KapitaensKarte | null;
  karteHier: boolean;
  aufgestellt: string[];
  jeSpieler: Map<string, KapitaensFormEintrag>;
};

const seitenCache = new WeakMap<object, Map<string, KapitaensFormSeite | null>>();
const karteCache = new WeakMap<object, Map<string, KapitaensKarte | null>>();

function entwurfVon(gameState: GameState, teamId: string, matchdayId: string) {
  return (gameState.seasonState?.lineupDrafts ?? []).find((d) => d.teamId === teamId && d.matchdayId === matchdayId) ?? null;
}

/** Die Kapitaens-Karte: erste gelegte, noch nicht verbrauchte Pluskarte des Spieltags (D1 vor D2, erste vor zweiter Karte). */
export function kapitaensKarteFuer(gameState: GameState, teamId: string, matchdayId: string): KapitaensKarte | null {
  let jeState = karteCache.get(gameState);
  if (!jeState) {
    jeState = new Map();
    karteCache.set(gameState, jeState);
  }
  const key = `${teamId}|${matchdayId}`;
  if (jeState.has(key)) return jeState.get(key) ?? null;
  const entwurf = entwurfVon(gameState, teamId, matchdayId);
  let ergebnis: KapitaensKarte | null = null;
  if (entwurf) {
    const modifiers = resolveEffectiveLineupModifiers({
      modifiers: entwurf.modifiers,
      formCardPlans: (gameState.seasonState?.formCardPlans ?? []).filter((p) => p.seasonId === entwurf.seasonId && p.teamId === teamId),
      seasonId: entwurf.seasonId,
      teamId,
      matchdayId,
    });
    const karten = getTeamFormCardOptions({ gameState, seasonId: entwurf.seasonId, teamId, lineupId: entwurf.lineupId });
    const d1 = getModifierSelectionForSide(modifiers, "d1");
    const d2 = getModifierSelectionForSide(modifiers, "d2");
    ergebnis = kapitaensKarteAusAuswahl({ d1: [d1.primaryFormCardId, d1.secondaryFormCardId], d2: [d2.primaryFormCardId, d2.secondaryFormCardId] }, karten);
  }
  jeState.set(key, ergebnis);
  return ergebnis;
}

/**
 * Die saveId des Spielstands, wie sie die Aufstellungen dieses Spieltags tragen. Die Vierergruppen der Pod-Tage sind mit ihr gelost
 * (`getPodsForMatchday`): ohne sie entstehen vor dem Buchen ANDERE Gruppen als gewertet -- dann zaehlte die Nervenstaerke gegen falsche
 * Gegner, und nach der Buchung der ersten Disziplin passte der Arena-Vorlauf der zweiten nicht mehr (`arena_eingabe_divergenz`).
 */
function saveIdAusEntwuerfen(gameState: GameState, teamId: string, matchdayId: string): string | null {
  return entwurfVon(gameState, teamId, matchdayId)?.saveId
    ?? (gameState.seasonState?.lineupDrafts ?? []).find((d) => d.matchdayId === matchdayId)?.saveId
    ?? null;
}

/** Rivalen-Duell? Ein Gegner dieser Seite ist ein Rivale (Beziehungstabelle). */
function gegnerUndRivale(gameState: GameState, teamId: string, matchdayId: string, side: LineupDisciplineSide) {
  let gegnerTeamIds: string[] = [];
  try {
    gegnerTeamIds = getSpieltagsGegnerFuerTeam(gameState, teamId, matchdayId, { saveId: saveIdAusEntwuerfen(gameState, teamId, matchdayId) }).find((s) => s.disciplineSide === side)?.gegnerTeamIds ?? [];
  } catch {
    gegnerTeamIds = [];
  }
  const rivalen = getActiveTeamRivalTeamIds(gameState, teamId);
  return { gegnerTeamIds, rivale: gegnerTeamIds.some((id) => rivalen.has(id)) };
}

/** DIE KAPITAENS-FORM EINER SEITE (je Aufgestelltem). `null` mit Regel "alt", ohne Binde oder ohne Aufstellung. */
export function kapitaensFormSeite(
  gameState: GameState,
  teamId: string,
  matchdayId: string | null | undefined,
  disciplineId: string,
  side: LineupDisciplineSide,
): KapitaensFormSeite | null {
  if (!matchdayId) return null;
  let jeState = seitenCache.get(gameState);
  if (!jeState) {
    jeState = new Map();
    seitenCache.set(gameState, jeState);
  }
  const key = `${teamId}|${matchdayId}|${disciplineId}|${side}`;
  if (jeState.has(key)) return jeState.get(key) ?? null;
  const ergebnis = rechneSeite(gameState, teamId, matchdayId, disciplineId, side);
  jeState.set(key, ergebnis);
  return ergebnis;
}

function rechneSeite(gameState: GameState, teamId: string, matchdayId: string, disciplineId: string, side: LineupDisciplineSide): KapitaensFormSeite | null {
  const entwurf = entwurfVon(gameState, teamId, matchdayId);
  if (!entwurf) return null;
  const kaderzeile = new Map(gameState.rosters.map((r) => [r.id, r.playerId] as const));
  const gesperrt = ermittleVerletzungsgesperrteAmSpieltag(gameState, matchdayId);
  const aufgestellt = entwurf.entries
    .filter((e) => e.disciplineId === disciplineId && e.disciplineSide === side)
    .map((e) => (e.activePlayerId ? kaderzeile.get(e.activePlayerId) ?? e.playerId : e.playerId))
    .filter((id) => !gesperrt.has(`${teamId}::${id}`));
  return kapitaensFormVorschau({ gameState, teamId, matchdayId, disciplineId, side, aufgestellt, karte: kapitaensKarteFuer(gameState, teamId, matchdayId) });
}

/**
 * Dieselbe Rechnung fuer eine (auch ungespeicherte) Aufstellung: die Einsatzliste reicht ihre aktuelle Auswahl und Kartenwahl herein.
 * Der Adapter geht ueber `kapitaensFormSeite` (gespeicherter Entwurf) in GENAU diese Funktion.
 */
export function kapitaensFormVorschau(input: {
  gameState: GameState;
  teamId: string;
  matchdayId: string;
  disciplineId: string;
  side: LineupDisciplineSide;
  aufgestellt: readonly string[];
  karte: KapitaensKarte | null;
}): KapitaensFormSeite | null {
  const { gameState, teamId, matchdayId, disciplineId, side, karte } = input;
  const binde = kapitaensBindeFuer(gameState, teamId, matchdayId);
  if (!binde || input.aufgestellt.length === 0) return null;
  const aufgestellt = [...input.aufgestellt];
  const { gegnerTeamIds, rivale } = gegnerUndRivale(gameState, teamId, matchdayId, side);
  const kapitaenAufgestellt = aufgestellt.includes(binde.traeger.id);
  // Verletzt oder gesperrt, ohne fitten Vize: mit Regel `neu` keine Form-Wirkung mehr, auch nicht die halbe „von der Bank“.
  const ausgefallen = !binde.traegerFit && kapitaenVerletztFuer(gameState, matchdayId) === "neu";
  const faktor = ausgefallen ? 0 : kapitaenAufgestellt ? 1 : 0.5;
  const karteHier = Boolean(karte && karte.side === side);
  const disziplinFaktor = kapitaensFormFaktor(disciplineId);
  const planWert = kapitaensWirkungsWert("plan", binde.profil.stufen.plan) * faktor * disziplinFaktor;
  const nervenWert = rivale ? kapitaensWirkungsWert("nerven", binde.profil.stufen.nerven) * faktor * disziplinFaktor : 0;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const jeSpieler = new Map<string, KapitaensFormEintrag>();
  for (const id of aufgestellt) {
    const p = spielerVon.get(id);
    const farbtraeger = Boolean(karteHier && p && getPlayerClassColor(p) === karte!.farbe);
    const plan = farbtraeger ? runde1(planWert) : 0;
    const nerven = runde1(nervenWert);
    const roh = runde1(plan + nerven);
    const summe = deckleKapitaensForm(roh);
    jeSpieler.set(id, { plan, nerven, roh, summe, gedeckelt: summe !== roh, farbtraeger });
  }
  return { binde, teamId, matchdayId, disciplineId, side, gegnerTeamIds, rivale, kapitaenAufgestellt, faktor, karte, karteHier, aufgestellt, jeSpieler };
}

/** Kapitaens-Karte aus einer (auch ungespeicherten) Kartenwahl: erste Pluskarte, D1 vor D2, erste vor zweiter. */
export function kapitaensKarteAusAuswahl(
  auswahl: Partial<Record<LineupDisciplineSide, Array<string | null | undefined>>>,
  karten: ReadonlyArray<{ id: string; value: number; color: string; isUsed?: boolean | null }>,
): KapitaensKarte | null {
  for (const side of ["d1", "d2"] as const) {
    for (const id of auswahl[side] ?? []) {
      const k = id ? karten.find((x) => x.id === id) ?? null : null;
      if (k && !k.isUsed && k.value > 0) return { side, farbe: k.color, wert: k.value };
    }
  }
  return null;
}

/** Kapitaens-Form eines Spielers in dieser Disziplin (Formpunkte = Eignungspunkte im Formkanal). 0 ohne Wirkung. */
export function kapitaensFormFuer(
  gameState: GameState,
  teamId: string,
  matchdayId: string | null | undefined,
  disciplineId: string,
  side: LineupDisciplineSide,
  playerId: string,
): number {
  return kapitaensFormSeite(gameState, teamId, matchdayId, disciplineId, side)?.jeSpieler.get(playerId)?.summe ?? 0;
}

export type KapitaensMoment = {
  art: "nerven" | "plan";
  ton: "plus" | "minus";
  traegerId: string;
  traegerName: string;
  stufe: number;
  /** Form je Aufgestelltem durch diese Wirkung (vor Deckel) bzw. hoechster gebuchter Wert. */
  form: number;
  kapitaenAufgestellt: boolean;
  gegnerTeamIds: string[];
};

/**
 * KAPITAENS-MOMENT (Bauchbinde vor der Disziplin): hoechstens einer je Disziplin, immer aus einer Wirkung, die ohnehin gebucht wird.
 * Rivalen-Duell (Nervenstaerke) geht vor der Kapitaens-Karte (Spielplan). Negative Stufe: derselbe Moment in Rot.
 */
export function kapitaensMomentFuer(
  gameState: GameState,
  teamId: string,
  matchdayId: string | null | undefined,
  disciplineId: string,
  side: LineupDisciplineSide,
): KapitaensMoment | null {
  const seite = kapitaensFormSeite(gameState, teamId, matchdayId, disciplineId, side);
  if (!seite) return null;
  const basis = { traegerId: seite.binde.traeger.id, traegerName: seite.binde.traeger.name, kapitaenAufgestellt: seite.kapitaenAufgestellt, gegnerTeamIds: seite.gegnerTeamIds };
  const eintraege = [...seite.jeSpieler.values()];
  if (seite.rivale && seite.binde.profil.stufen.nerven !== 0) {
    const form = eintraege[0]?.nerven ?? 0;
    if (form !== 0) return { art: "nerven", ton: form > 0 ? "plus" : "minus", stufe: seite.binde.profil.stufen.nerven, form, ...basis };
  }
  const plan = eintraege.find((e) => e.plan !== 0)?.plan ?? 0;
  if (seite.karteHier && plan !== 0) return { art: "plan", ton: plan > 0 ? "plus" : "minus", stufe: seite.binde.profil.stufen.plan, form: plan, ...basis };
  return null;
}
