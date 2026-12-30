/**
 * REGEL DRAFT_RESTGELD (30.12., Doku `docs/regeln/draft-geld.md`, Abschnitt „Restgeld beim Auto-Draft“).
 *
 * Chris 30.12. (Ja zur Frage „Soll der Auto-Draft etwa 10 % Budget übrig lassen?“): lässt ein Mensch seinen GM draften, plant dieser nur mit 90 % des Transferbudgets,
 * damit man danach noch bei anderen Klubs einkaufen kann. Der Mindestkader geht vor. Wer selbst pickt und die KI-Klubs sind nicht berührt.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_DRAFT_RESTGELD=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `draftRestgeldAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftRestgeld = "alt" | "neu";

export type DraftRestgeldWechsel = RegelWechsel<DraftRestgeld>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type DraftRestgeldStempel = RegelStempel<DraftRestgeld> & { ursprung?: "neu" };

export const DRAFT_RESTGELD_VORGABE: DraftRestgeld = "neu";

const kern = definiereRegelStempel<DraftRestgeld>({
  feld: "draftRestgeld",
  envName: "OLY_DRAFT_RESTGELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_RESTGELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftRestgeldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftRestgeld?: DraftRestgeldStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istDraftRestgeldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.draftRestgeld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): DraftRestgeld {
  return istDraftRestgeldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function draftRestgeldStempelNachLaden(gameState: Quelle, schalter?: DraftRestgeld): DraftRestgeldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DraftRestgeld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DraftRestgeldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftRestgeld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftRestgeld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.draftRestgeld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleDraftRestgeld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, draftRestgeldStempelNachLaden(gameState as Quelle), istDraftRestgeldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleDraftRestgeldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.draftRestgeld) && !istDraftRestgeldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function draftRestgeldFuer(gameState: Quelle, matchdayId?: string | null): DraftRestgeld {
  const stempel = gameState?.seasonState?.draftRestgeld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_DRAFT_RESTGELD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function draftRestgeldNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_DRAFT_RESTGELD"] ?? process.env["OLY_DRAFT_RESTGELD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function draftRestgeldAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || draftRestgeldNotbremse()) return false;
  return draftRestgeldFuer(gameState, matchdayId) === "neu";
}
