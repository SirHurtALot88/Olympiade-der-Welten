/**
 * REGEL AUSLAND_LOHN (22.12., Doku `docs/regeln/ausland-lohn.md`).
 *
 * Chris 22.12.: das Ausland zahlt wie wir und verhandelt wie der Mensch, mit einem Lohnfaktor je Land (Aurelien teurer, Solmara etwas teurer,
 * die zwei schwachen Laender guenstiger, damit ihre Klubs ueberleben).
 *
 *   "neu"  Gehalt = unsere normale Forderung x Landesfaktor (`lib/schatten/lohn-land.ts`), Verlaengern wie beim Menschen, Gehalt fest bis Vertragsende,
 *          TV-Geld passend zu den Loehnen
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_AUSLAND_LOHN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandLohnAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandLohn = "alt" | "neu";

export type AuslandLohnWechsel = RegelWechsel<AuslandLohn>;

/** `ursprung: "neu"` = das Spiel wurde als Auslandslohn-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandLohnStempel = RegelStempel<AuslandLohn> & { ursprung?: "neu" };

export const AUSLAND_LOHN_VORGABE: AuslandLohn = "neu";

const kern = definiereRegelStempel<AuslandLohn>({
  feld: "auslandLohn",
  envName: "OLY_AUSLAND_LOHN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_LOHN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandLohnSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandLohn?: AuslandLohnStempel | null } | null };

/** Wurde dieses Spiel als Auslandslohn-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandLohnSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandLohn?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Auslandslohn-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandLohn {
  return istAuslandLohnSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandLohnStempelNachLaden(gameState: Quelle, schalter?: AuslandLohn): AuslandLohnStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandLohn> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandLohnStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandLohn;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandLohn: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandLohn`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandLohn<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandLohnStempelNachLaden(gameState as Quelle), istAuslandLohnSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandLohnNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandLohn) && !istAuslandLohnSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandLohnFuer(gameState: Quelle, matchdayId?: string | null): AuslandLohn {
  const stempel = gameState?.seasonState?.auslandLohn;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_LOHN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandLohnNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_LOHN"] ?? process.env["OLY_AUSLAND_LOHN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandLohnAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandLohnNotbremse()) return false;
  return auslandLohnFuer(gameState, matchdayId) === "neu";
}
