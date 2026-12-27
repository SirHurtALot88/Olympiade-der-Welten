/**
 * REGEL KI_BEOBACHTER (27.12., Paket K3 bzw. M14, Doku `docs/regeln/ki-beobachter.md`): ein KI-Klub, der einen Spieler wirklich will, lässt nach einer
 * Absage nicht locker (mehr Geld, Tauschspieler, nächstes Fenster) oder sagt sichtbar ab und sieht sich anderswo um.
 *
 * Chris, 27.12.: „Pirate Crew legt nach, weil ich Along abgelehnt habe. Das ist zum Beispiel gut, weil das so eine Dynamik zeigt, dass sie ihn wirklich
 * haben wollen“.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KI_BEOBACHTER=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiBeobachterAktivFuer(gameState)`.
 * Die Regel steht in `seasonState.kiBeobachter`, die offenen Absagen in `seasonState.kiNachfassen`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiBeobachter = "alt" | "neu";

export type KiBeobachterWechsel = RegelWechsel<KiBeobachter>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiBeobachterStempel = RegelStempel<KiBeobachter> & { ursprung?: "neu" };

export const KI_BEOBACHTER_VORGABE: KiBeobachter = "neu";

const kern = definiereRegelStempel<KiBeobachter>({
  feld: "kiBeobachter",
  envName: "OLY_KI_BEOBACHTER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_BEOBACHTER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiBeobachterSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiBeobachter?: KiBeobachterStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiBeobachterSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiBeobachter?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiBeobachter {
  return istKiBeobachterSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiBeobachterStempelNachLaden(gameState: Quelle, schalter?: KiBeobachter): KiBeobachterStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiBeobachter> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiBeobachterStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiBeobachter;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiBeobachter: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiBeobachter`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiBeobachter<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiBeobachterStempelNachLaden(gameState as Quelle), istKiBeobachterSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiBeobachterNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiBeobachter) && !istKiBeobachterSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiBeobachterFuer(gameState: Quelle, matchdayId?: string | null): KiBeobachter {
  const stempel = gameState?.seasonState?.kiBeobachter;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_BEOBACHTER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiBeobachterNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_BEOBACHTER"] ?? process.env["OLY_KI_BEOBACHTER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiBeobachterAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiBeobachterNotbremse()) return false;
  return kiBeobachterFuer(gameState, matchdayId) === "neu";
}
