/**
 * REGEL KLUB_GELDPLAN (29.12., Stempel `klubGeldplan`): EIN Geldplan je KI-Klub, den alle Geldentscheidungen fragen, dazu Schuldendeckel,
 * halbierte Zinsen und Verkaufen statt Nachleihen. Anlass, Chris-Wortlaut und Zahlen: `docs/regeln/klub-geldplan.md`.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleKlubGeldplanNeuesSpiel`) stempelt `neu`; Laden und Spieltag fuehren den Wert fort.
 * Rueckweg `OLY_GELD_PLAN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `klubGeldplanAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubGeldplanRegel = "alt" | "neu";

export type KlubGeldplanWechsel = RegelWechsel<KlubGeldplanRegel>;

/** `ursprung: "neu"` = das Spiel wurde mit dem Geldplan angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlubGeldplanStempel = RegelStempel<KlubGeldplanRegel> & { ursprung?: "neu" };

const kern = definiereRegelStempel<KlubGeldplanRegel>({
  feld: "klubGeldplan",
  envName: "OLY_GELD_PLAN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: "neu",
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubGeldplanSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubGeldplan?: KlubGeldplanStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istGeldplanSpiel = (gameState: Quelle) => gameState?.seasonState?.klubGeldplan?.ursprung === "neu";

/** Ein Spiel, das nie mit dem Geldplan angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): KlubGeldplanRegel => (istGeldplanSpiel(gameState) ? kern.schalter() : "alt");

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<KlubGeldplanRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlubGeldplanStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = gameState.seasonState.klubGeldplan;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubGeldplan: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubGeldplan<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || !istGeldplanSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, kern.schalter()), true);
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Manager-Spiele bleiben unberuehrt. */
export function stempleKlubGeldplanNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager" || kern.schalter() !== "neu") return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"), true);
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klubGeldplanFuer(gameState: Quelle, matchdayId?: string | null): KlubGeldplanRegel {
  const stempel = gameState?.seasonState?.klubGeldplan;
  if (!stempel) return "alt";
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt der Geldplan? EINE Frage fuer alle Rechenstellen; ohne Spielstand und bei der Notbremse immer alt. */
export function klubGeldplanAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  const roh = (process.env["OLY_GELD_PLAN"] ?? "").trim().toLowerCase();
  if (roh === "alt-sofort" || roh === "aus-sofort") return false;
  return klubGeldplanFuer(gameState, matchdayId) === "neu";
}
