/**
 * REGEL REHA_VERLETZUNG (21.12., Chris: „pro Stufe so und so viel, ich habe 6 % im Kopf, auf Stufe 5 also 30 % weniger Verletzungszeiten und analog weniger Verletzungschance, relativ“;
 * Konzept `/mnt/project-files/gebaeude/konzept-21-12.md` Abschnitt 4, Regeldatei `docs/regeln/verletzung-folgen.md` Abschnitt „Reha“, Baustein V7 des Verletzungs-Bauplans).
 *
 * Je Reha-Stufe sinken Verletzungsdauer und Chance auf Einsatzverletzung relativ um 6 % (Stufe 5 = 30 %, mal Gebaeude-Zustand wie jede Gebaeudewirkung). Eine Verletzung von 1 Spieltag bleibt 1 Spieltag,
 * die Rundung laeuft per Los aus derselben festen Saat wie der Verletzungswurf. Die bisherige Reha-Erholung (+4 bis +24 je Spieltag, Ausdauerverletzung) bleibt unveraendert daneben.
 * Die Rechnung steht in `lib/verletzung/verletzungs-reha.ts`, dieser Stempel schaltet sie. Sie wirkt nur, wo es Einsatzverletzungen gibt, also zusaetzlich zu `verletzungsFolgen` = "neu".
 *
 *   "neu"  Reha-Stufe senkt Dauer und Chance der Einsatzverletzung
 *   "alt"  Reha wirkt nur ueber die Erholung (wie bisher)
 *
 * NUR NEUE SPIELE (Messregel: die Zahl der Verletzungen ist noch nicht am echten Spiel gemessen): wie beim Karriereende stempelt NUR der Weg „neues Spiel“
 * (`stempleRehaVerletzungNeuesSpiel`) den Wert `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert der Vorsaison fort (`stempleRehaVerletzung`) und schalten NIE von `alt` auf `neu`.
 * Ein laufender Spielstand ohne Stempel bleibt fuer immer `alt`. Der Rueckweg `OLY_REHA_VERLETZUNG=alt` schaltet ein neues Spiel ab dem naechsten gewerteten Spieltag zurueck.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.rehaVerletzung`); `rehaVerletzungFuer(gameState)` ist die einzige Abfrage
 * (nie `process.env` in einem Rechenweg), Anzeige am Gebaeude und Wurf lesen dieselbe Frage `rehaVerletzungAktivFuer`. Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_REHA_VERLETZUNG` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rueckweg: neue Spiele starten `alt`, ein laufendes `neu`-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                       Notbremse: keine Reha-Minderung mehr, sofort fuer jeden Spielstand (schon gebuchte Verletzungen behalten ihre Dauer)
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verletzungsFolgenAktivFuer } from "@/lib/resolve/verletzungs-folgen";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type RehaVerletzung = "alt" | "neu";

export type RehaVerletzungWechsel = RegelWechsel<RehaVerletzung>;

/** `ursprung: "neu"` = das Spiel wurde mit der Reha-Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type RehaVerletzungStempel = RegelStempel<RehaVerletzung> & { ursprung?: "neu" };

export const REHA_VERLETZUNG_VORGABE: RehaVerletzung = "neu";

const kern = definiereRegelStempel<RehaVerletzung>({
  feld: "rehaVerletzung",
  envName: "OLY_REHA_VERLETZUNG",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: REHA_VERLETZUNG_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const rehaVerletzungSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { rehaVerletzung?: RehaVerletzungStempel | null } | null };

/** Wurde dieses Spiel mit der Reha-Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istRehaVerletzungSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.rehaVerletzung?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit der Reha-Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): RehaVerletzung {
  return istRehaVerletzungSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function rehaVerletzungStempelNachLaden(gameState: Quelle, schalter?: RehaVerletzung): RehaVerletzungStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<RehaVerletzung> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: RehaVerletzungStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).rehaVerletzung;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, rehaVerletzung: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.rehaVerletzung`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleRehaVerletzung<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, rehaVerletzungStempelNachLaden(gameState as Quelle), istRehaVerletzungSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleRehaVerletzungNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleRehaVerletzung(gameState);
  const schonAlt = Boolean(gameState.seasonState.rehaVerletzung) && !istRehaVerletzungSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function rehaVerletzungFuer(gameState: Quelle, matchdayId?: string | null): RehaVerletzung {
  const stempel = gameState?.seasonState?.rehaVerletzung;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_REHA_VERLETZUNG=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function rehaVerletzungNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_REHA_VERLETZUNG"] ?? process.env["OLY_REHA_VERLETZUNG"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Reha-Minderung? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function rehaVerletzungAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || rehaVerletzungNotbremse()) return false;
  return rehaVerletzungFuer(gameState, matchdayId) === "neu";
}

/**
 * Wirkt die Reha-Minderung in diesem Spielstand tatsaechlich? Sie braucht beides: den eigenen Stempel UND die Einsatzverletzungen (`verletzungsFolgen` = "neu"), sonst gibt es nichts zu mindern.
 * Wurf (`applyFatigueAndInjuryAfterMatchday`) und Anzeige am Gebaeude fragen genau diese Funktion (gezeigt = gebucht).
 */
export function rehaMinderungWirktFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return verletzungsFolgenAktivFuer(gameState, matchdayId) && rehaVerletzungAktivFuer(gameState, matchdayId);
}
