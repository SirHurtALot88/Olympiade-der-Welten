/**
 * REGEL WACHSTUMS_BREMSE (22.12., Doku `docs/regeln/wachstums-bremse.md`, Zahlen `WACHSTUMS_BREMSE` in `lib/training/entwicklung-alter.ts`).
 *
 * Anlass, Chris 22.12.: „Spielerwachstum staerker bremsen, ja.“ Messlauf 7: ein Viertel der Spieler legt je Saison mehr als 30 Attributpunkte zu (die Juengsten im Schnitt +36 bis +41).
 *
 *   "neu"  Die weiche Saisonbremse auf den Zuwachs beginnt frueher (`WACHSTUMS_BREMSE.start` statt `bremseStartNeu7`), fuer Kader und Spieler ohne Kader gleich; Wiedergeborene
 *          starten naeher an ihrem neuen Potenzial (`KARRIERE_ZAHLEN.wachstumsBremse`), damit die Welt trotz kleinerer Spruenge nicht schrumpft. Kein harter Deckel.
 *   "alt"  Bremse und Wiedergeburt wie in "neu8"
 *
 * Der hoehere Wiedergeburts-Start ist EINZELN umstellbar (er aendert einen Wert von Chris vom 21.12.): `OLY_WIEDERGEBURT_START=alt` schreibt `wiedergeburt: "alt"` in den Stempel
 * (Start wieder 62 bis 80 %, die staerkere Bremse bleibt). Wie oben: nur beim Stempeln gelesen, nie von `alt` zurueck.
 *
 * NUR NEUE SPIELE und nur mit `entwicklungsRegel` "neu8" (Messregel: die Wirkung ist nur im Rechenmodell geschaetzt): nur der Weg „neues Spiel“ (`stempleWachstumsBremseNeuesSpiel`) stempelt `neu`;
 * Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`. Rueckweg `OLY_WACHSTUMS_BREMSE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `wachstumsBremseAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { wachstumsBremseStart } from "@/lib/training/entwicklung-alter";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type WachstumsBremse = "alt" | "neu";

export type WachstumsBremseWechsel = RegelWechsel<WachstumsBremse>;

/** `ursprung: "neu"` = das Spiel wurde als Wachstumsbremse-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type WachstumsBremseStempel = RegelStempel<WachstumsBremse> & { ursprung?: "neu"; wiedergeburt?: "alt" };

export const WACHSTUMS_BREMSE_VORGABE: WachstumsBremse = "neu";

const kern = definiereRegelStempel<WachstumsBremse>({
  feld: "wachstumsBremse",
  envName: "OLY_WACHSTUMS_BREMSE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: WACHSTUMS_BREMSE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const wachstumsBremseSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { wachstumsBremse?: WachstumsBremseStempel | null } | null };

/** Wurde dieses Spiel als Wachstumsbremse-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istBremseSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.wachstumsBremse?.ursprung === "neu";
}

/** Verlangt der Server den alten Wiedergeburts-Start? Nur beim STEMPELN gelesen. */
function wiedergeburtAltVerlangt(): boolean {
  return ["alt", "aus"].includes((process.env["OLY_WIEDERGEBURT_START"] ?? "").trim().toLowerCase());
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Wachstumsbremse-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): WachstumsBremse {
  return istBremseSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function wachstumsBremseStempelNachLaden(gameState: Quelle, schalter?: WachstumsBremse): WachstumsBremseStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<WachstumsBremse> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const alt = (gameState.seasonState as unknown as { wachstumsBremse?: WachstumsBremseStempel | null }).wachstumsBremse;
  const wiedergeburtAlt = alt?.wiedergeburt === "alt" || (ursprungNeu && wiedergeburtAltVerlangt());
  const neu: WachstumsBremseStempel = { ...stempel, ...(ursprungNeu ? { ursprung: "neu" as const } : {}), ...(wiedergeburtAlt ? { wiedergeburt: "alt" as const } : {}) };
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, wachstumsBremse: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.wachstumsBremse`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleWachstumsBremse<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, wachstumsBremseStempelNachLaden(gameState as Quelle), istBremseSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleWachstumsBremseNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.wachstumsBremse) && !istBremseSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function wachstumsBremseFuer(gameState: Quelle, matchdayId?: string | null): WachstumsBremse {
  const stempel = gameState?.seasonState?.wachstumsBremse;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_WACHSTUMS_BREMSE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function wachstumsBremseNotbremse(): boolean {
  const roh = (process.env["OLY_WACHSTUMS_BREMSE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Wachstumsbremse? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function wachstumsBremseAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || wachstumsBremseNotbremse()) return false;
  // Nur mit der Entwicklung "neu8" (die Zahlen sind auf ihren Altersabbau und die Entfaltung geeicht).
  if (entwicklungAlterStufeFuer(gameState as unknown as Parameters<typeof entwicklungAlterStufeFuer>[0]) !== "neu8") return false;
  return wachstumsBremseFuer(gameState, matchdayId) === "neu";
}

/**
 * Beginn der weichen Bremse (Netto je Saison, alte Skala) fuer einen Spieler dieses Alters; `undefined` ohne Regel (dann gilt `bremseStartNeu7`).
 * EINE Quelle fuer Buchung (`saisonRestFuer`), Prognose (derselbe Weg) und die Spieler ohne Kader (`entwickleOhneKaderNeu`).
 */
export function wachstumsBremseStartFuer(gameState: Quelle | null | undefined, alter: number, matchdayId?: string | null): number | undefined {
  return wachstumsBremseAktivFuer(gameState, matchdayId) ? wachstumsBremseStart(alter) : undefined;
}

/** Starten Wiedergeborene naeher am neuen Potenzial? Nur mit der Wachstumsbremse und solange der Stempel nicht `wiedergeburt: "alt"` traegt. */
export function wiedergeburtNaeherAktivFuer(gameState: Quelle | null | undefined): boolean {
  return wachstumsBremseAktivFuer(gameState) && gameState?.seasonState?.wachstumsBremse?.wiedergeburt !== "alt";
}
