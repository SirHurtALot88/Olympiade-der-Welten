/**
 * REGEL KADER_ERSATZ (29.12., Doku `docs/regeln/kader-ersatz.md`, Kern `lib/contracts/kader-ersatz.ts`).
 *
 * Chris 29.12.: „selbst die starken Teams müssen sich einen Puffer aufbauen, beziehungsweise dann frühzeitiger alternde Stars auch mal verkaufen und durch jüngere ersetzen.“
 * KI-Klubs ersetzen absehbare Abgänge rechtzeitig: Vertragsenden nach Kaderwert gestaffelt, früher verlängern oder verkaufen, Vorstand als Notbremse.
 *
 * NUR NEUE SPIELE (Muster `laufzeitPlan`). Rückweg `OLY_KADER_ERSATZ=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `kaderErsatzAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaderErsatzRegel = "alt" | "neu";

export type KaderErsatzWechsel = RegelWechsel<KaderErsatzRegel>;

/** `ursprung: "neu"` = das Spiel wurde als Laufzeit-Plan-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaderErsatzStempel = RegelStempel<KaderErsatzRegel> & { ursprung?: "neu" };

export const KADER_ERSATZ_VORGABE: KaderErsatzRegel = "neu";

const kern = definiereRegelStempel<KaderErsatzRegel>({
  feld: "kaderErsatz",
  envName: "OLY_KADER_ERSATZ",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KADER_ERSATZ_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaderErsatzSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaderErsatz?: KaderErsatzStempel | null } | null };

/** Wurde dieses Spiel als Laufzeit-Plan-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKaderErsatzSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaderErsatz?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Laufzeit-Plan-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaderErsatzRegel {
  return istKaderErsatzSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaderErsatzStempelNachLaden(gameState: Quelle, schalter?: KaderErsatzRegel): KaderErsatzStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaderErsatzRegel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaderErsatzStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaderErsatz;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaderErsatz: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaderErsatz`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaderErsatz<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaderErsatzStempelNachLaden(gameState as Quelle), istKaderErsatzSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaderErsatzNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaderErsatz) && !istKaderErsatzSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaderErsatzFuer(gameState: Quelle, matchdayId?: string | null): KaderErsatzRegel {
  const stempel = gameState?.seasonState?.kaderErsatz;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KADER_ERSATZ=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaderErsatzNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KADER_ERSATZ"] ?? process.env["OLY_KADER_ERSATZ"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaderErsatzAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaderErsatzNotbremse()) return false;
  return kaderErsatzFuer(gameState, matchdayId) === "neu";
}
