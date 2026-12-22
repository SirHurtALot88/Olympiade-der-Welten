/**
 * REGEL VORVERTRAG (22.12., Doku `docs/regeln/vorvertrag.md`).
 *
 * Chris 22.12.: laeuft ein Vertrag am Saisonende aus, sprechen andere Klubs den Spieler waehrend der Saison direkt an (kein Klub-Gespraech, keine Abloese),
 * er entscheidet zwischen den Angeboten und seinem eigenen Klub und wechselt am Saisonende direkt. Nie vereinslos dazwischen.
 *
 *   "neu"  Vorvertraege moeglich (ab Saisonmitte)
 *   "alt"  wie bisher (auslaufende Vertraege: Verlaengern oder freier Markt)
 *
 * NUR NEUE SPIELE: nur `stempleVorvertragNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_VORVERTRAG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `vorvertragAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Vorvertrag = "alt" | "neu";

export type VorvertragWechsel = RegelWechsel<Vorvertrag>;

/** `ursprung: "neu"` = das Spiel wurde als Vorvertrag-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VorvertragStempel = RegelStempel<Vorvertrag> & { ursprung?: "neu" };

export const VORVERTRAG_VORGABE: Vorvertrag = "neu";

const kern = definiereRegelStempel<Vorvertrag>({
  feld: "vorvertrag",
  envName: "OLY_VORVERTRAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VORVERTRAG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vorvertragSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vorvertrag?: VorvertragStempel | null } | null };

/** Wurde dieses Spiel als Vorvertrag-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVorvertragSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vorvertrag?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Vorvertrag-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Vorvertrag {
  return istVorvertragSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vorvertragStempelNachLaden(gameState: Quelle, schalter?: Vorvertrag): VorvertragStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Vorvertrag> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VorvertragStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vorvertrag;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vorvertrag: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vorvertrag`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVorvertrag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vorvertragStempelNachLaden(gameState as Quelle), istVorvertragSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVorvertragNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vorvertrag) && !istVorvertragSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vorvertragFuer(gameState: Quelle, matchdayId?: string | null): Vorvertrag {
  const stempel = gameState?.seasonState?.vorvertrag;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VORVERTRAG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vorvertragNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VORVERTRAG"] ?? process.env["OLY_VORVERTRAG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten Vorvertraege? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vorvertragAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vorvertragNotbremse()) return false;
  return vorvertragFuer(gameState, matchdayId) === "neu";
}
