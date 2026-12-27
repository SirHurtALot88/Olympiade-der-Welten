/**
 * REGEL ZU_HABEN (27.12., Doku `docs/regeln/zu-haben.md`): Klubs bieten einem Menschen-Team in jeder Marktwoche höchstens drei passende Spieler von ihrer Transferliste an.
 *
 * Ziel: Schnäppchen schlagen und Spieler entdecken, die man sonst nicht angeschaut hätte.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleZuHabenNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rückweg `OLY_ZU_HABEN=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ZuHaben = "alt" | "neu";

export type ZuHabenWechsel = RegelWechsel<ZuHaben>;

/** `ursprung: "neu"` = das Spiel wurde als „Zu haben“-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type ZuHabenStempel = RegelStempel<ZuHaben> & { ursprung?: "neu" };

export const ZU_HABEN_VORGABE: ZuHaben = "neu";

const kern = definiereRegelStempel<ZuHaben>({
  feld: "zuHaben",
  envName: "OLY_ZU_HABEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ZU_HABEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const zuHabenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { zuHaben?: ZuHabenStempel | null } | null };

/** Wurde dieses Spiel als „Zu haben“-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istZuHabenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.zuHaben?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als „Zu haben“-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): ZuHaben {
  return istZuHabenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function zuHabenStempelNachLaden(gameState: Quelle, schalter?: ZuHaben): ZuHabenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<ZuHaben> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ZuHabenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).zuHaben;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, zuHaben: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.zuHaben`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleZuHaben<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, zuHabenStempelNachLaden(gameState as Quelle), istZuHabenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleZuHabenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.zuHaben) && !istZuHabenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function zuHabenFuer(gameState: Quelle, matchdayId?: string | null): ZuHaben {
  const stempel = gameState?.seasonState?.zuHaben;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ZU_HABEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function zuHabenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ZU_HABEN"] ?? process.env["OLY_ZU_HABEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Bieten Klubs hier von sich aus Spieler an („Zu haben“)? EINE Frage für alle Rechenstellen; ohne Spielstand und bei Notbremse nie. */
export function zuHabenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || zuHabenNotbremse()) return false;
  return zuHabenFuer(gameState, matchdayId) === "neu";
}
