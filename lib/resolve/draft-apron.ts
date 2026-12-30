/**
 * REGEL DRAFT_APRON (29.12., Doku `docs/regeln/ki-draft-plan.md`, Abschnitt „Apron-Linien“).
 *
 * Jeder KI-Klub schätzt im Startdraft die Apron-Linien seiner Liga (`lib/market/apron-prognose.ts`) und plant sein Gehalt danach:
 * nie über die zweite Linie (Mindestkader geht vor), Sparer bleiben unter der ersten.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_DRAFT_APRON=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `draftApronAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftApron = "alt" | "neu";

export type DraftApronWechsel = RegelWechsel<DraftApron>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type DraftApronStempel = RegelStempel<DraftApron> & { ursprung?: "neu" };

export const DRAFT_APRON_VORGABE: DraftApron = "neu";

const kern = definiereRegelStempel<DraftApron>({
  feld: "draftApron",
  envName: "OLY_DRAFT_APRON",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_APRON_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftApronSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftApron?: DraftApronStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istDraftApronSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.draftApron?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): DraftApron {
  return istDraftApronSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function draftApronStempelNachLaden(gameState: Quelle, schalter?: DraftApron): DraftApronStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DraftApron> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DraftApronStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftApron;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftApron: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.draftApron`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleDraftApron<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, draftApronStempelNachLaden(gameState as Quelle), istDraftApronSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleDraftApronNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.draftApron) && !istDraftApronSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function draftApronFuer(gameState: Quelle, matchdayId?: string | null): DraftApron {
  const stempel = gameState?.seasonState?.draftApron;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_DRAFT_APRON=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function draftApronNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_DRAFT_APRON"] ?? process.env["OLY_DRAFT_APRON"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function draftApronAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || draftApronNotbremse()) return false;
  return draftApronFuer(gameState, matchdayId) === "neu";
}
