/**
 * REGEL VERHANDLUNGSTISCH (24.12., Scheibe 1; Regeltext `docs/regeln/verhandlungstisch.md`, Kern `lib/finance/verhandlungstisch.ts`).
 *
 * Anlass, Chris 24.12.: „nee nicht mit so einzelnen punkten sondern so ein verhandlungsmenü wie bei civilization wo man einzelne punkte
 * hinzufügen kann oder bie warhammer total war … modular bauen“, Mockup „Verhandlungstisch“ abgenommen mit „ja genau so!“.
 *
 * AUCH LAUFENDE SPIELE (Chris 24.12.: „aber der verhandlungstisch muss immer funktionieren im neuen stil“). Der Tisch ist ein Weg zu verhandeln,
 * keine Wertung: er gilt sofort, auch mitten in der Saison; Unterschriebenes und verbrauchte Gespräche bleiben. Rückweg
 * `OLY_VERHANDLUNGSTISCH=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `verhandlungstischAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Verhandlungstisch = "alt" | "neu";

export type VerhandlungstischWechsel = RegelWechsel<Verhandlungstisch>;

/**
 * `alle: true` = Stempel der Fassung für alle Spiele. Stempel ohne diese Marke stammen aus der kurzen Fassung „nur neue Spiele“ (dort trug
 * jedes laufende Spiel `alt`) und zählen nicht mehr.
 */
export type VerhandlungstischStempel = RegelStempel<Verhandlungstisch> & { alle?: true };

export const VERHANDLUNGSTISCH_VORGABE: Verhandlungstisch = "neu";

const kern = definiereRegelStempel<Verhandlungstisch>({
  feld: "verhandlungstisch",
  envName: "OLY_VERHANDLUNGSTISCH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNGSTISCH_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungstischSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verhandlungstisch?: VerhandlungstischStempel | null } | null };

const gueltig = (gameState: Quelle): VerhandlungstischStempel | null => {
  const stempel = gameState?.seasonState?.verhandlungstisch;
  return stempel?.alle && stempel.wechsel?.length ? stempel : null;
};

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function verhandlungstischStempelNachLaden(gameState: Quelle, schalter: Verhandlungstisch = kern.schalter()): VerhandlungstischStempel | null {
  if (!gameState) return null;
  if (gueltig(gameState)) {
    const stempel = kern.stempelNachLaden(gameState, schalter);
    return stempel ? { ...stempel, alle: true } : null;
  }
  const seasonId = gameState.seasonState?.seasonId ?? gameState.season?.id ?? null;
  return seasonId ? { seasonId, wechsel: [{ ab: null, format: schalter }], alle: true } : null;
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verhandlungstisch`. Rein und idempotent. */
export function stempleVerhandlungstisch<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const neu = verhandlungstischStempelNachLaden(gameState as Quelle);
  if (!neu) return gameState;
  const alt = gameState.seasonState.verhandlungstisch;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungstisch: neu } };
}

/** NEUES SPIEL: derselbe Stempel (der Tisch gilt fuer alle Spiele). */
export const stempleVerhandlungstischNeuesSpiel = stempleVerhandlungstisch;

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel: der Schalter. */
export function verhandlungstischFuer(gameState: Quelle, matchdayId?: string | null): Verhandlungstisch {
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  const stempel = gueltig(gameState);
  if (stempel && saisonId && stempel.seasonId === saisonId) return kern.fuer(gameState, matchdayId);
  return kern.schalter();
}

/** NOTBREMSE `OLY_VERHANDLUNGSTISCH=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verhandlungstischNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNGSTISCH"] ?? process.env["OLY_VERHANDLUNGSTISCH"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Verhandlungstisch-Stempel? Ohne Spielstand (null) und bei Notbremse immer nein. */
export function verhandlungstischAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verhandlungstischNotbremse()) return false;
  return verhandlungstischFuer(gameState, matchdayId) === "neu";
}
