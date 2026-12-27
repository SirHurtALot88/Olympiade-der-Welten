/**
 * REGEL KREDIT_GESPRAECH (27.12., Paket KM8, Doku `docs/regeln/klub-kredit.md`): Kredite im Klubgespräch, Klubs bieten selbst an, Stundung, Ausland zahm.
 *
 * Gilt nur zusammen mit dem Klubgespräch (`klubGespraech`) und den Zinsen (`zinsen`): ohne Untergrenze über dem Guthabenzins gäbe es keinen Schutz.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KREDIT_GESPRAECH=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kreditGespraechAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { klubGespraechAktivFuer } from "@/lib/resolve/klub-gespraech";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { zinsenAktivFuer } from "@/lib/resolve/zinsen";

export type KreditGespraech = "alt" | "neu";

export type KreditGespraechWechsel = RegelWechsel<KreditGespraech>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KreditGespraechStempel = RegelStempel<KreditGespraech> & { ursprung?: "neu" };

export const KREDIT_GESPRAECH_VORGABE: KreditGespraech = "neu";

const kern = definiereRegelStempel<KreditGespraech>({
  feld: "kreditGespraech",
  envName: "OLY_KREDIT_GESPRAECH",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KREDIT_GESPRAECH_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kreditGespraechSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kreditGespraech?: KreditGespraechStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKreditGespraechSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kreditGespraech?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KreditGespraech {
  return istKreditGespraechSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kreditGespraechStempelNachLaden(gameState: Quelle, schalter?: KreditGespraech): KreditGespraechStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KreditGespraech> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KreditGespraechStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kreditGespraech;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kreditGespraech: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kreditGespraech`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKreditGespraech<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kreditGespraechStempelNachLaden(gameState as Quelle), istKreditGespraechSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKreditGespraechNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kreditGespraech) && !istKreditGespraechSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kreditGespraechFuer(gameState: Quelle, matchdayId?: string | null): KreditGespraech {
  const stempel = gameState?.seasonState?.kreditGespraech;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KREDIT_GESPRAECH=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kreditGespraechNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KREDIT_GESPRAECH"] ?? process.env["OLY_KREDIT_GESPRAECH"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kreditGespraechAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kreditGespraechNotbremse()) return false;
  return kreditGespraechFuer(gameState, matchdayId) === "neu" && klubGespraechAktivFuer(gameState as never, matchdayId) && zinsenAktivFuer(gameState as never, matchdayId);
}
