/**
 * REGEL VERTRAGS_MITTE (23.12., Doku `docs/regeln/vertrags-mitte.md`).
 *
 * Chris 23.12.: „die KI plant zu kurz ... spaetestens zur Saisonmitte muesste man sich ja ein bisschen entscheiden, okay, welche Leute haben auf jeden Fall
 * eine Zukunft, die Topstars vielleicht schon ein bisschen vorher verlaengern ... Oder wenn man halt nicht an sie glaubt, dann eben nicht verlaengern“.
 *
 * Wirkung (nur KI-Klubs und delegierte Teams): Sterne werden nach ein paar Spieltagen geprueft, alle anderen bis zur Saisonmitte; wer dann nicht verlaengert,
 * geht zum Spielervermittler (wenn Ersatz bezahlbar ist) statt am Saisonende abloesefrei; Ergaenzungsspieler bekommen kurze Vertraege.
 *
 * NUR NEUE SPIELE (Muster `ursprung`). Ein laufendes Spiel laesst sich bewusst dazunehmen: `OLY_VERTRAGS_MITTE=laufend` (ab dem naechsten gewerteten
 * Spieltag); so steht es in der compose-Datei des Servers. Kommt die Regel erst nach der Saisonmitte, laeuft diese Saison wie bisher (`vertragsMitteFristenGelten`). Rueckweg `OLY_VERTRAGS_MITTE=alt`, Notbremse `alt-sofort`.
 * Abfrage nur `vertragsMitteAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VertragsMitteRegel = "alt" | "neu";

export type VertragsMitteWechsel = RegelWechsel<VertragsMitteRegel>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit der Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VertragsMitteStempel = RegelStempel<VertragsMitteRegel> & { ursprung?: "neu" };

export const VERTRAGS_MITTE_VORGABE: VertragsMitteRegel = "neu";

const kern = definiereRegelStempel<VertragsMitteRegel>({
  feld: "vertragsMitte",
  envName: "OLY_VERTRAGS_MITTE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERTRAGS_MITTE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const vertragsMitteSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { vertragsMitte?: VertragsMitteStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit der Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVertragsMitteSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.vertragsMitte?.ursprung === "neu";
}

/** `OLY_VERTRAGS_MITTE=laufend`: der Server nimmt auch Spiele dazu, die ohne die Regel angelegt wurden. */
function auchLaufendeSpiele(): boolean {
  return (process.env["NEXT_PUBLIC_OLY_VERTRAGS_MITTE"] ?? process.env["OLY_VERTRAGS_MITTE"] ?? "").trim().toLowerCase() === "laufend";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, ausser mit `laufend`. */
function wirksamerSchalter(gameState: Quelle): VertragsMitteRegel {
  return istVertragsMitteSpiel(gameState) || auchLaufendeSpiele() ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function vertragsMitteStempelNachLaden(gameState: Quelle, schalter?: VertragsMitteRegel): VertragsMitteStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VertragsMitteRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VertragsMitteStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).vertragsMitte;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, vertragsMitte: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.vertragsMitte`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVertragsMitte<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, vertragsMitteStempelNachLaden(gameState as Quelle), istVertragsMitteSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVertragsMitteNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.vertragsMitte) && !istVertragsMitteSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function vertragsMitteFuer(gameState: Quelle, matchdayId?: string | null): VertragsMitteRegel {
  const stempel = gameState?.seasonState?.vertragsMitte;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERTRAGS_MITTE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function vertragsMitteNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERTRAGS_MITTE"] ?? process.env["OLY_VERTRAGS_MITTE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function vertragsMitteAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || vertragsMitteNotbremse()) return false;
  return vertragsMitteFuer(gameState, matchdayId) === "neu";
}
