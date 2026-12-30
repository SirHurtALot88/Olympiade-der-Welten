/**
 * REGEL SPURT_DRAENGELN (30.12., Chris: „spurt ist noch sehr statisch, man muss nicht auf seiner startlane bleiben sondern kannn auch drängeln und
 * rangeln etc“; Doku `docs/regeln/abnahme-arena.md`, „Bild = Wertung“): im Spurt (Hürdenlauf und Hatz) ist die Querlage gerechnet, und Gegner, die direkt
 * nebeneinander laufen, drängeln mit echter Wirkung (Kraft, Zeitverlust bzw. Abzug auf die Wellen-Note, Fouls). HYROX ist nicht betroffen. Motor: `arena-engine/64-07` und `63-08` (Hatz).
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `platz-leistung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den
 * Wert fort und schalten nie von `alt` auf `neu`. Rückweg `OLY_SPURT_DRAENGELN=alt` (ab dem nächsten gewerteten Spieltag).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SpurtDraengeln = "alt" | "neu";

export type SpurtDraengelnWechsel = RegelWechsel<SpurtDraengeln>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type SpurtDraengelnStempel = RegelStempel<SpurtDraengeln> & { ursprung?: "neu" };

export const SPURT_DRAENGELN_VORGABE: SpurtDraengeln = "neu";

const kern = definiereRegelStempel<SpurtDraengeln>({
  feld: "spurtDraengeln",
  envName: "OLY_SPURT_DRAENGELN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SPURT_DRAENGELN_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const spurtDraengelnSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { spurtDraengeln?: SpurtDraengelnStempel | null } | null };

function istSpurtDraengelnSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.spurtDraengeln?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SpurtDraengeln {
  return istSpurtDraengelnSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function spurtDraengelnStempelNachLaden(gameState: Quelle, schalter?: SpurtDraengeln): SpurtDraengelnStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SpurtDraengeln> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SpurtDraengelnStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).spurtDraengeln;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, spurtDraengeln: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stempleSpurtDraengeln<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, spurtDraengelnStempelNachLaden(gameState as Quelle), istSpurtDraengelnSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSpurtDraengelnNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.spurtDraengeln) && !istSpurtDraengelnSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer Spiele mit der Regel, sonst `alt`. */
export function spurtDraengelnFuer(gameState: Quelle, matchdayId?: string | null): SpurtDraengeln {
  const stempel = gameState?.seasonState?.spurtDraengeln;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Kader-Umschlag: nur die neue Regel reist mit (`formatByDisciplineId.spurtDraengeln = "ja"`); ohne Feld rechnet der Motor wie vorher. */
export function spurtDraengelnUmschlag(gameState: Quelle, matchdayId?: string | null): { spurtDraengeln?: "ja" } {
  return spurtDraengelnFuer(gameState, matchdayId) === "neu" ? { spurtDraengeln: "ja" } : {};
}
