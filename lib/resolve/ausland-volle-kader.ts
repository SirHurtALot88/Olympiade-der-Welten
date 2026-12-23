/**
 * REGEL AUSLAND_VOLLE_KADER (22.12., Doku `docs/regeln/ausland-volle-kader.md`).
 *
 * Chris 22.12. 21:11: Aurelien 1 und Solmara 1 im Schnitt 18, Brumeval 1 etwa 16, Vesperia 14,5 Spieler; das Geld der Topligen soll in volle Kader gehen.
 *
 *   "neu"  Wunschgroesse je Liga 1 im Ausland (`VOLLE_KADER_ZIEL`), aufgefuellt in Rangfolge, ein kleiner freier Markt bleibt (`VOLLE_KADER_FREI_REST`)
 *   "alt"  Zielkader wie bisher (`auslandKader`)
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_AUSLAND_VOLLE_KADER=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandVolleKaderAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandVolleKader = "alt" | "neu";

export type AuslandVolleKaderWechsel = RegelWechsel<AuslandVolleKader>;

/** `ursprung: "neu"` = das Spiel wurde als Volle-Kader-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandVolleKaderStempel = RegelStempel<AuslandVolleKader> & { ursprung?: "neu" };

export const AUSLAND_VOLLE_KADER_VORGABE: AuslandVolleKader = "neu";

const kern = definiereRegelStempel<AuslandVolleKader>({
  feld: "auslandVolleKader",
  envName: "OLY_AUSLAND_VOLLE_KADER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_VOLLE_KADER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandVolleKaderSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandVolleKader?: AuslandVolleKaderStempel | null } | null };

/** Wurde dieses Spiel als Volle-Kader-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandVolleKaderSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandVolleKader?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Volle-Kader-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandVolleKader {
  return istAuslandVolleKaderSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandVolleKaderStempelNachLaden(gameState: Quelle, schalter?: AuslandVolleKader): AuslandVolleKaderStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandVolleKader> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandVolleKaderStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandVolleKader;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandVolleKader: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandVolleKader`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandVolleKader<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandVolleKaderStempelNachLaden(gameState as Quelle), istAuslandVolleKaderSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandVolleKaderNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandVolleKader) && !istAuslandVolleKaderSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandVolleKaderFuer(gameState: Quelle, matchdayId?: string | null): AuslandVolleKader {
  const stempel = gameState?.seasonState?.auslandVolleKader;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_VOLLE_KADER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandVolleKaderNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_VOLLE_KADER"] ?? process.env["OLY_AUSLAND_VOLLE_KADER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandVolleKaderAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandVolleKaderNotbremse()) return false;
  return auslandVolleKaderFuer(gameState, matchdayId) === "neu";
}
