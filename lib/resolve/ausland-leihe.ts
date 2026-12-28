/**
 * REGEL AUSLAND_LEIHE (28.12., Doku `docs/regeln/leihe.md`, Abschnitt „Ausland“).
 *
 * Chris 28.12.: Die Marktregeln gelten für alle, auch im Ausland; verleihen an und ausleihen von Auslandsklubs. NUR NEUE SPIELE: nur der Weg
 * „neues Spiel“ stempelt `neu`. Rückweg `OLY_AUSLAND_LEIHE=alt`, Notbremse `alt-sofort`. Laufende Leihen enden in jedem Fall wie vereinbart.
 * Abfrage nur `auslandLeiheAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type AuslandLeihe = "alt" | "neu";

export type AuslandLeiheWechsel = RegelWechsel<AuslandLeihe>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type AuslandLeiheStempel = RegelStempel<AuslandLeihe> & { ursprung?: "neu" };

export const AUSLAND_LEIHE_VORGABE: AuslandLeihe = "neu";

const kern = definiereRegelStempel<AuslandLeihe>({
  feld: "auslandLeihe",
  envName: "OLY_AUSLAND_LEIHE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: AUSLAND_LEIHE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const auslandLeiheSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { auslandLeihe?: AuslandLeiheStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istAuslandLeiheSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.auslandLeihe?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): AuslandLeihe {
  return istAuslandLeiheSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function auslandLeiheStempelNachLaden(gameState: Quelle, schalter?: AuslandLeihe): AuslandLeiheStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<AuslandLeihe> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: AuslandLeiheStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).auslandLeihe;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, auslandLeihe: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.auslandLeihe`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleAuslandLeihe<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, auslandLeiheStempelNachLaden(gameState as Quelle), istAuslandLeiheSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleAuslandLeiheNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.auslandLeihe) && !istAuslandLeiheSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function auslandLeiheFuer(gameState: Quelle, matchdayId?: string | null): AuslandLeihe {
  const stempel = gameState?.seasonState?.auslandLeihe;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_AUSLAND_LEIHE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function auslandLeiheNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_AUSLAND_LEIHE"] ?? process.env["OLY_AUSLAND_LEIHE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function auslandLeiheAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || auslandLeiheNotbremse()) return false;
  return auslandLeiheFuer(gameState, matchdayId) === "neu";
}
