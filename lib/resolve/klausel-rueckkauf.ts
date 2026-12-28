/**
 * REGEL KLAUSEL_RUECKKAUF (27.12., KM7, Doku `docs/regeln/klausel-rueckkauf.md`): Rückkaufrecht; KI-Klubs verlangen und bieten selbst Klauseln.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleKlauselRueckkaufNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rückweg `OLY_KLAUSEL_RUECKKAUF=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verhandlungKlauselnAktivFuer } from "@/lib/resolve/verhandlung-klauseln";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlauselRueckkauf = "alt" | "neu";

export type KlauselRueckkaufWechsel = RegelWechsel<KlauselRueckkauf>;

/** `ursprung: "neu"` = das Spiel wurde als Rueckkauf-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlauselRueckkaufStempel = RegelStempel<KlauselRueckkauf> & { ursprung?: "neu" };

export const KLAUSEL_RUECKKAUF_VORGABE: KlauselRueckkauf = "neu";

const kern = definiereRegelStempel<KlauselRueckkauf>({
  feld: "klauselRueckkauf",
  envName: "OLY_KLAUSEL_RUECKKAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLAUSEL_RUECKKAUF_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klauselRueckkaufSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klauselRueckkauf?: KlauselRueckkaufStempel | null } | null };

/** Wurde dieses Spiel als Rueckkauf-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKlauselRueckkaufSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klauselRueckkauf?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Rueckkauf-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KlauselRueckkauf {
  return istKlauselRueckkaufSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function klauselRueckkaufStempelNachLaden(gameState: Quelle, schalter?: KlauselRueckkauf): KlauselRueckkaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlauselRueckkauf> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlauselRueckkaufStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klauselRueckkauf;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klauselRueckkauf: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.klauselRueckkauf`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlauselRueckkauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, klauselRueckkaufStempelNachLaden(gameState as Quelle), istKlauselRueckkaufSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlauselRueckkaufNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klauselRueckkauf) && !istKlauselRueckkaufSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klauselRueckkaufFuer(gameState: Quelle, matchdayId?: string | null): KlauselRueckkauf {
  const stempel = gameState?.seasonState?.klauselRueckkauf;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KLAUSEL_RUECKKAUF=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function klauselRueckkaufNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLAUSEL_RUECKKAUF"] ?? process.env["OLY_KLAUSEL_RUECKKAUF"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt es das Rückkaufrecht? EINE Frage für alle Rechenstellen; baut auf den Klauseln (`verhandlungKlauseln`) auf; ohne Spielstand und bei Notbremse nie. */
export function klauselRueckkaufAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || klauselRueckkaufNotbremse()) return false;
  return verhandlungKlauselnAktivFuer(gameState, matchdayId) && klauselRueckkaufFuer(gameState, matchdayId) === "neu";
}
