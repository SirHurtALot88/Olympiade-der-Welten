/**
 * REGEL DIRTY_SPORT (27.12., Doku `docs/regeln/dirty-sport.md`).
 *
 * Chris am 27.12.: „wir haben hier ja einen Dirty Sport und dementsprechend muss es immer die Möglichkeit geben, zu tackeln, zu rangeln“ und
 * „mir geht es darum dass spieler aktiv konfrontation suchen, manche mehr manche weniger manche wollen ihr aus dem weg gehen“.
 * Motor-Baustein `arena-engine/20-07-kern-dirty-sport.js` (Bild: `20-08`), für alle Disziplinen; jede wird einzeln zugeschaltet (`DIRTY_SPORT_DISZIPLINEN`).
 *
 * SCHARF seit 27.12., NUR NEUE SPIELE (Muster `ursprung`): nur der Weg „neues Spiel“ legt den Stempel an. Ein Spielstand
 * ohne Stempel bleibt Zeichen für Zeichen unverändert (kein Feld, kein Umschlag). Gebuchte Spieltage behalten ihre Regel.
 *
 * SCHALTER `OLY_DIRTY_SPORT` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Spiele bekommen die Regel (Standard)
 *   "alt" | "aus"                     Rückweg: keine neue Regel, Spiele mit der Regel rechnen ab dem nächsten Spieltag alt
 *   "alt-sofort" | "aus-sofort"       Notbremse: jeder Rechenweg sofort alt, auch für gestempelte Spiele
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ausweichenAktivFuer } from "@/lib/resolve/ausweichen";
import { menschenTeilAktiv } from "@/lib/resolve/menschen-regel";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DirtySport = "alt" | "neu";

export type DirtySportWechsel = RegelWechsel<DirtySport>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type DirtySportStempel = RegelStempel<DirtySport> & { ursprung?: "neu" };

export const DIRTY_SPORT_VORGABE: DirtySport = "neu";

/** Disziplinen, deren Motor den Baustein angeschlossen hat (docs/regeln/dirty-sport.md). I-Spy rechnet es nur mit den gemeinsamen Rätseln. */
export const DIRTY_SPORT_DISZIPLINEN: ReadonlySet<string> = new Set<string>(["i-spy", "showcase", "hockey", "wettessen", "football", "eiskunstlauf", "basketball", "takeshis-castle", "speed-schach", "climbing"]);

const kern = definiereRegelStempel<DirtySport>({
  feld: "dirtySport",
  envName: "OLY_DIRTY_SPORT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DIRTY_SPORT_VORGABE,
  zusatzAltWoerter: ["aus-sofort", "alt-sofort"],
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const dirtySportSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { dirtySport?: DirtySportStempel | null } | null };

function istDirtySpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.dirtySport?.ursprung === "neu";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DirtySport> | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DirtySportStempel = { ...stempel, ursprung: "neu" };
  if (JSON.stringify(gameState.seasonState.dirtySport) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, dirtySport: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt nur einen vorhandenen Stempel fort. Rein und idempotent. */
export function stempleDirtySport<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!istDirtySpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()));
}

/** NEUES SPIEL (einziger Weg zum Stempel). Ohne Schalter „neu“ passiert nichts. Rein und idempotent. */
export function stempleDirtySportNeuesSpiel<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  if (!gameState?.seasonState || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"));
}

/** Die Regel eines Spieltags. */
export function dirtySportFuer(gameState: Quelle, matchdayId?: string | null): DirtySport {
  if (!istDirtySpiel(gameState)) return "alt";
  const stempel = gameState?.seasonState?.dirtySport;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}

/** NOTBREMSE: „aus-sofort“ bzw. „alt-sofort“ schaltet jeden Rechenweg sofort auf alt. */
function notbremse(): boolean {
  const roh = (process.env.NEXT_PUBLIC_OLY_DIRTY_SPORT ?? process.env.OLY_DIRTY_SPORT ?? "").trim().toLowerCase();
  return roh === "aus-sofort" || roh === "alt-sofort";
}

/** Gilt der Baustein an diesem Spieltag (unabhängig von der Disziplin)? */
export function dirtySportAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return !notbremse() && dirtySportFuer(gameState, matchdayId) === "neu";
}

/** Frustausraster und Streit im eigenen Team (Menschen-Teil "frust"): nur dort, wo auch der Baustein läuft. */
export function frustAktivFuer(gameState: Quelle, matchdayId?: string | null): boolean {
  return dirtySportAktivFuer(gameState, matchdayId) && menschenTeilAktiv(gameState as Parameters<typeof menschenTeilAktiv>[0], "frust", matchdayId);
}

/** Kader-Umschlag: `formatByDisciplineId.dirtySport = "neu"` (dazu `frust`), nur für angeschlossene Disziplinen. */
export function dirtySportUmschlag(
  gameState: Quelle,
  disziplin: string | null | undefined,
  matchdayId?: string | null,
  angeschlossen: ReadonlySet<string> = DIRTY_SPORT_DISZIPLINEN,
): { dirtySport?: "neu"; frust?: "neu"; ausweichen?: "neu" } {
  const passt = disziplin === "alle" ? angeschlossen.size > 0 : Boolean(disziplin) && angeschlossen.has(disziplin as string);
  if (!passt || !dirtySportAktivFuer(gameState, matchdayId)) return {};
  // AUSWEICHEN (28.12., ausweichen.ts): eigener Stempel, nur zusammen mit dem Streit.
  const weicht = ausweichenAktivFuer(gameState as Parameters<typeof ausweichenAktivFuer>[0], disziplin as string, matchdayId);
  return {
    dirtySport: "neu",
    ...(frustAktivFuer(gameState, matchdayId) ? { frust: "neu" as const } : {}),
    ...(weicht ? { ausweichen: "neu" as const } : {}),
  };
}
