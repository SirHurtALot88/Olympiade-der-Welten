/**
 * REGEL KADER_TRAINING (21.12. abends, Doku `docs/regeln/kader-training.md`, Zahlen `KADER_TRAINING_NEU` in `lib/training/entwicklung-alter.ts`).
 *
 * Anlass, Chris 21.12.: Das Ziel beim Training ist nicht mehr ein Liga-Schnitt 0, sondern der Schnitt der ganzen Welt; Kader mit +15 (Liga 1) und +25 (Liga 2) Attributpunkten je Spieler und
 * Saison sind viel zu viel, alte Spieler bauen kaum ab. Ursache (Rechenmodell, kein Saisonlauf): mit "neu8" fiel der Liga-Thermostat weg, Training, Einsaetze und Anlage der Kader
 * (rund +21 Attributpunkte je Spieler und Saison, in jedem Alter gleich) blieben, waehrend Ausland und Pool nur die kleine Grundentwicklung `WELT_GRUND_NEU8` (im Mittel +3,6) bekommen.
 *
 *   "neu"  Training (Budget je Spieltag) und positive Leistung der Kader-Spieler wirken mit einem Alters-Fenster (`kaderTrainingFaktor`: bis 23 Jahre 0,62, ab 33 Jahren 0,3); Entfaltung, Altersabbau
 *          und Grundabbau bleiben wie in "neu8". So geht der Kader denselben Weg wie die Welt, nur mit etwas Vorsprung durch Training.
 *   "alt"  Training und Leistung wie in "neu8" (ohne Fenster)
 *
 * NUR NEUE SPIELE und nur mit `entwicklungsRegel` "neu8" (Messregel: die Wirkung ist nur im Rechenmodell geschaetzt): nur der Weg „neues Spiel“ (`stempleKaderTrainingNeuesSpiel`) stempelt `neu`;
 * Laden, Saisonwechsel und Spieltag fuehren den Wert fort und schalten nie von `alt` auf `neu`. Rueckweg `OLY_KADER_TRAINING=alt` (ab dem naechsten gewerteten Spieltag), Notbremse `alt-sofort`.
 * Abfrage nur `kaderTrainingAktivFuer(gameState)`, nie `process.env` in einem Rechenweg. Gezeigt = gebucht: Buchung, Vorschau und Prognose lesen dieselbe Funktion (`kaderTrainingFaktorFuer`).
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { kaderTrainingFaktor } from "@/lib/training/entwicklung-alter";
import { definiereRegelStempel, type RegelStempel, type RegelStempelQuelle, type RegelWechsel } from "@/lib/resolve/regel-stempel-kern";

export type KaderTraining = "alt" | "neu";

export type KaderTrainingWechsel = RegelWechsel<KaderTraining>;

/** `ursprung: "neu"` = das Spiel wurde als Kader-Training-Spiel angelegt (einzige Marke, die den Rueckweg von der Dauerregel `alt` unterscheidet). */
export type KaderTrainingStempel = RegelStempel<KaderTraining> & { ursprung?: "neu" };

export const KADER_TRAINING_VORGABE: KaderTraining = "neu";

const kern = definiereRegelStempel<KaderTraining>({
  feld: "kaderTraining",
  envName: "OLY_KADER_TRAINING",
  altWert: "alt",
  neuWert: "neu",
  vorgabe: KADER_TRAINING_VORGABE,
  zusatzAltWoerter: ["alt-sofort", "aus-sofort"],
});

/** Der Wert, den der Schalter fuer kuenftige Spieltage verlangt. */
export const kaderTrainingSchalter = kern.schalter;

type Quelle = RegelStempelQuelle & { seasonState?: { kaderTraining?: KaderTrainingStempel | null } | null };

/** Wurde dieses Spiel als Kader-Training-Spiel angelegt? Die Marke wandert mit jedem Stempel in die naechste Saison. */
function istKaderTrainingSpiel(gameState: Quelle): boolean {
  return gameState?.seasonState?.kaderTraining?.ursprung === "neu";
}

/** Was der Schalter fuer DIESEN Spielstand heute verlangt: ein Spiel, das nie als Kader-Training-Spiel angelegt wurde, bleibt `alt`, egal was der Server sagt. */
function wirksamerSchalter(gameState: Quelle): KaderTraining {
  return istKaderTrainingSpiel(gameState) ? kern.schalter() : "alt";
}

