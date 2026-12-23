/**
 * REGEL KI_NACHWUCHS (22.12.; Doku `docs/regeln/ki-nachwuchs.md`, Chris: "alle systeme von unseren teams muessten auch von KI genutzt werden").
 *
 * Anlass (KI-Check 22.12.): die zwei Entwicklungsplaetze (bis 23) blieben bei allen KI-Klubs leer. Sie holten Junge nur ueber "Kauf vormerken", und der Vormerklauf verwarf
 * jeden Vereinslosen, weil dessen Abloese 0 ist.
 *
 *   "neu"  KI-Klubs holen junge Spieler nach Nachwuchs-Ausrichtung und Kasse (`lib/ai/ai-nachwuchs-service.ts`), bewerten sie nur mit ihrem Scouting-Wissen, geben ihnen hartes Training,
 *          behandeln sie bis 23 nicht als ueberzaehlig und merken auch ablösefreie Spieler vor.
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleKiNachwuchsNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_NACHWUCHS=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiNachwuchsAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiNachwuchs = "alt" | "neu";

export type KiNachwuchsWechsel = RegelWechsel<KiNachwuchs>;

/** `ursprung: "neu"` = das Spiel wurde als Nachwuchs-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiNachwuchsStempel = RegelStempel<KiNachwuchs> & { ursprung?: "neu" };

export const KI_NACHWUCHS_VORGABE: KiNachwuchs = "neu";

const kern = definiereRegelStempel<KiNachwuchs>({
  feld: "kiNachwuchs",
  envName: "OLY_KI_NACHWUCHS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_NACHWUCHS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiNachwuchsSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiNachwuchs?: KiNachwuchsStempel | null } | null };

function istKiNachwuchsSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiNachwuchs?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Nachwuchs-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiNachwuchs {
  return istKiNachwuchsSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiNachwuchsStempelNachLaden(gameState: Quelle, schalter?: KiNachwuchs): KiNachwuchsStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiNachwuchs> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiNachwuchsStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiNachwuchs;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiNachwuchs: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiNachwuchs`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiNachwuchs<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiNachwuchsStempelNachLaden(gameState as Quelle), istKiNachwuchsSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiNachwuchsNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiNachwuchs) && !istKiNachwuchsSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiNachwuchsFuer(gameState: Quelle, matchdayId?: string | null): KiNachwuchs {
  const stempel = gameState?.seasonState?.kiNachwuchs;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_NACHWUCHS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiNachwuchsNotbremse(): boolean {
  const roh = (process.env["OLY_KI_NACHWUCHS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiNachwuchsAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiNachwuchsNotbremse()) return false;
  return kiNachwuchsFuer(gameState, matchdayId) === "neu";
}

