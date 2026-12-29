/**
 * REGEL KI_DRAFT_ALTER (28.12., Doku `docs/regeln/ki-draft-alter.md`).
 *
 * Anlass: unsere Topspieler waren beim Start eines neuen Spiels im Schnitt 32 Jahre alt (Ausland 30), weil die Draft-Bewertung das Alter nicht sah.
 * Neu: im Startdraft zählt, wie viele gute Jahre ein Spieler noch hat, je nach Charakter des Klubs. Kein Verbot, keine Quote.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`. Rückweg `OLY_KI_DRAFT_ALTER=alt`, Notbremse `alt-sofort`.
 * Abfrage nur `kiDraftAlterAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDraftAlter = "alt" | "neu";

export type KiDraftAlterWechsel = RegelWechsel<KiDraftAlter>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiDraftAlterStempel = RegelStempel<KiDraftAlter> & { ursprung?: "neu" };

export const KI_DRAFT_ALTER_VORGABE: KiDraftAlter = "neu";

const kern = definiereRegelStempel<KiDraftAlter>({
  feld: "kiDraftAlter",
  envName: "OLY_KI_DRAFT_ALTER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DRAFT_ALTER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDraftAlterSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiDraftAlter?: KiDraftAlterStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiDraftAlterSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiDraftAlter?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiDraftAlter {
  return istKiDraftAlterSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiDraftAlterStempelNachLaden(gameState: Quelle, schalter?: KiDraftAlter): KiDraftAlterStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiDraftAlter> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiDraftAlterStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiDraftAlter;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiDraftAlter: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiDraftAlter`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiDraftAlter<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiDraftAlterStempelNachLaden(gameState as Quelle), istKiDraftAlterSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiDraftAlterNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiDraftAlter) && !istKiDraftAlterSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiDraftAlterFuer(gameState: Quelle, matchdayId?: string | null): KiDraftAlter {
  const stempel = gameState?.seasonState?.kiDraftAlter;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_DRAFT_ALTER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiDraftAlterNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_DRAFT_ALTER"] ?? process.env["OLY_KI_DRAFT_ALTER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiDraftAlterAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiDraftAlterNotbremse()) return false;
  return kiDraftAlterFuer(gameState, matchdayId) === "neu";
}
