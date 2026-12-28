/**
 * REGEL MINIDM_FALLEN (28.12., Doku `docs/regeln/abnahme-arena.md`, Motor `arena-engine/82-08-minidm-fallen.js`).
 *
 * Chris, 27.12.: "Es ist nicht einfach nur Stopp und die Zahlen gehen hoch, sondern wir simulieren hier ein echtes Wettessen. Das muss dir für alle Disziplinen klar sein."
 *
 *   "neu"  Mini-DM mit Stachelplatten und Schubsen, Warnen und Decken, Streit um die Beutekiste; hellere Halle, Kamera nah an Angreifer und Ziel.
 *   "alt"  Mini-DM wie vorher.
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`). Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_MINIDM_FALLEN=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `minidmFallenFuer(gameState)`. Braucht die Kampf-Rollen (Orte).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MinidmFallen = "alt" | "neu";

export type MinidmFallenWechsel = RegelWechsel<MinidmFallen>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type MinidmFallenStempel = RegelStempel<MinidmFallen> & { ursprung?: "neu" };

export const MINIDM_FALLEN_VORGABE: MinidmFallen = "neu";

const kern = definiereRegelStempel<MinidmFallen>({
  feld: "minidmFallen",
  envName: "OLY_MINIDM_FALLEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MINIDM_FALLEN_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const minidmFallenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { minidmFallen?: MinidmFallenStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istFallenSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.minidmFallen?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): MinidmFallen => (istFallenSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function minidmFallenStempelNachLaden(gameState: Quelle, schalter?: MinidmFallen): MinidmFallenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<MinidmFallen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { minidmFallen?: MinidmFallenStempel | null }).minidmFallen;
  const neu: MinidmFallenStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, minidmFallen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.minidmFallen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMinidmFallen<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  return schreibe(gameState, minidmFallenStempelNachLaden(gameState as Quelle), istFallenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMinidmFallenNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || gameState.scenarioMeta?.gameMode === "manager") return gameState;
  const schonAlt = Boolean(gameState.seasonState.minidmFallen) && !istFallenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function minidmFallenFuer(gameState: Quelle, matchdayId?: string | null): MinidmFallen {
  const stempel = gameState?.seasonState?.minidmFallen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Umschlag-Feld fuer Mini-DM und "alle": nur die neue Regel reist mit, ohne Feld rechnet der Motor wie vorher. */
export function minidmFallenUmschlag(gameState: Quelle, matchdayId?: string | null): { minidmFallen?: "an" } {
  return minidmFallenFuer(gameState, matchdayId) === "neu" ? { minidmFallen: "an" } : {};
}
