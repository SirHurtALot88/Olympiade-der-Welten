/**
 * REGEL LEIHE (27.12., Paket KM6, Doku `docs/regeln/leihe.md`).
 *
 * Leihe mit Kaufoption zwischen Klubs, für Menschen und KI. NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und
 * Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`. Rückweg `OLY_LEIHE=alt` (ab dem nächsten gewerteten Spieltag keine neuen
 * Leihen), Notbremse `alt-sofort`. Laufende Leihen enden in jedem Fall wie vereinbart. Abfrage nur `leiheAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Leihe = "alt" | "neu";

export type LeiheWechsel = RegelWechsel<Leihe>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LeiheStempel = RegelStempel<Leihe> & { ursprung?: "neu" };

export const LEIHE_VORGABE: Leihe = "neu";

const kern = definiereRegelStempel<Leihe>({
  feld: "leihe",
  envName: "OLY_LEIHE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LEIHE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const leiheSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { leihe?: LeiheStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLeiheSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.leihe?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Leihe {
  return istLeiheSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function leiheStempelNachLaden(gameState: Quelle, schalter?: Leihe): LeiheStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Leihe> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LeiheStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).leihe;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, leihe: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.leihe`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLeihe<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, leiheStempelNachLaden(gameState as Quelle), istLeiheSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLeiheNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.leihe) && !istLeiheSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function leiheFuer(gameState: Quelle, matchdayId?: string | null): Leihe {
  const stempel = gameState?.seasonState?.leihe;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_LEIHE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function leiheNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_LEIHE"] ?? process.env["OLY_LEIHE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function leiheAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || leiheNotbremse()) return false;
  return leiheFuer(gameState, matchdayId) === "neu";
}
