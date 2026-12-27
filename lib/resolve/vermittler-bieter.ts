/**
 * REGEL VERMITTLER_BIETER (27.12., Paket KM4, Doku `docs/regeln/vermittler-bieter.md`): der Vermittler verkauft nur an echte Klubs, die sich
 * überbieten; Mindestpreis statt Würfel.
 *
 * Chris, 27.12.: „er muss ja einen Club finden, der den Spieler auch abnimmt.“
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_VERMITTLER_BIETER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `vermittlerBieterAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VermittlerBieter = "alt" | "neu";

export type VermittlerBieterWechsel = RegelWechsel<VermittlerBieter>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VermittlerBieterStempel = RegelStempel<VermittlerBieter> & { ursprung?: "neu" };

export const VERMITTLER_BIETER_VORGABE: VermittlerBieter = "neu";

const kern = definiereRegelStempel<VermittlerBieter>({
  feld: "vermittlerBieter",
  envName: "OLY_VERMITTLER_BIETER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERMITTLER_BIETER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vermittlerBieterSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vermittlerBieter?: VermittlerBieterStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVermittlerBieterSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vermittlerBieter?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VermittlerBieter {
  return istVermittlerBieterSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vermittlerBieterStempelNachLaden(gameState: Quelle, schalter?: VermittlerBieter): VermittlerBieterStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VermittlerBieter> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VermittlerBieterStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vermittlerBieter;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vermittlerBieter: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vermittlerBieter`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVermittlerBieter<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vermittlerBieterStempelNachLaden(gameState as Quelle), istVermittlerBieterSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVermittlerBieterNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vermittlerBieter) && !istVermittlerBieterSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vermittlerBieterFuer(gameState: Quelle, matchdayId?: string | null): VermittlerBieter {
  const stempel = gameState?.seasonState?.vermittlerBieter;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERMITTLER_BIETER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vermittlerBieterNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERMITTLER_BIETER"] ?? process.env["OLY_VERMITTLER_BIETER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vermittlerBieterAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vermittlerBieterNotbremse()) return false;
  return vermittlerBieterFuer(gameState, matchdayId) === "neu";
}
