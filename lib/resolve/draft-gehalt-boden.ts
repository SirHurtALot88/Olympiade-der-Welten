/**
 * REGEL DRAFT_GEHALT_BODEN (22.12., Doku `docs/regeln/draft-gehalt-boden.md`, Kern `lib/finance/draft-gehalt-boden.ts`).
 *
 * Anlass (Spieltest 22.12.): im Startdraft rechnet der Vorstand mit dem Startgeld (Stempel `draftGeld`), danach nicht mehr. Die Kader kosten dann mehr als das Budget
 * („ueber dem Budget: keine neuen Vertraege“ fuer den Rest von Saison 1). Mit dieser Regel ist das Gehaltsbudget in Saison 1 nach dem Draft mindestens so hoch wie
 * die Gehaelter direkt nach dem Draft, plus ein Zuschlag fuer fehlende Kaderplaetze, soweit die Kasse ihn traegt. Ab Saison 2 gelten die normalen Regeln.
 *
 * NUR NEUE SPIELE (Muster `lohnUnten`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_DRAFT_GEHALT_BODEN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `draftGehaltBodenAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type DraftGehaltBoden = "alt" | "neu";

export type DraftGehaltBodenWechsel = RegelWechsel<DraftGehaltBoden>;

/** `ursprung: "neu"` = das Spiel wurde als Draft-Gehalt-Boden-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type DraftGehaltBodenStempel = RegelStempel<DraftGehaltBoden> & { ursprung?: "neu" };

export const DRAFT_GEHALT_BODEN_VORGABE: DraftGehaltBoden = "neu";

const kern = definiereRegelStempel<DraftGehaltBoden>({
  feld: "draftGehaltBoden",
  envName: "OLY_DRAFT_GEHALT_BODEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: DRAFT_GEHALT_BODEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const draftGehaltBodenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { draftGehaltBoden?: DraftGehaltBodenStempel | null } | null };

/** Wurde dieses Spiel als Draft-Gehalt-Boden-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istDraftGehaltBodenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.draftGehaltBoden?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Draft-Gehalt-Boden-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): DraftGehaltBoden {
  return istDraftGehaltBodenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function draftGehaltBodenStempelNachLaden(gameState: Quelle, schalter?: DraftGehaltBoden): DraftGehaltBodenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<DraftGehaltBoden> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: DraftGehaltBodenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).draftGehaltBoden;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, draftGehaltBoden: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.draftGehaltBoden`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleDraftGehaltBoden<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, draftGehaltBodenStempelNachLaden(gameState as Quelle), istDraftGehaltBodenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleDraftGehaltBodenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.draftGehaltBoden) && !istDraftGehaltBodenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function draftGehaltBodenFuer(gameState: Quelle, matchdayId?: string | null): DraftGehaltBoden {
  const stempel = gameState?.seasonState?.draftGehaltBoden;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_DRAFT_GEHALT_BODEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function draftGehaltBodenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_DRAFT_GEHALT_BODEN"] ?? process.env["OLY_DRAFT_GEHALT_BODEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Draft-Gehalt-Boden? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function draftGehaltBodenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || draftGehaltBodenNotbremse()) return false;
  return draftGehaltBodenFuer(gameState, matchdayId) === "neu";
}
