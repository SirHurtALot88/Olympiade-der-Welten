/**
 * REGEL STREIT_ZEIT (28.12., Doku `docs/regeln/dirty-sport.md`, Abschnitt „Streit kostet Zeit“).
 *
 * Chris am 28.12.: „Wenn sich leute bei diszis prügeln verlieren sie auf jeden fall etwas zeit zb wenn man um den Tisch bei wettessen rennt“ und
 * „Außer es ist grad pause“. Wirkt im Wettessen: verlorene Zeit sammelt sich je Gang an.
 *
 * NEUE SPIELE bekommen die Regel ab Saison 1, LAUFENDE Spiele von selbst ab dem nächsten Saisonwechsel.
 *
 * SCHALTER `OLY_STREIT_ZEIT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus"                     Rückweg: keine neue Regel, Spiele mit der Regel rechnen ab dem nächsten Spieltag alt
 *   "alt-sofort" | "aus-sofort"       Notbremse: jeder Rechenweg sofort alt, auch für gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StreitZeit = "alt" | "neu";
export type StreitZeitWechsel = RegelWechsel<StreitZeit>;
export type StreitZeitStempel = RegelStempel<StreitZeit>;
export const STREIT_ZEIT_VORGABE: StreitZeit = "neu";
export const STREIT_ZEIT_DISZIPLINEN: ReadonlySet<string> = new Set<string>(["wettessen"]);

const kern = definiereRegelStempel<StreitZeit>({
  feld: "streitZeit",
  envName: "OLY_STREIT_ZEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: STREIT_ZEIT_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
  neuErstAbSaisonwechsel: true,
});

export const streitZeitSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { streitZeit?: RegelStempel<StreitZeit> | null } | null };

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<StreitZeit> | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  if (JSON.stringify(gameState.seasonState.streitZeit) === JSON.stringify(stempel)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, streitZeit: stempel } };
}

/**
 * LADE-MIGRATION, SAISONWECHSEL und SPIELTAG. Ein laufendes Spiel rechnet die angefangene Saison alt und schaltet beim
 * Saisonwechsel von selbst um. Rein und idempotent.
 */
export function stempleStreitZeit<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL: Stempel ab Saison 1, außer beim Rückweg. Rein und idempotent. */
export function stempleStreitZeitNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Die Regel eines Spieltags. */
export function streitZeitFuer(gameState: Quelle, matchdayId?: string | null): StreitZeit {
  const stempel = gameState?.seasonState?.streitZeit;
  if (!stempel) return "alt";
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
