/**
 * REGEL NACHWUCHS_RESERVE (22.12., Doku `docs/regeln/nachwuchs-reserve.md`).
 *
 * Anlass, Chris 22.12.: mehr junge, schwaechere Spieler auf dem Markt, damit ab Saison 2 weltweit noch Auswahl da ist. Die Welt hatte eine feste Zahl Figuren (2.984), die
 * Klubs sind aber voller als frueher. Die Logik steht in `lib/nachwuchs/nachwuchs-reserve.ts`, dieser Stempel schaltet sie.
 *
 *   "neu"  beim Saisonwechsel kommen neue Figuren dazu, bis nach dem Fenster genug frei sind; wer zwei Saisonwechsel ohne Klub bleibt, beendet die Karriere und kommt mit 18 neu
 *   "alt"  feste Spielerzahl wie bisher (schon angelegte Figuren bleiben)
 *
 * NUR NEUE SPIELE (wie `karriereEnde`, auf dem die Vereinslosen-Regel aufsetzt): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den
 * Wert fort und schalten NIE von `alt` auf `neu`. Die einzige Abfrage ist `nachwuchsReserveFuer` bzw. `nachwuchsReserveAktivFuer`.
 *
 * SCHALTER `OLY_NACHWUCHS` (Server):
 *   nicht gesetzt | "neu" | "an"                      neues Spiel bekommt `neu` (Standard)
 *   "alt" | "aus" | "0" | "false"                     Rueckweg: neue Spiele starten `alt`, ein laufendes `neu`-Spiel wechselt ab dem naechsten gewerteten Spieltag zurueck
 *   "alt-sofort" | "aus-sofort"                       Notbremse: keine neuen Figuren und kein Karriereende wegen Vereinslosigkeit mehr
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type NachwuchsReserve = "alt" | "neu";

export type NachwuchsReserveWechsel = RegelWechsel<NachwuchsReserve>;

/** `ursprung: "neu"` = das Spiel wurde mit der Nachwuchs-Reserve angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type NachwuchsReserveStempel = RegelStempel<NachwuchsReserve> & { ursprung?: "neu" };

export const NACHWUCHS_RESERVE_VORGABE: NachwuchsReserve = "neu";

const kern = definiereRegelStempel<NachwuchsReserve>({
  feld: "nachwuchsReserve",
  envName: "OLY_NACHWUCHS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: NACHWUCHS_RESERVE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const nachwuchsReserveSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { nachwuchsReserve?: NachwuchsReserveStempel | null } | null };

/** Wurde dieses Spiel mit der Nachwuchs-Reserve angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istNachwuchsReserveSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.nachwuchsReserve?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie mit der Nachwuchs-Reserve angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): NachwuchsReserve {
  return istNachwuchsReserveSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function nachwuchsReserveStempelNachLaden(gameState: Quelle, schalter?: NachwuchsReserve): NachwuchsReserveStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<NachwuchsReserve> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: NachwuchsReserveStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).nachwuchsReserve;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, nachwuchsReserve: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.nachwuchsReserve`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleNachwuchsReserve<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, nachwuchsReserveStempelNachLaden(gameState as Quelle), istNachwuchsReserveSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers, nur im Battle-Modus. Rein und idempotent. */
export function stempleNachwuchsReserveNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  if (gameState.scenarioMeta?.gameMode !== "battle") return stempleNachwuchsReserve(gameState);
  const schonAlt = Boolean(gameState.seasonState.nachwuchsReserve) && !istNachwuchsReserveSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function nachwuchsReserveFuer(gameState: Quelle, matchdayId?: string | null): NachwuchsReserve {
  const stempel = gameState?.seasonState?.nachwuchsReserve;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_NACHWUCHS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function nachwuchsReserveNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_NACHWUCHS"] ?? process.env["OLY_NACHWUCHS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Nachwuchs-Reserve? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer nein. */
export function nachwuchsReserveAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || nachwuchsReserveNotbremse()) return false;
  return nachwuchsReserveFuer(gameState, matchdayId) === "neu";
}
