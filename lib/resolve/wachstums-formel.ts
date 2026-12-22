/**
 * REGEL WACHSTUMS_FORMEL (22.12., Doku `docs/regeln/wachstums-formel.md`, Zahlen `WACHSTUMS_FORMEL` in `lib/training/wachstums-formel.ts`).
 *
 * Chris, 22.12.: "Leistung und Training [bringen] ungefaehr das Gleiche und Talent, Potenzial und das Alter [sind] quasi ein Multiplikator" und "Alter [...] das Gleiche brauchen wir eigentlich nur 1:1 fuers
 * Alter [wie beim Potenzial] ... losgeloest voneinander".
 *
 *   "neu"  Zuwachs = (Training + Leistung + kleiner Sockel) x Altersfaktor x Potenzialbremse; kein eigener Talentposten, kein Potenzial-Beschleuniger.
 *   "alt"  Stand der Wachstumsbremse (Entfaltung, Talent-Boden, Foerderkurve, Leistung gegen den Median).
 *
 * NUR NEUE SPIELE (nur der Weg "neues Spiel" stempelt `neu` mit `ursprung`) und nur zusammen mit der Wachstumsbremse (Grenze 78 und Tempo). Laden, Saisonwechsel und Spieltag fuehren den Wert
 * fort. Rueckweg `OLY_WACHSTUMS_FORMEL=alt` (ab dem naechsten gewerteten Spieltag). Abfrage nur `wachstumsFormelAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WachstumsFormel = "alt" | "neu";

export type WachstumsFormelWechsel = RegelWechsel<WachstumsFormel>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`). */
export type WachstumsFormelStempel = RegelStempel<WachstumsFormel> & { ursprung?: "neu" };

export const WACHSTUMS_FORMEL_VORGABE: WachstumsFormel = "neu";

const kern = definiereRegelStempel<WachstumsFormel>({
  feld: "wachstumsFormel",
  envName: "OLY_WACHSTUMS_FORMEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WACHSTUMS_FORMEL_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const wachstumsFormelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { wachstumsFormel?: WachstumsFormelStempel | null } | null };
type Stand = Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null };

const istFormelSpiel = (gameState: Quelle): boolean => gameState?.seasonState?.wachstumsFormel?.ursprung === "neu";

/** Ein Spiel, das nie mit der Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
const wirksamerSchalter = (gameState: Quelle): WachstumsFormel => (istFormelSpiel(gameState) ? kern.schalter() : "alt");

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function wachstumsFormelStempelNachLaden(gameState: Quelle, schalter?: WachstumsFormel): WachstumsFormelStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Stand>(gameState: T, stempel: RegelStempel<WachstumsFormel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const vorher = (gameState.seasonState as unknown as { wachstumsFormel?: WachstumsFormelStempel | null }).wachstumsFormel;
  const neu: WachstumsFormelStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}) };
  if (vorher && JSON.stringify(vorher) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wachstumsFormel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.wachstumsFormel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleWachstumsFormel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, wachstumsFormelStempelNachLaden(gameState as Quelle), istFormelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleWachstumsFormelNeuesSpiel<T extends Stand>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.wachstumsFormel) && !istFormelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function wachstumsFormelFuer(gameState: Quelle, matchdayId?: string | null): WachstumsFormel {
  const stempel = gameState?.seasonState?.wachstumsFormel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** Gilt die neue Formel? Nur zusammen mit der Wachstumsbremse (die Aufrufer fragen beides ab). */
export function wachstumsFormelAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  return Boolean(gameState) && wachstumsFormelFuer(gameState!, matchdayId) === "neu";
}
