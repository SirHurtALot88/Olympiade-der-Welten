/**
 * REGEL INTERESSE_STUFEN (27.12., Paket KM3, Doku `docs/regeln/interesse-stufen.md`): vier Interesse-Stufen und ihr Aufschlag auf die Forderung.
 *
 * Chris, 27.12.: „Desto mehr kann das ja vielleicht auch sogar seinen Wert beeinflussen.“
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_INTERESSE_STUFEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `interesseStufenAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type InteresseStufen = "alt" | "neu";

export type InteresseStufenWechsel = RegelWechsel<InteresseStufen>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type InteresseStufenStempel = RegelStempel<InteresseStufen> & { ursprung?: "neu" };

export const INTERESSE_STUFEN_VORGABE: InteresseStufen = "neu";

const kern = definiereRegelStempel<InteresseStufen>({
  feld: "interesseStufen",
  envName: "OLY_INTERESSE_STUFEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: INTERESSE_STUFEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const interesseStufenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { interesseStufen?: InteresseStufenStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istInteresseStufenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.interesseStufen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): InteresseStufen {
  return istInteresseStufenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function interesseStufenStempelNachLaden(gameState: Quelle, schalter?: InteresseStufen): InteresseStufenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<InteresseStufen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: InteresseStufenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).interesseStufen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, interesseStufen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.interesseStufen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleInteresseStufen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, interesseStufenStempelNachLaden(gameState as Quelle), istInteresseStufenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleInteresseStufenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.interesseStufen) && !istInteresseStufenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function interesseStufenFuer(gameState: Quelle, matchdayId?: string | null): InteresseStufen {
  const stempel = gameState?.seasonState?.interesseStufen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_INTERESSE_STUFEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function interesseStufenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_INTERESSE_STUFEN"] ?? process.env["OLY_INTERESSE_STUFEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function interesseStufenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || interesseStufenNotbremse()) return false;
  return interesseStufenFuer(gameState, matchdayId) === "neu";
}
