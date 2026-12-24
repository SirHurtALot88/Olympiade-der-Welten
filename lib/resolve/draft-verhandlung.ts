/**
 * REGEL DRAFT_VERHANDLUNG (24.12., Doku `docs/regeln/draft-verhandlung.md`).
 *
 * Anlass, Chris 24.12.: „ja aber das ist doch kein verhandeln! ich meine richtig verhandeln mit allem wie wir verträge verlängern etc????“
 * `neu`: jeder eigene Draft-Pick läuft durch das Verhandlungsfenster (Gehalt, Länge, Form, Gegenangebot, Absage); die Ablöse bleibt fest.
 * KI-Teams und Auto-Pick bleiben unverändert.
 *
 * HÄNGT AN `draftLaufzeit`: gilt nur in Spielen, die mit der Vertragslänge im Draft angelegt wurden (`ursprung: "neu"`), dort aber sofort
 * beim Laden, also auch mitten in einem laufenden Draft (schon gebuchte Picks bleiben, wie sie sind).
 *
 * SCHALTER `OLY_DRAFT_VERHANDLUNG` (Server): nicht gesetzt = neu; "alt" | "aus" (auch mit "-sofort") = alte Festkonditionen. Es gibt im Draft
 * keinen gewerteten Spieltag, der Rückweg wirkt also immer sofort.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import type { DraftLaufzeitStempel } from "@/lib/resolve/draft-laufzeit";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftVerhandlung = "alt" | "neu";

export type DraftVerhandlungWechsel = RegelWechsel<DraftVerhandlung>;

export type DraftVerhandlungStempel = RegelStempel<DraftVerhandlung>;

export const DRAFT_VERHANDLUNG_VORGABE: DraftVerhandlung = "neu";

const kern = definiereRegelStempel<DraftVerhandlung>({
  feld: "draftVerhandlung",
  envName: "OLY_DRAFT_VERHANDLUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_VERHANDLUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftVerhandlungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftLaufzeit?: DraftLaufzeitStempel | null; draftVerhandlung?: DraftVerhandlungStempel | null } | null };

/** Was der Schalter fuer DIESEN Spielstand verlangt: ohne Vertragslaenge im Draft (`draftLaufzeit`, Ursprung neu) bleibt es `alt`. */
function wirksamerSchalter(gameState: Quelle): DraftVerhandlung {
  return gameState?.seasonState?.draftLaufzeit?.ursprung === "neu" ? kern.schalter() : "alt";
}

/** NEUES SPIEL, SAISONWECHSEL und LADE-MIGRATION: setzt bzw. ergaenzt `seasonState.draftVerhandlung`. Rein und idempotent; nach dem `draftLaufzeit`-Stempel aufrufen. */
export function stempleDraftVerhandlung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const neu = kern.stempelNachLaden(gameState as Quelle, wirksamerSchalter(gameState as Quelle));
  if (!neu) return gameState;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftVerhandlung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftVerhandlung: neu } };
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: was der Stempel setzen wuerde. */
export function draftVerhandlungFuer(gameState: Quelle, matchdayId?: string | null): DraftVerhandlung {
  const stempel = gameState?.seasonState?.draftVerhandlung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt die Verhandlung beim Draft-Pick? Ohne Spielstand immer nein. */
export function draftVerhandlungAktivFuer(gameState: Quelle | null | undefined): boolean {
  if (!gameState) return false;
  return draftVerhandlungFuer(gameState) === "neu";
}
