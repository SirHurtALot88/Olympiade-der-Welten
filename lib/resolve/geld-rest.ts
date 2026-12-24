/**
 * REGEL GELD_REST (24.12., Doku `docs/regeln/geld-rest.md`).
 *
 * Chris, 24.12.: „Bei Faktor 1,00 bleibt die Summe aller Kassen beider Ligen gleich, bei 1,01 etwa +1 %“ und „sowas wie Tickets, Marketing und so, was runtergeht, das
 * entsprechend TV-Geld und die Sponsoren den Rest ausmachen müssen.“ Mit `neu` zahlen TV-Geld und feste Sponsoren genau den Rest:
 * Einnahmen beider Ligen = Kosten + (Faktor − 1) x Kassensumme, Liga 1 zu Liga 2 je Klub 1,75 zu 1. Rechnung: `lib/sponsors/geld-rest-modell.ts` (rein) und
 * `geld-rest-spielstand.ts` (Spielstand, Stichtag).
 *
 * WANN (Chris 24.12., Entscheidungskarte „Ab Saison 2“): neue Spiele ab Saison 1, laufende Spiele ab dem naechsten SAISONWECHSEL. Eine laufende Saison ohne Stempel bleibt
 * ganz `alt`, auch wenn noch kein Spieltag gewertet ist. Darum drei Wege: neues Spiel, Saisonwechsel, Laden/Spieltag.
 *
 * SCHALTER `OLY_GELD_REST` (Server): leer | "neu" = neue Regel; "alt" | "aus" = ab dem naechsten gewerteten Spieltag bzw. Saisonwechsel wieder alt; "alt-sofort" Notbremse.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type GeldRest = "alt" | "neu";

export type GeldRestWechsel = RegelWechsel<GeldRest>;

export type GeldRestStempel = RegelStempel<GeldRest>;

export const GELD_REST_VORGABE: GeldRest = "neu";

const kern = definiereRegelStempel<GeldRest>({
  feld: "geldRest",
  envName: "OLY_GELD_REST",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: GELD_REST_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
  neuErstAbSaisonwechsel: true,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const geldRestSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { geldRest?: GeldRestStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const saisonIdVon = (gs: Quelle): string | null => gs?.seasonState?.seasonId ?? gs?.season?.id ?? null;

function schreibe<T extends Stand>(gameState: T, stempel: GeldRestStempel): T {
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).geldRest;
  if (alt && JSON.stringify(alt) === JSON.stringify(stempel)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, geldRest: stempel } };
}

function neuerSaisonStempel(seasonId: string, format: GeldRest): GeldRestStempel {
  return { seasonId, wechsel: [{ ab: null, format }] };
}

/** NEUES SPIEL: die Regel gilt ab Saison 1 (Schalter des Servers). Rein und idempotent. */
export function stempleGeldRestNeuesSpiel<T extends Stand>(gameState: T): T {
  const seasonId = saisonIdVon(gameState as Quelle);
  if (!gameState?.seasonState || !seasonId) return gameState;
  return schreibe(gameState, neuerSaisonStempel(seasonId, kern.schalter()));
}

/** SAISONWECHSEL (auch eines laufenden Spiels): die neue Saison bekommt den Wert des Schalters. MUSS vor der Vorab-Zusage der Sponsoren laufen. */
export function stempleGeldRestSaisonwechsel<T extends Stand>(gameState: T): T {
  return stempleGeldRestNeuesSpiel(gameState);
}

/**
 * LADEN und SPIELTAG: hat die laufende Saison einen Stempel, gilt er (nur der Rueckweg wirkt noch, nie von `alt` auf `neu`). Ein Stempel einer frueheren Saison heisst
 * Saisonwechsel (Schalter). Ganz ohne Stempel ist es ein Spielstand von vor der Regel: die laufende Saison bleibt `alt`.
 */
export function stempleGeldRest<T extends Stand>(gameState: T): T {
  const quelle = gameState as Quelle;
  const seasonId = saisonIdVon(quelle);
  if (!gameState?.seasonState || !seasonId) return gameState;
  const stempel = quelle?.seasonState?.geldRest;
  if (!stempel) return schreibe(gameState, neuerSaisonStempel(seasonId, "alt"));
  if (stempel.seasonId !== seasonId) return schreibe(gameState, neuerSaisonStempel(seasonId, kern.schalter()));
  const nach = kern.stempelNachLaden(quelle, kern.schalter());
  if (!nach || (stempel.wechsel.at(-1)?.format === "alt" && nach.wechsel.at(-1)?.format === "neu")) return gameState;
  return schreibe(gameState, nach);
}

/** NOTBREMSE `OLY_GELD_REST=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function geldRestNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_GELD_REST"] ?? process.env["OLY_GELD_REST"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne Stempel der laufenden Saison immer `alt`. */
export function geldRestFuer(gameState: RegelStempelQuelle | null | undefined, matchdayId?: string | null): GeldRest {
  const quelle = gameState as Quelle | null | undefined;
  const stempel = quelle?.seasonState?.geldRest;
  if (!quelle || !stempel || stempel.seasonId !== saisonIdVon(quelle) || geldRestNotbremse()) return "alt";
  return kern.fuer(quelle, matchdayId);
}
