/**
 * REGEL KI_GELD_NUTZEN (22.12., Doku `docs/regeln/ki-geld-nutzen.md`).
 *
 * Anlass, Chris 22.12.: „warum haben die überhaupt erst so viel in der Kasse? Die könnten Gebäude bauen und es sind doch die wenigsten Teams, die sich wirklich so einen hohen Sicherheitspuffer hinlegen wollen.“
 * KI-Klubs geben ihr Geld aus: Kaderziel 16 plus Entwicklungsplätze, Verkaufserlöse im selben Fenster wieder anlegen, Überschuss in Gebäude, Rücklage je GM-Charakter.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KI_GELD=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiGeldNutzenAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiGeldNutzen = "alt" | "neu";

export type KiGeldNutzenWechsel = RegelWechsel<KiGeldNutzen>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiGeldNutzenStempel = RegelStempel<KiGeldNutzen> & { ursprung?: "neu" };

export const KI_GELD_NUTZEN_VORGABE: KiGeldNutzen = "neu";

const kern = definiereRegelStempel<KiGeldNutzen>({
  feld: "kiGeldNutzen",
  envName: "OLY_KI_GELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_GELD_NUTZEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiGeldNutzenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiGeldNutzen?: KiGeldNutzenStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiGeldNutzenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiGeldNutzen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiGeldNutzen {
  return istKiGeldNutzenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiGeldNutzenStempelNachLaden(gameState: Quelle, schalter?: KiGeldNutzen): KiGeldNutzenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiGeldNutzen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiGeldNutzenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiGeldNutzen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiGeldNutzen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiGeldNutzen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiGeldNutzen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiGeldNutzenStempelNachLaden(gameState as Quelle), istKiGeldNutzenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiGeldNutzenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiGeldNutzen) && !istKiGeldNutzenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiGeldNutzenFuer(gameState: Quelle, matchdayId?: string | null): KiGeldNutzen {
  const stempel = gameState?.seasonState?.kiGeldNutzen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_GELD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiGeldNutzenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_GELD"] ?? process.env["OLY_KI_GELD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiGeldNutzenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiGeldNutzenNotbremse()) return false;
  return kiGeldNutzenFuer(gameState, matchdayId) === "neu";
}
