/**
 * REGEL KI_SCOUT_ZIEL (23.12., Doku `docs/regeln/scouting-kraft.md`, Rechnung `lib/ai/ki-scout-ziel.ts`).
 *
 * Messung 23.12.: 96 % der KI-Picks im Startdraft waren ungescoutet, weil die KI-Scouts nur die groessten Namen ansahen. Mit dieser Regel suchen KI-Teams vor dem
 * Draft in der Preisklasse, die sie bezahlen, nach Teamfarbe und Team-Geschichte; der Lauf kommt auch bei „Voll KI“, und im Draft zaehlt ein bekannter Spieler etwas mehr.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_SCOUT_ZIEL=alt`, Notbremse `alt-sofort`. Abfrage nur `kiScoutZielAktivFuer(gameState)`, nie `process.env` in einem Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiScoutZiel = "alt" | "neu";

export type KiScoutZielWechsel = RegelWechsel<KiScoutZiel>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiScoutZielStempel = RegelStempel<KiScoutZiel> & { ursprung?: "neu" };

export const KI_SCOUT_ZIEL_VORGABE: KiScoutZiel = "neu";

const kern = definiereRegelStempel<KiScoutZiel>({
  feld: "kiScoutZiel",
  envName: "OLY_KI_SCOUT_ZIEL",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_SCOUT_ZIEL_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiScoutZielSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiScoutZiel?: KiScoutZielStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiScoutZielSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiScoutZiel?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiScoutZiel {
  return istKiScoutZielSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiScoutZielStempelNachLaden(gameState: Quelle, schalter?: KiScoutZiel): KiScoutZielStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiScoutZiel> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiScoutZielStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiScoutZiel;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiScoutZiel: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiScoutZiel`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiScoutZiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiScoutZielStempelNachLaden(gameState as Quelle), istKiScoutZielSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiScoutZielNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiScoutZiel) && !istKiScoutZielSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiScoutZielFuer(gameState: Quelle, matchdayId?: string | null): KiScoutZiel {
  const stempel = gameState?.seasonState?.kiScoutZiel;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_SCOUT_ZIEL=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiScoutZielNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_SCOUT_ZIEL"] ?? process.env["OLY_KI_SCOUT_ZIEL"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiScoutZielAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiScoutZielNotbremse()) return false;
  return kiScoutZielFuer(gameState, matchdayId) === "neu";
}
