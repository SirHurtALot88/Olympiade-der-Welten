/**
 * REGEL AUSLANDS_VERLETZUNGEN (22.12., Doku `docs/regeln/verletzungs-quote.md`).
 *
 * Chris 22.12.: „das gleiche gilt natürlich für alle auslandsligen auch“. Bis dahin verletzte sich in den Auslandsklubs niemand.
 *
 *   "neu"  Auslandsspieler verletzen sich mit derselben Quote je Klub wie bei uns und fehlen am naechsten Spieltag in der Wertung (`lib/schatten/schatten-verletzungen.ts`)
 *   "alt"  keine Verletzungen im Ausland (bis 22.12.)
 *
 * NUR NEUE SPIELE. Rueckweg `OLY_AUSLANDS_VERLETZUNGEN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandsVerletzungenWirksam(gameState, matchdayId)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandsVerletzungen = "alt" | "neu";

export type AuslandsVerletzungenWechsel = RegelWechsel<AuslandsVerletzungen>;

/** `ursprung: "neu"` = das Spiel wurde als Auslands-Verletzungs-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandsVerletzungenStempel = RegelStempel<AuslandsVerletzungen> & { ursprung?: "neu" };

export const AUSLANDS_VERLETZUNGEN_VORGABE: AuslandsVerletzungen = "neu";

const kern = definiereRegelStempel<AuslandsVerletzungen>({
  feld: "auslandsVerletzungen",
  envName: "OLY_AUSLANDS_VERLETZUNGEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLANDS_VERLETZUNGEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandsVerletzungenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandsVerletzungen?: AuslandsVerletzungenStempel | null } | null };

/** Wurde dieses Spiel als Auslands-Verletzungs-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandsVerletzungenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandsVerletzungen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Auslands-Verletzungs-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandsVerletzungen {
  return istAuslandsVerletzungenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandsVerletzungenStempelNachLaden(gameState: Quelle, schalter?: AuslandsVerletzungen): AuslandsVerletzungenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandsVerletzungen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandsVerletzungenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandsVerletzungen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandsVerletzungen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandsVerletzungen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandsVerletzungen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandsVerletzungenStempelNachLaden(gameState as Quelle), istAuslandsVerletzungenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandsVerletzungenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandsVerletzungen) && !istAuslandsVerletzungenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandsVerletzungenFuer(gameState: Quelle, matchdayId?: string | null): AuslandsVerletzungen {
  const stempel = gameState?.seasonState?.auslandsVerletzungen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLANDS_VERLETZUNGEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandsVerletzungenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLANDS_VERLETZUNGEN"] ?? process.env["OLY_AUSLANDS_VERLETZUNGEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Verletzen sich die Auslandsklubs an diesem Spieltag? Ohne Spielstand und bei Notbremse nie. */
export function auslandsVerletzungenWirksam(gameState: Quelle | null | undefined, matchdayId?: string | null): AuslandsVerletzungen {
  if (!gameState || auslandsVerletzungenNotbremse()) return "alt";
  return auslandsVerletzungenFuer(gameState, matchdayId);
}
