/**
 * REGEL STREIT_ZEIT (28.12., Doku `docs/regeln/dirty-sport.md`, Abschnitt „Streit kostet Zeit“).
 *
 * Chris am 28.12.: „Wenn sich leute bei diszis prügeln verlieren sie auf jeden fall etwas zeit zb wenn man um den Tisch bei wettessen rennt“ und
 * „Außer es ist grad pause“. Wirkt im Wettessen: verlorene Zeit sammelt sich je Gang an.
 *
 * NUR NEUE SPIELE (Muster `dirtySport`): nur der Weg „neues Spiel“ legt den Stempel an.
 *
 * SCHALTER `OLY_STREIT_ZEIT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Spiele bekommen die Regel (Standard)
 *   "alt" | "aus"                     Rückweg: keine neue Regel, Spiele mit der Regel rechnen ab dem nächsten Spieltag alt
 *   "alt-sofort" | "aus-sofort"       Notbremse: jeder Rechenweg sofort alt, auch für gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StreitZeit = "alt" | "neu";
export type StreitZeitWechsel = RegelWechsel<StreitZeit>;
/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type StreitZeitStempel = RegelStempel<StreitZeit> & { ursprung?: "neu" };
export const STREIT_ZEIT_VORGABE: StreitZeit = "neu";
export const STREIT_ZEIT_DISZIPLINEN: ReadonlySet<string> = new Set<string>(["wettessen"]);

const kern = definiereRegelStempel<StreitZeit>({
  feld: "streitZeit",
  envName: "OLY_STREIT_ZEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: STREIT_ZEIT_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

export const streitZeitSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { streitZeit?: StreitZeitStempel | null } | null };

function istStreitZeitSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.streitZeit?.ursprung === "neu";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<StreitZeit> | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: StreitZeitStempel = { ...stempel, ursprung: "neu" };
  if (JSON.stringify(gameState.seasonState.streitZeit) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, streitZeit: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt nur einen vorhandenen Stempel fort. Rein und idempotent. */
export function stempleStreitZeit<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!istStreitZeitSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL (einziger Weg zum Stempel). Ohne Schalter „neu“ passiert nichts. Rein und idempotent. */
export function stempleStreitZeitNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Die Regel eines Spieltags. */
export function streitZeitFuer(gameState: Quelle, matchdayId?: string | null): StreitZeit {
  if (!istStreitZeitSpiel(gameState)) return "alt";
  const stempel = gameState?.seasonState?.streitZeit;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}

/** NOTBREMSE: „aus-sofort“ bzw. „alt-sofort“ schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_STREIT_ZEIT ?? process.env.OLY_STREIT_ZEIT ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gilt der Baustein an diesem Spieltag (unabhängig von der Disziplin)? */
export function streitZeitAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && streitZeitFuer(gameState, matchdayId) === "neu";
}

/** Kader-Umschlag: `formatByDisciplineId.streitZeit = "neu"`, nur für die betroffenen Disziplinen. */
export function streitZeitUmschlag(gameState: Quelle, disziplin: string | null | undefined, matchdayId?: string | null): { streitZeit?: "neu" } {
  const passt = disziplin === "alle" || (Boolean(disziplin) && STREIT_ZEIT_DISZIPLINEN.has(disziplin as string));
  return passt && streitZeitAktivFuer(gameState, matchdayId) ? { streitZeit: "neu" } : {};
}
