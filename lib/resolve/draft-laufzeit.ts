/**
 * REGEL DRAFT_LAUFZEIT (23.12., Doku `docs/regeln/draft-laufzeit.md`).
 *
 * Anlass, Chris 23.12.: „wir draften nicht nur, sondern verhandeln auch mit dem Spieler die Vertragslänge. Weil dann hast du direkt ab Season 1
 * theoretisch, manche Spieler laufen nach einer Season aus, manche laufen länger etc.“ Ersetzt „Draft-Vertrag immer 1 Jahr“ (19.11.) für neue Spiele.
 *
 * `neu`: jeder Draft-Vertrag läuft 1 bis 5 Saisons, die Länge kostet Gehalt wie im Verhandlungsfenster; KI und Auto-Pick bekommen ihre Längen
 * am Draft-Ende nach dem fertigen Kader. Rechnung: `lib/draft/draft-laufzeit.ts`.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_DRAFT_LAUFZEIT=alt`. Abfrage nur `draftLaufzeitAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftLaufzeit = "alt" | "neu";

export type DraftLaufzeitWechsel = RegelWechsel<DraftLaufzeit>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type DraftLaufzeitStempel = RegelStempel<DraftLaufzeit> & { ursprung?: "neu" };

export const DRAFT_LAUFZEIT_VORGABE: DraftLaufzeit = "neu";

const kern = definiereRegelStempel<DraftLaufzeit>({
  feld: "draftLaufzeit",
  envName: "OLY_DRAFT_LAUFZEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_LAUFZEIT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftLaufzeitSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftLaufzeit?: DraftLaufzeitStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istDraftLaufzeitSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.draftLaufzeit?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): DraftLaufzeit {
  return istDraftLaufzeitSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function draftLaufzeitStempelNachLaden(gameState: Quelle, schalter?: DraftLaufzeit): DraftLaufzeitStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DraftLaufzeit> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DraftLaufzeitStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftLaufzeit;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftLaufzeit: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.draftLaufzeit`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleDraftLaufzeit<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, draftLaufzeitStempelNachLaden(gameState as Quelle), istDraftLaufzeitSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleDraftLaufzeitNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.draftLaufzeit) && !istDraftLaufzeitSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function draftLaufzeitFuer(gameState: Quelle, matchdayId?: string | null): DraftLaufzeit {
  const stempel = gameState?.seasonState?.draftLaufzeit;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt diese Regel? Ohne Spielstand immer nein. */
export function draftLaufzeitAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState) return false;
  return draftLaufzeitFuer(gameState, matchdayId) === "neu";
}
