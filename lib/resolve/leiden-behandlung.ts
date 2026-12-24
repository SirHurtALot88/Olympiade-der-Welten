/**
 * REGEL LEIDEN_BEHANDLUNG (24.12., Regeldatei `docs/regeln/spieler-leiden.md`, Abschnitt „Behandlung“).
 *
 *   "neu"  Behandeln ist eine Entscheidung (Mensch bzw. KI) und kostet je Spieltag Geld, der Spezialtrakt macht es günstiger,
 *          bei schweren Fällen kommt sehr selten eine Verweigerung
 *   "alt"  Behandlung läuft von selbst und kostet nichts (Stand 23.12.)
 *
 * NUR NEUE SPIELE (Marke `ursprung: "neu"`, wie `spielerLeiden`): ein laufender Spielstand bleibt `alt`. Wirkt nur zusammen mit den Leiden.
 * SCHALTER `OLY_LEIDEN_BEHANDLUNG` (Server): leer | "neu" = neues Spiel bekommt `neu`; "alt" | "aus" = Rückweg ab dem nächsten gewerteten Spieltag; "alt-sofort" | "aus-sofort" = Notbremse.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LeidenBehandlung = "alt" | "neu";

export type LeidenBehandlungWechsel = RegelWechsel<LeidenBehandlung>;

/** `ursprung: "neu"` = das Spiel wurde mit waehlbarer Behandlung angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LeidenBehandlungStempel = RegelStempel<LeidenBehandlung> & { ursprung?: "neu" };

export const LEIDEN_BEHANDLUNG_VORGABE: LeidenBehandlung = "neu";

const kern = definiereRegelStempel<LeidenBehandlung>({
  feld: "leidenBehandlung",
  envName: "OLY_LEIDEN_BEHANDLUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LEIDEN_BEHANDLUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const leidenBehandlungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { leidenBehandlung?: LeidenBehandlungStempel | null } | null };

/** Wurde dieses Spiel mit waehlbarer Behandlung angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLeidenBehandlungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.leidenBehandlung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit waehlbarer Behandlung angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): LeidenBehandlung {
  return istLeidenBehandlungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function leidenBehandlungStempelNachLaden(gameState: Quelle, schalter?: LeidenBehandlung): LeidenBehandlungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<LeidenBehandlung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LeidenBehandlungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).leidenBehandlung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, leidenBehandlung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.leidenBehandlung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLeidenBehandlung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, leidenBehandlungStempelNachLaden(gameState as Quelle), istLeidenBehandlungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleLeidenBehandlungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleLeidenBehandlung(gameState);
  const schonAlt = Boolean(gameState.seasonState.leidenBehandlung) && !istLeidenBehandlungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function leidenBehandlungFuer(gameState: Quelle, matchdayId?: string | null): LeidenBehandlung {
  const stempel = gameState?.seasonState?.leidenBehandlung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_LEIDEN_BEHANDLUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function leidenBehandlungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_LEIDEN_BEHANDLUNG"] ?? process.env["OLY_LEIDEN_BEHANDLUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die waehlbare Behandlung (Kosten, Spezialtrakt, Verweigerung)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function leidenBehandlungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || leidenBehandlungNotbremse()) return false;
  return leidenBehandlungFuer(gameState, matchdayId) === "neu";
}
