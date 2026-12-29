/**
 * REGEL KI_VERTRAGS_MASS (28.12.). Doku: `docs/regeln/vertrags-mitte.md`, Abschnitt „Maß halten“.
 *
 *   "neu"  KI-Klubs sagen ein Vertragsgespräch nur zu, wenn sie den Spieler wirklich verlängern würden, und verlängern nicht über ihre
 *          festen Einnahmen hinaus (Gehaltssumme der nächsten Saison; Rücklagen zählen, Wichtige zuerst)
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE (Muster `ursprung`). Rueckweg `OLY_KI_VERTRAGS_MASS=alt` (ab dem naechsten gewerteten Spieltag).
 * Abfrage nur `kiVertragsMassFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiVertragsMass = "alt" | "neu";

export type KiVertragsMassWechsel = RegelWechsel<KiVertragsMass>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die neue von laufenden Spielen trennt). */
export type KiVertragsMassStempel = RegelStempel<KiVertragsMass> & { ursprung?: "neu" };

export const KI_VERTRAGS_MASS_VORGABE: KiVertragsMass = "neu";

const kern = definiereRegelStempel<KiVertragsMass>({
  feld: "kiVertragsMass",
  envName: "OLY_KI_VERTRAGS_MASS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_VERTRAGS_MASS_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiVertragsMassSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiVertragsMass?: KiVertragsMassStempel | null } | null };

function istNeuesSpielMitRegel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiVertragsMass?.ursprung === "neu";
}

/** Laufende Spiele bleiben `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiVertragsMass {
  return istNeuesSpielMitRegel(gameState) ? kern.schalter() : "alt";
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiVertragsMass> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiVertragsMassStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const vorher = gameState.seasonState.kiVertragsMass;
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiVertragsMass: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiVertragsMass<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  return schreibe(gameState, kern.stempelNachLaden(quelle, wirksamerSchalter(quelle)), istNeuesSpielMitRegel(quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiVertragsMassNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const quelle = gameState as Quelle;
  const schonAlt = Boolean(gameState.seasonState.kiVertragsMass) && !istNeuesSpielMitRegel(quelle);
  return schreibe(gameState, kern.stempelNachLaden(quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: markierte Spiele nach Schalter, sonst `alt`. */
export function kiVertragsMassFuer(gameState: Quelle, matchdayId?: string | null): KiVertragsMass {
  const stempel = gameState?.seasonState?.kiVertragsMass;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
