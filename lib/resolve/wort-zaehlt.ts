/**
 * REGEL WORT_ZAEHLT (28.12., Doku `docs/regeln/wort-zaehlt.md`, Logik `lib/morale/wort-zaehlt.ts`).
 *
 *   "neu"  Jeder Vertrag traegt eine Kaderrolle; Sperre und Verletzung brechen kein Wort; ein schwaecher gewordener Spieler
 *          fragt nach; beim Abgang wird der wichtigste Grund gemerkt.
 *   "alt"  wie bisher.
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`). Rueckweg `OLY_WORT_ZAEHLT=alt` (ab dem naechsten
 * gewerteten Spieltag). Abfrage nur `wortZaehltAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WortZaehlt = "alt" | "neu";

export type WortZaehltWechsel = RegelWechsel<WortZaehlt>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type WortZaehltStempel = RegelStempel<WortZaehlt> & { ursprung?: "neu" };

export const WORT_ZAEHLT_VORGABE: WortZaehlt = "neu";

const kern = definiereRegelStempel<WortZaehlt>({
  feld: "wortZaehlt",
  envName: "OLY_WORT_ZAEHLT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WORT_ZAEHLT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const wortZaehltSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { wortZaehlt?: WortZaehltStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istWortSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.wortZaehlt?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): WortZaehlt => (istWortSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function wortZaehltStempelNachLaden(gameState: Quelle, schalter?: WortZaehlt): WortZaehltStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<WortZaehlt> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { wortZaehlt?: WortZaehltStempel | null }).wortZaehlt;
  const neu: WortZaehltStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wortZaehlt: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.wortZaehlt`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleWortZaehlt<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, wortZaehltStempelNachLaden(gameState as Quelle), istWortSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleWortZaehltNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.wortZaehlt) && !istWortSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function wortZaehltFuer(gameState: Quelle, matchdayId?: string | null): WortZaehlt {
  const stempel = gameState?.seasonState?.wortZaehlt;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt „Das Wort zaehlt“? */
export function wortZaehltAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return Boolean(gameState) && wortZaehltFuer(gameState!, matchdayId) === "neu";
}
