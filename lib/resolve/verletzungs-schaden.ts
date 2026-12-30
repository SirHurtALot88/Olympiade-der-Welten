/**
 * REGEL VERLETZUNGS_SCHADEN (V4, 30.12., Regeldatei `docs/regeln/verletzung-folgen.md`, Abschnitt „Folgeschaden“).
 *
 * Anlass, Chris 30.12.: „Schwere Verletzungen kosten noch keine Werte“ (Prio). Mittlere und schwerere Einsatzverletzungen kosten Attribute passend zur Art,
 * ein Teil kommt 1 bis 3 Spieltage nach der Rueckkehr zurueck (mittel 50 bis 100 %, Chris 22.12.; schwer und sehr schwer 20 bis 50 %, Chris 30.12.), der Rest bleibt.
 *
 *   "neu"  Folgeschaden wird gebucht (Abzug-Konto, `lib/verletzung/verletzungs-schaden-spieltag.ts`)
 *   "alt"  Verletzungen kosten nur Ausfallzeit; ein Wechsel auf "alt" gibt am naechsten gewerteten Spieltag alle Abzuege zurueck
 *
 * NUR NEUE SPIELE (Marke `ursprung: "neu"`, Muster Reha-Regel). SCHALTER `OLY_VERLETZUNG_SCHADEN` (Server): leer | "neu" = neues Spiel bekommt `neu`;
 * "alt" | "aus" = Rueckweg ab dem naechsten gewerteten Spieltag; "alt-sofort" | "aus-sofort" = Notbremse.
 */
import { verletzungsFolgenAktivFuer } from "@/lib/resolve/verletzungs-folgen";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerletzungsSchaden = "alt" | "neu";

export type VerletzungsSchadenWechsel = RegelWechsel<VerletzungsSchaden>;

/** `ursprung: "neu"` = das Spiel wurde mit der Schadens-Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerletzungsSchadenStempel = RegelStempel<VerletzungsSchaden> & { ursprung?: "neu" };

export const VERLETZUNG_SCHADEN_VORGABE: VerletzungsSchaden = "neu";

const kern = definiereRegelStempel<VerletzungsSchaden>({
  feld: "verletzungsSchaden",
  envName: "OLY_VERLETZUNG_SCHADEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERLETZUNG_SCHADEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verletzungsSchadenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verletzungsSchaden?: VerletzungsSchadenStempel | null } | null };

/** Wurde dieses Spiel mit der Schadens-Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerletzungsSchadenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verletzungsSchaden?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit der Schadens-Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerletzungsSchaden {
  return istVerletzungsSchadenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verletzungsSchadenStempelNachLaden(gameState: Quelle, schalter?: VerletzungsSchaden): VerletzungsSchadenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerletzungsSchaden> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerletzungsSchadenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verletzungsSchaden;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verletzungsSchaden: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verletzungsSchaden`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerletzungsSchaden<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verletzungsSchadenStempelNachLaden(gameState as Quelle), istVerletzungsSchadenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleVerletzungsSchadenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleVerletzungsSchaden(gameState);
  const schonAlt = Boolean(gameState.seasonState.verletzungsSchaden) && !istVerletzungsSchadenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verletzungsSchadenFuer(gameState: Quelle, matchdayId?: string | null): VerletzungsSchaden {
  const stempel = gameState?.seasonState?.verletzungsSchaden;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERLETZUNG_SCHADEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verletzungsSchadenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERLETZUNG_SCHADEN"] ?? process.env["OLY_VERLETZUNG_SCHADEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Folgeschaden? Nur zusammen mit `verletzungsFolgen` (ohne sie gibt es keine Einsatzverletzung); ohne Spielstand und bei Notbremse immer nein. */
export function verletzungsSchadenAktivFuer(gameState: (Quelle & Parameters<typeof verletzungsFolgenAktivFuer>[0]) | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verletzungsSchadenNotbremse() || !verletzungsFolgenAktivFuer(gameState, matchdayId)) return false;
  return verletzungsSchadenFuer(gameState, matchdayId) === "neu";
}
