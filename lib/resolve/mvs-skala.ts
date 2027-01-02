/**
 * REGEL MVS_SKALA (22.12., Doku `docs/regeln/wertung-spieler.md`, Abschnitt „MVS“): der MVS wird über beide Ligen gemessen,
 * darum bringt eine Disziplin Punkte für Saisonrang 1 bis 50 (Kurve 20 → 0,5) statt 1 bis 30 (10 → 0,5).
 *
 * Anlass, Chris 22.12.: „Jetzt wird ja der MVS über alle von unseren Ligen gemessen ... von Platz 1 mit 20 Punkten erstmal
 * stärker abfallen und dann abflachen, so eine Kurve draus, dass man endet bei Platz 50 mit 0,5.“
 *
 * NUR NEUE SPIELE (Muster `ursprung`, wie `gehaltPuffer`): nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und
 * Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`. Rückweg `OLY_MVS_SKALA=alt` (ab dem nächsten gewerteten Spieltag).
 *
 * EIN MVS: in neuen Spielen rechnet alles mit der neuen Wertung. Formeln, die einen BETRAG brauchen (Training, Kapitän,
 * KI-Zuschläge, Gehaltsvergleich), lesen ihn mit `MVS_BETRAG_FAKTOR` auf die alte Größenordnung gebracht (`mvsBetrag`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { stempleMvsErsatz } from "@/lib/resolve/mvs-ersatz";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";
import { teamAnzahlFuer } from "@/lib/season/league-split";

export type MvsSkala = "alt" | "neu";

export type MvsSkalaWechsel = RegelWechsel<MvsSkala>;

/** `ursprung: "neu"` = das Spiel wurde mit der neuen MVS-Skala angelegt. */
export type MvsSkalaStempel = RegelStempel<MvsSkala> & { ursprung?: "neu" };

export const MVS_SKALA_VORGABE: MvsSkala = "neu";

/** DIE STELLSCHRAUBEN DER KURVE (alle an einer Stelle). */
export const MVS_KURVE = {
  platz1: 20,
  letzterRang: 50,
  letzterRangPunkte: 0.5,
} as const;

/**
 * Bringt den neuen MVS auf die Größenordnung, auf die die Formeln geeicht sind. Gemessen am 22.12. (Summe alte/neue Wertung
 * über alle Spieler mit MVS: 0,48 an „CF new“, 0,49 an CF1).
 */
export const MVS_BETRAG_FAKTOR = 0.49;

/** Teamzahl, für die die festen MVS-Rang-Grenzen (Top 10/40/80) einmal gesetzt wurden. */
const MVS_RANG_BEZUG_TEAMS = 32;

/** Punkte je Disziplin für einen Saisonrang nach der neuen Kurve (nicht gerundet). */
export function mvsKurvenPunkte(rang: number | null | undefined): number {
  const r = Number(rang);
  if (!Number.isFinite(r) || r < 1 || r > MVS_KURVE.letzterRang) return 0;
  const anteil = MVS_KURVE.letzterRangPunkte / MVS_KURVE.platz1;
  return MVS_KURVE.platz1 * anteil ** ((r - 1) / (MVS_KURVE.letzterRang - 1));
}

const kern = definiereRegelStempel<MvsSkala>({
  feld: "mvsSkala",
  envName: "OLY_MVS_SKALA",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: MVS_SKALA_VORGABE,
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const mvsSkalaSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { mvsSkala?: MvsSkalaStempel | null } | null };

function istMvsSkalaSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.mvsSkala?.ursprung === "neu";
}

/** Ein Spiel, das nie mit der neuen Skala angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): MvsSkala {
  return istMvsSkalaSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. */
export function mvsSkalaStempelNachLaden(gameState: Quelle, schalter?: MvsSkala): MvsSkalaStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<MvsSkala> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: MvsSkalaStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).mvsSkala;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, mvsSkala: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: führt den Wert fort, schaltet nie von `alt` auf `neu`. Rein und idempotent. */
export function stempleMvsSkala<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return stempleMvsErsatz(schreibe(gameState, mvsSkalaStempelNachLaden(gameState as Quelle), istMvsSkalaSpiel(gameState as Quelle)));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleMvsSkalaNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.mvsSkala) && !istMvsSkalaSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags. Ohne gueltigen Stempel der Saison: Schalter nur fuer neue-Skala-Spiele, sonst `alt`. */
export function mvsSkalaFuer(gameState: Quelle, matchdayId?: string | null): MvsSkala {
  const stempel = gameState?.seasonState?.mvsSkala;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/**
 * Feste MVS-Rang-Grenzen (Vertragsverlängerung Top 40/80, Verkaufsschutz Top 10) wachsen mit der Teamzahl:
 * sie wurden für 32 Klubs gesetzt, bei 40 Klubs sind also gleich viele Prozent geschützt. Alte Spiele unverändert.
 */
export function mvsRangGrenzeFuer(gameState: Quelle & Pick<GameState, "teams">, grenze: number): number {
  if (mvsSkalaFuer(gameState) !== "neu") return grenze;
  const faktor = Math.max(1, teamAnzahlFuer(gameState) / MVS_RANG_BEZUG_TEAMS);
  return Math.round(grenze * faktor);
}
