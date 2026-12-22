/**
 * REGEL KAUF_HALTBAR (21.12., Doku `docs/regeln/kauf-haltbar.md`, Kern `lib/finance/vorstand-budgetfreigabe.ts`, Planer `lib/ai/organic-squad/draft-builder.ts`).
 *
 * Anlass, Chris 21.12.: Teams aus Liga 2 kauften nach dem Draft billige Spieler ab und teure vom freien Markt (Gehalt je Wechsel +8,3 statt +1,9) und landeten bei 149 % ihrer festen Einnahmen als Gehalt,
 * bezahlt ueber den Polster-Bonus der Gehaltsquote, waehrend 12 von 20 Teams bei 11 Spielern blieben. Chris: Die KI holt nur Spieler, die sie auf Dauer halten kann; Gehalt ueber den festen
 * Einnahmen ist nicht nachhaltig; wer Budget hat, fuellt lieber den Kader (z. B. 13 Spieler) auf, statt teure Spieler zu kaufen, die er sich nicht leisten kann.
 *
 * Wirkung (Mensch und KI gleich, ein Kern; KEIN harter 110-%-Deckel, der Polster-Bonus der Quote bleibt): (1) das Gehalt ueber den festen Einnahmen muss ueber die Vertragslaufzeit aus dem Polster
 * gedeckt sein (`gehaltPolsterBedarf`, Sperre im Kaufweg und Planer); (2) der Planer zaehlt das Handgeld zur Abloese; (3) der Kaderplaner fuellt unter dem Ziel zuerst auf: Plaetze bis Opt zum
 * Preis der billigsten Spieler reserviert, keine Fueller-Sperre (`economy.fuellenZuerst`); (4) kein Upgrade-Tausch und kein Umbau unter dem Optimum.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `lohnGebiet`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KAUF_HALTBAR=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 * Abfrage nur `kaufHaltbarAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaufHaltbar = "alt" | "neu";

export type KaufHaltbarWechsel = RegelWechsel<KaufHaltbar>;

/** `ursprung: "neu"` = das Spiel wurde als Kauf-haltbar-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaufHaltbarStempel = RegelStempel<KaufHaltbar> & { ursprung?: "neu" };

export const KAUF_HALTBAR_VORGABE: KaufHaltbar = "neu";

const kern = definiereRegelStempel<KaufHaltbar>({
  feld: "kaufHaltbar",
  envName: "OLY_KAUF_HALTBAR",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KAUF_HALTBAR_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaufHaltbarSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaufHaltbar?: KaufHaltbarStempel | null } | null };

/** Wurde dieses Spiel als Kauf-haltbar-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKaufHaltbarSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaufHaltbar?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Kauf-haltbar-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaufHaltbar {
  return istKaufHaltbarSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaufHaltbarStempelNachLaden(gameState: Quelle, schalter?: KaufHaltbar): KaufHaltbarStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaufHaltbar> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaufHaltbarStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaufHaltbar;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaufHaltbar: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaufHaltbar`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaufHaltbar<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaufHaltbarStempelNachLaden(gameState as Quelle), istKaufHaltbarSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaufHaltbarNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaufHaltbar) && !istKaufHaltbarSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaufHaltbarFuer(gameState: Quelle, matchdayId?: string | null): KaufHaltbar {
  const stempel = gameState?.seasonState?.kaufHaltbar;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KAUF_HALTBAR=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaufHaltbarNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KAUF_HALTBAR"] ?? process.env["OLY_KAUF_HALTBAR"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaufHaltbarAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaufHaltbarNotbremse()) return false;
  return kaufHaltbarFuer(gameState, matchdayId) === "neu";
}
