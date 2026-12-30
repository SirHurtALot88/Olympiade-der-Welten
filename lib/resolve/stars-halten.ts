/**
 * REGEL STARS_HALTEN (29.12., Doku `docs/regeln/stars-halten.md`).
 *
 * KI-Klubs halten ihre Stars (Laufzeiten staffeln, frueh verlaengern oder gut verkaufen), kaufen gezielt im Ausland ein und bieten unter unseren Klubs nicht ueber 1,3 x Marktwert (Stars 1,5 x).
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_STARS_HALTEN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `starsHaltenAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type StarsHalten = "alt" | "neu";

export type StarsHaltenWechsel = RegelWechsel<StarsHalten>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type StarsHaltenStempel = RegelStempel<StarsHalten> & { ursprung?: "neu" };

export const STARS_HALTEN_VORGABE: StarsHalten = "neu";

const kern = definiereRegelStempel<StarsHalten>({
  feld: "starsHalten",
  envName: "OLY_STARS_HALTEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: STARS_HALTEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const starsHaltenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { starsHalten?: StarsHaltenStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istStarsHaltenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.starsHalten?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): StarsHalten {
  return istStarsHaltenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function starsHaltenStempelNachLaden(gameState: Quelle, schalter?: StarsHalten): StarsHaltenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<StarsHalten> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: StarsHaltenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).starsHalten;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, starsHalten: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.starsHalten`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleStarsHalten<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, starsHaltenStempelNachLaden(gameState as Quelle), istStarsHaltenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleStarsHaltenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.starsHalten) && !istStarsHaltenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function starsHaltenFuer(gameState: Quelle, matchdayId?: string | null): StarsHalten {
  const stempel = gameState?.seasonState?.starsHalten;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_STARS_HALTEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function starsHaltenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_STARS_HALTEN"] ?? process.env["OLY_STARS_HALTEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function starsHaltenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || starsHaltenNotbremse()) return false;
  return starsHaltenFuer(gameState, matchdayId) === "neu";
}
