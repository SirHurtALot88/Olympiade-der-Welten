/**
 * REGEL TOPSTAR_FANS (02.01., Doku `docs/regeln/wirtschaft.md`, "Topstars bringen Fans"): ein Topstar bringt seinem Klub 1 bis 5 % mehr Fans, solange er im Kader steht.
 *
 * Chris 02.01.: "1-5% ist auch okay." Der Zuschlag gilt fuer jeden Klub (Mensch und KI); beim Verkauf oder Vertragsende geht er wieder weg.
 * Keine harte Obergrenze: der zweite Star zaehlt halb, der dritte ein Viertel usw. (weiche Bremse, `topstarBonus` in `lib/arena/fan-modell.ts`).
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `einnahmenFans`). Rueckweg `OLY_TOPSTAR_FANS=alt`, Notbremse `alt-sofort`. Abfrage nur `topstarFansAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type TopstarFans = "alt" | "neu";

export type TopstarFansWechsel = RegelWechsel<TopstarFans>;

/** `ursprung: "neu"` = das Spiel wurde mit dieser Regel angelegt. */
export type TopstarFansStempel = RegelStempel<TopstarFans> & { ursprung?: "neu" };

export const TOPSTAR_FANS_VORGABE: TopstarFans = "neu";

const kern = definiereRegelStempel<TopstarFans>({
  feld: "topstarFans",
  envName: "OLY_TOPSTAR_FANS",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: TOPSTAR_FANS_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const topstarFansSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { topstarFans?: TopstarFansStempel | null } | null };

/** Wurde dieses Spiel als Topstar-Fans-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istTopstarFansSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.topstarFans?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Topstar-Fans-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): TopstarFans {
  return istTopstarFansSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function topstarFansStempelNachLaden(gameState: Quelle, schalter?: TopstarFans): TopstarFansStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<TopstarFans> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: TopstarFansStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).topstarFans;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, topstarFans: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.topstarFans`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleTopstarFans<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, topstarFansStempelNachLaden(gameState as Quelle), istTopstarFansSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleTopstarFansNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.topstarFans) && !istTopstarFansSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function topstarFansFuer(gameState: Quelle, matchdayId?: string | null): TopstarFans {
  const stempel = gameState?.seasonState?.topstarFans;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_TOPSTAR_FANS=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function topstarFansNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_TOPSTAR_FANS"] ?? process.env["OLY_TOPSTAR_FANS"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function topstarFansAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || topstarFansNotbremse()) return false;
  return topstarFansFuer(gameState, matchdayId) === "neu";
}
