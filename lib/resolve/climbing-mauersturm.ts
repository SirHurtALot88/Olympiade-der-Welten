/**
 * REGEL CLIMBING_MAUERSTURM (30.12., docs/design/climbing-format-30-12.md Fassung 1, docs/regeln/abnahme-arena.md "Mauersturm").
 *
 * Chris, 30.12.: „3 + 4 oder 5 könnte ich mir vorstellen“ und „mauersturm aber muss ja auch 2v2 bis 6v6 laufen“.
 *
 *   "neu"  Climbing als Mauersturm (zwei Burgen, je Team wirft einer beim Gegner, dazu Schiris; Motor `arena-engine/64-11`).
 *   "alt"  das bisherige Climbing (`climbingFormat`, `climbingRoute`).
 *
 * NOCH AUS: bisher ist nur die Rechnung gebaut. Solange `MAUERSTURM_BUEHNE_GEBAUT` false ist, antwortet `climbingMauersturmFuer`
 * immer "alt" -- auch die Umgebungsvariable schaltet es im Spiel nicht ein -- und es wird nichts gestempelt. DER BÜHNEN-PR LEGT DIE
 * KONSTANTE UM.
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`, und erst mit der Bühne): laufende Spielstände und Spiele,
 * die vor der Bühne angelegt wurden, bleiben für immer beim alten Climbing. Rückweg `OLY_CLIMBING_MAUERSTURM=aus` (ab dem nächsten
 * gewerteten Spieltag), Notbremse `=aus-sofort`. Abfrage nur `climbingMauersturmFuer(gameState, matchdayId)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

/** Legt der Bühnen-PR auf true. Vorher ist das Format auch in neuen Spielen aus. */
export const MAUERSTURM_BUEHNE_GEBAUT: boolean = false;

export type ClimbingMauersturm = "alt" | "neu";
export type ClimbingMauersturmWechsel = RegelWechsel<ClimbingMauersturm>;
/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type ClimbingMauersturmStempel = RegelStempel<ClimbingMauersturm> & { ursprung?: "neu" };

export const CLIMBING_MAUERSTURM_VORGABE: ClimbingMauersturm = "neu";

const kern = definiereRegelStempel<ClimbingMauersturm>({
  feld: "climbingMauersturm",
  envName: "OLY_CLIMBING_MAUERSTURM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: CLIMBING_MAUERSTURM_VORGABE,
  nurBattle: true,
});

/** Der Wert, den der Schalter für künftige Spieltage verlangt. */
export const climbingMauersturmSchalter = kern.schalter;

const notbremse = (): boolean =>
  [process.env.NEXT_PUBLIC_OLY_CLIMBING_MAUERSTURM, process.env.OLY_CLIMBING_MAUERSTURM].some(
    (w) => (w ?? "").trim().toLowerCase() === "aus-sofort",
  );

type Quelle = RegelStempelQuelle & { seasonState?: { climbingMauersturm?: ClimbingMauersturmStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istMauersturmSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.climbingMauersturm?.ursprung === "neu";
const wirksamerSchalter = (gameState: Quelle): ClimbingMauersturm => (istMauersturmSpiel(gameState) && !notbremse() ? kern.schalter() : "alt");

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<ClimbingMauersturm> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { climbingMauersturm?: ClimbingMauersturmStempel | null }).climbingMauersturm;
  const neu: ClimbingMauersturmStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, climbingMauersturm: neu } };
}

/**
 * LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt den Wert eines Mauersturm-Spiels fort, schaltet nie von `alt` auf `neu`. Ein Spiel
 * ohne den Stempel bleibt unberührt (ohne Stempel heisst "alt"). Rein und idempotent.
 */
export function stempleClimbingMauersturm<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState || !istMauersturmSpiel(gameState as Quelle)) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, wirksamerSchalter(gameState as Quelle)), true);
}

/** NEUES SPIEL (einziger Weg nach `neu`), erst mit gebauter Bühne. `buehneGebaut` nur für Tests. */
export function stempleClimbingMauersturmNeuesSpiel<T extends Stand>(gameState: T, buehneGebaut: boolean = MAUERSTURM_BUEHNE_GEBAUT): T {
  if (!buehneGebaut || !gameState?.seasonState || gameState.scenarioMeta?.gameMode !== "battle") return gameState;
  if (kern.schalter() !== "neu" || notbremse()) return gameState;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, "neu"), true);
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne Bühne oder ohne Stempel: immer "alt". `buehneGebaut` nur für Tests. */
export function climbingMauersturmFuer(
  gameState: Quelle | null | undefined,
  matchdayId?: string | null,
  buehneGebaut: boolean = MAUERSTURM_BUEHNE_GEBAUT,
): ClimbingMauersturm {
  if (!buehneGebaut || !gameState || notbremse() || !istMauersturmSpiel(gameState)) return "alt";
  const stempel = gameState.seasonState?.climbingMauersturm;
  const saisonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Kader-Umschlag (`formatByDisciplineId`): nur die neue Regel reist mit, sonst bleibt der Umschlag byte-gleich. */
export function climbingMauersturmUmschlag(
  gameState: Quelle | null | undefined,
  matchdayId?: string | null,
  buehneGebaut: boolean = MAUERSTURM_BUEHNE_GEBAUT,
): { climbingMauersturm?: "neu" } {
  return climbingMauersturmFuer(gameState, matchdayId, buehneGebaut) === "neu" ? { climbingMauersturm: "neu" } : {};
}
