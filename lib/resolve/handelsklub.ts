/**
 * REGEL HANDELSKLUB (29.12., Stempel `handelsklub`): Klubs, deren Philosophie Gewinn und Kasse verlangt, verkaufen nur mit Gewinn, kaufen guenstig
 * und halten einen Kassensockel. Anlass und Zahlen: `docs/regeln/handelsklub.md`, Rechnung: `lib/finance/handelsklub.ts`.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleHandelsklubNeuesSpiel`) stempelt `neu`; Laden und Spieltag fuehren den Wert fort.
 * Rueckweg `OLY_HANDELSKLUB=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `handelsklubAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Handelsklub = "alt" | "neu";

export type HandelsklubWechsel = RegelWechsel<Handelsklub>;

/** `ursprung: "neu"` = das Spiel wurde mit der Handelsklub-Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type HandelsklubStempel = RegelStempel<Handelsklub> & { ursprung?: "neu" };

const kern = definiereRegelStempel<Handelsklub>({
  feld: "handelsklub",
  envName: "OLY_HANDELSKLUB",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: "neu",
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const handelsklubSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { handelsklub?: HandelsklubStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istHandelsklubSpiel = (gameState: Quelle) => gameState?.seasonState?.handelsklub?.ursprung === "neu";

/** Ein Spiel, das nie mit der Handelsklub-Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): Handelsklub => (istHandelsklubSpiel(gameState) ? kern.schalter() : "alt");

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<Handelsklub> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: HandelsklubStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = gameState.seasonState.handelsklub;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, handelsklub: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleHandelsklub<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || !istHandelsklubSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()), true);
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Manager-Spiele bleiben unberuehrt. */
export function stempleHandelsklubNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager" || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"), true);
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function handelsklubFuer(gameState: Quelle, matchdayId?: string | null): Handelsklub {
  const stempel = gameState?.seasonState?.handelsklub;
  if (!stempel) return "alt";
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt die Handelsklub-Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand und bei der Notbremse immer alt. */
export function handelsklubAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  const roh = (process.env["OLY_HANDELSKLUB"] ?? "").trim().toLowerCase();
  if (roh === "alt-sofort" || roh === "aus-sofort") return false;
  return handelsklubFuer(gameState, matchdayId) === "neu";
}
