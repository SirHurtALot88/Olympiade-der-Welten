/**
 * REGEL HALTEFRIST (29.12., Doku `docs/regeln/haltefrist.md`).
 *
 * KI-Klubs halten einen Zugang rund eine Saison und holen gerade Verkaufte nicht zurueck.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * STREUUNG (30.12., Marke `ursprung: "neu2"`, nur neue Spiele): die Frist ist nicht mehr fest zwei Fenster, sondern je Kauf verschieden.
 * Rueckweg `OLY_HALTEFRIST=fest` (wirkt sofort, zurueck zur festen Frist).
 *
 * Rueckweg `OLY_HALTEFRIST=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `haltefristAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type Haltefrist = "alt" | "neu";

export type HaltefristWechsel = RegelWechsel<Haltefrist>;

/** `ursprung` = das Spiel wurde als Spiel mit dieser Regel angelegt (unterscheidet den Rueckweg von der Dauerregel `alt`); "neu2" = mit gestreuter Frist. */
export type HaltefristStempel = RegelStempel<Haltefrist> & { ursprung?: "neu" | "neu2" };

export const HALTEFRIST_VORGABE: Haltefrist = "neu";

const kern = definiereRegelStempel<Haltefrist>({
  feld: "haltefrist",
  envName: "OLY_HALTEFRIST",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: HALTEFRIST_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const haltefristSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { haltefrist?: HaltefristStempel | null } | null };

function ursprungVon(gameState: Quelle | null | undefined): "neu" | "neu2" | null {
  return gameState?.seasonState?.haltefrist?.ursprung ?? null;
}

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istHaltefristSpiel(gameState: Quelle): boolean {
  return ursprungVon(gameState) != null;
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): Haltefrist {
  return istHaltefristSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function haltefristStempelNachLaden(gameState: Quelle, schalter?: Haltefrist): HaltefristStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<Haltefrist> | null, ursprung: "neu" | "neu2" | null): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: HaltefristStempel = ursprung ? { ...stempel, ursprung } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).haltefrist;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, haltefrist: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.haltefrist`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleHaltefrist<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, haltefristStempelNachLaden(gameState as Quelle), ursprungVon(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleHaltefristNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.haltefrist) && !istHaltefristSpiel(gameState as Quelle);
  const marke = !schonAlt && kern.schalter() === "neu" ? (ursprungVon(gameState as Quelle) ?? (streuungAbgeschaltet() ? "neu" : "neu2")) : null;
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), marke);
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function haltefristFuer(gameState: Quelle, matchdayId?: string | null): Haltefrist {
  const stempel = gameState?.seasonState?.haltefrist;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_HALTEFRIST=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function haltefristNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_HALTEFRIST"] ?? process.env["OLY_HALTEFRIST"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function haltefristAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || haltefristNotbremse()) return false;
  return haltefristFuer(gameState, matchdayId) === "neu";
}

function streuungAbgeschaltet(): boolean {
  return (process.env["NEXT_PUBLIC_OLY_HALTEFRIST"] ?? process.env["OLY_HALTEFRIST"] ?? "").trim().toLowerCase() === "fest";
}

/** Ist die Frist je Kauf verschieden (30.12.)? Nur neue Spiele mit der Marke "neu2"; `OLY_HALTEFRIST=fest` kehrt sofort zur festen Frist zurueck. */
export function haltefristGestreutFuer(gameState: Quelle | null | undefined): boolean {
  return haltefristAktivFuer(gameState) && ursprungVon(gameState) === "neu2" && !streuungAbgeschaltet();
}
