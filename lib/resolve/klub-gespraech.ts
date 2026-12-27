/**
 * REGEL KLUB_GESPRAECH (27.12., Paket KM5, Doku `docs/regeln/klub-gespraech.md`).
 *
 * Chris (27.12.): Mit anderen Klubs reden wie in Civilization; Gefallen statt Geld, Scouting-Wissen als Verhandlungsware.
 * Gilt nur zusammen mit dem Manager-Gedächtnis (`klubGedaechtnis`), sonst hätte ein Bruch keine Folge.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KLUB_GESPRAECH=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `klubGespraechAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { klubGedaechtnisAktivFuer } from "@/lib/resolve/klub-gedaechtnis";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubGespraech = "alt" | "neu";

export type KlubGespraechWechsel = RegelWechsel<KlubGespraech>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlubGespraechStempel = RegelStempel<KlubGespraech> & { ursprung?: "neu" };

export const KLUB_GESPRAECH_VORGABE: KlubGespraech = "neu";

const kern = definiereRegelStempel<KlubGespraech>({
  feld: "klubGespraech",
  envName: "OLY_KLUB_GESPRAECH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_GESPRAECH_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubGespraechSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubGespraech?: KlubGespraechStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKlubGespraechSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klubGespraech?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KlubGespraech {
  return istKlubGespraechSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function klubGespraechStempelNachLaden(gameState: Quelle, schalter?: KlubGespraech): KlubGespraechStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlubGespraech> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlubGespraechStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klubGespraech;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubGespraech: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.klubGespraech`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubGespraech<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, klubGespraechStempelNachLaden(gameState as Quelle), istKlubGespraechSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlubGespraechNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klubGespraech) && !istKlubGespraechSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klubGespraechFuer(gameState: Quelle, matchdayId?: string | null): KlubGespraech {
  const stempel = gameState?.seasonState?.klubGespraech;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KLUB_GESPRAECH=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function klubGespraechNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLUB_GESPRAECH"] ?? process.env["OLY_KLUB_GESPRAECH"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function klubGespraechAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || klubGespraechNotbremse()) return false;
  return klubGespraechFuer(gameState, matchdayId) === "neu" && klubGedaechtnisAktivFuer(gameState as never, matchdayId);
}
