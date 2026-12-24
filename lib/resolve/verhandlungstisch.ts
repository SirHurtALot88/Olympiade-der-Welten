/**
 * REGEL VERHANDLUNGSTISCH (24.12., Scheibe 1; Regeltext `docs/regeln/verhandlungstisch.md`, Kern `lib/finance/verhandlungstisch.ts`).
 *
 * Anlass, Chris 24.12.: „nee nicht mit so einzelnen punkten sondern so ein verhandlungsmenü wie bei civilization wo man einzelne punkte
 * hinzufügen kann oder bie warhammer total war … modular bauen“, Mockup „Verhandlungstisch“ abgenommen mit „ja genau so!“.
 *
 * NUR NEUE SPIELE (Muster `vorstandRegler`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort
 * und schalten nie von `alt` auf `neu`. Rückweg `OLY_VERHANDLUNGSTISCH=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `verhandlungstischAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Verhandlungstisch = "alt" | "neu";

export type VerhandlungstischWechsel = RegelWechsel<Verhandlungstisch>;

/** `ursprung: "neu"` = das Spiel wurde mit Verhandlungstisch angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerhandlungstischStempel = RegelStempel<Verhandlungstisch> & { ursprung?: "neu" };

export const VERHANDLUNGSTISCH_VORGABE: Verhandlungstisch = "neu";

const kern = definiereRegelStempel<Verhandlungstisch>({
  feld: "verhandlungstisch",
  envName: "OLY_VERHANDLUNGSTISCH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNGSTISCH_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungstischSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verhandlungstisch?: VerhandlungstischStempel | null } | null };

function istTischSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verhandlungstisch?.ursprung === "neu";
}

/** Ein Spiel, das nie mit Verhandlungstisch angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Verhandlungstisch {
  return istTischSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verhandlungstischStempelNachLaden(gameState: Quelle, schalter?: Verhandlungstisch): VerhandlungstischStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Verhandlungstisch> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerhandlungstischStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verhandlungstisch;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungstisch: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verhandlungstisch`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerhandlungstisch<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verhandlungstischStempelNachLaden(gameState as Quelle), istTischSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerhandlungstischNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verhandlungstisch) && !istTischSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verhandlungstischFuer(gameState: Quelle, matchdayId?: string | null): Verhandlungstisch {
  const stempel = gameState?.seasonState?.verhandlungstisch;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERHANDLUNGSTISCH=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verhandlungstischNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNGSTISCH"] ?? process.env["OLY_VERHANDLUNGSTISCH"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Verhandlungstisch-Stempel? Ohne Spielstand (null) und bei Notbremse immer nein. */
export function verhandlungstischAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verhandlungstischNotbremse()) return false;
  return verhandlungstischFuer(gameState, matchdayId) === "neu";
}
