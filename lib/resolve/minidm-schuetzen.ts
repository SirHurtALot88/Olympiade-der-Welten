/**
 * REGEL MINIDM_SCHUETZEN (02.01., Doku `docs/regeln/abnahme-arena.md`, Motor `arena-engine/82-16-minidm-schuetzen.js`).
 *
 * Chris, 02.01.: "es gab einen Fernkämpfer, der wahrscheinlich schwächer war als andere, aber der konnte sich gut raushalten und hat einfach immer nur von hinten drauf geballert."
 *
 *   "neu"  Beschossene gehen nach zwei Treffern auf den Schuetzen los, freie Kaempfer suchen sich unbedraengte Schuetzen, bedraengt schiesst es sich schlechter,
 *          K.o.-/Finisher-Punkte gehen nach Anteil am Schaden.
 *   "alt"  Mini-DM wie vorher.
 *
 * NUR NEUE SPIELE. Rueckweg `OLY_MINIDM_SCHUETZEN=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `minidmSchuetzenFuer(gameState)`. Braucht die Kampf-Rollen.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MinidmSchuetzen = "alt" | "neu";

export type MinidmSchuetzenWechsel = RegelWechsel<MinidmSchuetzen>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type MinidmSchuetzenStempel = RegelStempel<MinidmSchuetzen> & { ursprung?: "neu" };

export const MINIDM_SCHUETZEN_VORGABE: MinidmSchuetzen = "neu";

const kern = definiereRegelStempel<MinidmSchuetzen>({
  feld: "minidmSchuetzen",
  envName: "OLY_MINIDM_SCHUETZEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MINIDM_SCHUETZEN_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const minidmSchuetzenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { minidmSchuetzen?: MinidmSchuetzenStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istSchuetzenSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.minidmSchuetzen?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): MinidmSchuetzen => (istSchuetzenSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function minidmSchuetzenStempelNachLaden(gameState: Quelle, schalter?: MinidmSchuetzen): MinidmSchuetzenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<MinidmSchuetzen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { minidmSchuetzen?: MinidmSchuetzenStempel | null }).minidmSchuetzen;
  const neu: MinidmSchuetzenStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, minidmSchuetzen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.minidmSchuetzen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMinidmSchuetzen<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return schreibe(gameState, minidmSchuetzenStempelNachLaden(gameState as Quelle), istSchuetzenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMinidmSchuetzenNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  const schonAlt = Boolean(gameState.seasonState.minidmSchuetzen) && !istSchuetzenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function minidmSchuetzenFuer(gameState: Quelle, matchdayId?: string | null): MinidmSchuetzen {
  const stempel = gameState?.seasonState?.minidmSchuetzen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Umschlag-Feld fuer Mini-DM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function minidmSchuetzenUmschlag(gameState: Quelle, matchdayId?: string | null): { minidmSchuetzen?: "an" } {
  return minidmSchuetzenFuer(gameState, matchdayId) === "neu" ? { minidmSchuetzen: "an" } : {};
}
