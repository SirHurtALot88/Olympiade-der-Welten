/**
 * REGEL KADERGELD_OHNE_BAU (23.12., Doku `docs/regeln/kadergeld-ohne-bau.md`).
 *
 * Das Extrageld, das der Vorstand zusaetzlich fuer offene Kaderplaetze freigibt (Kaderpflicht-Freigabe), ist fuer Spieler da: Gebaeude und Arena duerfen es nicht ausgeben
 * ("fuer Gebaeude und Verlaengerungen gilt die Quote unveraendert", die Pruefung liess es trotzdem zu).
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KADERGELD_OHNE_BAU=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kadergeldOhneBauAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KadergeldOhneBau = "alt" | "neu";

export type KadergeldOhneBauWechsel = RegelWechsel<KadergeldOhneBau>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KadergeldOhneBauStempel = RegelStempel<KadergeldOhneBau> & { ursprung?: "neu" };

export const KADERGELD_OHNE_BAU_VORGABE: KadergeldOhneBau = "neu";

const kern = definiereRegelStempel<KadergeldOhneBau>({
  feld: "kadergeldOhneBau",
  envName: "OLY_KADERGELD_OHNE_BAU",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KADERGELD_OHNE_BAU_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kadergeldOhneBauSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kadergeldOhneBau?: KadergeldOhneBauStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKadergeldOhneBauSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kadergeldOhneBau?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KadergeldOhneBau {
  return istKadergeldOhneBauSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kadergeldOhneBauStempelNachLaden(gameState: Quelle, schalter?: KadergeldOhneBau): KadergeldOhneBauStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KadergeldOhneBau> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KadergeldOhneBauStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kadergeldOhneBau;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kadergeldOhneBau: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kadergeldOhneBau`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKadergeldOhneBau<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kadergeldOhneBauStempelNachLaden(gameState as Quelle), istKadergeldOhneBauSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKadergeldOhneBauNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kadergeldOhneBau) && !istKadergeldOhneBauSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kadergeldOhneBauFuer(gameState: Quelle, matchdayId?: string | null): KadergeldOhneBau {
  const stempel = gameState?.seasonState?.kadergeldOhneBau;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KADERGELD_OHNE_BAU=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kadergeldOhneBauNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KADERGELD_OHNE_BAU"] ?? process.env["OLY_KADERGELD_OHNE_BAU"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kadergeldOhneBauAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kadergeldOhneBauNotbremse()) return false;
  return kadergeldOhneBauFuer(gameState, matchdayId) === "neu";
}
