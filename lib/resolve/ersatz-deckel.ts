/**
 * REGEL ERSATZ_DECKEL (22.12.; Doku `docs/regeln/ersatz-deckel.md`, Konzept `gesamtkonzept.md` 8c, Chris 18.12. 23:19: „nichts voellig ausserhalb der Sinnhaftigkeit“).
 *
 * Anlass (Messlauf 22.12.): Der Ersatz-Deckel der Kaeufer-Bewertung (`Preis(Alternative) + 0,5 × Mehrwert`) liess von 110 geprueften Zielen 101 auf Zahlungsbereitschaft null fallen, 9 Gebote je Fenster fuer 40 Teams.
 *
 *   "neu"  Die Grenze ist einfach: ein Kaeufer zahlt nie das Doppelte (oder mehr) von dem, was eine gleichwertige (Nutzen mindestens 80 %), wirklich verfuegbare Alternative kostet. Stufen- und Richtpreis-Deckel bleiben.
 *   "alt"  wie vorher (Preis der Alternative + 0,5 × Mehrwert)
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ (`stempleErsatzDeckelNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_ERSATZ_DECKEL=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `ersatzDeckelAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ErsatzDeckel = "alt" | "neu";

export type ErsatzDeckelWechsel = RegelWechsel<ErsatzDeckel>;

/** `ursprung: "neu"` = das Spiel wurde als Ersatz-Deckel-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type ErsatzDeckelStempel = RegelStempel<ErsatzDeckel> & { ursprung?: "neu" };

export const ERSATZ_DECKEL_VORGABE: ErsatzDeckel = "neu";

const kern = definiereRegelStempel<ErsatzDeckel>({
  feld: "ersatzDeckel",
  envName: "OLY_ERSATZ_DECKEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: ERSATZ_DECKEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const ersatzDeckelSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { ersatzDeckel?: ErsatzDeckelStempel | null } | null };

function istErsatzDeckelSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.ersatzDeckel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Ersatz-Deckel-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): ErsatzDeckel {
  return istErsatzDeckelSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function ersatzDeckelStempelNachLaden(gameState: Quelle, schalter?: ErsatzDeckel): ErsatzDeckelStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<ErsatzDeckel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ErsatzDeckelStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).ersatzDeckel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, ersatzDeckel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.ersatzDeckel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleErsatzDeckel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, ersatzDeckelStempelNachLaden(gameState as Quelle), istErsatzDeckelSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleErsatzDeckelNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.ersatzDeckel) && !istErsatzDeckelSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function ersatzDeckelFuer(gameState: Quelle, matchdayId?: string | null): ErsatzDeckel {
  const stempel = gameState?.seasonState?.ersatzDeckel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_ERSATZ_DECKEL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function ersatzDeckelNotbremse(): boolean {
  const roh = (process.env["OLY_ERSATZ_DECKEL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Ersatz-Deckel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function ersatzDeckelAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || ersatzDeckelNotbremse()) return false;
  return ersatzDeckelFuer(gameState, matchdayId) === "neu";
}

