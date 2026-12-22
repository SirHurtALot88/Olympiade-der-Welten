/**
 * REGEL WECHSEL_GEHALT (22.12., Doku `docs/regeln/ki-angebote.md`).
 *
 * Chris 22.12.: „er würde nur wechseln wenn er deutlich mehr verdient, und bei dem niveau müsste er das ja auch locker bekommen"
 *
 *   "neu"  ein Spieler wechselt zwischen Klubs nur, wenn das neue Gehalt mindestens 15 % über dem heutigen liegt (Ausnahmen in `lib/market/spieler-zustimmung.ts`), für KI und Mensch gleich
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_WECHSEL_GEHALT=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `wechselGehaltAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WechselGehalt = "alt" | "neu";

export type WechselGehaltWechsel = RegelWechsel<WechselGehalt>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type WechselGehaltStempel = RegelStempel<WechselGehalt> & { ursprung?: "neu" };

export const WECHSEL_GEHALT_VORGABE: WechselGehalt = "neu";

const kern = definiereRegelStempel<WechselGehalt>({
  feld: "wechselGehalt",
  envName: "OLY_WECHSEL_GEHALT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WECHSEL_GEHALT_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const wechselGehaltSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { wechselGehalt?: WechselGehaltStempel | null } | null };

function istWechselGehaltSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.wechselGehalt?.ursprung === "neu";
}

/** Ein Spiel, das nie mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): WechselGehalt {
  return istWechselGehaltSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function wechselGehaltStempelNachLaden(gameState: Quelle, schalter?: WechselGehalt): WechselGehaltStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<WechselGehalt> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: WechselGehaltStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).wechselGehalt;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wechselGehalt: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleWechselGehalt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, wechselGehaltStempelNachLaden(gameState as Quelle), istWechselGehaltSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleWechselGehaltNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.wechselGehalt) && !istWechselGehaltSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function wechselGehaltFuer(gameState: Quelle, matchdayId?: string | null): WechselGehalt {
  const stempel = gameState?.seasonState?.wechselGehalt;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt die Gehaltsregel beim Wechsel in diesem Spielstand? */
export function wechselGehaltAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return Boolean(gameState) && wechselGehaltFuer(gameState as Quelle, matchdayId) === "neu";
}
