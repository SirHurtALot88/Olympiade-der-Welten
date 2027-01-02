/**
 * REGEL ANGEBOTS_REGEL (02.01., Chris zu Draft und Vertragsangeboten; Doku `docs/regeln/angebots-regel.md`). Drei Zahlen an jedem Verhandlungstisch, Mensch und KI gleich:
 *   Extra-Handgeld zählt wie 60 % eines Gehalts-C über die Laufzeit (80 % bei Wunsch „Vorne schwer“),
 *   jede Saison über der Wunschlänge kostet 8 % (Talent 10 %, gierig +4, loyal −3), die Wunschlänge selbst −5 %,
 *   die Einsatzprämie ist 3 % des Saisongehalts je Einsatz, der Nachlass der halbe Wert der garantierten Einsätze.
 *
 * NUR NEUE SPIELE: nur `stempleAngebotsRegelNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_ANGEBOTS_REGEL=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `angebotsRegelAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AngebotsRegel = "alt" | "neu";

export type AngebotsRegelWechsel = RegelWechsel<AngebotsRegel>;

/** `ursprung: "neu"` = das Spiel wurde als Angebotsregel-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AngebotsRegelStempel = RegelStempel<AngebotsRegel> & { ursprung?: "neu" };

export const ANGEBOTS_REGEL_VORGABE: AngebotsRegel = "neu";

const kern = definiereRegelStempel<AngebotsRegel>({
  feld: "angebotsRegel",
  envName: "OLY_ANGEBOTS_REGEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ANGEBOTS_REGEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const angebotsRegelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { angebotsRegel?: AngebotsRegelStempel | null } | null };

/** Wurde dieses Spiel als Angebotsregel-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istNeuesRegelSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.angebotsRegel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Angebotsregel-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AngebotsRegel {
  return istNeuesRegelSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function angebotsRegelStempelNachLaden(gameState: Quelle, schalter?: AngebotsRegel): AngebotsRegelStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AngebotsRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AngebotsRegelStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).angebotsRegel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, angebotsRegel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.angebotsRegel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAngebotsRegel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, angebotsRegelStempelNachLaden(gameState as Quelle), istNeuesRegelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAngebotsRegelNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.angebotsRegel) && !istNeuesRegelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function angebotsRegelFuer(gameState: Quelle, matchdayId?: string | null): AngebotsRegel {
  const stempel = gameState?.seasonState?.angebotsRegel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ANGEBOTS_REGEL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function angebotsRegelNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_ANGEBOTS_REGEL"] ?? process.env["OLY_ANGEBOTS_REGEL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die neuen Angebotszahlen? EINE Frage für alle Rechenstellen; ohne Spielstand (null) und bei Notbremse nie. */
export function angebotsRegelAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || angebotsRegelNotbremse()) return false;
  return angebotsRegelFuer(gameState, matchdayId) === "neu";
}
