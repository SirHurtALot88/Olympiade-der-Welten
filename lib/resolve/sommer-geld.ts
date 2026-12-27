/**
 * REGEL SOMMER_GELD (27.12., Paket KM2; Doku `docs/regeln/sommer-geld.md`).
 *
 * Chris 27.12., wörtlich: „Ja, dass das neue Budget erst in die Preseason kommt, finde ich schlecht. […] Also sollte das eigentlich schon am Ende der Season in einem der Schritte passieren.
 * Weil dann hat man ja auch wieder Geld, um zu handeln. […] Da werden dann auch keine Cash-Puffer oder so berücksichtigt.“
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_SOMMER_GELD=alt` ab dem naechsten gewerteten Spieltag, Notbremse `alt-sofort` (schon angelegte Toepfe zaehlen dann nicht mehr; es bewegt sich kein Geld, nur das Budget).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.sommerGeld`); Rechenstellen fragen `sommerGeldAktivFuer`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type SommerGeld = "alt" | "neu";

export type SommerGeldWechsel = RegelWechsel<SommerGeld>;

/** `ursprung: "neu"` = das Spiel wurde als Sommergeld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type SommerGeldStempel = RegelStempel<SommerGeld> & { ursprung?: "neu" };

export const SOMMER_GELD_VORGABE: SommerGeld = "neu";

const kern = definiereRegelStempel<SommerGeld>({
  feld: "sommerGeld",
  envName: "OLY_SOMMER_GELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SOMMER_GELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const sommerGeldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { sommerGeld?: SommerGeldStempel | null } | null };

/** Wurde dieses Spiel als Sommergeld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istSommerGeldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.sommerGeld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Sommergeld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): SommerGeld {
  return istSommerGeldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function sommerGeldStempelNachLaden(gameState: Quelle, schalter?: SommerGeld): SommerGeldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<SommerGeld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: SommerGeldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).sommerGeld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, sommerGeld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.sommerGeld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleSommerGeld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, sommerGeldStempelNachLaden(gameState as Quelle), istSommerGeldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleSommerGeldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.sommerGeld) && !istSommerGeldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function sommerGeldFuer(gameState: Quelle, matchdayId?: string | null): SommerGeld {
  const stempel = gameState?.seasonState?.sommerGeld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SOMMER_GELD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function sommerGeldNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SOMMER_GELD"] ?? process.env["OLY_SOMMER_GELD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gibt es nach der Saisonabrechnung das Sommergeld? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse nie. */
export function sommerGeldAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || sommerGeldNotbremse()) return false;
  return sommerGeldFuer(gameState, matchdayId) === "neu";
}