/** Stempel nach dem Laden (rein); `null` ohne bekannte Saison. Fuehrt den Wert der Vorsaison fort, schaltet nie von `alt` auf `neu`. */
export function kaderTrainingStempelNachLaden(gameState: Quelle, schalter?: KaderTraining): KaderTrainingStempel | null {
  return kern.stempelNachLaden(gameState, schalter ?? wirksamerSchalter(gameState));
}

function schreibe<T extends Pick<GameState, "seasonState" | "season">>(gameState: T, stempel: RegelStempel<KaderTraining> | null, ursprungNeu: boolean): T {
  if (!gameState?.seasonState || !stempel) return gameState;
  const neu: KaderTrainingStempel = ursprungNeu ? { ...stempel, ursprung: "neu" } : stempel;
  const alt = (gameState.seasonState as unknown as Record<string, unknown>).kaderTraining;
  if (alt && JSON.stringify(alt) === JSON.stringify(neu)) return gameState;
  return { ...gameState, seasonState: { ...gameState.seasonState, kaderTraining: neu } };
}

/** LADE-MIGRATION, SAISONWECHSEL und SPIELTAG: setzt bzw. ergaenzt `seasonState.kaderTraining`, ohne je von `alt` auf `neu` zu schalten. Rein und idempotent. */
export function stempleKaderTraining<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  return schreibe(gameState, kaderTrainingStempelNachLaden(gameState as Quelle), istKaderTrainingSpiel(gameState as Quelle));
}

/** NEUES SPIEL (einziger Weg nach `neu`): stempelt ab Saison 1 mit dem Schalter des Servers. Rein und idempotent. */
export function stempleKaderTrainingNeuesSpiel<T extends Pick<GameState, "seasonState" | "season"> & { scenarioMeta?: { gameMode?: string | null } | null }>(gameState: T): T {
  if (!gameState?.seasonState) return gameState;
  const schonAlt = Boolean(gameState.seasonState.kaderTraining) && !istKaderTrainingSpiel(gameState as Quelle);
  return schreibe(gameState, kern.stempelNachLaden(gameState as Quelle, schonAlt ? "alt" : kern.schalter()), !schonAlt && kern.schalter() === "neu");
}

/** Die Regel eines Spieltags (EINE Quelle fuer Host, Runner und Motor). Ohne gueltigen Stempel der Saison: Wert der Vorsaison, sonst `alt`. */
export function kaderTrainingFuer(gameState: Quelle, matchdayId?: string | null): KaderTraining {
  const stempel = gameState?.seasonState?.kaderTraining;
  const saisonId = gameState?.seasonState?.seasonId ?? gameState?.season?.id ?? null;
  if (stempel && saisonId && stempel.seasonId === saisonId && stempel.wechsel?.length) return kern.fuer(gameState, matchdayId);
  return wirksamerSchalter(gameState);
}

/** NOTBREMSE `OLY_KADER_TRAINING=alt-sofort` (kein Normalbetrieb): wirkt sofort fuer jeden Spielstand. */
export function kaderTrainingNotbremse(): boolean {
  const roh = (process.env["OLY_KADER_TRAINING"] ?? "").trim().toLowerCase();
  return roh === "alt-sofort" || roh === "aus-sofort";
}

/** Gilt die Kader-Training? EINE Frage fuer alle Rechenstellen; ohne Spielstand (null) und bei Notbremse immer alt. */
export function kaderTrainingAktivFuer(gameState: Quelle | null | undefined, matchdayId?: string | null): boolean {
  if (!gameState || kaderTrainingNotbremse()) return false;
  // Nur mit der Entwicklung "neu8" (die Zahlen sind auf ihren Altersabbau und die Entfaltung geeicht).
  if (entwicklungAlterStufeFuer(gameState as unknown as Parameters<typeof entwicklungAlterStufeFuer>[0]) !== "neu8") return false;
  return kaderTrainingFuer(gameState, matchdayId) === "neu";
}

/**
 * Faktor des Alters-Fensters auf Training (Budget je Spieltag) und positive Leistung eines Spielers: 1 ohne Regel oder ohne Lebenslauf, sonst `kaderTrainingFaktor(alter)`.
 * EINE Quelle fuer Buchung, Vorschau und Prognose.
 */
export function kaderTrainingFaktorFuer(gameState: Parameters<typeof alterVonSpieler>[0] & Quelle, playerId: string, matchdayId?: string | null): number {
  if (!kaderTrainingAktivFuer(gameState, matchdayId)) return 1;
  const alter = alterVonSpieler(gameState, playerId);
  return alter == null ? 1 : kaderTrainingFaktor(alter);
}
