/**
 * REGEL AUSBILDUNGSGELD (29.12., Doku `docs/regeln/ausbildungsgeld.md`). PAUSIERT: nur der Stempel steht, er ist nirgends eingehaengt und wirkt nicht.
 *
 * NUR NEUE SPIELE: nur `stempleAusbildungsgeldNeuesSpiel` stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_AUSBILDUNGSGELD=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `ausbildungsgeldAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Ausbildungsgeld = "alt" | "neu";

export type AusbildungsgeldWechsel = RegelWechsel<Ausbildungsgeld>;

/** `ursprung: "neu"` = das Spiel wurde als Ausbildungsgeld-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AusbildungsgeldStempel = RegelStempel<Ausbildungsgeld> & { ursprung?: "neu" };

export const AUSBILDUNGSGELD_VORGABE: Ausbildungsgeld = "neu";

const kern = definiereRegelStempel<Ausbildungsgeld>({
  feld: "ausbildungsgeld",
  envName: "OLY_AUSBILDUNGSGELD",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSBILDUNGSGELD_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ausbildungsgeldSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { ausbildungsgeld?: AusbildungsgeldStempel | null } | null };

/** Wurde dieses Spiel als Ausbildungsgeld-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAusbildungsgeldSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.ausbildungsgeld?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ausbildungsgeld-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Ausbildungsgeld {
  return istAusbildungsgeldSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function ausbildungsgeldStempelNachLaden(gameState: Quelle, schalter?: Ausbildungsgeld): AusbildungsgeldStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Ausbildungsgeld> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AusbildungsgeldStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).ausbildungsgeld;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ausbildungsgeld: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.ausbildungsgeld`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAusbildungsgeld<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, ausbildungsgeldStempelNachLaden(gameState as Quelle), istAusbildungsgeldSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAusbildungsgeldNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.ausbildungsgeld) && !istAusbildungsgeldSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function ausbildungsgeldRegelFuer(gameState: Quelle, matchdayId?: string | null): Ausbildungsgeld {
  const stempel = gameState?.seasonState?.ausbildungsgeld;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSBILDUNGSGELD=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function ausbildungsgeldNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSBILDUNGSGELD"] ?? process.env["OLY_AUSBILDUNGSGELD"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten Vorvertraege? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function ausbildungsgeldAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || ausbildungsgeldNotbremse()) return false;
  return ausbildungsgeldRegelFuer(gameState, matchdayId) === "neu";
}
