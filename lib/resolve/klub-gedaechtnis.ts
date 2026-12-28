/**
 * REGEL KLUB_GEDAECHTNIS (27.12., Paket KM1, Doku `docs/regeln/klub-gedaechtnis.md`).
 *
 * Chris (27.12.): „Manager mit Gedächtnis sollte es definitiv geben.“ Klub-Beziehungen bleiben über die Saisons, jeder KI-Manager merkt sich,
 * was Klubs ihm getan haben, und das wirkt am Verhandlungstisch und beim Kredit (`lib/klub/klub-beziehung.ts`).
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KLUB_GEDAECHTNIS=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `klubGedaechtnisAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubGedaechtnis = "alt" | "neu";

export type KlubGedaechtnisWechsel = RegelWechsel<KlubGedaechtnis>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlubGedaechtnisStempel = RegelStempel<KlubGedaechtnis> & { ursprung?: "neu" };

export const KLUB_GEDAECHTNIS_VORGABE: KlubGedaechtnis = "neu";

const kern = definiereRegelStempel<KlubGedaechtnis>({
  feld: "klubGedaechtnis",
  envName: "OLY_KLUB_GEDAECHTNIS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_GEDAECHTNIS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubGedaechtnisSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubGedaechtnis?: KlubGedaechtnisStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKlubGedaechtnisSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klubGedaechtnis?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KlubGedaechtnis {
  return istKlubGedaechtnisSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function klubGedaechtnisStempelNachLaden(gameState: Quelle, schalter?: KlubGedaechtnis): KlubGedaechtnisStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlubGedaechtnis> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlubGedaechtnisStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klubGedaechtnis;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubGedaechtnis: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.klubGedaechtnis`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubGedaechtnis<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, klubGedaechtnisStempelNachLaden(gameState as Quelle), istKlubGedaechtnisSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlubGedaechtnisNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klubGedaechtnis) && !istKlubGedaechtnisSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klubGedaechtnisFuer(gameState: Quelle, matchdayId?: string | null): KlubGedaechtnis {
  const stempel = gameState?.seasonState?.klubGedaechtnis;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KLUB_GEDAECHTNIS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function klubGedaechtnisNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLUB_GEDAECHTNIS"] ?? process.env["OLY_KLUB_GEDAECHTNIS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function klubGedaechtnisAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || klubGedaechtnisNotbremse()) return false;
  return klubGedaechtnisFuer(gameState, matchdayId) === "neu";
}
