/**
 * REGEL SCOUT_KRAFT (22.12., Rechenstelle `lib/scouting/scout-kraft.ts`, Zahlen `lib/scouting/scout-kraft-zahlen.ts`, Doku `docs/regeln/scouting-kraft.md`).
 *
 * Chris, 22.12.: „das ist so als würdest du scouting punkte vergeben“, „nach längerer zeit ohne scouting ein spieler langsam wieder vergessen“,
 * „so muss man auch nicht einzelne scouts zuweisen sondern scouting punkte die man verteilt“.
 *
 * `neu`: je Team und fremdem Spieler ein Wissen 0 bis 100 %. Das Scouting-Büro bringt Punkte je Spieltag, bis zu 3 Suchprofile teilen sie,
 * Duelle decken Gegner auf, Wissen verblasst. Keine Scout-Zuteilung, keine Gebühr je Auftrag. Gilt für Menschen und KI gleich.
 * NUR NEUE SPIELE (Muster `ursprung`): nur der Weg „neues Spiel“ stempelt `neu`. Rückweg `OLY_SCOUT_KRAFT=alt`, Notbremse `alt-sofort`.
 * Abfrage nur `scoutKraftAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type ScoutKraft = "alt" | "neu";

export type ScoutKraftWechsel = RegelWechsel<ScoutKraft>;

/** `ursprung: "neu"` = das Spiel wurde als Scout-Kraft-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type ScoutKraftStempel = RegelStempel<ScoutKraft> & { ursprung?: "neu" };

export const SCOUT_KRAFT_VORGABE: ScoutKraft = "neu";

const kern = definiereRegelStempel<ScoutKraft>({
  feld: "scoutKraft",
  envName: "OLY_SCOUT_KRAFT",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: SCOUT_KRAFT_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const scoutKraftSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { scoutKraft?: ScoutKraftStempel | null } | null };

/** Wurde dieses Spiel als Scout-Kraft-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istScoutKraftSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.scoutKraft?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Scout-Kraft-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): ScoutKraft {
  return istScoutKraftSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function scoutKraftStempelNachLaden(gameState: Quelle, schalter?: ScoutKraft): ScoutKraftStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<ScoutKraft> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: ScoutKraftStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).scoutKraft;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, scoutKraft: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.scoutKraft`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleScoutKraft<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, scoutKraftStempelNachLaden(gameState as Quelle), istScoutKraftSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleScoutKraftNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.scoutKraft) && !istScoutKraftSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function scoutKraftFuer(gameState: Quelle, matchdayId?: string | null): ScoutKraft {
  const stempel = gameState?.seasonState?.scoutKraft;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_SCOUT_KRAFT=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function scoutKraftNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_SCOUT_KRAFT"] ?? process.env["OLY_SCOUT_KRAFT"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Scout-Kraft? EINE Frage fuer alle Anzeigen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function scoutKraftAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || scoutKraftNotbremse()) return false;
  return scoutKraftFuer(gameState, matchdayId) === "neu";
}
