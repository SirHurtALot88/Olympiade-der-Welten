/**
 * REGEL KI_KAUFPREIS (29.12., Doku `docs/regeln/ki-kaufpreis.md`): KI-Klubs zahlen beim Spielervermittler nicht mehr weit ueber Marktwert.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_KAUFPREIS=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiKaufpreisAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiKaufpreis = "alt" | "neu";

export type KiKaufpreisWechsel = RegelWechsel<KiKaufpreis>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiKaufpreisStempel = RegelStempel<KiKaufpreis> & { ursprung?: "neu" };

export const KI_KAUFPREIS_VORGABE: KiKaufpreis = "neu";

const kern = definiereRegelStempel<KiKaufpreis>({
  feld: "kiKaufpreis",
  envName: "OLY_KI_KAUFPREIS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_KAUFPREIS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiKaufpreisSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiKaufpreis?: KiKaufpreisStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiKaufpreisSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiKaufpreis?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiKaufpreis {
  return istKiKaufpreisSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiKaufpreisStempelNachLaden(gameState: Quelle, schalter?: KiKaufpreis): KiKaufpreisStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiKaufpreis> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiKaufpreisStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiKaufpreis;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiKaufpreis: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiKaufpreis`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiKaufpreis<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiKaufpreisStempelNachLaden(gameState as Quelle), istKiKaufpreisSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiKaufpreisNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiKaufpreis) && !istKiKaufpreisSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiKaufpreisFuer(gameState: Quelle, matchdayId?: string | null): KiKaufpreis {
  const stempel = gameState?.seasonState?.kiKaufpreis;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_KAUFPREIS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiKaufpreisNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_KAUFPREIS"] ?? process.env["OLY_KI_KAUFPREIS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiKaufpreisAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiKaufpreisNotbremse()) return false;
  return kiKaufpreisFuer(gameState, matchdayId) === "neu";
}
