/**
 * REGEL SPONSOR_NACH_DRAFT (24.12., Doku `docs/regeln/start-ziele.md`).
 *
 * Chris, 24.12.: „die sponsoren etc entstehen doch schon vorher oder nicht? da ggf. sonst die reihenfogle anpassen wenn ötig“. Mit `neu` kommt in Saison 1: Vorstand, Draft,
 * Sponsor, letzte Transfers, Spieltag 1. Angebote und Ziele entstehen aus dem gedrafteten Kader; bis zur Unterschrift rechnet der Vorstand mit dem erwarteten Sponsorbetrag.
 *
 * NUR NEUE SPIELE mit Startdraft (Battle Mode, Start-Ziele, Draft Pick für Pick): nur `stempleSponsorNachDraftNeuesSpiel` schreibt `neu`. Laden ergänzt ohne Stempel immer `alt`,
 * laufende Spiele behalten ihre Reihenfolge. Die Regel wirkt nur vor Spieltag 1 der ersten Saison.
 *
 * SCHALTER `OLY_SPONSOR_NACH_DRAFT` (Server): leer | "neu" = neue Reihenfolge für neue Spiele; "alt" | "aus" = neue Spiele wieder mit Sponsor vor dem Draft;
 * "alt-sofort" Notbremse auch für schon angelegte Spiele. Die Regel steht IM SPIELSTAND (`seasonState.sponsorNachDraft`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SponsorNachDraft = "alt" | "neu";

export type SponsorNachDraftWechsel = RegelWechsel<SponsorNachDraft>;

export type SponsorNachDraftStempel = RegelStempel<SponsorNachDraft>;

export const SPONSOR_NACH_DRAFT_VORGABE: SponsorNachDraft = "neu";

const kern = definiereRegelStempel<SponsorNachDraft>({
  feld: "sponsorNachDraft",
  envName: "OLY_SPONSOR_NACH_DRAFT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPONSOR_NACH_DRAFT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter für künftige neue Spiele verlangt. */
export const sponsorNachDraftSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sponsorNachDraft?: SponsorNachDraftStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season">;

const saisonIdVon = (gs: Quelle): string | null => gs?.seasonState?.seasonId ?? gs?.season?.id ?? null;

function schreibe<T extends Stand>(gameState: T, seasonId: string, format: SponsorNachDraft): T {
  return { ...gameState, seasonState: { ...gameState.seasonState, sponsorNachDraft: { seasonId, wechsel: [{ ab: null, format }] } } };
}

/**
 * NEUES SPIEL (einziger Weg nach `neu`). `mitStartdraft`: Battle Mode, Start-Ziele aktiv und Draft Pick für Pick; ohne diese Reihenfolge davor gibt es nichts umzustellen.
 * Rein und idempotent.
 */
export function stempleSponsorNachDraftNeuesSpiel<T extends Stand>(gameState: T, mitStartdraft: boolean): T {
  const seasonId = saisonIdVon(gameState as Quelle);
  if (!gameState?.seasonState || !seasonId) return gameState;
  const format = mitStartdraft ? kern.schalter() : "alt";
  const stempel = (gameState as Quelle).seasonState?.sponsorNachDraft;
  if (stempel?.seasonId === seasonId && stempel.wechsel[0]?.format === format) return gameState;
  return schreibe(gameState, seasonId, format);
}

/** LADEN, SAISONWECHSEL und SPIELTAG: ein Stand ohne Stempel ist von vor der Regel und bekommt `alt`; ein vorhandener bleibt. Rein und idempotent. */
export function stempleSponsorNachDraft<T extends Stand>(gameState: T): T {
  const seasonId = saisonIdVon(gameState as Quelle);
  if (!gameState?.seasonState || !seasonId || (gameState as Quelle).seasonState?.sponsorNachDraft) return gameState;
  return schreibe(gameState, seasonId, "alt");
}

/** NOTBREMSE `OLY_SPONSOR_NACH_DRAFT=alt-sofort` (kein Normalbetrieb). */
export function sponsorNachDraftNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SPONSOR_NACH_DRAFT"] ?? process.env["OLY_SPONSOR_NACH_DRAFT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Die Regel der laufenden Saison (EINE Quelle). Ohne Stempel dieser Saison immer `alt`. */
export function sponsorNachDraftFuer(gameState: RegelStempelQuelle | null | undefined): SponsorNachDraft {
  const quelle = gameState as Quelle | null | undefined;
  const stempel = quelle?.seasonState?.sponsorNachDraft;
  if (!quelle || !stempel || stempel.seasonId !== saisonIdVon(quelle) || sponsorNachDraftNotbremse()) return "alt";
  return stempel.wechsel[0]?.format ?? "alt";
}

/**
 * Warten die Sponsoren noch auf den Draft? Dann gibt es weder Angebote noch Unterschriften. Sobald der Draft fertig ist (auch abgebrochen), ein Spieltag gewertet
 * wurde oder ohne Draft-Zustand Kader da sind (Rückfallwege), ist die Antwort nein.
 */
export function sponsorWartetAufDraft(gameState: GameState): boolean {
  if (sponsorNachDraftFuer(gameState) !== "neu" || gameState.season.id !== "season-1") return false;
  if ((gameState.seasonState.matchdayResults ?? []).some((ergebnis) => ergebnis.seasonId === gameState.season.id)) return false;
  const draft = gameState.seasonState.ligaDraft;
  if (draft && draft.saisonId === gameState.season.id) return draft.status !== "fertig";
  return gameState.rosters.length === 0;
}
