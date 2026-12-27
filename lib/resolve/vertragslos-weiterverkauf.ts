/**
 * REGEL VERTRAGSLOS_WEITERVERKAUF (27.12., Doku `docs/regeln/vertragslos-weiterverkauf.md`): wer vertragslos geholt wurde und im selben oder nächsten Fenster
 * ohne Entwicklung weitergeht, bringt von KI-Klubs höchstens das, was er gekostet hat (Handgeld). Sonst ist „holen und sofort verkaufen“ eine Geldmaschine.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleVertragslosWeiterverkaufNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort
 * und schalten NIE von `alt` auf `neu`. Rückweg `OLY_VERTRAGSLOS_WEITERVERKAUF=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VertragslosWeiterverkauf = "alt" | "neu";

export type VertragslosWeiterverkaufWechsel = RegelWechsel<VertragslosWeiterverkauf>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VertragslosWeiterverkaufStempel = RegelStempel<VertragslosWeiterverkauf> & { ursprung?: "neu" };

export const VERTRAGSLOS_WEITERVERKAUF_VORGABE: VertragslosWeiterverkauf = "neu";

const kern = definiereRegelStempel<VertragslosWeiterverkauf>({
  feld: "vertragslosWeiterverkauf",
  envName: "OLY_VERTRAGSLOS_WEITERVERKAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERTRAGSLOS_WEITERVERKAUF_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vertragslosWeiterverkaufSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vertragslosWeiterverkauf?: VertragslosWeiterverkaufStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVertragslosWeiterverkaufSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vertragslosWeiterverkauf?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VertragslosWeiterverkauf {
  return istVertragslosWeiterverkaufSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vertragslosWeiterverkaufStempelNachLaden(gameState: Quelle, schalter?: VertragslosWeiterverkauf): VertragslosWeiterverkaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VertragslosWeiterverkauf> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VertragslosWeiterverkaufStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vertragslosWeiterverkauf;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vertragslosWeiterverkauf: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vertragslosWeiterverkauf`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVertragslosWeiterverkauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vertragslosWeiterverkaufStempelNachLaden(gameState as Quelle), istVertragslosWeiterverkaufSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVertragslosWeiterverkaufNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vertragslosWeiterverkauf) && !istVertragslosWeiterverkaufSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vertragslosWeiterverkaufFuer(gameState: Quelle, matchdayId?: string | null): VertragslosWeiterverkauf {
  const stempel = gameState?.seasonState?.vertragslosWeiterverkauf;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERTRAGSLOS_WEITERVERKAUF=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vertragslosWeiterverkaufNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERTRAGSLOS_WEITERVERKAUF"] ?? process.env["OLY_VERTRAGSLOS_WEITERVERKAUF"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt hier die Grenze beim Weiterverkauf Vertragsloser? EINE Frage für alle Rechenstellen; ohne Spielstand und bei Notbremse nie. */
export function vertragslosWeiterverkaufAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vertragslosWeiterverkaufNotbremse()) return false;
  return vertragslosWeiterverkaufFuer(gameState, matchdayId) === "neu";
}
