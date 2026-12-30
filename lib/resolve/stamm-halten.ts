/**
 * REGEL STAMM_HALTEN (29.12., Doku `docs/regeln/stamm-halten.md`, Kern `lib/contracts/stamm-halten.ts`): KI-Klubs verlieren wertvolle Spieler seltener
 * ablösefrei. NUR NEUE SPIELE. Rückweg `OLY_STAMM_HALTEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `stammHaltenAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StammHaltenRegel = "alt" | "neu";

export type StammHaltenWechsel = RegelWechsel<StammHaltenRegel>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type StammHaltenStempel = RegelStempel<StammHaltenRegel> & { ursprung?: "neu" };

const kern = definiereRegelStempel<StammHaltenRegel>({
  feld: "stammHalten",
  envName: "OLY_STAMM_HALTEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: "neu",
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const stammHaltenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { stammHalten?: StammHaltenStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istStammHaltenSpiel = (gameState: Quelle) => gameState?.seasonState?.stammHalten?.ursprung === "neu";

/** Ein Spiel, das nie mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): StammHaltenRegel => (istStammHaltenSpiel(gameState) ? kern.schalter() : "alt");

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<StammHaltenRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: StammHaltenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = gameState.seasonState.stammHalten;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, stammHalten: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleStammHalten<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || !istStammHaltenSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()), true);
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Manager-Spiele bleiben unberuehrt. */
export function stempleStammHaltenNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager" || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"), true);
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function stammHaltenFuer(gameState: Quelle, matchdayId?: string | null): StammHaltenRegel {
  const stempel = gameState?.seasonState?.stammHalten;
  if (!stempel) return "alt";
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand und bei der Notbremse immer alt. */
export function stammHaltenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  const roh = (process.env["OLY_STAMM_HALTEN"] ?? "").trim().toLowerCase();
  if (roh === "alt-sofort" || roh === "aus-sofort") return false;
  return stammHaltenFuer(gameState, matchdayId) === "neu";
}
