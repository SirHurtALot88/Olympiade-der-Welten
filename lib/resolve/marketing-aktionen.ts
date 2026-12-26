/**
 * REGEL MARKETING_AKTIONEN (26.12., Doku `docs/regeln/marketing-aktionen.md`). Alle vier Spieltage waehlt jeder Klub eine Marketing-Aktion
 * mit Folgen; Geld wird ueber den Werbetopf je Liga nur umverteilt. NUR NEUE SPIELE (Chris 26.12. zur Etappe 1: „Nein, nur in neuen
 * Spielen“, vom Koordinator auf die Aktionen uebertragen). Ein laufender Spielstand bleibt `alt`.
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND als Wechselliste der laufenden Saison (`seasonState.marketingAktionen`);
 * gebuchte Spieltage behalten ihren Wert. Nur das Anlegen eines Spiels stempelt `neu`; die Marke `ursprung` traegt das in die naechste Saison.
 * Die Mechanik liegt auf dem gemeinsamen Kern (lib/resolve/regel-stempel-kern.ts).
 *
 * SCHALTER `OLY_MARKETING_AKTIONEN` (Server):
 *   nicht gesetzt | "neu" | "an"      neue Regel (Standard)
 *   "alt" | "aus" | "0" | "false"     ab dem naechsten gewerteten Spieltag wieder die alte Regel
 *   "alt-sofort" | "aus-sofort"       Notbremse: ab sofort keine neue Wahl; schon Gewaehltes bleibt und wird im Werbetopf ausgeglichen
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type MarketingAktionen = "alt" | "neu";

export type MarketingAktionenWechsel = RegelWechsel<MarketingAktionen>;

export type MarketingAktionenStempel = RegelStempel<MarketingAktionen> & { ursprung?: "neu" };

export const MARKETING_AKTIONEN_VORGABE: MarketingAktionen = "neu";

const kern = definiereRegelStempel<MarketingAktionen>({
  feld: "marketingAktionen",
  envName: "OLY_MARKETING_AKTIONEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MARKETING_AKTIONEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const marketingAktionenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { marketingAktionen?: MarketingAktionenStempel | null } | null };

/** Wurde dieses Spiel mit Marketing-Aktionen angelegt? */
function istAktionenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.marketingAktionen?.ursprung === "neu";
}

function wirksamerSchalter(gameState: Quelle): MarketingAktionen {
  return istAktionenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Schaltet nie von `alt` auf `neu`. */
export function marketingAktionenStempelNachLaden(gameState: Quelle, schalter?: MarketingAktionen): MarketingAktionenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MarketingAktionen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MarketingAktionenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).marketingAktionen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, marketingAktionen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt den Stempel, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleMarketingAktionen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, marketingAktionenStempelNachLaden(gameState as Quelle), istAktionenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMarketingAktionenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.marketingAktionen) && !istAktionenSpiel(gameState as Quelle);
  const stempel = kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter());
  return schreibe(gameState, stempel, !schonAlt && stempel?.wechsel[0]?.format === "neu");
}

/** NOTBREMSE `OLY_MARKETING_AKTIONEN=alt-sofort`: wirkt sofort fuer jeden Spielstand. */
export function marketingAktionenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_MARKETING_AKTIONEN"] ?? process.env["OLY_MARKETING_AKTIONEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function marketingAktionenFuer(gameState: Quelle, matchdayId?: string | null): MarketingAktionen {
  const stempel = gameState?.seasonState?.marketingAktionen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}
