/**
 * REGEL KI_TRAINING_LAGE (27.12., Paket K5, Doku `docs/regeln/ki-training-lage.md`).
 *
 * KI-Klubs richten die Trainingsstufe nach Muedigkeit, kommendem Gegner und Manager-Charakter (`lib/ai/ki-training-lage.ts`), ihre Trainingsziele
 * nach den Schwaechen aus dem Klub-Plan, und Manager, die gern pushen, bauen eher am Reha-Zentrum.
 *
 * NUR NEUE SPIELE: nur der Weg „neues Spiel“ stempelt `neu`; Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`.
 * Rueckweg `OLY_KI_TRAINING_LAGE=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kiTrainingLageAktivFuer(gameState)`.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KiTrainingLage = "alt" | "neu";

export type KiTrainingLageWechsel = RegelWechsel<KiTrainingLage>;

/** `ursprung: "neu"` = das Spiel wurde als Spiel mit dieser Regel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KiTrainingLageStempel = RegelStempel<KiTrainingLage> & { ursprung?: "neu" };

export const KI_TRAINING_LAGE_VORGABE: KiTrainingLage = "neu";

const kern = definiereRegelStempel<KiTrainingLage>({
  feld: "kiTrainingLage",
  envName: "OLY_KI_TRAINING_LAGE",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KI_TRAINING_LAGE_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kiTrainingLageSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kiTrainingLage?: KiTrainingLageStempel | null } | null };

/** Wurde dieses Spiel als Spiel mit dieser Regel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKiTrainingLageSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kiTrainingLage?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Spiel mit dieser Regel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KiTrainingLage {
  return istKiTrainingLageSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kiTrainingLageStempelNachLaden(gameState: Quelle, schalter?: KiTrainingLage): KiTrainingLageStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KiTrainingLage> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KiTrainingLageStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kiTrainingLage;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kiTrainingLage: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kiTrainingLage`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKiTrainingLage<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kiTrainingLageStempelNachLaden(gameState as Quelle), istKiTrainingLageSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKiTrainingLageNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kiTrainingLage) && !istKiTrainingLageSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kiTrainingLageFuer(gameState: Quelle, matchdayId?: string | null): KiTrainingLage {
  const stempel = gameState?.seasonState?.kiTrainingLage;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KI_TRAINING_LAGE=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kiTrainingLageNotbremse(): boolean {
  const roh = (process.env["NEXT_PUBLIC_OLY_KI_TRAINING_LAGE"] ?? process.env["OLY_KI_TRAINING_LAGE"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt diese Regel? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kiTrainingLageAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kiTrainingLageNotbremse()) return false;
  return kiTrainingLageFuer(gameState, matchdayId) === "neu";
}
