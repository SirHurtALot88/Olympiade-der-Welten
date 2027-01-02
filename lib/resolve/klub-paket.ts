/**
 * REGEL KLUB_PAKET (02.01., Klubgespräch S2, Doku `docs/regeln/klub-gespraech.md`).
 *
 * Schützenhilfe am Gesprächstisch, Leihe im Paket (Gebühr steckt in den anderen Posten) und die neue Gefallen-Liste
 * (klein: Bericht, Vortritt, Leihe; groß: Schützenhilfe, günstiger Kredit, Rate später).
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`.
 * Rückweg `OLY_KLUB_PAKET=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `klubPaketAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KlubPaket = "alt" | "neu";

export type KlubPaketWechsel = RegelWechsel<KlubPaket>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KlubPaketStempel = RegelStempel<KlubPaket> & { ursprung?: "neu" };

export const KLUB_PAKET_VORGABE: KlubPaket = "neu";

const kern = definiereRegelStempel<KlubPaket>({
  feld: "klubPaket",
  envName: "OLY_KLUB_PAKET",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KLUB_PAKET_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const klubPaketSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { klubPaket?: KlubPaketStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKlubPaketSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.klubPaket?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KlubPaket {
  return istKlubPaketSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function klubPaketStempelNachLaden(gameState: Quelle, schalter?: KlubPaket): KlubPaketStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KlubPaket> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KlubPaketStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).klubPaket;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, klubPaket: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.klubPaket`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKlubPaket<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, klubPaketStempelNachLaden(gameState as Quelle), istKlubPaketSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKlubPaketNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.klubPaket) && !istKlubPaketSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function klubPaketFuer(gameState: Quelle, matchdayId?: string | null): KlubPaket {
  const stempel = gameState?.seasonState?.klubPaket;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KLUB_PAKET=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function klubPaketNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KLUB_PAKET"] ?? process.env["OLY_KLUB_PAKET"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function klubPaketAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || klubPaketNotbremse()) return false;
  return klubPaketFuer(gameState, matchdayId) === "neu";
}
