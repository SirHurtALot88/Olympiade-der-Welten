/**
 * REGEL MARKTWERT_AUFSCHLAG (21.12., Doku `docs/regeln/marktwert.md` Abschnitt Zukunftsaufschlag, Zahlen `MW_ZAHLEN.aufschlag` in `lib/marktwert/marktwert-kern.ts`).
 *
 * Anlass, Chris 21.12.: Wunderkinder sollen im Marktwert teuer sein wie im Football Manager. Ein 18-Jaehriger mit Potenzial 99 kostete im Marktwert-Modell kaum mehr als ein normaler
 * Junger (rund 17 statt 15). Der Zukunftsaufschlag haengt an der Potenzial-Luecke, die ueber das uebliche Mass hinausgeht, gilt nur unter 24 Jahren und nimmt mit dem Alter ab; er wirkt
 * AUF DEN MARKTWERT (Abloese, Draft, Kaufpreise), nie auf Gehalt, Lohnklasse oder Leistungswert. Keine harten Deckel (der Aufschlag waechst mit der Luecke ohne Obergrenze).
 *
 * NUR NEUE SPIELE (wie `marktwertModell`, Muster `ursprung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_MARKTWERT_AUFSCHLAG=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort fuer jeden Spielstand). Abfrage nur `marktwertAufschlagAktivFuer(gameState)`,
 * nie `process.env` in einem Rechenweg. Ohne Marktwert-Modell (`marktwertModell` alt) gibt es keinen Marktwert und damit keinen Aufschlag.
 */
import { schalterGemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MarktwertAufschlag = "alt" | "neu";

export type MarktwertAufschlagWechsel = RegelWechsel<MarktwertAufschlag>;

/** `ursprung: "neu"` = das Spiel wurde als Marktwert-Aufschlag-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type MarktwertAufschlagStempel = RegelStempel<MarktwertAufschlag> & { ursprung?: "neu" };

export const MARKTWERT_AUFSCHLAG_VORGABE: MarktwertAufschlag = "neu";

const kern = definiereRegelStempel<MarktwertAufschlag>({
  feld: "marktwertAufschlag",
  envName: "OLY_MARKTWERT_AUFSCHLAG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKTWERT_AUFSCHLAG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marktwertAufschlagSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { marktwertAufschlag?: MarktwertAufschlagStempel | null } | null };

/** Wurde dieses Spiel als Marktwert-Aufschlag-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istMarktwertAufschlagSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.marktwertAufschlag?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Marktwert-Aufschlag-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): MarktwertAufschlag {
  return istMarktwertAufschlagSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function marktwertAufschlagStempelNachLaden(gameState: Quelle, schalter?: MarktwertAufschlag): MarktwertAufschlagStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MarktwertAufschlag> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MarktwertAufschlagStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).marktwertAufschlag;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, marktwertAufschlag: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.marktwertAufschlag`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMarktwertAufschlag<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, marktwertAufschlagStempelNachLaden(gameState as Quelle), istMarktwertAufschlagSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMarktwertAufschlagNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.marktwertAufschlag) && !istMarktwertAufschlagSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function marktwertAufschlagFuer(gameState: Quelle, matchdayId?: string | null): MarktwertAufschlag {
  const stempel = gameState?.seasonState?.marktwertAufschlag;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_MARKTWERT_AUFSCHLAG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function marktwertAufschlagNotbremse(): boolean {
  return schalterGemerkt("marktwertAufschlagNotbremse", () => {
    const roh = (process.env["NEXT_PUBLIC_OLY_MARKTWERT_AUFSCHLAG"] ?? process.env["OLY_MARKTWERT_AUFSCHLAG"] ?? "").trim().toLowerCase();
    return roh === "alt-sofort" || roh === "aus-sofort";
  });
}

/** Gelten die Marktwert-Aufschlag? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function marktwertAufschlagAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || marktwertAufschlagNotbremse()) return false;
  return marktwertAufschlagFuer(gameState, matchdayId) === "neu";
}
