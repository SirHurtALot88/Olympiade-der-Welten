/**
 * REGEL VERLETZUNGS_MOMENT (23.12., Chris: „es soll nicht nach der Disziplin quasi erst geguckt werden, ja, oh, ist einer der Spieler verletzt, sondern man muss es ja in-game sehen“;
 * Regeldatei `docs/regeln/verletzung-folgen.md`, Abschnitt „Moment in der Arena“, Baustein V2 des Verletzungs-Bauplans).
 *
 * Der Verletzungswurf (ob und wie schwer, Häufigkeit unverändert) steht VOR dem Motorlauf fest. In angeschlossenen Disziplinen (`lib/verletzung/verletzungs-moment.ts`) hängt ihn der
 * Motor an einen echten Moment: davor volle Leistung, danach leicht/mittel 50 %, schwer/sehr schwer raus. Ohne diese Regel bleibt es beim Stand vor dem 23.12.
 *
 *   "neu"  Moment in der Arena
 *   "alt"  wie bisher (Ausdauerverletzung halbiert die ganze Disziplin, Einsatzverletzung wirkt erst nach dem Spieltag)
 *
 * NUR NEUE SPIELE (wie `rehaVerletzung`): nur der Weg „neues Spiel“ (`stempleVerletzungsMomentNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert der Vorsaison fort
 * und schalten NIE von `alt` auf `neu`. Ein laufender Spielstand ohne Stempel bleibt `alt`. Der Rückweg `OLY_VERLETZUNG_MOMENT=alt` schaltet ab dem nächsten gewerteten Spieltag zurück.
 * Die Regel wirkt nur zusammen mit `verletzungsFolgen` = "neu" und nur im Battle-Modus (nur dort läuft die Arena).
 *
 * SCHALTER `OLY_VERLETZUNG_MOMENT` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rückweg
 *   "alt-sofort" | "aus-sofort"                       Notbremse: sofort für jeden Spielstand
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { verletzungsFolgenAktivFuer } from "@/lib/resolve/verletzungs-folgen";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerletzungsMoment = "alt" | "neu";

export type VerletzungsMomentWechsel = RegelWechsel<VerletzungsMoment>;

/** `ursprung: "neu"` = das Spiel wurde mit der Moment-Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerletzungsMomentStempel = RegelStempel<VerletzungsMoment> & { ursprung?: "neu" };

export const VERLETZUNGS_MOMENT_VORGABE: VerletzungsMoment = "neu";

const kern = definiereRegelStempel<VerletzungsMoment>({
  feld: "verletzungsMoment",
  envName: "OLY_VERLETZUNG_MOMENT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLETZUNGS_MOMENT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verletzungsMomentSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verletzungsMoment?: VerletzungsMomentStempel | null } | null };

/** Wurde dieses Spiel mit der Moment-Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerletzungsMomentSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verletzungsMoment?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit der Moment-Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerletzungsMoment {
  return istVerletzungsMomentSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verletzungsMomentStempelNachLaden(gameState: Quelle, schalter?: VerletzungsMoment): VerletzungsMomentStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerletzungsMoment> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerletzungsMomentStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verletzungsMoment;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verletzungsMoment: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verletzungsMoment`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerletzungsMoment<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verletzungsMomentStempelNachLaden(gameState as Quelle), istVerletzungsMomentSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleVerletzungsMomentNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleVerletzungsMoment(gameState);
  const schonAlt = Boolean(gameState.seasonState.verletzungsMoment) && !istVerletzungsMomentSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verletzungsMomentFuer(gameState: Quelle, matchdayId?: string | null): VerletzungsMoment {
  const stempel = gameState?.seasonState?.verletzungsMoment;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERLETZUNG_MOMENT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verletzungsMomentNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERLETZUNG_MOMENT"] ?? process.env["OLY_VERLETZUNG_MOMENT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/**
 * Wirkt der Arena-Moment in diesem Spielstand an diesem Spieltag? Braucht den eigenen Stempel, die Einsatzverletzungen (`verletzungsFolgen` = "neu") und den Battle-Modus
 * (außerhalb der Arena gibt es keinen Moment, dort bleibt die alte Halbierung). Wurf, Kader und Buchung fragen genau diese Funktion.
 */
export function verletzungsMomentAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verletzungsMomentNotbremse()) return false;
  if (gameState.scenarioMeta?.gameMode !== "battle") return false;
  return verletzungsFolgenAktivFuer(gameState, matchdayId) && verletzungsMomentFuer(gameState, matchdayId) === "neu";
}
