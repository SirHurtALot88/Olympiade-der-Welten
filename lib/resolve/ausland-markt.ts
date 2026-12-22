/**
 * REGEL AUSLAND_MARKT (22.12., Doku `docs/regeln/ausland-markt.md`).
 *
 * Chris 22.12.: ein Spieler wechselt ins Ausland nur, wenn er deutlich mehr verdient; Auslandsklubs sollen aggressiv und auch fuer die Breite kaufen.
 *
 *   "neu"  Gehalt mindestens 15 % ueber dem heutigen (Angebote und Handel der Auslandsklubs, der Klub zahlt es auch), Kauf nach Rolle statt Schnitt der besten sechs,
 *          Angebote an uns und KI-Kaeufe im Ausland auch im Fenster zum Saisonwechsel
 *   "alt"  wie vorher
 *
 * NUR NEUE SPIELE; Rueckweg `OLY_AUSLAND_MARKT=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `auslandMarktAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandMarkt = "alt" | "neu";

export type AuslandMarktWechsel = RegelWechsel<AuslandMarkt>;

/** `ursprung: "neu"` = das Spiel wurde als Auslandsmarkt-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandMarktStempel = RegelStempel<AuslandMarkt> & { ursprung?: "neu" };

export const AUSLAND_MARKT_VORGABE: AuslandMarkt = "neu";

const kern = definiereRegelStempel<AuslandMarkt>({
  feld: "auslandMarkt",
  envName: "OLY_AUSLAND_MARKT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_MARKT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandMarktSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandMarkt?: AuslandMarktStempel | null } | null };

/** Wurde dieses Spiel als Auslandsmarkt-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandMarktSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandMarkt?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Auslandsmarkt-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandMarkt {
  return istAuslandMarktSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandMarktStempelNachLaden(gameState: Quelle, schalter?: AuslandMarkt): AuslandMarktStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandMarkt> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandMarktStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandMarkt;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandMarkt: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandMarkt`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandMarkt<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandMarktStempelNachLaden(gameState as Quelle), istAuslandMarktSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandMarktNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandMarkt) && !istAuslandMarktSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandMarktFuer(gameState: Quelle, matchdayId?: string | null): AuslandMarkt {
  const stempel = gameState?.seasonState?.auslandMarkt;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_MARKT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandMarktNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_MARKT"] ?? process.env["OLY_AUSLAND_MARKT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? Ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandMarktAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandMarktNotbremse()) return false;
  return auslandMarktFuer(gameState, matchdayId) === "neu";
}
