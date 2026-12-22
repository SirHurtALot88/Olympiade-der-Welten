/**
 * REGEL KI_FEHLKAUF (22.12., Doku `docs/regeln/ki-fehlkauf.md`).
 *
 * Chris, 22.12.: „wenn ein Team Bedarf sieht oder denkt, boah, ich habe mich hier irgendwie verpickt … und will den verkaufen … und versuche für das Geld jemand anderen zu kriegen, ist das ja ein legitimer Weg
 * und man kann das vorher machen.“ Der Wechsel selbst bleibt im Transferfenster.
 *
 * Wirkung (`lib/ai/ki-fehlkauf.ts`): nach einigen gewerteten Spieltagen gibt ein KI-Klub einen Fehlkauf (sitzt nur draußen oder zu teuer für die Leistung) ab, sagt den Verkauf einem KI-Klub fest zu und sucht
 * mit Erlös und freiem Gehalt Ersatz.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `angebotsStreuung`). Rueckweg `OLY_KI_FEHLKAUF=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `kiFehlkaufAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiFehlkauf = "alt" | "neu";

export type KiFehlkaufWechsel = RegelWechsel<KiFehlkauf>;

/** `ursprung: "neu"` = das Spiel wurde als Fehlkauf-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiFehlkaufStempel = RegelStempel<KiFehlkauf> & { ursprung?: "neu" };

export const KI_FEHLKAUF_VORGABE: KiFehlkauf = "neu";

const kern = definiereRegelStempel<KiFehlkauf>({
  feld: "kiFehlkauf",
  envName: "OLY_KI_FEHLKAUF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_FEHLKAUF_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiFehlkaufSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiFehlkauf?: KiFehlkaufStempel | null } | null };

/** Wurde dieses Spiel als Fehlkauf-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiFehlkaufSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiFehlkauf?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Fehlkauf-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiFehlkauf {
  return istKiFehlkaufSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiFehlkaufStempelNachLaden(gameState: Quelle, schalter?: KiFehlkauf): KiFehlkaufStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiFehlkauf> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiFehlkaufStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiFehlkauf;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiFehlkauf: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiFehlkauf`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiFehlkauf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiFehlkaufStempelNachLaden(gameState as Quelle), istKiFehlkaufSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiFehlkaufNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiFehlkauf) && !istKiFehlkaufSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiFehlkaufFuer(gameState: Quelle, matchdayId?: string | null): KiFehlkauf {
  const stempel = gameState?.seasonState?.kiFehlkauf;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_FEHLKAUF=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiFehlkaufNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_FEHLKAUF"] ?? process.env["OLY_KI_FEHLKAUF"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiFehlkaufAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiFehlkaufNotbremse()) return false;
  return kiFehlkaufFuer(gameState, matchdayId) === "neu";
}

