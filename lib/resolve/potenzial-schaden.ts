/**
 * REGEL POTENZIAL_SCHADEN (01.01., Regeldatei `docs/regeln/verletzung-folgen.md`, Abschnitt „Potenzial“).
 *
 * Anlass, Chris 01.01.: „wirken sich leiden und shcwere verletzungen wirkklich auf spieler und deren entwicklung aus? Ich finde das koennte sich
 * auch auf deren potential auswirken“.
 *
 *   "neu"  schwere Verletzungen und schwere bzw. chronische Leiden druecken das Potenzial (`lib/progression/potenzial-schaden-spieltag.ts`)
 *   "alt"  Potenzial bleibt unberuehrt; ein Wechsel auf "alt" gibt am naechsten gewerteten Spieltag alles zurueck
 *
 * NUR NEUE SPIELE (Marke `ursprung: "neu"`). SCHALTER `OLY_POTENZIAL_SCHADEN`: leer | "neu" = neues Spiel bekommt `neu`; "alt" | "aus" =
 * Rueckweg ab dem naechsten gewerteten Spieltag; "alt-sofort" | "aus-sofort" = Notbremse. Wirkt je Quelle nur, soweit die Verletzungsfolgen
 * (V4) bzw. die Leiden selbst etwas buchen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type PotenzialSchaden = "alt" | "neu";

export type PotenzialSchadenWechsel = RegelWechsel<PotenzialSchaden>;

/** `ursprung: "neu"` = das Spiel wurde mit der Potenzial-Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type PotenzialSchadenStempel = RegelStempel<PotenzialSchaden> & { ursprung?: "neu" };

export const POTENZIAL_SCHADEN_VORGABE: PotenzialSchaden = "neu";

const kern = definiereRegelStempel<PotenzialSchaden>({
  feld: "potenzialSchaden",
  envName: "OLY_POTENZIAL_SCHADEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: POTENZIAL_SCHADEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const potenzialSchadenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { potenzialSchaden?: PotenzialSchadenStempel | null } | null };

/** Wurde dieses Spiel mit der Potenzial-Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istPotenzialSchadenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.potenzialSchaden?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit der Potenzial-Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): PotenzialSchaden {
  return istPotenzialSchadenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function potenzialSchadenStempelNachLaden(gameState: Quelle, schalter?: PotenzialSchaden): PotenzialSchadenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<PotenzialSchaden> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: PotenzialSchadenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).potenzialSchaden;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, potenzialSchaden: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.potenzialSchaden`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stemplePotenzialSchaden<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, potenzialSchadenStempelNachLaden(gameState as Quelle), istPotenzialSchadenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stemplePotenzialSchadenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stemplePotenzialSchaden(gameState);
  const schonAlt = Boolean(gameState.seasonState.potenzialSchaden) && !istPotenzialSchadenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function potenzialSchadenFuer(gameState: Quelle, matchdayId?: string | null): PotenzialSchaden {
  const stempel = gameState?.seasonState?.potenzialSchaden;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_POTENZIAL_SCHADEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function potenzialSchadenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_POTENZIAL_SCHADEN"] ?? process.env["OLY_POTENZIAL_SCHADEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Potenzialschaden? Ohne Spielstand und bei Notbremse immer nein. */
export function potenzialSchadenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || potenzialSchadenNotbremse()) return false;
  return potenzialSchadenFuer(gameState, matchdayId) === "neu";
}
