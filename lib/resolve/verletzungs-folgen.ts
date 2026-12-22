/**
 * REGEL VERLETZUNGS_FOLGEN (21.12., Konzept `/mnt/project-files/transferwelt/verletzung-folgeschaeden-20-12.md` Fassung 3, Bauplan V1 bis V10, Regeldatei `docs/regeln/verletzung-folgen.md`).
 *
 * Anlass, Chris 20./21.12.: Verletzungen ueber die Ausdauerverletzung hinaus (Einsatzverletzungen mit Schwere, Dauer, Art und Moment) koennen Attribute kosten. Keine Hardcaps.
 * Dieser Stempel schaltet alles, was der Bauplan hinzufuegt; V1 liefert die Rechnung (Schwere, Dauer, Art, Moment), spaetere Schritte haengen sich an denselben Stempel (Unterstempel `schaden` ab V4, `moment` ab V2).
 *
 *   "neu"  Einsatzverletzung neben der Ausdauerverletzung (Schwere leicht/mittel/schwer/sehr schwer, Dauer ueber `injuryUntilMatchday`, Art und Moment am Ereignis)
 *   "alt"  nur die Ausdauerverletzung wie bisher (ein Spieltag Sperre, ein Spieltag Erholung), keine neuen Ereignis-Felder
 *
 * NUR NEUE SPIELE (Messregel: die Zahl der Verletzungen ist noch nicht am echten Spiel gemessen): wie beim Karriereende stempelt NUR der Weg „neues Spiel“
 * (`stempleVerletzungsFolgenNeuesSpiel`) den Wert `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert der Vorsaison fort (`stempleVerletzungsFolgen`) und schalten NIE von `alt` auf `neu`.
 * Ein laufender Spielstand ohne Stempel bleibt fuer immer `alt`. Der Rueckweg `OLY_VERLETZUNG_FOLGEN=alt` schaltet ein neues Spiel ab dem naechsten gewerteten Spieltag zurueck.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.verletzungsFolgen`); `verletzungsFolgenFuer(gameState)` ist die einzige Abfrage
 * (nie `process.env` in einem Rechenweg). Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_VERLETZUNG_FOLGEN` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rueckweg: neue Spiele starten `alt`, ein laufendes `neu`-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                       Notbremse: keine Einsatzverletzung mehr, sofort fuer jeden Spielstand (schon gebuchte Verletzungen laufen aus)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerletzungsFolgen = "alt" | "neu";

export type VerletzungsFolgenWechsel = RegelWechsel<VerletzungsFolgen>;

/** `ursprung: "neu"` = das Spiel wurde mit Verletzungsfolgen angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerletzungsFolgenStempel = RegelStempel<VerletzungsFolgen> & { ursprung?: "neu" };

export const VERLETZUNGS_FOLGEN_VORGABE: VerletzungsFolgen = "neu";

const kern = definiereRegelStempel<VerletzungsFolgen>({
  feld: "verletzungsFolgen",
  envName: "OLY_VERLETZUNG_FOLGEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLETZUNGS_FOLGEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verletzungsFolgenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verletzungsFolgen?: VerletzungsFolgenStempel | null } | null };

/** Wurde dieses Spiel mit Verletzungsfolgen angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerletzungsFolgenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verletzungsFolgen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit Verletzungsfolgen angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerletzungsFolgen {
  return istVerletzungsFolgenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verletzungsFolgenStempelNachLaden(gameState: Quelle, schalter?: VerletzungsFolgen): VerletzungsFolgenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerletzungsFolgen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerletzungsFolgenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verletzungsFolgen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verletzungsFolgen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verletzungsFolgen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerletzungsFolgen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verletzungsFolgenStempelNachLaden(gameState as Quelle), istVerletzungsFolgenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleVerletzungsFolgenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleVerletzungsFolgen(gameState);
  const schonAlt = Boolean(gameState.seasonState.verletzungsFolgen) && !istVerletzungsFolgenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verletzungsFolgenFuer(gameState: Quelle, matchdayId?: string | null): VerletzungsFolgen {
  const stempel = gameState?.seasonState?.verletzungsFolgen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERLETZUNG_FOLGEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verletzungsFolgenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERLETZUNG_FOLGEN"] ?? process.env["OLY_VERLETZUNG_FOLGEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Verletzungsfolgen? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function verletzungsFolgenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verletzungsFolgenNotbremse()) return false;
  return verletzungsFolgenFuer(gameState, matchdayId) === "neu";
}
