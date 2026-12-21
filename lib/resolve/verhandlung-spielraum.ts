/**
 * REGEL VERHANDLUNG-SPIELRAUM (21.12.; Doku `docs/regeln/verhandlung-spielraum.md`, baut auf `verhandlungGeduld`).
 *
 * Chris 21.12.: Verhandlungen brauchen echtes Hin und Her mit verschiedenen Startbedingungen. Der Verkaeufer hat einen VERDECKTEN Spielraum (Schmerzgrenze unter dem Wunschpreis, je Klub und Lage
 * verschieden), sein Gegenangebot bewegt sich schrittweise auf den Kaeufer zu (nie immer der volle Preis, kein fester 97-%-Trick), und je Klub gibt es eine Vorliebe (Geld sofort oder Raten),
 * die Sofortbetrag und Raten anders bewertet und in einem Satz angedeutet wird.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleVerhandlungSpielraumNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_VERHANDLUNG_SPIELRAUM=alt` ab dem naechsten gewerteten Spieltag (feste 3 % Toleranz, Gegenangebot = voller Richtpreis), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.verhandlungSpielraum`); jede Rechenstelle fragt `verhandlungSpielraumAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerhandlungSpielraum = "alt" | "neu";

export type VerhandlungSpielraumWechsel = RegelWechsel<VerhandlungSpielraum>;

/** `ursprung: "neu"` = das Spiel wurde als Verhandlungs-Spielraum-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerhandlungSpielraumStempel = RegelStempel<VerhandlungSpielraum> & { ursprung?: "neu" };

export const VERHANDLUNG_SPIELRAUM_VORGABE: VerhandlungSpielraum = "neu";

const kern = definiereRegelStempel<VerhandlungSpielraum>({
  feld: "verhandlungSpielraum",
  envName: "OLY_VERHANDLUNG_SPIELRAUM",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNG_SPIELRAUM_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungSpielraumSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verhandlungSpielraum?: VerhandlungSpielraumStempel | null } | null };

/** Wurde dieses Spiel als Verhandlungs-Spielraum-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerhandlungSpielraumSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verhandlungSpielraum?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verhandlungs-Spielraum-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerhandlungSpielraum {
  return istVerhandlungSpielraumSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verhandlungSpielraumStempelNachLaden(gameState: Quelle, schalter?: VerhandlungSpielraum): VerhandlungSpielraumStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerhandlungSpielraum> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerhandlungSpielraumStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verhandlungSpielraum;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungSpielraum: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verhandlungSpielraum`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerhandlungSpielraum<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verhandlungSpielraumStempelNachLaden(gameState as Quelle), istVerhandlungSpielraumSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerhandlungSpielraumNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verhandlungSpielraum) && !istVerhandlungSpielraumSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verhandlungSpielraumFuer(gameState: Quelle, matchdayId?: string | null): VerhandlungSpielraum {
  const stempel = gameState?.seasonState?.verhandlungSpielraum;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERHANDLUNG_SPIELRAUM=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verhandlungSpielraumNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNG_SPIELRAUM"] ?? process.env["OLY_VERHANDLUNG_SPIELRAUM"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten Verhandlung mit verdecktem Spielraum? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function verhandlungSpielraumAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verhandlungSpielraumNotbremse()) return false;
  return verhandlungSpielraumFuer(gameState, matchdayId) === "neu";
}
