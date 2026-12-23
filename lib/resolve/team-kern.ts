/**
 * REGEL TEAM_KERN (23.12., Doku `docs/regeln/ki-draft-story.md`, Daten `lib/foundation/team-kern.ts`).
 *
 * Chris 23.12.: jedes Team hat einen Kern-Typ (Pirate, Viking, Royalty ...). Die teuersten Spieler eines KI-Teams sollen dazu passen, ein passender
 * Kern-Spieler ist im angezeigten Fit ein Superfit (10 statt 5). Gehalt, Vertrag und Moral rechnen weiter mit hoechstens 5 je Merkmal.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_TEAM_KERN=alt`, Notbremse `alt-sofort`. Abfrage nur `teamKernAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TeamKern = "alt" | "neu";

export type TeamKernWechsel = RegelWechsel<TeamKern>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type TeamKernStempel = RegelStempel<TeamKern> & { ursprung?: "neu" };

export const TEAM_KERN_VORGABE: TeamKern = "neu";

const kern = definiereRegelStempel<TeamKern>({
  feld: "teamKern",
  envName: "OLY_TEAM_KERN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TEAM_KERN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const teamKernSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { teamKern?: TeamKernStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istTeamKernSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.teamKern?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): TeamKern {
  return istTeamKernSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function teamKernStempelNachLaden(gameState: Quelle, schalter?: TeamKern): TeamKernStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<TeamKern> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: TeamKernStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).teamKern;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, teamKern: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.teamKern`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTeamKern<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, teamKernStempelNachLaden(gameState as Quelle), istTeamKernSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTeamKernNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.teamKern) && !istTeamKernSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function teamKernFuer(gameState: Quelle, matchdayId?: string | null): TeamKern {
  const stempel = gameState?.seasonState?.teamKern;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_TEAM_KERN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function teamKernNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_TEAM_KERN"] ?? process.env["OLY_TEAM_KERN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function teamKernAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || teamKernNotbremse()) return false;
  return teamKernFuer(gameState, matchdayId) === "neu";
}
