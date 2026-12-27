/**
 * REGEL VORSTAND_ZIEL_POOL (27.12., Regeltext `docs/regeln/vorstand-ziele.md`, Rechnung `lib/board/ziel-pool.ts`).
 *
 * Saisonziel plus fuenf Ziele aus einem Pool von 20, jede Saison andere. NUR NEUE SPIELE (Muster `draftLaufzeit`): nur der Weg „neues Spiel“
 * stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Stempel fort und schalten nie von `alt` auf `neu`.
 *
 * SCHALTER `OLY_VORSTAND_ZIEL_POOL` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel fuer neue Spiele (Standard)
 *   "alt" | "aus" | "0" | "false"     neue Spiele ohne Pool; laufende Pool-Spiele ab dem naechsten gewerteten Spieltag wieder alt
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VorstandZielPool = "alt" | "neu";

export type VorstandZielPoolWechsel = RegelWechsel<VorstandZielPool>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VorstandZielPoolStempel = RegelStempel<VorstandZielPool> & { ursprung?: "neu" };

export const VORSTAND_ZIEL_POOL_VORGABE: VorstandZielPool = "neu";

const kern = definiereRegelStempel<VorstandZielPool>({
  feld: "vorstandZielPool",
  envName: "OLY_VORSTAND_ZIEL_POOL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORSTAND_ZIEL_POOL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorstandZielPoolSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vorstandZielPool?: VorstandZielPoolStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVorstandZielPoolSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vorstandZielPool?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VorstandZielPool {
  return istVorstandZielPoolSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vorstandZielPoolStempelNachLaden(gameState: Quelle, schalter?: VorstandZielPool): VorstandZielPoolStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VorstandZielPool> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VorstandZielPoolStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vorstandZielPool;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vorstandZielPool: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vorstandZielPool`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVorstandZielPool<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vorstandZielPoolStempelNachLaden(gameState as Quelle), istVorstandZielPoolSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVorstandZielPoolNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vorstandZielPool) && !istVorstandZielPoolSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vorstandZielPoolFuer(gameState: Quelle, matchdayId?: string | null): VorstandZielPool {
  const stempel = gameState?.seasonState?.vorstandZielPool;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt diese Regel? Ohne Spielstand immer nein. */
export function vorstandZielPoolAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  return vorstandZielPoolFuer(gameState, matchdayId) === "neu";
}
