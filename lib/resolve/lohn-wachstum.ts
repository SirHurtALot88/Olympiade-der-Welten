/**
 * REGEL LOHN_WACHSTUM (24.12., Scheibe 1c, Doku `docs/regeln/geld-rest.md`, „Leichtes Wachstum“).
 *
 * Chris, 24.12.: „die wirtschaft müsste eher leicht anstiegen + transfers on top“. Die Lohnhoehe NEUER Vertraege (Kauf, Verlaengerung, Angebot, Auslandsklubs)
 * waechst um 1,5 % je Saison; bestehende Vertraege behalten ihr Gehalt. TV-Geld und Sponsoren ziehen ueber die Kosten der Geldregel mit, dazu 25 % Grundlinie als
 * Sicherung nach unten (`lib/sponsors/geld-rest-spielstand.ts`).
 *
 * WIRKT NUR MIT der Geldregel `geldRest` (ohne sie stiegen die Gehaelter, ohne dass die Einnahmen folgen). Gilt wie sie: neue Spiele ab Saison 1, laufende ab dem
 * naechsten Saisonwechsel; die laufende Saison bleibt unveraendert. `seasonState.lohnWachstumBasis` = die letzte Saison mit Lohnhoehe 1 (neues Spiel: Saison 1,
 * laufendes Spiel: die Saison vor dem Wechsel); jede Saison danach hebt die Hoehe um eine Stufe.
 *
 * SCHALTER `OLY_LOHN_WACHSTUM` (Server): leer | "neu" = neue Regel; "alt" | "aus" = ab dem naechsten gewerteten Spieltag bzw. Saisonwechsel wieder ohne Wachstum
 * (unterschriebene Vertraege bleiben); "alt-sofort" Notbremse.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { geldRestFuer } from "@/lib/resolve/geld-rest";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { lohnWachstumFaktor } from "@/lib/sponsors/geld-rest-modell";

export type LohnWachstum = "alt" | "neu";

export type LohnWachstumWechsel = RegelWechsel<LohnWachstum>;

export type LohnWachstumStempel = RegelStempel<LohnWachstum>;

export const LOHN_WACHSTUM_VORGABE: LohnWachstum = "neu";

const kern = definiereRegelStempel<LohnWachstum>({
  feld: "lohnWachstum",
  envName: "OLY_LOHN_WACHSTUM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LOHN_WACHSTUM_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const lohnWachstumSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { lohnWachstum?: LohnWachstumStempel | null; lohnWachstumBasis?: number | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const saisonIdVon = (gs: Quelle): string | null => gs?.seasonState?.seasonId ?? gs?.season?.id ?? null;

/** Schreibt den Stempel; die Basis wird beim ersten Stempel mit `neu` festgehalten und bleibt dann. */
function schreibe<T extends Stand>(gameState: T, stempel: LohnWachstumStempel, basisBeimStart: number): T {
  const zustand = gameState.seasonState as unknown as Record<string, unknown>;
  const basis = (zustand.lohnWachstumBasis as number | null | undefined) ?? (stempel.wechsel.at(-1)?.format === "neu" ? basisBeimStart : null);
  if (zustand.lohnWachstum && JSON.stringify(zustand.lohnWachstum) === JSON.stringify(stempel) && (zustand.lohnWachstumBasis ?? null) === basis) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, lohnWachstum: stempel, ...(basis == null ? {} : { lohnWachstumBasis: basis }) } };
}

function neuerSaisonStempel(seasonId: string, format: LohnWachstum): LohnWachstumStempel {
  return { seasonId, wechsel: [{ ab: null, format }] };
}

/** NEUES SPIEL: die Regel gilt ab Saison 1, Lohnhoehe 1 in dieser Saison. Rein und idempotent. */
export function stempleLohnWachstumNeuesSpiel<T extends Stand>(gameState: T): T {
  const seasonId = saisonIdVon(gameState as Quelle);
  if (!gameState?.seasonState || !seasonId) return gameState;
  return schreibe(gameState, neuerSaisonStempel(seasonId, kern.schalter()), parseSeasonNumber(seasonId));
}

/** SAISONWECHSEL: die neue Saison bekommt den Wert des Schalters; beim ersten Mal war die Vorsaison die Basis. MUSS vor der Vorab-Schaetzung der Geldregel laufen. */
export function stempleLohnWachstumSaisonwechsel<T extends Stand>(gameState: T): T {
  const seasonId = saisonIdVon(gameState as Quelle);
  if (!gameState?.seasonState || !seasonId) return gameState;
  return schreibe(gameState, neuerSaisonStempel(seasonId, kern.schalter()), parseSeasonNumber(seasonId) - 1);
}

/**
 * LADEN und SPIELTAG (wie `stempleGeldRest`): hat die laufende Saison einen Stempel, gilt er (nur der Rueckweg wirkt noch, nie von `alt` auf `neu`). Ein Stempel einer
 * frueheren Saison heisst Saisonwechsel. Ganz ohne Stempel ist es ein Spielstand von vor der Regel: die laufende Saison bleibt `alt`.
 */
export function stempleLohnWachstum<T extends Stand>(gameState: T): T {
  const quelle = gameState as Quelle;
  const seasonId = saisonIdVon(quelle);
  if (!gameState?.seasonState || !seasonId) return gameState;
  const stempel = quelle?.seasonState?.lohnWachstum;
  if (!stempel) return schreibe(gameState, neuerSaisonStempel(seasonId, "alt"), parseSeasonNumber(seasonId));
  if (stempel.seasonId !== seasonId) return stempleLohnWachstumSaisonwechsel(gameState);
  const nach = kern.stempelNachLaden(quelle, kern.schalter());
  if (!nach || (stempel.wechsel.at(-1)?.format === "alt" && nach.wechsel.at(-1)?.format === "neu")) return gameState;
  return schreibe(gameState, nach, parseSeasonNumber(seasonId));
}

/** NOTBREMSE `OLY_LOHN_WACHSTUM=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function lohnWachstumNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_LOHN_WACHSTUM"] ?? process.env["OLY_LOHN_WACHSTUM"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne Stempel der laufenden Saison oder ohne Geldregel immer `alt`. */
export function lohnWachstumFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): LohnWachstum {
  const quelle = gameState as Quelle | null | undefined;
  const stempel = quelle?.seasonState?.lohnWachstum;
  if (!quelle || !stempel || stempel.seasonId !== saisonIdVon(quelle) || lohnWachstumNotbremse()) return "alt";
  if (geldRestFuer(quelle, matchdayId) !== "neu") return "alt";
  return kern.fuer(quelle, matchdayId);
}

/** Wie viele Lohnstufen diese Saison ueber der Basis liegt (0 ohne die Regel). */
export function lohnWachstumStufenFuer(gameState: RegelStempelQuelle | null | undefined): number {
  if (lohnWachstumFuer(gameState) !== "neu") return 0;
  const quelle = gameState as Quelle;
  const seasonId = saisonIdVon(quelle);
  const basis = quelle.seasonState?.lohnWachstumBasis;
  if (!seasonId || typeof basis !== "number" || !Number.isFinite(basis)) return 0;
  return Math.max(0, parseSeasonNumber(seasonId) - basis);
}

/** Der Faktor auf das Gehalt eines NEUEN Vertrags in dieser Saison (1 ohne die Regel). */
export function lohnWachstumFaktorFuer(gameState: RegelStempelQuelle | null | undefined): number {
  return lohnWachstumFaktor(lohnWachstumStufenFuer(gameState));
}
