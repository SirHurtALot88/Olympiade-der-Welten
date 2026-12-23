/**
 * REGEL VERTRAUEN_AKTUELL (22.12., Doku `docs/regeln/vertrauen-aktuell.md`).
 *
 * Fund Testlauf C (22.12.): das gespeicherte Vorstandsvertrauen (Budget-Freigabe) und der in den Vorstandszielen gezeigte Wert liefen auseinander. Ursache zum
 * Saisonstart: jeder BEHALTENE Sportchef bekommt `assignedSeasonId` der neuen Saison und galt damit als neu, das Vertrauen der Vorsaison fiel weg.
 *
 *   "neu"  "neuer Sportchef" nur bei echtem Wechsel; der gespeicherte Wert folgt beim Speichern dem berechneten (ein Wert, `lib/board/vertrauen-abgleich.ts`)
 *   "alt"  wie bisher
 *
 * NUR NEUE SPIELE: nur `stempleVertrauenAktuellNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_VERTRAUEN_AKTUELL=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `vertrauenAktuellAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VertrauenAktuell = "alt" | "neu";

export type VertrauenAktuellWechsel = RegelWechsel<VertrauenAktuell>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit aktuellem Vertrauen angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VertrauenAktuellStempel = RegelStempel<VertrauenAktuell> & { ursprung?: "neu" };

export const VERTRAUEN_AKTUELL_VORGABE: VertrauenAktuell = "neu";

const kern = definiereRegelStempel<VertrauenAktuell>({
  feld: "vertrauenAktuell",
  envName: "OLY_VERTRAUEN_AKTUELL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERTRAUEN_AKTUELL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vertrauenAktuellSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vertrauenAktuell?: VertrauenAktuellStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit aktuellem Vertrauen angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVertrauenAktuellSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vertrauenAktuell?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit aktuellem Vertrauen angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VertrauenAktuell {
  return istVertrauenAktuellSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vertrauenAktuellStempelNachLaden(gameState: Quelle, schalter?: VertrauenAktuell): VertrauenAktuellStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VertrauenAktuell> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VertrauenAktuellStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vertrauenAktuell;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vertrauenAktuell: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vertrauenAktuell`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVertrauenAktuell<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vertrauenAktuellStempelNachLaden(gameState as Quelle), istVertrauenAktuellSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVertrauenAktuellNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vertrauenAktuell) && !istVertrauenAktuellSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vertrauenAktuellFuer(gameState: Quelle, matchdayId?: string | null): VertrauenAktuell {
  const stempel = gameState?.seasonState?.vertrauenAktuell;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERTRAUEN_AKTUELL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vertrauenAktuellNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERTRAUEN_AKTUELL"] ?? process.env["OLY_VERTRAUEN_AKTUELL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt das aktuelle Vorstandsvertrauen? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vertrauenAktuellAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vertrauenAktuellNotbremse()) return false;
  return vertrauenAktuellFuer(gameState, matchdayId) === "neu";
}
