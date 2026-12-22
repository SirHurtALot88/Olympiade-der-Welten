/**
 * REGEL VERKAEUFER_WICHTIGKEIT (22.12., Doku `docs/regeln/verkaeufer-wichtigkeit.md`).
 *
 * Chris, 22.12.: „9/10 verhandlungen die durch gehen ist zu leicht, der abgebende verein muss ja auch schauen wie wichtig der spieler in den eigenen punkten hierarchei etc ist“.
 *
 * Wirkung (KI-Klubs, delegierte Teams und Ausland als VERKAEUFER; ein Mensch entscheidet selbst): der verlangte Preis bzw. die Annahmeschwelle richtet sich danach, wie wichtig der Spieler
 * dort ist (`lib/market/spieler-wichtigkeit.ts`). Die Kaeufer-KI kennt den Aufschlag beim Aussuchen nicht, sie hoert ihn erst in der Verhandlung: so scheitern Angebote wieder.
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `mehrWechsel`). Rueckweg `OLY_VERKAEUFER_WICHTIGKEIT=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `verkaeuferWichtigkeitAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type VerkaeuferWichtigkeit = "alt" | "neu";

export type VerkaeuferWichtigkeitWechsel = RegelWechsel<VerkaeuferWichtigkeit>;

/** `ursprung: "neu"` = das Spiel wurde als Wichtigkeits-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type VerkaeuferWichtigkeitStempel = RegelStempel<VerkaeuferWichtigkeit> & { ursprung?: "neu" };

export const VERKAEUFER_WICHTIGKEIT_VORGABE: VerkaeuferWichtigkeit = "neu";

const kern = definiereRegelStempel<VerkaeuferWichtigkeit>({
  feld: "verkaeuferWichtigkeit",
  envName: "OLY_VERKAEUFER_WICHTIGKEIT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: VERKAEUFER_WICHTIGKEIT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const verkaeuferWichtigkeitSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { verkaeuferWichtigkeit?: VerkaeuferWichtigkeitStempel | null } | null };

/** Wurde dieses Spiel als Wichtigkeits-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istVerkaeuferWichtigkeitSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.verkaeuferWichtigkeit?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Wichtigkeits-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): VerkaeuferWichtigkeit {
  return istVerkaeuferWichtigkeitSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function verkaeuferWichtigkeitStempelNachLaden(gameState: Quelle, schalter?: VerkaeuferWichtigkeit): VerkaeuferWichtigkeitStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<VerkaeuferWichtigkeit> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: VerkaeuferWichtigkeitStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).verkaeuferWichtigkeit;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, verkaeuferWichtigkeit: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.verkaeuferWichtigkeit`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleVerkaeuferWichtigkeit<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, verkaeuferWichtigkeitStempelNachLaden(gameState as Quelle), istVerkaeuferWichtigkeitSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleVerkaeuferWichtigkeitNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.verkaeuferWichtigkeit) && !istVerkaeuferWichtigkeitSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function verkaeuferWichtigkeitFuer(gameState: Quelle, matchdayId?: string | null): VerkaeuferWichtigkeit {
  const stempel = gameState?.seasonState?.verkaeuferWichtigkeit;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_VERKAEUFER_WICHTIGKEIT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function verkaeuferWichtigkeitNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_VERKAEUFER_WICHTIGKEIT"] ?? process.env["OLY_VERKAEUFER_WICHTIGKEIT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function verkaeuferWichtigkeitAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || verkaeuferWichtigkeitNotbremse()) return false;
  return verkaeuferWichtigkeitFuer(gameState, matchdayId) === "neu";
}

