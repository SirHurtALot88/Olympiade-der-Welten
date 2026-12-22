/**
 * REGEL VERHANDLUNG-KLAUSELN (S7 und S8, 21.12.; Doku `docs/regeln/verhandlung-klauseln.md`, baut auf `verhandlungSpielraum`).
 *
 * Chris 21.12.: Verhandlungen wie im Football Manager. Im Klub-Angebot gibt es Bausteine neben dem Geld: einen Weiterverkaufsanteil (nur vom Gewinn, Regler in 5-%-Schritten) und einen
 * Einsatz-Bonus (nach X Einsaetzen, Regler in 0,5er-Schritten). Im Spielergespraech fordert der Spieler je nach Wesen eine Ausstiegsklausel oder eine Einsatzpraemie. Der Weiterverkaufsanteil und
 * der Bonus werden spaeter AUTOMATISCH gebucht (Kontobuch), eine Ausstiegsklausel loest den Wechsel ohne Verhandlung aus.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleVerhandlungKlauselnNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_VERHANDLUNG_KLAUSELN=alt` ab dem naechsten gewerteten Spieltag (keine neuen Klauseln, bestehende Vertraege werden weiter gebucht), Notbremse `alt-sofort` (sofort fuer jeden Spielstand, auch keine Buchung mehr).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.verhandlungKlauseln`); jede Rechenstelle fragt `verhandlungKlauselnAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerhandlungKlauseln = "alt" | "neu";

export type VerhandlungKlauselnWechsel = RegelWechsel<VerhandlungKlauseln>;

/** `ursprung: "neu"` = das Spiel wurde als Verhandlungs-Klauseln-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerhandlungKlauselnStempel = RegelStempel<VerhandlungKlauseln> & { ursprung?: "neu" };

export const VERHANDLUNG_KLAUSELN_VORGABE: VerhandlungKlauseln = "neu";

const kern = definiereRegelStempel<VerhandlungKlauseln>({
  feld: "verhandlungKlauseln",
  envName: "OLY_VERHANDLUNG_KLAUSELN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNG_KLAUSELN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungKlauselnSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verhandlungKlauseln?: VerhandlungKlauselnStempel | null } | null };

/** Wurde dieses Spiel als Verhandlungs-Klauseln-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerhandlungKlauselnSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verhandlungKlauseln?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verhandlungs-Klauseln-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerhandlungKlauseln {
  return istVerhandlungKlauselnSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verhandlungKlauselnStempelNachLaden(gameState: Quelle, schalter?: VerhandlungKlauseln): VerhandlungKlauselnStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerhandlungKlauseln> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerhandlungKlauselnStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verhandlungKlauseln;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungKlauseln: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verhandlungKlauseln`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerhandlungKlauseln<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verhandlungKlauselnStempelNachLaden(gameState as Quelle), istVerhandlungKlauselnSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerhandlungKlauselnNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verhandlungKlauseln) && !istVerhandlungKlauselnSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verhandlungKlauselnFuer(gameState: Quelle, matchdayId?: string | null): VerhandlungKlauseln {
  const stempel = gameState?.seasonState?.verhandlungKlauseln;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERHANDLUNG_KLAUSELN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verhandlungKlauselnNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNG_KLAUSELN"] ?? process.env["OLY_VERHANDLUNG_KLAUSELN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt es Klauseln im Angebot und im Spielergespraech (Weiterverkaufsanteil, Einsatz-Bonus, Ausstiegsklausel, Einsatzpraemie)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function verhandlungKlauselnAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verhandlungKlauselnNotbremse()) return false;
  return verhandlungKlauselnFuer(gameState, matchdayId) === "neu";
}
