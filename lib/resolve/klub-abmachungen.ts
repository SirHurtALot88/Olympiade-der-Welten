/**
 * REGEL KLUB_ABMACHUNGEN (27.12., Doku `docs/regeln/klub-abmachungen.md`): Leihe als Thema im Klubgespräch und als Anruf, Berichtstausch,
 * Abmachungen zwischen KI-Klubs, Freundschaftsspiel. Gilt nur zusammen mit dem Klubgespräch (`klubGespraech`).
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KLUB_ABMACHUNGEN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `klubAbmachungenAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { klubGespraechAktivFuer } from "@/lib/resolve/klub-gespraech";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubAbmachungen = "alt" | "neu";

export type KlubAbmachungenWechsel = RegelWechsel<KlubAbmachungen>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlubAbmachungenStempel = RegelStempel<KlubAbmachungen> & { ursprung?: "neu" };

export const KLUB_ABMACHUNGEN_VORGABE: KlubAbmachungen = "neu";

const kern = definiereRegelStempel<KlubAbmachungen>({
  feld: "klubAbmachungen",
  envName: "OLY_KLUB_ABMACHUNGEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_ABMACHUNGEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubAbmachungenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubAbmachungen?: KlubAbmachungenStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKlubAbmachungenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klubAbmachungen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KlubAbmachungen {
  return istKlubAbmachungenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function klubAbmachungenStempelNachLaden(gameState: Quelle, schalter?: KlubAbmachungen): KlubAbmachungenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlubAbmachungen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlubAbmachungenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klubAbmachungen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubAbmachungen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.klubAbmachungen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubAbmachungen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, klubAbmachungenStempelNachLaden(gameState as Quelle), istKlubAbmachungenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlubAbmachungenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klubAbmachungen) && !istKlubAbmachungenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klubAbmachungenFuer(gameState: Quelle, matchdayId?: string | null): KlubAbmachungen {
  const stempel = gameState?.seasonState?.klubAbmachungen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KLUB_ABMACHUNGEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function klubAbmachungenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLUB_ABMACHUNGEN"] ?? process.env["OLY_KLUB_ABMACHUNGEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function klubAbmachungenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || klubAbmachungenNotbremse()) return false;
  return klubAbmachungenFuer(gameState, matchdayId) === "neu" && klubGespraechAktivFuer(gameState as never, matchdayId);
}
