/**
 * REGEL LOHN_UNTEN (21.12., Doku `docs/regeln/lohn-unten.md`, Zahlen `LOHN_UNTEN` in `lib/contracts/gehaltskurve.ts`).
 *
 * Anlass, Chris 21.12.: „flach die Gehaltskurve unten rum generell noch mal etwas ab“. Schwache Spieler (Marktwert etwa 10 bis 20) spielen selten und sollen deutlich billiger werden
 * (etwa 2 bis 3 C statt 5 bis 6 C), damit die Kader voll werden und Liga 2 mehr Spieler bezahlen kann. Die Stars bleiben unveraendert: der Faktor ist unten klein und wird mit dem Marktwert weich 1.
 * Er steht AUSSERHALB der Normierung (die Summe der Gehaelter sinkt, den Rest regelt die Lohnhoehe), nie ein harter Deckel.
 *
 * NUR NEUE SPIELE (wie `lohnKlassen`, Muster `ursprung`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_LOHN_UNTEN=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort` (sofort fuer jeden Spielstand). Abfrage nur `lohnUntenAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import { schalterGemerkt } from "@/lib/foundation/rechen-merker";
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type LohnUnten = "alt" | "neu";

export type LohnUntenWechsel = RegelWechsel<LohnUnten>;

/** `ursprung: "neu"` = das Spiel wurde als Lohn-unten-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type LohnUntenStempel = RegelStempel<LohnUnten> & { ursprung?: "neu" };

export const LOHN_UNTEN_VORGABE: LohnUnten = "neu";

const kern = definiereRegelStempel<LohnUnten>({
  feld: "lohnUnten",
  envName: "OLY_LOHN_UNTEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: LOHN_UNTEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const lohnUntenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { lohnUnten?: LohnUntenStempel | null } | null };

/** Wurde dieses Spiel als Lohn-unten-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istLohnUntenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.lohnUnten?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Lohn-unten-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): LohnUnten {
  return istLohnUntenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function lohnUntenStempelNachLaden(gameState: Quelle, schalter?: LohnUnten): LohnUntenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<LohnUnten> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: LohnUntenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).lohnUnten;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, lohnUnten: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.lohnUnten`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleLohnUnten<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, lohnUntenStempelNachLaden(gameState as Quelle), istLohnUntenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleLohnUntenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.lohnUnten) && !istLohnUntenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function lohnUntenFuer(gameState: Quelle, matchdayId?: string | null): LohnUnten {
  const stempel = gameState?.seasonState?.lohnUnten;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_LOHN_UNTEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function lohnUntenNotbremse(): boolean {
  return schalterGemerkt("lohnUntenNotbremse", () => {
    const roh = (process.env["NEXT_PUBLIC_OLY_LOHN_UNTEN"] ?? process.env["OLY_LOHN_UNTEN"] ?? "").trim().toLowerCase();
    return roh === "alt-sofort" || roh === "aus-sofort";
  });
}

/** Gelten die Lohn-unten? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function lohnUntenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || lohnUntenNotbremse()) return false;
  return lohnUntenFuer(gameState, matchdayId) === "neu";
}
