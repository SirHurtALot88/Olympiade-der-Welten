/**
 * REGEL VERHANDLUNG-INTERESSEN (21.12.; Doku `docs/regeln/verhandlung-interessen.md`, baut auf `verhandlungSpielraum`).
 *
 * Chris 21.12.: Verhandlungen muessen sich nach Football Manager anfuehlen. Der Verkaeufer hat eigene Interessen: andere Klubs bieten mit (Mitbieter, echte Gebote aus `kiGebote`), ein Verkauf an den
 * Tabellennachbarn kostet einen Rivalen-Aufschlag, und ein Spieler, der wechseln will (Moral), ist billiger (der Veteran beim kleinen Klub). Alles als Zeilen im Angebotskasten.
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleVerhandlungInteressenNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten NIE von `alt` auf `neu`.
 * Rueckweg `OLY_VERHANDLUNG_INTERESSEN=alt` ab dem naechsten gewerteten Spieltag (Nachfrage und Wechselwunsch neutral 1,00, kein Rivale), Notbremse `alt-sofort` (sofort fuer jeden Spielstand).
 *
 * Gezeigt = gebucht: die Regel steht IM SPIELSTAND (`seasonState.verhandlungInteressen`); jede Rechenstelle fragt `verhandlungInteressenAktivFuer(gameState)`, nie `process.env`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerhandlungInteressen = "alt" | "neu";

export type VerhandlungInteressenWechsel = RegelWechsel<VerhandlungInteressen>;

/** `ursprung: "neu"` = das Spiel wurde als Verhandlungs-Interessen-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerhandlungInteressenStempel = RegelStempel<VerhandlungInteressen> & { ursprung?: "neu" };

export const VERHANDLUNG_INTERESSEN_VORGABE: VerhandlungInteressen = "neu";

const kern = definiereRegelStempel<VerhandlungInteressen>({
  feld: "verhandlungInteressen",
  envName: "OLY_VERHANDLUNG_INTERESSEN",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERHANDLUNG_INTERESSEN_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verhandlungInteressenSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verhandlungInteressen?: VerhandlungInteressenStempel | null } | null };

/** Wurde dieses Spiel als Verhandlungs-Interessen-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerhandlungInteressenSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verhandlungInteressen?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Verhandlungs-Interessen-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerhandlungInteressen {
  return istVerhandlungInteressenSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verhandlungInteressenStempelNachLaden(gameState: Quelle, schalter?: VerhandlungInteressen): VerhandlungInteressenStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerhandlungInteressen> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerhandlungInteressenStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verhandlungInteressen;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verhandlungInteressen: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verhandlungInteressen`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerhandlungInteressen<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verhandlungInteressenStempelNachLaden(gameState as Quelle), istVerhandlungInteressenSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerhandlungInteressenNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verhandlungInteressen) && !istVerhandlungInteressenSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verhandlungInteressenFuer(gameState: Quelle, matchdayId?: string | null): VerhandlungInteressen {
  const stempel = gameState?.seasonState?.verhandlungInteressen;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERHANDLUNG_INTERESSEN=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verhandlungInteressenNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERHANDLUNG_INTERESSEN"] ?? process.env["OLY_VERHANDLUNG_INTERESSEN"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gelten die Interessen der Gegenseite (Mitbieter, Rivale, Wechselwunsch)? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function verhandlungInteressenAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verhandlungInteressenNotbremse()) return false;
  return verhandlungInteressenFuer(gameState, matchdayId) === "neu";
}
