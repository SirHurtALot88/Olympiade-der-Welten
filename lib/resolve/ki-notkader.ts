/**
 * REGEL KI_NOTKADER (22.12.; Doku `docs/regeln/ki-notkader.md`, PM-Entscheidung 22.12. mit Chris' Delegation).
 *
 * Anlass (Messlauf 7, Saison 4): Das KI-Team N-N hatte nach dem Saisonwechsel nur 4 Spieler und 0,3 C Kasse. Das Auffuellen laeuft nur im Fenster, danach (Kasse 11 C) blieb das Team ohne Aufstellung bis zum Mittelfenster.
 *
 *   "neu"  Hat ein KI-Team vor einem Spieltag weniger als den Pflichtkader (11) Spieler, fuellt es auch ausserhalb des Fensters auf 11 auf, nur mit Vereinslosen (guenstigste zuerst, nie ins Minus). Im Notstand reicht es, wenn die Kasse die ersten 5 Spieltagsraten des Gehalts traegt; die Grenze von 4 Kaeufen je Lauf gilt nicht.
 *   "alt"  wie vorher (nur im Fenster)
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleKiNotkaderNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_NOTKADER=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiNotkaderAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiNotkader = "alt" | "neu";

export type KiNotkaderWechsel = RegelWechsel<KiNotkader>;

/** `ursprung: "neu"` = das Spiel wurde als Notkader-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiNotkaderStempel = RegelStempel<KiNotkader> & { ursprung?: "neu" };

export const KI_NOTKADER_VORGABE: KiNotkader = "neu";

const kern = definiereRegelStempel<KiNotkader>({
  feld: "kiNotkader",
  envName: "OLY_KI_NOTKADER",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_NOTKADER_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiNotkaderSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiNotkader?: KiNotkaderStempel | null } | null };

function istKiNotkaderSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiNotkader?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Notkader-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiNotkader {
  return istKiNotkaderSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiNotkaderStempelNachLaden(gameState: Quelle, schalter?: KiNotkader): KiNotkaderStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiNotkader> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiNotkaderStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiNotkader;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiNotkader: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiNotkader`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiNotkader<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiNotkaderStempelNachLaden(gameState as Quelle), istKiNotkaderSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiNotkaderNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiNotkader) && !istKiNotkaderSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiNotkaderFuer(gameState: Quelle, matchdayId?: string | null): KiNotkader {
  const stempel = gameState?.seasonState?.kiNotkader;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_NOTKADER=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiNotkaderNotbremse(): boolean {
  const roh = (process.env["OLY_KI_NOTKADER"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt der Notkader? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiNotkaderAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiNotkaderNotbremse()) return false;
  return kiNotkaderFuer(gameState, matchdayId) === "neu";
}

