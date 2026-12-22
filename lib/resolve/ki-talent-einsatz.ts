/**
 * REGEL KI_TALENT_EINSATZ (22.12.; Doku `docs/regeln/ki-talent-einsatz.md`).
 *
 * Anlass: KI-Klubs holen junge Talente (`kiNachwuchs`), stellen sie aber rein nach Staerke fast nie auf (1 von 41 in sechs Spieltagen). Ein grosser Teil der Entfaltung haengt an
 * Einsaetzen (`entfaltungEinsatz`, 40 %), die Talente blieben also stehen.
 *
 *   "neu"  die KI-Aufstellung gibt Talenten Einsaetze dort, wo es wenig kostet (`lib/ai/ki-talent-einsatz.ts`)
 *   "alt"  wie vorher: rein nach Staerke
 *
 * NUR NEUE SPIELE: nur der Weg "neues Spiel" (`stempleKiTalentEinsatzNeuesSpiel`) stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_TALENT_EINSATZ=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiTalentEinsatzAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiTalentEinsatz = "alt" | "neu";

export type KiTalentEinsatzWechsel = RegelWechsel<KiTalentEinsatz>;

/** `ursprung: "neu"` = das Spiel wurde als Talent-Einsatz-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiTalentEinsatzStempel = RegelStempel<KiTalentEinsatz> & { ursprung?: "neu" };

export const KI_TALENT_EINSATZ_VORGABE: KiTalentEinsatz = "neu";

const kern = definiereRegelStempel<KiTalentEinsatz>({
  feld: "kiTalentEinsatz",
  envName: "OLY_KI_TALENT_EINSATZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_TALENT_EINSATZ_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiTalentEinsatzSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiTalentEinsatz?: KiTalentEinsatzStempel | null } | null };

function istKiTalentEinsatzSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiTalentEinsatz?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Talent-Einsatz-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiTalentEinsatz {
  return istKiTalentEinsatzSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiTalentEinsatzStempelNachLaden(gameState: Quelle, schalter?: KiTalentEinsatz): KiTalentEinsatzStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiTalentEinsatz> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiTalentEinsatzStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiTalentEinsatz;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiTalentEinsatz: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiTalentEinsatz`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiTalentEinsatz<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiTalentEinsatzStempelNachLaden(gameState as Quelle), istKiTalentEinsatzSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiTalentEinsatzNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiTalentEinsatz) && !istKiTalentEinsatzSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiTalentEinsatzFuer(gameState: Quelle, matchdayId?: string | null): KiTalentEinsatz {
  const stempel = gameState?.seasonState?.kiTalentEinsatz;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_TALENT_EINSATZ=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiTalentEinsatzNotbremse(): boolean {
  const roh = (process.env["OLY_KI_TALENT_EINSATZ"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiTalentEinsatzAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiTalentEinsatzNotbremse()) return false;
  return kiTalentEinsatzFuer(gameState, matchdayId) === "neu";
}

