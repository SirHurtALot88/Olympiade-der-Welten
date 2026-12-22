/**
 * REGEL KADER_NACH_BEDARF (22.12., Doku `docs/regeln/kader-nach-bedarf.md`).
 *
 * Anlass, Chris 22.12.: ab Saison 2 gab es kaum noch freie Spieler. Die Zahl der Figuren bleibt bei 2.984 (keine neuen Figuren), also loesen die Kadergroessen das Problem: Auslandsklubs nehmen Ersetzte und gute
 * Freie nur noch bei Bedarf (unter ihrem Zielkader) auf, verlaengern Randspieler ueber dem Ziel nicht, und Aurelien und Solmara Liga 2 planen mit 13 statt 14,5. Die Logik steht in `lib/schatten/schatten-kern.ts`.
 *
 * NUR NEUE SPIELE (wie `auslandKader`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KADER_NACH_BEDARF=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kaderNachBedarfAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaderNachBedarf = "alt" | "neu";

export type KaderNachBedarfWechsel = RegelWechsel<KaderNachBedarf>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaderNachBedarfStempel = RegelStempel<KaderNachBedarf> & { ursprung?: "neu" };

export const KADER_NACH_BEDARF_VORGABE: KaderNachBedarf = "neu";

const kern = definiereRegelStempel<KaderNachBedarf>({
  feld: "kaderNachBedarf",
  envName: "OLY_KADER_NACH_BEDARF",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KADER_NACH_BEDARF_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaderNachBedarfSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaderNachBedarf?: KaderNachBedarfStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKaderNachBedarfSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaderNachBedarf?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaderNachBedarf {
  return istKaderNachBedarfSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaderNachBedarfStempelNachLaden(gameState: Quelle, schalter?: KaderNachBedarf): KaderNachBedarfStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaderNachBedarf> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaderNachBedarfStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaderNachBedarf;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaderNachBedarf: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaderNachBedarf`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaderNachBedarf<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaderNachBedarfStempelNachLaden(gameState as Quelle), istKaderNachBedarfSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaderNachBedarfNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaderNachBedarf) && !istKaderNachBedarfSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaderNachBedarfFuer(gameState: Quelle, matchdayId?: string | null): KaderNachBedarf {
  const stempel = gameState?.seasonState?.kaderNachBedarf;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KADER_NACH_BEDARF=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaderNachBedarfNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KADER_NACH_BEDARF"] ?? process.env["OLY_KADER_NACH_BEDARF"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaderNachBedarfAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaderNachBedarfNotbremse()) return false;
  return kaderNachBedarfFuer(gameState, matchdayId) === "neu";
}
