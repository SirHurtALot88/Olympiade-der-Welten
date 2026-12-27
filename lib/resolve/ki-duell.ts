/**
 * REGEL KI_DUELL (27.12., Doku `docs/regeln/ki-duell.md`).
 *
 * Anlass (Paket K1 „Duelle klug spielen“): jede Disziplin ist ein Duell, die KI stellte aber nach einer Rangtabelle ueber alle 40 Teams auf und
 * kannte ihren Gegner nicht. Die KI liest jetzt je Spieltag Gegner, Abstand im Liga-Rang und Schluesselspiel und spielt offene Duelle mit den
 * Besten und Vollgas, klare mit geschonten Stars bzw. Ersatz (`lib/ai/spieltags-lage.ts`).
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_DUELL=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiDuellAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiDuell = "alt" | "neu";

export type KiDuellWechsel = RegelWechsel<KiDuell>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiDuellStempel = RegelStempel<KiDuell> & { ursprung?: "neu" };

export const KI_DUELL_VORGABE: KiDuell = "neu";

const kern = definiereRegelStempel<KiDuell>({
  feld: "kiDuell",
  envName: "OLY_KI_DUELL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_DUELL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiDuellSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiDuell?: KiDuellStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiDuellSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiDuell?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiDuell {
  return istKiDuellSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiDuellStempelNachLaden(gameState: Quelle, schalter?: KiDuell): KiDuellStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiDuell> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiDuellStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiDuell;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiDuell: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiDuell`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiDuell<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiDuellStempelNachLaden(gameState as Quelle), istKiDuellSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiDuellNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiDuell) && !istKiDuellSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiDuellFuer(gameState: Quelle, matchdayId?: string | null): KiDuell {
  const stempel = gameState?.seasonState?.kiDuell;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_DUELL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiDuellNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_DUELL"] ?? process.env["OLY_KI_DUELL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiDuellAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiDuellNotbremse()) return false;
  return kiDuellFuer(gameState, matchdayId) === "neu";
}
