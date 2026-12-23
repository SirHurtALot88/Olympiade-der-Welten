/**
 * REGEL AUSLANDS_GM (22.12., Doku `docs/regeln/auslands-gm.md`).
 *
 * Chris 22.12.: auch die 160 Auslandsklubs brauchen GMs mit verschiedenen Charakteren, die veraendern, worauf der Klub Wert legt und wie er einkauft.
 *
 *   "neu"  jeder Auslandsklub hat einen eigenen GM (`lib/schatten/auslands-gm.ts`)
 *   "alt"  ohne GM
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_AUSLAND_GM=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandsGmAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandsGm = "alt" | "neu";

export type AuslandsGmWechsel = RegelWechsel<AuslandsGm>;

/** `ursprung: "neu"` = das Spiel wurde als Auslands-GM-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandsGmStempel = RegelStempel<AuslandsGm> & { ursprung?: "neu" };

export const AUSLANDS_GM_VORGABE: AuslandsGm = "neu";

const kern = definiereRegelStempel<AuslandsGm>({
  feld: "auslandsGm",
  envName: "OLY_AUSLAND_GM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLANDS_GM_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandsGmSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandsGm?: AuslandsGmStempel | null } | null };

/** Wurde dieses Spiel als Auslands-GM-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandsGmSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandsGm?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Auslands-GM-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandsGm {
  return istAuslandsGmSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandsGmStempelNachLaden(gameState: Quelle, schalter?: AuslandsGm): AuslandsGmStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandsGm> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandsGmStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandsGm;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandsGm: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandsGm`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandsGm<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return ohneGmsWennAlt(schreibe(gameState, auslandsGmStempelNachLaden(gameState as Quelle), istAuslandsGmSpiel(gameState as Quelle)));
}

/** RUECKWEG: gilt die alte Regel, verlieren die Auslandsklubs ihren GM (alle Rechnungen lesen nur `team.gm`). */
function ohneGmsWennAlt<T extends Pick<GameState, "seasonState" | "season">>(gameState: T): T {
  const mitWelt = gameState as T & { schattenWelt?: GameState["schattenWelt"] };
  const welt = mitWelt.schattenWelt;
  if (!welt?.teams.some((t) => t.gm) || auslandsGmAktivFuer(gameState as Quelle)) return gameState;
  return { ...gameState, schattenWelt: { ...welt, teams: welt.teams.map(({ gm: _gm, ...t }) => t) } };
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandsGmNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandsGm) && !istAuslandsGmSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandsGmFuer(gameState: Quelle, matchdayId?: string | null): AuslandsGm {
  const stempel = gameState?.seasonState?.auslandsGm;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_GM=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandsGmNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_GM"] ?? process.env["OLY_AUSLAND_GM"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandsGmAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandsGmNotbremse()) return false;
  return auslandsGmFuer(gameState, matchdayId) === "neu";
}
